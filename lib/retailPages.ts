import type { CategoryPage } from "@/lib/supabase/types";

/** Pages for shop owners under /sourcing. A published row with the same address in the admin replaces one of these. */
const page = (slug: string, name: string, tagline: string, intro: string, highlights: string[], extra: { q: string; a: string }): CategoryPage => ({
  id: slug,
  slug,
  locale: "en",
  name,
  tagline,
  intro,
  highlights,
  faq: [
    extra,
    { q: "Do you check the goods before they ship?", a: "Yes, we can inspect before shipment and share what we find, so you can decide before the goods leave." },
    { q: "How do I get a price?", a: "Send the form on this page or message us on WhatsApp with the product, the quantity and your country. We reply within 24 hours." },
  ],
  status: "published",
  published_at: "2027-01-04",
  created_at: "2027-01-04",
  updated_at: "2027-01-04",
});

const SHARED = ["Finding and vetting factories", "Sample sourcing and comparison", "Pre-shipment inspection", "Consolidated shipping from China and Hong Kong"];

const PAGES: CategoryPage[] = [
  page(
    "phone-accessories",
    "Phone accessories",
    "For shops that sell cases, chargers, cables and audio accessories.",
    "Tell us which phone accessories your shop sells and we look for factories in China and Hong Kong that make them, arrange samples and handle inspection and shipping.",
    ["Cases, screen protectors and holders", "Chargers, cables and power banks", "Earphones and other audio accessories", ...SHARED],
    { q: "Can I mix several accessory types in one order?", a: "Ask us. We can collect goods from more than one factory and ship them together; each factory sets its own minimum quantity." }
  ),
  page(
    "computer-accessories",
    "Computer accessories",
    "For computer shops and office suppliers.",
    "Tell us which computer accessories you stock and we look for factories in China and Hong Kong that make them, arrange samples and handle inspection and shipping.",
    ["Keyboards, mice and mouse pads", "Hubs, adapters and cables", "Stands, webcams and speakers", ...SHARED],
    { q: "Can you match a keyboard layout or plug type for my country?", a: "Tell us the layout or plug you need. We confirm with the factory before you order." }
  ),
  page(
    "gaming-accessories",
    "Gaming accessories",
    "For game shops and computer retailers.",
    "Tell us which gaming accessories your customers ask for and we look for factories in China and Hong Kong that make them, arrange samples and handle inspection and shipping.",
    ["Headsets, controllers and gaming mice", "Mechanical keyboards and desk mats", "Chargers, stands and carry cases", ...SHARED],
    { q: "Can you supply branded gaming products?", a: "We do not supply copies of brands. We can look for unbranded goods, or goods with your own logo where the factory offers it." }
  ),
  page(
    "gadgets",
    "Gadgets",
    "For gift shops, electronics shops and online sellers.",
    "Show us a gadget by link or photo and we look for factories in China and Hong Kong that make it, arrange samples and handle inspection and shipping.",
    ["Smart home and everyday electronic gadgets", "Wearables and small gift electronics", "Items you show us by photo", ...SHARED],
    { q: "What if I only have a photo of the product?", a: "Attach it to the form. We use it to look for factories that make the same or a similar item." }
  ),
];

export const retailSlugs = PAGES.map((p) => p.slug);
export const retailPage = (slug: string): CategoryPage | null => PAGES.find((p) => p.slug === slug) ?? null;
export const retailPagesList = () => PAGES;
export const retailMessage = (slug: string): string | null => {
  const found = retailPage(slug);
  return found ? `Hi! I have a shop and want a quote for ${found.name.toLowerCase()}.` : null;
};
