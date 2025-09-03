import EmailList from "@/app/components/EmailList";

export const dynamic = 'force-dynamic';

export default function JunkPage() {
  return (
    <EmailList apiEndpoint="/api/gmail/junk" title="Junk" />
  );
} 