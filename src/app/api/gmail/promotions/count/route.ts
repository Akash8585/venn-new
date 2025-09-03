/* eslint-disable @typescript-eslint/no-unused-vars */

import { NextResponse } from "next/server";
import { withGoogleAuth } from "@/lib/clerk-auth";
import { getGmailClient } from "@/lib/server/gmail";
import { gmail_v1 } from "googleapis";
import { GaxiosResponse } from "gaxios";

export async function GET() {
  return withGoogleAuth(async (accessToken) => {
    const gmail = await getGmailClient(accessToken);

    try {
      // Try to get label information for the category
      try {
        const response = await gmail.users.labels.get({
          userId: "me",
          id: "CATEGORY_PROMOTIONS",
        });
        
        const totalCount = response.data.messagesTotal || 0;
        return NextResponse.json({ count: totalCount });
      } catch (labelError) {
        // If label not found, use search approach as fallback
        const response = await gmail.users.messages.list({
          userId: "me",
          q: "category:promotions",
          maxResults: 1,
        });
        
        // For categories, we might need to rely on this estimate
        const estimatedCount = response.data.resultSizeEstimate || 0;
        
        return NextResponse.json({ count: estimatedCount });
      }
    } catch (error) {
      console.error("Error fetching promotions count:", error);
      return NextResponse.json({ error: "Failed to fetch count", count: 0 }, { status: 500 });
    }
  });
} 