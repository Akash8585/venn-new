import { NextRequest, NextResponse } from 'next/server';
import { getGmailClient } from "@/lib/server/gmail";
import { withGoogleAuth } from "@/lib/clerk-auth";

// Helper function to extract email body content from Gmail API response
function extractEmailBody(payload: any): { htmlBody: string | null; textBody: string | null } {
  let htmlBody: string | null = null;
  let textBody: string | null = null;

  if (!payload) {
    console.warn('Email payload is undefined or null');
    return { htmlBody, textBody };
  }

  // Function to decode base64 content
  const decodeBase64 = (data: string): string => {
    try {
      // Make sure data is a string
      if (typeof data !== 'string') {
        console.warn('Base64 data is not a string:', typeof data);
        return '';
      }
      // Replace URL safe chars
      const sanitized = data.replace(/-/g, '+').replace(/_/g, '/');
      return Buffer.from(sanitized, 'base64').toString('utf-8');
    } catch (err) {
      console.error('Error decoding base64 data:', err);
      return '';
    }
  };

  // Process a MIME part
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
  if (payload.mimeType === 'text/html' && payload.body?.data) {
    htmlBody = decodeBase64(payload.body.data);
  } else if (payload.mimeType === 'text/plain' && payload.body?.data) {
    textBody = decodeBase64(payload.body.data);
  } else if (payload.parts) {
    // If the message has parts, process them
    payload.parts.forEach(processPart);
  }

  // Fallback to body data if no parts
  if (!htmlBody && !textBody && payload.body?.data) {
    textBody = decodeBase64(payload.body.data);
  }

  return { htmlBody, textBody };
}

// Helper function to parse email recipients
function parseRecipients(value: string | undefined): string[] {
  if (!value) return [];
  
  // Extract email addresses from the recipient string
  const matches = value.match(/[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}/g);
  return matches || [];
}

export async function GET(
  request: NextRequest,
  { params }: { params: { id: string } }
) {
  return withGoogleAuth(async (accessToken) => {
    try {
      // Get parameters inside the auth handler
      const messageId = await Promise.resolve(params.id);
      const format = request.nextUrl.searchParams.get('format') || 'full';
      const debug = request.nextUrl.searchParams.get('debug') === '1';
      
      if (debug) {
        console.log(`Debug mode enabled: Fetching message with ID: ${messageId}, format: ${format}`);
      }
      
      const gmail = await getGmailClient(accessToken);
      
      console.log(`Fetching message with ID: ${messageId}, format: ${format}`);
      
      // Check if this message ID is invalid (looks like r-123456)
      let actualMessageId = messageId;
      if (messageId.startsWith('r-')) {
        // Extract the numeric part and create a proper message ID
        actualMessageId = messageId.replace('r-', '');
        console.log(`Fixing invalid message ID format, converting ${messageId} to: ${actualMessageId}`);
      }
      
      // Early validation of the message ID (prevent invalid API calls)
      if (!actualMessageId || !/^[0-9a-zA-Z]+$/.test(actualMessageId)) {
        console.error(`Invalid message ID format: ${actualMessageId}`);
        return NextResponse.json({ 
          error: 'Invalid message ID format', 
          details: 'The message ID has an invalid format',
          id: messageId 
        }, { status: 400 });
      }
      
      // Check if this is a draft by looking at labels
      let isDraft = false;
      let draftId = null;

      try {
        // First, check if the message has the DRAFT label
        const messageInfo = await gmail.users.messages.get({
          userId: 'me',
          id: actualMessageId,
          format: 'minimal'
        });
        
        // Check if the message has the DRAFT label
        if (messageInfo.data.labelIds?.includes('DRAFT')) {
          isDraft = true;
          draftId = actualMessageId; // For drafts, the message ID is also the draft ID
          console.log(`Message ${actualMessageId} is a draft`);
        }
      } catch (error) {
        console.warn(`Error checking if message is a draft: ${error}`);
        // Continue anyway, this is just to enhance the response
      }

      // Get the full message data
      const response = await gmail.users.messages.get({
        userId: 'me',
        id: actualMessageId,
        format: format as any
      });

      if (!response.data) {
        return NextResponse.json({ error: 'Message not found' }, { status: 404 });
      }

      // Extract headers
      const headers: Record<string, string> = {};
      const rawHeaders: Record<string, string> = {};
      
      response.data.payload?.headers?.forEach((header) => {
        if (header.name && header.value) {
          // Store original header without case normalization
          rawHeaders[header.name] = header.value;
          
          // Store with case normalization for easier access
          headers[header.name.toLowerCase()] = header.value;
        }
      });

      // Extract body content
      const { htmlBody, textBody } = extractEmailBody(response.data.payload);
      
      console.log(`Processed email ${actualMessageId}: HTML body length: ${htmlBody?.length || 0}, Text body length: ${textBody?.length || 0}`);

      // Format the response
      const formattedResponse = {
        id: messageId, // Keep original ID for client-side consistency
        threadId: response.data.threadId,
        snippet: response.data.snippet,
        labelIds: response.data.labelIds,
        isDraft,
        draftId,
        headers: {
          from: rawHeaders['From'] || '',
          to: rawHeaders['To'] || '',
          cc: rawHeaders['Cc'] || '',
          bcc: rawHeaders['Bcc'] || '',
          subject: rawHeaders['Subject'] || '',
          date: rawHeaders['Date'] || '',
          replyTo: rawHeaders['Reply-To'] || rawHeaders['From'] || '',
          messageId: rawHeaders['Message-ID'] || '',
        },
        toRecipients: parseRecipients(rawHeaders['To']),
        ccRecipients: parseRecipients(rawHeaders['Cc']),
        bccRecipients: parseRecipients(rawHeaders['Bcc']),
        htmlBody,
        textBody,
        // For clients that expect a single body field
        body: htmlBody || textBody || '',
        // Include raw headers for advanced use cases
        rawHeaders: debug ? rawHeaders : undefined,
        messageId: messageId, // Keep original ID for client-side consistency
        actualMessageId: actualMessageId // Include the actual ID used for API calls
      };

      // Add cache headers to reduce repeated API calls
      const apiResponse = NextResponse.json(formattedResponse);
      
      // Cache message details for 5 minutes
      apiResponse.headers.set('Cache-Control', 'private, max-age=300');
      
      return apiResponse;
    } catch (err: any) {
      // Get parameters for the error handler
      const messageId = await Promise.resolve(params.id);
      const debug = request.nextUrl.searchParams.get('debug') === '1';
      
      console.error("Error fetching message:", err);
      
      // Provide more detailed error information
      const status = err.code === 404 ? 404 : 500;
      const errorMessage = err.message || 'Failed to fetch message';
      
      return NextResponse.json({ 
        error: errorMessage,
        id: messageId,
        details: debug ? (err.stack || err.toString()) : undefined
      }, { status });
    }
  });
}
