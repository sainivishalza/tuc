/** Reads a plain sentence such as "led lamps under $5 in stock with a sample" into filters and the words left over. */
export interface SearchQuery {
  words: string[];
  maxPrice: number | null;
  inStock: boolean;
  sample: boolean;
  custom: boolean;
}

const PRICE = [
  /(?:under|below|less than|cheaper than|up to|max(?:imum)?|within|дешевле|до|не дороже|से कम|तक|أقل من|حتى|低于|不超过|少于)\s*(?:us)?[$¥₽]?\s*(\d+(?:[.,]\d+)?)\s*(?:usd|dollars?|\$|долларов|доллара|डॉलर|دولار(?:ات)?|美元)?/iu,
  /(?:us)?\$?\s*(\d+(?:[.,]\d+)?)\s*(?:usd|dollars?|\$|डॉलर|美元)?\s*(?:से कम|तक|以下|以内)/iu,
];
const IN_STOCK = /in stock|ready to ship|в наличии|स्टॉक में|متوفر(?:ة)?|现货|有货/iu;
const SAMPLE = /\b(?:with |free )?(?:a )?samples?\b|образ(?:ец|цы|цом)|सैंपल|नमून[ाे]|عين(?:ة|ات)|样品/iu;
const CUSTOM = /\b(?:customi[sz](?:able|ed)|custom|oem|odm|with (?:my|our) logo)\b|с логотипом|定制/iu;
const FILLER = new Set(["the", "and", "for", "with", "from", "need", "want", "looking", "buy", "find", "show", "me", "please", "some", "any", "cheap", "price", "that", "are", "is", "in", "of", "a", "an", "to", "my", "i", "we", "our", "can", "you", "have", "supplier", "suppliers", "нужны", "нужен", "ищу", "для", "и", "с"]);

const root = (word: string) => (/^[a-z]{4,}s$/.test(word) && !word.endsWith("ss") ? word.slice(0, -1) : word);

export function readSearch(text: string): SearchQuery {
  let rest = ` ${text.toLowerCase().slice(0, 200)} `;
  let maxPrice: number | null = null;
  for (const pattern of PRICE) {
    const found: RegExpMatchArray | null = maxPrice === null ? rest.match(pattern) : null;
    if (!found) continue;
    maxPrice = Number(found[1].replace(",", "."));
    rest = rest.replace(found[0], " ");
  }
  const take = (pattern: RegExp) => {
    const has = pattern.test(rest);
    if (has) rest = rest.replace(new RegExp(pattern.source, "giu"), " ");
    return has;
  };
  const inStock = take(IN_STOCK);
  const sample = take(SAMPLE);
  const custom = take(CUSTOM);
  const words = [...new Set(rest.split(/[^\p{L}\p{N}\p{M}]+/u).filter((w) => w && !FILLER.has(w)).map(root))];
  return { words, maxPrice, inStock, sample, custom };
}

export interface Searchable {
  title: string;
  description: string | null;
  category_name: string | null;
  stock_status: string;
  sample_available: boolean;
  customizable: boolean;
  price_tiers: { price: number }[];
}

/** The typed text as it stands always counts too, so a product really called "Sample box" is still found. */
export function matchesSearch(product: Searchable, text: string): boolean {
  const typed = text.trim().toLowerCase();
  if (!typed) return true;
  const facts = `${product.title} ${product.description ?? ""} ${product.category_name ?? ""}`.toLowerCase();
  if (facts.includes(typed)) return true;
  const q = readSearch(typed);
  if (q.maxPrice !== null && !product.price_tiers.some((t) => t.price <= q.maxPrice!)) return false;
  if (q.inStock && product.stock_status !== "in_stock") return false;
  if (q.sample && !product.sample_available) return false;
  if (q.custom && !product.customizable) return false;
  return q.words.every((w) => facts.includes(w));
}
