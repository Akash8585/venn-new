/* eslint-disable @typescript-eslint/no-unused-vars */

import { NextResponse } from "next/server";

import { getGmailClient } from "@/lib/server/gmail";
import { gmail_v1 } from "googleapis";
import { GaxiosResponse } from "gaxios";
import { withGoogleAuth } from "@/lib/clerk-auth";

export async function GET() {
  return withGoogleAuth(async (accessToken) => {
    try {
      const gmail = await getGmailClient(accessToken);
      
      // Try to get label information for the category
      try {
        const response = await gmail.users.labels.get({
          userId: "me",
          id: "CATEGORY_SOCIAL",
        });
        
        const totalCount = response.data.messagesTotal || 0;
        return NextResponse.json({ count: totalCount });
      } catch (labelError) {
        // If label not found, use search approach as fallback
        const response = await gmail.users.messages.list({
          userId: "me",
          q: "category:social",
          maxResults: 1,
        });
        
        // For categories, we might need to rely on this estimate
        const estimatedCount = response.data.resultSizeEstimate || 0;
        
        return NextResponse.json({ count: estimatedCount });
      }
    
    } catch (error) {
      console.error('Error:', error);
      return NextResponse.json({ error: 'Failed to process request' }, { status: 500 });
    }
  });
} 