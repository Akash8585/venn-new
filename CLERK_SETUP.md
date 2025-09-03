# Clerk Authentication Setup

This guide explains how to set up Clerk authentication with Google sign-in for the Venn email client.

## Prerequisites

1. [Clerk account](https://clerk.dev/)
2. [Google Cloud account](https://console.cloud.google.com/) with Gmail API access
3. [Node.js](https://nodejs.org/) (v18 or higher)

## Step 1: Set up Clerk

1. Create a new Clerk application at [https://dashboard.clerk.dev/](https://dashboard.clerk.dev/)
2. Configure Google OAuth as a social connection:
   - Go to "Social Connections" in your Clerk dashboard
   - Enable Google
   - Set up OAuth consent screen in Google Cloud console
   - Create OAuth client ID credentials in Google Cloud
   - Add the client ID and secret to Clerk

3. Configure OAuth scopes:
   - In Clerk dashboard, go to "Social Connections" > "Google" > "OAuth scopes"
   - Add the following scopes: 
     - `https://mail.google.com/`
     - `https://www.googleapis.com/auth/userinfo.profile`
     - `https://www.googleapis.com/auth/userinfo.email`

## Step 2: Set up environment variables

Create an `.env.local` file with the following variables:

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

Get the Clerk keys from your Clerk dashboard.
Get the Google keys from your Google Cloud console.

## Step 3: Configure Google Cloud

1. Enable the Gmail API in your Google Cloud project
2. Configure your OAuth consent screen:
   - Add the scopes mentioned above
   - Add authorized JavaScript origins: `http://localhost:3000` and your production URL
   - Add authorized redirect URIs: 
     - `http://localhost:3000/api/auth/callback/google`
     - Your production callback URL

## Additional Configuration

### Gmail API Setup

Ensure your Google Cloud project has:
1. Gmail API enabled
2. The correct OAuth scopes configured
3. Verified OAuth consent screen (for production)

### Testing

To test the authentication flow:
1. Start the development server: `npm run dev`
2. Visit: `http://localhost:3000/sign-in`
3. Click "Sign in with Google"
4. Grant the required permissions
5. You should be redirected to the inbox page

## Troubleshooting

If you encounter issues:

1. Check that all environment variables are correctly set
2. Verify OAuth scopes are correctly configured in both Clerk and Google Cloud
3. Check browser console for errors
4. Review Clerk dashboard logs for authentication problems
5. Ensure the Gmail API is enabled in your Google Cloud project 