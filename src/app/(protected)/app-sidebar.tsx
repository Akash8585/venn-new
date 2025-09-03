/* eslint-disable @typescript-eslint/no-unused-vars */
"use client";

import { SquarePen } from 'lucide-react';
import { useAuth, useUser, useClerk, useSessionList } from "@clerk/nextjs";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { cn } from "@/lib/utils";
import { useState, useEffect, useCallback, useRef, useMemo } from "react";
import { Button } from "@/components/ui/button";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Skeleton } from "@/components/ui/skeleton";
import { Input } from "@/components/ui/input";
import { useRouter } from "next/navigation";
import { UserAvatar } from "@/app/components/UserAvatar";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import {
  Inbox,
  FileText,
  Trash2,
  Archive,
  LogOut,
  Send,
  ShoppingBag,
  Clock,
  Users,
  MessageSquare,
  ChevronDown,
  ChevronRight,
  Megaphone,
  Plus,
  Settings,
  User,
  ChevronLeft,
  Star,
  Tag,
  AlertTriangle,
  CalendarDays,
  Github,
  Mail,
  Gift,
  HelpCircle,
  Download,
  ShieldAlert,
} from "lucide-react";
import { ComposeDialog } from "@/components/compose-dialog";
import { EMAIL_OPERATION_EVENT, type EmailOperationDetail } from "@/lib/events";
import { useQueryClient, useQuery } from "@tanstack/react-query";
import { useSidebarTheme } from "@/lib/sidebar-theme-utils";
import { MailSearchBar } from "@/components/mail-search-bar";
import { useMailCount } from "@/app/hooks/useMailCount";
import { useUserProfile } from "@/app/hooks/useUserProfile";
import { useUserAvatar } from "@/app/hooks/useUserAvatar";

// --- Define Nav Item Type --- 

interface NavItem {
  title: string;
  url: string;
  icon: React.ElementType; // Use React.ElementType for component type
  countEndpoint?: string | null; // Optional count endpoint
  isExternal?: boolean; // Optional flag for external links
}

// --- Redefined Sidebar Sections --- 

// Views Section
const viewItems: NavItem[] = [
  {
    title: "Inbox",
    url: "/inbox",
    icon: Inbox,
    countEndpoint: "inbox"
  },
  {
    title: "Promotions",
    url: "/promotions", 
    icon: Megaphone,
    countEndpoint: "promotions"
  },
  {
    title: "Social",
    url: "/social",
    icon: Users,
    countEndpoint: "social"
  },
  {
    title: "Starred",
    url: "/starred",
    icon: Star,
    countEndpoint: "starred"
  }
];

// Mail Section
const mailItems: NavItem[] = [
  {
    title: "All Mail",
    url: "/all",
    icon: Mail,
    countEndpoint: "all"
  },
  {
    title: "Sent",
    url: "/sent",
    icon: Send,
    countEndpoint: "sent"
  },
  {
    title: "Drafts",
    url: "/drafts",
    icon: FileText,
    countEndpoint: "drafts"
  },
  {
    title: "Spam",
    url: "/junk",
    icon: ShieldAlert,
    countEndpoint: "junk"
  },
  {
    title: "Trash",
    url: "/trash",
    icon: Trash2,
    countEndpoint: "trash"
  }
];

// Bottom Section
const utilityItems: NavItem[] = [
  {
    title: "Settings",
    url: "/settings",
    icon: Settings
  },
  // TODO: Add Refer friend link (Modal or page?)
  // {
  //   title: "Refer friend",
  //   url: "/refer", // Placeholder URL
  //   icon: Gift, // Placeholder Icon (Needs import)
  // },
  // TODO: Add Support & feedback link (External? Modal?)
  // {
  //   title: "Support & feedback",
  //   url: "/support", // Placeholder URL
  //   icon: HelpCircle, // Placeholder Icon (Needs import)
  // },
  // TODO: Add Get macOS app link
  // {
  //   title: "Get macOS app",
  //   url: "#", // Placeholder URL or action
  //   icon: Download // Placeholder Icon (Needs import)
  // }
];

interface EmailCount {
  [key: string]: number | null;
}

interface ProfileData {
  name: string | null;
  email: string | null;
  photo: string | null;
}

