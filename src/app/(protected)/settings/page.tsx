"use client";

import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import {
  Tabs,
  TabsContent,
  TabsList,
  TabsTrigger,
} from "@/components/ui/tabs";
import { useTheme } from "next-themes";
import { themes } from "@/lib/themes";
import { Check, Monitor, Moon, Palette, Sun, Shield, Cloud, MailQuestion, LucideIcon } from "lucide-react";
import { RadioGroup, RadioGroupItem } from "@/components/ui/radio-group";
import { Label } from "@/components/ui/label";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { useEffect, useState } from "react";

export default function SettingsPage() {
  const { theme: currentTheme, setTheme } = useTheme();
  const [privacyMode, setPrivacyMode] = useState<string>("cloud");
  const [importantEmails, setImportantEmails] = useState<string>("");

  // Load saved settings on mount
  useEffect(() => {
    const savedPrivacyMode = localStorage.getItem("privacy_mode");
    if (savedPrivacyMode) {
      setPrivacyMode(savedPrivacyMode);
    }
    
    const savedImportantEmails = localStorage.getItem("important_emails_description");
    if (savedImportantEmails) {
      setImportantEmails(savedImportantEmails);
    }
  }, []);

  const handlePrivacyModeChange = (value: string) => {
    setPrivacyMode(value);
    localStorage.setItem("privacy_mode", value);
  };

  const handleImportantEmailsSave = () => {
    localStorage.setItem("important_emails_description", importantEmails.trim());
  };

  const ThemeCard = ({ theme }: { theme: typeof themes[number] }) => {
    const isActive = currentTheme === theme.value;
    
    return (
      <div
        className={`relative rounded-md p-4  cursor-pointer border-2 transition-all ${
          isActive 
            ? 'border-primary ring-2 ring-primary/30' 
            : 'border-border hover:border-primary/50'
        }`}
        onClick={() => setTheme(theme.value)}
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

  const PrivacyModeCard = ({ mode, value, description, icon: Icon }: { 
    mode: string;
    value: string;
    description: string;
    icon: LucideIcon;
  }) => {
    const isActive = privacyMode === value;
    
    return (
      <div
        className={`relative rounded-lg p-6 cursor-pointer border-2 transition-all ${
          isActive 
            ? 'border-primary ring-2 ring-primary/30' 
            : 'border-border hover:border-primary/50'
        }`}
        onClick={() => handlePrivacyModeChange(value)}
      >
        <div className="flex items-start gap-4">
          <div className="bg-primary/10 p-3 rounded-full">
            <Icon className="h-6 w-6 text-primary" />
          </div>
          <div className="flex-1">
            <RadioGroupItem 
              value={value} 
              id={`privacy-${value}`}
              className="sr-only"
              checked={isActive}
            />
            <div className="flex justify-between items-start">
              <h3 className="font-medium text-lg">{mode}</h3>
              {isActive && <Check className="h-5 w-5 text-primary" />}
            </div>
            <p className="text-muted-foreground mt-1">{description}</p>
          </div>
        </div>
      </div>
    );
  };

  return (
    <div className="container mx-auto p-6">
      <h1 className="text-3xl font-bold mb-6">Settings</h1>
      
      <Tabs defaultValue="appearance">
        <TabsList className="mb-6">
          <TabsTrigger value="appearance" className="gap-2">
            <Palette className="h-4 w-4" />
            Appearance
          </TabsTrigger>
          <TabsTrigger value="privacy" className="gap-2">
            <Shield className="h-4 w-4" />
            Privacy Mode
          </TabsTrigger>
          <TabsTrigger value="important-emails" className="gap-2">
            <MailQuestion className="h-4 w-4" />
            Important Emails
          </TabsTrigger>
          {/* 
          <TabsTrigger value="notifications" className="gap-2">
            Notifications
          </TabsTrigger>
          <TabsTrigger value="general" className="gap-2">
            General
          </TabsTrigger>
          */}
        </TabsList>
        
        <TabsContent value="appearance">
          <Card>
            <CardHeader>
              <CardTitle>Appearance</CardTitle>
              <CardDescription>
                Customize the look and feel of your email client
              </CardDescription>
            </CardHeader>
            <CardContent>
              <div className="space-y-6">
                <div>
                  <h3 className="text-lg font-medium mb-4">Theme</h3>
                  <RadioGroup defaultValue={currentTheme} className="grid grid-cols-1 md:grid-cols-5 gap-4">
                    <div className="flex items-center space-x-2">
                      <RadioGroupItem value="system" id="system" onClick={() => setTheme("system")} />
                      <Label htmlFor="system" className="flex items-center gap-2 cursor-pointer">
                        <Monitor className="h-4 w-4" />
                        System
                      </Label>
                    </div>
                    <div className="flex items-center space-x-2">
                      <RadioGroupItem value="light" id="light" onClick={() => setTheme("light")} />
                      <Label htmlFor="light" className="flex items-center gap-2 cursor-pointer">
                        <Sun className="h-4 w-4" />
                        Light
                      </Label>
                    </div>
                    <div className="flex items-center space-x-2">
                      <RadioGroupItem value="dark" id="dark" onClick={() => setTheme("dark")} />
                      <Label htmlFor="dark" className="flex items-center gap-2 cursor-pointer">
                        <Moon className="h-4 w-4" />
                        Dark
                      </Label>
                    </div>
                    <div className="flex items-center space-x-2">
                      <RadioGroupItem value="notion-light" id="notion-light" onClick={() => setTheme("notion-light")} />
                      <Label htmlFor="notion-light" className="flex items-center gap-2 cursor-pointer">
                        <Palette className="h-4 w-4" />
                        Notion Light
                      </Label>
                    </div>
                    <div className="flex items-center space-x-2">
                      <RadioGroupItem value="notion-dark" id="notion-dark" onClick={() => setTheme("notion-dark")} />
                      <Label htmlFor="notion-dark" className="flex items-center gap-2 cursor-pointer">
                        <Palette className="h-4 w-4" />
                        Notion Dark
                      </Label>
                    </div>
                  </RadioGroup>
                </div>
                
                <div>
                  <h3 className="text-lg font-medium mb-4">Color Schemes</h3>
                  <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                    {themes.map((theme) => (
                      <ThemeCard key={theme.value} theme={theme} />
                    ))}
                  </div>
                </div>
              </div>
            </CardContent>
          </Card>
        </TabsContent>
        
        <TabsContent value="privacy">
          <Card>
            <CardHeader>
              <CardTitle>Privacy Mode</CardTitle>
              <CardDescription>
                Choose how Venn handles your data and processes your emails
              </CardDescription>
            </CardHeader>
            <CardContent>
              <div className="space-y-6">
                <RadioGroup 
                  value={privacyMode}
                  onValueChange={handlePrivacyModeChange}
                  className="flex flex-col gap-4"
                >
                  <PrivacyModeCard 
                    mode="Cloud Mode" 
                    value="cloud" 
                    description="Powerful with 24/7 background analysis"
                    icon={Cloud}
                  />
                  <PrivacyModeCard 
                    mode="Privacy Mode" 
                    value="privacy" 
                    description="Runs on your computer using local AI"
                    icon={Shield}
                  />
                </RadioGroup>
              </div>
            </CardContent>
          </Card>
        </TabsContent>
        
        <TabsContent value="important-emails">
          <Card>
            <CardHeader>
              <CardTitle>Important Emails</CardTitle>
              <CardDescription>
                Help us understand which emails are important to you
              </CardDescription>
            </CardHeader>
            <CardContent>
              <div className="space-y-6">
                <div className="space-y-4">
                  <Textarea
                    placeholder="Describe what emails matter to you, or leave blank if you don't have preferences."
                    value={importantEmails}
                    onChange={(e) => setImportantEmails(e.target.value)}
                    className="min-h-[150px] text-base"
                  />
                  <p className="text-muted-foreground text-sm">
                    For example: &ldquo;Work emails from my boss&rdquo;, &ldquo;Emails from my family&rdquo;, &ldquo;Newsletters about tech&rdquo;, etc.
                  </p>
                </div>
                <Button onClick={handleImportantEmailsSave}>Save Preferences</Button>
              </div>
            </CardContent>
          </Card>
        </TabsContent>
        
        {/* 
        <TabsContent value="notifications">
          <Card>
            <CardHeader>
              <CardTitle>Notifications</CardTitle>
              <CardDescription>
                Configure how you want to be notified about new emails
              </CardDescription>
            </CardHeader>
            <CardContent>
              <div className="space-y-4">
                <div className="flex items-center justify-between">
                  <div>
                    <Label>Enable Notifications</Label>
                    <p className="text-sm text-muted-foreground">
                      Receive notifications for new emails
                    </p>
                  </div>
                  <Switch
                    checked={notificationsEnabled}
                    onCheckedChange={setNotificationsEnabled}
                  />
                </div>
                <div className="flex items-center justify-between">
                  <div>
                    <Label>Sound Effects</Label>
                    <p className="text-sm text-muted-foreground">
                      Play sounds for notifications
                    </p>
                  </div>
                  <Switch
                    checked={soundsEnabled}
                    onCheckedChange={setSoundsEnabled}
                  />
                </div>
              </div>
            </CardContent>
          </Card>
        </TabsContent>
        
        <TabsContent value="general">
          <Card>
            <CardHeader>
              <CardTitle>General Settings</CardTitle>
              <CardDescription>
                Configure general application settings
              </CardDescription>
            </CardHeader>
            <CardContent>
              <div className="space-y-4">
                <div className="flex items-center justify-between">
                  <div>
                    <Label>Auto-save Drafts</Label>
                    <p className="text-sm text-muted-foreground">
                      Automatically save email drafts while composing
                    </p>
                  </div>
                  <Switch
                    checked={autoSaveEnabled}
                    onCheckedChange={setAutoSaveEnabled}
                  />
                </div>
              </div>
            </CardContent>
          </Card>
        </TabsContent>
        */}
      </Tabs>
    </div>
  );
} 