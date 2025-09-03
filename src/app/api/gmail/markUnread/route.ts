import { NextResponse } from "next/server";
import { getGmailClient } from "@/lib/server/gmail";
import { withGoogleAuth } from "@/lib/clerk-auth";

export async function POST(request: Request) {
  return withGoogleAuth(async (accessToken) => {
    try {
      const { ids } = await request.json();
      
      if (!Array.isArray(ids) || ids.length === 0) {
        return NextResponse.json({ error: "Invalid request" }, { status: 400 });
      }

      const gmail = await getGmailClient(accessToken);

      // Mark each email as unread by adding UNREAD label
      await Promise.all(
        ids.map(id =>
          gmail.users.messages.modify({
            userId: "me",
            id,
            requestBody: {
              addLabelIds: ["UNREAD"]
            }
          })
        )
      );

      return NextResponse.json({ success: true });
    } catch (error) {
      console.error("Error marking messages as unread:", error);
      return NextResponse.json({ error: "Failed to mark messages as unread" }, { status: 500 });
    }
  });
}