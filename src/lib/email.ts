import { gmail_v1 } from "googleapis";

type MessageHeader = gmail_v1.Schema$MessagePartHeader;

export function getHeaderValue(headers: MessageHeader[], name: string): string {
  const header = headers.find(h => h.name?.toLowerCase() === name.toLowerCase());
  return header?.value || '';
}

export function parseEmailAddress(address: string): { name: string; email: string } {
  if (!address) return { name: 'Unknown', email: '' };

  // Handle multiple email addresses - take the first one
  const firstAddress = address.split(',')[0].trim();
  
  // Try to match "Name <email@domain.com>" format
  const match = firstAddress.match(/^(.*?)\s*<(.+?)>$/);
  if (match) {
    const [, name, email] = match;
    return {
      name: name.trim() || email.split('@')[0],
      email: email.trim()
    };
  }

  // Handle email-only format
  if (firstAddress.includes('@')) {
    return {
      name: firstAddress.split('@')[0],
      email: firstAddress
    };
  }

  return { name: firstAddress || 'Unknown', email: '' };
}

export function formatEmailAddresses(addresses: string): string[] {
  if (!addresses) return [];
  
  return addresses
    .split(',')
    .map(addr => addr.trim())
    .filter(Boolean);
}

export function sanitizeEmailBody(html: string): string {
  // Basic XSS prevention
  return html
    .replace(/<script\b[^<]*(?:(?!<\/script>)<[^<]*)*<\/script>/gi, '')
    .replace(/on\w+="[^"]*"/g, '')
    .replace(/on\w+='[^']*'/g, '');
}

export function formatEmailAddress(email: string) {
  if (!email) return { name: 'Unknown', email: '' };
  
  const match = email.match(/^(?:"?([^"]*)"?\s*)?<?([^\s>]+@[^\s>]+)>?$/);
  if (match) {
    const [, name, address] = match;
    return {
      name: name || address.split('@')[0],
      email: address
    };
  }
  
  return {
    name: email.split('@')[0],
    email: email
  };
}

export function formatDate(dateString: string) {
  const date = new Date(dateString);
  const now = new Date();
  const diff = now.getTime() - date.getTime();
  const oneDay = 24 * 60 * 60 * 1000;
  
  if (diff < oneDay) {
    return date.toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' });
  } else if (diff < 7 * oneDay) {
    return date.toLocaleDateString([], { weekday: 'short' });
  } else {
    return date.toLocaleDateString([], { month: 'short', day: 'numeric' });
  }
} 