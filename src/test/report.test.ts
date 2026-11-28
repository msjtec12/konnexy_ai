import { describe, expect, it } from "vitest";

import { criteria } from "@/lib/audit";
import type { Workspace } from "@/lib/data.functions";
import { exportReport } from "@/lib/report";

function makeWorkspace(): Workspace {
  const orgId = "11111111-1111-4111-8111-111111111111";
  const companyId = "22222222-2222-4222-8222-222222222222";
  const auditId = "33333333-3333-4333-8333-333333333333";

  return {
    membership: {
      id: "44444444-4444-4444-8444-444444444444",
      organization_id: orgId,
      user_id: "user-1",
      role: "admin",
    },
    profile: {
      id: "user-1",
      display_name: "Analista Konnexy",
      preferences: {},
      created_at: "2026-11-27T00:00:00.000Z",
    },
    companies: [
      {
        id: companyId,
        organization_id: orgId,
        name: "Padaria Central",
        segment: "Alimentação",
        city: "São Paulo",
        state: "SP",
        website: "https://padariacentral.com.br",
        details: {},
        archived: false,
        created_at: "2026-11-27T00:00:00.000Z",
        updated_at: "2026-11-27T00:00:00.000Z",
      },
    ],
    audits: [
      {
        id: auditId,
        organization_id: orgId,
        company_id: companyId,
        status: "completed",
        checks: criteria.map((c, idx) => ({
          id: c.id,
          status: idx % 3 === 0 ? "fail" : "pass",
          evidence: `Evidência verificada para ${c.id}`,
        })),
        score: 68,
        coverage: 100,
        notes: "Resumo inicial da auditoria.",
        created_at: "2026-11-27T00:00:00.000Z",
      },
    ],
    tasks: [
      {
        id: "55555555-5555-4555-8555-555555555555",
        organization_id: orgId,
        audit_id: auditId,
        title: "Corrigir títulos e metadados do website",
        evidence: "Meta description ausente",
        priority: "critical",
        horizon: 30,
        completed: false,
        created_at: "2026-11-27T00:00:00.000Z",
      },
    ],
    proposals: [
      {
        id: "66666666-6666-4666-8666-666666666666",
        organization_id: orgId,
        audit_id: auditId,
        package_id: "visibility",
        setup: 250,
        monthly: 0,
        ads_budget: 0,
        justification: "Perfil Google incompleto e sem rotina de otimização local.",
        status: "draft",
        created_at: "2026-11-27T00:00:00.000Z",
      },
    ],
  };
}

describe("Premium PDF report generation", () => {
  it("generates summary, technical and proposal PDFs with cover and multiple pages", async () => {
    const ws = makeWorkspace();
    const auditId = ws.audits[0]!.id;

    const summary = await exportReport(ws, auditId, "summary", "Resumo executivo", {
      download: false,
    });
    expect(summary.pages).toBeGreaterThanOrEqual(2);
    expect(summary.coverage).toBe(100);

    const technical = await exportReport(ws, auditId, "technical", "", {
      download: false,
      competitors: [
        {
          id: "c1",
          organization_id: ws.membership.organization_id,
          company_id: ws.companies[0]!.id,
          name: "Concorrente Local",
          place_id: "",
          website: "https://concorrente.com.br",
          category: "Padaria",
          rating: 4.6,
          review_count: 120,
          performance_score: 78,
          seo_score: 85,
          has_https: true,
          has_whatsapp: true,
          has_schema: false,
          notes: "",
          source: "manual",
          collected_at: "2026-11-27T00:00:00.000Z",
          created_at: "2026-11-27T00:00:00.000Z",
        },
      ],
    });
    expect(technical.pages).toBeGreaterThanOrEqual(2);

    const proposal = await exportReport(ws, auditId, "proposal", "", { download: false });
    expect(proposal.pages).toBeGreaterThanOrEqual(2);
  });

  it("throws when generating a proposal PDF without an existing proposal", async () => {
    const ws = makeWorkspace();
    ws.proposals = [];
    await expect(
      exportReport(ws, ws.audits[0]!.id, "proposal", "", { download: false }),
    ).rejects.toThrow(/proposta/i);
  });
});
