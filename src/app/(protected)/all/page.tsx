"use client";

import EmailList from "@/app/components/EmailList";

export const dynamic = 'force-dynamic';

export default function AllMailPage() {
  return (
    <EmailList apiEndpoint="/api/gmail/all" title="All Mail" />
  );
} 