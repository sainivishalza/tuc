/** Features the owner chooses to use, most of them because they write to people or post outside. Each stays off until the owner switches it on in Admin, Switches. */
export const FLAGS = {
  alerts: { title: "Product alerts", text: "Visitors can ask for an email when a new product matches their search or a price drops. They confirm their address first." },
  hotBuyers: { title: "Hot buyer emails to you", text: "An email to your own lead address when a ready buyer writes or opens their quote. A task is made in any case." },
  followUpEmails: { title: "Follow-up emails to customers", text: "One check-in email to a customer whose request has had no answer for three days." },
  reviewConfirm: { title: "Confirm review email addresses", text: "After a supplier review is sent, one email asks the writer to confirm the address." },
  formReminder: { title: "Quote form reminder", text: "Visitors who start the quote form can tick a box to get one reminder if they do not finish it." },
  whatsappUpdates: { title: "WhatsApp shipment updates", text: "Clients who ask for it in their portal also get status changes on WhatsApp. Needs the WhatsApp token and an approved template in Inbox settings." },
  trackingEmails: { title: "Emails about automatic tracking", text: "Clients get one email when new updates come in from DDU56 by themselves. Updates you type yourself always send their email, as before." },
  socialPosts: { title: "Planned social posts", text: "Posts you approved in Social posts go out at their time, only to the places switched on in Social agent: Facebook, Instagram, YouTube, Pinterest, TikTok or LinkedIn." },
  metaLeadAds: { title: "Leads from Meta lead ads", text: "New forms from your Facebook and Instagram lead ads go to your task list. Needs the page token in Inbox settings and the leadgen webhook in your Meta app. Nothing is sent to the person." },
  searchConsole: { title: "Google Search Console", text: "Reads which pages are seen in Google but rarely opened, once a week. It stays idle until you also connect Google in Search and SEO." },
  watermark: { title: "Mark on product photos", text: "New product photos get a small theuniquechoice.com in the corner. Photos already uploaded stay as they are." },
} as const;

export type Flag = keyof typeof FLAGS;

export function isFlag(value: string): value is Flag {
  return Object.hasOwn(FLAGS, value);
}

export function readFlags(value: unknown): Record<Flag, boolean> {
  const saved = (value ?? {}) as Record<string, unknown>;
  return Object.fromEntries(Object.keys(FLAGS).map((key) => [key, saved[key] === true])) as Record<Flag, boolean>;
}
