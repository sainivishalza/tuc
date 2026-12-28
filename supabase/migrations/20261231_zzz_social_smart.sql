-- The social agent's judgement and alerts: opening lines and their scores, risky claims held for the owner, rewrites of
-- turned-down drafts, music and cover pictures for videos, the WhatsApp Approve button, alerts, and posting on X.
alter table public.social_posts add column if not exists hook text not null default '';
alter table public.social_posts add column if not exists hook_score integer not null default 0;
alter table public.social_posts add column if not exists risk text not null default '';
alter table public.social_posts add column if not exists rewrite_of uuid references public.social_posts(id) on delete set null;
alter table public.social_posts add column if not exists rewritten boolean not null default false;
alter table public.social_posts add column if not exists cover_url text not null default '';
alter table public.social_posts add column if not exists viral_notified boolean not null default false;
alter table public.social_videos add column if not exists cover_url text not null default '';
alter table public.social_comments add column if not exists alerted boolean not null default false;

alter table public.social_settings add column if not exists music text not null default 'none';
alter table public.social_settings drop constraint if exists social_settings_music_check;
alter table public.social_settings add constraint social_settings_music_check check (music in ('none', 'soft', 'bright', 'own'));
alter table public.social_settings add column if not exists music_url text not null default '';
alter table public.social_settings add column if not exists wa_approve_on boolean not null default false;
alter table public.social_settings add column if not exists rewrite_on boolean not null default false;
alter table public.social_settings add column if not exists alerts_on boolean not null default false;
alter table public.social_settings add column if not exists alert_template text not null default '';
alter table public.social_settings add column if not exists viral_views integer not null default 1000;
alter table public.social_settings add column if not exists x_client_id text not null default '';
alter table public.social_settings add column if not exists x_client_secret text not null default '';
alter table public.social_settings add column if not exists x_token text not null default '';
alter table public.social_settings add column if not exists x_refresh_token text not null default '';
