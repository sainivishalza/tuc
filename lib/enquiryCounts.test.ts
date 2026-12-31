import { expect, it } from "vitest";
import { enquiriesByPage } from "@/lib/enquiryCounts";

it("counts form sends and WhatsApp presses for each page and ignores other clicks", () => {
  const rows = enquiriesByPage([
    { path: "/en", cta_id: "WhatsApp" },
    { path: "/en/shipping/canada", cta_id: "Quote form" },
    { path: "/en/shipping/canada", cta_id: "WhatsApp" },
    { path: "/en", cta_id: "Contact CTA" },
    { path: "/en", cta_id: null },
  ]);
  expect(rows).toEqual([
    { path: "/en/shipping/canada", forms: 1, whatsapp: 1 },
    { path: "/en", forms: 0, whatsapp: 1 },
  ]);
});
