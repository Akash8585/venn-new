import { NextResponse } from 'next/server';
import { getGoogleAccessToken } from '@/lib/clerk-auth';
import { getPeopleClient } from '@/lib/people';
import { currentUser } from '@clerk/nextjs/server';

// Set cache duration to 10 minutes
const CACHE_DURATION = 60 * 10;

export async function GET(request: Request) {
  try {
    // Get the request URL to extract any cache busting parameters
    const url = new URL(request.url);
    const timestamp = url.searchParams.get('t') || Date.now().toString();
    
    // Get the current user directly - this should be protected by middleware
    const user = await currentUser();
    
    if (!user) {
      console.error('Not authenticated or user not found');
      return NextResponse.json({ error: "Not authenticated" }, { status: 401 });
    }
    
    const userId = user.id;
    
    console.log(`Profile request at ${timestamp} from user:`, {
      id: userId,
      email: user?.emailAddresses[0]?.emailAddress,
      firstName: user?.firstName,
      lastName: user?.lastName
    });

    const tokenResult = await getGoogleAccessToken();
    
    if ("error" in tokenResult) {
      console.log(`Error getting token for user ${userId}:`, tokenResult.error);
      return NextResponse.json({ error: tokenResult.error }, { status: tokenResult.status });
    }
    
    const accessToken = tokenResult.accessToken;
    
    // Add explicit user ID claim to Google request
    const people = getPeopleClient(accessToken);
    const response = await people.people.get({
      resourceName: 'people/me',
      personFields: 'names,emailAddresses,photos',
      // Force no caching on Google's side
      'headers': {
        'Cache-Control': 'no-cache',
        'X-User-Identity': userId
      }
    });

    console.log(`People API response for user ${userId} at ${timestamp}:`, {
      names: response.data.names?.[0],
      email: response.data.emailAddresses?.[0]?.value,
      photoUrl: response.data.photos?.[0]?.url,
    });

    const responseData = {
      name: response.data.names?.[0]?.displayName || null,
      email: response.data.emailAddresses?.[0]?.value || null,
      photo: response.data.photos?.[0]?.url || null,
      clerkUserId: userId, // Include Clerk user ID to verify on client
      timestamp: timestamp // Include timestamp for cache verification
    };

    return NextResponse.json(
      responseData,
      {
        headers: {
          // Prevent browser caching completely
          'Cache-Control': 'no-store, max-age=0, must-revalidate',
          'Pragma': 'no-cache',
          'Expires': '0'
        },
      }
    );
  } catch (error) {
    console.error('Error fetching profile:', error);
    return NextResponse.json(
      { error: 'Failed to fetch profile' },
      { status: 500 }
    );
  }
} 