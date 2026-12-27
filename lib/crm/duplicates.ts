/** Clients who look like one person under two email addresses. A person decides; nothing merges by itself. */
export interface ClientRow {
  email: string;
  name: string;
  whatsapp: string | null;
  quote_count: number;
}

const digits = (value: string | null) => (value ?? "").replace(/\D/g, "").slice(-9);
const plain = (value: string) => value.toLowerCase().replace(/[^\p{L}\p{N}]+/gu, " ").trim();

export function findDuplicates<T extends ClientRow>(clients: T[]): { a: T; b: T; why: string }[] {
  const pairs: { a: T; b: T; why: string }[] = [];
  clients.forEach((a, i) => {
    for (const b of clients.slice(i + 1)) {
      const phone = digits(a.whatsapp);
      const why = phone.length === 9 && phone === digits(b.whatsapp) ? "Same WhatsApp number" : plain(a.name).includes(" ") && plain(a.name) === plain(b.name) ? "Same full name" : "";
      if (why) pairs.push({ a, b, why });
    }
  });
  return pairs;
}
