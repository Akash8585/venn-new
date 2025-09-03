import EmailList from "@/app/components/EmailList";

export const dynamic = 'force-dynamic';

export default function UpdatesPage() {
  return (
    <EmailList title="Updates" apiEndpoint="/api/gmail/updates" />
  );
} 