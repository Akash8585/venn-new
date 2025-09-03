/* eslint-disable @typescript-eslint/no-unused-vars */

import { NextResponse } from "next/server";
import { withGoogleAuth } from "@/lib/clerk-auth";
import { getGmailClient } from "@/lib/server/gmail";
import { getHeaderValue, parseEmailAddress } from "@/lib/email";
import { GMAIL_LABELS, getLabelCount } from "@/lib/gmail/labels";

export async function GET(request: Request) {
  return withGoogleAuth(async (accessToken) => {
    try {
      const { searchParams } = new URL(request.url);
      const pageToken = searchParams.get('pageToken');
      const query = searchParams.get('q');
      const unreadOnly = searchParams.get('unreadOnly') === 'true';
      const labels = searchParams.get('labels')?.split(',').filter(Boolean);
      const hasAttachment = searchParams.get('hasAttachment') === 'true';

      const gmail = await getGmailClient(accessToken);

      // Build the search query
      let searchQuery = 'in:inbox';
      if (unreadOnly) {
        searchQuery += ' is:unread';
      }
      if (query) {
        searchQuery += ` ${query}`;
      }
      if (hasAttachment) {
        searchQuery += ' has:attachment';
      }
      if (labels?.length) {
        searchQuery += ` (${labels.map(label => `label:${label}`).join(' OR ')})`;
      }

      // Fetch messages with search query and pagination
      const response = await gmail.users.messages.list({
        userId: 'me',
        maxResults: 20,
        pageToken: pageToken || undefined,
        q: searchQuery
      });

      const messages = response.data.messages || [];
      const nextPageToken = response.data.nextPageToken;

      // Get accurate unread count using labels API
      const { unread: unreadCount } = await getLabelCount(gmail, GMAIL_LABELS.INBOX);

      // Fetch details for each message
      const messageDetails = await Promise.all(
        messages.map(async (message) => {
          if (!message.id) return null;
          
          try {
            const details = await gmail.users.messages.get({
              userId: 'me',
              id: message.id,
              format: 'full',
            });

            const headers = details.data.payload?.headers || [];
            const labelIds = details.data.labelIds || [];
            const fromHeader = getHeaderValue(headers, 'From');
            const { name: fromName, email: fromEmail } = parseEmailAddress(fromHeader);

            // Extract message body from payload
            let body = '';
            const payload = details.data.payload;
            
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

            // DEBUG: Log label information
            console.log(`Message ${message.id} - Labels:`, labelIds);
            console.log(`Message ${message.id} - isUnread:`, labelIds.includes('UNREAD'));

            return {
              id: message.id,
              threadId: message.threadId,
              from: fromHeader,
              subject: getHeaderValue(headers, 'Subject') || 'No Subject',
              date: getHeaderValue(headers, 'Date'),
              snippet: details.data.snippet || '',
              isUnread: labelIds.includes('UNREAD'),
              isStarred: labelIds.includes('STARRED'),
              labels: labelIds.filter(label => 
                !['INBOX', 'UNREAD', 'SENT', 'DRAFT'].includes(label)
              ),
              body: body
            };
          } catch (error) {
            console.error(`Error fetching details for message ${message.id}:`, error);
            return null;
          }
        })
      );

      // Filter out any failed message fetches
      const validMessages = messageDetails.filter((msg): msg is NonNullable<typeof msg> => msg !== null);

      // DEBUG: Log final message data
      console.log("Final message data:", validMessages.map(msg => ({ id: msg.id, subject: msg.subject, isUnread: msg.isUnread })));

      return NextResponse.json({
        messages: validMessages,
        nextPageToken,
        unreadCount,
      });

    } catch (error) {
      console.error('Error in Gmail inbox API:', error);
      return NextResponse.json(
        { error: 'Failed to fetch messages' },
        { status: 500 }
      );
    }
  });
}