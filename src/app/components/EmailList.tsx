"use client";

import { useState, useRef, useEffect, useMemo, useCallback } from "react";
import { ComposeDialog } from "@/components/compose-dialog";
import { toast } from "sonner";
import { EMAIL_OPERATION_EVENT } from "@/lib/events";
import { useNotionTheme } from "@/lib/theme-context";
import { useRouter, useSearchParams } from "next/navigation";
import { useSearchStore } from "@/store/searchStore";

// UI Components
import { EmailListHeader } from "./email/EmailListHeader";
import { EmailListView } from "./email/EmailListView";
import EmailViewer from "./EmailViewer";
import { BulkActionBar } from "./email/BulkActionBar";

// Custom hooks
import { useEmails } from "../hooks/useEmails";
import { useEmailOperations } from "../hooks/useEmailOperations";

// Utilities
import { groupEmailsByDate, type EmailMeta } from "../utils/emailUtils";

// Types
interface Attachment {
  id: string;
  filename: string;
  mimeType: string;
  size: number;
}

interface EmailDetails {
  id: string;
  subject: string;
  from: string;
  to: string[];
  cc?: string[];
  bcc?: string[];
  snippet: string;
  date: string;
  body?: string;
  isUnread?: boolean;
  isStarred?: boolean;
  attachments?: Attachment[];
}

interface DraftData {
  to: string;
  cc?: string;
  bcc?: string;
  subject: string;
  body: string;
  id?: string;
}

type Email = EmailMeta;

