import { getGmailClient } from "@/lib/gmail";

async function getUnreadCount() {
  try {
    // Get the access token from the session
    const sessionResponse = await fetch('http://localhost:3000/api/auth/session');
    const session = await sessionResponse.json();
    
    if (!session?.token?.accessToken) {
      console.error('Not authenticated');
      return;
    }

    const gmail = getGmailClient(session.token.accessToken);
    
    // Get unread count using messages.list with a query
    const gmailResponse = await gmail.users.messages.list({
      userId: 'me',
      q: 'in:inbox is:unread',
      maxResults: 1 // We only need the count, not the messages
    });

    const unreadCount = gmailResponse.data.resultSizeEstimate || 0;
    console.log('Total unread messages in inbox:', unreadCount);
  } catch (error) {
    console.error('Error getting unread count:', error);
  }
}

getUnreadCount(); 