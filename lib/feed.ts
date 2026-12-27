export interface FeedItem {
  id: string;
  title: string;
  description: string | null;
  created_at: string;
}

const xml = (text: string) => text.replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f]/g, "").replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");

export function productFeed(products: FeedItem[]): string {
  const items = products.map((p) => {
    const link = `https://theuniquechoice.com/en/products/${p.id}`;
    return `<item><title>${xml(p.title)}</title><link>${link}</link><guid>${link}</guid><pubDate>${new Date(p.created_at).toUTCString()}</pubDate><description>${xml((p.description ?? "").slice(0, 500))}</description></item>`;
  });
  return `<?xml version="1.0" encoding="UTF-8"?>\n<rss version="2.0"><channel><title>The Unique Choice: new products</title><link>https://theuniquechoice.com/en/products</link><description>New products from suppliers on The Unique Choice.</description>${items.join("")}</channel></rss>`;
}
