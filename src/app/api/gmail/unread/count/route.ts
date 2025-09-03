import { NextResponse } from "next/server";
import { withGoogleAuth } from "@/lib/clerk-auth";
import { getGmailClient } from "@/lib/server/gmail";

export async function GET() {
  return withGoogleAuth(async (accessToken) => {
    try {
      // Get Gmail client with access token
      const gmail = await getGmailClient(accessToken);
      
      const response = await gmail.users.messages.list({
        userId: 'me',
        q: 'is:unread in:inbox',
        maxResults: 1
      });

      return NextResponse.json({
        unreadCount: response.data.resultSizeEstimate || 0
      });
    } catch (error) {
      console.error('Error getting unread count:', error);
      return NextResponse.json(
        { error: 'Failed to get unread count' },
        { status: 500 }
      );
    }
  });
} 