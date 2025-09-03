import { gmail_v1 } from 'googleapis';

interface ParsedGmailMessage {
  id: string;
  threadId?: string;
  from: string;
  subject: string;
  date: string;
  snippet: string;
  isUnread?: boolean;
  isStarred?: boolean;
  labels?: string[];
}

export function parseGmailMessage(message: gmail_v1.Schema$Message): ParsedGmailMessage {
  const headers = message.payload?.headers || [];
  const from = headers.find(h => h.name === 'From')?.value || '';
  const subject = headers.find(h => h.name === 'Subject')?.value || '';
  const date = headers.find(h => h.name === 'Date')?.value || '';
  const labelIds = message.labelIds || [];

  return {
    id: message.id || '',
    threadId: message.threadId || undefined,
    from,
    subject,
    date,
    snippet: message.snippet || '',
    isUnread: labelIds.includes('UNREAD'),
    isStarred: labelIds.includes('STARRED'),
    labels: labelIds.filter(label => 
      !['UNREAD', 'STARRED', 'INBOX', 'SENT', 'DRAFT', 'SPAM', 'TRASH'].includes(label)
    ),
  };
} 