"use client";

import { Suspense, useEffect, useState } from "react";
import { useSearchParams } from "next/navigation";
import { ComposeDialog } from "@/components/compose-dialog";

function ComposeContent() {
  const searchParams = useSearchParams();
  const [draftData, setDraftData] = useState({
    to: "",
    cc: "",
    bcc: "",
    subject: "",
    body: ""
  });

  useEffect(() => {
    setDraftData({
      to: searchParams.get("to") || "",
      cc: searchParams.get("cc") || "",
      bcc: searchParams.get("bcc") || "",
      subject: searchParams.get("subject") || "",
      body: searchParams.get("body") || ""
    });
  }, [searchParams]);

  return (
    <div className="fixed inset-0 bg-background">
      <ComposeDialog
        open={true}
        onOpenChange={() => {}}
        draftData={draftData}
      />
    </div>
  );
}

export default function ComposePage() {
  return (
    <Suspense>
      <ComposeContent />
    </Suspense>
  );
} 