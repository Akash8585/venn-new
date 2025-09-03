import { NextResponse } from 'next/server';

import { getGmailClient } from "@/lib/server/gmail";
import { withGoogleAuth } from "@/lib/clerk-auth";

// Map of section endpoints to corresponding Gmail search terms
const SECTION_SEARCH_MAPPING: Record<string, string> = {
  '/api/gmail/inbox': 'in:inbox',
  '/api/gmail/sent': 'in:sent',
  '/api/gmail/drafts': 'is:draft',
  '/api/gmail/starred': 'is:starred',
  '/api/gmail/trash': 'in:trash',
  '/api/gmail/junk': 'in:spam',
  '/api/gmail/all': 'in:anywhere',
  '/api/gmail/social': 'category:social',
  '/api/gmail/promotions': 'category:promotions'
};

export async function GET(request: Request) {
  const url = new URL(request.url);
  const searchParams = url.searchParams;
  const q = searchParams.get("q") || "";
  const pageToken = searchParams.get("pageToken");
  const maxResults = parseInt(searchParams.get("maxResults") || "20", 10);
  const isGlobalSearch = searchParams.get("global") === "true";
  const section = searchParams.get("section") || "/api/gmail/inbox";
  const unreadOnly = searchParams.get("unreadOnly") === "true";
  
  console.log("Search API called:", { 
    q, 
    pageToken, 
    maxResults, 
    isGlobalSearch, 
    section, 
    unreadOnly 
  });
  
  if (!q) {
    return NextResponse.json({
      messages: [],
      nextPageToken: null
    });
  }
  
  return withGoogleAuth(async (accessToken) => {
    try {
      const gmail = await getGmailClient(accessToken);
      
      // Build the search query
      let searchQuery = q;
      
      // If unread only filter is active, add it to the search query
      if (unreadOnly) {
        searchQuery = `is:unread (${searchQuery})`;
      }
      
      // If not global search, restrict to the current section
      if (!isGlobalSearch) {
        const sectionFilter = SECTION_SEARCH_MAPPING[section] || 'in:inbox';
        // Make sure the search syntax is correct by wrapping the user's query in parentheses
        searchQuery = `${sectionFilter} (${searchQuery})`;
      }
      
      console.log("Executing Gmail search with query:", searchQuery);
      
      // Fetch messages that match the search query
      console.log("Making Gmail API call with params:", {
        userId: "me",
        q: searchQuery,
        maxResults,
        pageToken: pageToken || undefined,
      });
      
      const response = await gmail.users.messages.list({
        userId: "me",
        q: searchQuery,
        maxResults,
        pageToken: pageToken || undefined,
      });

      const messages = response.data.messages || [];
      const nextPageToken = response.data.nextPageToken || null;
      
      if (messages.length === 0) {
        console.log("No search results found");
        return NextResponse.json({
          messages: [],
          nextPageToken: null
        });
      }

      console.log(`Found ${messages.length} search results`);

      // Get detailed message data
      const messageDetails = await Promise.all(
        messages.map(async (message) => {
          try {
            const details = await gmail.users.messages.get({
              userId: "me",
              id: message.id!,
              format: "metadata",
              metadataHeaders: ["From", "Subject", "Date"],
            });
            
            const headers = details.data.payload?.headers || [];
            const labelIds = details.data.labelIds || [];
            
            const result = {
              id: message.id,
              threadId: message.threadId,
              from: headers.find(h => h.name === "From")?.value || "Unknown",
              subject: headers.find(h => h.name === "Subject")?.value || "(No Subject)",
              date: headers.find(h => h.name === "Date")?.value || "",
              snippet: details.data.snippet || "",
              isUnread: labelIds.includes("UNREAD"),
              isStarred: labelIds.includes("STARRED"),
              labels: labelIds.filter(label => 
                !["UNREAD", "STARRED", "INBOX", "SENT", "DRAFT", "SPAM", "TRASH"].includes(label)
              )
            };
            
            // Debugging log for each message's properties
            console.log(`Processing search result ${message.id}:`, {
              subject: result.subject,
              isUnread: result.isUnread,
              isStarred: result.isStarred,
              labelIds
            });
            
            return result;
          } catch (error) {
            console.error(`Error fetching details for message ${message.id}:`, error);
            return null;
          }
        })
      );

      return NextResponse.json({
        messages: messageDetails.filter(Boolean),
        nextPageToken
      });
    
    } catch (error) {
      console.error("Error searching messages:", error);
      return NextResponse.json({ error: "Failed to search messages" }, { status: 500 });
    }
  });
} 