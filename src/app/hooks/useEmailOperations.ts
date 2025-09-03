import { useCallback, useRef, useEffect } from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { dispatchEmailOperation } from "@/lib/events";
import { QueryClient } from "@tanstack/react-query";
import { getApiEndpointForId } from "@/lib/gmail";

interface QueryDataType {
  pages: {
    messages: {
      id: string;
      isUnread?: boolean;
      isStarred?: boolean;
    }[];
    nextPageToken: string | null;
    unreadCount: number;
  }[];
  pageParams: (string | undefined)[];
}

interface MutationContext {
  previousEmails?: QueryDataType;
  previousInboxData?: QueryDataType;
  previousStarredData?: QueryDataType;
  previousAllData?: QueryDataType;
  archivedUnreadCount?: number;
  deletedUnreadCount?: number;
  unarchivedUnreadCount?: number;
}

// Global cache to ensure we never restore incorrectly starred emails
function initializeUnstarCache() {
  if (typeof window === 'undefined') return;
  
  if (!(window as any).__permanentlyUnstarred) {
    try {
      // Try to load from localStorage first
      const cachedData = localStorage.getItem('permanently_unstarred_emails');
      if (cachedData) {
        (window as any).__permanentlyUnstarred = new Set(JSON.parse(cachedData));
        console.log(`Loaded ${(window as any).__permanentlyUnstarred.size} permanently unstarred emails from localStorage`);
      } else {
        (window as any).__permanentlyUnstarred = new Set();
      }
    } catch (err) {
      console.error("Error initializing unstar cache:", err);
      (window as any).__permanentlyUnstarred = new Set();
    }
  }
  return (window as any).__permanentlyUnstarred;
}

// Add an email to the permanently unstarred list
function addToPermanentlyUnstarred(emailId: string) {
  if (typeof window === 'undefined') return;
  
  const unstarrCache = initializeUnstarCache();
  unstarrCache.add(emailId);
  
  // Also save to localStorage for persistence across sessions
  try {
    const serialized = JSON.stringify(Array.from(unstarrCache));
    localStorage.setItem('permanently_unstarred_emails', serialized);
    console.log(`Added ${emailId} to permanently unstarred emails (total: ${unstarrCache.size})`);
  } catch (err) {
    console.error("Error saving unstar cache to localStorage:", err);
  }
}

// Check if an email is permanently unstarred
function isEmailPermanentlyUnstarred(emailId: string) {
  if (typeof window === 'undefined') return false;
  
  const unstarrCache = initializeUnstarCache();
  return unstarrCache.has(emailId);
}

// Function to filter out permanently unstarred emails from lists
function filterOutPermanentlyUnstarredEmails(emails: any[]) {
  if (typeof window === 'undefined' || !emails) return emails;
  
  const unstarrCache = initializeUnstarCache();
  if (unstarrCache.size === 0) return emails;
  
  return emails.filter(email => !unstarrCache.has(email.id));
}

// Helper function to find email data from any available cache
function findEmailDataFromCaches(emailId: string, queryClient: QueryClient) {
  // Most likely locations to search first
  const commonSections = [
    '/api/gmail/inbox', 
    '/api/gmail/all', 
    '/api/gmail/starred'
  ];
  
  // Search each section for the email
  for (const section of commonSections) {
    const sectionData = queryClient.getQueryData<QueryDataType>(['emails', section]);
    if (!sectionData?.pages) continue;
    
    // Search all pages
    for (const page of sectionData.pages) {
      const foundEmail = page.messages.find(msg => msg.id === emailId);
      if (foundEmail) return foundEmail;
    }
  }
  
  // Search other potential sections
  const otherSections = [
    '/api/gmail/sent',
    '/api/gmail/drafts',
    '/api/gmail/junk',
    '/api/gmail/trash',
    '/api/gmail/promotions',
    '/api/gmail/social'
  ];
  
  for (const section of otherSections) {
    const sectionData = queryClient.getQueryData<QueryDataType>(['emails', section]);
    if (!sectionData?.pages) continue;
    
    // Just search the first page to avoid excessive scanning
    const page = sectionData.pages[0];
    const foundEmail = page.messages.find(msg => msg.id === emailId);
    if (foundEmail) return foundEmail;
  }
  
  // Email not found in any cache
  return null;
}

