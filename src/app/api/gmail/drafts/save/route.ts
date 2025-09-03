import { NextResponse } from "next/server";
import { getGmailClient } from "@/lib/server/gmail";
import { withGoogleAuth } from "@/lib/clerk-auth";

function isValidEmail(email: string) {
  // Simple regex for email validation
  return /^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email);
}

export async function POST(request: Request) {
  return withGoogleAuth(async (accessToken) => {
    try {
      const gmail = await getGmailClient(accessToken);
      const { id, to, cc, bcc, subject, body } = await request.json();

      // Don't save if there's no content
      if (!to && !cc && !bcc && !subject && !body) {
        return NextResponse.json({ message: "No content to save" });
      }

      // Format email headers properly
      const headersArr = [
        'MIME-Version: 1.0',
        'Content-Type: text/html; charset=utf-8',
        `From: me`,
      ];
      if (to && isValidEmail(to.trim())) {
        headersArr.push(`To: ${to.trim()}`);
      }
      if (cc) headersArr.push(`Cc: ${cc}`);
      if (bcc) headersArr.push(`Bcc: ${bcc}`);
      headersArr.push(`Subject: ${subject || ''}`);

      // Ensure two newlines between headers and body
      const headers = headersArr.join('\n') + '\n\n';
      const message = {
        raw: Buffer.from(
          headers + (body || '')
        ).toString('base64').replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '')
      };

      let draftId = id;
      let isNew = false;
      
      // Track which approach succeeded
      let updateSucceeded = false;
      let createSucceeded = false;

      // If ID is provided, try to update the existing draft
      if (id) {
        try {
          console.log(`Updating existing draft with ID: ${id}`);
          
          // First verify if the draft exists
          try {
            // Attempt to get the draft to verify it exists
            await gmail.users.drafts.get({
              userId: 'me',
              id: id
            });
            
            // If successful, update the draft
            await gmail.users.drafts.update({
              userId: 'me',
              id: id,
              requestBody: {
                message
              }
            });
            
            console.log(`Successfully updated draft: ${id}`);
            updateSucceeded = true;
          } catch (getError) {
            console.error(`Draft ${id} not found, will create new instead:`, getError);
            // If we can't get the draft, it probably doesn't exist
            throw new Error('Draft not found');
          }
        } catch (updateError) {
          // Skip creation if we already managed to update
          if (updateSucceeded) {
            console.log('Update succeeded despite error, skipping creation');
          } else {
            console.log('Creating new draft as update failed:', updateError);
            // Create a new one only if the draft doesn't exist or update failed
            try {
              const response = await gmail.users.drafts.create({
                userId: 'me',
                requestBody: {
                  message
                }
              });
              draftId = response.data.id;
              isNew = true;
              createSucceeded = true;
              console.log(`Created new draft with ID: ${draftId} (update failed)`);
            } catch (createError) {
              console.error('Failed to create draft after update failure:', createError);
              throw createError; // Re-throw to be caught by outer catch
            }
          }
        }
      } else {
        // Create new draft when no ID is provided
        try {
          console.log('Creating new draft (no ID provided)');
          const response = await gmail.users.drafts.create({
            userId: 'me',
            requestBody: {
              message
            }
          });
          draftId = response.data.id;
          isNew = true;
          createSucceeded = true;
          console.log(`Created new draft with ID: ${draftId}`);
        } catch (createError) {
          console.error('Failed to create new draft:', createError);
          throw createError; // Re-throw to be caught by outer catch
        }
      }

      // Return success only if at least one operation succeeded
      if (updateSucceeded || createSucceeded) {
        return NextResponse.json({ 
          success: true, 
          draftId,
          isNew,
          method: updateSucceeded ? 'update' : 'create'
        });
      } else {
        // This should not happen given our error handling, but just in case
        return NextResponse.json({ 
          error: 'Neither update nor create operation succeeded' 
        }, { status: 500 });
      }
    } catch (error) {
      console.error('Error saving draft:', error);
      return NextResponse.json({ 
        error: error instanceof Error ? error.message : 'Failed to save draft' 
      }, { status: 500 });
    }
  });
}