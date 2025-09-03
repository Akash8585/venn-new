"use client";

import { SignIn } from "@clerk/nextjs";
import { dark } from "@clerk/themes";
import { useTheme } from "next-themes";

export default function SignInPage() {
  const { resolvedTheme } = useTheme();
  const isDarkTheme = resolvedTheme === "dark";
  
  return (
    <div className="flex items-center justify-center min-h-screen bg-background">
      <div className="w-full max-w-md p-4">
        <div className="mb-8 text-center">
          <h1 className="text-3xl font-bold mb-2">Sign in to Venn</h1>
          <p className="text-muted-foreground">
            The modern email client that simplifies your inbox.
          </p>
        </div>
        
        <SignIn 
          appearance={{
            baseTheme: isDarkTheme ? dark : undefined,
            elements: {
              formButtonPrimary: "bg-primary hover:bg-primary/90 text-primary-foreground",
              card: "bg-background border border-border",
              headerTitle: "text-foreground",
              headerSubtitle: "text-muted-foreground",
              socialButtonsBlockButton: "border-border text-foreground",
              dividerLine: "bg-border",
              dividerText: "text-muted-foreground",
              formFieldLabel: "text-foreground",
              formFieldInput: "bg-background border-input text-foreground",
              footerActionLink: "text-primary hover:text-primary/90",
            },
          }}
          signUpUrl="/sign-up"
          redirectUrl="/onboarding/privacy-mode"
          afterSignInUrl="/onboarding/privacy-mode"
        />
      </div>
    </div>
  );
} 