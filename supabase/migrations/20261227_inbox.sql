-- One inbox for email, Facebook, Instagram and WhatsApp. Server only: the settings row holds passwords and tokens.
create table if not exists public.inbox_messages (
  id uuid primary key default gen_random_uuid(),
  channel text not null check (channel in ('email', 'facebook', 'instagram', 'whatsapp')),
  thread text not null,
  sender_name text not null default '',
  direction text not null check (direction in ('in', 'out')),
  subject text not null default '',
  body text not null,
  external_id text not null unique,
  is_read boolean not null default false,
  created_at timestamptz not null default now()
);
create index if not exists inbox_messages_thread_idx on public.inbox_messages (channel, thread, created_at);
alter table public.inbox_messages enable row level security;
revoke all on public.inbox_messages from anon, authenticated;

create table if not exists public.inbox_settings (
  id text primary key,
  imap_user text not null default '',
  imap_password text not null default '',
  meta_verify_token text not null default '',
  meta_app_secret text not null default '',
  meta_page_token text not null default '',
  whatsapp_token text not null default '',
  whatsapp_phone_id text not null default ''
);
alter table public.inbox_settings enable row level security;
revoke all on public.inbox_settings from anon, authenticated;
insert into public.inbox_settings (id, meta_verify_token) values ('default', replace(gen_random_uuid()::text, '-', '')) on conflict (id) do nothing;
