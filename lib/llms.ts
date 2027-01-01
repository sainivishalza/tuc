import { SITE, OFFICES } from "@/lib/organizationSchema";

export type LlmsLink = { title: string; path: string; note?: string };

export function llmsText(sections: [heading: string, links: LlmsLink[]][]): string {
  const line = (l: LlmsLink) => `- [${l.title}](${SITE}${l.path})${l.note ? `: ${l.note.replace(/\s+/g, " ").trim()}` : ""}`;
  return [
    "# The Unique Choice",
    "",
    "> Sourcing agent connecting international buyers with verified factories and suppliers in China & Hong Kong — sourcing, factory inspection, secure payments, and door-to-door shipping.",
    "",
    "## About",
    "",
    "- Founder: Vishal Saini",
    "- Services: supplier sourcing, factory inspection, verified suppliers, secure payment handling, product inspection before shipping, door-to-door freight, and small-parcel shipping",
    `- Offices: ${OFFICES.map((o) => `${o.address.addressLocality} (${o.address.addressCountry})`).join(", ")}`,
    `- Contact: WhatsApp/phone ${OFFICES[0].telephone}, email hello@theuniquechoice.com`,
    ...sections.filter(([, links]) => links.length).flatMap(([heading, links]) => ["", `## ${heading}`, "", ...links.map(line)]),
    "",
    "## Social",
    "",
    "- Facebook: https://www.facebook.com/choicetheunique",
    "- Instagram: https://www.instagram.com/choicetheunique",
    "",
  ].join("\n");
}
