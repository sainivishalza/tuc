-- First emails to companies from the finder: one per address, ever, and a daily limit.
create table if not exists public.company_inquiries (
  email text primary key,
  subject text not null,
  sent_at timestamptz not null default now()
);
alter table public.company_inquiries enable row level security;
revoke all on public.company_inquiries from anon, authenticated;
