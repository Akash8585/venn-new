import { useQuery } from '@tanstack/react-query';

export const useMailCount = (endpoint: string) => {
  return useQuery({
    queryKey: ['mailCount', endpoint],
    queryFn: async () => {
      try {
        // Validate endpoint
        if (!endpoint) {
          console.error('[useMailCount] Invalid endpoint:', endpoint);
          return 0;
        }

        // Determine the correct API URL based on endpoint
        let url;
        if (endpoint === 'inbox') {
          // For inbox specifically, we want unread count
          url = '/api/gmail/inbox/unread/count';
        } else {
          // For all other endpoints, use the standard count endpoint
          url = `/api/gmail/${endpoint}/count`;
        }
        
        // Track request timing in dev mode only
        const startTime = process.env.NODE_ENV === 'development' ? performance.now() : 0;
        const response = await fetch(url, { 
          // Add cache control headers for better performance
          cache: 'no-store' // Don't cache - we need fresh counts
        });
        
        if (process.env.NODE_ENV === 'development') {
          const endTime = performance.now();
          console.log(`[useMailCount] Request timing for ${endpoint}:`, {
            duration: `${(endTime - startTime).toFixed(2)}ms`,
            status: response.status,
            statusText: response.statusText
          });
        }

        if (!response.ok) {
          if (response.status === 401) {
            console.error(`[useMailCount] Auth error for ${endpoint}:`, {
              status: response.status,
              statusText: response.statusText
            });
            // Special error for auth issues
            const error = new Error(`Auth error: ${response.statusText}`);
            (error as any).status = 401;
            throw error;
          }
          
          console.error(`[useMailCount] Failed to fetch count for ${endpoint}:`, {
            status: response.status,
            statusText: response.statusText,
            url
          });
          return 0; // Return 0 instead of throwing to avoid UI errors
        }

        const data = await response.json();
        
        if (process.env.NODE_ENV === 'development') {
          console.log(`[useMailCount] Raw API response for ${endpoint}:`, {
            data
          });
        }

        // Validate response structure
        if (!data || typeof data !== 'object') {
          console.error(`[useMailCount] Invalid response format for ${endpoint}:`, data);
          return 0;
        }

        // Handle different response formats based on endpoint
        if (endpoint === 'inbox') {
          // For inbox, we expect unreadCount
          if (typeof data.unreadCount === 'number') {
            return data.unreadCount;
          }
        } else {
          // For all other endpoints, we expect count
          if (typeof data.count === 'number') {
            return data.count;
          }
        }
        
        // If we didn't find a valid count in the expected format,
        // look for any numeric property that could be a count
        const countProperties = ['count', 'unreadCount', 'total', 'messagesTotal'];
        for (const prop of countProperties) {
          if (prop in data && typeof data[prop] === 'number') {
            console.log(`[useMailCount] Using fallback count property '${prop}' for ${endpoint}`);
            return data[prop];
          }
        }
        
        console.error(`[useMailCount] No valid count found for ${endpoint}:`, data);
        return 0;
      } catch (error) {
        console.error(`[useMailCount] Error fetching count for ${endpoint}:`, error);
        // Don't rethrow - always return a number to avoid UI errors
        return 0;
      }
    },
    staleTime: 60000, // Data is considered fresh for 1 minute (reduced from 5 minutes)
    gcTime: 300000, // Cache is kept for 5 minutes (reduced from 10 minutes)
    retry: 1, // Retry failed requests once
    retryDelay: 2000, // Wait 2 seconds between retries (reduced from 3 seconds)
    refetchOnWindowFocus: true, // Refetch when window regains focus to keep counts updated
    refetchOnMount: true, // Refetch when component mounts
    refetchOnReconnect: true, // Refetch when network reconnects
    refetchInterval: 300000, // Automatically refetch every 5 minutes to keep counts fresh
  });
}; 