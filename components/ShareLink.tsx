"use client";

import { useState } from "react";
import { Share2 } from "lucide-react";

/** Opens the phone's share menu, or copies the address where there is none. */
export default function ShareLink({ query, label, copied }: { query: string; label: string; copied: string }) {
  const [message, setMessage] = useState("");
  async function share() {
    const url = `${window.location.origin}${window.location.pathname}?${query}`;
    try {
      if (navigator.share && matchMedia("(pointer: coarse)").matches) return await navigator.share({ url });
      await navigator.clipboard.writeText(url);
      setMessage(copied);
    } catch (err) {
      if (!(err instanceof DOMException && err.name === "AbortError")) setMessage(url);
    }
  }
  return <span className="inline-flex flex-wrap items-center gap-2 text-xs"><button type="button" onClick={share} className="flex items-center gap-1.5 font-semibold underline"><Share2 size={13} aria-hidden />{label}</button><span role="status" className="break-all text-muted">{message}</span></span>;
}
