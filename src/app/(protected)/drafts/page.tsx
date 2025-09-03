import EmailList from "@/app/components/EmailList";

export const dynamic = 'force-dynamic';

export default function DraftsPage() {
  return (
    <EmailList apiEndpoint="/api/gmail/drafts" title="Drafts" />
  );
}
