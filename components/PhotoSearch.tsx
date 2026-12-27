"use client";

import { useRef, useState } from "react";
import { Camera } from "lucide-react";
import type { Dictionary } from "@/lib/i18n";

export default function PhotoSearch({ t, onFound }: { t: Dictionary["extra"]; onFound: (ids: string[], words: string) => void }) {
  const input = useRef<HTMLInputElement>(null);
  const [message, setMessage] = useState("");
  async function look(file: File | undefined) {
    if (!file) return;
    setMessage(t.photoBusy);
    const body = new FormData();
    body.set("photo", file);
    const data = await fetch("/api/photo-search", { method: "POST", body }).then((r) => r.json()).catch(() => null);
    setMessage(!data?.ids ? t.photoFailed : data.ids.length ? "" : t.photoNone.replace("{words}", data.words || "—"));
    if (data?.ids?.length) onFound(data.ids, data.words);
    if (input.current) input.current.value = "";
  }
  return (
    <div>
      <button type="button" onClick={() => input.current?.click()} className="flex items-center gap-2 rounded-xl border border-border bg-surface px-4 py-2.5 text-sm"><Camera size={15} aria-hidden />{t.photoCta}</button>
      <input ref={input} type="file" accept="image/jpeg,image/png,image/webp" aria-label={t.photoCta} className="hidden" onChange={(e) => look(e.target.files?.[0])} />
      <p role="status" className="mt-1 text-xs text-muted">{message || t.photoNote}</p>
    </div>
  );
}
