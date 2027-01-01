-- SEO batch 1. Run this BEFORE the code is deployed: the forms save heard_from and the pages read the new table.

-- Optional "How did you hear about us?" on the quote forms.
alter table public.sourcing_requests add column if not exists heard_from text;
alter table public.quote_requests add column if not exists heard_from text;

-- Extra facts for a sourcing page, typed by the owner. Kept apart from category_pages so the built-in retailer pages
-- can have them too. An empty field is not shown.
create table if not exists public.sourcing_details (
  slug text not null,
  locale text not null,
  moq text not null default '',
  lead_time text not null default '',
  price_range text not null default '',
  included text not null default '',
  not_included text not null default '',
  suits text not null default '',
  not_suits text not null default '',
  video_url text not null default '',
  updated_at timestamptz not null default now(),
  primary key (slug, locale)
);
alter table public.sourcing_details enable row level security;
drop policy if exists "Public can read sourcing details" on public.sourcing_details;
create policy "Public can read sourcing details" on public.sourcing_details for select to anon, authenticated using (true);
grant select on public.sourcing_details to anon, authenticated;
grant all on public.sourcing_details to service_role;

alter table public.blog_posts add column if not exists video_url text not null default '';

-- Public values, so they sit with the other public site settings.
alter table public.site_theme add column if not exists bing_verification text not null default '';
alter table public.site_theme add column if not exists linkedin_url text not null default '';
alter table public.site_theme add column if not exists youtube_url text not null default '';
alter table public.site_theme add column if not exists google_business_url text not null default '';

-- The sitemap as it was last sent to IndexNow (address to date), so a deploy sends only what is new or changed.
alter table public.platform_settings add column if not exists indexnow_seen jsonb;

-- Search Console. The client secret and refresh token are stored sealed, and only the server can read this table.
alter table public.platform_settings add column if not exists gsc_client_id text not null default '';
alter table public.platform_settings add column if not exists gsc_client_secret text;
alter table public.platform_settings add column if not exists gsc_refresh_token text;
alter table public.platform_settings add column if not exists gsc_report jsonb;
alter table public.platform_settings add column if not exists gsc_checked_at timestamptz;

-- Where a happy customer can leave a public review. Empty (the default) adds nothing to the review request.
alter table public.platform_settings add column if not exists google_review_url text not null default '';
alter table public.platform_settings add column if not exists trustpilot_review_url text not null default '';
