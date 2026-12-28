-- More for the social agent: kinds of posts beyond single products, caption and video choices, catalogue feeds for Meta
-- and Google, weekly reports, follower counts, customer photos shown only with permission, and a staff approver.
-- Everything starts switched off.
alter table public.social_posts add column if not exists idea text not null default '';
alter table public.social_posts add column if not exists variant text not null default '';
alter table public.social_posts add column if not exists ab_group uuid;
create index if not exists social_posts_idea_idx on public.social_posts (idea);
alter table public.social_videos add column if not exists extras jsonb not null default '{}'::jsonb;

-- Cover pictures and picture cards live beside the videos.
update storage.buckets set allowed_mime_types = array['video/mp4', 'image/jpeg', 'image/png'] where id = 'social-videos';

alter table public.social_settings add column if not exists video_subtitles boolean not null default false;
alter table public.social_settings add column if not exists video_sizes text[] not null default '{}';
alter table public.social_settings add column if not exists video_template text not null default 'clean';
alter table public.social_settings drop constraint if exists social_settings_video_template_check;
alter table public.social_settings add constraint social_settings_video_template_check check (video_template in ('clean', 'new', 'sample', 'bulk'));
alter table public.social_settings add column if not exists music_rights boolean not null default false;
alter table public.social_settings add column if not exists ideas jsonb not null default '{}'::jsonb;
alter table public.social_settings add column if not exists ideas_per_week integer not null default 2;
alter table public.social_settings add column if not exists festivals text not null default '';
alter table public.social_settings add column if not exists category_hashtags jsonb not null default '{}'::jsonb;
alter table public.social_settings add column if not exists brand_rules text not null default '';
alter table public.social_settings add column if not exists footer_line text not null default '';
alter table public.social_settings add column if not exists whatsapp_line boolean not null default false;
alter table public.social_settings add column if not exists daily_limit integer not null default 2;
alter table public.social_settings add column if not exists weekly_report_on boolean not null default false;
alter table public.social_settings add column if not exists last_report_day text not null default '';
alter table public.social_settings add column if not exists pixel_id text not null default '';
alter table public.social_settings add column if not exists pixel_on boolean not null default false;
alter table public.social_settings add column if not exists catalog_on boolean not null default false;
alter table public.social_settings add column if not exists ab_on boolean not null default false;
alter table public.social_settings add column if not exists best_time_on boolean not null default false;
alter table public.social_settings add column if not exists key_alerts_on boolean not null default false;
alter table public.social_settings add column if not exists last_key_alert text not null default '';
alter table public.social_settings add column if not exists photo_request_on boolean not null default false;
alter table public.social_settings add column if not exists photo_request_text text not null default '';
alter table public.social_settings add column if not exists staff_can_approve boolean not null default false;
alter table public.social_settings add column if not exists influencer_query text not null default '';
alter table public.social_settings add column if not exists last_idea_day text not null default '';
alter table public.social_settings add column if not exists last_follower_day text not null default '';

-- Customers' own photos. One is shown or posted only after the owner ticks that the customer said yes.
create table if not exists public.social_customer_photos (
  id uuid primary key default gen_random_uuid(),
  image_url text not null,
  customer_name text not null default '',
  caption text not null default '',
  permission boolean not null default false,
  on_bio boolean not null default false,
  posted_post_id uuid references public.social_posts(id) on delete set null,
  created_at timestamptz not null default now()
);
alter table public.social_customer_photos enable row level security;
revoke all on public.social_customer_photos from anon, authenticated;

-- Followers on each place, once a day, for the graph in Admin.
create table if not exists public.social_followers (
  day date not null,
  platform text not null,
  followers integer not null,
  primary key (day, platform)
);
alter table public.social_followers enable row level security;
revoke all on public.social_followers from anon, authenticated;

-- What the agent last saw of each product's stock, so it notices when one comes back.
create table if not exists public.social_stock_seen (
  product_id uuid primary key,
  stock_status text not null,
  seen_at timestamptz not null default now()
);
alter table public.social_stock_seen enable row level security;
revoke all on public.social_stock_seen from anon, authenticated;

-- Small creators the owner may want to contact himself. The agent only lists them; it never writes to them.
create table if not exists public.social_influencers (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  url text not null unique,
  platform text not null default '',
  about text not null default '',
  status text not null default 'new' check (status in ('new', 'contacted', 'not_a_fit')),
  created_at timestamptz not null default now()
);
alter table public.social_influencers enable row level security;
revoke all on public.social_influencers from anon, authenticated;

-- Visitors from a post who then clicked WhatsApp or asked for a quote.
alter table public.social_posts add column if not exists site_actions integer not null default 0;
