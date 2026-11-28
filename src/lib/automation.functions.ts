import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";

import { requireAuth } from "@/lib/auth-middleware";
import { assertCanEdit } from "@/lib/authorization";
import type { AuditCheck } from "@/lib/audit";
import type { PlaceCandidate } from "@/lib/google-places.server";
import type { PageSpeedReport } from "@/lib/pagespeed.server";
import type { WebsiteTechnicalScan } from "@/lib/website-scanner.server";

export type AuditStageStatus = "completed" | "partial" | "skipped" | "failed";

export interface AuditStageResult {
  stage: number;
  key: string;
  label: string;
  status: AuditStageStatus;
  source: string;
  collectedAt: string;
  summary: string;
  error?: string;
}

export interface AutomatedAuditPreview {
  collectedAt: string;
  place: PlaceCandidate | null;
  websiteScan: WebsiteTechnicalScan | null;
  pageSpeed: PageSpeedReport | null;
  stages: AuditStageResult[];
  suggestedChecks: AuditCheck[];
  limitations: string[];
}

export const searchPlacesFn = createServerFn({ method: "POST" })
  .middleware([requireAuth])
  .inputValidator(
    z.object({
      query: z.string().trim().min(2).max(200),
      category: z.string().max(120).optional(),
      location: z.string().max(150).optional(),
      maxResults: z.number().int().min(1).max(10).optional(),
    }),
  )
  .handler(async ({ data, context }) => {
    const { checkRateLimit } = await import("@/lib/rate-limit.server");
    checkRateLimit(`places:${context.organizationId}`, 30, 60_000);
    const { searchGooglePlaces } = await import("@/lib/google-places.server");
    return searchGooglePlaces({
      query: data.query,
      ...(data.category ? { category: data.category } : {}),
      ...(data.location ? { location: data.location } : {}),
      ...(data.maxResults ? { maxResults: data.maxResults } : {}),
    });
  });

