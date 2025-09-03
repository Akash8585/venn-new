"use client";

import { Search } from "lucide-react";
import { Input } from "@/components/ui/input";
import { useState, useCallback, useEffect, useRef } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { useQuery } from "@tanstack/react-query";
import { cn } from "@/lib/utils";
// import { useToast } from "@/components/ui/use-toast"; // Not using toast for errors

interface SearchBarProps {
  className?: string;
  placeholder?: string;
  iconClassName?: string;
  onSearchResults?: (results: EmailSearchResult[]) => void;
}

// Define a type for email search results
interface EmailSearchResult {
  id: string;
  threadId: string;
  from: string;
  subject: string;
  date: string;
  snippet: string;
  isUnread?: boolean;
  labels?: string[];
}

export function SearchBar({ 
  className, 
  placeholder = "Search emails...",
  iconClassName,
  onSearchResults
}: SearchBarProps) {
  const router = useRouter();
  const searchParams = useSearchParams();
  const [searchQuery, setSearchQuery] = useState(searchParams.get("q") || "");
  // const { toast: _toast } = useToast(); // Not using toast for errors
  const debounceTimeout = useRef<NodeJS.Timeout | null>(null);

  // Debounce search query
  const debouncedSearch = useCallback(
    (value: string) => {
      if (debounceTimeout.current) {
        clearTimeout(debounceTimeout.current);
      }

      debounceTimeout.current = setTimeout(() => {
        const params = new URLSearchParams(searchParams.toString());
        if (value) {
          params.set("q", value);
        } else {
          params.delete("q");
        }
        router.push(`?${params.toString()}`);
      }, 300); // Increased debounce time to 300ms
    },
    [router, searchParams]
  );

  // Handle search input changes
  const handleSearch = (e: React.ChangeEvent<HTMLInputElement>) => {
    const value = e.target.value;
    setSearchQuery(value);
    debouncedSearch(value);
  };

  // Cleanup timeout on unmount
  useEffect(() => {
    return () => {
      if (debounceTimeout.current) {
        clearTimeout(debounceTimeout.current);
      }
    };
  }, []);

  // Fetch search results
  const { 
    data: searchResults, 
    isLoading 
    // Error is captured but not displayed in UI, handled by returning empty results
    // error: _error 
  } = useQuery({
    queryKey: ["search", searchQuery],
    queryFn: async () => {
      if (!searchQuery) return { messages: [], totalResults: 0 };
      
      const response = await fetch(`/api/gmail/search?q=${encodeURIComponent(searchQuery)}`);
      if (!response.ok) {
        const errorData = await response.json();
        throw new Error(errorData.error || 'Search failed');
      }
      return response.json();
    },
    enabled: searchQuery.length > 0,
    retry: 1,
    staleTime: 30000, // Cache results for 30 seconds
    refetchOnWindowFocus: false, // Disable refetch on window focus
  });

  // Handle search results
  useEffect(() => {
    if (searchResults?.messages) {
      onSearchResults?.(searchResults.messages);
    }
  }, [searchResults, onSearchResults]);

  // No toast on error; errors can be handled inline in the email list if needed

  return (
    <div className="relative">
      <Search className={cn(
        "absolute left-3 top-1/2 transform -translate-y-1/2 h-[16px] w-[16px] text-muted-foreground",
        iconClassName
      )} />
      <Input
        type="search"
        placeholder={placeholder}
        value={searchQuery}
        onChange={handleSearch}
        className={cn(
          "h-9 pl-10 pr-4",
          "bg-transparent",
          "focus-visible:ring-0 focus-visible:ring-offset-0",
          isLoading && "opacity-50",
          className
        )}
        disabled={isLoading}
      />
    </div>
  );
} 