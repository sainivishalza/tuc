-- The AI agent. It prepares work for approval; it sends nothing by itself. Off until switched on.
alter table public.platform_settings add column if not exists agent_enabled boolean not null default false;
alter table public.platform_settings add column if not exists agent_searches text not null default '';
alter table public.platform_settings add column if not exists agent_search_cursor integer not null default 0;

create table if not exists public.agent_items (
  id uuid primary key default gen_random_uuid(),
  kind text not null check (kind in ('reply', 'company')),
  ref text not null,
  title text not null,
  data jsonb not null default '{}'::jsonb,
  status text not null default 'pending' check (status in ('pending', 'done', 'dismissed')),
  created_at timestamptz not null default now(),
  unique (kind, ref)
);
alter table public.agent_items enable row level security;
revoke all on public.agent_items from anon, authenticated;
