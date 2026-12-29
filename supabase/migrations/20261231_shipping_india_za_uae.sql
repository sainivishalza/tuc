-- Three more destinations. Times are the owner's own: about 10 days by air, about 40 by sea.
-- English only, like the other routes; the other languages show these until they have their own.
insert into public.shipping_routes (slug, locale, destination_name, tagline, intro, sea_transit, air_transit, express_transit, highlights, faq, status, published_at)
select v.slug, 'en', v.name,
       'Air and sea shipping from China and Hong Kong to ' || v.phrase || '.',
       'We arrange air and sea shipping from China and Hong Kong to ' || v.phrase || '. The times shown are approximate. Tell us your product and city and we will confirm the route before you order.',
       'Approx. 40 days', 'Approx. 10 days', '', r.highlights, r.faq, 'published', now()
from (values ('india', 'India', 'India'), ('south-africa', 'South Africa', 'South Africa'), ('united-arab-emirates', 'United Arab Emirates', 'the United Arab Emirates')) as v(slug, name, phrase)
cross join (select '{}'::text[] as highlights, '[]'::jsonb as faq) r
where not exists (select 1 from public.shipping_routes s where s.slug = v.slug and s.locale = 'en');
