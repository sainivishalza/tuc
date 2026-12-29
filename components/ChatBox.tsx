"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import TurnstileWidget from "@/components/TurnstileWidget";
import { chatText } from "@/lib/chatText";
import { usePathname } from "next/navigation";
import { MessageCircle, Send, X, MessagesSquare } from "lucide-react";

type Turn = { role: "user" | "assistant"; body: string; products?: { id: string; title: string }[] };

/** Shows only when the chat is switched on in Admin. Sits bottom left; WhatsApp has the right. */
export default function ChatBox() {
  const [enabled, setEnabled] = useState(false);
  const [open, setOpen] = useState(false);
  const [turns, setTurns] = useState<Turn[]>([]);
  const [text, setText] = useState("");
  const [busy, setBusy] = useState(false);
  const [person, setPerson] = useState<"ask" | "form" | "sent">("ask");
  const [lead, setLead] = useState({ name: "", email: "", whatsapp: "" });
  const [leadError, setLeadError] = useState("");
  const [turnstileToken, setTurnstileToken] = useState("");
  const session = useRef("");
  const locale = usePathname().split("/")[1] || "en";
  const t = chatText(locale);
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
    let products: Turn["products"];
    let reply = t("Something went wrong. Please try again.");
    try {
      const data = await (await fetch("/api/chat", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ session: session.current, turns: next.map(({ role, body }) => ({ role, body })) }) })).json();
      reply = data.reply ?? data.error ?? reply;
      products = data.products;
    } catch {}
    setTurns([...next, { role: "assistant", body: reply, products }]);
    setBusy(false);
  }

  async function askPerson(event: React.FormEvent) {
    event.preventDefault();
    if (busy) return;
    session.current ||= crypto.randomUUID();
    setBusy(true);
    const data = await fetch("/api/chat/lead", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ session: session.current, ...lead, turnstileToken }) }).then((r) => r.json()).catch(() => ({}));
    setLeadError(data.ok ? "" : (data.error ? t(data.error) : t("Something went wrong. Please try again.")));
    if (data.ok) setPerson("sent");
    setBusy(false);
  }

  if (!enabled) return null;
  if (!open) {
    return (
      <button type="button" onClick={() => setOpen(true)} aria-label={t("Ask us a question")} className="float-btn group fixed bottom-5 end-[4.75rem] z-50 flex h-12 min-w-12 items-center justify-center rounded-full bg-brand-navy text-white shadow-lg shadow-black/20 ring-1 ring-white/30 sm:bottom-7 sm:end-[5.75rem] 2xl:end-[10.5rem]">
        <MessagesSquare size={22} strokeWidth={1.8} className="sm:group-hover:mx-3 sm:group-focus-visible:mx-3" />
        <span className="hidden pe-4 text-sm font-semibold sm:group-hover:inline sm:group-focus-visible:inline">{t("Ask us a question")}</span>
      </button>
    );
  }
  return (
    <div role="dialog" aria-label={t("Chat")} onKeyDown={(e) => e.key === "Escape" && setOpen(false)} className="fixed bottom-4 start-4 end-4 z-[60] sm:start-auto flex h-[28rem] max-h-[80vh] flex-col overflow-hidden rounded-2xl border border-gray-200 bg-white shadow-2xl sm:w-96">
      <div className="flex items-center justify-between bg-brand-navy px-4 py-3 text-white">
        <p className="text-sm font-semibold">{t("Ask The Unique Choice")}</p>
        <button type="button" onClick={() => setOpen(false)} aria-label={t("Close chat")} className="p-1"><X size={18} /></button>
      </div>
      <div className="flex-1 space-y-3 overflow-y-auto p-4" aria-live="polite">
        <p className="text-xs text-gray-500">{t("Answers are written by AI and may be wrong. Chats are saved. For a price, use the quote form.")}</p>
        {turns.map((turn, i) => (
          <div key={i}>
            <p dir="auto" className={`max-w-[85%] whitespace-pre-wrap rounded-2xl px-3 py-2 text-sm ${turn.role === "user" ? "ms-auto bg-accent text-brand-navy" : "bg-gray-100 text-gray-800"}`}>{turn.body}</p>
            {turn.products && turn.products.length > 0 && (
              <ul className="mt-2 space-y-1">
                {turn.products.map((p) => <li key={p.id}><Link href={`/${locale}/products/${p.id}`} className="text-sm font-semibold text-brand-navy underline">{p.title}</Link></li>)}
              </ul>
            )}
          </div>
        ))}
        {busy && <p className="text-xs text-gray-500">{t("Writing…")}</p>}
        <div ref={end} />
      </div>
      {person === "sent" && <p role="status" className="border-t border-gray-100 px-4 py-3 text-sm text-emerald-700">{t("Thank you. Our team will write to you.")}</p>}
      {person === "ask" && <button type="button" onClick={() => setPerson("form")} className="border-t border-gray-100 px-4 py-2 text-start text-sm font-semibold text-brand-navy underline">{t("Ask a person to contact me")}</button>}
      {person === "form" && (
        <form method="post" onSubmit={askPerson} className="flex flex-col gap-2 border-t border-gray-100 p-3">
          {(["name", "email", "whatsapp"] as const).map((key) => (
            <input key={key} type={key === "email" ? "email" : "text"} required={key !== "whatsapp"} aria-label={{ name: t("Your name"), email: t("Your email"), whatsapp: t("WhatsApp number (optional)") }[key]} placeholder={{ name: t("Your name"), email: t("Your email"), whatsapp: t("WhatsApp number (optional)") }[key]} value={lead[key]} onChange={(e) => setLead({ ...lead, [key]: e.target.value })} className="rounded-xl border border-gray-200 px-3 py-2 text-sm text-gray-900" />
          ))}
          <p className="text-xs text-gray-500">{t("We save these details and this chat to answer you.")}</p>
          <TurnstileWidget onVerify={setTurnstileToken} />
          {leadError && <p role="alert" className="text-xs text-red-700">{leadError}</p>}
          <button type="submit" disabled={busy} className="rounded-xl bg-accent px-3 py-2 text-sm font-semibold text-brand-navy disabled:opacity-50">{t("Send to the team")}</button>
        </form>
      )}
      <form method="post" onSubmit={send} className="flex gap-2 border-t border-gray-100 p-3">
        <input autoFocus value={text} onChange={(e) => setText(e.target.value)} maxLength={500} aria-label={t("Your question")} placeholder={t("Your question")} className="min-w-0 flex-1 rounded-xl border border-gray-200 px-3 py-2 text-base text-gray-900" />
        <button type="submit" disabled={busy} aria-label={t("Send")} className="rounded-xl bg-accent px-3 text-brand-navy disabled:opacity-50"><Send size={18} /></button>
      </form>
    </div>
  );
}
