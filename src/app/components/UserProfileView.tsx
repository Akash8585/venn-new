"use client";

import { useUser } from "@clerk/nextjs";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { UserAvatar } from "./UserAvatar";
import { Skeleton } from "@/components/ui/skeleton";
import { useUserProfile } from "../hooks/useUserProfile";

export function UserProfileView() {
  const { user } = useUser();
  const { data: profileData, isLoading } = useUserProfile();
  
  if (isLoading) {
    return (
      <Card>
        <CardHeader>
          <CardTitle>User Profile</CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="flex items-center space-x-4">
            <Skeleton className="h-16 w-16 rounded-full" />
            <div className="space-y-2">
              <Skeleton className="h-4 w-[200px]" />
              <Skeleton className="h-4 w-[150px]" />
            </div>
          </div>
        </CardContent>
      </Card>
    );
  }
  
  return (
    <Card>
      <CardHeader>
        <CardTitle>User Profile</CardTitle>
      </CardHeader>
      <CardContent className="space-y-4">
        <div className="flex items-center space-x-4">
          <UserAvatar className="h-16 w-16" />
          <div className="space-y-1">
            <h3 className="text-lg font-medium">
              {user?.fullName || profileData?.name || "User"}
            </h3>
            <p className="text-sm text-muted-foreground">
              {user?.primaryEmailAddress?.emailAddress || profileData?.email || ""}
            </p>
          </div>
        </div>
      </CardContent>
    </Card>
  );
} 