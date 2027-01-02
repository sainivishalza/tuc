# SEO changes

- "Questions buyers ask" links on the English sourcing and shipping pages; company registration answer on About.
- Admin, Shipments: Google and Trustpilot review links, empty by default, added to the review request only when set.

- Counters keep the real number until they scroll into view.
- Footer shows the four office addresses and phones (before, the street addresses were only in hidden data and on the security page).

## Batch 1 (branch seo-batch-1, not deployed yet)

Run `supabase/migrations/20270106_seo_batch.sql` **before** deploying.

- Home FAQ, Services, contact block and reviews are in the server's HTML. The FAQ uses native open/close.
- Structured data: WebSite on the home page; one Organization and one LocalBusiness per office.
- Sitemap dates come from each row's real last change. Pages without one have no date.
- "Updated on" on sourcing and shipping pages, and on articles changed more than a day after publishing.
- New English titles for home, sourcing, about, contact and the retailer pages. Headings unchanged.
- Traffic source "AI assistant". Optional "How did you hear about us?" on the quote forms.
- Published blog, sourcing and shipping pages are sent to IndexNow automatically (live site only).
- After a deploy restarts the site, only new or changed sitemap addresses are sent to IndexNow. The first run just saves the list. The button in Admin, System stays.
- `www.theuniquechoice.com` redirects (308) to `theuniquechoice.com`, path and query kept.
- `/llms.txt` is built from published pages.
- Related pages under articles. Shipment days on a country page, only from five finished deliveries.
- Admin, Search and SEO: Bing code, profile links, page facts, YouTube video, Search Console (off).

## 2027-01-02 Answer blocks
- Shipping and Products answer the question people search under its own heading, in two sentences, with the same text as FAQPage markup: which countries we ship to (from the published route guides) and what a sourcing agent costs and how it works (from the site's own price list and steps). In all five languages.
- The shipping description names the destinations.
- Admin, Website, Answer blocks: questions per page and language. The weekly Search Console read suggests searches with few clicks there, switched off until the owner checks the answer.
