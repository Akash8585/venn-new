import { NextResponse } from 'next/server';
import { getGmailClient } from '@/lib/server/gmail';
import { withGoogleAuth } from "@/lib/clerk-auth";

export async function GET() {
  return withGoogleAuth(async (accessToken) => {
    const startTime = performance.now();
    try {
      console.log('[starred/count] Starting starred count fetch');
      
      const gmail = await getGmailClient(accessToken);
      
      // Get the count of starred messages using the labels API
      console.log('[starred/count] Fetching using labels API for accuracy');
      const gmailStartTime = performance.now();
      
      const response = await gmail.users.labels.get({
        userId: "me",
        id: "STARRED",
      });
      
      const gmailEndTime = performance.now();
      console.log('[starred/count] Gmail API request timing:', {
        duration: `${(gmailEndTime - gmailStartTime).toFixed(2)}ms`
      });
      
      // Get the actual message count from the response
      const totalCount = response.data.messagesTotal || 0;
      
      console.log('[starred/count] Final starred count:', totalCount);
      
      // Return the response with proper headers
      const responseData = { count: totalCount };
      const endTime = performance.now();
      
      return NextResponse.json(responseData, {
        headers: {
          'Cache-Control': 'no-store, must-revalidate',
          'Pragma': 'no-cache',
          'Expires': '0',
          'X-Response-Time': `${(endTime - startTime).toFixed(2)}ms`
        }
      });
    } catch (error) {
      console.error('[starred/count] Error getting starred count:', error);
      const endTime = performance.now();
      
      return NextResponse.json(
        { error: 'Failed to get starred count', count: 0 },
        { 
          status: 500,
          headers: {
            'X-Response-Time': `${(endTime - startTime).toFixed(2)}ms`
          }
        }
      );
    }
  });
} 