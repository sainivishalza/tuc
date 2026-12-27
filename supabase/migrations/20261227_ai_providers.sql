-- AI services set up in Admin, tried from the top down. Only the server (service role) may read them: the table holds API keys.
create table if not exists public.ai_providers (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  base_url text not null,
  model text not null,
  api_key text not null default '',
  is_active boolean not null default true,
  chat_only boolean not null default false,
  sort integer not null default 0,
  paused_until timestamptz,
  last_ok_at timestamptz,
  last_error text,
  last_error_at timestamptz,
  created_at timestamptz not null default now(),
  unique (base_url, model)
);
alter table public.ai_providers enable row level security;
revoke all on public.ai_providers from anon, authenticated;
