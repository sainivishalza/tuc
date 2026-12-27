import { locales } from "@/lib/i18n";

const UUID = /^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i;

/** Takes only the known fields, each cut to a sensible length. */
export function readEvent(input: Record<string, unknown> | null): { table: "analytics_events" | "inquiries"; row: Record<string, unknown> } | null {
  if (!input) return null;
  const text = (key: string, max: number) => (typeof input[key] === "string" && (input[key] as string).trim() ? (input[key] as string).trim().slice(0, max) : null);
  const path = text("path", 300);
  if (!path?.startsWith("/")) return null;
  const first = path.split("/")[1];
  const locale = (locales as readonly string[]).includes(first) ? first : null;
  const session_id = text("session_id", 64);
  if (input.kind === "inquiry") {
    const entity_type = input.entity_type === "product" || input.entity_type === "supplier" ? input.entity_type : null;
    const entity_id = text("entity_id", 36);
    const supplier_id = text("supplier_id", 36);
    if (!entity_type || !entity_id || !UUID.test(entity_id) || !supplier_id || !UUID.test(supplier_id)) return null;
    return { table: "inquiries", row: { entity_type, entity_id, supplier_id, supplier_company_name: text("supplier_company_name", 150) ?? "", product_title: text("product_title", 200), channel: "whatsapp", locale, path, session_id } };
  }
  if (input.event_type !== "pageview" && input.event_type !== "cta_click") return null;
  return { table: "analytics_events", row: { event_type: input.event_type, path, locale, cta_id: text("cta_id", 100), session_id, referrer: text("referrer", 300), utm_source: text("utm_source", 100), utm_medium: text("utm_medium", 100), utm_campaign: text("utm_campaign", 100) } };
}
