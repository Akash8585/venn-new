"use client";

export const dynamic = 'force-dynamic';

import { useAuth, useUser } from "@clerk/nextjs";
import { useEffect, useState } from "react";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";

interface GmailProfile {
  emailAddress: string;
  messagesTotal: number;
  threadsTotal: number;
  historyId: string;
  timestamp: number;
}

interface UserProfile {
  name: string;
  email: string;
}

export default function ProfilePage() {
  const { isLoaded, isSignedIn } = useAuth();
  const { user } = useUser();
  const [gmailProfile, setGmailProfile] = useState<GmailProfile | null>(null);
  const [userProfile, setUserProfile] = useState<UserProfile | null>(null);
  const [profilePhoto, setProfilePhoto] = useState<string | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const userInitial = userProfile?.name?.charAt(0) || userProfile?.email?.charAt(0) || "U";

  useEffect(() => {
    const fetchData = async () => {
      try {
        console.log('Starting profile data fetch...');
        const timestamp = Date.now();
        
        // Add explicit cache busting and retry
        const fetchWithRetry = async (url: string, retries = 2) => {
          for (let i = 0; i <= retries; i++) {
            try {
              const response = await fetch(`${url}?t=${timestamp}&retry=${i}`);
              if (response.ok) {
                return response;
              }
              console.log(`Retry ${i+1}/${retries+1} for ${url}...`);
            } catch (err) {
              console.error(`Fetch error (attempt ${i+1}):`, err);
              if (i === retries) throw err;
            }
          }
          throw new Error(`Failed after ${retries} retries`);
        };
        
        // Fetch data from both endpoints with retry logic
        const [profileRes, peopleRes] = await Promise.all([
          fetchWithRetry('/api/gmail/profile'),
          fetchWithRetry('/api/people/profile')
        ]);

        console.log('API Response status:', {
          gmail: profileRes.status,
          people: peopleRes.status
        });

        // Handle Gmail profile data
        if (profileRes.ok) {
          const profileData = await profileRes.json();
          
          if (user && profileData.clerkUserId && profileData.clerkUserId !== user.id) {
            console.error('Gmail profile data mismatch:', {
              currentUserId: user.id,
              profileUserId: profileData.clerkUserId
            });
            console.log('Rejecting mismatched profile data');
          } else {
            // Log and verify data is present
            console.log('Gmail profile data:', {
              emailAddress: profileData.emailAddress,
              messagesTotal: typeof profileData.messagesTotal === 'number' ? profileData.messagesTotal : 'missing',
              threadsTotal: typeof profileData.threadsTotal === 'number' ? profileData.threadsTotal : 'missing',
              historyId: profileData.historyId || 'missing',
              timestamp: profileData.timestamp
            });
            
            // Ensure we have actual numbers or default to 0
            const messagesTotal = typeof profileData.messagesTotal === 'number' ? profileData.messagesTotal : 0;
            const threadsTotal = typeof profileData.threadsTotal === 'number' ? profileData.threadsTotal : 0; 
            
            setGmailProfile({
              ...profileData,
              messagesTotal: messagesTotal,
              threadsTotal: threadsTotal
            });
          }
        } else {
          const errorData = await profileRes.json().catch(() => ({}));
          console.error('Gmail profile error:', {
            status: profileRes.status,
            statusText: profileRes.statusText,
            error: errorData
          });
        }

        // Helper function to get best possible name from Clerk user
        const getClerkName = () => {
          if (!user) return "Not provided";
          return user.fullName || 
                 (user.firstName && user.lastName ? `${user.firstName} ${user.lastName}` : '') ||
                 user.firstName || 
                 user.username || 
                 (user.primaryEmailAddress?.emailAddress ? user.primaryEmailAddress.emailAddress.split('@')[0] : '') || 
                 "Not provided";
        };
        
        if (peopleRes.ok) {
          const peopleData = await peopleRes.json();
          
          if (user && peopleData.clerkUserId && peopleData.clerkUserId !== user.id) {
            console.error('People profile data mismatch:', {
              currentUserId: user.id,
              profileUserId: peopleData.clerkUserId
            });
            setUserProfile({
              name: getClerkName(),
              email: user.primaryEmailAddress?.emailAddress || ""
            });
            
            // Try to get avatar from Clerk
            if (user.imageUrl) {
              setProfilePhoto(user.imageUrl);
            }
          } else {
            console.log('People profile data:', {
              name: peopleData.name,
              email: peopleData.email,
              hasPhoto: !!peopleData.photo,
              timestamp: peopleData.timestamp
            });
            
            setUserProfile({
              name: peopleData.name || getClerkName(),
              email: peopleData.email || user?.primaryEmailAddress?.emailAddress || ""
            });
            
            // More robust photo handling - try Google photo first, Clerk photo as fallback
            if (peopleData.photo) {
              console.log('Using Google photo from people API');
              setProfilePhoto(peopleData.photo);
            } else if (user?.imageUrl) {
              console.log('Using Clerk photo as fallback');
              setProfilePhoto(user.imageUrl);
            }
          }
        } else {
          const errorData = await peopleRes.json().catch(() => ({}));
          console.error('People profile error:', {
            status: peopleRes.status,
            statusText: peopleRes.statusText,
            error: errorData
          });
          
          if (user) {
            setUserProfile({
              name: getClerkName(),
              email: user.primaryEmailAddress?.emailAddress || ""
            });
          }
        }
      } catch (error) {
        console.error('Error fetching profile data:', {
          error,
          message: error instanceof Error ? error.message : 'Unknown error'
        });
        
        if (user) {
          setUserProfile({
            name: user.fullName || 
                  (user.firstName && user.lastName ? `${user.firstName} ${user.lastName}` : '') ||
                  user.firstName || 
                  user.username || 
                  (user.primaryEmailAddress?.emailAddress ? user.primaryEmailAddress.emailAddress.split('@')[0] : '') || 
                  "Not provided",
            email: user.primaryEmailAddress?.emailAddress || ""
          });
        }
      } finally {
        setIsLoading(false);
      }
    };

    if (isLoaded && isSignedIn) {
      console.log('Auth status:', {
        isLoaded,
        isSignedIn,
        hasUser: !!user,
        userId: user?.id
      });
      fetchData();
    }
  }, [isLoaded, isSignedIn, user]);

  // Add this to ensure we display the email even if Gmail profile doesn't have it
  useEffect(() => {
    // If we have user data but no Gmail profile, we can still show the email
    if (user && !gmailProfile && !isLoading) {
      const email = user.primaryEmailAddress?.emailAddress;
      if (email) {
        setGmailProfile({
          emailAddress: email,
          messagesTotal: 0,
          threadsTotal: 0,
          historyId: "",
          timestamp: Date.now()
        });
      }
    }
  }, [user, gmailProfile, isLoading]);

  // Helper function to format large numbers
  const formatNumber = (num?: number): string => {
    if (num === undefined || num === null) return '0';
    return num.toLocaleString();
  };

  if (!isLoaded || isLoading) {
    return (
      <div className="min-h-screen bg-background">
        <div className="container max-w-2xl py-12 px-4 sm:px-6 lg:px-8">
          <h1 className="text-3xl font-bold mb-8">My Profile</h1>
          <Card>
            <CardContent className="py-6">
              <div className="flex items-center space-x-4">
                <Skeleton className="h-16 w-16 rounded-full" />
                <div className="space-y-2">
                  <Skeleton className="h-4 w-[200px]" />
                  <Skeleton className="h-4 w-[150px]" />
                </div>
              </div>
            </CardContent>
          </Card>
        </div>
      </div>
    );
  }

  if (!isSignedIn) {
    return (
      <div className="min-h-screen bg-background">
        <div className="container max-w-2xl py-12 px-4 sm:px-6 lg:px-8">
          <h1 className="text-3xl font-bold mb-8">My Profile</h1>
          <p className="text-muted-foreground">Please sign in to view your profile.</p>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-background">
      <div className="container max-w-3xl py-12 px-4 sm:px-6 lg:px-8">
        <h1 className="text-3xl font-bold mb-8">My Profile</h1>
        
        <Card>
          <CardHeader>
            <CardTitle>Account Information</CardTitle>
          </CardHeader>
          <CardContent className="space-y-8">
            <div className="flex items-start space-x-6">
              <Avatar className="h-24 w-24">
                <AvatarImage 
                  src={profilePhoto || undefined} 
                  alt={userProfile?.name || "User"} 
                  className="object-cover"
                  onError={(e) => {
                    console.error('Failed to load profile photo');
                    e.currentTarget.src = '';
                  }}
                />
                <AvatarFallback className="text-2xl">{userInitial}</AvatarFallback>
              </Avatar>
              <div className="space-y-1">
                <h2 className="text-2xl font-semibold">{userProfile?.name || "Not provided"}</h2>
                {/* Ensure email is displayed, using multiple fallback sources */}
                <p className="text-muted-foreground">
                  {gmailProfile?.emailAddress || 
                   userProfile?.email || 
                   user?.primaryEmailAddress?.emailAddress || 
                   "Email not available"}
                </p>
                {gmailProfile?.historyId && (
                  <p className="text-xs text-muted-foreground">History ID: {gmailProfile.historyId}</p>
                )}
              </div>
            </div>

            <div className="space-y-4">
              <h3 className="text-lg font-semibold">Email Statistics</h3>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <Card className="bg-card/50">
                  <CardContent className="pt-6">
                    <div className="text-2xl font-bold">
                      {formatNumber(gmailProfile?.messagesTotal)}
                    </div>
                    <p className="text-sm text-muted-foreground">Total Messages</p>
                  </CardContent>
                </Card>
                <Card className="bg-card/50">
                  <CardContent className="pt-6">
                    <div className="text-2xl font-bold">
                      {formatNumber(gmailProfile?.threadsTotal)}
                    </div>
                    <p className="text-sm text-muted-foreground">Total Threads</p>
                  </CardContent>
                </Card>
              </div>
            </div>

            <div className="space-y-4">
              <h3 className="text-lg font-semibold">Account Management</h3>
              <Button
                variant="outline"
                className="w-full sm:w-auto"
                onClick={() => window.open("https://myaccount.google.com/", "_blank")}
              >
                Manage Google Account
              </Button>
            </div>
          </CardContent>
        </Card>
      </div>
    </div>
  );
} 