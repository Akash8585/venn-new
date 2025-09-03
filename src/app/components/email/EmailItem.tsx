import { formatEmailAddress, formatDate, cn } from "@/lib/utils";
import { Ref, useState, useRef, useEffect, useCallback, useMemo } from "react";
import { useNotionTheme } from "@/lib/theme-context";
import { useEmailPreview } from "@/lib/email-preview-context";
import { Checkbox } from "@/components/ui/checkbox";
import { EmailThumbnailPreview } from "./EmailThumbnailPreview";
import { EmailActionButtons } from "./EmailActionButtons";
import { useEmailOperations } from "../../hooks/useEmailOperations";
import { type EmailMeta } from "@/app/utils/emailUtils";

interface EmailItemProps {
  email: EmailMeta & {
    attachments?: { url: string }[];
    isStarred?: boolean;
    section?: string;
  };
  isSelected: boolean;
  isLastInGroup: boolean;
  isOverallLast: boolean;
  lastEmailRef: Ref<HTMLDivElement | null>;
  onEmailClick: (id: string) => void;
  onEmailHover?: (() => void);
  isInSelectMode?: boolean;
  onSelect?: (id: string, selected: boolean) => void;
  isChecked?: boolean;
  apiEndpoint?: string;
}

export function EmailItem({
  email,
  isSelected,
  isLastInGroup,
  isOverallLast,
  lastEmailRef,
  onEmailClick,
  onEmailHover,
  isInSelectMode = false,
  onSelect,
  isChecked = false,
  apiEndpoint = "/api/gmail/inbox"
}: EmailItemProps) {
  const { name } = formatEmailAddress(email.from || '');
  const { textColor, textMutedColor, bgActiveColor, bgHoverColor, borderColor } = useNotionTheme();
  const [isHovered, setIsHovered] = useState(false);
  const [cursorPosition, setCursorPosition] = useState({ x: 0, y: 0 });
  const itemRef = useRef<HTMLDivElement>(null);
  const hoverTimerRef = useRef<NodeJS.Timeout | null>(null);
  const positionRef = useRef(cursorPosition);
  
  // Keep the current position updated in a ref to avoid unnecessary renders
  useEffect(() => {
    positionRef.current = cursorPosition;
  }, [cursorPosition]);
  
  // Get global preview state from context
  const { activePreviewId, setActivePreviewId } = useEmailPreview();
  
  // Check if this email's preview is currently active
  const showThumbnail = activePreviewId === email.id;
  
  // Get email operations
  const operations = useEmailOperations(apiEndpoint);

  const handleDelete = useCallback((e: React.MouseEvent) => {
    e.stopPropagation();
    e.preventDefault();
    
    // Apply visual transition first for immediate feedback
    if (itemRef.current) {
      itemRef.current.style.opacity = '0';
      itemRef.current.style.height = '0';
      itemRef.current.style.overflow = 'hidden';
      itemRef.current.style.transition = 'all 300ms ease-out';
    }
    
    // Then perform the actual operation
    operations.deleteEmails([email.id]);
  }, [email.id, operations]);

  const handleMarkAsRead = useCallback((e: React.MouseEvent) => {
    e.stopPropagation();
    e.preventDefault();
    operations.markAsRead([email.id]);
  }, [email.id, operations]);
  
  const handleMarkAsUnread = useCallback((e: React.MouseEvent) => {
    e.stopPropagation();
    e.preventDefault();
    operations.markAsUnread([email.id]);
  }, [email.id, operations]);

  // Get initial star status from persistent storage if available
  const getInitialStarStatus = useCallback(() => {
    // If we're in the starred section, email is definitely starred
    if (email.section === 'starred') {
      return true;
    }
    
    if (typeof window === 'undefined') return email.isStarred === true;
    
    // Check the global Map first (faster)
    if ((window as any).__emailStarStatus?.has(email.id)) {
      return (window as any).__emailStarStatus.get(email.id);
    }
    
    // Fall back to localStorage
    try {
      const key = `email_star_${email.id}`;
      const stored = localStorage.getItem(key);
      if (stored !== null) {
        const isStarred = stored === 'true';
        
        // Update the Map for future access
        if (!(window as any).__emailStarStatus) {
          (window as any).__emailStarStatus = new Map();
        }
        (window as any).__emailStarStatus.set(email.id, isStarred);
        
        return isStarred;
      }
    } catch (err) {
      // Ignore localStorage errors
    }
    
    // Default to the prop value
    return email.isStarred === true;
  }, [email.id, email.isStarred, email.section]);
  
  // Make isUnread and isStarred explicit - convert undefined to false
  const isUnread = email.isUnread === true;
  // Stars are ALWAYS on in the starred section
  const isStarredSection = email.section === 'starred' || apiEndpoint === '/api/gmail/starred';
  const isStarred = isStarredSection ? true : getInitialStarStatus();
  
  // Track local read and star state for immediate UI updates
  const [localIsUnread, setLocalIsUnread] = useState(isUnread);
  const [localIsStarred, setLocalIsStarred] = useState(isStarred);
  
  // Define resetThumbnail first before using it in other functions
  const resetThumbnail = useCallback(() => {
    // Only reset if this is the active preview
    if (activePreviewId === email.id) {
      setActivePreviewId(null);
    }
    
    // Clear the timer if it exists
    if (hoverTimerRef.current) {
      clearTimeout(hoverTimerRef.current);
      hoverTimerRef.current = null;
    }
  }, [activePreviewId, email.id, setActivePreviewId]);

  // Handle email click - close thumbnail before navigating
  const handleEmailClick = useCallback((e: React.MouseEvent) => {
    resetThumbnail();
    
    // Check if we should toggle star (if shift key is pressed)
    if (e.shiftKey) {
      e.preventDefault();
      e.stopPropagation();
      // Toggle star when shift-clicking on email
      operations.toggleStar(email.id, localIsStarred);
      return;
    }
    
    // Normal click - navigate to email view
    onEmailClick(email.id);
  }, [email.id, onEmailClick, resetThumbnail, operations, localIsStarred]);
  
  // Mouse down handler for star on single-click
  const handleMouseDown = useCallback((e: React.MouseEvent) => {
    // Only handle left clicks directly on the email row (not on actions/buttons)
    if (e.button === 0 && e.target instanceof Element) {
      const isActionButton = e.target.closest('button') !== null;
      const isCheckbox = e.target.closest('[role="checkbox"]') !== null;
      
      // If clicking directly on the email (not on a button or checkbox)
      if (!isActionButton && !isCheckbox) {
        // Star the email on single click
        operations.toggleStar(email.id, localIsStarred);
      }
    }
  }, [email.id, localIsStarred, operations]);
  
  // Optimize cursor tracking - use throttling to reduce updates
  const handleMouseMove = useCallback((e: React.MouseEvent) => {
    // Skip unnecessary position updates if we're not showing a thumbnail
    if (!showThumbnail && !isHovered) return;
    
    // Update cursor position at most every 50ms to reduce lag
    const updatePosition = () => {
      // Get relative cursor position within the email item
      if (itemRef.current) {
        const rect = itemRef.current.getBoundingClientRect();
        const relativeX = e.clientX - rect.left;
        
        // If cursor is over the checkbox area (first 50px), never show thumbnail
        const isOverCheckbox = relativeX < 50;
        
        if (isOverCheckbox) {
          if (showThumbnail) {
            resetThumbnail();
          }
          return;
        }
        
        // If cursor moves to the sender area, also close thumbnail
        const isOverSender = relativeX >= 50 && relativeX < 200;
        if (isOverSender && showThumbnail) {
          resetThumbnail();
          return;
        }
      }
      
      // Only update state if position changed significantly (3+ pixels)
      const currentPos = positionRef.current;
      const diffX = Math.abs(currentPos.x - e.clientX);
      const diffY = Math.abs(currentPos.y - e.clientY);
      
      if (diffX > 3 || diffY > 3) {
        setCursorPosition({
          x: e.clientX,
          y: e.clientY
        });
      }
    };
    
    // Use requestAnimationFrame for smoother updates
    requestAnimationFrame(updatePosition);
  }, [showThumbnail, isHovered, resetThumbnail]);
  
  // Check if email content is loaded (has body) - memoize this calculation
  const isEmailContentReady = useMemo(() => {
    // First check: Do we have any body content at all?
    if (!email.body || email.body.trim() === '') {
      return false;
    }
    
    // Make sure the email body is substantial enough to display (at least 10 characters)
    if (email.body.length < 10) {
      return false;
    }
    
    return true;
  }, [email.body]);
  
  // Handle mouse enter with optimized delay
  const handleMouseEnter = useCallback((e: React.MouseEvent) => {
    setIsHovered(true);
    
    // Skip thumbnail for checkbox area (left side)
    if (itemRef.current) {
      const rect = itemRef.current.getBoundingClientRect();
      const relativeX = e.clientX - rect.left;
      
      // Don't show thumbnail if hovering over the checkbox or left area (~50px)
      if (relativeX < 50) {
        return;
      }
    }
    
    // Initial cursor position for thumbnail placement
    setCursorPosition({
      x: e.clientX,
      y: e.clientY
    });
    
    // First ensure we have the content by triggering the hover callback
    // This is critical after page refresh when email bodies aren't loaded yet
    if (onEmailHover) {
      // Always call this to ensure the email body is fetched
      onEmailHover();
      
      // For emails without body content, the above call will fetch it
      // We need a short delay to allow the fetch to complete
      if (!isEmailContentReady) {
        console.log(`Fetching content for email ${email.id}`);
      }
    }
    
    // Clear any existing timer
    if (hoverTimerRef.current) {
      clearTimeout(hoverTimerRef.current);
    }
    
    // Set a new timer to show the thumbnail after delay
    hoverTimerRef.current = setTimeout(() => {
      // If content is ready or has been loaded during the delay
      if (email.body && email.body.length > 10 && document.hasFocus()) {
        setActivePreviewId(email.id);
      } else if (onEmailHover && !isEmailContentReady) {
        // If content still not ready, try fetching again and set a new timer
        onEmailHover();
        
        // Try one more time after the content might be loaded
        setTimeout(() => {
          if (email.body && email.body.length > 10 && isHovered && document.hasFocus()) {
            setActivePreviewId(email.id);
          }
        }, 300);
      }
    }, 350);
  }, [email.id, email.body, isEmailContentReady, onEmailHover, setActivePreviewId, isHovered]);
  
  // Handle mouse leave with optimized cleanup 
  const handleMouseLeave = useCallback(() => {
    setIsHovered(false);
    
    // Clear the hover timer immediately
    if (hoverTimerRef.current) {
      clearTimeout(hoverTimerRef.current);
      hoverTimerRef.current = null;
    }
    
    // Close the thumbnail immediately to improve responsiveness
    if (activePreviewId === email.id) {
      // Use requestAnimationFrame to avoid jank
      requestAnimationFrame(() => {
        setActivePreviewId(null);
      });
    }
  }, [activePreviewId, email.id, setActivePreviewId]);
  
  // Sync local state with prop changes
  useEffect(() => {
    setLocalIsUnread(isUnread);
  }, [isUnread]);
  
  useEffect(() => {
    setLocalIsStarred(isStarred);
  }, [isStarred]);
  
  // Handle star events to update this item's local state
  useEffect(() => {
    // Listen for read/unread events
    const handleEmailReadNow = (event: Event) => {
      const { id, isUnread } = (event as CustomEvent).detail;
      if (id === email.id) {
        setLocalIsUnread(isUnread);
      }
    };
    
    // Listen for star events from direct clicks
    const handleEmailStarNow = (event: Event) => {
      const { id, isStarred } = (event as CustomEvent).detail;
      if (id === email.id) {
        // Store the star status in a persistent way
        // This helps prevent losing state during re-renders
        if (typeof window !== 'undefined') {
          // Use a combination of localStorage and a session-based Map
          // This ensures multiple browser tabs work correctly while being performant
          try {
            const key = `email_star_${id}`;
            localStorage.setItem(key, isStarred ? 'true' : 'false');
            
            // Also store in a global Map for faster access
            if (!(window as any).__emailStarStatus) {
              (window as any).__emailStarStatus = new Map();
            }
            (window as any).__emailStarStatus.set(id, isStarred);
          } catch (err) {
            // Ignore localStorage errors (quota, etc.)
            console.warn('Could not save star status to localStorage:', err);
          }
        }
        
        // Update local state for immediate UI response
        setLocalIsStarred(isStarred);
        
        // Find the star icon and update its appearance
        if (itemRef.current) {
          const emailItem = itemRef.current;
          const starIcon = emailItem.querySelector('.star-icon');
          
          if (starIcon) {
            // Update the star appearance
            if (isStarred) {
              starIcon.classList.add('text-yellow-500', 'fill-yellow-500');
              starIcon.setAttribute('style', 'color: #f59e0b; filter: drop-shadow(0 0 2px rgba(251,191,36,0.8))');
            } else {
              starIcon.classList.remove('text-yellow-500', 'fill-yellow-500');
              starIcon.removeAttribute('style');
            }
          }
        }
      }
    };
    
    // Listen for star success events (from the mutation)
    const handleEmailStarSuccess = (event: Event) => {
      const { id, isStarred } = (event as CustomEvent).detail;
      if (id === email.id) {
        // Update local state
        setLocalIsStarred(isStarred);
      }
    };
    
    // Handle deletion events
    const handleEmailDeleteNow = (event: Event) => {
      const { ids } = (event as CustomEvent).detail;
      if (ids && Array.isArray(ids) && ids.includes(email.id)) {
        // Update visual appearance immediately
        if (itemRef.current) {
          itemRef.current.style.opacity = '0';
          itemRef.current.style.height = '0';
          itemRef.current.style.overflow = 'hidden';
          itemRef.current.style.transition = 'all 300ms ease-out';
          itemRef.current.style.pointerEvents = 'none';
          
          // Set a data attribute to indicate this item is deleted
          // React can use this to decide whether to render the item
          itemRef.current.setAttribute('data-email-deleted', 'true');
        }
      }
    };
    
    // Handle removing from starred section
    const handleRemoveFromStarred = (event: Event) => {
      const { id } = (event as CustomEvent).detail;
      if (id === email.id && email.section === 'starred') {
        console.log(`Removing email ${id} from starred section`);
        
        // Hide this email item immediately
        if (itemRef.current) {
          // Apply fade out and shrink animation
          itemRef.current.style.opacity = '0';
          itemRef.current.style.height = '0';
          itemRef.current.style.marginTop = '0';
          itemRef.current.style.marginBottom = '0';
          itemRef.current.style.paddingTop = '0';
          itemRef.current.style.paddingBottom = '0';
          itemRef.current.style.overflow = 'hidden';
          itemRef.current.style.transition = 'all 150ms ease-out';
          itemRef.current.style.pointerEvents = 'none';
          
          // Set a data attribute to indicate this item should be removed
          itemRef.current.setAttribute('data-email-removed', 'true');
          
          // Actually remove from DOM after animation completes
          setTimeout(() => {
            if (itemRef.current) {
              itemRef.current.style.display = 'none';
            }
          }, 150);
        }
      }
    };
    
    document.addEventListener('email-read-now', handleEmailReadNow);
    document.addEventListener('email-star-now', handleEmailStarNow);
    document.addEventListener('email-star-success', handleEmailStarSuccess);
    document.addEventListener('email-delete-now', handleEmailDeleteNow);
    document.addEventListener('email-remove-from-starred', handleRemoveFromStarred);
    
    return () => {
      document.removeEventListener('email-read-now', handleEmailReadNow);
      document.removeEventListener('email-star-now', handleEmailStarNow);
      document.removeEventListener('email-star-success', handleEmailStarSuccess);
      document.removeEventListener('email-delete-now', handleEmailDeleteNow);
      document.removeEventListener('email-remove-from-starred', handleRemoveFromStarred);
    };
  }, [email.id, email.section]);
  
  // Enhanced star toggle with animation and TanStack Query integration
  const handleToggleStarWithAnimation = useCallback((e: React.MouseEvent) => {
    // Log for debugging
    console.log(`Toggle star in EmailItem for ${email.id}, current status: ${localIsStarred}, section: ${email.section || apiEndpoint}`);
    
    // Ensure basic event handling
    e.stopPropagation();
    e.preventDefault();
    
    // In starred section, we're always unstarring
    const isInStarredSection = email.section === 'starred' || apiEndpoint === '/api/gmail/starred';
    const effectiveCurrentStatus = isInStarredSection ? true : localIsStarred;
    
    // Get the opposite of current state
    const newStarStatus = !effectiveCurrentStatus;
    console.log(`New star status will be: ${newStarStatus ? 'starred' : 'unstarred'}`);
    
    // Special case for unstarring in the starred section - remove immediately
    if (!newStarStatus && isInStarredSection && itemRef.current) {
      console.log(`Unstarring in the starred section - removing immediately`);
      // Hide this email item immediately
      itemRef.current.style.opacity = '0';
      itemRef.current.style.height = '0';
      itemRef.current.style.overflow = 'hidden';
      itemRef.current.style.transition = 'all 150ms ease-out';
      itemRef.current.style.pointerEvents = 'none';
      
      // Add a small delay before removing from view to allow animation
      setTimeout(() => {
        if (itemRef.current) {
          itemRef.current.style.display = 'none';
        }
      }, 150);
    }
    
    // Directly update the UI for immediate visual feedback
    try {
      // Find all instances of this email in the current page
      const allEmailElements = document.querySelectorAll(`[data-email-id="${email.id}"]`);
      allEmailElements.forEach(emailElement => {
        const starIcon = emailElement.querySelector('.star-icon');
        if (starIcon) {
          // Update star appearance with direct DOM manipulation
          if (newStarStatus) {
            starIcon.classList.add('text-yellow-500', 'fill-yellow-500');
            starIcon.setAttribute('style', 'color: #f59e0b; filter: drop-shadow(0 0 2px rgba(251,191,36,0.8))');
          } else {
            starIcon.classList.remove('text-yellow-500', 'fill-yellow-500');
            starIcon.removeAttribute('style');
          }
        }
      });

      // Update in-memory storage
      if (typeof window !== 'undefined') {
        // Update the global Map
        if (!(window as any).__emailStarStatus) {
          (window as any).__emailStarStatus = new Map();
        }
        (window as any).__emailStarStatus.set(email.id, newStarStatus);
        
        // Update localStorage
        try {
          const key = `email_star_${email.id}`;
          localStorage.setItem(key, newStarStatus ? 'true' : 'false');
        } catch (err) {
          console.warn("Error storing star status in localStorage:", err);
        }
      }
    } catch (err) {
      console.error("Error with direct DOM update:", err);
    }
    
    // Update local state for immediate UI feedback
    setLocalIsStarred(newStarStatus);
    
    // Call the operations to update server state
    try {
      // Use the current state for the toggle - pass the CURRENT state, not the new state
      operations.toggleStar(email.id, effectiveCurrentStatus);
    } catch (err) {
      console.error("Error toggling star:", err);
      // If there was an error, try a direct API call as fallback
      fetch('/api/gmail/star', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ 
          id: email.id,
          action: effectiveCurrentStatus ? 'unstar' : 'star'
        }),
      }).catch(err => {
        console.error('Fallback star toggle failed:', err);
      });
    }
  }, [email.id, email.section, apiEndpoint, localIsStarred, operations, itemRef, isStarredSection]);

  // Cleanup timer on unmount
  useEffect(() => {
    return () => {
      if (hoverTimerRef.current) {
        clearTimeout(hoverTimerRef.current);
      }
    };
  }, []);

  // Handle checkbox click without propagating to parent
  const handleCheckboxClick = (e: React.MouseEvent) => {
    e.stopPropagation();
    if (onSelect) {
      onSelect(email.id, !isChecked);
    }
  };

  return (
    <div
      key={email.id}
      data-email-id={email.id}
      ref={(node) => {
        // Handle both refs - the item ref and the last email ref
        if (itemRef) {
          (itemRef as React.MutableRefObject<HTMLDivElement | null>).current = node;
        }
        
        if (isOverallLast && lastEmailRef) {
          if (typeof lastEmailRef === 'function') {
            lastEmailRef(node);
          } else if (lastEmailRef.current !== undefined) {
            lastEmailRef.current = node;
          }
        }
      }}
      className={cn(
        "group flex items-center gap-4 cursor-pointer transition-colors duration-100 border-b relative",
        "px-4 py-2.5 h-[64px]", // Slightly more height for breathing room
        isSelected 
          ? `bg-${bgActiveColor} border-${bgActiveColor}` // Selected state
          : `hover:bg-${bgHoverColor} border-${borderColor}`, // Hover state + default border
        // Remove bottom border for last item in a group IF it's not selected
        isLastInGroup && !isSelected ? "border-b-transparent" : "",
        // Add class to identify starred section emails
        isStarredSection ? "starred-section" : ""
      )}
      onClick={handleEmailClick}
      onMouseEnter={handleMouseEnter}
      onMouseLeave={handleMouseLeave}
      onMouseMove={handleMouseMove}
      onMouseDown={handleMouseDown}
      title={localIsStarred ? "Click to unstar this email" : "Click to star this email"}
    >
      {/* Checkbox (shown on hover or in select mode) */}
      <div className={cn(
        "flex-shrink-0",
        (isHovered || isInSelectMode) ? "opacity-100" : "opacity-0"
      )}>
        <Checkbox 
          checked={isChecked}
          onClick={handleCheckboxClick}
          className="h-4 w-4"
        />
      </div>

      {/* Unread Indicator */}
      <div className="flex">
        {localIsUnread && (
          <div className="w-2 h-2 rounded-full bg-blue-500 unread-indicator" />
        )}
      </div>

      {/* Sender - Width matches Notion's layout */} 
      <div className="w-[160px] flex-shrink-0 truncate">
        <span className={cn(
          "text-sm transition-all duration-150",
          localIsUnread 
            ? `text-${textColor} font-medium` 
            : `text-${textMutedColor} text-opacity-75`
        )}>
          {name}
        </span>
        
        {/* Section tag for global search results */}
        {email.section && (
          <span className="ml-1 px-1.5 py-0.5 text-[10px] rounded-sm bg-gray-100 dark:bg-gray-800 text-gray-600 dark:text-gray-400">
            {email.section}
          </span>
        )}
      </div>

      {/* Subject & Snippet */}
      <div className="flex-1 min-w-0 truncate">
        <span className={cn(
          "text-sm email-title transition-all duration-150",
          localIsUnread 
            ? `text-${textColor} font-medium` 
            : `text-${textMutedColor} text-opacity-75`
        )}>
          {email.subject}
        </span>
        {email.snippet && (
          <span className={`ml-2 text-sm text-${textMutedColor} truncate ${localIsUnread ? '' : 'text-opacity-75'}`}>
            - {email.snippet.length > 60 ? email.snippet.substring(0, 60) + '...' : email.snippet}
          </span>
        )}
      </div>
      
      {/* Date - Smaller and more subtle like Notion */}
      <div className={`ml-auto pl-4 text-xs text-${textMutedColor} flex-shrink-0 relative ${localIsUnread ? '' : 'text-opacity-75'}`}>
        {email.date ? formatDate(email.date) : ""} 

        {/* Action buttons that appear on hover */}
        {isHovered && (
          <EmailActionButtons
            id={email.id}
            isStarred={localIsStarred}
            isUnread={localIsUnread}
            onToggleStar={handleToggleStarWithAnimation}
            onDelete={handleDelete}
            onMarkAsRead={handleMarkAsRead}
            onMarkAsUnread={handleMarkAsUnread}
            apiEndpoint={apiEndpoint}
          />
        )}
      </div>

      {/* Email Preview Thumbnail - only render when needed */}
      {showThumbnail && isEmailContentReady && (
        <EmailThumbnailPreview 
          email={{
            id: email.id,
            subject: email.subject || '',
            from: email.from || '',
            body: email.body || ''
          }}
          position={cursorPosition}
        />
      )}
    </div>
  );
} 