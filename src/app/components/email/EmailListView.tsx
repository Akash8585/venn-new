"use client";

import { EmailGroup } from "./EmailGroup";
import { EmailLoadingSkeleton, EmailLoadingMoreSkeleton } from "./EmailLoadingSkeleton";
import { RefObject, useEffect, useCallback } from "react";
import { type EmailMeta } from "@/app/utils/emailUtils";
import { useSearchParams } from "next/navigation";
import { Globe } from "lucide-react";
import { useNotionTheme } from "@/lib/theme-context";
import { useEmailPreview } from "@/lib/email-preview-context";

interface EmailListViewProps {
  loading: boolean;
  error: Error | null;
  emails: EmailMeta[];
  groupedEmails: { groupTitle: string | null; emails: EmailMeta[] }[];
  selectedEmailId: string | null;
  lastEmailRef: RefObject<HTMLDivElement | null>;
  isFetchingNextPage: boolean;
  onEmailClick: (id: string) => void;
  onEmailHover?: (id: string) => void;
  isInSelectMode?: boolean;
  selectedEmailIds?: string[];
  onSelectEmail?: (id: string, selected: boolean) => void;
  isRefreshing?: boolean;
  apiEndpoint?: string;
}

export function EmailListView({
  loading,
  error,
  emails,
  groupedEmails,
  selectedEmailId,
  lastEmailRef,
  isFetchingNextPage,
  onEmailClick,
  onEmailHover,
  isInSelectMode = false,
  selectedEmailIds = [],
  onSelectEmail,
  isRefreshing = false,
  apiEndpoint = "/api/gmail/inbox"
}: EmailListViewProps) {
  // Get search params to detect global search
  const searchParams = useSearchParams();
  const searchQuery = searchParams.get("q");
  const isGlobalSearch = searchParams.get("global") === "true";
  const isSearchActive = !!searchQuery;
  const { textColor, textMutedColor, borderColor, notionTheme } = useNotionTheme();
  
  // Get access to the preview context
  const { setActivePreviewId } = useEmailPreview();
  
  // Optimized scroll handler for better performance
  const handleScroll = useCallback(() => {
    setActivePreviewId(null);
  }, [setActivePreviewId]);
  
  // Clear any active previews when scrolling with optimized listener
  useEffect(() => {
    const container = document.querySelector('.overflow-y-auto');
    if (container) {
      // Use passive listener for better scroll performance
      container.addEventListener('scroll', handleScroll, { passive: true });
    }
    
    return () => {
      if (container) {
        container.removeEventListener('scroll', handleScroll);
      }
    };
  }, [handleScroll]);
  
  // Also listen for wheel events to cancel previews immediately
  useEffect(() => {
    const handleWheel = () => {
      setActivePreviewId(null);
    };
    
    window.addEventListener('wheel', handleWheel, { passive: true });
    
    return () => {
      window.removeEventListener('wheel', handleWheel);
    };
  }, [setActivePreviewId]);
  
  return (
    <div className="overflow-y-auto h-full w-full relative">
      {error && (
        <div className="p-4 text-red-500">{error instanceof Error ? error.message : 'Failed to fetch emails'}</div>
      )}
      
      {/* Show global search notice */}
      {isSearchActive && isGlobalSearch && (
        <div className="px-4 py-2 border-b" style={{ borderColor }}>
          <div className="flex items-center gap-2 text-sm">
            <Globe className="h-4 w-4" style={{ color: notionTheme.unreadBlue }} />
            <p style={{ color: notionTheme.unreadBlue }}>
              Showing results across all sections for &quot;<span className="font-medium">{searchQuery}</span>&quot;
            </p>
          </div>
        </div>
      )}
      
      {/* Show loader when initial loading or refreshing data */}
      {(loading && emails.length === 0) ? (
        <EmailLoadingSkeleton />
      ) : (
        <div>
          {/* Refreshing overlay - shows when data is refreshing but we have existing emails to show */}
          {isRefreshing && (
            <div className="absolute inset-0 bg-black/10 dark:bg-white/5 z-10 flex items-start justify-center">
              <div className="mt-6 bg-white dark:bg-gray-800 rounded-lg shadow-lg p-4">
                <div className="flex items-center space-x-2">
                  <div className="h-5 w-5 border-t-2 border-blue-500 rounded-full animate-spin"></div>
                  <span>Refreshing emails...</span>
                </div>
              </div>
            </div>
          )}
          
          {/* No results message */}
          {!loading && emails.length === 0 && isSearchActive && (
            <div className="flex flex-col items-center justify-center py-16">
              <div className="p-4 rounded-full mb-4" style={{ backgroundColor: notionTheme.bgHover }}>
                <svg 
                  xmlns="http://www.w3.org/2000/svg" 
                  fill="none" 
                  viewBox="0 0 24 24" 
                  strokeWidth="1.5" 
                  stroke="currentColor" 
                  className="w-6 h-6" 
                  style={{ color: textMutedColor }}
                >
                  <path strokeLinecap="round" strokeLinejoin="round" d="M21 21l-5.197-5.197m0 0A7.5 7.5 0 105.196 5.196a7.5 7.5 0 0010.607 10.607z" />
                </svg>
              </div>
              <h3 className="text-lg font-medium mb-1" style={{ color: textColor }}>No results found</h3>
              <p className="text-sm" style={{ color: textMutedColor }}>
                {isGlobalSearch 
                  ? "Try a different search query or check your spelling" 
                  : "Try searching across all sections or change your query"}
              </p>
              {!isGlobalSearch && (
                <p className="mt-4 text-sm" style={{ color: notionTheme.unreadBlue }}>
                  Tip: Click the globe icon to search across all sections
                </p>
              )}
            </div>
          )}
          
          {groupedEmails.map(({ groupTitle, emails: groupEmails }) => (
            <EmailGroup 
              key={groupTitle || 'today'}
              emails={groupEmails}
              allEmails={emails}
              selectedEmailId={selectedEmailId}
              lastEmailRef={lastEmailRef}
              onEmailClick={onEmailClick}
              onEmailHover={onEmailHover}
              isInSelectMode={isInSelectMode}
              selectedEmailIds={selectedEmailIds}
              onSelectEmail={onSelectEmail}
              apiEndpoint={apiEndpoint}
              groupTitle={groupTitle}
            />
          ))}
          
          {isFetchingNextPage && <EmailLoadingMoreSkeleton />}
        </div>
      )}
    </div>
  );
} 