export const runAutomatedCollectionFn = createServerFn({ method: "POST" })
  .middleware([requireAuth])
  .inputValidator(
    z.object({
      companyName: z.string().trim().min(2).max(200),
      city: z.string().max(150).optional(),
      website: z.string().trim().max(500).optional(),
      placeId: z.string().trim().max(200).optional(),
      includePageSpeed: z.boolean().default(true),
    }),
  )
  .handler(async ({ data, context }): Promise<AutomatedAuditPreview> => {
    assertCanEdit(context);
    const { checkRateLimit } = await import("@/lib/rate-limit.server");
    checkRateLimit(`audit-auto:${context.organizationId}`, 15, 60_000);

    const [{ getGooglePlaceDetails }, { scanWebsiteTechnical }, { runPageSpeedAnalysis }] =
      await Promise.all([
        import("@/lib/google-places.server"),
        import("@/lib/website-scanner.server"),
        import("@/lib/pagespeed.server"),
      ]);
    const { buildChecksFromEvidence } = await import("@/lib/audit-engine");

    const now = new Date().toISOString();
    const stages: AuditStageResult[] = [];
    const limitations: string[] = [
      "Posições orgânicas no Google não são afirmadas sem fonte SERP autorizada (ex.: DataForSEO).",
      "Recomendações por IAs (ChatGPT, Gemini) não são afirmadas como fato; GEO/AEO reflete preparação técnica e editorial.",
      "Indexação no Google requer autorização do Google Search Console.",
    ];

    stages.push({
      stage: 1,
      key: "identification",
      label: "Identificação da empresa",
      status: "completed",
      source: "Cadastro do workspace",
      collectedAt: now,
      summary: `${data.companyName}${data.city ? ` (${data.city})` : ""}`,
    });

    // Stage 2-3: Google Places public info
    let place: PlaceCandidate | null = null;
    if (data.placeId) {
      try {
        const res = await getGooglePlaceDetails(data.placeId);
        if (!res.configured) {
          stages.push({
            stage: 3,
            key: "places",
            label: "Coleta de informações públicas (Google Places)",
            status: "skipped",
            source: "Google Places API (New)",
            collectedAt: new Date().toISOString(),
            summary: res.warning ?? "Chave GOOGLE_PLACES_API_KEY não configurada.",
          });
          limitations.push(
            "Google Places API não configurada; critérios de perfil permanecem manuais.",
          );
        } else if (res.place) {
          place = res.place;
          stages.push({
            stage: 3,
            key: "places",
            label: "Coleta de informações públicas (Google Places)",
            status: "completed",
            source: "Google Places API (New)",
            collectedAt: res.place.collectedAt,
            summary: `${res.place.name} · Nota ${res.place.rating ?? "—"} (${res.place.reviewCount ?? 0} avaliações)`,
          });
        } else {
          stages.push({
            stage: 3,
            key: "places",
            label: "Coleta de informações públicas (Google Places)",
            status: "partial",
            source: "Google Places API (New)",
            collectedAt: new Date().toISOString(),
            summary: "Place ID não retornou estabelecimento.",
          });
        }
      } catch (error) {
        stages.push({
          stage: 3,
          key: "places",
          label: "Coleta de informações públicas (Google Places)",
          status: "failed",
          source: "Google Places API (New)",
          collectedAt: new Date().toISOString(),
          summary: "Erro ao consultar Google Places.",
          error: error instanceof Error ? error.message : "Erro desconhecido",
        });
      }
    } else {
      stages.push({
        stage: 3,
        key: "places",
        label: "Coleta de informações públicas (Google Places)",
        status: "skipped",
        source: "Google Places API (New)",
        collectedAt: now,
        summary: "Nenhum Place ID vinculado à empresa.",
      });
    }

    const targetWebsite = data.website?.trim() || place?.website || "";
    let websiteScan: WebsiteTechnicalScan | null = null;
    let pageSpeed: PageSpeedReport | null = null;

    // Stage 4: Website technical scan (SSRF-protected)
    if (targetWebsite) {
      try {
        websiteScan = await scanWebsiteTechnical(targetWebsite);
        stages.push({
          stage: 4,
          key: "website-scan",
          label: "Análise técnica do website",
          status: "completed",
          source: "Scanner técnico Konnexy (SSRF-protected)",
          collectedAt: websiteScan.collectedAt,
          summary: `HTTP ${websiteScan.status} · ${websiteScan.https ? "HTTPS" : "Sem HTTPS"} · ${websiteScan.schemaTypes.length} schemas · ${websiteScan.images.missingAlt} imagens sem ALT`,
        });
      } catch (error) {
        stages.push({
          stage: 4,
          key: "website-scan",
          label: "Análise técnica do website",
          status: "failed",
          source: "Scanner técnico Konnexy",
          collectedAt: new Date().toISOString(),
          summary: "Não foi possível inspecionar o website.",
          error: error instanceof Error ? error.message : "Erro de conexão",
        });
      }

      if (data.includePageSpeed) {
        try {
          pageSpeed = await runPageSpeedAnalysis(targetWebsite, ["mobile", "desktop"]);
          stages.push({
            stage: 5,
            key: "pagespeed",
            label: "PageSpeed Insights (Mobile e Desktop)",
            status: pageSpeed.configured ? "completed" : "skipped",
            source: "Google PageSpeed Insights API v5",
            collectedAt: new Date().toISOString(),
            summary: pageSpeed.configured
              ? `Mobile Perf ${pageSpeed.mobile?.scores.performance ?? "—"} · Desktop Perf ${pageSpeed.desktop?.scores.performance ?? "—"}`
              : (pageSpeed.warning ?? "GOOGLE_PAGESPEED_API_KEY não configurada."),
          });
          if (!pageSpeed.configured) {
            limitations.push(
              "PageSpeed Insights não configurado; métricas Core Web Vitals não coletadas.",
            );
          }
        } catch (error) {
          stages.push({
            stage: 5,
            key: "pagespeed",
            label: "PageSpeed Insights (Mobile e Desktop)",
            status: "failed",
            source: "Google PageSpeed Insights API v5",
            collectedAt: new Date().toISOString(),
            summary: "Falha ao consultar PageSpeed Insights.",
            error: error instanceof Error ? error.message : "Erro na API",
          });
        }
      }
    } else {
      stages.push({
        stage: 4,
        key: "website-scan",
        label: "Análise técnica do website",
        status: "skipped",
        source: "Scanner técnico Konnexy",
        collectedAt: now,
        summary: "Empresa sem website cadastrado.",
      });
    }

    const suggestedChecks = buildChecksFromEvidence({
      companyName: data.companyName,
      city: data.city ?? "",
      place,
      websiteScan,
      pageSpeed,
    });

    return {
      collectedAt: new Date().toISOString(),
      place,
      websiteScan,
      pageSpeed,
      stages,
      suggestedChecks,
      limitations,
    };
  });
