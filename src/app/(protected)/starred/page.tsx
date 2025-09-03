import EmailList from "@/app/components/EmailList";

export const dynamic = 'force-dynamic';

export default function StarredPage() {
  return (
    <EmailList apiEndpoint="/api/gmail/starred" title="Starred" />
  );
} 