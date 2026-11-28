import { createServerFn } from "@tanstack/react-start";
import { and, desc, eq } from "drizzle-orm";
import { z } from "zod";

import { requireAuth } from "@/lib/auth-middleware";
import { assertCanEdit } from "@/lib/authorization";
import { canRecommendAds, checksSchema, criteria, digitalScore, packages, type AuditCheck } from "./audit";

function isValidHttpUrl(value: string): boolean {
  if (!value) return true;
  try {
    const parsed = new URL(value);
    return (parsed.protocol === "https:" || parsed.protocol === "http:") && Boolean(parsed.hostname);
  } catch {
    return false;
  }
}

const companySchema = z.object({
  id: z.string().uuid().optional(),
  name: z.string().trim().min(2).max(200),
  segment: z.string().max(200),
  city: z.string().max(150),
  state: z.string().max(2),
  website: z
    .string()
    .trim()
    .refine(isValidHttpUrl, "Informe uma URL válida com https://"),
  details: z.record(z.string(), z.string().max(3000)),
});

function serializeCompany(row: {
  id: string;
  organizationId: string;
  name: string;
  segment: string;
  city: string;
  state: string;
  website: string;
  details: Record<string, string>;
  archived: boolean;
  createdAt: Date;
  updatedAt: Date;
}) {
  return {
    id: row.id,
    organization_id: row.organizationId,
    name: row.name,
    segment: row.segment,
    city: row.city,
    state: row.state,
    website: row.website,
    details: row.details,
    archived: row.archived,
    created_at: row.createdAt.toISOString(),
    updated_at: row.updatedAt.toISOString(),
  };
}

function serializeAudit(row: {
  id: string;
  organizationId: string;
  companyId: string;
  status: "draft" | "completed";
  checks: AuditCheck[];
  score: number | null;
  coverage: number;
  notes: string;
  createdAt: Date;
}) {
  return {
    id: row.id,
    organization_id: row.organizationId,
    company_id: row.companyId,
    status: row.status,
    checks: row.checks,
    score: row.score,
    coverage: row.coverage,
    notes: row.notes,
    created_at: row.createdAt.toISOString(),
  };
}

function serializeTask(row: {
  id: string;
  organizationId: string;
  auditId: string;
  title: string;
  evidence: string;
  priority: string;
  horizon: number;
  completed: boolean;
  createdAt: Date;
}) {
  return {
    id: row.id,
    organization_id: row.organizationId,
    audit_id: row.auditId,
    title: row.title,
    evidence: row.evidence,
    priority: row.priority,
    horizon: row.horizon,
    completed: row.completed,
    created_at: row.createdAt.toISOString(),
  };
}

function serializeProposal(row: {
  id: string;
  organizationId: string;
  auditId: string;
  packageId: string;
  setup: number;
  monthly: number;
  adsBudget: number;
  justification: string;
  status: "draft" | "sent" | "accepted" | "declined";
  createdAt: Date;
}) {
  return {
    id: row.id,
    organization_id: row.organizationId,
    audit_id: row.auditId,
    package_id: row.packageId,
    setup: row.setup,
    monthly: row.monthly,
    ads_budget: row.adsBudget,
    justification: row.justification,
    status: row.status,
    created_at: row.createdAt.toISOString(),
  };
}

export const getIntegrationStatus = createServerFn({ method: "GET" }).handler(async () => {
  const { getIntegrationAvailability } = await import("@/lib/env.server");
  return getIntegrationAvailability();
});

export const getWorkspace = createServerFn({ method: "POST" })
  .middleware([requireAuth])
  .handler(async ({ context }) => {
    const { getDb, schema } = await import("@/db");
    const db = getDb();
    const orgId = context.organizationId;

    const [profileRows, companyRows, auditRows, taskRows, proposalRows] = await Promise.all([
      db.select().from(schema.profiles).where(eq(schema.profiles.id, context.userId)).limit(1),
      db
        .select()
        .from(schema.companies)
        .where(eq(schema.companies.organizationId, orgId))
        .orderBy(desc(schema.companies.createdAt))
        .limit(1000),
      db
        .select()
        .from(schema.audits)
        .where(eq(schema.audits.organizationId, orgId))
        .orderBy(desc(schema.audits.createdAt))
        .limit(1000),
      db
        .select()
        .from(schema.tasks)
        .where(eq(schema.tasks.organizationId, orgId))
        .orderBy(desc(schema.tasks.createdAt))
        .limit(1000),
      db
        .select()
        .from(schema.proposals)
        .where(eq(schema.proposals.organizationId, orgId))
        .orderBy(desc(schema.proposals.createdAt))
        .limit(1000),
    ]);

    const profileRow = profileRows[0];

    return {
      membership: {
        id: context.membership.id,
        organization_id: context.membership.organizationId,
        user_id: context.membership.userId,
        role: context.membership.role,
      },
      profile: profileRow
        ? {
            id: profileRow.id,
            display_name: profileRow.displayName,
            preferences: profileRow.preferences,
            created_at: profileRow.createdAt.toISOString(),
          }
        : null,
      companies: companyRows.map(serializeCompany),
      audits: auditRows.map(serializeAudit),
      tasks: taskRows.map(serializeTask),
      proposals: proposalRows.map(serializeProposal),
    };
  });

