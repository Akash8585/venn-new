"use client";

import { useRouter } from "next/navigation";
import { useAuth } from "@clerk/nextjs";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { CheckCircle, Monitor, Moon, Sun, Check, Palette } from "lucide-react";
import { RadioGroup, RadioGroupItem } from "@/components/ui/radio-group";
import { Label } from "@/components/ui/label";
import { cn } from "@/lib/utils";
import { useEffect, useState } from "react";
import { useTheme } from "next-themes";

const themes = [
  {
    name: "Light",
    value: "light",
    preview: {
      background: "rgb(255, 255, 255)",
      foreground: "rgb(10, 10, 10)",
      primary: "rgb(59, 130, 246)",
      accent: "rgb(243, 244, 246)",
    }
  },
  {
    name: "Dark",
    value: "dark",
    preview: {
      background: "rgb(10, 10, 10)",
      foreground: "rgb(250, 250, 250)",
      primary: "rgb(59, 130, 246)",
      accent: "rgb(38, 38, 38)",
    }
  },
  {
    name: "Notion Light",
    value: "notion-light",
    preview: {
      background: "rgb(255, 255, 255)",
      foreground: "rgb(55, 53, 47)",
      primary: "rgb(35, 130, 252)",
      accent: "rgb(241, 241, 239)",
    }
  },
  {
    name: "Notion Dark",
    value: "notion-dark",
    preview: {
      background: "rgb(25, 25, 25)",
      foreground: "rgb(235, 235, 235)",
      primary: "rgb(38, 132, 255)",
      accent: "rgb(48, 48, 48)",
    }
  },
  {
    name: "Midnight",
    value: "midnight",
    preview: {
      background: "rgb(9, 14, 44)",
      foreground: "rgb(237, 240, 255)",
      primary: "rgb(59, 130, 246)",
      accent: "rgb(30, 41, 59)",
    }
  },
  {
    name: "Forest",
    value: "forest",
    preview: {
      background: "rgb(26, 31, 28)",
      foreground: "rgb(211, 216, 212)",
      primary: "rgb(44, 119, 68)",
      accent: "rgb(58, 77, 63)",
    }
  },
  {
    name: "Autumn",
    value: "autumn",
    preview: {
      background: "rgb(249, 245, 240)",
      foreground: "rgb(75, 56, 50)",
      primary: "rgb(224, 122, 95)",
      accent: "rgb(242, 208, 164)",
    }
  },
];

const ThemeCard = ({ theme, isActive, onClick }: { theme: typeof themes[number], isActive: boolean, onClick: () => void }) => {
  return (
    <div
      className={cn(
        "relative rounded-md p-4 cursor-pointer border-2 transition-all",
        isActive ? "border-primary ring-2 ring-primary/30" : "border-border hover:border-primary/50"
      )}
      onClick={onClick}
    >
      <div className="flex justify-between items-start mb-4">
        <h3 className="font-medium">{theme.name}</h3>
        {isActive && <Check className="h-5 w-5 text-primary" />}
      </div>
      
      <div className="grid grid-cols-2 gap-2">
        <div className="h-8 rounded" style={{ backgroundColor: theme.preview.background }}></div>
        <div className="h-8 rounded" style={{ backgroundColor: theme.preview.primary }}></div>
        <div className="h-8 rounded" style={{ backgroundColor: theme.preview.accent }}></div>
        <div className="h-8 rounded" style={{ backgroundColor: theme.preview.foreground, opacity: 0.1 }}></div>
      </div>
    </div>
  );
};

