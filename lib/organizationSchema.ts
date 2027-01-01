/**
 * Single source of truth for the business's structured-data identity (name, address, phone, founder, profiles).
 * One Organization, and one LocalBusiness for each office. The addresses are the ones on the Contact page.
 */
export const SITE = "https://theuniquechoice.com";
const ORG_ID = `${SITE}/#organization`;
const NAME = "The Unique Choice";
const LOGO = `${SITE}/branding/logo-full.png`;
const EMAIL = "hello@theuniquechoice.com";
const SOCIAL = ["https://www.facebook.com/choicetheunique", "https://www.instagram.com/choicetheunique"];

export const OFFICES = [
  { code: "IN", telephone: "+91 98967 39100", address: { streetAddress: "Shop No 2, New Karnal Road, Behind Jat Ground", addressLocality: "Kaithal", addressRegion: "Haryana", addressCountry: "IN" } },
  { code: "HK", legalName: "THE UNIQUE CHOICE GLOBAL LIMITED", telephone: "+852 5344 0344", address: { streetAddress: "Flat/Rm S10, 2/F, Sincere Podium, 83 Argyle Street, Mongkok", addressLocality: "Kowloon", addressCountry: "HK" } },
  { code: "CN", legalName: "广州优妮乔斯进出口有限公司", telephone: "+86 178 7676 3143", address: { streetAddress: "Room B26 (Rooms 2001, 2003, 2005, 2007, 2009, 2011, 2015 & 2016), No. 713 Dongfeng East Road & No. 83 Nonglinxia Road, Yuexiu District", addressLocality: "Guangzhou", addressCountry: "CN" } },
  { code: "ZA", telephone: "+27 64 391 5941", address: { streetAddress: "Fourth Floor, Rama House, 202 Dr Yusuf Dadoo Street", addressLocality: "Durban", addressRegion: "KwaZulu-Natal", postalCode: "4001", addressCountry: "ZA" } },
];

/** What only the server knows: the countries that have a shipping page, and the logo and profile links set in Admin. */
export type OrgExtras = { logo?: string | null; sameAs?: string[]; areaServed?: string[] };

export function getOrganizationJsonLd(description: string, extras: OrgExtras = {}) {
  return {
    "@context": "https://schema.org",
    "@type": "Organization",
    "@id": ORG_ID,
    name: NAME,
    description,
    url: SITE,
    logo: extras.logo || LOGO,
    email: EMAIL,
    telephone: OFFICES[0].telephone,
    ...(extras.areaServed?.length ? { areaServed: extras.areaServed } : {}),
    contactPoint: OFFICES.map((o) => ({ "@type": "ContactPoint", telephone: o.telephone, contactType: "customer service", areaServed: o.code })),
    sameAs: [...new Set([...SOCIAL, ...(extras.sameAs ?? [])])],
    founder: { "@type": "Person", name: "Vishal Saini", jobTitle: "Founder" },
  };
}

export function getEntityJsonLd(description: string, extras: OrgExtras = {}) {
  const { "@context": context, ...organization } = getOrganizationJsonLd(description, extras);
  return {
    "@context": context,
    "@graph": [
      organization,
      ...OFFICES.map((o) => ({
        "@type": "LocalBusiness",
        "@id": `${SITE}/#office-${o.code.toLowerCase()}`,
        name: NAME,
        ...("legalName" in o ? { legalName: o.legalName } : {}),
        url: `${SITE}/en/contact`,
        image: extras.logo || LOGO,
        email: EMAIL,
        telephone: o.telephone,
        address: { "@type": "PostalAddress", ...o.address },
        parentOrganization: { "@id": ORG_ID },
      })),
    ],
  };
}

export function getWebsiteJsonLd() {
  return { "@context": "https://schema.org", "@type": "WebSite", "@id": `${SITE}/#website`, name: NAME, alternateName: ["Unique Choice", "TheUniqueChoice", "theuniquechoice.com"], url: SITE, publisher: { "@id": ORG_ID } };
}
