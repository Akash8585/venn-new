import { gmail_v1 } from 'googleapis';

// Gmail system labels
export const GMAIL_LABELS = {
  INBOX: 'INBOX',
  STARRED: 'STARRED',
  SENT: 'SENT',
  DRAFT: 'DRAFT',
  SPAM: 'SPAM',
  TRASH: 'TRASH',
  UNREAD: 'UNREAD',
  IMPORTANT: 'IMPORTANT',
} as const;

// Gmail category labels
export const GMAIL_CATEGORIES = {
  SOCIAL: 'CATEGORY_SOCIAL',
  PROMOTIONS: 'CATEGORY_PROMOTIONS',
  UPDATES: 'CATEGORY_UPDATES',
  FORUMS: 'CATEGORY_FORUMS',
  PERSONAL: 'CATEGORY_PERSONAL',
} as const;

// Helper function to get unread count for a label
export async function getLabelCount(gmail: gmail_v1.Gmail, labelId: string) {
  try {
    const response = await gmail.users.labels.get({
      userId: 'me',
      id: labelId,
    });
    
    return {
      total: response.data.messagesTotal || 0,
      unread: response.data.messagesUnread || 0,
    };
  } catch (error) {
    console.error(`Error getting count for label ${labelId}:`, error);
    return { total: 0, unread: 0 };
  }
} 