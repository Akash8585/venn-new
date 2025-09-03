import { NextResponse } from "next/server";
import { getGmailClient } from "@/lib/server/gmail";
import { withGoogleAuth } from "@/lib/clerk-auth";

export async function POST(request: Request) {
  return withGoogleAuth(async (accessToken) => {
    try {
      const { messageId, to, subject, originalFrom, originalDate, originalBody } = await request.json();
      
      if (!messageId || !to || !subject || !originalFrom || !originalDate || !originalBody) {
        return NextResponse.json({ error: "Missing required fields" }, { status: 400 });
      }

      const gmail = await getGmailClient(accessToken);

      // Create the forwarded message with the original content
      const forwardedContent = `
        <div>
          <br>
          ---------- Forwarded message ---------<br>
          From: ${originalFrom}<br>
          Date: ${originalDate}<br>
          Subject: ${subject}<br>
          <br>
          ${originalBody}
        </div>
      `;

      // Create the raw email
      const emailLines = [
        `To: ${to}`,
        `Subject: Fwd: ${subject}`,
        'Content-Type: text/html; charset=utf-8',
        '',
        forwardedContent,
      ];

      // Convert to base64 URL-safe format
      const email = Buffer.from(emailLines.join('\r\n')).toString('base64')
        .replace(/\+/g, '-')
        .replace(/\//g, '_')
        .replace(/=+$/, '');

      // Send the forwarded email
      await gmail.users.messages.send({
        userId: 'me',
        requestBody: {
          raw: email,
        },
      });

      return NextResponse.json({ success: true });
    } catch (error) {
      console.error("Error forwarding email:", error);
      return NextResponse.json({ error: "Failed to forward email" }, { status: 500 });
    }
  });
}