/** A copy of the business tables as one JSON file. Passwords, keys and tokens are left out, and so is the inbox settings table. */
export const BACKUP_TABLES = [
  "admin_clients", "tasks", "product_questions", "social_posts", "supplier_agreements", "photo_prints", "inspections", "deal_messages", "call_requests", "quote_drafts", "admin_log", "reply_templates", "sample_orders", "supplier_checks", "product_alerts", "admin_staff", "agent_items", "ai_providers", "blog_posts", "carriers", "case_studies", "category_pages", "chat_messages", "client_notes", "clients",
  "email_campaigns", "email_campaign_recipients", "email_prospects", "email_templates", "email_unsubscribes", "email_send_settings", "glossary_terms", "inbox_messages", "inquiries",
  "newsletter_subscribers", "platform_settings", "quote_requests", "shipments", "shipment_events", "shipping_routes", "site_redirects", "site_theme", "sourcing_categories",
  "sourcing_requests", "sourcing_request_interests", "sourcing_request_pushes", "supplier_categories", "supplier_messages", "supplier_offers", "company_inquiries", "search_terms", "quote_responses", "referral_codes", "referrals", "supplier_products", "supplier_reviews", "suppliers", "testimonials", "ledger_entries", "projects", "milestones", "work_items", "brand_notes", "site_faqs", "inbox_threads", "launch_packages", "meta_leads",
];

export function withoutSecrets<T extends Record<string, unknown>>(row: T): Partial<T> {
  return Object.fromEntries(Object.entries(row).filter(([key]) => !/password|secret|token|api_key|_hash$/i.test(key))) as Partial<T>;
}
