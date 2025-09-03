import { NextResponse } from "next/server";
import { google } from "googleapis";
import { getGoogleAccessToken } from "@/lib/clerk-auth";

export async function GET() {
  try {
    console.log('Starting profile photo fetch...');
    
    // Use our custom function to get the access token
    const tokenResult = await getGoogleAccessToken();
    
    if ("error" in tokenResult) {
      console.log(tokenResult.error);
      return NextResponse.json({ error: tokenResult.error }, { status: tokenResult.status });
    }
    
    const accessToken = tokenResult.accessToken;
    
    console.log('Setting up Google OAuth2 client...');
    const oauth2Client = new google.auth.OAuth2();
    oauth2Client.setCredentials({ access_token: accessToken });

    console.log('Initializing People API client...');
    const people = google.people({ version: 'v1', auth: oauth2Client });
    
    console.log('Making People API request...');
    const response = await people.people.get({
      resourceName: 'people/me',
      personFields: 'photos'
    });

    console.log('People API response:', response.data);
    const photos = response.data.photos;
    const profilePhoto = photos?.find(photo => photo.metadata?.primary)?.url;
    console.log('Found profile photo URL:', profilePhoto);

    return NextResponse.json({ photoUrl: profilePhoto || null });
  } catch (error) {
    console.error('Error in profile photo fetch:', error);
    return NextResponse.json({ error: 'Failed to fetch profile photo' }, { status: 500 });
  }
} 