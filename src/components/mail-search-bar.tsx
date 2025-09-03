"use client";

import { useRef, useEffect, useState } from "react";
import { useRouter, useSearchParams, usePathname } from "next/navigation";
import { Input } from "@/components/ui/input";
import { Search, Globe } from "lucide-react";
import { cn } from "@/lib/utils";
import { useSearchStore } from "@/store/searchStore";

// Section mapping for more user-friendly display
const SECTION_DISPLAY_NAMES: Record<string, string> = {
  '/inbox': 'Inbox',
  '/sent': 'Sent',
  '/drafts': 'Drafts',
  '/starred': 'Starred',
  '/trash': 'Trash',
  '/junk': 'Spam',
  '/all': 'All Mail',
  '/social': 'Social',
  '/promotions': 'Promotions'
};

// Recent searches functionality is disabled for now
// const RECENT_SEARCHES_KEY = "recent_mail_searches";

// function getRecentSearches(): string[] {
//   if (typeof window === "undefined") return [];
//   try {
//     return JSON.parse(localStorage.getItem(RECENT_SEARCHES_KEY) || "[]");
//   } catch {
//     return [];
//   }
// }

export function MailSearchBar({
  className,
  iconClassName,
  showGlobalToggle = true
}: {
  className?: string;
  placeholder?: string;
  iconClassName?: string;
  showGlobalToggle?: boolean;
}) {
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const searchStore = useSearchStore();
  const [localSearchQuery, setLocalSearchQuery] = useState(searchStore.searchQuery);
  const debounceTimeout = useRef<NodeJS.Timeout | null>(null);
  const initialValueSet = useRef(false);
  
  // Get current section from pathname
  const currentSection = Object.entries(SECTION_DISPLAY_NAMES).find(
    ([path]) => pathname.includes(path)
  );
  const sectionName = currentSection ? currentSection[1] : 'Mail';
  
  // Update placeholder based on current section and global state
  const effectivePlaceholder = searchStore.isGlobalSearch 
    ? "Search all mail" 
    : `Search ${sectionName.toLowerCase()}`;

  // Sync with URL params on mount and when URL changes
  useEffect(() => {
    const urlQuery = searchParams.get("q") || "";
    const isGlobal = searchParams.get("global") === "true";
    
    console.log("MailSearchBar: URL params changed", { urlQuery, isGlobal });
    
    if (!initialValueSet.current) {
      // On first load, update the store from URL
      searchStore.setSearchQuery(urlQuery);
      searchStore.setGlobalSearch(isGlobal);
      setLocalSearchQuery(urlQuery);
      initialValueSet.current = true;
    } else {
      // When URL changes externally, update local state
      setLocalSearchQuery(urlQuery);
    }
  }, [searchParams, searchStore]);

  // Sync local state with store
  useEffect(() => {
    setLocalSearchQuery(searchStore.searchQuery);
  }, [searchStore.searchQuery]);

  const updateSearch = (query: string, isGlobal: boolean) => {
    // Create new search params from current
    const params = new URLSearchParams(searchParams.toString());
    
    // Update query parameter
    if (query) {
      params.set("q", query);
    } else {
      params.delete("q");
    }
    
    // Update global parameter
    if (isGlobal) {
      params.set("global", "true");
    } else {
      params.delete("global");
    }
    
    // Navigate to same path with updated params
    console.log("Updating search:", { query, isGlobal, url: `${pathname}?${params.toString()}` });
    router.push(`${pathname}?${params.toString()}`);
  };

  const handleChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const value = e.target.value;
    setLocalSearchQuery(value);
    searchStore.setSearchQuery(value);
    
    if (debounceTimeout.current) clearTimeout(debounceTimeout.current);
    
    debounceTimeout.current = setTimeout(() => {
      updateSearch(value, searchStore.isGlobalSearch);
    }, 300);
  };

  const handleGlobalSearchToggle = () => {
    const newGlobalValue = !searchStore.isGlobalSearch;
    searchStore.setGlobalSearch(newGlobalValue);
    updateSearch(localSearchQuery, newGlobalValue);
  };

  // Clean up any timeouts on unmount
  useEffect(() => {
    return () => {
      if (debounceTimeout.current) clearTimeout(debounceTimeout.current);
    };
  }, []);

  return (
    <div className="space-y-2">
      <div className="relative">
        <Search className={cn(
          "absolute left-3 top-1/2 transform -translate-y-1/2 h-[16px] w-[16px] text-muted-foreground",
          iconClassName
        )} />
        
        {/* Position the globe icon to the right of the search box */}
        {showGlobalToggle && (
          <div 
            className={`absolute top-1/2 right-2 transform -translate-y-1/2 cursor-pointer z-10 hover:bg-gray-100 dark:hover:bg-gray-800 p-1 rounded-full transition-colors`}
            onClick={handleGlobalSearchToggle}
            title={searchStore.isGlobalSearch ? "Searching all mail" : `Searching ${sectionName} only`}
          >
            <Globe 
              className={cn(
                "h-4 w-4",
                searchStore.isGlobalSearch ? "text-blue-500" : "text-muted-foreground"
              )} 
            />
          </div>
        )}
        
        <Input
          type="search"
          placeholder={effectivePlaceholder}
          value={localSearchQuery}
          onChange={handleChange}
          className={cn(
            "h-9 pl-10 pr-10", // Right padding for the globe icon
            "bg-transparent",
            "focus-visible:ring-0 focus-visible:ring-offset-0",
            className
          )}
          autoComplete="off"
        />
      </div>
    </div>
  );
} 