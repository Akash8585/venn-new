import { NextResponse } from "next/server";

import { getGmailClient } from "@/lib/server/gmail";
import { getHeaderValue } from "@/lib/email";
import { withGoogleAuth } from "@/lib/clerk-auth";

export async function GET(request: Request) {
  const url = new URL(request.url);
  const pageToken = url.searchParams.get("pageToken");
  const maxResults = parseInt(url.searchParams.get("maxResults") || "20", 10);

  return withGoogleAuth(async (accessToken) => {
    try {
      const gmail = await getGmailClient(accessToken);

      const draftList = await gmail.users.drafts.list({
        userId: "me",
        maxResults,
        pageToken: pageToken || undefined,
      });

      const drafts = draftList.data.drafts || [];
      const nextPageToken = draftList.data.nextPageToken;

      const messages = await Promise.all(
        drafts.map(async (draft) => {
          try {
            const res = await gmail.users.drafts.get({
              userId: "me",
              id: draft.id!,
              format: "metadata",
            });

            const headers = res.data.message?.payload?.headers || [];

            return {
              id: draft.id!,
              threadId: res.data.message?.threadId,
              from: getHeaderValue(headers, "From") || "Unknown",
              to: getHeaderValue(headers, "To"),
              subject: getHeaderValue(headers, "Subject") || "(No Subject)",
              date: getHeaderValue(headers, "Date") || "",
              snippet: res.data.message?.snippet || "",
            };
          } catch (error) {
            console.error(`Error fetching details for draft ${draft.id}:`, error);
            return null;
          }
        })
      );

      // Filter out any failed draft fetches
      const validDrafts = messages.filter(Boolean);

      return NextResponse.json({
        messages: validDrafts,
        nextPageToken: nextPageToken || null,
      });
    } catch (err) {
      console.error("Error fetching drafts:", err);
      return NextResponse.json({ error: "Failed to fetch drafts" }, { status: 500 });
    }
  });
}
