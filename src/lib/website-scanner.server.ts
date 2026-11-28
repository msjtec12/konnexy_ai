import { safePublicFetch } from "@/lib/ssrf.server";

export interface WebsiteTechnicalScan {
  url: string;
  finalUrl: string;
  status: number;
  collectedAt: string;
  https: boolean;
  redirects: string[];
  title: string | null;
  metaDescription: string | null;
  h1Count: number;
  firstH1: string | null;
  canonical: string | null;
  robotsTxt: { present: boolean; status: number | null; sitemapHints: string[] };
  sitemapXml: { present: boolean; url: string | null; status: number | null };
  schemaTypes: string[];
  openGraph: { title: boolean; description: boolean; image: boolean };
  images: { total: number; missingAlt: number };
  contactLinks: { telCount: number; mailtoCount: number; whatsappCount: number };
  formCount: number;
  faqSignals: boolean;
  brokenLinksChecked: number;
  brokenLinks: Array<{ url: string; status: number | string }>;
  indexingDisclaimer: string;
}

function stripTags(html: string): string {
  return html
    .replace(/<[^>]+>/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

function matchMetaContent(html: string, attrName: string, attrValue: string): string | null {
  const regex = new RegExp(
    `<meta\\b[^>]*${attrName}=["']${attrValue}["'][^>]*content=["']([^"']*)["'][^>]*>|<meta\\b[^>]*content=["']([^"']*)["'][^>]*${attrName}=["']${attrValue}["'][^>]*>`,
    "i",
  );
  const match = regex.exec(html);
  const value = (match?.[1] ?? match?.[2] ?? "").trim();
  return value || null;
}

function extractSchemaTypes(html: string): string[] {
  const types = new Set<string>();
  const scriptRegex =
    /<script\b[^>]*type=["']application\/ld\+json["'][^>]*>([\s\S]*?)<\/script>/gi;
  let match: RegExpExecArray | null;
  while ((match = scriptRegex.exec(html)) !== null) {
    const raw = (match[1] ?? "").trim();
    if (!raw) continue;
    try {
      const parsed: unknown = JSON.parse(raw);
      const collect = (node: unknown) => {
        if (!node || typeof node !== "object") return;
        if (Array.isArray(node)) {
          node.forEach(collect);
          return;
        }
        const rec = node as Record<string, unknown>;
        if (typeof rec["@type"] === "string") types.add(rec["@type"]);
        if (Array.isArray(rec["@type"])) {
          rec["@type"].forEach((t) => {
            if (typeof t === "string") types.add(t);
          });
        }
        if (Array.isArray(rec["@graph"])) {
          rec["@graph"].forEach(collect);
        }
      };
      collect(parsed);
    } catch {
      // Ignore malformed JSON-LD blocks
    }
  }
  return Array.from(types);
}

export function parseHtmlTechnicalSignals(html: string, finalUrl: string) {
  const titleMatch = /<title[^>]*>([\s\S]*?)<\/title>/i.exec(html);
  const title = titleMatch?.[1] ? stripTags(titleMatch[1]) : null;
  const metaDescription = matchMetaContent(html, "name", "description");

  const h1Matches = Array.from(html.matchAll(/<h1\b[^>]*>([\s\S]*?)<\/h1>/gi));
  const firstH1 = h1Matches[0]?.[1] ? stripTags(h1Matches[0][1]) : null;

  const canonicalRegex =
    /<link\b[^>]*rel=["']canonical["'][^>]*href=["']([^"']+)["'][^>]*>|<link\b[^>]*href=["']([^"']+)["'][^>]*rel=["']canonical["'][^>]*>/i;
  const canonicalMatch = canonicalRegex.exec(html);
  const canonical = (canonicalMatch?.[1] ?? canonicalMatch?.[2] ?? "").trim() || null;

  const schemaTypes = extractSchemaTypes(html);

  const openGraph = {
    title: Boolean(matchMetaContent(html, "property", "og:title")),
    description: Boolean(matchMetaContent(html, "property", "og:description")),
    image: Boolean(matchMetaContent(html, "property", "og:image")),
  };

  const imgTags = Array.from(html.matchAll(/<img\b[^>]*>/gi)).map((m) => m[0]);
  const missingAlt = imgTags.filter((tag) => {
    const altMatch = /\balt\s*=\s*["']([^"']*)["']/i.exec(tag);
    return !altMatch || !altMatch[1]?.trim();
  }).length;

  const hrefs = Array.from(html.matchAll(/<a\b[^>]*href=["']([^"']+)["'][^>]*>/gi))
    .map((m) => (m[1] ?? "").trim())
    .filter(Boolean);

  const telCount = hrefs.filter((h) => h.toLowerCase().startsWith("tel:")).length;
  const mailtoCount = hrefs.filter((h) => h.toLowerCase().startsWith("mailto:")).length;
  const whatsappCount = hrefs.filter((h) =>
    /wa\.me\/|api\.whatsapp\.com|whatsapp\.com\/send/i.test(h),
  ).length;

  const formCount = Array.from(html.matchAll(/<form\b[^>]*>/gi)).length;
  const faqSignals =
    schemaTypes.some((t) => t.toLowerCase() === "faqpage") ||
    /perguntas?\s+frequentes|d[uú]vidas?\s+frequentes|\bfaq\b/i.test(html);

  const candidateLinks: string[] = [];
  const seen = new Set<string>();
  for (const href of hrefs) {
    if (
      href.startsWith("#") ||
      href.startsWith("mailto:") ||
      href.startsWith("tel:") ||
      href.startsWith("javascript:")
    ) {
      continue;
    }
    try {
      const resolved = new URL(href, finalUrl);
      if (
        (resolved.protocol === "https:" || resolved.protocol === "http:") &&
        !seen.has(resolved.href)
      ) {
        seen.add(resolved.href);
        candidateLinks.push(resolved.href);
        if (candidateLinks.length >= 6) break;
      }
    } catch {
      // ignore invalid href
    }
  }

  return {
    title,
    metaDescription,
    h1Count: h1Matches.length,
    firstH1,
    canonical,
    schemaTypes,
    openGraph,
    images: { total: imgTags.length, missingAlt },
    contactLinks: { telCount, mailtoCount, whatsappCount },
    formCount,
    faqSignals,
    candidateLinks,
  };
}

export async function scanWebsiteTechnical(rawUrl: string): Promise<WebsiteTechnicalScan> {
  const page = await safePublicFetch(rawUrl, { timeoutMs: 10_000, maxBytes: 1_500_000 });
  const collectedAt = new Date().toISOString();
  const parsedUrl = new URL(page.finalUrl);
  const origin = parsedUrl.origin;
  const signals = parseHtmlTechnicalSignals(page.body, page.finalUrl);

  // Check robots.txt
  let robotsTxt: WebsiteTechnicalScan["robotsTxt"] = {
    present: false,
    status: null,
    sitemapHints: [],
  };
  try {
    const robots = await safePublicFetch(`${origin}/robots.txt`, {
      timeoutMs: 5_000,
      maxBytes: 120_000,
    });
    const sitemapHints = Array.from(robots.body.matchAll(/^sitemap:\s*(\S+)/gim))
      .map((m) => m[1]?.trim() ?? "")
      .filter(Boolean);
    robotsTxt = {
      present: robots.status >= 200 && robots.status < 300 && robots.body.trim().length > 0,
      status: robots.status,
      sitemapHints,
    };
  } catch {
    // robots.txt unavailable
  }

  // Check sitemap.xml
  const sitemapTarget = robotsTxt.sitemapHints[0] ?? `${origin}/sitemap.xml`;
  let sitemapXml: WebsiteTechnicalScan["sitemapXml"] = {
    present: false,
    url: sitemapTarget,
    status: null,
  };
  try {
    const sitemap = await safePublicFetch(sitemapTarget, {
      timeoutMs: 5_000,
      maxBytes: 250_000,
    });
    sitemapXml = {
      present:
        sitemap.status >= 200 &&
        sitemap.status < 300 &&
        /<(urlset|sitemapindex)\b/i.test(sitemap.body),
      url: sitemap.finalUrl,
      status: sitemap.status,
    };
  } catch {
    // sitemap unavailable
  }

  // Sample up to 6 links for broken link detection (SSRF-protected)
  const brokenLinks: Array<{ url: string; status: number | string }> = [];
  await Promise.all(
    signals.candidateLinks.map(async (linkUrl) => {
      try {
        const res = await safePublicFetch(linkUrl, { timeoutMs: 4_000, maxBytes: 8_192 });
        if (res.status >= 400) {
          brokenLinks.push({ url: linkUrl, status: res.status });
        }
      } catch {
        brokenLinks.push({ url: linkUrl, status: "erro-conexao" });
      }
    }),
  );

  return {
    url: rawUrl,
    finalUrl: page.finalUrl,
    status: page.status,
    collectedAt,
    https: parsedUrl.protocol === "https:",
    redirects: page.redirectChain,
    title: signals.title,
    metaDescription: signals.metaDescription,
    h1Count: signals.h1Count,
    firstH1: signals.firstH1,
    canonical: signals.canonical,
    robotsTxt,
    sitemapXml,
    schemaTypes: signals.schemaTypes,
    openGraph: signals.openGraph,
    images: signals.images,
    contactLinks: signals.contactLinks,
    formCount: signals.formCount,
    faqSignals: signals.faqSignals,
    brokenLinksChecked: signals.candidateLinks.length,
    brokenLinks,
    indexingDisclaimer:
      "Indexação no Google não verificada automaticamente (requer Google Search Console autorizado).",
  };
}
