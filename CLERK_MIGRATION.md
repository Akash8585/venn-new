# Migration from NextAuth to Clerk

This document describes the process and changes involved in migrating the authentication system from NextAuth.js to Clerk.

## What was changed

1. **Authentication Provider**:
   - Removed NextAuth's `SessionProvider` from the app providers
   - Added Clerk's `ClerkProvider` in a custom component
   - Updated environment variables to use Clerk's required configuration

2. **Middleware**:
   - Replaced NextAuth's middleware with Clerk's middleware
   - Configured route protection for public and protected routes
   - Set up redirects for unauthenticated users

3. **API Authentication**:
   - Created utilities for accessing Gmail API tokens through Clerk
   - Updated all API routes to authenticate using Clerk instead of NextAuth
   - Implemented proper error handling for authentication failures

4. **Client Components**:
   - Updated components like AppSidebar to use Clerk's hooks (`useAuth`, `useUser`)
   - Changed sign-in and sign-out flows to use Clerk's API
   - Implemented new sign-in and sign-up pages with Clerk's components

5. **Server-Side Authentication**:
   - Updated server-side authentication to use Clerk's `auth()` function
   - Implemented OAuth token management for Gmail API access

## Required Environment Variables

```
# Clerk Authentication
NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY=your_clerk_publishable_key
CLERK_SECRET_KEY=your_clerk_secret_key
NEXT_PUBLIC_CLERK_SIGN_IN_URL=/sign-in
NEXT_PUBLIC_CLERK_SIGN_UP_URL=/sign-up
NEXT_PUBLIC_CLERK_AFTER_SIGN_IN_URL=/inbox
NEXT_PUBLIC_CLERK_AFTER_SIGN_UP_URL=/inbox

# Google OAuth
GOOGLE_CLIENT_ID=your_google_client_id
GOOGLE_CLIENT_SECRET=your_google_client_secret
```

## Benefits of Clerk

1. **Better User Management**:
   - Comprehensive user management dashboard
   - Advanced user profile and session management
   - Multi-session capabilities

2. **Enhanced Security**:
   - PKCE flow for additional OAuth security
   - Better token management
   - Built-in brute force protection

3. **Improved OAuth Flows**:
   - Easier configuration of OAuth providers
   - Better token refresh handling
   - Revocation capabilities

4. **Better Developer Experience**:
   - More intuitive API
   - Better TypeScript support
   - Comprehensive documentation

## Migration Impact

This migration doesn't change the core functionality of the application. Users will still be able to:

1. Sign in with Google
2. Access their Gmail account
3. Use all existing email features

The main differences users will notice:

1. New sign-in and sign-up pages
2. More reliable authentication sessions
3. Faster authentication processes 