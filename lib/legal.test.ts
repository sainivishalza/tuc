import { describe, expect, it } from "vitest";
import { LEGAL } from "@/lib/legal";
import { locales } from "@/lib/i18n";

describe("privacy and terms", () => {
  it.each(locales)("%s says as much as the English page", (locale) => {
    for (const kind of ["privacy", "terms"] as const) {
      const shape = (l: (typeof locales)[number]) => LEGAL[l][kind].sections.map((s) => s.points.length);
      expect(shape(locale)).toEqual(shape("en"));
    }
  });
});
