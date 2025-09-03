import { NextResponse } from 'next/server';
import { getGmailClient } from '@/lib/server/gmail';
import { parseGmailMessage } from '@/lib/gmail/parser';
import { withGoogleAuth } from "@/lib/clerk-auth";

export async function GET(request: Request) {
  const url = new URL(request.url);
  const pageToken = url.searchParams.get('pageToken');
  const maxResults = parseInt(url.searchParams.get('maxResults') || '20', 10);
  const unreadOnly = url.searchParams.get('unreadOnly') === 'true';
  
  return withGoogleAuth(async (accessToken) => {
    try {
      const gmail = await getGmailClient(accessToken);

      // Build the search query
      let searchQuery = 'is:starred';
      if (unreadOnly) {
        searchQuery += ' is:unread';
      }

      // Get starred messages
      const response = await gmail.users.messages.list({
        userId: 'me',
        maxResults,
        pageToken: pageToken || undefined,
        q: searchQuery,
      });

      const messages = response.data.messages || [];
      const nextPageToken = response.data.nextPageToken;

      // Get full message details
      const messageDetails = await Promise.all(
        messages.map(async (message) => {
          const details = await gmail.users.messages.get({
            userId: 'me',
            id: message.id!,
            format: 'metadata',
            metadataHeaders: ['From', 'Subject', 'Date'],
          });
          return parseGmailMessage(details.data);
        })
      );

      return NextResponse.json({
        messages: messageDetails,
        nextPageToken,
      });
    
    } catch (error) {
      console.error('Error:', error);
      return NextResponse.json({ error: 'Failed to process request' }, { status: 500 });
    }
  });
} 