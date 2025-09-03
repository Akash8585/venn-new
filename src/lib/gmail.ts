/* eslint-disable @typescript-eslint/no-unused-vars */

// Remove all server-side function - now in server/gmail.ts
// export function getGmailClient(accessToken: string) {
//   // Import dynamically to avoid browser issues
//   const { google } = require("googleapis");
//   
//   const oauth2Client = new google.auth.OAuth2(
//     process.env.GOOGLE_CLIENT_ID,
//     process.env.GOOGLE_CLIENT_SECRET
//   );
//   oauth2Client.setCredentials({ access_token: accessToken });
//   
//   return google.gmail({ 
//     version: 'v1', 
//     auth: oauth2Client 
//   });
// }

// Helper function to build Gmail search query with context-aware filters
export function buildGmailSearchQuery(baseQuery: string = '', context: string = 'inbox', options: { unreadOnly?: boolean } = {}) {
  const contextFilters: { [key: string]: string } = {
    inbox: 'in:inbox',
    sent: 'in:sent',
    drafts: 'in:drafts',
    trash: 'in:trash',
    spam: 'in:spam',
    social: 'category:social',
    updates: 'category:updates',
    forums: 'category:forums',
    promotions: 'category:promotions',
    junk: 'in:spam',
    allmail: 'in:all',
  };

  let query = contextFilters[context] || '';

  // Add unread filter if specified
  if (options.unreadOnly) {
    query = query ? `${query} is:unread` : 'is:unread';
  }

  // Add user's search query if provided
  if (baseQuery) {
    // Escape special characters in the search query
    const escapedQuery = baseQuery.replace(/[\\{}()|[\]^$+*?.]/g, '\\$&');
    query = query ? `${query} ${escapedQuery}` : escapedQuery;
  }

  return query;
}

// Helper function to format email address
export function formatEmailAddress(email: string) {
  if (!email) return { name: 'Unknown', email: '' };
  
  const match = email.match(/^(?:"?([^"]*)"?\s*)?<?([^\s>]+@[^\s>]+)>?$/);
  if (match) {
    const [, name, address] = match;
    return {
      name: name || address.split('@')[0],
      email: address
    };
  }
  
  return {
    name: email.split('@')[0],
    email: email
  };
}

// Helper function to format date
export function formatDate(dateString: string) {
  const date = new Date(dateString);
  const now = new Date();
  const diff = now.getTime() - date.getTime();
  const oneDay = 24 * 60 * 60 * 1000;
  
  if (diff < oneDay) {
    return date.toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' });
  } else if (diff < 7 * oneDay) {
    return date.toLocaleDateString([], { weekday: 'short' });
  } else {
    return date.toLocaleDateString([], { month: 'short', day: 'numeric' });
  }
}

/**
 * Determines if a given ID appears to be a draft ID based on its format
 * Gmail draft IDs typically have a different format than message IDs
 */
export function isDraftId(id: string): boolean {
  // Gmail draft IDs often start with 'r' followed by digits
  // Exclude IDs that start with 'r-' as those are regular message IDs
  return /^r\d+/.test(id) && !id.startsWith('r-');
}

/**
 * Gets the appropriate API endpoint for a given ID
 * This helps route requests to either the messages or drafts API
 */
export function getApiEndpointForId(id: string, baseUrl: string = '/api/gmail'): string {
  return isDraftId(id) 
    ? `${baseUrl}/drafts/${encodeURIComponent(id)}` 
    : `${baseUrl}/messages/${encodeURIComponent(id)}`;
}
