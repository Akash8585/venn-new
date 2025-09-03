import { NextResponse } from "next/server";

import { getGmailClient } from "@/lib/server/gmail";
import { getHeaderValue } from "@/lib/email";
import { withGoogleAuth } from "@/lib/clerk-auth";

export async function GET(request: Request) {
  const url = new URL(request.url);
  const pageToken = url.searchParams.get("pageToken");
  const userQuery = url.searchParams.get("q");
  const unreadOnly = url.searchParams.get("unreadOnly") === "true";
  
  return withGoogleAuth(async (accessToken) => {
    try {
      const gmail = await getGmailClient(accessToken);
      
      // Build the search query
      let searchQuery = "in:spam";
      
      // Add unread filter if enabled
      if (unreadOnly) {
        searchQuery += " is:unread";
      }
      
      if (userQuery) {
        // If user's query already includes the spam context, use it as is
        // Otherwise, combine with the spam context
        if (!userQuery.includes("in:spam")) {
          searchQuery = `${searchQuery} ${userQuery}`;
        } else {
          searchQuery = userQuery;
          // If user provided their own query but we need to add unread filter
          if (unreadOnly && !searchQuery.includes("is:unread")) {
            searchQuery += " is:unread";
          }
        }
      }

      // Get messages from spam folder with search query
      const response = await gmail.users.messages.list({
        userId: "me",
        q: searchQuery,
        maxResults: 20,
        pageToken: pageToken || undefined,
        includeSpamTrash: true, // Important to include spam
      });

      const messages = response.data.messages || [];
      const nextPageToken = response.data.nextPageToken;

      // Get message details
      const messageDetails = await Promise.all(
        messages.map(async (message) => {
          try {
            const details = await gmail.users.messages.get({
              userId: "me",
              id: message.id!,
              format: "metadata",
              metadataHeaders: ["From", "Subject", "Date", "To"],
            });

            const headers = details.data.payload?.headers || [];
            const labelIds = details.data.labelIds || [];

            return {
              id: message.id,
              threadId: message.threadId,
              from: getHeaderValue(headers, "From"),
              to: getHeaderValue(headers, "To"),
              subject: getHeaderValue(headers, "Subject") || "(No Subject)",
              date: getHeaderValue(headers, "Date"),
              snippet: details.data.snippet || "",
              isUnread: labelIds.includes("UNREAD"),
              isStarred: labelIds.includes("STARRED"),
              labels: labelIds
            };
          } catch (error) {
            console.error(`Error fetching details for message ${message.id}:`, error);
            return null;
          }
        })
      );

      // Filter out any failed message fetches
      const validMessages = messageDetails.filter(msg => msg !== null);

      return NextResponse.json({
        messages: validMessages,
        nextPageToken: nextPageToken || null,
      });
    
    } catch (error) {
      console.error('Error:', error);
      return NextResponse.json({ error: 'Failed to process request' }, { status: 500 });
    }
  });
} 