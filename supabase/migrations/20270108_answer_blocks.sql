-- Questions people type into Google, each answered in two sentences on the page that ranks for it
-- (Admin, Website, Answer blocks). Suggestions from Search Console arrive switched off; only a person switches one on.
create table if not exists public.answer_blocks (
  id uuid primary key default gen_random_uuid(),
  path text not null,
  locale text not null default 'en',
  question text not null,
  answer text not null default '',
  sort int not null default 0,
  is_live boolean not null default false,
  source text not null default 'manual' check (source in ('manual', 'search')),
  search_query text,
  impressions int,
  clicks int,
  position numeric(5, 1),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index if not exists answer_blocks_path_locale on public.answer_blocks (path, locale);

alter table public.answer_blocks enable row level security;
revoke all on public.answer_blocks from anon, authenticated;
