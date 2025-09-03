import { useState, useCallback, useMemo, useEffect } from "react";
import { useInfiniteQuery, useQuery, useQueryClient } from "@tanstack/react-query";
import { useSearchParams } from "next/navigation";

interface EmailMeta {
  id: string;
  threadId: string;
  labelIds: string[];
  snippet: string;
  historyId: string;
  internalDate: string;
  payload: {
    headers: Array<{
      name: string;
      value: string;
    }>;
    body?: {
      data?: string;
      attachmentId?: string;
    };
    parts?: Array<{
      mimeType: string;
      body: {
        data?: string;
        attachmentId?: string;
      };
    }>;
  };
  sizeEstimate: number;
  raw?: string;
  isUnread?: boolean;
}

interface EmailResponse {
  messages: EmailMeta[];
  nextPageToken: string | null;
  unreadCount: number;
  totalCount: number;
}

export function useEmails(
  apiEndpoint: string,
  searchQuery: string,
  unreadOnly: boolean,
  activeFilters: { date?: string; hasAttachment?: boolean; labels?: string[] }
) {
  const queryClient = useQueryClient();
  const searchParams = useSearchParams();
  // Get search query from URL if not provided directly
  const urlSearchQuery = searchParams.get("q") || "";
  const effectiveSearchQuery = searchQuery || urlSearchQuery;
  const isGlobalSearch = searchParams.get("global") === "true";

  console.log("useEmails hook:", { 
    apiEndpoint,
    effectiveSearchQuery,
    urlSearchQuery,
    isGlobalSearch,
    unreadOnly,
    activeFilters
  });

  // Explicitly log when unreadOnly changes to help with debugging
  useEffect(() => {
    console.log(`unreadOnly filter changed to: ${unreadOnly}`, { 
      endpoint: apiEndpoint,
      searchQuery: effectiveSearchQuery
    });
  }, [unreadOnly, apiEndpoint, effectiveSearchQuery]);

  const {
    data,
    error,
    fetchNextPage,
    hasNextPage,
    isFetching,
    isFetchingNextPage,
    refetch,
    status,
  } = useInfiniteQuery({
    queryKey: ['emails', apiEndpoint, effectiveSearchQuery, unreadOnly, activeFilters, isGlobalSearch],
    queryFn: async ({ pageParam = '' }: { pageParam: string | undefined }) => {
      try {
        // Determine appropriate endpoint based on search query
        let effectiveEndpoint = apiEndpoint;
        
        // If we have a search query, use the search endpoint
        if (effectiveSearchQuery) {
          effectiveEndpoint = '/api/gmail/search';
          console.log(`Search query detected: "${effectiveSearchQuery}" - Using search endpoint`);
        }
        
        // Build the URL with all necessary parameters
        const url = new URL(effectiveEndpoint, window.location.origin);
        
        // Add pageToken for pagination
        if (pageParam) {
          url.searchParams.append('pageToken', pageParam);
        }
        
        // Add search query if it exists
        if (effectiveSearchQuery) {
          url.searchParams.append('q', effectiveSearchQuery);
        }
        
        // Add global search parameter if enabled
        if (isGlobalSearch) {
          url.searchParams.append('global', 'true');
        }
        
        // Always pass the current section for context-aware search
        url.searchParams.append('section', apiEndpoint);
        
        // Add other filters
        url.searchParams.append('unreadOnly', unreadOnly.toString());
        url.searchParams.append('filters', JSON.stringify(activeFilters));
        
        // Add timestamp to avoid caching issues with read status
        url.searchParams.append('_t', Date.now().toString());
        
        console.log('Fetching emails with URL:', url.toString());
        
        const response = await fetch(url);
        
        if (!response.ok) {
          const errorText = await response.text();
          console.error(`Error fetching emails: ${response.status} ${response.statusText}`, errorText);
          throw new Error(`Failed to fetch emails: ${response.status} ${response.statusText}`);
        }
        
        const data = await response.json();
        return data as EmailResponse;
      } catch (error) {
        console.error('Error in email fetch:', error);
        // Return a safe default response object to prevent UI errors
        return {
          messages: [],
          nextPageToken: null,
          unreadCount: 0,
          totalCount: 0
        } as EmailResponse;
      }
    },
    getNextPageParam: (lastPage) => lastPage.nextPageToken,
    initialPageParam: '',
    refetchOnWindowFocus: false,
    staleTime: apiEndpoint.includes('/drafts') ? 5000 : 30000,
    refetchInterval: apiEndpoint.includes('/drafts') ? 5000 : false,
    retry: 1, // Only retry once to avoid flooding with errors
  });

  const { data: unreadCountData } = useQuery({
    queryKey: ['unreadCount', apiEndpoint],
    queryFn: async () => {
      if (apiEndpoint === '/api/gmail/search') {
        try {
          const response = await fetch('/api/gmail/inbox/unread/count');
          if (!response.ok) {
            return 0;
          }
          const data = await response.json();
          return data.count || 0;
        } catch (error) {
          console.error('Error fetching inbox unread count:', error);
          return 0;
        }
      }
      
      const response = await fetch('/api/gmail/unread/count');
      if (!response.ok) {
        console.warn('Failed to fetch unread count, defaulting to 0');
        return 0;
      }
      const data = await response.json();
      return data.count || 0;
    },
    refetchOnWindowFocus: false,
    staleTime: 120000, // 2 minutes stale time
    gcTime: 300000, // 5 minutes cache time
    enabled: !apiEndpoint.includes('/search') || data?.pages?.[0]?.unreadCount === undefined,
    retry: 0, // No retries to avoid flooding with errors
  });

  const emails = useMemo(() => {
    return data?.pages?.flatMap(page => page.messages) || [];
  }, [data?.pages]);

  const unreadCount = useMemo(() => {
    if (data?.pages?.[0]?.unreadCount !== undefined) {
      return data.pages[0].unreadCount;
    }
    return unreadCountData || 0;
  }, [data?.pages, unreadCountData]);

  const loading = status !== 'success';
  const loadingMore = isFetchingNextPage;

  const [isRefreshing, setIsRefreshing] = useState(false);

  const refreshEmails = useCallback(() => {
    setIsRefreshing(true);
    return refetch()
      .finally(() => {
        setTimeout(() => setIsRefreshing(false), 750);
      });
  }, [refetch]);

  return {
    emails,
    error: error as Error | null,
    fetchNextPage,
    hasNextPage,
    isFetching,
    isFetchingNextPage,
    loading,
    loadingMore,
    refetch,
    refreshEmails,
    isRefreshing,
    unreadCount,
    queryClient
  };
}
