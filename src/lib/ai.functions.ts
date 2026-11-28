import { createServerFn } from "@tanstack/react-start";
import { and, desc, eq } from "drizzle-orm";
import { z } from "zod";

import { checksSchema } from "@/lib/audit";
import { requireAuth } from "@/lib/auth-middleware";
import { assertCanEdit } from "@/lib/authorization";
import type { AiDiagnosticOutput, AiProvider } from "@/lib/ai.server";

export interface SavedAiDiagnostic {
  id: string;
  audit_id: string;
  provider: AiProvider;
  model: string;
  payload: AiDiagnosticOutput;
  prompt_tokens: number;
  completion_tokens: number;
  created_at: string;
}

export const listAiDiagnosticsFn = createServerFn({ method: "POST" })
  .middleware([requireAuth])
  .inputValidator(z.object({ audit_id: z.string().uuid().optional() }))
  .handler(async ({ data, context }): Promise<SavedAiDiagnostic[]> => {
    const { getDb, schema } = await import("@/db");
    const { aiDiagnosticOutputSchema } = await import("@/lib/ai.server");
    const db = getDb();

    const where = data.audit_id
      ? and(
          eq(schema.aiDiagnostics.organizationId, context.organizationId),
          eq(schema.aiDiagnostics.auditId, data.audit_id),
        )
      : eq(schema.aiDiagnostics.organizationId, context.organizationId);

    const rows = await db
      .select()
      .from(schema.aiDiagnostics)
      .where(where)
      .orderBy(desc(schema.aiDiagnostics.createdAt))
      .limit(50);

    return rows.flatMap((row) => {
      const parsed = aiDiagnosticOutputSchema.safeParse(row.payload);
      if (!parsed.success) return [];
      return [
        {
          id: row.id,
          audit_id: row.auditId,
          provider: row.provider,
          model: row.model,
          payload: parsed.data,
          prompt_tokens: row.promptTokens,
          completion_tokens: row.completionTokens,
          created_at: row.createdAt.toISOString(),
        },
      ];
    });
  });

export const generateAiDiagnosticFn = createServerFn({ method: "POST" })
  .middleware([requireAuth])
  .inputValidator(
    z.object({
      audit_id: z.string().uuid(),
      provider: z.enum(["openai", "gemini"]),
    }),
  )
  .handler(async ({ data, context }): Promise<SavedAiDiagnostic> => {
    assertCanEdit(context);
    const { checkRateLimit } = await import("@/lib/rate-limit.server");
    checkRateLimit(`ai:${context.organizationId}`, 10, 60_000);

    const [{ getDb, schema }, { generateEvidenceDiagnostic }] = await Promise.all([
      import("@/db"),
      import("@/lib/ai.server"),
    ]);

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
      throw new Error("Auditoria não encontrada nesta organização.");
    }

    const [company] = await db
      .select()
      .from(schema.companies)
      .where(
        and(
          eq(schema.companies.id, audit.companyId),
          eq(schema.companies.organizationId, context.organizationId),
        ),
      )
      .limit(1);

    if (!company) {
      throw new Error("Empresa vinculada à auditoria não encontrada.");
    }

    const checks = checksSchema.parse(audit.checks);
    const result = await generateEvidenceDiagnostic({
      provider: data.provider,
      companyName: company.name,
      segment: company.segment,
      city: company.city,
      score: audit.score,
      coverage: audit.coverage,
      checks,
      notes: audit.notes,
    });

    const [saved] = await db
      .insert(schema.aiDiagnostics)
      .values({
        organizationId: context.organizationId,
        auditId: audit.id,
        provider: result.provider,
        model: result.model,
        payload: result.output,
        promptTokens: result.promptTokens,
        completionTokens: result.completionTokens,
      })
      .returning();

    if (!saved) {
      throw new Error("Não foi possível salvar o diagnóstico gerado.");
    }

    return {
      id: saved.id,
      audit_id: saved.auditId,
      provider: saved.provider,
      model: saved.model,
      payload: result.output,
      prompt_tokens: saved.promptTokens,
      completion_tokens: saved.completionTokens,
      created_at: saved.createdAt.toISOString(),
    };
  });
