/* eslint-disable  @typescript-eslint/no-explicit-any */

import { NextResponse } from 'next/server';
import { getGmailClient } from "@/lib/server/gmail";
import { withGoogleAuth } from "@/lib/clerk-auth";
import { currentUser } from '@clerk/nextjs/server';

export async function GET(request: Request) {
  const url = new URL(request.url);
  const timestamp = url.searchParams.get('t') || Date.now().toString();
  
  // Get the current user directly
  const user = await currentUser();
  
  // Verify user is authenticated
  if (!user) {
    console.error('Not authenticated');
    return NextResponse.json({ error: "Not authenticated" }, { status: 401 });
  }
  
  const userId = user.id;

  console.log(`Gmail profile request at ${timestamp} from:`, {
    id: userId,
    email: user?.emailAddresses?.[0]?.emailAddress
  });

  return withGoogleAuth(async (accessToken) => {
    try {
      console.log('Creating Gmail client with access token');
      // Using Clerk Gmail client
      const gmail = await getGmailClient(accessToken);
      
      console.log('Fetching Gmail profile...');
      const response = await gmail.users.getProfile({
        userId: 'me'
      });

      console.log(`Gmail profile API response for ${userId} at ${timestamp}:`, {
        status: response.status,
        email: response.data.emailAddress,
        threadsTotal: response.data.threadsTotal,
        messagesTotal: response.data.messagesTotal,
        historyId: response.data.historyId
      });
      
      // Add user verification data
      const responseData = {
        ...response.data,
        clerkUserId: userId,
        timestamp: timestamp
      };
      
      return NextResponse.json(responseData, {
        headers: {
          // Prevent browser caching completely
          'Cache-Control': 'no-store, max-age=0, must-revalidate',
          'Pragma': 'no-cache',
          'Expires': '0'
        }
      });
    
    } catch (error) {
      console.error('Error:', error);
      return NextResponse.json({ error: 'Failed to process request' }, { status: 500 });
    }
  });
} 