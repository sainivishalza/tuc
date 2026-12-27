"use client";

import { useEffect, useRef, useState } from "react";
import { MessageCircle, Send, X } from "lucide-react";

type Turn = { role: "user" | "assistant"; body: string };

/** Shows only when the chat is switched on in Admin. Sits bottom left; WhatsApp has the right. */
export default function ChatBox() {
  const [enabled, setEnabled] = useState(false);
  const [open, setOpen] = useState(false);
  const [turns, setTurns] = useState<Turn[]>([]);
  const [text, setText] = useState("");
  const [busy, setBusy] = useState(false);
  const session = useRef("");
  const end = useRef<HTMLDivElement>(null);

  useEffect(() => {
    fetch("/api/chat").then((r) => r.json()).then((d) => setEnabled(d.enabled === true)).catch(() => {});
  }, []);
  // Braces on purpose: newer browsers return a promise here, and React would call it on the next change and crash.
  useEffect(() => {
    end.current?.scrollIntoView({ block: "end" });
  }, [turns, busy, open]);

  async function send(event: React.FormEvent) {
    event.preventDefault();
    if (!text.trim() || busy) return;
    session.current ||= crypto.randomUUID();
    const next: Turn[] = [...turns, { role: "user", body: text.trim() }];
    setTurns(next);
    setText("");
    setBusy(true);
    let reply = "Something went wrong. Please try again.";
    try {
      const data = await (await fetch("/api/chat", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ session: session.current, turns: next }) })).json();
      reply = data.reply ?? data.error ?? reply;
    } catch {}
    setTurns([...next, { role: "assistant", body: reply }]);
    setBusy(false);
  }

  if (!enabled) return null;
  if (!open) {
    return (
      <button type="button" onClick={() => setOpen(true)} aria-label="Ask us a question" className="fixed bottom-5 left-5 z-50 flex h-14 w-14 items-center justify-center rounded-full bg-brand-navy text-white shadow-lg shadow-black/20">
        <MessageCircle size={24} />
      </button>
    );
  }
  return (
    <div role="dialog" aria-label="Chat" onKeyDown={(e) => e.key === "Escape" && setOpen(false)} className="fixed bottom-4 left-4 right-4 z-[60] flex h-[28rem] max-h-[80vh] flex-col overflow-hidden rounded-2xl border border-gray-200 bg-white shadow-2xl sm:right-auto sm:w-96">
      <div className="flex items-center justify-between bg-brand-navy px-4 py-3 text-white">
        <p className="text-sm font-semibold">Ask The Unique Choice</p>
        <button type="button" onClick={() => setOpen(false)} aria-label="Close chat" className="p-1"><X size={18} /></button>
      </div>
      <div className="flex-1 space-y-3 overflow-y-auto p-4" aria-live="polite">
        <p className="text-xs text-gray-500">Answers are written by AI and may be wrong. Chats are saved. For a price, use the quote form.</p>
        {turns.map((turn, i) => (
          <p key={i} dir="auto" className={`max-w-[85%] whitespace-pre-wrap rounded-2xl px-3 py-2 text-sm ${turn.role === "user" ? "ml-auto bg-accent text-brand-navy" : "bg-gray-100 text-gray-800"}`}>{turn.body}</p>
        ))}
        {busy && <p className="text-xs text-gray-500">Writing…</p>}
        <div ref={end} />
      </div>
      <form onSubmit={send} className="flex gap-2 border-t border-gray-100 p-3">
        <input autoFocus value={text} onChange={(e) => setText(e.target.value)} maxLength={500} aria-label="Your question" placeholder="Your question" className="min-w-0 flex-1 rounded-xl border border-gray-200 px-3 py-2 text-base text-gray-900" />
        <button type="submit" disabled={busy} aria-label="Send" className="rounded-xl bg-accent px-3 text-brand-navy disabled:opacity-50"><Send size={18} /></button>
      </form>
    </div>
  );
}
