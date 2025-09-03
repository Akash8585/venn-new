"use client";

import { useRouter } from "next/navigation";
import { useAuth } from "@clerk/nextjs";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { CheckCircle, MailQuestion } from "lucide-react";
import { useEffect, useState } from "react";
import { Textarea } from "@/components/ui/textarea";

export default function ImportantEmailsPage() {
  const router = useRouter();
  const { isLoaded, isSignedIn } = useAuth();
  const [description, setDescription] = useState("");

  // Redirect if not authenticated
  useEffect(() => {
    if (isLoaded && !isSignedIn) {
      router.push("/");
    }
  }, [isLoaded, isSignedIn, router]);

  const handleContinue = () => {
    console.log("Important emails description:", description);
    // Store the description for later use
    if (description.trim()) {
      localStorage.setItem("important_emails_description", description.trim());
    }
    // Proceed to the theme selection step
    router.push("/onboarding");
  };

  const handleSkip = () => {
    console.log("Skipped");
    // Proceed to the theme selection step
    router.push("/onboarding");
  };

  // If the user is still loading, show loading state
  if (!isLoaded) {
    return <div>Loading...</div>;
  }

  return (
    <div className="min-h-screen bg-background flex items-center justify-center p-4">
      <Card className="w-full max-w-3xl">
        <div className="p-6">
          <div className="flex items-center gap-2 mb-6">
            <CheckCircle className="h-5 w-5 text-green-500" />
            <p className="text-sm text-muted-foreground">Privacy preferences saved</p>
          </div>

          <div className="space-y-8">
            <div className="flex flex-col md:flex-row md:items-start gap-4">
              <div className="bg-primary/10 p-3 rounded-full flex-shrink-0">
                <MailQuestion className="h-6 w-6 text-primary" />
              </div>
              <div>
                <h2 className="text-2xl font-bold">What emails matter to you?</h2>
                <p className="text-muted-foreground mt-2">
                  Help us understand which emails are important to you so we can better organize your inbox.
                </p>
              </div>
            </div>

            <div className="space-y-4">
              <Textarea
                placeholder="Describe what emails matter to you, or skip for later."
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                className="min-h-[150px] text-base"
              />
              <p className="text-muted-foreground text-sm">
                For example: &ldquo;Work emails from my boss&rdquo;, &ldquo;Emails from my family&rdquo;, &ldquo;Newsletters about tech&rdquo;, etc.
              </p>
            </div>
          </div>

          <div className="flex justify-end gap-4 mt-8">
            <Button variant="outline" onClick={handleSkip}>
              Skip
            </Button>
            <Button onClick={handleContinue} size="lg">
              Continue
            </Button>
          </div>
        </div>
      </Card>
    </div>
  );
} 