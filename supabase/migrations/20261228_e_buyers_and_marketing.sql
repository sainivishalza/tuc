-- Questions on products, seeing AI services, WhatsApp updates, Google sign-in, translations, photo descriptions and planned posts.
create table if not exists public.product_questions (
  id uuid primary key default gen_random_uuid(),
  product_id uuid not null references public.supplier_products(id) on delete cascade,
  name text not null,
  email text not null default '',
  question text not null,
  answer text not null default '',
  status text not null default 'new' check (status in ('new', 'published', 'refused')),
  created_at timestamptz not null default now()
);
create index if not exists product_questions_product_idx on public.product_questions (product_id, status);

create table if not exists public.social_posts (
  id uuid primary key default gen_random_uuid(),
  body text not null,
  image_url text not null default '',
  to_facebook boolean not null default false,
  to_instagram boolean not null default false,
  post_at timestamptz not null default now(),
  status text not null default 'draft' check (status in ('draft', 'approved', 'posting', 'posted', 'failed')),
  problem text not null default '',
  created_at timestamptz not null default now()
);

alter table public.ai_providers add column if not exists can_see boolean not null default false;
alter table public.supplier_products add column if not exists translations jsonb not null default '{}'::jsonb;
alter table public.supplier_products add column if not exists image_alts jsonb not null default '{}'::jsonb;
alter table public.clients add column if not exists whatsapp_updates boolean not null default false;
alter table public.clients add column if not exists whatsapp_number text not null default '';
alter table public.inbox_settings add column if not exists whatsapp_template text not null default '';
alter table public.inbox_settings add column if not exists instagram_id text not null default '';
alter table public.inbox_settings add column if not exists google_client_id text not null default '';
alter table public.inbox_settings add column if not exists google_client_secret text not null default '';

do $$
declare t text;
begin
  foreach t in array array['product_questions', 'social_posts'] loop
    execute format('alter table public.%I enable row level security', t);
    execute format('revoke all on public.%I from anon, authenticated', t);
  end loop;
end $$;
