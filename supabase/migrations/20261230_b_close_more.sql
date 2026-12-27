-- Apply only after the new website build is live: the old one still uses what this takes away.

insert into storage.buckets (id, name, public) values ('backups', 'backups', false) on conflict (id) do nothing;

-- Tracking, page views and enquiry clicks now go through the server, which checks and limits them.
revoke execute on function public.get_public_shipment(text), public.get_public_shipments(text[]), public.get_public_shipment_events(uuid[]), public.is_shipment_visible(uuid) from public, anon, authenticated;
grant execute on function public.get_public_shipment(text), public.get_public_shipments(text[]), public.get_public_shipment_events(uuid[]), public.is_shipment_visible(uuid) to service_role;
drop policy if exists "Public can read events of visible shipments" on public.shipment_events;
drop policy if exists "public can insert analytics events" on public.analytics_events;
drop policy if exists "public can insert inquiries" on public.inquiries;
-- Files in the public bucket still open by their address; nobody can list them.
drop policy if exists "Public read site-assets" on storage.objects;

-- The public key may only read what the website shows.
revoke all on all tables in schema public from anon, authenticated;
revoke all on all sequences in schema public from anon, authenticated;
grant select on public.blog_posts, public.case_studies, public.category_pages, public.glossary_terms, public.shipping_routes, public.testimonials, public.site_theme to anon, authenticated;
revoke execute on all functions in schema public from public, anon, authenticated;
grant execute on all functions in schema public to service_role;
alter default privileges in schema public revoke all on tables from anon, authenticated;
alter default privileges in schema public revoke all on sequences from anon, authenticated;
alter default privileges in schema public revoke execute on functions from anon, authenticated;
alter default privileges revoke execute on functions from public;
