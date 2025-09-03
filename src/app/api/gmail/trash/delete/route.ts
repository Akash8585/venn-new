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

      // Permanently delete each email
      await Promise.all(
        ids.map(id =>
          gmail.users.messages.delete({
            userId: "me",
            id,
          })
        )
      );

      return NextResponse.json({ success: true });
    } catch (error) {
      console.error("Error permanently deleting messages:", error);
      return NextResponse.json({ error: "Failed to permanently delete messages" }, { status: 500 });
    }
  });
}