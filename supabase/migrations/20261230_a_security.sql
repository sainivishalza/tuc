-- Used login links, ended sessions and used 2-step codes. Only a hash is stored, never the link or session itself.
create table if not exists public.auth_marks (
  key text primary key,
  at timestamptz not null default now(),
  expires_at timestamptz
);
alter table public.auth_marks enable row level security;
revoke all on public.auth_marks from anon, authenticated;

-- Counts and answers in one step, so many requests at the same moment cannot all slip under the limit.
create or replace function public.take_rate_limit(p_key text, p_max_attempts integer, p_window_ms bigint, p_cost integer default 1)
returns table (allowed boolean, retry_after_ms bigint)
language sql
security invoker
set search_path = ''
as $$
  insert into public.rate_limits as r (key, count, max_attempts, reset_at)
  values (p_key, p_cost, p_max_attempts, now() + make_interval(secs => p_window_ms / 1000.0))
  on conflict (key) do update set
    count = case when r.reset_at <= now() then p_cost else least(r.count + p_cost, 1000000) end,
    max_attempts = p_max_attempts,
    reset_at = case when r.reset_at <= now() then now() + make_interval(secs => p_window_ms / 1000.0) else r.reset_at end
  returning r.count <= r.max_attempts, greatest(0, extract(epoch from r.reset_at - now()) * 1000)::bigint;
$$;
revoke all on function public.take_rate_limit(text, integer, bigint, integer) from public, anon, authenticated;
grant execute on function public.take_rate_limit(text, integer, bigint, integer) to service_role;

-- Addresses are kept in small letters, so they can be compared exactly instead of with a pattern.
create or replace function public.lower_address() returns trigger
language plpgsql
set search_path = ''
as $$
begin
  return jsonb_populate_record(new, jsonb_build_object(tg_argv[0], lower(btrim(to_jsonb(new) ->> tg_argv[0]))));
end $$;
do $$
declare t record;
begin
  for t in select * from (values
    ('clients', 'email'), ('quote_requests', 'email'), ('suppliers', 'email'), ('shipments', 'customer_email'),
    ('sourcing_requests', 'customer_email'), ('supplier_reviews', 'reviewer_email'), ('call_requests', 'email'),
    ('quote_drafts', 'email'), ('product_alerts', 'email'), ('product_questions', 'email'), ('newsletter_subscribers', 'email')
  ) as v(tab, col) loop
    execute format('update public.%1$I set %2$I = lower(btrim(%2$I)) where %2$I <> lower(btrim(%2$I))', t.tab, t.col);
    execute format('drop trigger if exists lower_address on public.%I', t.tab);
    execute format('create trigger lower_address before insert or update of %2$I on public.%1$I for each row execute function public.lower_address(%2$L)', t.tab, t.col);
  end loop;
end $$;
create unique index if not exists suppliers_email_key on public.suppliers (email);

alter table public.admin_staff add column if not exists totp_secret text;

-- Licences and visiting cards: never at a public address.
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('supplier-docs', 'supplier-docs', false, 5242880, array['image/png', 'image/jpeg', 'image/webp', 'application/pdf'])
on conflict (id) do nothing;
update storage.buckets set file_size_limit = 5242880, allowed_mime_types = array['image/png', 'image/jpeg', 'image/webp', 'application/pdf'] where id = 'site-assets';
update storage.buckets set file_size_limit = 10485760, allowed_mime_types = array['image/png', 'image/jpeg', 'image/webp', 'application/pdf', 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'] where id = 'packing-lists';