export function AppSidebar() {
  const router = useRouter();
  const queryClient = useQueryClient();
  const { isLoaded, isSignedIn } = useAuth();
  const { user } = useUser();
  const clerk = useClerk();
  const pathname = usePathname();
  const [showCompose, setShowCompose] = useState(false);
  const [userInitial, setUserInitial] = useState("U");
  const isLoading = !isLoaded;
  const [collapsed, setCollapsed] = useState(false);
  const [showMailSection, setShowMailSection] = useState(true);
  const [composeDraft, setComposeDraft] = useState<{
    to: string;
    cc?: string;
    bcc?: string;
    subject: string;
    body: string;
    id?: string;
  } | null>(null);
  const authErrorRef = useRef<boolean>(false);
  const debounceTimeout = useRef<NodeJS.Timeout | null>(null);
  const lastQueryUpdateTime = useRef<number>(0);

  // Use our centralized hooks for profile and avatar
  const { data: profileData, isLoading: isProfileLoading } = useUserProfile();
  const safeProfileData = profileData as ProfileData | undefined;
  const { avatar: profilePhoto } = useUserAvatar();

  // Add this line to use our theme utility
  const { colors, getIconColor, getNavItemClasses, getCountBadgeClasses, mounted } = useSidebarTheme();

  // Use the mail count hooks early so refetchFunctions can be created before being used
  const { data: inboxCount = 0, isLoading: isLoadingInboxCount, refetch: refetchInboxCount } = useMailCount('inbox');
  const { data: starredCount = 0, refetch: refetchStarredCount } = useMailCount('starred');
  const { data: allMailCount = 0, refetch: refetchAllMailCount } = useMailCount('all');
  const { data: promotionsCount = 0, refetch: refetchPromotionsCount } = useMailCount('promotions');
  const { data: socialCount = 0, refetch: refetchSocialCount } = useMailCount('social');
  const { data: sentCount = 0, refetch: refetchSentCount } = useMailCount('sent');
  const { data: draftsCount = 0, refetch: refetchDraftsCount } = useMailCount('drafts');
  const { data: junkCount = 0, refetch: refetchJunkCount } = useMailCount('junk');
  const { data: trashCount = 0, refetch: refetchTrashCount } = useMailCount('trash');

  // Map of refetch functions for quick access - created before used in effects
  const refetchFunctions = useMemo(() => ({
    inbox: refetchInboxCount,
    starred: refetchStarredCount,
    all: refetchAllMailCount,
    promotions: refetchPromotionsCount,
    social: refetchSocialCount,
    sent: refetchSentCount,
    drafts: refetchDraftsCount,
    junk: refetchJunkCount,
    trash: refetchTrashCount
  }), [
    refetchInboxCount, refetchStarredCount, refetchAllMailCount, 
    refetchPromotionsCount, refetchSocialCount, refetchSentCount, 
    refetchDraftsCount, refetchJunkCount, refetchTrashCount
  ]);

  // Get list of active sessions
  const { sessions, isLoaded: isSessionsLoaded } = useSessionList();
  const currentUserId = user?.id;

  // Add resize handler
  useEffect(() => {
    const handleResize = () => {
      if (window.innerWidth < 768) {
        setCollapsed(true);
      } else {
        setCollapsed(false);
      }
    };

    // Set initial state
    handleResize();

    // Add event listener
    window.addEventListener('resize', handleResize);

    // Cleanup
    return () => {
      window.removeEventListener('resize', handleResize);
    };
  }, []);

  // Update user initial when user changes
  useEffect(() => {
    if (user) {
      // Add debug logging to see what user data we're getting from Clerk
      console.log('Clerk user data:', {
        id: user.id,
        fullName: user.fullName,
        firstName: user.firstName,
        username: user.username,
        emailAddresses: user.emailAddresses
      });
      
      // Get the first character of the name for the avatar fallback
      const fullName = user.fullName || 
        (user.firstName && user.lastName ? `${user.firstName} ${user.lastName}` : '') ||
        user.firstName || 
        user.username || 
        (user.primaryEmailAddress?.emailAddress ? user.primaryEmailAddress.emailAddress.split('@')[0] : '') || 
        "User";
      
      setUserInitial(fullName.charAt(0).toUpperCase());
      
      // Force clear and refetch profile data
      queryClient.removeQueries({ queryKey: ["userProfile"] });
    } else {
      // Clear initial when user is logged out
      setUserInitial("U");
    }
  }, [user, queryClient]);

  // Listen for email operations to update counts immediately
  useEffect(() => {
    const handleEmailOperation = (event: CustomEvent<EmailOperationDetail>) => {
      const { type, affectedLabels = [] } = event.detail;
      console.log('Email operation detected:', type, 'Affected labels:', affectedLabels);
      
      // Set of endpoints to refresh based on the operation
      const endpointsToRefresh = new Set<string>();
      
      // Always refresh inbox count on any email operation
      endpointsToRefresh.add('inbox');
      
      // If specific labels were affected, refresh their counts
      if (affectedLabels.length > 0) {
        for (const label of affectedLabels) {
          // Map Gmail labels to our endpoints
          if (label === 'INBOX') endpointsToRefresh.add('inbox');
          if (label === 'STARRED') endpointsToRefresh.add('starred');
          if (label === 'DRAFT') endpointsToRefresh.add('drafts');
          if (label === 'SENT') endpointsToRefresh.add('sent');
          if (label === 'SPAM') endpointsToRefresh.add('junk');
          if (label === 'TRASH') endpointsToRefresh.add('trash');
          if (label === 'CATEGORY_SOCIAL') endpointsToRefresh.add('social');
          if (label === 'CATEGORY_PROMOTIONS') endpointsToRefresh.add('promotions');
        }
      } else {
        // If no specific labels, refresh based on operation type
        if (type === 'star') {
          endpointsToRefresh.add('starred');
        } else if (type === 'archive') {
          endpointsToRefresh.add('all');
        } else if (type === 'trash') {
          endpointsToRefresh.add('trash');
        } else if (type === 'delete') {
          // When deleting, refresh all counts
          endpointsToRefresh.add('all');
          endpointsToRefresh.add('trash');
        }
      }
      
      // Refresh all the identified endpoints
      for (const endpoint of endpointsToRefresh) {
        if (endpoint in refetchFunctions) {
          console.log(`Refreshing count for ${endpoint}`);
          refetchFunctions[endpoint as keyof typeof refetchFunctions]();
        }
      }
    };

    window.addEventListener(EMAIL_OPERATION_EVENT, handleEmailOperation as EventListener);
    
    return () => {
      window.removeEventListener(EMAIL_OPERATION_EVENT, handleEmailOperation as EventListener);
    };
  }, [refetchFunctions]);

  // Enhanced display count function to handle various formats and ensure numbers
  const displayCount = useCallback((countEndpoint: string | null): number => {
    if (!countEndpoint) return 0;
    
    // Map of all count values
    const countMap: Record<string, number> = {
      inbox: Number(inboxCount) || 0,
      starred: Number(starredCount) || 0,
      all: Number(allMailCount) || 0,
      promotions: Number(promotionsCount) || 0,
      social: Number(socialCount) || 0,
      sent: Number(sentCount) || 0,
      drafts: Number(draftsCount) || 0,
      junk: Number(junkCount) || 0,
      trash: Number(trashCount) || 0
    };
    
    return countEndpoint in countMap ? countMap[countEndpoint] : 0;
  }, [
    inboxCount, starredCount, allMailCount, promotionsCount, 
    socialCount, sentCount, draftsCount, junkCount, trashCount
  ]);

  // Updated invalidateEmailCounts function for TanStack Query to be more selective
  const invalidateEmailCounts = useCallback((specific?: string) => {
    if (authErrorRef.current) return;
    
    // If a specific endpoint is provided, only invalidate that one
    if (specific) {
      queryClient.invalidateQueries({ 
        queryKey: ['mailCount', specific],
        exact: true
      });
      return;
    }
    
    // Otherwise invalidate all count queries
    queryClient.invalidateQueries({ queryKey: ['mailCount'] });
  }, [queryClient]);

  // Update the query cache subscription with improved throttling and more selective invalidation
  useEffect(() => {
    // If there's an auth error, don't set up the subscription
    if (authErrorRef.current) return;
    
    let isUpdating = false;
    const MIN_UPDATE_INTERVAL = 30000; // Minimum 30 seconds between general updates (increased from 10s)
    const CRITICAL_UPDATE_INTERVAL = 2000; // Allow critical updates every 2 seconds
    
    // Set up a query cache listener with proper throttling
    const unsubscribe = queryClient.getQueryCache().subscribe(() => {
      // Prevent recursive updates
      if (isUpdating) return;
      
      const now = Date.now();
      
      // Check if any queries have auth errors
      const authErrorQueries = queryClient.getQueryCache().findAll({
        predicate: (query) => {
          const state = query.state;
          return Boolean(
            state.error && 
            (typeof state.error === 'object' && 
              ('status' in state.error && (state.error.status === 401)))
          );
        }
      });
      
      // If we have auth errors, stop invalidating
      if (authErrorQueries.length > 0) {
        console.log('Detected auth errors, pausing count updates');
        authErrorRef.current = true;
        return;
      }
      
      // Check for star operations specifically
      const starOperations = queryClient.getQueryCache().findAll({
        predicate: (query) => {
          if (Array.isArray(query.queryKey) && 
              query.queryKey.length > 1 && 
              typeof query.queryKey[1] === 'string') {
            const queryKey = query.queryKey[1];
            return queryKey.includes('/star');
          }
          return false;
        }
      });
      
      // If we have star operations, only update starred count
      if (starOperations.length > 0) {
        // If last critical update was too recent, skip
        if (now - lastQueryUpdateTime.current < CRITICAL_UPDATE_INTERVAL) {
          return;
        }
        
        isUpdating = true;
        try {
          // Only invalidate starred count
          invalidateEmailCounts('starred');
        } finally {
          isUpdating = false;
          lastQueryUpdateTime.current = now;
        }
        return;
      }
      
      // For other operations, use longer throttle time
      if (now - lastQueryUpdateTime.current < MIN_UPDATE_INTERVAL) {
        return;
      }
      
      // Check for email modification operations
      const modifyingQueries = queryClient.getQueryCache().findAll({
        predicate: (query) => {
          if (Array.isArray(query.queryKey) && 
              query.queryKey.length > 1 && 
              typeof query.queryKey[1] === 'string') {
            const queryKey = query.queryKey[1];
            return queryKey.includes('/send') || 
                   queryKey.includes('/delete') ||
                   queryKey.includes('/move') ||
                   queryKey.includes('/update') ||
                   queryKey.includes('/trash');
          }
          return false;
        }
      });
      
      if (modifyingQueries.length > 0) {
        isUpdating = true;
        try {
          // For major operations, do a more targeted invalidation
          // Only invalidate inbox count which is most important
          invalidateEmailCounts('inbox');
        } finally {
          isUpdating = false;
          lastQueryUpdateTime.current = now;
        }
      }
    });
    
    // Store the current timeout in a variable for cleanup
    const currentTimeout = debounceTimeout.current;
    
    return () => {
      unsubscribe();
      if (currentTimeout) {
        clearTimeout(currentTimeout);
      }
    };
  }, [queryClient, invalidateEmailCounts]);

  // Reset auth error flag when status changes
  useEffect(() => {
    if (isSignedIn) {
      authErrorRef.current = false;
    }
  }, [isSignedIn]);

  // Custom logout function to clear all user data before signing out
  const handleSignOut = () => {
    // Clear various storages
    localStorage.removeItem("onboarding_completed");
    localStorage.removeItem("privacy_mode");
    localStorage.removeItem("important_emails_description");
    localStorage.removeItem("theme");
    localStorage.removeItem("sidebar-mode");
    
    // More thorough query cache clearing - remove all user data
    queryClient.clear(); // Clear all queries
    window.sessionStorage.clear(); // Clear session storage
    
    // Sign out with Clerk
    clerk.signOut({ redirectUrl: '/' });
  };

  // Handle switching between accounts
  const handleSwitchAccount = (sessionId: string) => {
    if (clerk) {
      // Switch to a different session
      clerk.setActive({ session: sessionId });
    }
  };

  // Handle adding a new account
  const handleAddAccount = () => {
    if (clerk) {
      // Open Clerk's sign-in modal to add a new account
      clerk.openSignIn({
        redirectUrl: window.location.pathname,
        afterSignUpUrl: "/onboarding/privacy-mode"
      });
    }
  };

  // Ensure fresh data on mount and when user changes
  useEffect(() => {
    // Clear stale data from any previous users
    if (user?.id) {
      // Invalidate all user-related queries
      queryClient.invalidateQueries({ queryKey: ["userProfile"] });
      queryClient.invalidateQueries({ queryKey: ["mailCount"] });
      queryClient.invalidateQueries({ queryKey: ["emails"] });
      
      // Force refetch profile data
      refetchFunctions.inbox?.();
    }
  }, [user?.id, queryClient, refetchFunctions]);

  return (
    <div 
      className={cn(
        "h-screen flex flex-col border-r transition-all duration-300 ease-in-out", // Removed bg/text/border, will add specific below
        // Apply Notion sidebar background
        "bg-notion-dark-bgSidebar border-notion-dark-border",
        collapsed ? "w-[68px]" : "w-[240px]" // Adjusted collapsed width slightly
      )}
    >
      {/* Header */}
      <div className={`flex justify-between items-center min-w-0 p-3 h-[54px]`}> 
        {collapsed ? (
          <div className="flex items-center justify-center w-full">
            {/* Collapsed Avatar Trigger */}
              <DropdownMenu>
                <DropdownMenuTrigger asChild>
                <div className={cn(
                  "cursor-pointer p-1.5 transition-colors duration-150 rounded-md",
                  colors.bgHover.replace('hover:', ''), // Base background
                  `hover:${colors.bgHover.replace('hover:', '')}` // Add explicit hover state with opacity
                )}> 
                  <Avatar className="h-7 w-7">
                    <AvatarImage src={profilePhoto ?? safeProfileData?.photo ?? undefined} alt={safeProfileData?.name || "User"} />
                      <AvatarFallback>{userInitial}</AvatarFallback>
                    </Avatar>
                  </div>
                </DropdownMenuTrigger>
              {/* Dropdown Content */}
                <DropdownMenuContent align="start" className="w-56">
                <DropdownMenuLabel className="flex flex-col pb-2">
                  <div className={`text-sm font-medium ${colors.text}`}>
                    {safeProfileData?.name || 
                     user?.fullName || 
                     (user?.firstName && user?.lastName ? `${user?.firstName} ${user?.lastName}` : '') ||
                     user?.firstName || 
                     user?.username || 
                     (user?.primaryEmailAddress?.emailAddress ? user.primaryEmailAddress.emailAddress.split('@')[0] : '') || 
                     "User"}
                  </div>
                  <div className="text-xs text-muted-foreground mt-1">
                    {safeProfileData?.email || user?.primaryEmailAddress?.emailAddress || ""}
                  </div>
                </DropdownMenuLabel>
                <DropdownMenuSeparator />
                
                {/* Display list of accounts */}
                {isSessionsLoaded && sessions && sessions.length > 1 && (
                  <>
                    <div className="px-2 py-1.5">
                      <p className="text-xs text-muted-foreground font-medium">Switch account</p>
                    </div>
                    {sessions.map((session) => {
                      const isCurrentSession = session.user?.id === currentUserId;
                      return (
                        <DropdownMenuItem 
                          key={session.id}
                          className={`flex items-center gap-2 ${isCurrentSession ? 'bg-muted' : ''}`}
                          onClick={() => !isCurrentSession && handleSwitchAccount(session.id)}
                        >
                          <Avatar className="h-6 w-6">
                            <AvatarImage src={session.user?.imageUrl ?? undefined} />
                            <AvatarFallback>{session.user?.firstName?.[0] || session.user?.emailAddresses?.[0]?.emailAddress?.[0] || '?'}</AvatarFallback>
                          </Avatar>
                          <div className="flex flex-col">
                            <span className="text-sm">{session.user?.firstName || session.user?.emailAddresses?.[0]?.emailAddress?.split('@')?.[0] || 'User'}</span>
                            <span className="text-xs text-muted-foreground">{session.user?.emailAddresses?.[0]?.emailAddress || 'No email'}</span>
                          </div>
                          {isCurrentSession && (
                            <div className="ml-auto">
                              <div className="h-2 w-2 rounded-full bg-green-500" />
                            </div>
                          )}
                        </DropdownMenuItem>
                      );
                    })}
                    <DropdownMenuSeparator />
                  </>
                )}
                
                <DropdownMenuItem className="flex items-center gap-2" onClick={handleAddAccount}>
                  <Plus className="h-4 w-4" />
                  Add account
                </DropdownMenuItem>
                <Link href="/profile"><DropdownMenuItem>Profile</DropdownMenuItem></Link>
                <Link href="/settings"><DropdownMenuItem>Settings</DropdownMenuItem></Link>
                <DropdownMenuSeparator />
                <DropdownMenuItem className="text-red-500" onClick={handleSignOut}>Sign out</DropdownMenuItem>
                </DropdownMenuContent>
              </DropdownMenu>
            </div>
        ) : (
          // Expanded Header Content
          <>
            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <div className={cn(
                  "flex items-center min-w-0 cursor-pointer gap-3 flex-1 mr-2 p-1.5 rounded-md",
                  colors.bgHover.replace('hover:', ''), // Base background
                  `hover:${colors.bgHover.replace('hover:', '')}`, // Add explicit hover state
                  "transition-colors duration-150"
                )}>
                  <UserAvatar className="h-6 w-6 shrink-0" />
                  <div className="flex flex-col overflow-hidden">
                    {/* Username only in header - no email */}
                    <span className={`text-[13px] font-medium truncate ${colors.text}`}>
                      {safeProfileData?.name || 
                        user?.fullName || 
                        (user?.firstName && user?.lastName ? `${user?.firstName} ${user?.lastName}` : '') ||
                        user?.firstName || 
                        user?.username || 
                        (user?.primaryEmailAddress?.emailAddress ? user.primaryEmailAddress.emailAddress.split('@')[0] : '') || 
                        "User"}
                    </span>
                  </div>
                  {/* Moved chevron outside the text container */}
                  <ChevronDown className={`h-[16px] w-[16px] ${colors.textMuted} shrink-0 ml-1`} />
                </div>
              </DropdownMenuTrigger>
              {/* Dropdown Content */}
              <DropdownMenuContent align="start" className="w-56">
                <DropdownMenuLabel className="flex flex-col pb-2">
                  <div className={`text-sm font-medium ${colors.text}`}>
                    {safeProfileData?.name || 
                     user?.fullName || 
                     (user?.firstName && user?.lastName ? `${user?.firstName} ${user?.lastName}` : '') ||
                     user?.firstName || 
                     user?.username || 
                     (user?.primaryEmailAddress?.emailAddress ? user.primaryEmailAddress.emailAddress.split('@')[0] : '') || 
                     "User"}
                  </div>
                  <div className="text-xs text-muted-foreground mt-1">
                    {safeProfileData?.email || user?.primaryEmailAddress?.emailAddress || ""}
                  </div>
                </DropdownMenuLabel>
                <DropdownMenuSeparator />
                
                {/* Display list of accounts */}
                {isSessionsLoaded && sessions && sessions.length > 1 && (
                  <>
                    <div className="px-2 py-1.5">
                      <p className="text-xs text-muted-foreground font-medium">Switch account</p>
                    </div>
                    {sessions.map((session) => {
                      const isCurrentSession = session.user?.id === currentUserId;
                      return (
                        <DropdownMenuItem 
                          key={session.id}
                          className={`flex items-center gap-2 ${isCurrentSession ? 'bg-muted' : ''}`}
                          onClick={() => !isCurrentSession && handleSwitchAccount(session.id)}
                        >
                          <Avatar className="h-6 w-6">
                            <AvatarImage src={session.user?.imageUrl ?? undefined} />
                            <AvatarFallback>{session.user?.firstName?.[0] || session.user?.emailAddresses?.[0]?.emailAddress?.[0] || '?'}</AvatarFallback>
                          </Avatar>
                          <div className="flex flex-col">
                            <span className="text-sm">{session.user?.firstName || session.user?.emailAddresses?.[0]?.emailAddress?.split('@')?.[0] || 'User'}</span>
                            <span className="text-xs text-muted-foreground">{session.user?.emailAddresses?.[0]?.emailAddress || 'No email'}</span>
                          </div>
                          {isCurrentSession && (
                            <div className="ml-auto">
                              <div className="h-2 w-2 rounded-full bg-green-500" />
                            </div>
                          )}
                        </DropdownMenuItem>
                      );
                    })}
                    <DropdownMenuSeparator />
                  </>
                )}
                
                <DropdownMenuItem className="flex items-center gap-2" onClick={handleAddAccount}>
                  <Plus className="h-4 w-4" />
                  Add account
                </DropdownMenuItem>
                <Link href="/profile"><DropdownMenuItem>Profile</DropdownMenuItem></Link>
                <Link href="/settings"><DropdownMenuItem>Settings</DropdownMenuItem></Link>
                <DropdownMenuSeparator />
                <DropdownMenuItem className="text-red-500" onClick={handleSignOut}>Sign out</DropdownMenuItem>
              </DropdownMenuContent>
            </DropdownMenu>
            {/* Compose button icon */}
          <Button
            variant="ghost"
              size="icon" 
              className={cn(
                "w-8 h-8 flex-shrink-0 rounded-md",
                colors.textMuted,
                `${colors.bgHover} hover:${colors.text}`,
                "transition-colors duration-150"
              )}
          onClick={() => {
                setComposeDraft(null); 
            setShowCompose(true);
          }}
              title="Compose"
        >
              <SquarePen className="h-[16px] w-[16px]" />
        </Button>
          </>
        )}
      </div> {/* End Header */}

      {/* Search Input */}
      {!collapsed && (
        <div className={`px-3 pb-3 pt-0`}>
          <MailSearchBar
            className={cn(
              "h-9 border focus-visible:ring-0 focus-visible:ring-offset-0 text-[14px] rounded-md",
              "bg-transparent",
              colors.text,
              `placeholder:${colors.textMuted}`
            )}
            iconClassName={colors.textMuted}
            placeholder="Search mail"
            showGlobalToggle={true}
          />
        </div>
      )}

      {/* Compose Dialog (Styling inside ComposeDialog component needed separately) */}
      <ComposeDialog 
        open={showCompose} 
        onOpenChange={(open) => {
          setShowCompose(open);
          // Refresh drafts when compose dialog closes
          if (!open) {
            queryClient.invalidateQueries({ 
              predicate: (query) => 
                query.queryKey[0] === 'emails' && 
                typeof query.queryKey[1] === 'string' && 
                query.queryKey[1].includes('/api/gmail/drafts')
            });
            invalidateEmailCounts(); // Use our new function instead of fetchCounts
          }
        }} 
        draftData={composeDraft || undefined} 
      />

      {/* Main Navigation Area (Scrollable) */}
      <nav className="flex-1 px-2 pt-1 pb-3 space-y-1 overflow-y-auto"> {/* Adjusted top spacing */}
        
        {/* --- Views Section --- */}
        {!collapsed && (
          <div className="px-2 pt-1 pb-1">
            <h2 className={`text-[11px] font-semibold uppercase tracking-wider ${colors.headingText}`}>VIEWS</h2>
          </div>
        )}
        {viewItems.map((item) => {
          const isActive = !item.isExternal && pathname === item.url;
          let iconColor = "text-notion-dark-textMuted"; // Default icon color
          
          // Custom icon colors based on item title
          if (item.title === "Inbox") iconColor = "text-red-500";
          if (item.title === "Promotions") iconColor = "text-purple-500";
          if (item.title === "Social") iconColor = "text-blue-500";
          if (item.title === "Starred") iconColor = "text-yellow-500";

          return (
          <Link
            key={item.title}
            href={item.url}
              target={item.isExternal ? "_blank" : undefined}
              rel={item.isExternal ? "noopener noreferrer" : undefined}
              className={getNavItemClasses(isActive, collapsed)} // Use the utility function
            title={collapsed ? item.title : undefined}
          >
              <div className="flex items-center gap-3"> {/* Increased gap */}
                <item.icon className={cn(
                  "h-[16px] w-[16px] flex-shrink-0",
                  isActive ? colors.text : getIconColor(item.title), // Use theme-aware icon colors
                  "transition-colors duration-150" // Smooth transition for icon color
                )} />
                {!collapsed && <span className="text-[13px]">{item.title}</span>}
            </div>
              {!collapsed && item.countEndpoint && (
                <span className={getCountBadgeClasses()}>
                  {isLoadingInboxCount && item.countEndpoint === 'inbox' ? (
                    <Skeleton className="h-4 w-8" />
                  ) : (
                    displayCount(item.countEndpoint)
                  )}
                </span>
              )}
          </Link>
          )
        })}

        {/* --- Mail Section (Always Visible) --- */}
        {!collapsed && (
          <>
            <div className="pt-3 px-2 pb-1">
              <h2 className={`text-[11px] font-semibold uppercase tracking-wider ${colors.headingText}`}>MAIL</h2>
            </div>
            {mailItems.map((item) => {
              const isActive = !item.isExternal && pathname === item.url;
              return (
          <Link
            key={item.title}
            href={item.url}
                  target={item.isExternal ? "_blank" : undefined}
                  rel={item.isExternal ? "noopener noreferrer" : undefined}
                  className={getNavItemClasses(isActive)} // Use the utility function
                  title={item.title}
                >
                  <div className="flex items-center gap-3"> {/* Increased gap */}
                    <item.icon className={cn(
                      "h-[16px] w-[16px] flex-shrink-0",
                      isActive ? colors.text : colors.textMuted, // Use theme colors
                      "transition-colors duration-150" // Smooth transition for icon color
                    )} />
                    <span className="text-[13px]">{item.title}</span>
            </div>
                  {item.countEndpoint && (
                    <span className={getCountBadgeClasses()}>
                      {isLoadingInboxCount && item.countEndpoint === 'inbox' ? (
                        <Skeleton className="h-4 w-8" />
                      ) : (
                        displayCount(item.countEndpoint)
                      )}
                    </span>
                  )}
                </Link>
              )
            })}
          </>
        )}
      </nav> {/* End Main Navigation Area */}

      {/* Footer Section */}
      <div className={`mt-auto p-3`}> 
        {collapsed ? (
          <div className="flex flex-col items-center space-y-2">
            <Link href="/settings">
              <Button 
                variant="ghost" 
                size="icon" 
                title="Settings" 
                className={cn(
                  "h-8 w-8 rounded-md",
                  colors.textMuted,
                  `${colors.bgHover} hover:${colors.text}`,
                  "transition-colors duration-150"
                )}
              >
                <Settings className="h-[16px] w-[16px]" />
              </Button>
          </Link>
            {/* Placeholder for other icons */}
            <Button 
              variant="ghost" 
              size="icon" 
              title="Get macOS app" 
              className={cn(
                "h-8 w-8 rounded-md",
                colors.textMuted,
                `${colors.bgHover} hover:${colors.text}`,
                "transition-colors duration-150"
              )}
            >
              <Download className="h-[16px] w-[16px]" />
            </Button>
      </div>
        ) : (
          <div className="space-y-1"> {/* Increased spacing */}
            {!utilityItems.length && (
              <>
                {/* Apply Notion styling to placeholder footer items */}
                <Link href="/settings">
                  <div className={cn(
                    "flex items-center gap-3 text-[13px] rounded-md",
                    colors.textMuted,
                    "px-3 py-1.5",
                    `${colors.bgHover} hover:${colors.text}`,
                    "cursor-pointer transition-colors duration-150"
                  )}>
                    <Settings className="h-[16px] w-[16px]" /> 
                    Settings
                  </div>
                </Link>
                <div className={cn(
                  "flex items-center gap-3 text-[13px] rounded-md",
                  colors.textMuted,
                  "px-3 py-1.5",
                  `${colors.bgHover} hover:${colors.text}`,
                  "cursor-pointer transition-colors duration-150"
                )}>
                  <Gift className="h-[16px] w-[16px]" /> 
                  Refer friend
                </div>
                <div className={cn(
                  "flex items-center gap-3 text-[13px] rounded-md",
                  colors.textMuted,
                  "px-3 py-1.5",
                  `${colors.bgHover} hover:${colors.text}`,
                  "cursor-pointer transition-colors duration-150"
                )}>
                  <HelpCircle className="h-[16px] w-[16px]" /> 
                  Support & feedback
                </div>
                <div className={cn(
                  "flex items-center gap-3 text-[13px] rounded-md",
                  colors.textMuted,
                  "px-3 py-1.5",
                  `${colors.bgHover} hover:${colors.text}`,
                  "cursor-pointer transition-colors duration-150"
                )}>
                  <Download className="h-[16px] w-[16px]" /> 
                  Get macOS app
                </div>
              </>
      )}
    </div>
        )}
      </div> {/* End Footer Section */}

    </div> // End Main Component Wrapper
  );
}
