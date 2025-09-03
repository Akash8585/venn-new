import React from "react";
import { AppSidebar } from "./app-sidebar";
import { QueryClient } from "@tanstack/react-query";
import { ThemeProvider } from "@/components/theme-provider";

// Common email endpoints to prefetch
const commonEndpoints = [
  "/api/gmail/inbox",
  "/api/gmail/all",
  "/api/gmail/sent",
  "/api/gmail/drafts"
];

// Common cache time values (in ms)
const STALE_TIME = 60 * 1000; // 1 minute 
const CACHE_TIME = 5 * 60 * 1000; // 5 minutes

async function prefetchEmailData(queryClient: QueryClient) {
  for (const endpoint of commonEndpoints) {
    await queryClient.prefetchQuery({
      queryKey: ['emails', endpoint],
      queryFn: async ({ pageParam = undefined }) => {
        const params = new URLSearchParams();
        if (pageParam) params.append('pageToken', pageParam as string);
        
        const response = await fetch(`${endpoint}?${params.toString()}`);
        if (!response.ok) {
          throw new Error(`Failed to prefetch ${endpoint}: ${response.status}`);
        }
        
        const data = await response.json();
        return {
          messages: data.messages || [],
          nextPageToken: data.nextPageToken || null,
          unreadCount: data.unreadCount || 0,
        };
      },
      initialPageParam: undefined,
      staleTime: STALE_TIME,
      gcTime: CACHE_TIME,
    });
  }

  // Prefetch the unread count
  await queryClient.prefetchQuery({
    queryKey: ['unreadCount'],
    queryFn: async () => {
      const response = await fetch('/api/gmail/unread/count');
      if (!response.ok) {
        throw new Error(`Failed to fetch unread count: ${response.status}`);
      }
      const data = await response.json();
      return data.count || 0;
    },
    staleTime: STALE_TIME,
    gcTime: CACHE_TIME
  });
}

export default async function ProtectedLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const queryClient = new QueryClient();
  await prefetchEmailData(queryClient);

  return (
    <ThemeProvider
      attribute="class"
      defaultTheme="system"
      enableSystem
      disableTransitionOnChange
    >
      <div className="flex h-screen w-full overflow-hidden bg-background">
        <AppSidebar />
        <main className="flex-1 overflow-auto bg-background text-foreground">
          {children}
        </main>
      </div>
    </ThemeProvider>
  );
}

export const dynamic = 'force-dynamic';
