import { NextResponse } from "next/server";
import { clerkClient } from "@clerk/clerk-sdk-node";
import { currentUser } from "@clerk/nextjs/server";

export async function getGoogleAccessToken() {
  try {
    const user = await currentUser();
    
    if (!user) {
      return { error: "Not authenticated", status: 401 };
    }
    
    // Get OAuth tokens for Google provider
    const userOAuthToken = await clerkClient.users.getUserOauthAccessToken(user.id, "oauth_google");
    
    if (!userOAuthToken || userOAuthToken.length === 0) {
      return { error: "No Google account connected", status: 400 };
    }
    
    const accessToken = userOAuthToken[0].token;
    
    if (!accessToken) {
      return { error: "Access token not available", status: 400 };
    }
    
    return { accessToken };
  } catch (error) {
    console.error("Error getting Google access token:", error);
    return { error: "Failed to get access token", status: 500 };
  }
}

export async function withGoogleAuth(handler: (accessToken: string) => Promise<NextResponse>) {
  const result = await getGoogleAccessToken();
  
  if ("error" in result) {
    return NextResponse.json({ error: result.error }, { status: result.status });
  }
  
  return handler(result.accessToken);
} 