"use client";

import { useRouter } from "next/navigation";
import { useAuth } from "@clerk/nextjs";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { CheckCircle, Cloud, Shield } from "lucide-react";
import { useEffect, useState } from "react";
import { RadioGroup, RadioGroupItem } from "@/components/ui/radio-group";
import { cn } from "@/lib/utils";

const privacyModes = [
  {
    name: "Cloud Mode",
    value: "cloud",
    description: "Powerful with 24/7 background analysis",
    icon: Cloud
  },
  {
    name: "Privacy Mode",
    value: "privacy",
    description: "Runs on your computer using local AI",
    icon: Shield
  }
];

const PrivacyModeCard = ({ mode, isActive, onClick }: { 
  mode: typeof privacyModes[number], 
  isActive: boolean, 
  onClick: () => void 
}) => {
  const Icon = mode.icon;
  
  return (
    <div
      className={cn(
        "relative rounded-lg p-6 cursor-pointer border-2 transition-all",
        isActive ? "border-primary ring-2 ring-primary/30" : "border-border hover:border-primary/50"
      )}
      onClick={onClick}
    >
      <div className="flex items-start gap-4">
        <div className="bg-primary/10 p-3 rounded-full">
          <Icon className="h-6 w-6 text-primary" />
        </div>
        <div className="flex-1">
          <RadioGroupItem 
            value={mode.value} 
            id={mode.value} 
            className="sr-only" 
          />
          <div className="flex justify-between items-start">
            <h3 className="font-medium text-lg">{mode.name}</h3>
            {isActive && <CheckCircle className="h-5 w-5 text-primary" />}
          </div>
          <p className="text-muted-foreground mt-1">{mode.description}</p>
        </div>
      </div>
    </div>
  );
};

export default function PrivacyModePage() {
  const router = useRouter();
  const { isLoaded, isSignedIn } = useAuth();
  const [selectedMode, setSelectedMode] = useState("cloud");

  // Redirect if not authenticated
  useEffect(() => {
    if (isLoaded && !isSignedIn) {
      router.push("/");
    }
  }, [isLoaded, isSignedIn, router]);

  const handleModeChange = (value: string) => {
    setSelectedMode(value);
  };

  const handleContinue = () => {
    console.log("Selected privacy mode:", selectedMode);
    // Store the selected mode for later use
    localStorage.setItem("privacy_mode", selectedMode);
    // Proceed to the next onboarding step
    router.push("/onboarding/important-emails");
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
            <p className="text-sm text-muted-foreground">Gmail connected successfully</p>
          </div>

          <div className="space-y-8">
            <div>
              <h2 className="text-2xl font-bold">Choose Your Privacy Level</h2>
              <p className="text-muted-foreground mt-2">
                Select how you want Venn to handle your data. This affects how your emails are processed.
              </p>
            </div>

            <div className="space-y-4">
              <RadioGroup 
                value={selectedMode}
                onValueChange={handleModeChange}
                className="flex flex-col gap-4"
              >
                {privacyModes.map((mode) => (
                  <PrivacyModeCard 
                    key={mode.value} 
                    mode={mode} 
                    isActive={selectedMode === mode.value}
                    onClick={() => handleModeChange(mode.value)}
                  />
                ))}
              </RadioGroup>
            </div>
          </div>

          <div className="flex justify-end mt-8">
            <Button onClick={handleContinue} size="lg">
              Continue
            </Button>
          </div>
        </div>
      </Card>
    </div>
  );
} 