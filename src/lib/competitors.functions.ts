import { createServerFn } from "@tanstack/react-start";
import { and, desc, eq } from "drizzle-orm";
import { z } from "zod";

import { requireAuth } from "@/lib/auth-middleware";
import { assertCanEdit } from "@/lib/authorization";

export interface CompetitorRecord {
  id: string;
  organization_id: string;
  company_id: string;
  name: string;
  place_id: string;
  website: string;
  category: string;
  rating: number | null;
  review_count: number | null;
  performance_score: number | null;
  seo_score: number | null;
  has_https: boolean | null;
  has_whatsapp: boolean | null;
  has_schema: boolean | null;
  notes: string;
  source: string;
  collected_at: string;
  created_at: string;
}

function serializeCompetitor(row: {
  id: string;
  organizationId: string;
  companyId: string;
  name: string;
  placeId: string;
  website: string;
  category: string;
  rating: number | null;
  reviewCount: number | null;
  performanceScore: number | null;
  seoScore: number | null;
  hasHttps: boolean | null;
  hasWhatsapp: boolean | null;
  hasSchema: boolean | null;
  notes: string;
  source: string;
  collectedAt: Date;
  createdAt: Date;
}): CompetitorRecord {
  return {
    id: row.id,
    organization_id: row.organizationId,
    company_id: row.companyId,
    name: row.name,
    place_id: row.placeId,
    website: row.website,
    category: row.category,
    rating: row.rating,
    review_count: row.reviewCount,
    performance_score: row.performanceScore,
    seo_score: row.seoScore,
    has_https: row.hasHttps,
    has_whatsapp: row.hasWhatsapp,
    has_schema: row.hasSchema,
    notes: row.notes,
    source: row.source,
    collected_at: row.collectedAt.toISOString(),
    created_at: row.createdAt.toISOString(),
  };
}

export const listCompetitors = createServerFn({ method: "POST" })
  .middleware([requireAuth])
  .inputValidator(z.object({ company_id: z.string().uuid().optional() }))
  .handler(async ({ data, context }): Promise<CompetitorRecord[]> => {
    const { getDb, schema } = await import("@/db");
    const db = getDb();

    const where = data.company_id
      ? and(
          eq(schema.competitors.organizationId, context.organizationId),
          eq(schema.competitors.companyId, data.company_id),
        )
      : eq(schema.competitors.organizationId, context.organizationId);

    const rows = await db
      .select()
      .from(schema.competitors)
      .where(where)
      .orderBy(desc(schema.competitors.createdAt))
      .limit(200);

    return rows.map(serializeCompetitor);
  });

const competitorInputSchema = z.object({
  company_id: z.string().uuid(),
  name: z.string().trim().min(2).max(200),
  place_id: z.string().max(200).default(""),
  website: z.string().max(500).default(""),
  category: z.string().max(150).default(""),
  rating: z.number().min(0).max(5).nullable().optional(),
  review_count: z.number().int().min(0).nullable().optional(),
  performance_score: z.number().int().min(0).max(100).nullable().optional(),
  seo_score: z.number().int().min(0).max(100).nullable().optional(),
  has_https: z.boolean().nullable().optional(),
  has_whatsapp: z.boolean().nullable().optional(),
  has_schema: z.boolean().nullable().optional(),
  notes: z.string().max(2000).default(""),
  source: z.string().max(100).default("manual"),
});

export const saveCompetitor = createServerFn({ method: "POST" })
  .middleware([requireAuth])
  .inputValidator(competitorInputSchema)
  .handler(async ({ data, context }): Promise<CompetitorRecord> => {
    assertCanEdit(context);
    const { getDb, schema } = await import("@/db");
    const db = getDb();

    const [company] = await db
      .select({ id: schema.companies.id })
      .from(schema.companies)
      .where(
        and(
          eq(schema.companies.id, data.company_id),
          eq(schema.companies.organizationId, context.organizationId),
        ),
      )
      .limit(1);

    if (!company) {
      throw new Error("Empresa não encontrada nesta organização.");
    }

    const [created] = await db
      .insert(schema.competitors)
      .values({
        organizationId: context.organizationId,
        companyId: data.company_id,
        name: data.name,
        placeId: data.place_id,
        website: data.website,
        category: data.category,
        rating: data.rating ?? null,
        reviewCount: data.review_count ?? null,
        performanceScore: data.performance_score ?? null,
        seoScore: data.seo_score ?? null,
        hasHttps: data.has_https ?? null,
        hasWhatsapp: data.has_whatsapp ?? null,
        hasSchema: data.has_schema ?? null,
        notes: data.notes,
        source: data.source,
      })
      .returning();

    if (!created) {
      throw new Error("Não foi possível salvar o concorrente.");
    }

    return serializeCompetitor(created);
  });

export const deleteCompetitor = createServerFn({ method: "POST" })
  .middleware([requireAuth])
  .inputValidator(z.object({ id: z.string().uuid() }))
  .handler(async ({ data, context }) => {
    assertCanEdit(context);
    const { getDb, schema } = await import("@/db");
    const db = getDb();

    const [deleted] = await db
      .delete(schema.competitors)
      .where(
        and(
          eq(schema.competitors.id, data.id),
          eq(schema.competitors.organizationId, context.organizationId),
        ),
      )
      .returning({ id: schema.competitors.id });

    if (!deleted) {
      throw new Error("Concorrente não encontrado nesta organização.");
    }

    return { ok: true };
  });
