import { NextResponse } from "next/server";
import { getGmailClient } from "@/lib/server/gmail";
import { withGoogleAuth } from "@/lib/clerk-auth";

export async function GET() {
  return withGoogleAuth(async (accessToken) => {
    try {
      const gmail = await getGmailClient(accessToken);

      // Get Gmail profile to get total count
      const profile = await gmail.users.getProfile({ userId: 'me' });
      const totalCount = profile.data.threadsTotal || 0;

      return NextResponse.json({ count: totalCount });
    
    } catch (error) {
      console.error('Error:', error);
      return NextResponse.json({ error: 'Failed to process request' }, { status: 500 });
    }
  });
} 