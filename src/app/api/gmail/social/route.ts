import { NextResponse } from "next/server";
import { getGmailClient } from "@/lib/server/gmail";
import { gmail_v1 } from "googleapis";
import { GaxiosResponse } from "gaxios";
import { withGoogleAuth } from "@/lib/clerk-auth";

export async function GET(request: Request) {
  return withGoogleAuth(async (accessToken) => {
    try {
      // Get URL parameters
      const url = new URL(request.url);
      const userQuery = url.searchParams.get('q') || '';
      const maxResults = parseInt(url.searchParams.get('maxResults') || '20', 10);
      const pageToken = url.searchParams.get('pageToken') || undefined;
      const unreadOnly = url.searchParams.get('unreadOnly') === 'true';

      // Get Gmail client
      const gmail = await getGmailClient(accessToken);

      // Build the search query
      let searchQuery = "category:social";
      
      // Add unread filter if enabled
      if (unreadOnly) {
        searchQuery += " is:unread";
      }
      
      if (userQuery) {
        // If user's query already includes the category context, use it as is
        // Otherwise, combine with the category context
        if (!userQuery.includes("category:social")) {
          searchQuery = `${searchQuery} ${userQuery}`;
        } else {
          searchQuery = userQuery;
          // If user provided their own query but we need to add unread filter
          if (unreadOnly && !searchQuery.includes("is:unread")) {
            searchQuery += " is:unread";
          }
        }
      }

      // Use q parameter instead of labelIds for more flexible searching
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
            // Change format from metadata to full to get the complete message body
            const res = await gmail.users.messages.get({
              userId: "me",
              id: msg.id!,
              format: "full", // Changed from "metadata" to "full"
            });
      
            const headers = res.data.payload?.headers || [];
            
            // Extract message body from payload
            let body = '';
            const payload = res.data.payload;
            
            if (payload) {
              // Handle different message structures
              if (payload.parts && payload.parts.length > 0) {
                // Multipart message - find HTML part first, then plain text
                const htmlPart = payload.parts.find(part => part.mimeType === 'text/html');
                const textPart = payload.parts.find(part => part.mimeType === 'text/plain');
                
                if (htmlPart && htmlPart.body && htmlPart.body.data) {
                  body = Buffer.from(htmlPart.body.data, 'base64').toString('utf-8');
                } else if (textPart && textPart.body && textPart.body.data) {
                  // Convert plain text to simple HTML
                  const textContent = Buffer.from(textPart.body.data, 'base64').toString('utf-8');
                  body = `<div style="font-family: sans-serif; white-space: pre-wrap;">${textContent}</div>`;
                }
              } else if (payload.body && payload.body.data) {
                // Simple message structure
                const content = Buffer.from(payload.body.data, 'base64').toString('utf-8');
                
                if (payload.mimeType === 'text/html') {
                  body = content;
                } else {
                  // Convert plain text to simple HTML
                  body = `<div style="font-family: sans-serif; white-space: pre-wrap;">${content}</div>`;
                }
              }
            }
      
            return {
              id: msg.id!,
              threadId: msg.threadId,
              from: headers.find((h) => h.name === "From")?.value || "Unknown",
              subject: headers.find((h) => h.name === "Subject")?.value || "(No Subject)",
              date: headers.find((h) => h.name === "Date")?.value || "",
              snippet: res.data.snippet || "",
              isUnread: res.data.labelIds?.includes('UNREAD'),
              isStarred: res.data.labelIds?.includes('STARRED'),
              body: body // Include the extracted body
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