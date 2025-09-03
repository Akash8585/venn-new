import React, { createContext, useContext, useState, useRef, useCallback, ReactNode } from 'react';

// Interface for the context value
interface EmailPreviewContextValue {
  activePreviewId: string | null;
  setActivePreviewId: (id: string | null) => void;
}

// Create the context with a default value
const EmailPreviewContext = createContext<EmailPreviewContextValue>({
  activePreviewId: null,
  setActivePreviewId: () => {},
});

// Provider component with performance optimizations
export function EmailPreviewProvider({ children }: { children: ReactNode }) {
  const [activePreviewId, setActivePreviewId] = useState<string | null>(null);
  const activeIdRef = useRef<string | null>(null);
  
  // Debounced setter to reduce state updates and re-renders
  const debouncedSetPreviewId = useCallback((id: string | null) => {
    // If we're clearing the preview, do it immediately
    if (id === null) {
      if (activeIdRef.current !== null) {
        activeIdRef.current = null;
        setActivePreviewId(null);
      }
      return;
    }
    
    // If we're setting to the same ID, don't trigger a re-render
    if (id === activeIdRef.current) return;
    
    // Update the ref immediately
    activeIdRef.current = id;
    
    // Update the state to trigger React updates
    setActivePreviewId(id);
  }, []);

  return (
    <EmailPreviewContext.Provider 
      value={{ 
        activePreviewId, 
        setActivePreviewId: debouncedSetPreviewId 
      }}
    >
      {children}
    </EmailPreviewContext.Provider>
  );
}

// Custom hook to use the context
export function useEmailPreview() {
  return useContext(EmailPreviewContext);
} 