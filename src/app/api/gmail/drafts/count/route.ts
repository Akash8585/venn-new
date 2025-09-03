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
      
      // Get the count of drafts
      const response = await gmail.users.labels.get({
        userId: "me",
        id: "DRAFT",
      });
      
      // Get the actual message count from the response
      const totalCount = response.data.messagesTotal || 0;
      
      return NextResponse.json({ 
        count: totalCount
      });
    } catch (error) {
      console.error("Error fetching drafts count:", error);
      return NextResponse.json({ error: "Failed to fetch count", count: 0 }, { status: 500 });
    }
  });
} 