// src/app/api/gmail/send/route.ts

import { NextResponse } from "next/server";
import { getGmailClient } from "@/lib/server/gmail";
import { withGoogleAuth } from "@/lib/clerk-auth";

export async function POST(request: Request) {
  return withGoogleAuth(async (accessToken) => {
    try {
      // Get Gmail client with authenticated OAuth client
      const gmail = await getGmailClient(accessToken);
      
      const { to, cc, bcc, subject, body, attachments, draftId } = await request.json();

      // Create email with attachments
      const emailLines = [];

      // Add headers
      emailLines.push(`To: ${to}`);
      if (cc) emailLines.push(`Cc: ${cc}`);
      if (bcc) emailLines.push(`Bcc: ${bcc}`);
      emailLines.push(`Subject: ${subject}`);
      emailLines.push('MIME-Version: 1.0');

      // For emails with attachments, we need to use multipart/mixed
      const boundary = "boundary" + Date.now().toString();
      emailLines.push(`Content-Type: multipart/mixed; boundary="${boundary}"`);
      emailLines.push('');

      // Add email body
      emailLines.push(`--${boundary}`);
      emailLines.push('Content-Type: text/html; charset=utf-8');
      emailLines.push('');
      emailLines.push(body);

      // Add attachments if any
      if (attachments?.length) {
        for (const attachment of attachments) {
          emailLines.push(`--${boundary}`);
          emailLines.push(`Content-Type: ${attachment.mimeType}`);
          emailLines.push(`Content-Transfer-Encoding: base64`);
          emailLines.push(`Content-Disposition: attachment; filename="${attachment.filename}"`);
          emailLines.push('');
          emailLines.push(attachment.content);
        }
      }

      // End boundary
      emailLines.push(`--${boundary}--`);

      // Encode the email
      const email = emailLines.join('\r\n');
      const encodedEmail = Buffer.from(email).toString('base64').replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');

      // Send the email
      await gmail.users.messages.send({
        userId: 'me',
        requestBody: {
          raw: encodedEmail,
        },
      });

      // If this was a draft, delete it
      if (draftId) {
        try {
          await gmail.users.drafts.delete({
            userId: 'me',
            id: draftId,
          });
        } catch (draftError) {
          console.error('Error deleting draft after sending:', draftError);
          // Don't throw here - we still want to return success for the send operation
          // The draft will be cleaned up on next refresh
        }
      }

      return NextResponse.json({ success: true });
    } catch (error) {
      console.error('Error sending email:', error);
      return NextResponse.json(
        { error: "Failed to send email" },
        { status: 500 }
      );
    }
  });
}
