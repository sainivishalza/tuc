-- Serper (google.serper.dev) key for the supplier and client finder. Server only, like the AI key.
alter table public.platform_settings add column if not exists search_api_key text;
