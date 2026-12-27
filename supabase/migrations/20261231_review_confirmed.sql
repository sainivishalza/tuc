-- When the reviewer showed the address is theirs.
alter table public.supplier_reviews add column if not exists confirmed_at timestamptz;
