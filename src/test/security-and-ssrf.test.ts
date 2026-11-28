import { beforeEach, describe, expect, it } from "vitest";

import { checkRateLimit, resetRateLimitsForTest } from "@/lib/rate-limit.server";
import {
  assertSafePublicUrl,
  isPrivateOrReservedIp,
  validatePublicUrlSyntax,
} from "@/lib/ssrf.server";

describe("SSRF protection", () => {
  it.each([
    "127.0.0.1",
    "10.0.0.1",
    "172.16.5.10",
    "192.168.1.1",
    "169.254.169.254",
    "100.64.0.1",
    "0.0.0.0",
    "224.0.0.1",
    "::1",
    "::",
    "fc00::1",
    "fe80::1",
    "::ffff:127.0.0.1",
    "::ffff:169.254.169.254",
  ])("blocks private or reserved IP %s", (ip) => {
    expect(isPrivateOrReservedIp(ip)).toBe(true);
  });

  it("allows valid public IPs", () => {
    expect(isPrivateOrReservedIp("93.184.216.34")).toBe(false);
    expect(isPrivateOrReservedIp("8.8.8.8")).toBe(false);
  });

  it.each([
    "http://localhost:3000",
    "http://127.0.0.1/admin",
    "http://169.254.169.254/latest/meta-data/",
    "http://metadata.google.internal/",
    "http://service.local/",
    "file:///etc/passwd",
    "ftp://example.com",
    "https://user:pass@example.com",
  ])("rejects unsafe URL %s", (url) => {
    expect(() => validatePublicUrlSyntax(url)).toThrow();
  });

  it("blocks domains whose DNS resolves to a private IP", async () => {
    await expect(
      assertSafePublicUrl("https://evil.example.com", async () => [{ address: "127.0.0.1" }]),
    ).rejects.toThrow(/SSRF/);
  });

  it("allows domains whose DNS resolves to a public IP", async () => {
    const parsed = await assertSafePublicUrl("https://konnexy.com.br", async () => [
      { address: "93.184.216.34" },
    ]);
    expect(parsed.hostname).toBe("konnexy.com.br");
  });
});

describe("Rate limiting", () => {
  beforeEach(() => {
    resetRateLimitsForTest();
  });

  it("enforces request caps and resets after the window", () => {
    const t0 = 1_000_000;
    expect(checkRateLimit("org-a:places", 2, 10_000, t0).remaining).toBe(1);
    expect(checkRateLimit("org-a:places", 2, 10_000, t0 + 100).remaining).toBe(0);
    expect(() => checkRateLimit("org-a:places", 2, 10_000, t0 + 200)).toThrow(
      /Limite de requisições/,
    );
    // Window elapsed
    expect(checkRateLimit("org-a:places", 2, 10_000, t0 + 10_001).remaining).toBe(1);
  });
});
