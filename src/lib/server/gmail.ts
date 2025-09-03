import { google } from 'googleapis';

// Standard server-side function, not a Server Action
export async function getGmailClient(accessToken: string) {
  const oauth2Client = new google.auth.OAuth2(
    process.env.GOOGLE_CLIENT_ID,
    process.env.GOOGLE_CLIENT_SECRET
  );
  oauth2Client.setCredentials({ access_token: accessToken });
  
  return google.gmail({ 
    version: 'v1', 
    auth: oauth2Client 
  });
} 