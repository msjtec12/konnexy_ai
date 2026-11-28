import { getServerEnv } from "@/lib/env.server";
import { assertSafePublicUrl } from "@/lib/ssrf.server";

export interface PageSpeedStrategyResult {
  strategy: "mobile" | "desktop";
  collectedAt: string;
  source: "Google PageSpeed Insights API v5";
  scores: {
    performance: number | null;
    seo: number | null;
    accessibility: number | null;
    bestPractices: number | null;
  };
  labMetrics: {
    lcpMs: number | null;
    cls: number | null;
    fcpMs: number | null;
    tbtMs: number | null;
    speedIndexMs: number | null;
  };
  fieldMetrics: {
    available: boolean;
    overallCategory: string | null;
    inpMs: number | null;
    lcpMs: number | null;
    cls: number | null;
    fcpMs: number | null;
  };
}

export interface PageSpeedReport {
  configured: boolean;
  url: string;
  mobile: PageSpeedStrategyResult | null;
  desktop: PageSpeedStrategyResult | null;
  warning?: string;
}

type RawPsiResponse = {
  lighthouseResult?: {
    categories?: Record<string, { score?: number | null }>;
    audits?: Record<string, { numericValue?: number | null }>;
  };
  loadingExperience?: {
    overall_category?: string;
    metrics?: Record<string, { percentile?: number }>;
  };
};

function toPercent(score: number | null | undefined): number | null {
  return typeof score === "number" ? Math.round(score * 100) : null;
}

function toMetric(value: number | null | undefined): number | null {
  return typeof value === "number" && Number.isFinite(value) ? Math.round(value * 100) / 100 : null;
}

async function fetchStrategy(
  url: string,
  strategy: "mobile" | "desktop",
  apiKey: string,
): Promise<PageSpeedStrategyResult> {
  const endpoint = new URL("https://www.googleapis.com/pagespeedonline/v5/runPagespeed");
  endpoint.searchParams.set("url", url);
  endpoint.searchParams.set("strategy", strategy);
  endpoint.searchParams.set("key", apiKey);
  endpoint.searchParams.append("category", "performance");
  endpoint.searchParams.append("category", "seo");
  endpoint.searchParams.append("category", "accessibility");
  endpoint.searchParams.append("category", "best-practices");

  const response = await fetch(endpoint.href, {
    method: "GET",
    signal: AbortSignal.timeout(35_000),
  });

  if (response.status === 429) {
    throw new Error("Limite de requisições do PageSpeed Insights atingido.");
  }
  if (!response.ok) {
    throw new Error(`PageSpeed Insights retornou HTTP ${response.status} (${strategy}).`);
  }

  const data = (await response.json()) as RawPsiResponse;
  const cats = data.lighthouseResult?.categories ?? {};
  const audits = data.lighthouseResult?.audits ?? {};
  const crux = data.loadingExperience;
  const cruxMetrics = crux?.metrics ?? {};

  const inp = cruxMetrics["INTERACTION_TO_NEXT_PAINT"]?.percentile ?? null;
  const fieldLcp = cruxMetrics["LARGEST_CONTENTFUL_PAINT_MS"]?.percentile ?? null;
  const fieldClsRaw = cruxMetrics["CUMULATIVE_LAYOUT_SHIFT_SCORE"]?.percentile;
  const fieldCls = typeof fieldClsRaw === "number" ? fieldClsRaw / 100 : null;
  const fieldFcp = cruxMetrics["FIRST_CONTENTFUL_PAINT_MS"]?.percentile ?? null;

  return {
    strategy,
    collectedAt: new Date().toISOString(),
    source: "Google PageSpeed Insights API v5",
    scores: {
      performance: toPercent(cats["performance"]?.score),
      seo: toPercent(cats["seo"]?.score),
      accessibility: toPercent(cats["accessibility"]?.score),
      bestPractices: toPercent(cats["best-practices"]?.score),
    },
    labMetrics: {
      lcpMs: toMetric(audits["largest-contentful-paint"]?.numericValue),
      cls: toMetric(audits["cumulative-layout-shift"]?.numericValue),
      fcpMs: toMetric(audits["first-contentful-paint"]?.numericValue),
      tbtMs: toMetric(audits["total-blocking-time"]?.numericValue),
      speedIndexMs: toMetric(audits["speed-index"]?.numericValue),
    },
    fieldMetrics: {
      available: Boolean(crux?.overall_category || inp !== null || fieldLcp !== null),
      overallCategory: crux?.overall_category ?? null,
      inpMs: inp,
      lcpMs: fieldLcp,
      cls: fieldCls,
      fcpMs: fieldFcp,
    },
  };
}

export async function runPageSpeedAnalysis(
  rawUrl: string,
  strategies: Array<"mobile" | "desktop"> = ["mobile", "desktop"],
): Promise<PageSpeedReport> {
  const safeUrl = (await assertSafePublicUrl(rawUrl)).href;
  const apiKey = getServerEnv().GOOGLE_PAGESPEED_API_KEY;

  if (!apiKey) {
    return {
      configured: false,
      url: safeUrl,
      mobile: null,
      desktop: null,
      warning:
        "GOOGLE_PAGESPEED_API_KEY não configurada no servidor. Métricas Core Web Vitals indisponíveis até configurar a chave.",
    };
  }

  const [mobile, desktop] = await Promise.all([
    strategies.includes("mobile")
      ? fetchStrategy(safeUrl, "mobile", apiKey)
      : Promise.resolve(null),
    strategies.includes("desktop")
      ? fetchStrategy(safeUrl, "desktop", apiKey)
      : Promise.resolve(null),
  ]);

  return {
    configured: true,
    url: safeUrl,
    mobile,
    desktop,
  };
}
