/**
 * Single source of truth for the business's structured-data identity
 * (NAP + founder + social links). Reused across every page that emits
 * Organization/LocalBusiness JSON-LD so the entity data can never
 * drift out of sync between pages.
 */
export function getOrganizationJsonLd(description: string) {
  return {
    "@context": "https://schema.org",
    "@type": "LocalBusiness",
    name: "The Unique Choice",
    description,
    url: "https://theuniquechoice.com",
    email: "hello@theuniquechoice.com",
    telephone: "+91 98967 39100",
    areaServed: ["Hong Kong", "India", "South Africa"],
    address: [
      {
        "@type": "PostalAddress",
        streetAddress: "Shop No 2, New Karnal Road, Behind Jat Ground",
        addressLocality: "Kaithal",
        addressRegion: "Haryana",
        addressCountry: "IN",
      },
      {
        "@type": "PostalAddress",
        streetAddress:
          "Flat/Rm S10, 2/F, Sincere Podium, 83 Argyle Street, Mongkok",
        addressLocality: "Kowloon",
        addressCountry: "HK",
      },
      {
        "@type": "PostalAddress",
        streetAddress:
          "Room B26 (Units 2001-2016), No. 713 Dongfeng East Road & No. 83 Nonglinxia Road, Yuexiu District",
        addressLocality: "Guangzhou",
        addressCountry: "CN",
      },
      {
        "@type": "PostalAddress",
        streetAddress: "Fourth Floor, Rama House, 202 Dr Yusuf Dadoo Street",
        addressLocality: "Durban",
        addressRegion: "KwaZulu-Natal",
        postalCode: "4001",
        addressCountry: "ZA",
      },
    ],
    contactPoint: [
      {
        "@type": "ContactPoint",
        telephone: "+91 98967 39100",
        contactType: "customer service",
        areaServed: "IN",
      },
      {
        "@type": "ContactPoint",
        telephone: "+27 64 391 5941",
        contactType: "customer service",
        areaServed: "ZA",
      },
      {
        "@type": "ContactPoint",
        telephone: "+86 178 7676 3143",
        contactType: "customer service",
        areaServed: "CN",
      },
      {
        "@type": "ContactPoint",
        telephone: "+852 5344 0344",
        contactType: "customer service",
        areaServed: "HK",
      },
    ],
    sameAs: [
      "https://www.facebook.com/choicetheunique",
      "https://www.instagram.com/choicetheunique",
    ],
    founder: {
      "@type": "Person",
      name: "Vishal Saini",
      jobTitle: "Founder",
    },
  };
}