export type Workspace = Awaited<ReturnType<typeof getWorkspace>>;
export type Company = Workspace["companies"][number];

export const saveCompany = createServerFn({ method: "POST" })
  .middleware([requireAuth])
  .inputValidator(companySchema)
  .handler(async ({ data, context }) => {
    assertCanEdit(context);
    const { getDb, schema } = await import("@/db");
    const db = getDb();
    const { id, ...values } = data;

    try {
      if (id) {
        const [updated] = await db
          .update(schema.companies)
          .set({
            ...values,
            updatedAt: new Date(),
          })
          .where(
            and(
              eq(schema.companies.id, id),
              eq(schema.companies.organizationId, context.organizationId),
            ),
          )
          .returning();

        if (!updated) {
          throw new Error("Empresa não encontrada nesta organização.");
        }

        await db.insert(schema.auditLogs).values({
          organizationId: context.organizationId,
          userId: context.userId,
          action: "company.updated",
          entityType: "company",
          entityId: updated.id,
          metadata: { name: updated.name },
        });

        return serializeCompany(updated);
      }

      const [created] = await db
        .insert(schema.companies)
        .values({
          organizationId: context.organizationId,
          ...values,
        })
        .returning();

      if (!created) {
        throw new Error("Não foi possível salvar a empresa.");
      }

      await db.insert(schema.auditLogs).values({
        organizationId: context.organizationId,
        userId: context.userId,
        action: "company.created",
        entityType: "company",
        entityId: created.id,
        metadata: { name: created.name },
      });

      return serializeCompany(created);
    } catch (error) {
      const code =
        error && typeof error === "object" && "code" in error
          ? String((error as { code?: unknown }).code)
          : undefined;
      if (code === "23505") {
        throw new Error("Esta empresa já está cadastrada nesta cidade.");
      }
      if (error instanceof Error && error.message.includes("organização")) {
        throw error;
      }
      throw new Error("Não foi possível salvar a empresa.");
    }
  });

export const archiveCompany = createServerFn({ method: "POST" })
  .middleware([requireAuth])
  .inputValidator(z.object({ id: z.string().uuid(), archived: z.boolean() }))
  .handler(async ({ data, context }) => {
    assertCanEdit(context);
    const { getDb, schema } = await import("@/db");
    const db = getDb();

    const [updated] = await db
      .update(schema.companies)
      .set({ archived: data.archived, updatedAt: new Date() })
      .where(
        and(
          eq(schema.companies.id, data.id),
          eq(schema.companies.organizationId, context.organizationId),
        ),
      )
      .returning();

    if (!updated) {
      throw new Error("Não foi possível alterar a empresa.");
    }

    return serializeCompany(updated);
  });

export const saveAudit = createServerFn({ method: "POST" })
  .middleware([requireAuth])
  .inputValidator(
    z.object({
      company_id: z.string().uuid(),
      checks: checksSchema,
      notes: z.string().max(5000),
    }),
  )
  .handler(async ({ data, context }) => {
    assertCanEdit(context);
    const score = digitalScore(data.checks);
    if (score.score === null) {
      throw new Error("Avalie pelo menos um critério antes de concluir.");
    }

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
      throw new Error("Empresa indisponível nesta organização.");
    }

    const [created] = await db
      .insert(schema.audits)
      .values({
        organizationId: context.organizationId,
        companyId: data.company_id,
        status: "completed",
        checks: data.checks,
        score: score.score,
        coverage: score.coverage,
        notes: data.notes,
      })
      .returning();

    if (!created) {
      throw new Error("Não foi possível salvar a auditoria.");
    }

    await db.insert(schema.auditLogs).values({
      organizationId: context.organizationId,
      userId: context.userId,
      action: "audit.created",
      entityType: "audit",
      entityId: created.id,
      metadata: { score: created.score, coverage: created.coverage },
    });

    return serializeAudit(created);
  });

