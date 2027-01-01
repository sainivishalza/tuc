"use client";

import { useEffect, useRef, useState } from "react";
import { ArrowLeft, Inbox, Mail, MessageCircle, RefreshCw, Search, Send, Settings2, Sparkles, type LucideIcon } from "lucide-react";
import { checkMail, draftInboxReply, markRead, sendInboxReply, type InboxMessage, type InboxSettingsView, type Thread } from "@/lib/actions/inbox";
import { setTicketStatus } from "@/lib/actions/work";
import { TICKET_STATUSES, ticketStatus, type TicketStatus } from "@/lib/teamWork";

import { isSystemSender } from "@/lib/agent/plan";

const TICKET_LABELS: Record<TicketStatus, string> = { open: "Open", waiting: "Waiting on them", closed: "Closed" };
import type { Channel } from "@/lib/inbox/types";
import { cleanBody, preview, splitLinks, timeAgo } from "@/lib/inbox/text";
import TemplatePicker from "@/components/admin/TemplatePicker";
import InboxSettingsCard from "@/components/admin/InboxSettingsCard";
import { FacebookMark, InstagramMark } from "@/components/admin/ChannelMarks";
import { useRun } from "@/components/admin/useRun";
import { Badge, Button, Card, LinkButton, PageHeader, inputClass, type BadgeTone } from "@/components/admin/ui";

const CHANNELS: Record<Channel, { label: string; tone: BadgeTone; icon: LucideIcon | typeof FacebookMark }> = {
  email: { label: "Email", tone: "neutral", icon: Mail },
  whatsapp: { label: "WhatsApp", tone: "success", icon: MessageCircle },
  facebook: { label: "Facebook", tone: "info", icon: FacebookMark },
  instagram: { label: "Instagram", tone: "purple", icon: InstagramMark },
};
const TABS = ["all", "email", "whatsapp", "facebook", "instagram"] as const;
type Tab = (typeof TABS)[number];

function ChannelBadge({ channel }: { channel: Channel }) {
  const { label, tone, icon: Icon } = CHANNELS[channel];
  return <Badge tone={tone}><Icon size={12} />{label}</Badge>;
}

function Initial({ name }: { name: string }) {
  return <span aria-hidden className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-brand-100 text-sm font-semibold uppercase text-brand-900">{[...name.trim()][0] ?? "?"}</span>;
}

