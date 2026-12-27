-- Photo fingerprints, copied-photo notes and supplier agreements.
create table if not exists public.photo_prints (
  url text primary key,
  supplier_id uuid not null references public.suppliers(id) on delete cascade,
  print text not null,
  created_at timestamptz not null default now()
);
alter table public.supplier_products add column if not exists photo_note text;

alter table public.platform_settings add column if not exists supplier_agreement text not null default '';
create table if not exists public.supplier_agreements (
  id uuid primary key default gen_random_uuid(),
  supplier_id uuid not null references public.suppliers(id) on delete cascade,
  signed_name text not null,
  agreement text not null,
  agreement_hash text not null,
  ip text not null default '',
  signed_at timestamptz not null default now(),
  unique (supplier_id, agreement_hash)
);

do $$
declare t text;
begin
  foreach t in array array['photo_prints', 'supplier_agreements'] loop
    execute format('alter table public.%I enable row level security', t);
    execute format('revoke all on public.%I from anon, authenticated', t);
  end loop;
end $$;