export const generatePlan = createServerFn({ method: "POST" })
  .middleware([requireAuth])
  .inputValidator(
    z.object({
      audit_id: z.string().uuid(),
      horizon: z.union([z.literal(7), z.literal(30), z.literal(60), z.literal(90)]),
    }),
  )
  .handler(async ({ data, context }) => {
    assertCanEdit(context);
    const { getDb, schema } = await import("@/db");
    const db = getDb();

    return db.transaction(async (tx) => {
      const [audit] = await tx
        .select()
        .from(schema.audits)
        .where(
          and(
            eq(schema.audits.id, data.audit_id),
            eq(schema.audits.organizationId, context.organizationId),
          ),
        )
        .limit(1);

      if (!audit) {
        throw new Error("Auditoria indisponível.");
      }

      const existing = await tx
        .select({ id: schema.tasks.id })
        .from(schema.tasks)
        .where(
          and(
            eq(schema.tasks.auditId, data.audit_id),
            eq(schema.tasks.organizationId, context.organizationId),
          ),
        )
        .limit(1);

      if (existing.length > 0) {
        throw new Error("Esta auditoria já possui um plano de ação.");
      }

      const checks = checksSchema.parse(audit.checks);
      const items = checks
        .filter((c) => c.status === "fail" || c.status === "partial")
        .map((c) => ({
          organizationId: context.organizationId,
          auditId: data.audit_id,
          title: criteria.find((x) => x.id === c.id)?.action ?? c.id,
          evidence: c.evidence,
          priority: c.status === "fail" ? "critical" : "medium",
          horizon: data.horizon,
        }));

      if (!items.length) {
        throw new Error("Não há deficiências documentadas para gerar tarefas.");
      }

      await tx.insert(schema.tasks).values(items);
      return items.length;
    });
  });

export const toggleTask = createServerFn({ method: "POST" })
  .middleware([requireAuth])
  .inputValidator(z.object({ id: z.string().uuid(), completed: z.boolean() }))
  .handler(async ({ data, context }) => {
    assertCanEdit(context);
    const { getDb, schema } = await import("@/db");
    const db = getDb();

    const [updated] = await db
      .update(schema.tasks)
      .set({ completed: data.completed })
      .where(
        and(
          eq(schema.tasks.id, data.id),
          eq(schema.tasks.organizationId, context.organizationId),
        ),
      )
      .returning();

    if (!updated) {
      throw new Error("Não foi possível atualizar a tarefa.");
    }

    return serializeTask(updated);
  });

export const saveProposal = createServerFn({ method: "POST" })
  .middleware([requireAuth])
  .inputValidator(
    z.object({
      audit_id: z.string().uuid(),
      package_id: z.string(),
      setup: z.number().min(0),
      monthly: z.number().min(0),
      ads_budget: z.number().min(0),
      justification: z.string().trim().min(10).max(5000),
    }),
  )
  .handler(async ({ data, context }) => {
    assertCanEdit(context);
    const { getDb, schema } = await import("@/db");
    const db = getDb();

    const [audit] = await db
      .select()
      .from(schema.audits)
      .where(
        and(
          eq(schema.audits.id, data.audit_id),
          eq(schema.audits.organizationId, context.organizationId),
        ),
      )
      .limit(1);

    if (!audit) {
      throw new Error("Auditoria indisponível.");
    }

    const pkg = packages.find((p) => p.id === data.package_id);
    if (!pkg) {
      throw new Error("Pacote inválido.");
    }

    const checks = checksSchema.parse(audit.checks);
    if (!checks.some((c) => c.status === "fail" || c.status === "partial")) {
      throw new Error("A proposta precisa de deficiências documentadas.");
    }

    if (pkg.ads && !canRecommendAds(checks)) {
      throw new Error("Confirme atendimento e conversão adequados antes de propor tráfego pago.");
    }

    const [created] = await db
      .insert(schema.proposals)
      .values({
        organizationId: context.organizationId,
        auditId: data.audit_id,
        packageId: data.package_id,
        setup: data.setup,
        monthly: data.monthly,
        adsBudget: data.ads_budget,
        justification: data.justification,
      })
      .returning();

    if (!created) {
      throw new Error("Não foi possível salvar a proposta.");
    }

    return serializeProposal(created);
  });

