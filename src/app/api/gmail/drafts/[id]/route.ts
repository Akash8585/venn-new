import { type NextRequest } from 'next/server';
import { NextResponse } from 'next/server';

import { getGmailClient } from "@/lib/server/gmail";
import { withGoogleAuth } from "@/lib/clerk-auth";

// Helper function to parse email recipients
function parseRecipients(value: string | undefined): string[] {
  if (!value) return [];
  
  // Extract email addresses from the recipient string
  const matches = value.match(/[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}/g);
  return matches || [];
}

// Helper function to decode base64 data
function decodeBase64(data: string): string {
  try {
    // Replace URL safe chars
    const sanitized = data.replace(/-/g, '+').replace(/_/g, '/');
    return Buffer.from(sanitized, 'base64').toString('utf-8');
  } catch (err) {
    console.error('Error decoding base64 data:', err);
    return '';
  }
}

export async function GET(
  request: NextRequest,
  context: { params: { id: string } }
): Promise<NextResponse> {
  // Extract the ID outside of the withGoogleAuth function
  const draftId = context.params.id;
  const format = request.nextUrl.searchParams.get('format') || 'full';
  const debug = request.nextUrl.searchParams.get('debug') === '1';

  console.log(`Fetching draft with ID: ${draftId}, format: ${format}`);

  return withGoogleAuth(async (accessToken) => {
    try {
      const gmail = await getGmailClient(accessToken);

      // Get the draft data
      const response = await gmail.users.drafts.get({
        userId: "me",
        id: draftId,
        format: format as any
      });

      if (!response.data) {
        return NextResponse.json({ error: "Draft not found" }, { status: 404 });
      }

      // Extract the draft message
      const message = response.data.message;
      
      if (!message) {
        return NextResponse.json({ error: "Draft message is empty" }, { status: 404 });
      }

      // Extract headers
      const headers: Record<string, string> = {};
      const rawHeaders: Record<string, string> = {};
      
      message.payload?.headers?.forEach((header) => {
        if (header.name && header.value) {
          // Store original header without case normalization
          rawHeaders[header.name] = header.value;
          
          // Store with case normalization for easier access
          headers[header.name.toLowerCase()] = header.value;
        }
      });

      // Extract body content
      let htmlBody = null;
      let textBody = null;

      // Function to process message parts recursively
      const processPart = (part: any) => {
        // If part has parts, process them recursively
        if (part.parts) {
          part.parts.forEach(processPart);
          return;
        }

        // Check the MIME type
        const mimeType = part.mimeType;
        if (mimeType === 'text/html' && part.body?.data) {
          htmlBody = decodeBase64(part.body.data);
        } else if (mimeType === 'text/plain' && part.body?.data) {
          textBody = decodeBase64(part.body.data);
        }
      };

      // Process the payload
      if (message.payload) {
        if (message.payload.mimeType === 'text/html' && message.payload.body?.data) {
          htmlBody = decodeBase64(message.payload.body.data);
        } else if (message.payload.mimeType === 'text/plain' && message.payload.body?.data) {
          htmlBody = decodeBase64(message.payload.body.data);
        } else if (message.payload.parts) {
          // If the message has parts, process them
          message.payload.parts.forEach(processPart);
        }

        // Fallback to body data if no parts
        if (!htmlBody && !textBody && message.payload.body?.data) {
          textBody = decodeBase64(message.payload.body.data);
        }
      }

      // Format the response
      const formattedResponse = {
        id: message.id || '',
        draftId: draftId, // Explicitly include the draft ID
        isDraft: true,
        threadId: message.threadId || '',
        snippet: message.snippet || '',
        labelIds: message.labelIds || [],
        headers: {
          from: rawHeaders['From'] || '',
          to: rawHeaders['To'] || '',
          cc: rawHeaders['Cc'] || '',
          bcc: rawHeaders['Bcc'] || '',
          subject: rawHeaders['Subject'] || '',
          date: rawHeaders['Date'] || '',
        },
        toRecipients: parseRecipients(rawHeaders['To']),
        ccRecipients: parseRecipients(rawHeaders['Cc']),
        bccRecipients: parseRecipients(rawHeaders['Bcc']),
        htmlBody,
        textBody,
        // For clients that expect a single body field
        body: htmlBody || textBody || '',
        // Include the message data for debugging
        message: debug ? message : undefined
      };

      return NextResponse.json(formattedResponse);
    } catch (err: any) {
      console.error("Error fetching draft:", err);
      
      // Provide more detailed error information
      const status = err.code === 404 ? 404 : 500;
      const errorMessage = err.message || 'Failed to fetch draft';
      
      return NextResponse.json({ 
        error: errorMessage,
        draftId: draftId,
        details: debug ? (err.stack || err.toString()) : undefined
      }, { status });
    }
  });
}

export async function DELETE(
  request: NextRequest,
  context: { params: { id: string } }
): Promise<NextResponse> {
  // Extract the ID outside of the withGoogleAuth function
  const draftId = context.params.id;
  console.log(`Deleting draft with ID: ${draftId}`);

  return withGoogleAuth(async (accessToken) => {
    try {
      const gmail = await getGmailClient(accessToken);

      await gmail.users.drafts.delete({
        userId: "me",
        id: draftId,
      });

      return NextResponse.json({ message: "Draft deleted successfully" }, { status: 200 });
    } catch (err) {
      console.error("Error deleting draft:", err);
      return NextResponse.json({ 
        message: "Failed to delete draft", 
        id: draftId // Use the value from the outer scope
      }, { status: 500 });
    }
  });
}