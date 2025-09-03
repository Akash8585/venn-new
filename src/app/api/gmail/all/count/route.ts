import { NextResponse } from "next/server";
import { withGoogleAuth } from "@/lib/clerk-auth";
import { getGmailClient } from "@/lib/server/gmail";

export async function GET() {
  return withGoogleAuth(async (accessToken) => {
    try {
      // Get Gmail client with access token
      const gmail = await getGmailClient(accessToken);
      
      // Get Gmail profile to get total count
      const profile = await gmail.users.getProfile({ userId: 'me' });
      const totalCount = profile.data.threadsTotal || 0;

      return NextResponse.json({ count: totalCount });
    } catch (error) {
      console.error('Error fetching all mail count:', error);
      return NextResponse.json(
        { error: "Failed to fetch count" },
        { status: 500 }
      );
    }
  });
} 