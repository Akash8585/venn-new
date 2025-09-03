import EmailList from "@/app/components/EmailList";

export const dynamic = 'force-dynamic';

export default function SocialPage() {
  return (
    <EmailList title="Social" apiEndpoint="/api/gmail/social" />
  );
} 