function Bubble({ message }: { message: InboxMessage }) {
  const out = message.direction === "out";
  const body = cleanBody(message.body);
  return (
    <div className={`flex max-w-[88%] flex-col gap-1 sm:max-w-[75%] ${out ? "items-end self-end" : "items-start self-start"}`}>
      <div dir="auto" className={`whitespace-pre-wrap rounded-2xl px-4 py-3 text-sm leading-relaxed [overflow-wrap:anywhere] ${out ? "bg-brand-900 text-white" : "bg-brand-50 text-gray-900"}`}>
        {message.subject && <p className="mb-1 font-semibold">{message.subject}</p>}
        {splitLinks(body).map((part, i) => part.href ? <a key={i} href={part.href} title={part.href} target="_blank" rel="noopener noreferrer nofollow" className="underline underline-offset-2">{part.text}</a> : part.text)}
        {!body && !message.subject && "This message has no text."}
      </div>
      <time dateTime={message.created_at} suppressHydrationWarning className="px-1 text-xs text-gray-500">{new Date(message.created_at).toLocaleString("en-GB", { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" })}</time>
    </div>
  );
}

export default function InboxPanel({ threads, settings, statuses, now }: { threads: Thread[]; settings: InboxSettingsView | null; statuses: Record<string, { status: TicketStatus; updated_at: string }>; now: number }) {
  const [show, setShow] = useState<TicketStatus | "all">("all");
  const statusOf = (t: Thread) => ticketStatus(statuses[t.key], t.messages.filter((m) => m.direction === "in").at(-1)?.created_at);
  const [openKey, setOpenKey] = useState<string | null>(null);
  const [tab, setTab] = useState<Tab>("all");
  const [query, setQuery] = useState("");
  const [reply, setReply] = useState("");
  const [connect, setConnect] = useState(false);
  const { message, isPending, run, clear } = useRun();
  const endRef = useRef<HTMLDivElement>(null);
  const replyRef = useRef<HTMLTextAreaElement>(null);
  const open = threads.find((t) => t.key === openKey);
  const count = open?.messages.length;

  // The newest message is the one to read, so a long conversation opens at its end.
  useEffect(() => {
    const box = endRef.current?.parentElement;
    if (box) box.scrollTop = box.scrollHeight;
  }, [openKey, count]);

  const unread = (t: Tab) => threads.reduce((sum, x) => sum + (!isSystemSender(x.channel, x.thread) && (t === "all" || x.channel === t) ? x.unread : 0), 0);
  const words = query.trim().toLowerCase();
  const shown = threads.filter((t) => (tab === "all" || t.channel === tab) && (show === "all" || (statusOf(t) === show && !isSystemSender(t.channel, t.thread))) && (!words || [t.name, t.thread, ...t.messages.flatMap((m) => [m.subject, m.body])].some((text) => text.toLowerCase().includes(words))));

  const openThread = (t: Thread) => {
    setOpenKey(t.key);
    setReply("");
    clear();
    if (t.unread) run(async () => { await markRead(t.channel, t.thread); });
  };

  return (
    <>
      <PageHeader
        title="Inbox"
        subtitle="Email, WhatsApp, Facebook and Instagram in one place. Nothing is sent until you press Send."
        action={
          <div className="flex flex-wrap gap-2">
            <Button variant="secondary" disabled={isPending} onClick={() => run(async () => (await checkMail()).message)}><RefreshCw size={16} className={isPending ? "animate-spin" : ""} />Check mail</Button>
            {settings && <LinkButton href="/admin/inbox/mail" variant="secondary"><Mail size={16} />Drafts and Sent</LinkButton>}
            {settings && <Button variant="secondary" aria-expanded={connect} onClick={() => setConnect((v) => !v)}><Settings2 size={16} />Connections</Button>}
          </div>
        }
      />
      {connect && settings && <InboxSettingsCard settings={settings} onClose={() => setConnect(false)} />}

      <div role="group" aria-label="Show messages from" className="admin-scroll-light relative flex max-w-full gap-1 self-start overflow-x-auto rounded-2xl border border-gray-200/80 bg-white p-1.5 shadow-gray-900/5">
        {TABS.map((t) => {
          const Icon = t === "all" ? Inbox : CHANNELS[t].icon;
          const n = unread(t);
          return (
            <button key={t} type="button" aria-pressed={tab === t} onClick={() => { setTab(t); setOpenKey(null); }} className={`flex min-h-11 shrink-0 items-center gap-2 rounded-xl px-4 text-sm font-medium transition ${tab === t ? "bg-brand-900 text-white" : "text-gray-700 hover:bg-gray-100"}`}>
              <Icon size={17} />
              {t === "all" ? "All" : CHANNELS[t].label}
              {n > 0 && <span className="flex h-5 min-w-5 items-center justify-center rounded-full bg-accent px-1.5 text-[11px] font-bold text-brand-navy"><span className="sr-only">Unread: </span>{n}</span>}
            </button>
          );
        })}
      </div>

      {message && <p role="status" className="rounded-xl border border-gray-200 bg-white px-4 py-3 text-sm text-gray-800">{message}</p>}

      <Card className="grid overflow-hidden p-0 lg:h-[calc(100dvh-20rem)] lg:min-h-[34rem] lg:grid-cols-[23rem_1fr]">
        <div className={`min-h-0 min-w-0 flex-col lg:flex lg:border-r lg:border-gray-200 ${open ? "hidden" : "flex"}`}>
          <div className="relative border-b border-gray-200 p-3">
            <Search size={16} className="pointer-events-none absolute left-7 top-6 text-gray-500" />
            <input type="search" name="inbox-search" autoComplete="off" data-1p-ignore data-lpignore="true" aria-label="Search messages" placeholder="Search messages" value={query} onChange={(e) => setQuery(e.target.value)} className={`${inputClass} rounded-full! pl-10!`} />
            <select aria-label="Show by status" value={show} onChange={(e) => setShow(e.target.value as TicketStatus | "all")} className={`${inputClass} mt-2`}>
              <option value="all">All statuses</option>
              {TICKET_STATUSES.map((s) => <option key={s} value={s}>{TICKET_LABELS[s]}</option>)}
            </select>
          </div>
          {shown.length === 0 && <p className="px-6 py-12 text-center text-sm text-gray-500">{words ? "No message matches this search." : tab === "all" ? "No messages yet." : `No ${CHANNELS[tab].label} messages yet.`}</p>}
          <ul className="admin-scroll-light flex-1 divide-y divide-gray-100 overflow-y-auto">
            {shown.map((t) => {
              const last = t.messages.at(-1)!;
              return (
                <li key={t.key}>
                  <button type="button" aria-current={t.key === openKey} onClick={() => openThread(t)} className={`flex w-full gap-3 px-4 py-3.5 text-left transition ${t.key === openKey ? "bg-accent/10" : "hover:bg-gray-50"}`}>
                    <Initial name={t.name} />
                    <span className="min-w-0 flex-1">
                      <span className="flex items-baseline justify-between gap-2">
                        <span className={`truncate text-sm text-gray-900 ${t.unread ? "font-bold" : "font-semibold"}`}>{t.name}</span>
                        <time dateTime={last.created_at} suppressHydrationWarning className="shrink-0 text-xs text-gray-500">{timeAgo(last.created_at, now)}</time>
                      </span>
                      <span className={`mt-0.5 block truncate text-sm ${t.unread ? "text-gray-900" : "text-gray-600"}`}>{last.direction === "out" ? "You: " : ""}{preview(last.subject, last.body)}</span>
                      <span className="mt-2 flex items-center gap-2"><ChannelBadge channel={t.channel} /><span className="text-xs text-gray-500">{isSystemSender(t.channel, t.thread) ? "System mail" : TICKET_LABELS[statusOf(t)]}</span>{t.unread > 0 && <span className="text-xs font-semibold text-gray-900">{t.unread} new</span>}</span>
                    </span>
                  </button>
                </li>
              );
            })}
          </ul>
        </div>

        {open ? (
          <section aria-label={`Conversation with ${open.name}`} className="flex min-h-0 min-w-0 flex-col">
            <header className="flex flex-wrap items-center gap-3 border-b border-gray-200 px-4 py-3">
              <button type="button" aria-label="Back to all messages" onClick={() => setOpenKey(null)} className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full text-gray-700 hover:bg-gray-100 lg:hidden"><ArrowLeft size={18} /></button>
              <Initial name={open.name} />
              <div className="min-w-0 flex-1">
                <h2 className="truncate text-base font-semibold text-gray-900">{open.name}</h2>
                {open.thread !== open.name && <p className="truncate text-sm text-gray-500">{open.thread}</p>}
              </div>
              <div className="flex w-full items-center justify-end gap-2 sm:w-auto">
                <select aria-label="Status of this conversation" value={statusOf(open)} disabled={isPending} onChange={(e) => { const value = e.target.value; run(async () => (await setTicketStatus(open.channel, open.thread, value)).error ?? null); }} className="rounded-lg border border-gray-300 bg-white px-2 py-1.5 text-xs text-gray-900">
                {TICKET_STATUSES.map((s) => <option key={s} value={s}>{TICKET_LABELS[s]}</option>)}
              </select>
              <ChannelBadge channel={open.channel} />
              </div>
            </header>
            <div tabIndex={0} aria-label="Messages" className="admin-scroll-light flex max-h-[60dvh] flex-1 flex-col gap-4 overflow-y-auto px-4 py-5 sm:px-6 lg:max-h-none">
              {open.messages.map((m) => <Bubble key={m.id} message={m} />)}
              <div ref={endRef} />
            </div>
            <div className="flex flex-col gap-2 border-t border-gray-200 p-4">
              <TemplatePicker name={open.name} onPick={(text) => { setReply(text); replyRef.current?.focus(); }} />
              <textarea ref={replyRef} aria-label="Your reply" rows={3} value={reply} onChange={(e) => setReply(e.target.value)} className={`${inputClass} resize-y`} placeholder={`Reply to ${open.name}`} />
              <div className="flex flex-wrap justify-between gap-2">
                <Button variant="secondary" disabled={isPending} onClick={() => run(async () => { const r = await draftInboxReply(open.channel, open.thread); if (r.body) setReply(r.body); return r.error ?? null; })}><Sparkles size={16} />Draft with AI</Button>
                <Button disabled={isPending || !reply.trim()} onClick={() => { if (confirm(`Send this to ${open.name}?`)) run(async () => { const r = await sendInboxReply(open.channel, open.thread, reply); if (r.ok) setReply(""); return r.message; }); }}><Send size={16} />Send</Button>
              </div>
            </div>
          </section>
        ) : (
          <div className="hidden items-center justify-center p-10 lg:flex"><div className="max-w-xs text-center"><span className="mx-auto flex h-14 w-14 items-center justify-center rounded-full bg-brand-50 text-brand-600"><Inbox size={24} strokeWidth={1.6} /></span><p className="mt-4 text-balance text-sm text-gray-600">{threads.length ? "Choose a message on the left to read and answer it." : "New messages show here."}</p></div></div>
        )}
      </Card>
    </>
  );
}
