import { EmailItem } from "./EmailItem";
import { type EmailMeta } from "@/app/utils/emailUtils";
import { useMemo } from "react";

interface EmailGroupProps {
  emails: EmailMeta[];
  allEmails: EmailMeta[];
  selectedEmailId: string | null;
  lastEmailRef: React.RefObject<HTMLDivElement | null>;
  onEmailClick: (id: string) => void;
  onEmailHover?: (id: string) => void;
  isInSelectMode?: boolean;
  selectedEmailIds?: string[];
  onSelectEmail?: (id: string, selected: boolean) => void;
  apiEndpoint?: string;
  groupTitle?: string | null;
}

export function EmailGroup({
  emails,
  allEmails,
  selectedEmailId,
  lastEmailRef,
  onEmailClick,
  onEmailHover,
  isInSelectMode = false,
  selectedEmailIds = [],
  onSelectEmail,
  apiEndpoint = "/api/gmail/inbox",
  groupTitle
}: EmailGroupProps) {
  // Filter out any emails that might be marked for deletion in-memory
  // This prevents the "NotFoundError: Failed to execute 'removeChild'" errors
  const safeEmails = useMemo(() => {
    return emails.filter(email => {
      // Skip rendering emails that were deleted
      const emailElement = document.querySelector(`[data-email-id="${email.id}"][data-email-deleted="true"]`);
      return !emailElement;
    });
  }, [emails]);
  
  // If all emails in this group have been deleted, don't render the group at all
  if (safeEmails.length === 0) {
    return null;
  }
  
  return (
    <div className="group">
      {/* Date Header */}
      {groupTitle && (
        <div className="sticky top-0 z-10 px-4 py-2 border-b border-gray-200 dark:border-gray-700 backdrop-blur-sm">
          <h3 className="text-sm font-medium text-gray-500 dark:text-gray-400">
            {groupTitle}
          </h3>
        </div>
      )}
      
      {/* Email Items */}
      <div>
        {safeEmails.map((email, idx) => {
          const isLastInGroup = idx === safeEmails.length - 1;
          // Determine if this email is the last one overall for infinite scroll observer
          const isOverallLast = email.id === allEmails[allEmails.length - 1]?.id;
          
          return (
            <EmailItem
              key={email.id}
              email={email}
              isSelected={selectedEmailId === email.id}
              isLastInGroup={isLastInGroup}
              isOverallLast={isOverallLast}
              lastEmailRef={lastEmailRef}
              onEmailClick={() => onEmailClick(email.id)}
              onEmailHover={onEmailHover ? () => onEmailHover(email.id) : undefined}
              isInSelectMode={isInSelectMode}
              isChecked={selectedEmailIds.includes(email.id)}
              onSelect={onSelectEmail}
              apiEndpoint={apiEndpoint}
            />
          );
        })}
      </div>
    </div>
  );
} 