export default function EmailList({
  apiEndpoint = "/api/gmail/inbox",
  title = "Inbox",
}: {
  apiEndpoint?: string;
  title?: string;
}) {
  // UI State
  const [selectedEmail, setSelectedEmail] = useState<EmailDetails | null>(null);
  const searchParams = useSearchParams();
  const { searchQuery } = useSearchStore();
  
  // Get search query from URL or store
  const currentSearchQuery = searchParams.get("q") || searchQuery || "";
  const [unreadOnly, setUnreadOnly] = useState(false);
  const [showCompose, setShowCompose] = useState(false);
  const [composeDraft, setComposeDraft] = useState<DraftData | null>(null);
  const [selectedEmailIds, setSelectedEmailIds] = useState<string[]>([]);
  const [selectMode, setSelectMode] = useState(false);
  const [isEmailLoading, setIsEmailLoading] = useState(false);
  const [isRefreshing, setIsRefreshing] = useState(false);

  // Refs
  const observerRef = useRef<IntersectionObserver | null>(null);
  const lastEmailRef = useRef<HTMLDivElement | null>(null);
  
  // Custom hooks
  const {
    emails,
    error,
    fetchNextPage,
    hasNextPage,
    isFetchingNextPage,
    loading,
    queryClient
  } = useEmails(apiEndpoint, currentSearchQuery, unreadOnly, {});

  const operations = useEmailOperations(apiEndpoint);

  const { bgColor, textColor } = useNotionTheme();

  const router = useRouter();

  // Initialize unreadOnly from URL parameters
  useEffect(() => {
    // Check if the URL has the unread parameter
    const searchParams = new URLSearchParams(window.location.search);
    const unreadParam = searchParams.get('unread');
    
    // Set unreadOnly based on URL parameter
    if (unreadParam === 'true') {
      setUnreadOnly(true);
    }
  }, []);

  // Load more emails when the last email is visible
  useEffect(() => {
    if (observerRef.current) {
      observerRef.current.disconnect();
    }

    observerRef.current = new IntersectionObserver(
      (entries) => {
        if (entries[0].isIntersecting && hasNextPage && !isFetchingNextPage) {
          fetchNextPage();
        }
      },
      { threshold: 0.5 }
    );

    if (lastEmailRef.current) {
      observerRef.current.observe(lastEmailRef.current);
    }

    return () => {
      if (observerRef.current) {
        observerRef.current.disconnect();
      }
    };
  }, [hasNextPage, isFetchingNextPage, fetchNextPage]);

  // Update unread count after operations
  useEffect(() => {
    const handleEmailOperation = () => {
      queryClient.invalidateQueries({ queryKey: ['unreadCount'] });
    };
    
    // Fast update handler for email read status changes
    const handleEmailReadNow = (event: Event) => {
      const { id, isUnread, updateCount = true } = (event as CustomEvent).detail;
      
      // Update all email lists in memory to reflect the change
      const updateQueryKey = (key: string) => {
        queryClient.setQueryData(key, (oldData: any) => {
          if (!oldData?.pages) return oldData;
            
          return {
            ...oldData,
            pages: oldData.pages.map((page: any) => ({
              ...page,
              messages: page.messages?.map((email: any) => 
                email.id === id ? { ...email, isUnread } : email
              )
            }))
          };
        });
      };
      
      // Update all potential email lists immediately
      ['inbox', 'all', 'starred', 'sent', 'trash', 'drafts'].forEach(section => {
        updateQueryKey(['emails', `/api/gmail/${section}`]);
      });
      
      // Also update the current endpoint specifically
      updateQueryKey(['emails', apiEndpoint]);
      
      // Only update counts if explicitly requested (to avoid double counting)
      if (updateCount) {
        // Get the relevant sections where this email exists based on its labels
        // Note: NOT including 'all' as it shows total count, not unread count
        const relevantSections: string[] = []; 
        
        // Add the current section where the user is viewing this email
        const currentSection = apiEndpoint.replace('/api/gmail/', '');
        if (currentSection && currentSection !== 'all' && !relevantSections.includes(currentSection)) {
          relevantSections.push(currentSection);
        }
        
        // Check if this email has specific labels (based on where it was found)
        // Find the email in the current list to check its labels
        const emailItem = emails.find((email: any) => email.id === id);
        if (emailItem) {
          // Check labels that might be in the email
          if (emailItem.labelIds) {
            if (emailItem.labelIds.includes('INBOX')) relevantSections.push('inbox');
            if (emailItem.labelIds.includes('STARRED')) relevantSections.push('starred');
            if (emailItem.labelIds.includes('CATEGORY_PROMOTIONS')) relevantSections.push('promotions');
            if (emailItem.labelIds.includes('CATEGORY_SOCIAL')) relevantSections.push('social');
            if (emailItem.labelIds.includes('SENT')) relevantSections.push('sent');
            if (emailItem.labelIds.includes('DRAFT')) relevantSections.push('drafts');
            if (emailItem.labelIds.includes('SPAM')) relevantSections.push('junk');
            if (emailItem.labelIds.includes('TRASH')) relevantSections.push('trash');
          }
        }
        
        console.log(`Updating counts for email ${id} in sections:`, relevantSections);
        
        // Update unread count immediately - optimize for faster sidebar display
        if (!isUnread) { // If marking as read
          // Directly update the unreadCount query for immediate UI feedback
          queryClient.setQueryData(['unreadCount'], (oldCount: number) => {
            return Math.max(0, (oldCount || 0) - 1);
          });
          
          // Update only relevant section counts
          relevantSections.forEach(section => {
            queryClient.setQueryData(['mailCount', section], (oldCount: number) => {
              if (oldCount === undefined || oldCount === null) return oldCount;
              return Math.max(0, oldCount - 1);
            });
          });
        } else { // If marking as unread
          // Directly update the unreadCount query for immediate UI feedback
          queryClient.setQueryData(['unreadCount'], (oldCount: number) => {
            return (oldCount || 0) + 1;
          });
          
          // Update only relevant section counts
          relevantSections.forEach(section => {
            queryClient.setQueryData(['mailCount', section], (oldCount: number) => {
              if (oldCount === undefined || oldCount === null) return oldCount;
              return oldCount + 1;
            });
          });
        }
      }
      
      // Update UI immediately 
      const emailItem = document.querySelector(`[data-email-id="${id}"]`);
      if (emailItem) {
        // Update the unread indicator
        const indicator = emailItem.querySelector('.unread-indicator');
        if (indicator) {
          if (isUnread) {
            indicator.classList.remove('hidden');
          } else {
            indicator.classList.add('hidden');
          }
        }
        
        // Update text styles based on read status
        const titleElements = emailItem.querySelectorAll('.email-title, [class*="text-"]');
        titleElements.forEach(element => {
          if (isUnread) {
            element.classList.add('font-medium');
            element.classList.remove('text-opacity-75');
          } else {
            element.classList.remove('font-medium');
            element.classList.add('text-opacity-75');
          }
        });
      }
    };
    
    // Handle star status changes
    const handleEmailStarNow = (event: Event) => {
      const { id, isStarred } = (event as CustomEvent).detail;
      
      console.log(`Email ${id} star status changed to: ${isStarred}`);
      
      // If we're in the starred section, check if we need to add/remove emails
      if (apiEndpoint === '/api/gmail/starred') {
        if (!isStarred) {
          // If an email is unstarred while we're in the starred view,
          // we should remove it from this view
          console.log("Removing unstarred email from starred view", id);
          
          // Find the email element
          const emailElement = document.querySelector(`[data-email-id="${id}"]`);
          if (emailElement) {
            // Add fade-out animation
            emailElement.classList.add('opacity-0', 'transition-opacity', 'duration-300');
            
            // Remove from DOM after animation
            setTimeout(() => {
              if (emailElement.parentNode && document.body.contains(emailElement)) {
                emailElement.parentNode.removeChild(emailElement);
              }
            }, 300);
          }
        }
      } else {
        // In non-starred views, just update the star icon
        const emailItem = document.querySelector(`[data-email-id="${id}"]`);
        if (emailItem) {
          const starIcon = emailItem.querySelector('.star-icon');
          if (starIcon) {
            if (isStarred) {
              starIcon.classList.add('text-yellow-500', 'fill-yellow-500');
              starIcon.setAttribute('style', 'color: #f59e0b; filter: drop-shadow(0 0 1px rgba(251,191,36,0.7))');
            } else {
              starIcon.classList.remove('text-yellow-500', 'fill-yellow-500');
              starIcon.removeAttribute('style');
            }
          }
        }
      }
      
      // Also update the count in the sidebar
      if (isStarred) {
        // Increase starred count
        queryClient.setQueryData(['mailCount', 'starred'], (oldCount: number) => {
          return (oldCount || 0) + 1;
        });
      } else {
        // Decrease starred count
        queryClient.setQueryData(['mailCount', 'starred'], (oldCount: number) => {
          return Math.max(0, (oldCount || 0) - 1);
        });
      }
    };
    
    // Handle email deletion UI updates
    const handleEmailDeleteNow = (event: Event) => {
      const { ids } = (event as CustomEvent).detail;
      
      if (!ids || !Array.isArray(ids) || ids.length === 0) return;
      
      console.log(`Fast UI update for deleted emails:`, ids);
      
      // Use React state when possible (for emails selected in bulk)
      // This helps maintain React's virtual DOM consistency
      if (selectedEmailIds.some(id => ids.includes(id))) {
        setSelectedEmailIds(prev => prev.filter(id => !ids.includes(id)));
      }
      
      // For optimistic UI updates, also update the React Query cache
      queryClient.setQueryData(['emails', apiEndpoint], (oldData: any) => {
        if (!oldData || !oldData.pages) return oldData;
        
        return {
          ...oldData,
          pages: oldData.pages.map((page: any) => ({
            ...page,
            messages: page.messages?.filter((email: any) => !ids.includes(email.id))
          }))
        };
      });
      
      // For non-React managed elements or for immediate visual feedback
      // Use DOM manipulation with extreme caution
      ids.forEach(id => {
        const emailItem = document.querySelector(`[data-email-id="${id}"]`);
        if (emailItem) {
          // Only add visual effects, avoid structural DOM changes
          emailItem.classList.add('opacity-0', 'transition-opacity', 'duration-300');
          // Mark it for React to know it should be removed
          emailItem.setAttribute('data-email-deleted', 'true');
        }
      });
    };

    window.addEventListener(EMAIL_OPERATION_EVENT, handleEmailOperation);
    document.addEventListener('email-read-now', handleEmailReadNow);
    document.addEventListener('email-star-now', handleEmailStarNow);
    document.addEventListener('email-delete-now', handleEmailDeleteNow);
    
    return () => {
      window.removeEventListener(EMAIL_OPERATION_EVENT, handleEmailOperation);
      document.removeEventListener('email-read-now', handleEmailReadNow);
      document.removeEventListener('email-star-now', handleEmailStarNow);
      document.removeEventListener('email-delete-now', handleEmailDeleteNow);
    };
  }, [queryClient, emails, apiEndpoint, selectedEmailIds]);

  // Make email details available for preview
  const emailDetailsMap = useRef<Record<string, EmailDetails>>({});

  // Handle draft click
  const handleDraftClick = useCallback(async (id: string) => {
    try {
      console.log(`Opening draft with ID: ${id}`);
      setIsEmailLoading(true);
      const draftData = await operations.fetchEmailDetails(id);

      // Make sure we have a valid response
      if (draftData.error) {
        console.error(`API returned error for draft ${id}:`, draftData.error);
        toast.error(`Could not load draft: ${draftData.error}`);
        return;
      }

      // Log the draft data for debugging
      console.log("Opening draft with data:", {
        id,
        draftId: draftData.draftId,
        isDraft: draftData.isDraft,
      });

      // Set the compose draft data - ensure we use the correct ID
      // The API should have returned draftId if it's a draft
      const draftId = draftData.draftId || id; // Prefer draftId from response
      
      setComposeDraft({
        id: draftId,
        to: draftData.headers?.to || '',
        cc: draftData.headers?.cc || '',
        bcc: draftData.headers?.bcc || '',
        subject: draftData.headers?.subject || '',
        body: draftData.htmlBody || draftData.textBody || '',
      });

      // Open the compose dialog
      setShowCompose(true);
    } catch (err) {
      console.error("Error opening draft:", err);
      toast.error("Failed to open draft");
    } finally {
      setIsEmailLoading(false);
    }
  }, [operations, setComposeDraft, setShowCompose]);

  // Handle email click
  const handleEmailClick = useCallback(async (id: string) => {
    if (title === "Drafts") {
      handleDraftClick(id);
      return;
    }

    // STEP 1: Instant mark as read if unread - Ultra fast update
    const clickedEmail = emails.find((email: Email) => email.id === id);
    if (clickedEmail?.isUnread) {
      try {
        // Global notification for all components first
        document.dispatchEvent(new CustomEvent('email-read-now', { 
          detail: { id, isUnread: false, updateCount: true }
        }));
        
        // All visual updates will now happen via the event handler
        
        // Call the API immediately and make sure it completes
        // This is crucial for persistence after page reload
        operations.markAsRead([id]);
        
        // Also ensure that the server request completes by making a direct API call
        // This serves as a backup to ensure persistence
        fetch('/api/gmail/markRead', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ ids: [id] }),
        }).catch(err => {
          console.error('Backup mark as read failed:', err);
        });
      } catch (error) {
        console.error('Error marking email as read:', error);
      }
    }
    
    // STEP 2: Fetch email details
    try {
      setIsEmailLoading(true);
      const emailData = await operations.fetchEmailDetails(id);
      
      // Check if the API returned an error
      if (emailData.error) {
        console.error(`API returned error for email ${id}:`, emailData.error);
        toast.error(`Could not load email: ${emailData.error}`);
        setIsEmailLoading(false);
        return;
      }
      
      // Use the body field provided by our enhanced API response
      const emailBody = emailData.body || emailData.htmlBody || emailData.textBody || '';
      
      const formattedEmail = {
        id: emailData.id,
        subject: emailData.headers?.subject || '(No Subject)',
        from: emailData.headers?.from || 'Unknown',
        to: emailData.headers?.to || '',
        cc: emailData.headers?.cc || '',
        bcc: emailData.headers?.bcc || '',
        snippet: emailData.snippet || '',
        date: emailData.headers?.date || '',
        body: emailBody,
        isUnread: false,
        isStarred: emailData.labelIds?.includes('STARRED'),
        attachments: emailData.attachments || [],
      };
      
      // Store the email body in the preview map for hover previews
      if (emailBody) {
        console.log(`Email ${id} body loaded (${emailBody.length} bytes)`);
        // Make the body available for previews
        emailDetailsMap.current[id] = formattedEmail;
      } else {
        console.warn(`Email ${id} body is empty`);
      }
      
      setSelectedEmail(formattedEmail);
    } catch (error) {
      console.error('Error fetching email details:', error);
      toast.error(`Failed to load email details: ${error instanceof Error ? error.message : 'Unknown error'}`);
    } finally {
      setIsEmailLoading(false);
    }
  }, [emails, operations, title, handleDraftClick, queryClient]);

  // Prefetch email details on hover for faster previews
  const emailFetchSet = useRef<Set<string>>(new Set());
  const hoverTimers = useRef<{[key: string]: NodeJS.Timeout}>({});
  const emailFetchDebounce = useRef<number>(Date.now());
  
  // Use a debounced hover handler to prevent excessive API calls
  const handleEmailHover = useCallback(async (id: string) => {
    // Skip if we already have the details or a fetch is in progress
    if (emailDetailsMap.current[id]?.body || emailFetchSet.current.has(id)) return;
    
    // Implement rate limiting - only allow one fetch every 300ms
    const now = Date.now();
    if (now - emailFetchDebounce.current < 300) {
      // Too many fetches, skip this one
      return;
    }
    
    // Skip IDs that look problematic
    if (id.includes(' ') || !id) {
      console.warn(`Skipping hover fetch for invalid ID: "${id}"`);
      return;
    }
    
    // Clear any existing timer for this ID
    if (hoverTimers.current[id]) {
      clearTimeout(hoverTimers.current[id]);
    }
    
    // Set a new timer with 500ms delay to debounce rapid hover events
    // This is increased from 300ms to further reduce API calls
    hoverTimers.current[id] = setTimeout(async () => {
      // Skip if the details were fetched while we were waiting
      if (emailDetailsMap.current[id]?.body || emailFetchSet.current.has(id)) return;
      
      // Update rate limiting timestamp
      emailFetchDebounce.current = Date.now();
      
      // Track that we're fetching this email to prevent duplicate requests
      emailFetchSet.current.add(id);
      
      try {
        const emailData = await operations.fetchEmailDetails(id);
        
        // Check if the API returned an error
        if (emailData.error) {
          console.warn(`API returned error for prefetched email ${id}:`, emailData.error);
          return;
        }
        
        // Use the body field provided by our enhanced API response
        const emailBody = emailData.body || emailData.htmlBody || emailData.textBody || '';
        
        // Get the actual read status from the returned data
        const actualIsUnread = emailData.labelIds?.includes('UNREAD') || false;
        
        // Format and store the email data - preserve the actual unread status
        emailDetailsMap.current[id] = {
          id: emailData.id,
          subject: emailData.headers?.subject || '',
          from: emailData.headers?.from || '',
          to: emailData.headers?.to || '',
          cc: emailData.headers?.cc || '',
          bcc: emailData.headers?.bcc || '',
          snippet: emailData.snippet || '',
          date: emailData.headers?.date || '',
          body: emailBody,
          isUnread: actualIsUnread, // Use the actual status from the API
          isStarred: emailData.labelIds?.includes('STARRED'),
          attachments: emailData.attachments || [],
        };
        
        console.log(`Prefetched email ${id} body (${emailBody.length} bytes)`);
      } catch (error) {
        console.error('Error prefetching email details:', error);
      } finally {
        // Remove from in-progress set
        emailFetchSet.current.delete(id);
        delete hoverTimers.current[id];
      }
    }, 500); // 500ms debounce delay (increased from 300ms)
  }, [operations]);

  // Add email details to the email objects
  const enhancedEmails = useMemo(() => {
    return emails.map((email: Email) => {
      const details = emailDetailsMap.current[email.id];
      return {
        ...email,
        body: details?.body,
      };
    });
  }, [emails]);

  // Group emails by date with enhanced data
  const groupedEmails = useMemo(() => 
    groupEmailsByDate(enhancedEmails).map(group => ({
      ...group,
      groupTitle: group.groupTitle || null
    })),
    [enhancedEmails]
  );

  // Close email viewer
  const handleCloseEmailViewer = useCallback(() => {
    setSelectedEmail(null);
  }, []);

  // Handle batch operations
  const handleBatchDelete = useCallback(() => {
    if (selectedEmailIds.length === 0) return;
    
    // Store a copy of the IDs to be deleted for safety
    const emailIdsToDelete = [...selectedEmailIds];
    
    // Clear selection state immediately to prevent React state/DOM conflicts
    setSelectedEmailIds([]);
    setSelectMode(false);
    
    // Add a small delay to ensure React rendering completes before we call the operation
    setTimeout(() => {
      operations.deleteEmails(emailIdsToDelete)
        .then(success => {
          if (!success) {
            console.error('Failed to delete emails');
          }
        })
        .catch(err => {
          console.error('Error deleting emails:', err);
          toast.error('An error occurred while deleting emails');
        });
    }, 50);
  }, [selectedEmailIds, operations]);
  
  // Handle batch mark as read
  const handleBatchMarkAsRead = useCallback(() => {
    if (selectedEmailIds.length > 0) {
      operations.markAsRead(selectedEmailIds);
      toast.success(`Marked ${selectedEmailIds.length} emails as read`);
      setSelectedEmailIds([]);
      setSelectMode(false);
    }
  }, [selectedEmailIds, operations]);

  // Reset selected emails when changing views
  useEffect(() => {
    setSelectedEmailIds([]);
    setSelectMode(false);
  }, [apiEndpoint, unreadOnly, currentSearchQuery]);

  // Handle email selection for bulk actions
  const handleEmailSelection = useCallback((id: string, selected: boolean) => {
    setSelectMode(true);
    
    if (selected) {
      setSelectedEmailIds(prev => [...prev, id]);
    } else {
      setSelectedEmailIds(prev => prev.filter(emailId => emailId !== id));
      
      // If no emails are selected, exit select mode
      if (selectedEmailIds.length === 1 && selectedEmailIds[0] === id) {
        setSelectMode(false);
      }
    }
  }, [selectedEmailIds]);

  const handleSelectAll = useCallback(() => {
    if (selectedEmailIds.length === emails.length) {
      setSelectedEmailIds([]);
      setSelectMode(false);
    } else {
      setSelectedEmailIds(emails.map((email: Email) => email.id));
    }
  }, [emails, selectedEmailIds.length]);

  // Prefetch the first few visible emails for better preview experience
  useEffect(() => {
    // Only run on initial load, when emails are available, and not during refreshes
    if (emails.length > 0 && !isRefreshing && !loading) {
      const prefetchInitialEmails = async () => {
        try {
          // Prefetch only the first 3 visible emails (reduced from 5)
          const emailsToPrefetch = emails.slice(0, 3);
          console.log('Prefetching initial emails for previews:', emailsToPrefetch.length);
          
          // Random delay to stagger requests and not overwhelm the API
          await new Promise(resolve => setTimeout(resolve, Math.random() * 1000));
          
          for (const email of emailsToPrefetch) {
            // Skip if already in cache
            if (emailDetailsMap.current[email.id]?.body) continue;
            
            // Add a small delay between each fetch to prevent API rate limits
            await new Promise(resolve => setTimeout(resolve, 300));
            
            try {
              await operations.fetchEmailDetails(email.id);
            } catch (e) {
              console.warn(`Failed to prefetch email ${email.id}:`, e);
            }
          }
        } catch (error) {
          console.warn('Failed to prefetch initial emails:', error);
        }
      };
      
      // Start prefetching with a larger delay to not block rendering
      const timer = setTimeout(prefetchInitialEmails, 2000);
      return () => clearTimeout(timer);
    }
  }, [emails, operations, isRefreshing, loading]);

  return (
    <div className={`flex flex-col h-full bg-${bgColor} text-${textColor}`}>
      {/* Header Section */}
      <EmailListHeader 
        title={title}
        onRefresh={() => {
          toast.promise(
            async () => {
              setIsRefreshing(true);
              try {
                await queryClient.refetchQueries({
                  queryKey: ['emails', apiEndpoint],
                });
                // Invalidate counts to ensure they stay in sync
                queryClient.invalidateQueries({ queryKey: ['mailCount'] });
              } finally {
                setIsRefreshing(false);
              }
            },
            {
              loading: 'Refreshing emails...',
              success: 'Emails refreshed',
              error: 'Failed to refresh emails',
            }
          );
        }}
        isRefreshing={isRefreshing}
        showUnreadOnly={unreadOnly}
        onToggleUnreadFilter={() => {
          // Toggle unread filter state
          setUnreadOnly(!unreadOnly);
          
          // Update the URL to reflect the filter state
          const url = new URL(window.location.href);
          if (!unreadOnly) {
            url.searchParams.set('unread', 'true');
          } else {
            url.searchParams.delete('unread');
          }
          
          // Force immediate refetch of emails with the new filter
          queryClient.invalidateQueries({ 
            queryKey: ['emails', apiEndpoint] 
          });
          
          // Use router.replace to update the URL without a full page reload
          router.replace(url.pathname + url.search);
          
          // Show feedback to user
          toast.success(
            !unreadOnly ? 'Showing unread emails only' : 'Showing all emails', 
            { duration: 2000 }
          );
        }}
      />

      {/* Email List Area */}
      <div className="flex flex-1 min-h-0 relative">
        <EmailListView
          loading={loading}
          error={error}
          emails={emails as EmailMeta[]}
          groupedEmails={groupedEmails}
          selectedEmailId={selectedEmail?.id || null}
          lastEmailRef={lastEmailRef}
          isFetchingNextPage={isFetchingNextPage}
          onEmailClick={handleEmailClick}
          onEmailHover={handleEmailHover}
          isInSelectMode={selectMode}
          selectedEmailIds={selectedEmailIds}
          onSelectEmail={handleEmailSelection}
          isRefreshing={isRefreshing}
          apiEndpoint={apiEndpoint}
        />

        {/* Email Detail Viewer - position absolute to overlay the list */}
        {selectedEmail && (
          <div className={`absolute inset-0 z-10 bg-${bgColor} overflow-y-auto transition-transform duration-300 ease-in-out`}>
            <EmailViewer 
              key={selectedEmail.id}
              email={selectedEmail}
              onClose={handleCloseEmailViewer}
              isLoading={isEmailLoading}
            />
          </div>
        )}
      </div>

      {/* Compose Dialog */}
      {showCompose && (
        <ComposeDialog 
          open={showCompose}
          onOpenChange={setShowCompose}
          draftData={composeDraft || undefined}
        />
      )}

      {/* Bulk Action Controls */}
      {selectedEmailIds.length > 0 && (
        <BulkActionBar
          selectedCount={selectedEmailIds.length}
          onDelete={handleBatchDelete}
          onMarkAsRead={handleBatchMarkAsRead}
          onCancel={() => {
            setSelectedEmailIds([]);
            setSelectMode(false);
          }}
          onSelectAll={handleSelectAll}
          totalEmails={emails.length}
        />
      )}
    </div>
  );
}