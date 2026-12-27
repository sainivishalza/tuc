import { describe, it, expect } from "vitest";
import { getDictionary, locales } from "@/lib/i18n";
import { LEGAL } from "@/lib/legal";
import { CHECKS } from "@/lib/supplierChecks";
import { formText } from "@/lib/formText";
import { chatText } from "@/lib/chatText";

type Tree = { [key: string]: Tree } | string | Tree[];
const flat = (node: Tree, path = ""): [string, string][] => (typeof node === "string" ? [[path, node]] : Object.entries(node).flatMap(([k, v]) => flat(v as Tree, `${path}.${k}`)));
const marks = (text: string) => (text.match(/\{\w+\}/g) ?? []).sort().join();

describe("languages", () => {
  it("have the same texts and the same places to fill in", async () => {
    const en = new Map(flat((await getDictionary("en")) as unknown as Tree));
    for (const locale of locales) {
      const other = new Map(flat((await getDictionary(locale)) as unknown as Tree));
      expect([...other.keys()].sort(), locale).toEqual([...en.keys()].sort());
      for (const [key, text] of en) expect(marks(other.get(key)!), `${locale}${key}`).toBe(marks(text));
    }
  });
  it("have every legal section and supplier check", () => {
    for (const locale of locales) {
      expect(LEGAL[locale].privacy.sections).toHaveLength(LEGAL.en.privacy.sections.length);
      expect(LEGAL[locale].terms.sections).toHaveLength(LEGAL.en.terms.sections.length);
      for (const check of Object.values(CHECKS)) expect(check[locale]).toBeTruthy();
    }
  });
});

describe("form and chat texts", () => {
  it("translate, and fall back to English", () => {
    expect(formText("hi")("Back")).toBe("पीछे");
    expect(formText("en")("Back")).toBe("Back");
    expect(formText("ar")("Not in the list")).toBe("Not in the list");
    expect(chatText("ar")("Send")).toBe("إرسال");
  });
});
