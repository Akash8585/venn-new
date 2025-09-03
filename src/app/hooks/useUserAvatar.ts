import { useUser } from '@clerk/nextjs';
import { useUserProfile } from './useUserProfile';
import { useEffect } from 'react';

/**
 * React hook to get the user's avatar from Clerk or Google People API
 * Leverages the centralized profile hook to reduce API calls
 * @returns Object containing the avatar URL and loading state
 */
export function useUserAvatar() {
  const { user } = useUser();
  const { data: profileData, isLoading: isProfileLoading, error: profileError } = useUserProfile();
  
  // Debug logging to identify avatar source issues
  useEffect(() => {
    if (user && profileData) {
      console.log('Avatar sources:', {
        clerkAvatar: user.imageUrl ? 'available' : 'none',
        googleAvatar: profileData.photo ? 'available' : 'none',
        userIdMatches: profileData.clerkUserId ? (profileData.clerkUserId === user.id) : 'unknown'
      });
    }
  }, [user, profileData]);
  
  // Ensure we don't use mismatched profile data 
  const useGooglePhoto = profileData?.photo && 
    (!profileData.clerkUserId || profileData.clerkUserId === user?.id);
  
  // Prefer Clerk avatar if available, only use Google photo if it matches current user
  const avatar = user?.imageUrl || (useGooglePhoto ? profileData?.photo : null);
  
  return { 
    avatar, 
    isLoading: isProfileLoading, 
    error: profileError?.message || null 
  };
} 