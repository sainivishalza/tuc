-- Social agent: posts for more platforms, its settings, and comments waiting for a reply. Nothing here posts by itself.
alter table public.social_posts add column if not exists platforms text[] not null default '{}';
alter table public.social_posts add column if not exists kind text not null default 'photo';
alter table public.social_posts add column if not exists media_urls jsonb not null default '[]'::jsonb;
alter table public.social_posts add column if not exists video_url text not null default '';
alter table public.social_posts add column if not exists title text not null default '';
alter table public.social_posts add column if not exists link text not null default '';
alter table public.social_posts add column if not exists captions jsonb not null default '{}'::jsonb;
alter table public.social_posts add column if not exists product_id uuid references public.supplier_products(id) on delete set null;
alter table public.social_posts add column if not exists results jsonb not null default '{}'::jsonb;
alter table public.social_posts add column if not exists made_by text not null default 'admin';
alter table public.social_posts add column if not exists reject_reason text not null default '';
alter table public.social_posts add column if not exists site_visits integer not null default 0;
alter table public.social_posts add column if not exists stats_at timestamptz;

-- Posts made before this keep where they were meant to go.
update public.social_posts set platforms = array_remove(array[case when to_facebook then 'facebook' end, case when to_instagram then 'instagram' end], null) where platforms = '{}';
update public.social_posts set media_urls = jsonb_build_array(image_url) where image_url <> '' and media_urls = '[]'::jsonb;
update public.social_posts set kind = 'text' where image_url = '' and media_urls = '[]'::jsonb and kind = 'photo' and video_url = '';

alter table public.social_posts drop constraint if exists social_posts_status_check;
alter table public.social_posts add constraint social_posts_status_check check (status in ('draft', 'approved', 'posting', 'posted', 'failed', 'rejected'));
alter table public.social_posts drop constraint if exists social_posts_kind_check;
alter table public.social_posts add constraint social_posts_kind_check check (kind in ('text', 'photo', 'carousel', 'video'));
create index if not exists social_posts_status_idx on public.social_posts (status, post_at);
create index if not exists social_posts_product_idx on public.social_posts (product_id);

create table if not exists public.social_settings (
  id text primary key default 'default',
  platforms jsonb not null default '{}'::jsonb,
  drafts_on boolean not null default false,
  drafts_per_day integer not null default 3,
  draft_hour integer not null default 9,
  post_time text not null default '18:30',
  language text not null default 'en',
  tone text not null default '',
  hashtags text not null default '',
  banned_words text not null default '',
  approval_whatsapp text not null default '',
  approval_template text not null default '',
  notify_on boolean not null default false,
  comments_on boolean not null default false,
  stats_on boolean not null default false,
  youtube_client_id text not null default '',
  youtube_client_secret text not null default '',
  youtube_refresh_token text not null default '',
  youtube_privacy text not null default 'private',
  pinterest_app_id text not null default '',
  pinterest_app_secret text not null default '',
  pinterest_token text not null default '',
  pinterest_refresh_token text not null default '',
  pinterest_board_id text not null default '',
  tiktok_client_key text not null default '',
  tiktok_client_secret text not null default '',
  tiktok_token text not null default '',
  tiktok_refresh_token text not null default '',
  linkedin_token text not null default '',
  linkedin_org_id text not null default '',
  last_draft_day text not null default '',
  updated_at timestamptz not null default now()
);
insert into public.social_settings (id) values ('default') on conflict (id) do nothing;

create table if not exists public.social_comments (
  id uuid primary key default gen_random_uuid(),
  platform text not null check (platform in ('facebook', 'instagram')),
  comment_id text not null unique,
  post_ref text not null default '',
  author text not null default '',
  body text not null default '',
  urgent boolean not null default false,
  reply_draft text not null default '',
  written_by text not null default '',
  status text not null default 'new' check (status in ('new', 'drafted', 'replied', 'dismissed')),
  created_at timestamptz not null default now(),
  replied_at timestamptz
);
create index if not exists social_comments_status_idx on public.social_comments (status, created_at);

do $$
declare t text;
begin
  foreach t in array array['social_settings', 'social_comments'] loop
    execute format('alter table public.%I enable row level security', t);
    execute format('revoke all on public.%I from anon, authenticated', t);
  end loop;
end $$;
