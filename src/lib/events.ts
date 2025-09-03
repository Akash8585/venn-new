// Custom event types for email operations
export type EmailOperationType = 
  | 'read' 
  | 'unread' 
  | 'mark_read'
  | 'mark_unread' 
  | 'star' 
  | 'unstar' 
  | 'archive' 
  | 'unarchive' 
  | 'delete' 
  | 'trash' 
  | 'send' 
  | 'draft' 
  | 'move'
  | 'modify';

export interface EmailOperationDetail {
  type: EmailOperationType;
  messageIds: string[]; // The message IDs involved in the operation
  success: boolean; // Whether the operation was successful
  affectedLabels?: string[]; // Labels affected by the operation
  sourceLabel?: string; // Source label/section (inbox, sent, etc.)
  unreadCount?: number; // Number of unread messages affected
}

// Event name constant
export const EMAIL_OPERATION_EVENT = 'emailOperation';

/**
 * Dispatches an email operation event to notify other components
 * @param detail Information about the email operation
 */
export function dispatchEmailOperation(detail: EmailOperationDetail) {
  if (typeof window === 'undefined') {
    return;
  }
  
  // Log for debugging
  console.log(`Dispatching email operation: ${detail.type}`, {
    messageIds: detail.messageIds.length,
    success: detail.success,
    affectedLabels: detail.affectedLabels || []
  });
  
  // Create and dispatch the event
  const event = new CustomEvent(EMAIL_OPERATION_EVENT, { detail });
  window.dispatchEvent(event);
  
  // Also invalidate relevant queries if using React Query
  // This is handled by listeners for the event
}

/**
 * Simplified helper to dispatch a successful email operation
 */
export function emitEmailOperation(
  type: EmailOperationType, 
  messageIds: string | string[],
  affectedLabels: string[] = []
) {
  const ids = Array.isArray(messageIds) ? messageIds : [messageIds];
  
  dispatchEmailOperation({
    type,
    messageIds: ids,
    success: true,
    affectedLabels
  });
} 