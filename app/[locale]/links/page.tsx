import type { Metadata } from "next";
import { locales, type Locale } from "@/lib/i18n";
import { getSupabaseAdminClient } from "@/lib/supabase/adminClient";
import { readPost } from "@/lib/social";
import { bioItems, bioLink } from "@/lib/bioLinks";
import { whatsappLink } from "@/lib/whatsapp";

/** Fresh every ten minutes, so a new post shows soon after it goes out. */
export const revalidate = 600;

export function generateStaticParams() {
  return locales.map((locale) => ({ locale }));
}

const WORDS = {
  en: { title: "The Unique Choice", tagline: "Sourcing from China and Hong Kong, shipped to your door.", whatsapp: "Ask for a price on WhatsApp", all: "See all products", contact: "Contact us", recent: "From our posts", none: "New products appear here as we post them.", customers: "From our customers" },
  hi: { title: "The Unique Choice", tagline: "चीन और हांगकांग से सामान, आपके दरवाज़े तक।", whatsapp: "WhatsApp पर कीमत पूछें", all: "सभी products देखें", contact: "हमसे बात करें", recent: "हमारे posts से", none: "जैसे ही हम post करेंगे, नए products यहाँ दिखेंगे।", customers: "हमारे customers की photos" },
} as const;

export async function generateMetadata(): Promise<Metadata> {
  return { title: "Links — The Unique Choice", description: WORDS.en.tagline, robots: { index: false, follow: true } };
}

async function postedProducts() {
  const { data } = await getSupabaseAdminClient().from("social_posts").select("*").eq("status", "posted").neq("link", "").order("post_at", { ascending: false }).limit(100);
  return bioItems((data ?? []).map(readPost));
}

/** Customers' own photos, only those the owner ticked as allowed and chose for this page. */
async function customerPhotos() {
  const { data } = await getSupabaseAdminClient().from("social_customer_photos").select("id, image_url, caption, customer_name").eq("permission", true).eq("on_bio", true).order("created_at", { ascending: false }).limit(12);
  return (data ?? []).filter((p) => String(p.image_url).startsWith("https://"));
}

export default async function LinksPage({ params }: { params: Promise<{ locale: Locale }> }) {
  const { locale } = await params;
  const t = locale === "hi" ? WORDS.hi : WORDS.en;
  const items = await postedProducts().catch(() => []);
  const photos = await customerPhotos().catch(() => []);
  const button = "flex min-h-12 w-full items-center justify-center rounded-full px-5 py-3 text-center text-sm font-semibold transition";
  return (
    <main id="main" className="mx-auto flex min-h-screen max-w-md flex-col gap-6 px-4 py-10">
      <header className="text-center">
        <h1 className="font-display text-2xl font-bold tracking-tight">{t.title}</h1>
        <p className="mt-2 text-sm text-muted">{t.tagline}</p>
      </header>
      <nav className="flex flex-col gap-3">
        <a href={whatsappLink("Hi! I saw your post on Instagram and want to ask about a product.")} target="_blank" rel="noopener noreferrer" className={`${button} bg-[#25D366] text-white`}>{t.whatsapp}</a>
        <a href={bioLink(`/${locale}/products`)} className={`${button} border border-border`}>{t.all}</a>
        <a href={bioLink(`/${locale}/contact`)} className={`${button} border border-border`}>{t.contact}</a>
      </nav>
      <section>
        <h2 className="font-display text-lg font-semibold">{t.recent}</h2>
        {items.length === 0 && <p className="mt-2 text-sm text-muted">{t.none}</p>}
        <ul className="mt-3 grid grid-cols-2 gap-3">
          {items.map((item) => (
            <li key={item.key}>
              <a href={item.href} className="block overflow-hidden rounded-2xl border border-border">
                {item.image ? (
                  // eslint-disable-next-line @next/next/no-img-element -- supplier photos come from several hosts
                  <img src={item.image} alt={item.title} loading="lazy" className="aspect-square w-full object-cover" />
                ) : (
                  <span className="block aspect-square w-full bg-black/5" />
                )}
                <span className="block p-2 text-xs font-semibold leading-snug">{item.title}</span>
              </a>
            </li>
          ))}
        </ul>
      </section>
      {photos.length > 0 && (
        <section>
          <h2 className="font-display text-lg font-semibold">{t.customers}</h2>
          <ul className="mt-3 grid grid-cols-3 gap-2">
            {photos.map((p) => (
              <li key={String(p.id)}>
                {/* eslint-disable-next-line @next/next/no-img-element -- photos customers sent, stored with the site */}
                <img src={String(p.image_url)} alt={String(p.caption || p.customer_name || t.customers)} loading="lazy" className="aspect-square w-full rounded-xl object-cover" />
              </li>
            ))}
          </ul>
        </section>
      )}
    </main>
  );
}
