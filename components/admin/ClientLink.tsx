"use client";

import { useState } from "react";
import { whatsappDigits } from "@/lib/clientLinks.shared";

/** A private link to copy, or to open in the owner's own WhatsApp. Nothing is sent from here. */
export default function ClientLink({ label, url, phone, message }: { label: string; url: string; phone: string | null; message: string }) {
  const [copied, setCopied] = useState(false);
  const digits = whatsappDigits(phone);
  return (
    <p className="flex flex-wrap items-center gap-3">
      <button type="button" className="font-semibold underline" onClick={async () => { await navigator.clipboard.writeText(url); setCopied(true); }}>{copied ? "Copied" : `Copy ${label.toLowerCase()}`}</button>
      {digits && <a className="font-semibold underline" target="_blank" rel="noopener noreferrer" href={`https://wa.me/${digits}?text=${encodeURIComponent(`${message} ${url}`)}`}>WhatsApp it</a>}
    </p>
  );
}
