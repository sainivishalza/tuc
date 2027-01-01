-- One row per draft sent from Admin, Inbox. The primary key is what stops a draft going twice.
create table if not exists public.mail_sends (
  message_id text primary key,
  recipient text not null default '',
  subject text not null default '',
  sent_at timestamptz not null default now()
);
alter table public.mail_sends enable row level security;
revoke all on public.mail_sends from anon, authenticated;
