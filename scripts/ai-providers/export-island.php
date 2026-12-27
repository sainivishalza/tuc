<?php
// Run inside The Unique Island's Laravel folder. Writes the saved AI services, keys included, to a pipe only, never to the screen.
if (function_exists('stream_isatty') && stream_isatty(STDOUT)) { fwrite(STDERR, "Refusing to print keys on screen: pipe this into import.mjs.\n"); exit(1); }
require getcwd().'/vendor/autoload.php';
$app = require getcwd().'/bootstrap/app.php';
$app->make(Illuminate\Contracts\Console\Kernel::class)->bootstrap();
$providers = App\Models\AiProvider::orderBy('sort')->get()->map(fn ($p) => [
    'name' => $p->name, 'base_url' => $p->base_url, 'model' => $p->model, 'api_key' => (string) $p->api_key,
    'is_active' => (bool) $p->is_active, 'chat_only' => (bool) $p->chat_only, 'sort' => (int) $p->sort,
])->all();
$search = app(App\Settings\OutreachSettings::class);
echo json_encode([
    'providers' => $providers,
    // The finder here speaks to Serper only.
    'search_api_key' => $search->search_provider === 'serper' ? (string) $search->search_api_key : '',
]);
