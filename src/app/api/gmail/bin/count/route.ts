import { NextResponse } from "next/server";

import { getGmailClient } from "@/lib/server/gmail";
import { withGoogleAuth } from "@/lib/clerk-auth";

export async function GET() {
  return withGoogleAuth(async (accessToken) => {
    try {
      const gmail = await getGmailClient(accessToken);
      
      // Get the count of trash messages (bin is an alias for trash)
      const response = await gmail.users.labels.get({
        userId: "me",
        id: "TRASH",
      });
      const totalCount = response.data.messagesTotal || 0;
      return NextResponse.json({ count: totalCount });
    
    } catch (error) {
      console.error('Error:', error);
      return NextResponse.json({ error: 'Failed to process request' }, { status: 500 });
    }
  });
} 