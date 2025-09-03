import EmailList from "@/app/components/EmailList";

export const dynamic = 'force-dynamic';

export default function SentPage() {
  return (
    <EmailList apiEndpoint="/api/gmail/sent" title="Sent Mail" />
  );
}
