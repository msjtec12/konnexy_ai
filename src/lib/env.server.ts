import { z } from "zod";

const nonEmptyOptional = z
  .string()
  .trim()
  .transform((value) => (value.length > 0 ? value : undefined))
  .optional();

export const serverEnvSchema = z.object({
  NODE_ENV: z.enum(["development", "test", "production"]).default("development"),
  APP_URL: z.string().url().default("http://localhost:3000"),
  DATABASE_URL: nonEmptyOptional,
  DATABASE_URL_UNPOOLED: nonEmptyOptional,
  AUTH_SECRET: nonEmptyOptional,
  AUTH_TRUSTED_ORIGINS: nonEmptyOptional,
  GOOGLE_CLIENT_ID: nonEmptyOptional,
  GOOGLE_CLIENT_SECRET: nonEmptyOptional,
  GOOGLE_PLACES_API_KEY: nonEmptyOptional,
  GOOGLE_PAGESPEED_API_KEY: nonEmptyOptional,
  OPENAI_API_KEY: nonEmptyOptional,
  GEMINI_API_KEY: nonEmptyOptional,
  DATAFORSEO_LOGIN: nonEmptyOptional,
  DATAFORSEO_PASSWORD: nonEmptyOptional,
});

export type ServerEnv = z.infer<typeof serverEnvSchema>;

export function parseServerEnv(raw: Record<string, string | undefined> = process.env): ServerEnv {
  return serverEnvSchema.parse({
    NODE_ENV: raw["NODE_ENV"] ?? "development",
    APP_URL: raw["APP_URL"] || "http://localhost:3000",
    DATABASE_URL: raw["DATABASE_URL"],
    DATABASE_URL_UNPOOLED: raw["DATABASE_URL_UNPOOLED"],
    AUTH_SECRET: raw["AUTH_SECRET"],
    AUTH_TRUSTED_ORIGINS: raw["AUTH_TRUSTED_ORIGINS"],
    GOOGLE_CLIENT_ID: raw["GOOGLE_CLIENT_ID"],
    GOOGLE_CLIENT_SECRET: raw["GOOGLE_CLIENT_SECRET"],
    GOOGLE_PLACES_API_KEY: raw["GOOGLE_PLACES_API_KEY"],
    GOOGLE_PAGESPEED_API_KEY: raw["GOOGLE_PAGESPEED_API_KEY"],
    OPENAI_API_KEY: raw["OPENAI_API_KEY"],
    GEMINI_API_KEY: raw["GEMINI_API_KEY"],
    DATAFORSEO_LOGIN: raw["DATAFORSEO_LOGIN"],
    DATAFORSEO_PASSWORD: raw["DATAFORSEO_PASSWORD"],
  });
}

let cachedEnv: ServerEnv | undefined;

export function getServerEnv(): ServerEnv {
  if (!cachedEnv) {
    cachedEnv = parseServerEnv(process.env);
  }
  return cachedEnv;
}

export function requireDatabaseUrl(): string {
  const env = getServerEnv();
  const url = env.DATABASE_URL ?? env.DATABASE_URL_UNPOOLED;
  if (!url) {
    throw new Error(
      "DATABASE_URL não configurada no servidor. Defina DATABASE_URL apontando para o Neon PostgreSQL.",
    );
  }
  return url;
}

export function requireAuthSecret(): string {
  const env = getServerEnv();
  if (env.AUTH_SECRET && env.AUTH_SECRET.length >= 32) {
    return env.AUTH_SECRET;
  }
  if (env.NODE_ENV === "production") {
    throw new Error(
      "AUTH_SECRET ausente ou muito curto (mínimo 32 caracteres) em ambiente de produção.",
    );
  }
  return "konnexy-dev-only-auth-secret-change-in-production-32chars";
}

export function getIntegrationAvailability(raw: Record<string, string | undefined> = process.env) {
  const env = parseServerEnv(raw);
  return {
    database: Boolean(env.DATABASE_URL ?? env.DATABASE_URL_UNPOOLED),
    googleOAuth: Boolean(env.GOOGLE_CLIENT_ID && env.GOOGLE_CLIENT_SECRET),
    googlePlaces: Boolean(env.GOOGLE_PLACES_API_KEY),
    pageSpeed: Boolean(env.GOOGLE_PAGESPEED_API_KEY),
    openai: Boolean(env.OPENAI_API_KEY),
    gemini: Boolean(env.GEMINI_API_KEY),
    dataForSeo: Boolean(env.DATAFORSEO_LOGIN && env.DATAFORSEO_PASSWORD),
  };
}
