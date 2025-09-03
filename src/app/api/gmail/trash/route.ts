import { NextRequest, NextResponse } from "next/server";

import { getGmailClient } from "@/lib/server/gmail";
import { withGoogleAuth } from "@/lib/clerk-auth";

export async function POST(request: NextRequest) {
  return withGoogleAuth(async (accessToken) => {
    try {
      const { ids } = await request.json();
      
      if (!Array.isArray(ids) || ids.length === 0) {
        return NextResponse.json({ error: "Invalid request" }, { status: 400 });
      }

      const gmail = await getGmailClient(accessToken);

      // Move each email to trash by adding TRASH label and removing INBOX label
      await Promise.all(
        ids.map(id =>
          gmail.users.messages.modify({
            userId: "me",
            id,
            requestBody: {
              addLabelIds: ["TRASH"],
              removeLabelIds: ["INBOX"]
            }
          })
        )
      );

      return NextResponse.json({ success: true });
    } catch (error) {
      console.error("Error trashing messages:", error);
      return NextResponse.json({ error: "Failed to trash messages" }, { status: 500 });
    }
  });
}

// Add GET endpoint for count
export async function GET() {
  return withGoogleAuth(async (accessToken) => {
    try {
      const gmail = getGmailClient(accessToken);
      
      // Get the count of trash messages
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