import { NextResponse } from "next/server";
import { getGmailClient } from "@/lib/server/gmail";
import { withGoogleAuth } from "@/lib/clerk-auth";

export async function POST(request: Request) {
  return withGoogleAuth(async (accessToken) => {
    try {
      const { messageId, body, to, subject } = await request.json();
      
      if (!messageId || !body || !to) {
        return NextResponse.json({ error: "Missing required fields" }, { status: 400 });
      }

      const gmail = await getGmailClient(accessToken);

      // Create the raw email with proper headers for reply
      const emailLines = [
        `To: ${to}`,
        `Subject: Re: ${subject}`,
        'Content-Type: text/html; charset=utf-8',
        'In-Reply-To: ' + messageId,
        'References: ' + messageId,
        '',
        body,
      ];

      // Convert to base64 URL-safe format
      const email = Buffer.from(emailLines.join('\r\n')).toString('base64')
        .replace(/\+/g, '-')
        .replace(/\//g, '_')
        .replace(/=+$/, '');

      // Send the reply
      await gmail.users.messages.send({
        userId: 'me',
        requestBody: {
          raw: email,
          threadId: messageId,
        },
      });

      return NextResponse.json({ success: true });
    } catch (error) {
      console.error("Error sending reply:", error);
      return NextResponse.json({ error: "Failed to send reply" }, { status: 500 });
    }
  });
}