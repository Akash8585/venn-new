import { NextResponse } from "next/server";

import { getGmailClient } from "@/lib/server/gmail";
import { withGoogleAuth } from "@/lib/clerk-auth";

export async function GET() {
  return withGoogleAuth(async (accessToken) => {
    try {
      const gmail = await getGmailClient(accessToken);
      
      // For shopping, we use a search query since it's not a standard Gmail category
      const response = await gmail.users.messages.list({
        userId: "me",
        q: "category:purchases OR category:shopping OR subject:order OR subject:purchase",
        maxResults: 1,
      });
      
      // For categories like shopping, we might need to rely on this estimate
      const estimatedCount = response.data.resultSizeEstimate || 0;
      
      return NextResponse.json({ count: estimatedCount });
    
    } catch (error) {
      console.error('Error:', error);
      return NextResponse.json({ error: 'Failed to process request' }, { status: 500 });
    }
  });
} 