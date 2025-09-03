import { NextResponse } from "next/server";
import { getGmailClient } from "@/lib/server/gmail";
import { gmail_v1 } from "googleapis";
import { GaxiosResponse } from "gaxios";
import { withGoogleAuth } from "@/lib/clerk-auth";

export async function GET(request: Request) {
  const url = new URL(request.url);
  const userQuery = url.searchParams.get("q") || "";
  const pageToken = url.searchParams.get("pageToken") || undefined;
  const maxResults = parseInt(url.searchParams.get("maxResults") || "20", 10);
  const unreadOnly = url.searchParams.get("unreadOnly") === "true";
  
  return withGoogleAuth(async (accessToken) => {
    try {
      const gmail = await getGmailClient(accessToken);
      
      // Build the shopping search query
      // In Gmail, shopping is usually part of the promotions category
      let searchQuery = "category:purchases OR category:shopping";
      
      // Add unread filter if enabled
      if (unreadOnly) {
        searchQuery = `(${searchQuery}) is:unread`;
      }
      
      // Add any user provided query
      if (userQuery) {
        searchQuery = `(${searchQuery}) ${userQuery}`;
      }

      // Use q parameter for flexible searching
      const listRes: GaxiosResponse<gmail_v1.Schema$ListMessagesResponse> =
        await gmail.users.messages.list({
          userId: "me",
          q: searchQuery,
          maxResults: maxResults,
          pageToken: pageToken,
        });

      const messages = await Promise.all(
        (listRes.data.messages || []).map(async (msg) => {
          try {
            const res = await gmail.users.messages.get({
              userId: "me",
              id: msg.id!,
              format: "metadata",
              metadataHeaders: ["From", "Subject", "Date"],
            });
      
            const headers = res.data.payload?.headers || [];
            const labelIds = res.data.labelIds || [];
      
            return {
              id: msg.id!,
              threadId: msg.threadId,
              from: headers.find((h) => h.name === "From")?.value || "Unknown",
              subject: headers.find((h) => h.name === "Subject")?.value || "(No Subject)",
              date: headers.find((h) => h.name === "Date")?.value || "",
              snippet: res.data.snippet || "",
              isUnread: labelIds.includes("UNREAD"),
              isStarred: labelIds.includes("STARRED"),
            };
          } catch (error) {
            console.error(`Error fetching details for message ${msg.id}:`, error);
            return null;
          }
        })
      );
      
      return NextResponse.json({ 
        messages: messages.filter(Boolean),
        nextPageToken: listRes.data.nextPageToken || null 
      });
    
    } catch (error) {
      console.error('Error:', error);
      return NextResponse.json({ error: 'Failed to process request' }, { status: 500 });
    }
  });
} 