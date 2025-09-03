import { NextResponse } from 'next/server';
import { getGmailClient } from '@/lib/server/gmail';
import { withGoogleAuth } from "@/lib/clerk-auth";

export async function POST(request: Request) {
  return withGoogleAuth(async (accessToken) => {
    try {
      const { id, action } = await request.json();

      if (!id || !action) {
        return NextResponse.json(
          { error: 'Missing required fields' },
          { status: 400 }
        );
      }

      const gmail = await getGmailClient(accessToken);
      
      // Determine which operation to perform
      const addLabelIds = action === 'star' ? ['STARRED'] : [];
      const removeLabelIds = action === 'unstar' ? ['STARRED'] : [];
      
      // Modify the message labels
      await gmail.users.messages.modify({
        userId: 'me',
        id: id,
        requestBody: {
          addLabelIds,
          removeLabelIds,
        },
      });
      
      return NextResponse.json({ success: true });
    } catch (error) {
      console.error('Error modifying message labels:', error);
      return NextResponse.json(
        { error: 'Failed to modify message labels' },
        { status: 500 }
      );
    }
  });
} 