import { NextResponse } from "next/server";
import { getGmailClient } from "@/lib/server/gmail";
import { withGoogleAuth } from "@/lib/clerk-auth";

export async function GET() {
  return withGoogleAuth(async (accessToken) => {
    const startTime = performance.now();
    try {
      console.log('[unread/count] Starting unread count fetch');
      
      // Get authenticated Gmail client using Clerk
      const gmail = await getGmailClient(accessToken);
      
      // Get unread count using the labels API - this is the most accurate method
      console.log('[unread/count] Fetching using labels API for accuracy');
      const gmailStartTime = performance.now();
      
      // Get label info for INBOX - this includes unread count
      const response = await gmail.users.labels.get({
        userId: 'me',
        id: 'INBOX',
      });
      
      const gmailEndTime = performance.now();
      console.log('[unread/count] Gmail API request timing:', {
        duration: `${(gmailEndTime - gmailStartTime).toFixed(2)}ms`
      });

      // Get the unread count from the response
      const unreadCount = response.data.messagesUnread || 0;
      
      // TEMP LOG: Print label details for debugging
      console.log('TEMP LOG: Gmail Label Details:');
      console.log(`  - Label name: ${response.data.name}`);
      console.log(`  - Total messages: ${response.data.messagesTotal}`);
      console.log(`  - Unread messages: ${response.data.messagesUnread}`);

      console.log('[unread/count] Final unread count:', unreadCount);

      // Return the response in the expected format
      const responseData = { unreadCount };
      const endTime = performance.now();
      console.log('[unread/count] Total request timing:', {
        duration: `${(endTime - startTime).toFixed(2)}ms`
      });

      return NextResponse.json(responseData, {
        headers: {
          'Cache-Control': 'no-store, must-revalidate',
          'Pragma': 'no-cache',
          'Expires': '0',
          'X-Response-Time': `${(endTime - startTime).toFixed(2)}ms`
        }
      });
    } catch (error) {
      const endTime = performance.now();
      console.error('[unread/count] Error getting unread count:', error);
      return NextResponse.json(
        { error: 'Failed to get unread count' },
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
