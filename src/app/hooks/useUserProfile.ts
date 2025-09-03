import { useQuery } from "@tanstack/react-query";
import { useUser, useAuth } from "@clerk/nextjs";
import { useState, useEffect } from "react";

export interface UserProfileData {
  name: string | null;
  email: string | null;
  photo: string | null;
  clerkUserId?: string | null;
  timestamp?: string | null;
}

/**
 * Hook for fetching and caching user profile data from Google People API
 * Uses React Query for caching to prevent unnecessary API calls
 */
export function useUserProfile() {
  const { user } = useUser();
  const { userId } = useAuth();
  // Add state to track login time to force fresh data
  const [loginTimestamp, setLoginTimestamp] = useState(Date.now());
  
  // Reset timestamp when user changes
  useEffect(() => {
    if (user?.id) {
      console.log(`useUserProfile: User changed to ${user.id}, refreshing data`);
      setLoginTimestamp(Date.now());
    }
  }, [user?.id]);

  return useQuery<UserProfileData>({
    queryKey: ["userProfile", user?.id, loginTimestamp],
    queryFn: async () => {
      // Add a cache-busting parameter to the URL
      const timestamp = Date.now();
      const res = await fetch(`/api/people/profile?t=${timestamp}`);
      
      if (!res.ok) {
        throw new Error(`Failed to fetch profile data: ${res.statusText}`);
      }
      
      const data = await res.json();
      
      // Verify the data is for the current user
      if (userId && data.clerkUserId && data.clerkUserId !== userId) {
        console.error(`Profile data mismatch! Current: ${userId}, Response: ${data.clerkUserId}`);
        throw new Error("Profile data is for a different user");
      }
      
      console.log(`Profile data fetched at ${timestamp} for user ${userId || 'unknown'}:`, {
        name: data.name,
        email: data.email?.substring(0, 5) + '...',
        hasPhoto: !!data.photo,
        clerkUserId: data.clerkUserId,
        responseTimestamp: data.timestamp
      });
      
      return data;
    },
    enabled: !!user && !!userId,
    staleTime: 10 * 60 * 1000, // 10 minutes
    cacheTime: 15 * 60 * 1000, // 15 minutes
    networkMode: 'always', // Always prefer network requests
    // Always refetch on window focus
    refetchOnWindowFocus: true
  });
} 