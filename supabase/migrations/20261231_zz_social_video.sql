-- Short product videos made from photos (or a supplier's video) for the social agent. Each one becomes a draft that waits for approval.
create table if not exists public.social_videos (
  id uuid primary key default gen_random_uuid(),
  product_id uuid references public.supplier_products(id) on delete set null,
  source_post_id uuid references public.social_posts(id) on delete set null,
  made_post_id uuid references public.social_posts(id) on delete set null,
  status text not null default 'queued' check (status in ('queued', 'rendering', 'done', 'failed')),
  spec jsonb not null default '{}'::jsonb,
  video_url text not null default '',
  error text not null default '',
  attempts integer not null default 0,
  created_at timestamptz not null default now(),
  started_at timestamptz,
  finished_at timestamptz
);
create index if not exists social_videos_status_idx on public.social_videos (status, created_at);

alter table public.social_settings add column if not exists video_mode text not null default 'off';
alter table public.social_settings drop constraint if exists social_settings_video_mode_check;
alter table public.social_settings add constraint social_settings_video_mode_check check (video_mode in ('off', 'github', 'server'));
alter table public.social_settings add column if not exists video_worker_token text not null default '';
alter table public.social_settings add column if not exists videos_with_drafts boolean not null default false;
alter table public.social_settings add column if not exists video_seconds integer not null default 3;

alter table public.social_videos enable row level security;
revoke all on public.social_videos from anon, authenticated;

-- Public, because Instagram, Facebook and the rest fetch the video from its address.
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('social-videos', 'social-videos', true, 104857600, array['video/mp4'])
on conflict (id) do nothing;