export default function OnboardingPage() {
  const router = useRouter();
  const { isLoaded, isSignedIn } = useAuth();
  const { setTheme } = useTheme(); // Only import setTheme, not the theme itself
  const [mounted, setMounted] = useState(false);
  const [selectedTheme, setSelectedTheme] = useState<string | null>(null);
  const [isRedirecting, setIsRedirecting] = useState(false);
  const [forceSelectionEnabled, setForceSelectionEnabled] = useState(false);

  // Safe mounting effect - just set mounted state and check for force selection
  useEffect(() => {
    if (typeof window === 'undefined') return;
    
    // Only set mounted and check force selection
    setMounted(true);
    
    // Check if we should force theme selection (set during sign-in)
    const shouldForceSelection = sessionStorage.getItem("force_theme_selection") === "true";
    setForceSelectionEnabled(shouldForceSelection);
    
    // Just clear localStorage theme directly without any DOM manipulation
    if (shouldForceSelection) {
      console.log("Forcing theme selection - clearing existing theme");
      localStorage.removeItem("theme");
    }
  }, []);

  // Force the user to stay on this page during onboarding
  useEffect(() => {
    const handleBeforeUnload = (e: BeforeUnloadEvent) => {
      if (!isRedirecting && forceSelectionEnabled) {
        // Standard way of showing a confirmation dialog when leaving page
        e.preventDefault();
        e.returnValue = '';
      }
    };

    if (forceSelectionEnabled) {
      window.addEventListener('beforeunload', handleBeforeUnload);
    }

    return () => {
      window.removeEventListener('beforeunload', handleBeforeUnload);
    };
  }, [isRedirecting, forceSelectionEnabled]);

  // Onboarding completed check
  useEffect(() => {
    console.log("Authentication status changed:", isSignedIn ? "authenticated" : "unauthenticated");
    
    if (isLoaded && isSignedIn && !isRedirecting) {
      const onboardingCompleted = localStorage.getItem("onboarding_completed");
      console.log("Onboarding completed?", onboardingCompleted);
      
      // Only auto-redirect if force selection isn't enabled
      if (onboardingCompleted === "true" && !forceSelectionEnabled) {
        setIsRedirecting(true);
        console.log("Redirecting to inbox due to completed onboarding");
        router.push("/inbox");
      }
    }
  }, [isLoaded, isSignedIn, router, isRedirecting, forceSelectionEnabled]);

  // Redirect if not authenticated
  useEffect(() => {
    if (isLoaded && !isSignedIn && !isRedirecting) {
      setIsRedirecting(true);
      console.log("Redirecting to home due to unauthenticated status");
      router.push("/");
    }
  }, [isLoaded, isSignedIn, router, isRedirecting]);

  const handleThemeChange = (value: string) => {
    console.log("Theme selected by user:", value);
    setSelectedTheme(value);
    // Don't set the theme immediately - only when user clicks Continue
  };

  const handleComplete = async () => {
    // Safety check - don't proceed without a theme
    if (!selectedTheme) {
      console.log("Cannot complete onboarding: no theme selected");
      return;
    }

    try {
      setIsRedirecting(true);
      console.log("Completing onboarding with theme:", selectedTheme);
      
      // Apply the selected theme only when completing
      setTheme(selectedTheme);
      
      // Clear the force selection flag now that user has explicitly chosen
      sessionStorage.removeItem("force_theme_selection");
      
      // Mark onboarding as complete in localStorage
      localStorage.setItem("onboarding_completed", "true");
      
      // Call the API to mark onboarding as complete
      await fetch("/api/onboarding", {
        method: "POST",
      });

      console.log("Redirecting to inbox after successful onboarding");
      router.push("/inbox");
    } catch (error) {
      console.error("Error completing onboarding:", error);
      
      // Only redirect if there was a selected theme
      if (selectedTheme) {
        router.push("/inbox");
      } else {
        setIsRedirecting(false); // Allow retry
      }
    }
  };

  // Explicit theme selection check
  const isThemeSelected = selectedTheme !== null;

  // If the user is still loading or theme is not mounted, show loading state
  if (!isLoaded || !mounted) {
    return <div>Loading...</div>;
  }

  console.log("Rendering onboarding page with selectedTheme:", selectedTheme, "forceSelection:", forceSelectionEnabled);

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
              <h2 className="text-2xl font-bold">Choose Your Theme</h2>
              <p className="text-muted-foreground mt-2">
                Select how you want Venn to look. You can always change this later in settings.
              </p>
            </div>

            <div className="space-y-4">
              <h3 className="text-lg font-medium">Theme</h3>
              <RadioGroup 
                value={selectedTheme || ""} 
                onValueChange={handleThemeChange}
                className="grid grid-cols-1 md:grid-cols-5 gap-4"
              >
                <div className="flex items-center space-x-2">
                  <RadioGroupItem value="system" id="system" />
                  <Label htmlFor="system" className="flex items-center gap-2 cursor-pointer">
                    <Monitor className="h-4 w-4" />
                    System
                  </Label>
                </div>
                <div className="flex items-center space-x-2">
                  <RadioGroupItem value="light" id="light" />
                  <Label htmlFor="light" className="flex items-center gap-2 cursor-pointer">
                    <Sun className="h-4 w-4" />
                    Light
                  </Label>
                </div>
                <div className="flex items-center space-x-2">
                  <RadioGroupItem value="dark" id="dark" />
                  <Label htmlFor="dark" className="flex items-center gap-2 cursor-pointer">
                    <Moon className="h-4 w-4" />
                    Dark
                  </Label>
                </div>
                <div className="flex items-center space-x-2">
                  <RadioGroupItem value="notion-light" id="notion-light" />
                  <Label htmlFor="notion-light" className="flex items-center gap-2 cursor-pointer">
                    <Palette className="h-4 w-4" />
                    Notion Light
                  </Label>
                </div>
                <div className="flex items-center space-x-2">
                  <RadioGroupItem value="notion-dark" id="notion-dark" />
                  <Label htmlFor="notion-dark" className="flex items-center gap-2 cursor-pointer">
                    <Palette className="h-4 w-4" />
                    Notion Dark
                  </Label>
                </div>
              </RadioGroup>
            </div>

            <div className="space-y-4">
              <h3 className="text-lg font-medium">Color Schemes</h3>
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                {themes.map((themeOption) => (
                  <ThemeCard 
                    key={themeOption.value} 
                    theme={themeOption} 
                    isActive={selectedTheme === themeOption.value}
                    onClick={() => handleThemeChange(themeOption.value)}
                  />
                ))}
              </div>
            </div>
          </div>

          <div className="flex justify-end items-center gap-4 mt-8">
            {!isThemeSelected && (
              <p className="text-sm text-orange-500 font-medium">Please select a theme to continue</p>
            )}
            <Button 
              onClick={handleComplete} 
              size="lg"
              disabled={!isThemeSelected || isRedirecting}
              className={!isThemeSelected ? "opacity-50 cursor-not-allowed" : ""}
            >
              {isRedirecting ? "Redirecting..." : "Go to Inbox"}
            </Button>
          </div>
        </div>
      </Card>
    </div>
  );
} 