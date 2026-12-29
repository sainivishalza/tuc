-- Projects, bug list and checklist, brand notes, FAQ, support status, launch drafts, payment status and Meta lead ads.
-- All owner only: row security on, no public access.
create table if not exists public.projects (
  id uuid primary key default gen_random_uuid(),
  title text not null,
  goal text not null default '',
  created_at timestamptz not null default now()
);
create table if not exists public.milestones (
  id uuid primary key default gen_random_uuid(),
  project_id uuid not null references public.projects (id) on delete cascade,
  title text not null,
  due_on date,
  done boolean not null default false,
  created_at timestamptz not null default now()
);
create table if not exists public.work_items (
  id uuid primary key default gen_random_uuid(),
  kind text not null check (kind in ('bug', 'check')),
  title text not null,
  detail text not null default '',
  done boolean not null default false,
  created_at timestamptz not null default now()
);
create table if not exists public.brand_notes (
  id uuid primary key default gen_random_uuid(),
  title text not null,
  note text not null default '',
  image_url text not null default '',
  created_at timestamptz not null default now()
);
create table if not exists public.site_faqs (
  id uuid primary key default gen_random_uuid(),
  locale text not null,
  question text not null,
  answer text not null,
  sort int not null default 0,
  created_at timestamptz not null default now()
);
create table if not exists public.inbox_threads (
  channel text not null,
  thread text not null,
  status text not null check (status in ('open', 'waiting', 'closed')),
  updated_at timestamptz not null default now(),
  primary key (channel, thread)
);
create table if not exists public.launch_packages (
  id uuid primary key default gen_random_uuid(),
  brief text not null,
  sections jsonb not null default '{}'::jsonb,
  status text not null default 'draft' check (status in ('draft', 'approved')),
  written_by text not null default '',
  created_at timestamptz not null default now(),
  approved_at timestamptz
);
create table if not exists public.meta_leads (
  id uuid primary key default gen_random_uuid(),
  leadgen_id text not null unique,
  form_id text not null default '',
  name text not null default '',
  email text not null default '',
  phone text not null default '',
  answers jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now()
);
alter table public.shipments add column if not exists payment_status text not null default 'unpaid' check (payment_status in ('unpaid', 'part', 'paid'));

do $$
declare t text;
begin
  foreach t in array array['projects', 'milestones', 'work_items', 'brand_notes', 'site_faqs', 'inbox_threads', 'launch_packages', 'meta_leads'] loop
    execute format('alter table public.%I enable row level security', t);
    execute format('revoke all on public.%I from anon, authenticated', t);
  end loop;
end $$;
