import { NextResponse } from "next/server";
import { getGmailClient } from "@/lib/server/gmail";
import { withGoogleAuth } from "@/lib/clerk-auth";

export async function POST(request: Request) {
  return withGoogleAuth(async (accessToken) => {
    try {
      const gmail = await getGmailClient(accessToken);
      const { id } = await request.json();

      if (!id) {
        return NextResponse.json({ error: "Draft ID is required" }, { status: 400 });
      }

      // Delete the draft
      await gmail.users.drafts.delete({
        userId: 'me',
        id: id
      });

      return NextResponse.json({ success: true });
    } catch (error) {
      console.error('Error deleting draft:', error);
      return NextResponse.json({ error: 'Failed to delete draft' }, { status: 500 });
    }
  });
}