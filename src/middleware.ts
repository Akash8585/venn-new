// src/middleware.ts
import { clerkMiddleware, createRouteMatcher } from '@clerk/nextjs/server';
import { NextResponse } from 'next/server';

const isPublicRoute = createRouteMatcher(["/", "/privacy", "/terms", "/sign-in(.*)", "/sign-up(.*)", "/api/webhook(.*)"]);
const isOnboardingRoute = createRouteMatcher(["/onboarding(.*)"]);

export default clerkMiddleware(async (auth, req) => {
  const { userId } = await auth();

  // If user is authenticated and trying to access root, check onboarding status
  if (userId && req.nextUrl.pathname === '/') {
    // We'll redirect to onboarding, the onboarding page will handle checking if it's completed
    return NextResponse.redirect(new URL('/onboarding/privacy-mode', req.url));
  }
  
  // Always allow access to onboarding routes for authenticated users
  if (userId && isOnboardingRoute(req)) {
    return NextResponse.next();
  }
  
  // Handle routes that require authentication
  if (!userId && !isPublicRoute(req)) {
    const signInUrl = new URL('/sign-in', req.url);
    signInUrl.searchParams.set('redirect_url', req.url);
    return NextResponse.redirect(signInUrl);
  }
  
  return NextResponse.next();
});

export const config = {
  matcher: [
    // Skip Next.js internals and all static files
    '/((?!_next|[^?]*\\.(?:html?|css|js(?!on)|jpe?g|webp|png|gif|svg|ttf|woff2?|ico|csv|docx?|xlsx?|zip|webmanifest)).*)',
    // Always run for API routes
    '/(api|trpc)(.*)',
  ],
};
