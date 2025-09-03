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

      // Process in smaller batches to avoid rate limits
      const batchSize = 50; // Increased batch size for faster processing
      const batches = [];
      
      for (let i = 0; i < ids.length; i += batchSize) {
        batches.push(ids.slice(i, i + batchSize));
      }

      // Process all batches in parallel with Promise.allSettled
      // Make sure we give enough time for API to complete and persist changes
      // No abort controller - we need to ensure the API call completes fully
      
      const results = await Promise.allSettled(
        batches.map(async (batch) => {
          try {
            // Use a more robust retry mechanism
            let retries = 0;
            const MAX_RETRIES = 2;
            
            while (retries <= MAX_RETRIES) {
              try {
                await Promise.all(
                  batch.map(id =>
                    gmail.users.messages.modify({
                      userId: "me",
                      id,
                      requestBody: {
                        removeLabelIds: ["UNREAD"]
                      }
                    })
                  )
                );
                console.log(`Successfully marked ${batch.length} emails as read`);
                return { success: true, batch };
              } catch (error) {
                retries++;
                if (retries > MAX_RETRIES) throw error;
                console.log(`Retrying batch (attempt ${retries})`);
                // Small wait between retries
                await new Promise(r => setTimeout(r, 200));
              }
            }
            // We should never get here due to the throw above
            return { success: true, batch };
          } catch (error) {
            console.error("Error processing batch after retries:", error);
            return { success: false, batch, error };
          }
        })
      );

      // Count successful and failed operations
      const successful = results.filter(r => r.status === 'fulfilled' && r.value.success).length * batchSize;
      const failed = results.filter(r => r.status === 'rejected' || !r.value.success).length * batchSize;

      // Return immediately with status
      return NextResponse.json({ 
        success: true,
        stats: {
          total: ids.length,
          successful,
          failed
        }
      });
    } catch (error) {
      console.error("Error marking messages as read:", error);
      return NextResponse.json({ 
        error: "Failed to mark messages as read",
        details: error instanceof Error ? error.message : "Unknown error"
      }, { status: 500 });
    }
  });
}