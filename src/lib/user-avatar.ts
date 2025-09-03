import { getGoogleAccessToken } from '@/lib/clerk-auth';
import { getPeopleClient } from '@/lib/people';

/**
 * Fetches the user's avatar URL from Google People API
 * @returns Promise with the user's avatar URL or null if not available
 */
export async function getUserAvatar(): Promise<string | null> {
  try {
    const tokenResult = await getGoogleAccessToken();
    
    if ("error" in tokenResult) {
      console.error("Error getting Google access token:", tokenResult.error);
      return null;
    }
    
    const accessToken = tokenResult.accessToken;
    
    const people = getPeopleClient(accessToken);
    const response = await people.people.get({
      resourceName: 'people/me',
      personFields: 'photos',
    });

    // Return the first photo URL or null if not available
    return response.data.photos?.[0]?.url || null;
  } catch (error) {
    console.error('Error fetching user avatar:', error);
    return null;
  }
} 