export function useEmailOperations(apiEndpoint: string) {
  const queryClient = useQueryClient();
  
  // Initialize the unstar cache when the hook is first used
  useEffect(() => {
    initializeUnstarCache();
    
    // Add an onSuccess interceptor for emails queries
    const unsubscribe = queryClient.getQueryCache().subscribe((event) => {
      // Only process completed queries
      if (event.type !== 'success' || !event.query.queryKey) return;
      
      const [queryType, endpoint] = event.query.queryKey as string[];
      
      // Only process email queries for the starred section
      if (queryType === 'emails' && endpoint === '/api/gmail/starred') {
        // Get the query data
        const data = queryClient.getQueryData(['emails', '/api/gmail/starred']) as QueryDataType;
        
        if (data?.pages) {
          let changed = false;
          
          // Create a new data object with filtered messages
          const newData = {
            ...data,
            pages: data.pages.map(page => {
              // Filter out permanently unstarred emails
              const filteredMessages = page.messages.filter(msg => !isEmailPermanentlyUnstarred(msg.id));
              
              // Check if any messages were filtered out
              if (filteredMessages.length !== page.messages.length) {
                changed = true;
              }
              
              return {
                ...page,
                messages: filteredMessages
              };
            })
          };
          
          // Only update if changes were made
          if (changed) {
            console.log('Filtered out permanently unstarred emails from starred section');
            queryClient.setQueryData(['emails', '/api/gmail/starred'], newData);
          }
        }
      }
    });
    
    // Cleanup subscription on unmount
    return () => {
      unsubscribe();
    };
  }, [queryClient]);
  
  // Extract source label from endpoint
  const getSourceLabelFromEndpoint = useCallback((endpoint: string) => {
    // Convert endpoint like '/api/gmail/inbox' to just 'inbox'
    const label = endpoint.replace('/api/gmail/', '');
    // For other labels, return the label name
    return label;
  }, []);
  
  // Helper function to intelligently invalidate queries
  const smartInvalidateQueries = (queryClient: QueryClient, operation: string) => {
    // Only invalidate specific queries based on the operation type
    if (operation === 'star' || operation === 'unstar') {
      queryClient.invalidateQueries({ 
        queryKey: ['mailCount', 'starred'],
        exact: true 
      });
    } else if (operation === 'markAsRead' || operation === 'markAsUnread') {
      queryClient.invalidateQueries({ 
        queryKey: ['unreadCount'],
        exact: true
      });
      queryClient.invalidateQueries({ 
        queryKey: ['mailCount', 'inbox'],
        exact: true
      });
    } else if (operation === 'delete') {
      // Invalidate all mail counts as deletion affects all views
      queryClient.invalidateQueries({ 
        queryKey: ['mailCount'],
        exact: false
      });
      queryClient.invalidateQueries({ 
        queryKey: ['unreadCount'],
        exact: true
      });
    }
  };

  // Create a cache for email details
  const emailDetailsCache = useRef<Record<string, any>>({});
  const emailDetailsCacheTime = useRef<Record<string, number>>({});
  const CACHE_EXPIRY_MS = 5 * 60 * 1000; // 5 minutes

  // Mark as read mutation
  const markAsReadMutation = useMutation({
    mutationFn: async (emailIds: string[]) => {
      // Optimistically update the UI immediately
      const previousEmails = queryClient.getQueryData<QueryDataType>(['emails', apiEndpoint]);
      
      // Immediately update all known email lists for instant UI feedback
      // This covers all possible views where the email might appear
      const allEndpoints = [
        '/api/gmail/inbox', 
        '/api/gmail/all', 
        '/api/gmail/starred', 
        '/api/gmail/unread',
        '/api/gmail/important',
        apiEndpoint
      ];
      
      // Batch all updates in a single tick for better performance
      setTimeout(() => {
        allEndpoints.forEach(endpoint => {
          queryClient.setQueryData<QueryDataType>(['emails', endpoint], (oldData) => {
            if (!oldData) return oldData;
            
            return {
              ...oldData,
              pages: oldData.pages.map((page) => ({
                ...page,
                messages: page.messages.map((email) => 
                  emailIds.includes(email.id) ? { ...email, isUnread: false } : email
                )
              }))
            };
          });
        });
      }, 0);
      
      // Determine which sections this email belongs to based on the API endpoint
      const relevantSections = new Set<string>([]); // 'all' section should NOT be updated for read status
      
      // Include the current section based on the API endpoint
      const currentSection = apiEndpoint.replace('/api/gmail/', '');
      if (currentSection && currentSection !== 'all') {
        relevantSections.add(currentSection);
      }
      
      // Add inbox if we're marking emails as read from inbox or if it's not specified
      if (currentSection === 'inbox' || currentSection === '' || !currentSection) {
        relevantSections.add('inbox');
      }
      
      console.log(`Updating counts for sections:`, Array.from(relevantSections));
      
      // Dispatch operation event to update sidebar immediately
      dispatchEmailOperation({
        type: 'mark_read',
        messageIds: emailIds,
        success: true,
        affectedLabels: Array.from(relevantSections)
      });
      
      // Update all section counts immediately for responsive UI
      Array.from(relevantSections).forEach(section => {
        queryClient.setQueryData(['mailCount', section], (oldCount: number) => {
          if (oldCount === undefined || oldCount === null) return oldCount;
          return Math.max(0, oldCount - emailIds.length);
        });
      });
      
      // Rather than invalidating (which causes a refetch),
      // directly decrement the unread count for instant UI update
      queryClient.setQueryData(['unreadCount'], (oldCount: number) => {
        // Ensure we don't go below zero
        return Math.max(0, (oldCount || 0) - emailIds.length);
      });
      
      // Make the API request without a timeout to ensure it completes
      fetch('/api/gmail/markRead', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ ids: emailIds }),
        // No signal to prevent aborting - we need this to complete
      })
      .then(response => {
        if (!response.ok) {
          throw new Error(`Failed with status: ${response.status}`);
        }
        return response.json();
      })
      .then(data => {
        console.log('Mark as read success:', data);
      })
      .catch(error => {
        console.error('Background mark as read failed:', error);
        // Revert optimistic update on error
        if (previousEmails) {
          queryClient.setQueryData<QueryDataType>(['emails', apiEndpoint], previousEmails);
        }
        // Dispatch event to revert the count
        dispatchEmailOperation({
          type: 'mark_unread',
          messageIds: emailIds,
          success: false
        });
        
        // Restore all section counts
        ['inbox', 'all', 'starred', 'promotions', 'social', 'sent', 'drafts', 'junk', 'trash'].forEach(section => {
          queryClient.invalidateQueries({ 
            queryKey: ['mailCount', section],
            exact: true 
          });
        });
        
        // Invalidate the unread count
        queryClient.invalidateQueries({ 
          queryKey: ['unreadCount'],
          exact: true
        });
      });
      
      return emailIds;
    }
  });

  // Mark as unread mutation
  const markAsUnreadMutation = useMutation({
    mutationFn: async (emailIds: string[]) => {
      // Log the action for debugging
      console.log(`Marking emails as unread: ${emailIds.join(', ')}`);
      
      // Make the API request first
      const res = await fetch('/api/gmail/markUnread', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ ids: emailIds }),
      });
      
      if (!res.ok) {
        const errorData = await res.json().catch(() => ({}));
        throw new Error(`Failed to mark emails as unread: ${errorData.error || res.statusText}`);
      }
      
      // Return the processed email IDs
      return emailIds;
    },
    onMutate: async (emailIds) => {
      // Cancel any outgoing refetches
      await queryClient.cancelQueries({ queryKey: ['emails'] });
      
      // Optimistically update the emails list
      const previousEmails = queryClient.getQueryData<QueryDataType>(['emails', apiEndpoint]);
      
      // Update emails data
      queryClient.setQueryData<QueryDataType>(['emails', apiEndpoint], (oldData) => {
        if (!oldData) return oldData;
        
        return {
          ...oldData,
          pages: oldData.pages.map((page) => ({
            ...page,
            messages: page.messages.map((email) => 
              emailIds.includes(email.id) ? { ...email, isUnread: true } : email
            )
          }))
        };
      });
      
      // Determine which sections this email belongs to
      const relevantSections = new Set<string>([]); // 'all' section should NOT be updated for read status
      
      // Include the current section based on the API endpoint
      const currentSection = apiEndpoint.replace('/api/gmail/', '');
      if (currentSection && currentSection !== 'all') {
        relevantSections.add(currentSection);
      }
      
      // Add inbox if we're in inbox or if it's not specified
      if (currentSection === 'inbox' || currentSection === '' || !currentSection) {
        relevantSections.add('inbox');
      }
      
      console.log(`Updating unread counts for sections:`, Array.from(relevantSections));
      
      // Dispatch operation event to update sidebar immediately
      dispatchEmailOperation({
        type: 'mark_unread',
        sourceLabel: getSourceLabelFromEndpoint(apiEndpoint),
        unreadCount: emailIds.length,
        affectedLabels: Array.from(relevantSections)
      });
      
      // Update only relevant section counts immediately for responsive UI
      Array.from(relevantSections).forEach(section => {
        queryClient.setQueryData(['mailCount', section], (oldCount: number) => {
          if (oldCount === undefined || oldCount === null) return oldCount;
          return oldCount + emailIds.length;
        });
      });
      
      // Also update global unread count
      queryClient.setQueryData(['unreadCount'], (oldCount: number) => {
        return (oldCount || 0) + emailIds.length;
      });
      
      return { previousEmails };
    },
    onError: (err, variables, context: MutationContext | undefined) => {
      // Show error toast
      toast.error(`Failed to mark emails as unread: ${err.message}`);
      
      // Revert optimistic update on error
      if (context?.previousEmails) {
        queryClient.setQueryData<QueryDataType>(['emails', apiEndpoint], context.previousEmails);
      }
    },
    onSuccess: () => {
      // Force refresh counts in all sections
      ['inbox', 'all', 'starred', 'promotions', 'social', 'sent', 'drafts', 'junk', 'trash'].forEach(section => {
        queryClient.invalidateQueries({ 
          queryKey: ['mailCount', section],
          exact: true 
        });
      });
      
      // Force a UI refresh
      setTimeout(() => {
        queryClient.invalidateQueries({ queryKey: ['emails'] });
      }, 100);
    }
  });

  // Toggle star mutation
  const toggleStarMutation = useMutation({
    mutationFn: async ({ emailId, isCurrentlyStarred }: { emailId: string, isCurrentlyStarred: boolean }) => {
      // Double-check the current persisted state for safety
      let finalCurrentState = isCurrentlyStarred;
      
      if (typeof window !== 'undefined') {
        // Check the global Map first
        if ((window as any).__emailStarStatus?.has(emailId)) {
          finalCurrentState = (window as any).__emailStarStatus.get(emailId);
        } else {
          // Fall back to localStorage if not in Map
          try {
            const key = `email_star_${emailId}`;
            const stored = localStorage.getItem(key);
            if (stored !== null) {
              finalCurrentState = stored === 'true';
            }
          } catch (err) {
            console.warn("Error reading star status from localStorage:", err);
          }
        }
      }
      
      // Log the actual action we're taking
      const newStarStatus = !finalCurrentState;
      console.log(`API call: Toggling star for email ${emailId}, current status: ${finalCurrentState}, changing to: ${newStarStatus}, action: ${finalCurrentState ? 'unstar' : 'star'}`);
      
      // Force a delay to ensure the API call completes - can help with race conditions
      await new Promise(resolve => setTimeout(resolve, 100));
      
      const res = await fetch('/api/gmail/star', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ 
          id: emailId,
          action: finalCurrentState ? 'unstar' : 'star'
        }),
        // Prevent caching issues
        cache: 'no-store'
      });

      if (!res.ok) {
        const errorData = await res.json().catch(() => ({}));
        throw new Error(`Failed to update star status: ${errorData.error || res.statusText}`);
      }
      
      // Wait for the response to make sure server has processed the change
      const responseData = await res.json();
      console.log("Star toggle API response:", responseData);
      
      // Return with updated star status
      return { 
        emailId, 
        isCurrentlyStarred: finalCurrentState, 
        newStarStatus: !finalCurrentState,
        serverResponse: responseData
      };
    },
    onMutate: async ({ emailId, isCurrentlyStarred }) => {
      // Store mutation timestamp for tracking
      const mutationTimestamp = Date.now();
      (window as any).__lastStarMutation = mutationTimestamp;
      
      // Cancel any outgoing refetches to prevent them from overwriting our optimistic update
      await queryClient.cancelQueries({ queryKey: ['emails'] });
      
      // Get the new star status (opposite of current)
      const newStarStatus = !isCurrentlyStarred;
      
      // Save the current state for potential rollback
      const previousEmailsData: Record<string, any> = {};
      
      // Store previous data for all important sections
      const importantSections = [
        '/api/gmail/inbox',
        '/api/gmail/all',
        '/api/gmail/starred',
        '/api/gmail/sent',
        apiEndpoint
      ];
      
      importantSections.forEach(section => {
        const data = queryClient.getQueryData(['emails', section]);
        if (data) {
          previousEmailsData[section] = data;
        }
      });
      
      // Get previous star count
      const previousStarCount = queryClient.getQueryData(['mailCount', 'starred']) as number;
      
      // Store in persistent storage for immediate access
      if (typeof window !== 'undefined') {
        try {
          // Update localStorage
          const key = `email_star_${emailId}`;
          localStorage.setItem(key, newStarStatus ? 'true' : 'false');
          
          // Update global Map
          if (!(window as any).__emailStarStatus) {
            (window as any).__emailStarStatus = new Map();
          }
          (window as any).__emailStarStatus.set(emailId, newStarStatus);
        } catch (err) {
          console.warn("Error storing star status in localStorage:", err);
        }
      }
      
      // Update all query caches immediately with the new star status
      importantSections.forEach(section => {
        queryClient.setQueryData(['emails', section], (oldData: any) => {
          if (!oldData?.pages) return oldData;
          
          return {
            ...oldData,
            pages: oldData.pages.map((page: any) => ({
              ...page,
              messages: page.messages.map((email: any) => 
                email.id === emailId ? { ...email, isStarred: newStarStatus } : email
              )
            }))
          };
        });
      });
      
      // Special handling for the starred section
      if (newStarStatus) {
        // Email was starred - add to starred section if not already there
        const starredSectionData = queryClient.getQueryData(['emails', '/api/gmail/starred']) as any;
        
        if (starredSectionData?.pages?.length > 0) {
          // Find the email data from any available cache
          const emailData = findEmailDataFromCaches(emailId, queryClient);
          
          if (emailData) {
            // Check if email already exists in starred section
            const emailExistsInStarred = starredSectionData.pages.some((page: any) => 
              page.messages.some((msg: any) => msg.id === emailId)
            );
            
            if (!emailExistsInStarred) {
              // Add email to starred section (first page)
              queryClient.setQueryData(['emails', '/api/gmail/starred'], {
                ...starredSectionData,
                pages: [
                  {
                    ...starredSectionData.pages[0],
                    messages: [
                      { ...emailData, isStarred: true },
                      ...starredSectionData.pages[0].messages
                    ]
                  },
                  ...starredSectionData.pages.slice(1)
                ]
              });
            }
          }
          
          // Increment starred count
          queryClient.setQueryData(['mailCount', 'starred'], (old: number) => (old || 0) + 1);
        } else {
          // Email was unstarred - remove from starred section
          queryClient.setQueryData(['emails', '/api/gmail/starred'], (oldData: any) => {
            if (!oldData?.pages) return oldData;
            
            // Filter out this email from all pages
            const newData = {
              ...oldData,
              pages: oldData.pages.map((page: any) => ({
                ...page,
                messages: page.messages.filter((msg: any) => msg.id !== emailId)
              }))
            };
            
            // Also add this email to our permanent unstar list
            addToPermanentlyUnstarred(emailId);
            
            return newData;
          });
          
          // Decrement starred count
          queryClient.setQueryData(['mailCount', 'starred'], (old: number) => Math.max(0, (old || 0) - 1));
        }
        
        // Decrement starred count
        queryClient.setQueryData(['mailCount', 'starred'], (old: number) => Math.max(0, (old || 0) - 1));
      }
      
      // Return context for potential rollback
      return { 
        mutationTimestamp,
        previousEmailsData,
        previousStarCount,
        emailId,
        newStarStatus
      };
    },
    onError: (error, variables, context: any) => {
      // Show error toast with more details
      toast.error(`Failed to update star status: ${error.message}`);
      
      // Revert all optimistic updates
      if (context) {
        // Restore previous data for all sections
        Object.entries(context.previousEmailsData).forEach(([section, data]) => {
          queryClient.setQueryData(['emails', section], data);
        });
        
        // Restore previous star count
        queryClient.setQueryData(['mailCount', 'starred'], context.previousStarCount);
        
        // Revert the persisted storage
        if (typeof window !== 'undefined') {
          try {
            const key = `email_star_${context.emailId}`;
            localStorage.setItem(key, (!context.newStarStatus).toString());
            
            if ((window as any).__emailStarStatus) {
              (window as any).__emailStarStatus.set(context.emailId, !context.newStarStatus);
            }
          } catch (err) {
            console.warn("Error reverting star status in localStorage:", err);
          }
        }
        
        // Dispatch event to update UI elements
        document.dispatchEvent(new CustomEvent('email-star-now', { 
          detail: { id: context.emailId, isStarred: !context.newStarStatus }
        }));
      }
    },
    onSuccess: (result, variables, context) => {
      // Check if this is the most recent mutation
      if (context && (window as any).__lastStarMutation !== context.mutationTimestamp) {
        console.log('Ignoring outdated star mutation response');
        return;
      }
      
      // Show success toast
      toast.success(`Email ${result.newStarStatus ? 'starred' : 'unstarred'} successfully`, {
        duration: 2000,
        position: 'bottom-right'
      });
      
      // Force a complete invalidation of all email caches to ensure consistency
      setTimeout(() => {
        // First invalidate counts
        queryClient.invalidateQueries({ queryKey: ['mailCount'] });
        queryClient.invalidateQueries({ queryKey: ['unreadCount'] });
        
        // Then invalidate the specific affected sections
        queryClient.invalidateQueries({ 
          queryKey: ['emails', '/api/gmail/starred'],
          refetchType: 'all'
        });
        
        // Force a complete refresh of all email data to ensure consistency
        queryClient.invalidateQueries({ 
          queryKey: ['emails'],
          refetchType: 'all'
        });
        
        console.log('Invalidated all email caches after star toggle');
      }, 300);
      
      // Dispatch success event for components to update
      document.dispatchEvent(new CustomEvent('email-star-success', { 
        detail: { 
          id: result.emailId, 
          isStarred: result.newStarStatus 
        }
      }));
      
      // In case of unstarring, make sure the email is removed from starred section
      if (!result.newStarStatus) {
        // Create a direct entry in localStorage to ensure persistence
        if (typeof window !== 'undefined') {
          try {
            // Use setItem with explicit 'false' to ensure it's saved
            localStorage.setItem(`email_star_${result.emailId}`, 'false');
            
            // Also ensure our global Map has the correct status
            if (!(window as any).__emailStarStatus) {
              (window as any).__emailStarStatus = new Map();
            }
            (window as any).__emailStarStatus.set(result.emailId, false);
            
            // Add to our permanent record of unstarred emails
            addToPermanentlyUnstarred(result.emailId);
            
            console.log(`Set explicit unstarred status in localStorage for ${result.emailId}`);
          } catch (err) {
            console.warn("Error saving unstar status to localStorage:", err);
          }
        }
      }
    }
  });

  // Email detail fetching mutation
  const emailDetailsMutation = useMutation({
    mutationFn: async (id: string) => {
      try {
        console.log(`Fetching email details for ID: ${id}`);
        
        // Check if id is valid
        if (!id || typeof id !== 'string' || id.trim() === '') {
          throw new Error('Invalid email ID provided');
        }
        
        // Check cache first
        const now = Date.now();
        if (emailDetailsCache.current[id] && 
            (now - (emailDetailsCacheTime.current[id] || 0) < CACHE_EXPIRY_MS)) {
          console.log(`Using cached data for email ID: ${id}`);
          return emailDetailsCache.current[id];
        }
        
        // Get the appropriate endpoint for this ID (draft or message)
        const baseEndpoint = getApiEndpointForId(id);
        
        // Use URL constructor to ensure proper URL formatting
        const url = new URL(baseEndpoint, window.location.origin);
        
        // Add debug parameter
        url.searchParams.append('debug', '1');
        
        console.log(`Fetching from URL: ${url.toString()}`);
        
        const response = await fetch(url.toString(), {
          // Add cache headers
          cache: 'default',
          headers: {
            'Cache-Control': 'max-age=300' // Cache for 5 minutes
          }
        });
        
        if (!response.ok) {
          // Try to extract more detailed error information
          let errorMessage = 'Failed to fetch email details';
          try {
            const errorData = await response.json();
            if (errorData.error) {
              errorMessage = errorData.error;
            }
          } catch (parseError) {
            // If we can't parse the error response, use the status text
            errorMessage = `${response.status}: ${response.statusText}`;
          }
          
          throw new Error(errorMessage);
        }
        
        const data = await response.json();
        console.log(`Successfully fetched email details for ID: ${id}`);
        
        // For drafts, ensure we have the draftId
        if (data.isDraft && !data.draftId && id) {
          data.draftId = id;
        }
        
        // Update the cache
        emailDetailsCache.current[id] = data;
        emailDetailsCacheTime.current[id] = Date.now();
        
        return data;
      } catch (error) {
        console.error(`Error fetching email details for ID: ${id}:`, error);
        // Re-throw with clear message to help with debugging
        if (error instanceof Error) {
          throw new Error(`Failed to fetch email details: ${error.message}`);
        } else {
          throw new Error('Failed to fetch email details: Unknown error');
        }
      }
    }
  });

  // Delete emails mutation
  const deleteEmailsMutation = useMutation({
    mutationFn: async ({ 
      emailIds, 
      isDraft = false, 
      isTrash = false 
    }: { 
      emailIds: string[]; 
      isDraft?: boolean; 
      isTrash?: boolean;
    }) => {
      if (emailIds.length === 0) return { success: false };

      if (isDraft) {
        // Delete each draft individually
        for (const draftId of emailIds) {
          const res = await fetch('/api/gmail/drafts/delete', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ id: draftId }),
          });
          if (!res.ok) throw new Error('Failed to delete draft');
        }
        return { success: true, isDraft: true };
      } else if (isTrash) {
        // Permanently delete from trash
        const response = await fetch('/api/gmail/trash/delete', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ ids: emailIds }),
        });
        if (!response.ok) {
          throw new Error('Failed to permanently delete emails');
        }
        return { success: true, isTrash: true };
      } else {
        // Move to trash
        const response = await fetch('/api/gmail/trash', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ ids: emailIds }),
        });
        
        if (!response.ok) {
          throw new Error('Failed to move emails to trash');
        }
        return { success: true };
      }
    },
    onMutate: async ({ emailIds, isDraft, isTrash }) => {
      // Cancel any outgoing refetches
      await queryClient.cancelQueries({ queryKey: ['emails'] });
      
      // Save previous email data for potential rollback
      const previousData: Record<string, QueryDataType> = {};
      
      // Store all relevant email data from different sections
      const sections = ['inbox', 'all', 'starred', 'sent', 'drafts', 'trash', 'junk', 'promotions', 'social'];
      
      for (const section of sections) {
        const endpoint = `/api/gmail/${section}`;
        const data = queryClient.getQueryData<QueryDataType>(['emails', endpoint]);
        if (data) {
          previousData[section] = data;
        }
      }
      
      // Also store current endpoint data if not already covered
      const currentEndpointData = queryClient.getQueryData<QueryDataType>(['emails', apiEndpoint]);
      if (currentEndpointData && !previousData[apiEndpoint]) {
        previousData[apiEndpoint] = currentEndpointData;
      }
      
      // Track which emails were unread in each section
      const unreadEmailsBySection: Record<string, number> = {};
      const totalEmailsBySection: Record<string, number> = {};
      const affectedLabels: Set<string> = new Set();
      
      // Analyze the emails being deleted for label tracking and count updates
      for (const section of sections) {
        const data = previousData[section];
        if (data) {
          unreadEmailsBySection[section] = 0;
          totalEmailsBySection[section] = 0;
          
          for (const page of data.pages) {
            for (const email of page.messages) {
              if (emailIds.includes(email.id)) {
                totalEmailsBySection[section]++;
                if (email.isUnread) {
                  unreadEmailsBySection[section]++;
                }
                
                // Track this section as affected
                affectedLabels.add(section);
              }
            }
          }
        }
      }
      
      // Log which sections are affected
      console.log('Affected sections by deletion:', Array.from(affectedLabels));
      console.log('Unread emails by section:', unreadEmailsBySection);
      console.log('Total emails by section:', totalEmailsBySection);
      
      // Optimistically update all email lists at once
      setTimeout(() => {
        sections.forEach(section => {
          const endpoint = `/api/gmail/${section}`;
          queryClient.setQueryData<QueryDataType>(['emails', endpoint], (oldData) => {
            if (!oldData) return oldData;
            
            return {
              ...oldData,
              pages: oldData.pages.map((page) => ({
                ...page,
                messages: page.messages.filter((email) => !emailIds.includes(email.id))
              }))
            };
          });
        });
        
        // Also update the current endpoint if not already in sections
        if (!sections.some(s => `/api/gmail/${s}` === apiEndpoint)) {
          queryClient.setQueryData<QueryDataType>(['emails', apiEndpoint], (oldData) => {
            if (!oldData) return oldData;
            
            return {
              ...oldData,
              pages: oldData.pages.map((page) => ({
                ...page,
                messages: page.messages.filter((email) => !emailIds.includes(email.id))
              }))
            };
          });
        }
      }, 0);
      
      // Update all affected section counts immediately for responsive UI
      Array.from(affectedLabels).forEach(section => {
        const unreadCountChange = unreadEmailsBySection[section] || 0;
        const totalCountChange = totalEmailsBySection[section] || 0;
        
        // Update unread counts for this section
        if (unreadCountChange > 0) {
          queryClient.setQueryData(['mailCount', section], (oldCount: number) => {
            if (oldCount === undefined || oldCount === null) return oldCount;
            return Math.max(0, oldCount - unreadCountChange);
          });
        }
        
        // Update total count for 'all' section
        if (section === 'all' || totalCountChange > 0) {
          queryClient.setQueryData(['mailTotal', section], (oldCount: number) => {
            if (oldCount === undefined || oldCount === null) return oldCount;
            return Math.max(0, oldCount - totalCountChange);
          });
        }
      });
      
      // Update global unread count
      const totalUnreadDeleted = Object.values(unreadEmailsBySection).reduce((sum, count) => sum + count, 0);
      if (totalUnreadDeleted > 0) {
        queryClient.setQueryData(['unreadCount'], (oldCount: number) => {
          return Math.max(0, (oldCount || 0) - totalUnreadDeleted);
        });
      }
      
      // Dispatch operation event to update sidebar immediately
      dispatchEmailOperation({
        type: 'delete',
        sourceLabel: isDraft ? 'drafts' : isTrash ? 'trash' : getSourceLabelFromEndpoint(apiEndpoint),
        unreadCount: totalUnreadDeleted,
        messageIds: emailIds,
        affectedLabels: Array.from(affectedLabels),
        success: true
      });
      
      return { 
        previousData,
        unreadEmailsBySection,
        totalEmailsBySection,
        affectedLabels: Array.from(affectedLabels)
      };
    },
    onError: (err, variables, context: any) => {
      // Show error toast
      toast.error(`Failed to ${variables.isTrash ? 'permanently delete' : variables.isDraft ? 'delete draft' : 'move to trash'}: ${err.message}`);
      
      // Revert optimistic updates on error
      if (context?.previousData) {
        // Restore all affected sections
        Object.entries(context.previousData).forEach(([section, data]) => {
          const endpoint = section.includes('/api/gmail/') ? section : `/api/gmail/${section}`;
          queryClient.setQueryData(['emails', endpoint], data);
        });
        
        // Also restore current endpoint if it's different
        if (context.previousData[apiEndpoint]) {
          queryClient.setQueryData(['emails', apiEndpoint], context.previousData[apiEndpoint]);
        }
      }
      
      // Restore counts by invalidating queries
      queryClient.invalidateQueries({ queryKey: ['mailCount'] });
      queryClient.invalidateQueries({ queryKey: ['mailTotal'] });
      queryClient.invalidateQueries({ queryKey: ['unreadCount'] });
    },
    onSuccess: (result) => {
      // Show success toast first for immediate feedback
      const message = result.isTrash 
        ? 'Emails permanently deleted' 
        : result.isDraft 
          ? 'Drafts deleted' 
          : 'Emails moved to trash';
      
      toast.success(message);
      
      // Invalidate queries to ensure consistency
      setTimeout(() => {
        // Invalidate all counts
        queryClient.invalidateQueries({ queryKey: ['mailCount'] });
        queryClient.invalidateQueries({ queryKey: ['mailTotal'] });
        queryClient.invalidateQueries({ queryKey: ['unreadCount'] });
        
        // Then invalidate email lists to ensure consistency
        queryClient.invalidateQueries({ queryKey: ['emails'] });
      }, 1000); // Delay full refresh to ensure UI feels responsive
    }
  });

  // Batch delete operation
  const deleteEmails = async (emailIds: string[]) => {
    if (emailIds.length === 0) return false;

    // Show loading toast
    const toastId = toast.loading('Processing...');
    
    try {
      const isDraft = apiEndpoint.includes('/drafts');
      const isTrash = apiEndpoint.includes('/trash');
      
      // Trigger immediate UI update first - before API call 
      // This ensures UI responsiveness within 1 second
      document.dispatchEvent(new CustomEvent('email-delete-now', { 
        detail: { ids: emailIds }
      }));
      
      // Then perform the actual deletion operation
      await deleteEmailsMutation.mutateAsync({ 
        emailIds, 
        isDraft, 
        isTrash 
      });
      
      toast.dismiss(toastId);
      return true;
    } catch (error) {
      toast.error('Operation failed', { id: toastId });
      console.error('Error deleting emails:', error);
      return false;
    }
  };

  // Draft deletion
  const deleteDraft = async (draftId: string) => {
    // Use the deleteEmailsMutation with a single ID
    return deleteEmails([draftId]);
  };

  return {
    markAsRead: (emailIds: string[]) => markAsReadMutation.mutate(emailIds),
    markAsUnread: (emailIds: string[]) => markAsUnreadMutation.mutate(emailIds),
    toggleStar: (emailId: string, isCurrentlyStarred: boolean) => {
      // Check if a valid email ID is provided
      if (!emailId || typeof emailId !== 'string' || emailId.trim() === '') {
        console.error("Invalid email ID provided to toggleStar:", emailId);
        return;
      }
      
      // If this email is permanently unstarred, never allow starring it again
      if (isEmailPermanentlyUnstarred(emailId) && !isCurrentlyStarred) {
        console.log(`Email ${emailId} is permanently unstarred - preventing re-starring`);
        return;
      }
      
      // Log for debugging
      console.log(`toggleStar called in useEmailOperations for ${emailId}, current status: ${isCurrentlyStarred}`);
      
      // Get the actual current star status from persistent storage if available
      let actualStarStatus = isCurrentlyStarred;
      
      if (typeof window !== 'undefined') {
        // Check global map first
        if ((window as any).__emailStarStatus?.has(emailId)) {
          actualStarStatus = (window as any).__emailStarStatus.get(emailId);
          console.log(`Found star status in global Map: ${actualStarStatus}`);
        } else {
          // Fallback to localStorage
          try {
            const key = `email_star_${emailId}`;
            const stored = localStorage.getItem(key);
            if (stored !== null) {
              actualStarStatus = stored === 'true';
              console.log(`Found star status in localStorage: ${actualStarStatus}`);
            }
          } catch (err) {
            // Ignore localStorage errors
            console.warn("Error reading star status from localStorage:", err);
          }
        }
      }
      
      // Store in memory for consistency
      const newStarStatus = !actualStarStatus;
      console.log(`Setting new star status for ${emailId}: ${actualStarStatus} -> ${newStarStatus}`);
      
      if (typeof window !== 'undefined') {
        try {
          // Update localStorage
          const key = `email_star_${emailId}`;
          localStorage.setItem(key, newStarStatus ? 'true' : 'false');
          
          // Update global Map
          if (!(window as any).__emailStarStatus) {
            (window as any).__emailStarStatus = new Map();
          }
          (window as any).__emailStarStatus.set(emailId, newStarStatus);
        } catch (err) {
          // Ignore localStorage errors
          console.warn("Error storing star status in localStorage:", err);
        }
      }
      
      // First fire a custom event to update all instances visually (within 1 second)
      try {
        document.dispatchEvent(new CustomEvent('email-star-now', { 
          detail: { id: emailId, isStarred: newStarStatus }
        }));
      } catch (err) {
        console.error("Error dispatching email-star-now event:", err);
      }
      
      // Then update the React Query cache for all sections immediately
      try {
        // This ensures the data is consistent even before the API responds
        const sections = ['inbox', 'all', 'starred', 'sent', 'drafts', 'trash', 'junk', 'promotions', 'social'];
        
        // Apply the change to all sections immediately 
        sections.forEach(section => {
          const endpoint = `/api/gmail/${section}`;
          queryClient.setQueryData(['emails', endpoint], (oldData: any) => {
            if (!oldData?.pages) return oldData;
            
            return {
              ...oldData,
              pages: oldData.pages.map((page: any) => ({
                ...page,
                messages: page.messages?.map((email: any) => 
                  email.id === emailId ? { ...email, isStarred: newStarStatus } : email
                )
              }))
            };
          });
        });
        
        // Also update the current endpoint if it's not covered by the sections
        if (!sections.some(s => `/api/gmail/${s}` === apiEndpoint)) {
          queryClient.setQueryData(['emails', apiEndpoint], (oldData: any) => {
            if (!oldData?.pages) return oldData;
            
            return {
              ...oldData,
              pages: oldData.pages.map((page: any) => ({
                ...page,
                messages: page.messages?.map((email: any) => 
                  email.id === emailId ? { ...email, isStarred: newStarStatus } : email
                )
              }))
            };
          });
        }
        
        // Update star counts for immediate sidebar update
        if (newStarStatus) {
          // Adding a star
          queryClient.setQueryData(['mailCount', 'starred'], (oldCount: number) => {
            return (oldCount || 0) + 1;
          });
          
          // If we're not already in the starred view, we should specifically
          // add this email to the starred view cache to make it appear there immediately
          if (apiEndpoint !== '/api/gmail/starred') {
            queryClient.setQueryData(['emails', '/api/gmail/starred'], (oldData: any) => {
              if (!oldData?.pages || !oldData.pages.length) {
                // If we don't have starred data yet, we'll trigger a refresh instead
                setTimeout(() => {
                  queryClient.invalidateQueries({ queryKey: ['emails', '/api/gmail/starred'] });
                }, 100);
                return oldData;
              }
              
              // Find the email from any of our caches
              const emailData = findEmailDataFromCaches(emailId, queryClient);
              if (!emailData) return oldData;
              
              // Clone the email and ensure it has the correct star status
              const starredEmail = { 
                ...emailData, 
                isStarred: true 
              };
              
              // Add it to the first page if it doesn't already exist
              const firstPage = oldData.pages[0];
              const emailExists = firstPage.messages.some((msg: any) => msg.id === emailId);
              
              if (!emailExists) {
                return {
                  ...oldData,
                  pages: [
                    {
                      ...firstPage,
                      messages: [starredEmail, ...firstPage.messages]
                    },
                    ...oldData.pages.slice(1)
                  ]
                };
              }
              
              return oldData;
            });
          }
        } else {
          // Removing a star
          queryClient.setQueryData(['mailCount', 'starred'], (oldCount: number) => {
            return Math.max(0, (oldCount || 0) - 1);
          });
          
          // If in the starred view, remove this email from the list visually and physically
          if (apiEndpoint === '/api/gmail/starred') {
            // Mark it as to be removed visually
            document.dispatchEvent(new CustomEvent('email-delete-now', { 
              detail: { ids: [emailId] }
            }));
            
            // Also handle removal in the React component by dispatching a custom event
            document.dispatchEvent(new CustomEvent('email-remove-from-starred', { 
              detail: { id: emailId }
            }));
          }
          
          // Remove from starred view cache if present to ensure it's gone from that section
          queryClient.setQueryData(['emails', '/api/gmail/starred'], (oldData: any) => {
            if (!oldData?.pages) return oldData;
            
            // Filter out this email from all pages
            return {
              ...oldData,
              pages: oldData.pages.map((page: any) => ({
                ...page,
                messages: page.messages.filter((msg: any) => msg.id !== emailId)
              }))
            };
          });
        }
      } catch (err) {
        console.error("Error updating React Query cache for star toggle:", err);
      }
      
      // Finally, call the actual mutation to update the server
      try {
        console.log(`Calling toggleStarMutation with emailId=${emailId}, isCurrentlyStarred=${actualStarStatus}`);
        toggleStarMutation.mutate({ emailId, isCurrentlyStarred: actualStarStatus });
      } catch (err) {
        console.error("Error calling toggleStarMutation:", err);
      }
    },
    fetchEmailDetails: (id: string) => emailDetailsMutation.mutateAsync(id),
    deleteEmails,
    deleteDraft,
    smartInvalidateQueries
  };
} 