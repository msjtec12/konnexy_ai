import { sql } from "drizzle-orm";
import {
  boolean,
  check,
  index,
  integer,
  jsonb,
  numeric,
  pgTable,
  text,
  timestamp,
  uniqueIndex,
  uuid,
} from "drizzle-orm/pg-core";

import type { AuditCheck } from "@/lib/audit";

export type JsonPrimitive = string | number | boolean | null;
export type JsonObject = { [key: string]: JsonPrimitive | JsonObject | JsonPrimitive[] };

// =============================================================================
// Better Auth Core Tables (Neon PostgreSQL)
// =============================================================================

export const user = pgTable("user", {
  id: text("id").primaryKey(),
  name: text("name").notNull(),
  email: text("email").notNull().unique(),
  emailVerified: boolean("email_verified").notNull().default(false),
  image: text("image"),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
});

export const session = pgTable(
  "session",
  {
    id: text("id").primaryKey(),
    expiresAt: timestamp("expires_at", { withTimezone: true }).notNull(),
    token: text("token").notNull().unique(),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
    ipAddress: text("ip_address"),
    userAgent: text("user_agent"),
    userId: text("user_id")
      .notNull()
      .references(() => user.id, { onDelete: "cascade" }),
  },
  (table) => [index("session_user_id_idx").on(table.userId)],
);

