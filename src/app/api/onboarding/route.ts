import { NextResponse } from "next/server";
import { auth } from "@clerk/nextjs/server";

// Get onboarding status
export async function GET() {
  const { userId } = auth();
  if (!userId) {
    return NextResponse.json({ error: "Not authenticated" }, { status: 401 });
  }

  try {
    // For now, we'll use localStorage in the client
    return NextResponse.json({ completed: false });
  } catch (error) {
    console.error("Error getting onboarding status:", error);
    return NextResponse.json({ error: "Server error" }, { status: 500 });
  }
}

// Mark onboarding as complete
export async function POST() {
  const { userId } = auth();
  if (!userId) {
    return NextResponse.json({ error: "Not authenticated" }, { status: 401 });
  }

  try {
    // For now, we'll use localStorage in the client
    return NextResponse.json({ success: true });
  } catch (error) {
    console.error("Error updating onboarding status:", error);
    return NextResponse.json({ error: "Server error" }, { status: 500 });
  }
} 