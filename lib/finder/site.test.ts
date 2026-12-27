import { describe, it, expect } from "vitest";
import { domainOf, pickEmail, privateAddress, robotsAllows, skipped } from "@/lib/finder/site";

describe("company finder", () => {
  it("never reads platforms, government sites or addresses inside a network", () => {
    for (const domain of ["facebook.com", "m.facebook.com", "trade.gov.cn", "10.0.0.1", "printer.local", "localhost", ""]) expect(skipped(domain), domain).toBe(true);
    expect(skipped("acme-lamps.com")).toBe(false);
    for (const ip of ["127.0.0.1", "10.1.2.3", "172.20.0.1", "192.168.1.1", "169.254.1.1", "::1", "fd00::1", "::ffff:127.0.0.1"]) expect(privateAddress(ip), ip).toBe(true);
    expect(privateAddress("93.184.216.34")).toBe(false);
    expect(domainOf("ftp://x.com")).toBe("");
    expect(domainOf("https://www.Acme.com/a")).toBe("acme.com");
  });

  it("follows robots.txt", () => {
    const robots = "User-agent: Googlebot\nDisallow: /\n\nUser-agent: *\nDisallow: /contact\nAllow: /contact-us\n";
    expect(robotsAllows(robots, "/")).toBe(true);
    expect(robotsAllows(robots, "/contact")).toBe(false);
    expect(robotsAllows(robots, "/contact-us")).toBe(true);
    expect(robotsAllows("User-agent: *\nDisallow: /", "/")).toBe(false);
  });

  it("prefers the company's own contact address", () => {
    expect(pickEmail("x@gmail.com joe@acme.com logo@2x.png sales [at] acme.com", "acme.com")).toBe("sales@acme.com");
    expect(pickEmail("no address here", "acme.com")).toBeNull();
  });
});
