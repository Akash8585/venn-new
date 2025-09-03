import { useNotionTheme } from "@/lib/theme-context";
import { useState } from "react";
import { MailCheck } from "lucide-react";

interface BulkActionBarProps {
  selectedCount: number;
  onDelete: () => void;
  onCancel: () => void;
  onSelectAll: () => void;
  onMarkAsRead: () => void;
  totalEmails: number;
}

export function BulkActionBar({ 
  selectedCount, 
  onDelete, 
  onCancel,
  onSelectAll,
  onMarkAsRead,
  totalEmails
}: BulkActionBarProps) {
  const { notionTheme } = useNotionTheme();
  const [hoverButton, setHoverButton] = useState<string | null>(null);
  const [isActionInProgress, setIsActionInProgress] = useState<string | null>(null);
  
  const getButtonStyle = (name: string) => ({
    color: notionTheme.text,
    backgroundColor: hoverButton === name ? notionTheme.bgHover : notionTheme.bg,
    borderRadius: '4px',
    padding: '6px 12px',
    transition: 'all 0.2s ease',
    outline: 'none',
    border: 'none',
    opacity: isActionInProgress && isActionInProgress !== name ? 0.5 : 1,
    cursor: isActionInProgress && isActionInProgress !== name ? 'not-allowed' : 'pointer'
  });
  
  // Wrapper handlers to provide immediate visual feedback
  const handleDelete = () => {
    if (isActionInProgress) return;
    
    setIsActionInProgress('delete');
    
    // Show feedback immediately
    const bar = document.querySelector('.bulk-action-bar');
    if (bar) {
      bar.classList.add('opacity-50');
    }
    
    // Call the actual handler
    onDelete();
    
    // Reset after a short delay (UI will be updated via event handler)
    setTimeout(() => {
      setIsActionInProgress(null);
    }, 300);
  };
  
  const handleMarkAsRead = () => {
    if (isActionInProgress) return;
    
    setIsActionInProgress('markAsRead');
    
    // Show feedback immediately
    const bar = document.querySelector('.bulk-action-bar');
    if (bar) {
      bar.classList.add('opacity-50');
    }
    
    // Call the actual handler
    onMarkAsRead();
    
    // Reset after a short delay
    setTimeout(() => {
      setIsActionInProgress(null);
    }, 300);
  };
  
  const handleSelectAll = () => {
    if (isActionInProgress) return;
    onSelectAll();
  };
  
  const handleCancel = () => {
    if (isActionInProgress) return;
    onCancel();
  };
  
  return (
    <div 
      className="bulk-action-bar fixed bottom-4 left-1/2 transform -translate-x-1/2 rounded-lg shadow-lg p-2 flex items-center space-x-3 z-20 transition-opacity duration-300"
      style={{ 
        backgroundColor: notionTheme.bg,
        color: notionTheme.text,
        borderColor: notionTheme.border,
        borderWidth: '1px',
        borderStyle: 'solid'
      }}
    >
      <span className="ml-2 text-sm" style={{ color: notionTheme.text }}>
        {selectedCount} selected
      </span>
      
      <button 
        onClick={handleSelectAll}
        onMouseEnter={() => setHoverButton('selectAll')}
        onMouseLeave={() => setHoverButton(null)}
        style={getButtonStyle('selectAll')}
        className="text-sm font-medium"
        disabled={isActionInProgress !== null}
      >
        Select All ({totalEmails})
      </button>

      <button 
        onClick={handleMarkAsRead}
        onMouseEnter={() => setHoverButton('markAsRead')}
        onMouseLeave={() => setHoverButton(null)}
        style={getButtonStyle('markAsRead')}
        className="text-sm font-medium flex items-center gap-2"
        disabled={isActionInProgress !== null}
      >
        <MailCheck className={`h-4 w-4 ${isActionInProgress === 'markAsRead' ? 'animate-pulse' : ''}`} />
        {isActionInProgress === 'markAsRead' ? 'Marking...' : 'Mark as read'}
      </button>
      
      <button 
        onClick={handleDelete}
        onMouseEnter={() => setHoverButton('delete')}
        onMouseLeave={() => setHoverButton(null)}
        style={getButtonStyle('delete')}
        className="text-sm font-medium"
        disabled={isActionInProgress !== null}
      >
        {isActionInProgress === 'delete' ? 'Deleting...' : 'Delete'}
      </button>
      
      <button 
        onClick={handleCancel}
        onMouseEnter={() => setHoverButton('cancel')}
        onMouseLeave={() => setHoverButton(null)}
        style={getButtonStyle('cancel')}
        className="text-sm font-medium"
        disabled={isActionInProgress !== null}
      >
        Cancel
      </button>
    </div>
  );
} 