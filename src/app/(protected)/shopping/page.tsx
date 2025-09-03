import EmailList from "@/app/components/EmailList";

export default function ShoppingPage() {
  return (
    <EmailList title="Shopping" apiEndpoint="/api/gmail/shopping" />
  );
} 