export const proposalStatus = createServerFn({ method: "POST" })
  .middleware([requireAuth])
  .inputValidator(
    z.object({
      id: z.string().uuid(),
      status: z.enum(["draft", "sent", "accepted", "declined"]),
    }),
  )
  .handler(async ({ data, context }) => {
    assertCanEdit(context);
    const { getDb, schema } = await import("@/db");
    const db = getDb();

    const [updated] = await db
      .update(schema.proposals)
      .set({ status: data.status })
      .where(
        and(
          eq(schema.proposals.id, data.id),
          eq(schema.proposals.organizationId, context.organizationId),
        ),
      )
      .returning();

    if (!updated) {
      throw new Error("Não foi possível atualizar a proposta.");
    }

    return serializeProposal(updated);
  });

export const saveProfile = createServerFn({ method: "POST" })
  .middleware([requireAuth])
  .inputValidator(z.object({ display_name: z.string().trim().min(2).max(100) }))
  .handler(async ({ data, context }) => {
    const { getDb, schema } = await import("@/db");
    const db = getDb();

    const [updated] = await db
      .update(schema.profiles)
      .set({ displayName: data.display_name })
      .where(eq(schema.profiles.id, context.userId))
      .returning();

    if (!updated) {
      throw new Error("Não foi possível salvar seu perfil.");
    }

    return {
      id: updated.id,
      display_name: updated.displayName,
      preferences: updated.preferences,
      created_at: updated.createdAt.toISOString(),
    };
  });

export const updateServicePackage = createServerFn({ method: "POST" })
  .middleware([requireAuth])
  .inputValidator(
    z.object({
      id: z.string().min(2).max(50),
      name: z.string().trim().min(2).max(120),
      setup: z.number().min(0),
      monthly: z.number().min(0),
      services: z.array(z.string().trim().min(2).max(200)).min(1).max(20),
      ads: z.boolean(),
    }),
  )
  .handler(async ({ data, context }) => {
    if (context.role !== "admin") {
      throw new Error("Apenas administradores podem editar o catálogo global de pacotes.");
    }
    const { getDb, schema } = await import("@/db");
    const db = getDb();

    const [saved] = await db
      .insert(schema.servicePackages)
      .values({
        id: data.id,
        name: data.name,
        setup: data.setup,
        monthly: data.monthly,
        services: data.services,
        ads: data.ads,
        updatedAt: new Date(),
      })
      .onConflictDoUpdate({
        target: schema.servicePackages.id,
        set: {
          name: data.name,
          setup: data.setup,
          monthly: data.monthly,
          services: data.services,
          ads: data.ads,
          updatedAt: new Date(),
        },
      })
      .returning();

    if (!saved) {
      throw new Error("Não foi possível atualizar o pacote.");
    }

    return saved;
  });

export const listCompaniesPaginated = createServerFn({ method: "POST" })
  .middleware([requireAuth])
  .inputValidator(
    z.object({
      page: z.number().int().min(1).default(1),
      pageSize: z.number().int().min(1).max(100).default(25),
      archived: z.boolean().default(false),
    }),
  )
  .handler(async ({ data, context }) => {
    const { getDb, schema } = await import("@/db");
    const db = getDb();
    const offset = (data.page - 1) * data.pageSize;

    const rows = await db
      .select()
      .from(schema.companies)
      .where(
        and(
          eq(schema.companies.organizationId, context.organizationId),
          eq(schema.companies.archived, data.archived),
        ),
      )
      .orderBy(desc(schema.companies.createdAt))
      .limit(data.pageSize)
      .offset(offset);

    return {
      page: data.page,
      pageSize: data.pageSize,
      items: rows.map(serializeCompany),
    };
  });

export const deleteMyAccount = createServerFn({ method: "POST" })
  .middleware([requireAuth])
  .inputValidator(z.object({ confirmation: z.literal("EXCLUIR MINHA CONTA") }))
  .handler(async ({ context }) => {
    const { getDb, schema } = await import("@/db");
    const db = getDb();

    await db.transaction(async (tx) => {
      await tx.delete(schema.user).where(eq(schema.user.id, context.userId));
    });

    return { deleted: true };
  });
