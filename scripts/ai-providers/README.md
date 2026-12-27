# Copy The Unique Island's AI and search keys here

Run once, after the new database tables exist. Keys pass straight from one site to the other: never shown, never saved to a file.

In PowerShell, from this repository folder:

```powershell
$env:NEXT_PUBLIC_SUPABASE_URL = "<your Supabase URL>"; $env:SUPABASE_SERVICE_ROLE_KEY = Read-Host "Supabase service role key"
Get-Content scripts/ai-providers/export-island.php -Raw | ssh -i $HOME/.ssh/hostinger_theuniqueisland -p 65002 u428186913@153.92.9.121 'cd ~/domains/theuniqueisland.com/laravel && /opt/alt/php85/usr/bin/php' | node scripts/ai-providers/import.mjs
```

Both sites then share the same free daily limits.
