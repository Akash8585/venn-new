"use client";

import { useUserAvatar } from '../hooks/useUserAvatar';
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { useUser } from '@clerk/nextjs';

interface UserAvatarProps {
  className?: string;
}

export function UserAvatar({ className }: UserAvatarProps) {
  const { avatar, isLoading } = useUserAvatar();
  const { user } = useUser();
  
  // Get user initial for fallback
  const userInitial = user?.fullName?.[0] || 
    user?.firstName?.[0] || 
    user?.username?.[0] || 
    user?.primaryEmailAddress?.emailAddress?.[0] || 
    'U';

  return (
    <Avatar className={className}>
      {!isLoading && (
        <AvatarImage 
          src={avatar || undefined} 
          alt={user?.fullName || "User"} 
          className="object-cover"
        />
      )}
      <AvatarFallback>{userInitial.toUpperCase()}</AvatarFallback>
    </Avatar>
  );
} 