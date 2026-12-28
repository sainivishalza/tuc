// Addresses from the old website that Google still asks for. Each goes to the page that now covers the same thing.
// Pages with no counterpart (old job adverts) are left out on purpose: a plain 404 is the honest answer for them.

const OLD_LANGUAGE = ":lang(fr|de|es|nl|cs_CZ)";

const PAGES = [
  ["/services.html", "/en/sourcing"],
  ["/services/ffe-procurement.html", "/en/sourcing"],
  ["/loose-furniture.html", "/en/products"],
  ["/outdoor-furniture.html", "/en/products"],
  ["/railings.html", "/en/sourcing/building-materials"],
  ["/louvers.html", "/en/sourcing/building-materials"],
  ["/architectural-lights.html", "/en/sourcing/building-materials"],
  ["/ceiling-finishes.html", "/en/sourcing/building-materials"],
  ["/wall-floor-ceiling-finishes.html", "/en/sourcing/building-materials"],
  ["/guest-room-amenities.html", "/en/sourcing/home-kitchen"],
  ["/crockery-and-tableware.html", "/en/sourcing/home-kitchen"],
  ["/kitchen-equipment.html", "/en/sourcing/home-kitchen"],
  ["/rfq.html", "/en/bulk-quote"],
  ["/terms-and-conditions.html", "/en/terms"],
  ["/o2-beach-club-spa-extension.html", "/en/case-studies"],
  ["/fort-young-hotel-fort-block.html", "/en/case-studies"],
  ["/shop/quality-inspection-pre-shipment-check-psc-14.html", "/en/blog/what-a-pre-shipment-inspection-actually-checks"],
  ["/shop/digital-factory-audit-11.html", "/en/sourcing"],
  ["/blog/:section/:post(.*inco.*\\.html)", "/en/blog/incoterms-explained-fob-vs-cif-vs-exw"],
  ["/blog/:section/ordering-stone-floorings-in-china-70.html", "/en/sourcing/building-materials"],
];

export const oldSiteRedirects = [
  ...PAGES.flatMap(([source, destination]) => [
    { source, destination, permanent: true },
    { source: `/${OLD_LANGUAGE}${source}`, destination, permanent: true },
  ]),
  { source: "/fr.html", destination: "/en", permanent: true },
  { source: "/index.html", destination: "/en", permanent: true },
  { source: "/index.html/products", destination: "/en/products", permanent: true },
];
