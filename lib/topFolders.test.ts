import { readdirSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { TOP_FOLDERS, isUnknownAddress } from "@/lib/topFolders";

describe("page addresses", () => {
  it("lists every page folder of the app", () => {
    const folders = readdirSync("app", { withFileTypes: true }).filter((f) => f.isDirectory() && f.name !== "api" && !f.name.startsWith("["));
    expect(folders.map((f) => f.name).filter((name) => !TOP_FOLDERS.includes(name))).toEqual([]);
  });

  it("tells a language from an unknown word", () => {
    expect([isUnknownAddress("/xyz"), isUnknownAddress("/xyz/about")]).toEqual([true, true]);
    expect([isUnknownAddress("/"), isUnknownAddress("/en"), isUnknownAddress("/ru/about"), isUnknownAddress("/quote/abc")]).toEqual([false, false, false, false]);
  });
});
