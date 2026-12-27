-- 2-step login for the admin. Empty means off. To recover a lost phone, set this back to null here in Supabase.
alter table public.platform_settings add column if not exists admin_totp_secret text;
