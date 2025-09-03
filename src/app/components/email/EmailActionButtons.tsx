"use client";

import { useState, useEffect } from "react";
import { Star, Trash, MailCheck, Mail } from "lucide-react";
import { cn } from "@/lib/utils";
import { useNotionTheme } from "@/lib/theme-context";
import { useTheme } from "next-themes";
import { motion, AnimatePresence } from "framer-motion";

interface EmailActionButtonsProps {
  isStarred: boolean;
  isUnread: boolean;
  onToggleStar: (e: React.MouseEvent) => void;
  onDelete: (e: React.MouseEvent) => void;
  onMarkAsRead: (e: React.MouseEvent) => void;
  onMarkAsUnread?: (e: React.MouseEvent) => void;
  apiEndpoint?: string;
  id: string;
}

export function EmailActionButtons({
  isStarred,
  isUnread,
  onToggleStar,
  onDelete,
  onMarkAsRead,
  onMarkAsUnread,
  id,
  apiEndpoint
}: EmailActionButtonsProps) {
  const [isStarAnimating, setIsStarAnimating] = useState(false);
  const [localIsUnread, setLocalIsUnread] = useState(isUnread);
  const { notionTheme, bgColor, bgHoverColor, borderColor, textMutedColor } = useNotionTheme();
  const { theme } = useTheme();
  
  // Update local unread state when prop changes
  useEffect(() => {
    setLocalIsUnread(isUnread);
  }, [isUnread]);
  
  // Force star to be true if we're in the starred section
  const isInStarredSection = apiEndpoint === '/api/gmail/starred';
  
  // Get actual isStarred value, ensuring it's a boolean
  const starredStatus = isInStarredSection || isStarred === true;
  
  // Handle star click with animation - more direct approach
  const handleStarClick = (e: React.MouseEvent) => {
    e.stopPropagation();
    e.preventDefault();
    
    // Log the click for debugging
    console.log(`Star clicked for email ${id}, current status: ${starredStatus}, in starred section: ${isInStarredSection}`);
    
    // Start animation
    setIsStarAnimating(true);
    
    // Get the new star status (opposite of current)
    const newStarredStatus = !starredStatus;
    
    // In the starred section, we're always unstarring
    const effectiveAction = isInStarredSection ? 'unstar' : (starredStatus ? 'unstar' : 'star');
    
    // Create direct API call for reliability
    const directApiCall = () => {
      fetch('/api/gmail/star', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ 
          id: id,
          action: effectiveAction
        }),
      }).catch(err => {
        console.error('Direct star API call failed:', err);
      });
    };
    
    // Do direct DOM updates for immediate feedback
    const updateDOM = (newStarredStatus: boolean) => {
      // 1. Update this specific button's star icon
      const starIcon = e.currentTarget.querySelector('svg');
      if (starIcon) {
        if (newStarredStatus) {
          // Starring - add yellow color and glow
          starIcon.classList.add('text-yellow-500', 'fill-yellow-500');
          starIcon.style.color = '#f59e0b';
          starIcon.style.filter = 'drop-shadow(0 0 2px rgba(251,191,36,0.8))';
        } else {
          // Unstarring - remove yellow color and glow
          starIcon.classList.remove('text-yellow-500', 'fill-yellow-500');
          starIcon.style.color = textMutedColor as string;
          starIcon.style.filter = 'none';
        }
      }
      
      // 2. Find all other instances of this email in the DOM
      document.querySelectorAll(`[data-email-id="${id}"]`).forEach(emailElement => {
        // Special handling for starred section - remove item immediately
        if (!newStarredStatus && isInStarredSection) {
          // When unstarring in the starred section, hide the element
          if (emailElement.closest('.starred-section')) {
            emailElement.style.opacity = '0';
            emailElement.style.height = '0';
            emailElement.style.overflow = 'hidden';
            emailElement.style.transition = 'all 150ms ease-out';
            
            // Set a timeout to fully remove the element from view
            setTimeout(() => {
              emailElement.style.display = 'none';
            }, 150);
          }
        }
        
        const otherStarIcon = emailElement.querySelector('.star-icon');
        if (otherStarIcon && otherStarIcon !== starIcon) {
          if (newStarredStatus) {
            otherStarIcon.classList.add('text-yellow-500', 'fill-yellow-500');
            otherStarIcon.setAttribute('style', 'color: #f59e0b; filter: drop-shadow(0 0 2px rgba(251,191,36,0.8))');
          } else {
            otherStarIcon.classList.remove('text-yellow-500', 'fill-yellow-500');
            otherStarIcon.removeAttribute('style');
          }
        }
      });
    };
    
    // Update local state immediately
    setLocalIsUnread(isUnread); // Keep unread state the same
    
    // Update DOM first for fast visual feedback
    updateDOM(newStarredStatus);
    
    try {
      // Try official handler first
      onToggleStar(e);
    } catch (err) {
      console.error("Error in star toggle handler:", err);
      
      // Fall back to direct API call if handler fails
      directApiCall();
      
      // And dispatch event for other components
      try {
        document.dispatchEvent(new CustomEvent('email-star-now', { 
          detail: { id, isStarred: newStarredStatus }
        }));
      } catch (innerErr) {
        console.error("Error dispatching star event:", innerErr);
      }
    }
    
    // Reset animation state after animation completes
    setTimeout(() => {
      setIsStarAnimating(false);
    }, 300);
  };
  
  // Check if the current theme is a light theme
  const isLightTheme = theme === 'light' || theme === 'notion-light' || theme === 'autumn';
  
  // Calculate the proper background color based on theme type
  const adjustedBgColor = bgColor ? bgColor : notionTheme.bg;
  
  // Convert colors to RGBA with solid opacity (no transparency)
  const getRGBAColor = (hexColor: string, alpha: number = 1.0) => {
    // Default fallbacks based on theme type
    if (!hexColor || hexColor.indexOf('#') !== 0) {
      return isLightTheme 
        ? `rgba(247, 247, 245, ${alpha})` // Light fallback
        : `rgba(32, 32, 32, ${alpha})`; // Dark fallback
    }
    
    // Convert hex to rgba
    const r = parseInt(hexColor.slice(1, 3), 16);
    const g = parseInt(hexColor.slice(3, 5), 16);
    const b = parseInt(hexColor.slice(5, 7), 16);
    
    return `rgba(${r}, ${g}, ${b}, ${alpha})`;
  };

  // Get solid version of bg color for the container
  const containerBgColor = getRGBAColor(adjustedBgColor, 1.0);
  
  // Calculate border color based on theme type
  const buttonHoverBgColor = getRGBAColor(bgHoverColor || notionTheme.bgHover, 1.0);
  
  // For autumn theme, use a specific color for better contrast
  const actionBarBgColor = theme === 'autumn'
    ? 'rgb(248, 237, 235)' // Match autumn background (solid)
    : containerBgColor;
    
  const actionBarBorderColor = theme === 'autumn'
    ? 'rgb(242, 208, 164)' // Match autumn border (solid)
    : getRGBAColor(borderColor || notionTheme.border, 1.0);
  
  // Star animation variants
  const starVariants = {
    unstarred: { 
      scale: 1,
      opacity: 1
    },
    starred: { 
      scale: 1,
      opacity: 1
    },
    tap: { 
      scale: 0.9
    }
  };
  
  return (
    <div 
      className="absolute right-0 top-1/2 transform -translate-y-1/2 flex items-center space-x-1 rounded-md px-1.5 py-0.5 z-10 opacity-0 group-hover:opacity-100 shadow-sm transition-all min-w-[80px] justify-end"
      style={{ 
        backgroundColor: actionBarBgColor,
        border: `1px solid ${actionBarBorderColor}`
      }}
      onClick={(e) => e.stopPropagation()} // Prevent triggering email selection
    >
      {/* Star Button */}
      <motion.button
        onClick={handleStarClick}
        className="p-1.5 rounded-full transition-colors duration-150 hover:bg-gray-100 dark:hover:bg-gray-800"
        style={{ 
          backgroundColor: 'transparent',
          cursor: 'pointer'
        }}
        onMouseOver={(e) => (e.currentTarget.style.backgroundColor = buttonHoverBgColor)}
        onMouseOut={(e) => (e.currentTarget.style.backgroundColor = 'transparent')}
        title={starredStatus ? "Unstar" : "Star"}
        aria-label={starredStatus ? "Unstar" : "Star"}
        whileTap="tap"
      >
        <motion.div
          initial={starredStatus ? "starred" : "unstarred"}
          animate={starredStatus ? "starred" : "unstarred"}
          variants={starVariants}
          transition={{ type: "spring", stiffness: 300, damping: 15 }}
        >
          <Star 
            className={cn(
              "h-3.5 w-3.5 transition-all duration-150 star-icon",
              isStarAnimating && "animate-pulse",
              starredStatus && "text-yellow-500 fill-yellow-500"
            )} 
            strokeWidth={starredStatus ? 2 : 1.5}
            fill={starredStatus ? '#f59e0b' : 'none'} 
            style={{
              color: starredStatus ? '#f59e0b' : textMutedColor,
              filter: starredStatus ? 'drop-shadow(0 0 2px rgba(251,191,36,0.8))' : 'none'
            }}
          />
        </motion.div>
      </motion.button>
      
      {/* Read/Unread Button */}
      {localIsUnread ? (
        <button
          onClick={(e) => {
            // Hide unread indicator immediately for instant visual feedback
            const emailItem = document.querySelector(`[data-email-id="${id}"]`);
            if (emailItem) {
              const indicator = emailItem.querySelector('.unread-indicator');
              if (indicator) indicator.classList.add('hidden');
              
              // Also update the font weight for the email title
              const titleElements = emailItem.querySelectorAll('.email-title, [class*="text-"]');
              titleElements.forEach(element => {
                element.classList.remove('font-medium');
                element.classList.add('text-opacity-75');
              });
            }
            
            // Update local state immediately
            setLocalIsUnread(false);
            
            // Dispatch immediate UI update event
            document.dispatchEvent(new CustomEvent('email-read-now', { 
              detail: { id, isUnread: false, updateCount: true }
            }));
            
            // Then call the original handler
            setTimeout(() => {
              onMarkAsRead(e);
            }, 1000); // Delay the API call by 1 second to match the UI update timing
          }}
          className="p-1 rounded-full transition-colors duration-150"
          style={{ backgroundColor: 'transparent' }}
          onMouseOver={(e) => (e.currentTarget.style.backgroundColor = buttonHoverBgColor)}
          onMouseOut={(e) => (e.currentTarget.style.backgroundColor = 'transparent')}
          title="Mark as read"
          aria-label="Mark as read"
          data-id={id}
        >
          <MailCheck className="h-3.5 w-3.5" style={{ color: textMutedColor }} />
        </button>
      ) : (
        <button
          onClick={(e) => {
            // Immediately update button and text styling
            const emailItem = document.querySelector(`[data-email-id="${id}"]`);
            if (emailItem) {
              // Show unread indicator
              const indicator = emailItem.querySelector('.unread-indicator');
              if (indicator) indicator.classList.remove('hidden');
              
              // Update text styles
              const titleElements = emailItem.querySelectorAll('.email-title, [class*="text-"]');
              titleElements.forEach(element => {
                element.classList.add('font-medium');
                element.classList.remove('text-opacity-75');
              });
            }
            
            // Update local state immediately
            setLocalIsUnread(true);
            
            // Dispatch immediate UI update event to update other components
            document.dispatchEvent(new CustomEvent('email-read-now', { 
              detail: { id, isUnread: true, updateCount: true }
            }));
            
            // Then call the original handler
            setTimeout(() => {
              onMarkAsUnread(e);
            }, 1000); // Delay the API call by 1 second to match the UI update timing
          }}
          className="p-1 rounded-full transition-colors duration-150"
          style={{ backgroundColor: 'transparent' }}
          onMouseOver={(e) => (e.currentTarget.style.backgroundColor = buttonHoverBgColor)}
          onMouseOut={(e) => (e.currentTarget.style.backgroundColor = 'transparent')}
          title="Mark as unread"
          aria-label="Mark as unread"
          data-id={id}
        >
          <Mail className="h-3.5 w-3.5" style={{ color: textMutedColor }} />
        </button>
      )}
      
      {/* Delete Button */}
      <button
        onClick={onDelete}
        className="p-1 rounded-full transition-colors duration-150"
        style={{ backgroundColor: 'transparent' }}
        onMouseOver={(e) => (e.currentTarget.style.backgroundColor = buttonHoverBgColor)}
        onMouseOut={(e) => (e.currentTarget.style.backgroundColor = 'transparent')}
        title="Delete"
        aria-label="Delete"
      >
        <Trash className="h-3.5 w-3.5" style={{ color: textMutedColor }} />
      </button>
    </div>
  );
} 