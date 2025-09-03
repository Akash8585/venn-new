import { NextResponse } from "next/server";
import { getGoogleAccessToken } from "@/lib/clerk-auth";

export async function GET() {
  try {
    const result = await getGoogleAccessToken();
    
    if ("error" in result) {
      return NextResponse.json({ error: result.error }, { status: result.status });
    }
    
    return NextResponse.json({ token: result.accessToken });
  } catch (error) {
    console.error("Error getting Gmail token:", error);
    return NextResponse.json(
      { error: "Failed to get Gmail token" },
      { status: 401 }
    );
  }
} 