import { describe, expect, it } from "vitest";

import { assertCanEdit, assertSameOrganization, canRoleEdit } from "@/lib/authorization";
import { getIntegrationAvailability, parseServerEnv } from "@/lib/env.server";

describe("Server environment validation", () => {
  it("applies safe defaults when optional variables are unset", () => {
    const env = parseServerEnv({});
    expect(env.NODE_ENV).toBe("development");
    expect(env.APP_URL).toBe("http://localhost:3000");
    expect(env.DATABASE_URL).toBeUndefined();
    expect(env.GOOGLE_PLACES_API_KEY).toBeUndefined();
  });

  it("treats blank strings as undefined", () => {
    const env = parseServerEnv({
      DATABASE_URL: "   ",
      OPENAI_API_KEY: "",
      APP_URL: "https://app.konnexy.com.br",
    });
    expect(env.DATABASE_URL).toBeUndefined();
    expect(env.OPENAI_API_KEY).toBeUndefined();
    expect(env.APP_URL).toBe("https://app.konnexy.com.br");
  });

  it("rejects invalid APP_URL", () => {
    expect(() => parseServerEnv({ APP_URL: "not-a-url" })).toThrow();
  });

  it("reports integration availability without exposing secret values", () => {
    const status = getIntegrationAvailability({
      DATABASE_URL: "postgresql://user:pass@host/db",
      GOOGLE_CLIENT_ID: "cid",
      GOOGLE_CLIENT_SECRET: "csecret",
      GOOGLE_PLACES_API_KEY: "places-key",
    });
    expect(status).toEqual({
      database: true,
      googleOAuth: true,
      googlePlaces: true,
      pageSpeed: false,
      openai: false,
      gemini: false,
      dataForSeo: false,
    });
  });
});

describe("Authorization & multi-organization isolation", () => {
  it("allows admin and analyst to edit, blocks viewer", () => {
    expect(canRoleEdit("admin")).toBe(true);
    expect(canRoleEdit("analyst")).toBe(true);
    expect(canRoleEdit("viewer")).toBe(false);

    expect(() => assertCanEdit({ role: "admin" })).not.toThrow();
    expect(() => assertCanEdit({ role: "analyst" })).not.toThrow();
    expect(() => assertCanEdit({ role: "viewer" })).toThrow(/Permissão insuficiente/);
  });

  it("blocks cross-organization access when record belongs to another org", () => {
    const orgA = "11111111-1111-4111-8111-111111111111";
    const orgB = "22222222-2222-4222-8222-222222222222";

    expect(() => assertSameOrganization(orgA, orgA)).not.toThrow();
    expect(() => assertSameOrganization(orgB, orgA)).toThrow(/sem permissão/);
    expect(() => assertSameOrganization(null, orgA)).toThrow(/sem permissão/);
    expect(() => assertSameOrganization(undefined, orgA)).toThrow(/sem permissão/);
  });
});
