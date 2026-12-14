"use client";

import { Check, Copy } from "lucide-react";
import { useState } from "react";
import { copyTextToClipboard } from "@/lib/clipboard";
import { Button } from "./button";

export function CopyButton({ value, label }: { value?: string | null; label: string }) {
  const [copied, setCopied] = useState(false);
  const [failed, setFailed] = useState(false);

  if (!value) return null;

  const title = failed ? "Kopyalama desteklenmiyor" : copied ? "Kopyalandı" : `${label} kopyala`;

  return (
    <Button
      type="button"
      variant="ghost"
      className="h-7 w-7 px-0 print:hidden"
      title={title}
      aria-label={title}
      onClick={async () => {
        try {
          await copyTextToClipboard(value);
          setFailed(false);
          setCopied(true);
          window.setTimeout(() => setCopied(false), 1200);
        } catch {
          setCopied(false);
          setFailed(true);
          window.setTimeout(() => setFailed(false), 1800);
        }
      }}
    >
      {copied ? <Check size={14} /> : <Copy size={14} />}
    </Button>
  );
}
