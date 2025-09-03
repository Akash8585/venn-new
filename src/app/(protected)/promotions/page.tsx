import EmailList from "@/app/components/EmailList";

export const dynamic = 'force-dynamic';

export default function PromotionsPage() {
  return (
    <EmailList title="Promotions" apiEndpoint="/api/gmail/promotions" />
  );
} 