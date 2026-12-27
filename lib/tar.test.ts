import { describe, it, expect } from "vitest";
import { execFileSync } from "node:child_process";
import { mkdtempSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { tarEntry } from "@/lib/tar";

describe("tar", () => {
  it("makes an archive the system tar can read", () => {
    const long = `bucket/${"folder/".repeat(12)}report.pdf`;
    const file = join(mkdtempSync(join(tmpdir(), "tar-")), "a.tar");
    writeFileSync(file, Buffer.concat([tarEntry("bucket/a.txt", Buffer.from("hello")), tarEntry(long, Buffer.alloc(600, 1)), Buffer.alloc(1024)]));
    const list = execFileSync("tar", ["-tf", "a.tar"], { cwd: join(file, ".."), encoding: "utf8" });
    expect(list.split(/\r?\n/).filter(Boolean)).toEqual(["bucket/a.txt", long]);
  });
});
