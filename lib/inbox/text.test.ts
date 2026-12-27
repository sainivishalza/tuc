import { describe, it, expect } from "vitest";
import { cleanBody, preview, splitLinks, timeAgo } from "@/lib/inbox/text";

describe("inbox text", () => {
  it("drops picture addresses, invisible characters and empty lines", () => {
    expect(cleanBody("[https://static.xx.fbcdn.net/rsrc.php/v4/a.png]\r\n\r\n\r\n\r\nHi\u200B  there\u00A0\n [keep this]")).toBe("Hi there\n[keep this]");
  });
  it("shortens links to their real site and keeps the full address behind them", () => {
    expect(splitLinks("See https://www.instagram.com/reel/DhAXFqEATMO/aaaaaaaaaaaaaaa?x=1. Bye")).toEqual([
      { text: "See " },
      { text: "instagram.com/reel/DhAXFqEATMO/aaaaaa…", href: "https://www.instagram.com/reel/DhAXFqEATMO/aaaaaaaaaaaaaaa?x=1" },
      { text: "." },
      { text: " Bye" },
    ]);
    expect(splitLinks("javascript:alert(1)")).toEqual([{ text: "javascript:alert(1)" }]);
  });
  it("makes one line for the list", () => {
    expect(preview("Hello", "[https://a.b/c.png]\nLine one\nLine two")).toBe("Hello: Line one Line two");
    expect(preview("Hello", "[https://a.b/c.png]")).toBe("Hello");
    expect(preview("", "Hi")).toBe("Hi");
    expect(preview("Welcome!", "Welcome! Your mailbox is ready.")).toBe("Welcome! Your mailbox is ready.");
  });
  it("says how long ago", () => {
    const now = new Date("2026-12-27T12:00:00Z").getTime();
    expect(["2026-12-27T11:59:50Z", "2026-12-27T11:01:00Z", "2026-12-27T09:00:00Z", "2026-12-26T11:00:00Z", "2026-12-01T11:00:00Z", "2025-12-01T11:00:00Z"].map((t) => timeAgo(t, now))).toEqual(["Now", "59 min ago", "3 h ago", "Yesterday", "1 Dec", "1 Dec 2025"]);
  });
});
