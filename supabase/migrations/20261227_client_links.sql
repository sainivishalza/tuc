-- A customer's answer to a quote, their review after a finished deal, and who sent them.
create table if not exists public.quote_responses (
  quote_request_id uuid primary key references public.quote_requests (id) on delete cascade,
  answer text not null check (answer in ('accepted', 'changes')),
  note text not null default '',
  answered_at timestamptz not null default now()
);
alter table public.quote_responses enable row level security;
revoke all on public.quote_responses from anon, authenticated;

alter table public.testimonials add column if not exists quote_request_id uuid unique references public.quote_requests (id) on delete set null;

create table if not exists public.referral_codes (
  code text primary key,
  email text not null unique
);
alter table public.referral_codes enable row level security;
revoke all on public.referral_codes from anon, authenticated;

create table if not exists public.referrals (
  email text primary key,
  code text not null,
  created_at timestamptz not null default now()
);
alter table public.referrals enable row level security;
revoke all on public.referrals from anon, authenticated;
