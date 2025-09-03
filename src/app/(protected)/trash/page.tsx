import EmailList from "@/app/components/EmailList";

export const dynamic = 'force-dynamic';

export default function BinPage() {
  return (
    <EmailList apiEndpoint="/api/gmail/bin" title="Bin (Trash)" />
  );
}
