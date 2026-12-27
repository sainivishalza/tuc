-- Forms and supplier pages go through the server, which checks and limits them. The public key no longer reaches these tables:
-- it could read every column of an approved supplier, and add reviews already marked approved.
do $$
declare p record;
begin
  for p in select policyname, tablename from pg_policies
           where schemaname = 'public'
             and ((tablename = 'suppliers' and cmd = 'SELECT')
               or (tablename in ('quote_requests', 'supplier_reviews', 'newsletter_subscribers') and cmd = 'INSERT'))
  loop
    execute format('drop policy %I on public.%I', p.policyname, p.tablename);
  end loop;
end $$;
revoke all on public.suppliers, public.quote_requests, public.supplier_reviews, public.newsletter_subscribers from anon, authenticated;