export const account = pgTable(
  "account",
  {
    id: text("id").primaryKey(),
    accountId: text("account_id").notNull(),
    providerId: text("provider_id").notNull(),
    userId: text("user_id")
      .notNull()
      .references(() => user.id, { onDelete: "cascade" }),
    accessToken: text("access_token"),
    refreshToken: text("refresh_token"),
    idToken: text("id_token"),
    accessTokenExpiresAt: timestamp("access_token_expires_at", { withTimezone: true }),
    refreshTokenExpiresAt: timestamp("refresh_token_expires_at", { withTimezone: true }),
    scope: text("scope"),
    password: text("password"),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [index("account_user_id_idx").on(table.userId)],
);

export const verification = pgTable(
  "verification",
  {
    id: text("id").primaryKey(),
    identifier: text("identifier").notNull(),
    value: text("value").notNull(),
    expiresAt: timestamp("expires_at", { withTimezone: true }).notNull(),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [index("verification_identifier_idx").on(table.identifier)],
);

// =============================================================================
// Konnexy Audit AI Domain Tables
// =============================================================================

export const profiles = pgTable("profiles", {
  id: text("id")
    .primaryKey()
    .references(() => user.id, { onDelete: "cascade" }),
  displayName: text("display_name").notNull().default(""),
  preferences: jsonb("preferences").$type<Record<string, JsonPrimitive>>().notNull().default({}),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
});

export const organizations = pgTable("organizations", {
  id: uuid("id").primaryKey().defaultRandom(),
  name: text("name").notNull(),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
});

export const organizationMembers = pgTable(
  "organization_members",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    organizationId: uuid("organization_id")
      .notNull()
      .references(() => organizations.id, { onDelete: "cascade" }),
    userId: text("user_id")
      .notNull()
      .references(() => user.id, { onDelete: "cascade" }),
    role: text("role").$type<"admin" | "analyst" | "viewer">().notNull(),
  },
  (table) => [
    uniqueIndex("organization_members_org_user_uidx").on(table.organizationId, table.userId),
    index("members_user_idx").on(table.userId),
    index("memberships_org_idx").on(table.organizationId),
    check("organization_members_role_check", sql`${table.role} IN ('admin', 'analyst', 'viewer')`),
  ],
);

export const companies = pgTable(
  "companies",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    organizationId: uuid("organization_id")
      .notNull()
      .references(() => organizations.id, { onDelete: "cascade" }),
    name: text("name").notNull(),
    segment: text("segment").notNull().default(""),
    city: text("city").notNull().default(""),
    state: text("state").notNull().default(""),
    website: text("website").notNull().default(""),
    details: jsonb("details").$type<Record<string, string>>().notNull().default({}),
    archived: boolean("archived").notNull().default(false),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [
    index("companies_org_idx").on(table.organizationId),
    uniqueIndex("company_unique")
      .on(table.organizationId, sql`lower(trim(${table.name}))`, sql`lower(trim(${table.city}))`)
      .where(sql`NOT ${table.archived}`),
    check("companies_name_not_blank", sql`length(trim(${table.name})) > 0`),
  ],
);

export const audits = pgTable(
  "audits",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    organizationId: uuid("organization_id")
      .notNull()
      .references(() => organizations.id, { onDelete: "cascade" }),
    companyId: uuid("company_id")
      .notNull()
      .references(() => companies.id, { onDelete: "cascade" }),
    status: text("status").$type<"draft" | "completed">().notNull().default("completed"),
    methodologyVersion: text("methodology_version").notNull().default("1.0"),
    checks: jsonb("checks").$type<AuditCheck[]>().notNull().default([]),
    score: numeric("score", { mode: "number" }),
    coverage: numeric("coverage", { mode: "number" }).notNull().default(0),
    notes: text("notes").notNull().default(""),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [
    index("audits_org_created_idx").on(table.organizationId, table.createdAt),
    index("audits_company_idx").on(table.companyId),
    check("audits_status_check", sql`${table.status} IN ('draft', 'completed')`),
    check("audits_score_range", sql`${table.score} IS NULL OR (${table.score} BETWEEN 0 AND 100)`),
    check("audits_coverage_range", sql`${table.coverage} BETWEEN 0 AND 100`),
  ],
);

export const tasks = pgTable(
  "tasks",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    organizationId: uuid("organization_id")
      .notNull()
      .references(() => organizations.id, { onDelete: "cascade" }),
    auditId: uuid("audit_id")
      .notNull()
      .references(() => audits.id, { onDelete: "cascade" }),
    title: text("title").notNull(),
    evidence: text("evidence").notNull(),
    priority: text("priority").notNull().default("high"),
    horizon: integer("horizon").notNull().default(30),
    completed: boolean("completed").notNull().default(false),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [
    index("tasks_org_audit_idx").on(table.organizationId, table.auditId),
    check("tasks_horizon_check", sql`${table.horizon} IN (7, 30, 60, 90)`),
  ],
);

export const servicePackages = pgTable(
  "service_packages",
  {
    id: text("id").primaryKey(),
    name: text("name").notNull(),
    setup: numeric("setup", { mode: "number" }).notNull(),
    monthly: numeric("monthly", { mode: "number" }).notNull().default(0),
    services: jsonb("services").$type<string[]>().notNull(),
    ads: boolean("ads").notNull().default(false),
    updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [
    check("service_packages_setup_non_negative", sql`${table.setup} >= 0`),
    check("service_packages_monthly_non_negative", sql`${table.monthly} >= 0`),
  ],
);

export const proposals = pgTable(
  "proposals",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    organizationId: uuid("organization_id")
      .notNull()
      .references(() => organizations.id, { onDelete: "cascade" }),
    auditId: uuid("audit_id")
      .notNull()
      .references(() => audits.id, { onDelete: "cascade" }),
    packageId: text("package_id")
      .notNull()
      .references(() => servicePackages.id),
    setup: numeric("setup", { mode: "number" }).notNull(),
    monthly: numeric("monthly", { mode: "number" }).notNull().default(0),
    adsBudget: numeric("ads_budget", { mode: "number" }).notNull().default(0),
    justification: text("justification").notNull(),
    paymentTerms: text("payment_terms").notNull().default(""),
    status: text("status")
      .$type<"draft" | "sent" | "accepted" | "declined">()
      .notNull()
      .default("draft"),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [
    index("proposals_org_audit_idx").on(table.organizationId, table.auditId),
    check("proposals_setup_non_negative", sql`${table.setup} >= 0`),
    check("proposals_monthly_non_negative", sql`${table.monthly} >= 0`),
    check("proposals_ads_budget_non_negative", sql`${table.adsBudget} >= 0`),
    check(
      "proposals_status_check",
      sql`${table.status} IN ('draft', 'sent', 'accepted', 'declined')`,
    ),
  ],
);

export const auditLogs = pgTable(
  "audit_logs",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    organizationId: uuid("organization_id")
      .notNull()
      .references(() => organizations.id, { onDelete: "cascade" }),
    userId: text("user_id").references(() => user.id, { onDelete: "set null" }),
    action: text("action").notNull(),
    entityType: text("entity_type").notNull(),
    entityId: text("entity_id").notNull(),
    metadata: jsonb("metadata").$type<Record<string, unknown>>().notNull().default({}),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [index("audit_logs_org_created_idx").on(table.organizationId, table.createdAt)],
);

export const competitors = pgTable(
  "competitors",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    organizationId: uuid("organization_id")
      .notNull()
      .references(() => organizations.id, { onDelete: "cascade" }),
    companyId: uuid("company_id")
      .notNull()
      .references(() => companies.id, { onDelete: "cascade" }),
    name: text("name").notNull(),
    placeId: text("place_id").notNull().default(""),
    website: text("website").notNull().default(""),
    category: text("category").notNull().default(""),
    rating: numeric("rating", { mode: "number" }),
    reviewCount: integer("review_count"),
    performanceScore: integer("performance_score"),
    seoScore: integer("seo_score"),
    hasHttps: boolean("has_https"),
    hasWhatsapp: boolean("has_whatsapp"),
    hasSchema: boolean("has_schema"),
    notes: text("notes").notNull().default(""),
    source: text("source").notNull().default("manual"),
    collectedAt: timestamp("collected_at", { withTimezone: true }).notNull().defaultNow(),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [
    index("competitors_org_company_idx").on(table.organizationId, table.companyId),
    check("competitors_name_not_blank", sql`length(trim(${table.name})) > 0`),
  ],
);

export const aiDiagnostics = pgTable(
  "ai_diagnostics",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    organizationId: uuid("organization_id")
      .notNull()
      .references(() => organizations.id, { onDelete: "cascade" }),
    auditId: uuid("audit_id")
      .notNull()
      .references(() => audits.id, { onDelete: "cascade" }),
    provider: text("provider").$type<"openai" | "gemini">().notNull(),
    model: text("model").notNull(),
    payload: jsonb("payload").$type<Record<string, JsonPrimitive | string[]>>().notNull(),
    promptTokens: integer("prompt_tokens").notNull().default(0),
    completionTokens: integer("completion_tokens").notNull().default(0),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [index("ai_diagnostics_org_audit_idx").on(table.organizationId, table.auditId)],
);
