/** The names the site's forms record when they are sent. */
export const FORM_EVENTS = ["Quote form", "Sourcing Request Submit", "Bulk Quote Submit", "Quote Wizard Submit"];

export function enquiriesByPage(events: { path: string; cta_id: string | null }[]): { path: string; forms: number; whatsapp: number }[] {
  const pages = new Map<string, { path: string; forms: number; whatsapp: number }>();
  for (const { path, cta_id } of events) {
    const kind = cta_id === "WhatsApp" ? "whatsapp" : cta_id && FORM_EVENTS.includes(cta_id) ? "forms" : null;
    if (!kind) continue;
    const row = pages.get(path) ?? { path, forms: 0, whatsapp: 0 };
    row[kind]++;
    pages.set(path, row);
  }
  return [...pages.values()].sort((a, b) => b.forms + b.whatsapp - (a.forms + a.whatsapp));
}
