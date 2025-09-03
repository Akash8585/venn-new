import { useNotionTheme } from "@/lib/theme-context";
import { RefreshCw, Filter } from "lucide-react";
import { cn } from "@/lib/utils";

interface EmailListHeaderProps {
  title: string;
  onRefresh?: () => void;
  isRefreshing?: boolean;
  showUnreadOnly?: boolean;
  onToggleUnreadFilter?: () => void;
}

export function EmailListHeader({ 
  title, 
  onRefresh, 
  isRefreshing = false,
  showUnreadOnly = false,
  onToggleUnreadFilter
}: EmailListHeaderProps) {
  const { textColor } = useNotionTheme();
  
  return (
    <div className="flex items-center p-3 h-[52px] border-b border-muted">
      <h1 className={`text-base text-${textColor} flex-1 truncate`}>
        {title}
      </h1>
      
      <div className="flex items-center space-x-2">
        {/* Unread filter toggle button */}
        {onToggleUnreadFilter && (
          <button 
            onClick={onToggleUnreadFilter}
            className={cn(
              "p-1.5 rounded-full transition-colors flex items-center gap-1",
              "focus:outline-none focus:ring-2 focus:ring-primary/20",
              showUnreadOnly 
                ? "text-blue-600 dark:text-blue-400 bg-blue-50 dark:bg-blue-950/30" 
                : "text-gray-500 dark:text-gray-400 hover:text-gray-700 dark:hover:text-gray-300"
            )}
            title={showUnreadOnly ? "Show all emails" : "Show unread only"}
            aria-label={showUnreadOnly ? "Show all emails" : "Show unread only"}
          >
            <Filter className="h-4 w-4" />
            <span className="text-xs font-medium sm:inline">
              {showUnreadOnly ? "Unread only" : "All emails"}
            </span>
          </button>
        )}
        
        {/* Refresh button */}
        {onRefresh && (
          <button 
            onClick={onRefresh}
            disabled={isRefreshing}
            className={cn(
              "p-1.5 rounded-full transition-colors",
              "focus:outline-none focus:ring-2 focus:ring-primary/20",
              "text-gray-500 dark:text-gray-400 hover:text-gray-700 dark:hover:text-gray-300",
              isRefreshing && "opacity-50 cursor-not-allowed"
            )}
            title="Refresh emails"
            aria-label="Refresh emails"
          >
            <RefreshCw 
              className={cn(
                "h-4 w-4",
                isRefreshing && "animate-spin"
              )} 
            />
          </button>
        )}
      </div>
    </div>
  );
} 