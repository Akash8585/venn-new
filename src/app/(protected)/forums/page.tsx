import EmailList from "@/app/components/EmailList";

export const dynamic = 'force-dynamic';

export default function ForumsPage() {
  return (
    <EmailList title="Forums" apiEndpoint="/api/gmail/forums" />
  );
} 