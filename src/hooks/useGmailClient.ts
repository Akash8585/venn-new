"use client";

import { useState, useEffect } from "react";
import { useAuth } from "@clerk/nextjs";
import { toast } from "sonner";

type GmailClientState = {
  token: string | null;
  loading: boolean;
  error: string | null;
};

export const useGmailClient = () => {
  const { isSignedIn, isLoaded } = useAuth();
  const [state, setState] = useState<GmailClientState>({
    token: null,
    loading: true,
    error: null,
  });

  useEffect(() => {
    const getGmailToken = async () => {
      if (!isLoaded) return;
      
      if (!isSignedIn) {
        setState({
          token: null,
          loading: false,
          error: "User not signed in",
        });
        return;
      }
      
      try {
        // Fetch token from our API
        const response = await fetch("/api/auth/gmail-token");
        if (!response.ok) {
          throw new Error("Failed to get Gmail token");
        }
        
        const data = await response.json();
        setState({
          token: data.token,
          loading: false,
          error: null,
        });
      } catch (error) {
        console.error("Error getting Gmail token:", error);
        setState({
          token: null,
          loading: false,
          error: error instanceof Error ? error.message : "Unknown error",
        });
        toast.error("Failed to access Gmail. Please reconnect your Google account.");
      }
    };

    getGmailToken();
  }, [isSignedIn, isLoaded]);

  // Helper function to make authenticated Gmail API requests
  const gmailFetch = async (
    endpoint: string, 
    options: RequestInit = {}
  ) => {
    if (!state.token) {
      throw new Error("No Gmail token available");
    }
    
    try {
      const response = await fetch(endpoint, {
        ...options,
        headers: {
          ...options.headers,
          "Content-Type": "application/json",
        },
      });
      
      if (!response.ok) {
        const errorData = await response.json().catch(() => ({}));
        throw new Error(errorData.error || "Gmail API request failed");
      }
      
      return response;
    } catch (error) {
      console.error(`Error with Gmail API request to ${endpoint}:`, error);
      throw error;
    }
  };

  return {
    ...state,
    gmailFetch,
    isReady: !state.loading && !state.error && !!state.token,
  };
}; 