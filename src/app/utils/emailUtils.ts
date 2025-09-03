export interface EmailMeta {
  id: string;
  isUnread?: boolean;
  subject?: string;
  from?: string;
  to?: string;
  date?: string;
  snippet?: string;
  labelIds?: string[];
  body?: string;
}

/**
 * Determines the group a given email belongs to based on its date
 */
export const getEmailGroup = (dateString: string): string => {
  const emailDate = new Date(dateString);
  const today = new Date();
  const yesterday = new Date(today);
  yesterday.setDate(today.getDate() - 1);

  // Clear time portion for accurate date comparison
  emailDate.setHours(0, 0, 0, 0);
  today.setHours(0, 0, 0, 0);
  yesterday.setHours(0, 0, 0, 0);

  if (emailDate.getTime() === today.getTime()) {
    return "Today";
  }
  if (emailDate.getTime() === yesterday.getTime()) {
    return "Yesterday";
  }
  
  // Check for current week
  const startOfWeek = new Date(today);
  startOfWeek.setDate(today.getDate() - today.getDay());
  startOfWeek.setHours(0, 0, 0, 0);
  
  if (emailDate >= startOfWeek) {
    return "This Week";
  }
  
  // Check for last 7 days
  const sevenDaysAgo = new Date(today);
  sevenDaysAgo.setDate(today.getDate() - 7);
  sevenDaysAgo.setHours(0, 0, 0, 0);
  
  if (emailDate >= sevenDaysAgo) {
    return "Last 7 Days";
  }
  
  // Check for this month
  const startOfMonth = new Date(today.getFullYear(), today.getMonth(), 1);
  if (emailDate >= startOfMonth) {
    return "This Month";
  }
  
  // Check for previous months this year
  if (emailDate.getFullYear() === today.getFullYear()) {
    const monthNames = [
      "January", "February", "March", "April", "May", "June",
      "July", "August", "September", "October", "November", "December"
    ];
    return monthNames[emailDate.getMonth()];
  }
  
  // Different year
  return emailDate.getFullYear().toString();
};

/**
 * Groups emails by date categories
 */
export function groupEmailsByDate(emails: EmailMeta[]) {
  // Define category order for sorting
  const categoryOrder = [
    "Today", "Yesterday", "This Week", "Last 7 Days", "This Month",
    "January", "February", "March", "April", "May", "June",
    "July", "August", "September", "October", "November", "December"
  ];
  
  const groups: { [key: string]: EmailMeta[] } = {};
  
  emails.forEach(email => {
    if (!email.date) return;
    
    const category = getEmailGroup(email.date);
    
    if (!groups[category]) {
      groups[category] = [];
    }
    
    groups[category].push(email);
  });
  
  // Convert to array and sort by category order
  return Object.entries(groups)
    .map(([groupTitle, emails]) => ({
      groupTitle,
      emails
    }))
    .sort((a, b) => {
      const indexA = categoryOrder.indexOf(a.groupTitle);
      const indexB = categoryOrder.indexOf(b.groupTitle);
      
      // If both are standard categories, sort by order
      if (indexA >= 0 && indexB >= 0) {
        return indexA - indexB;
      }
      
      // If one is a standard category and the other is a year
      if (indexA >= 0) return -1;
      if (indexB >= 0) return 1;
      
      // If both are years, sort numerically (descending)
      return parseInt(b.groupTitle) - parseInt(a.groupTitle);
    });
} 