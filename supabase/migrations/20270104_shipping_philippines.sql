-- Philippines, like the other destinations. No transit times are shown until the owner gives them.
insert into public.shipping_routes (slug, locale, destination_name, tagline, intro, sea_transit, air_transit, express_transit, highlights, faq, status, published_at)
select 'philippines', 'en', 'Philippines',
       'Air and sea shipping from China and Hong Kong to the Philippines.',
       'We arrange air and sea shipping from China and Hong Kong to the Philippines. Tell us your product and city and we will confirm the route and time before you order.',
       '', '', '',
       '["Export documents on the China side", "Imports are cleared through the Philippine Bureau of Customs", "Duties and taxes depend on the product; confirm them with a licensed customs broker before you order", "Some goods need a permit before import; ask us about yours early"]'::jsonb,
       '[{"q": "How long does shipping to the Philippines take?", "a": "It depends on the route, the port and the goods. Tell us your product and city and we will give you the current time before you order."}]'::jsonb,
       'published', now()
where not exists (select 1 from public.shipping_routes s where s.slug = 'philippines' and s.locale = 'en');
