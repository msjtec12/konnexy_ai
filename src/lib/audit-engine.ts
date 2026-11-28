import { criteria, type AuditCheck } from "@/lib/audit";
import type { PlaceCandidate } from "@/lib/google-places.server";
import type { PageSpeedReport } from "@/lib/pagespeed.server";
import type { WebsiteTechnicalScan } from "@/lib/website-scanner.server";

export interface EvidenceInput {
  companyName: string;
  city: string;
  place: PlaceCandidate | null;
  websiteScan: WebsiteTechnicalScan | null;
  pageSpeed: PageSpeedReport | null;
}

export function buildChecksFromEvidence(input: EvidenceInput): AuditCheck[] {
  const { place, websiteScan, pageSpeed, city } = input;
  const map = new Map<string, AuditCheck>();

  for (const c of criteria) {
    map.set(c.id, { id: c.id, status: "unavailable", evidence: "" });
  }

  // 1. Google Business Profile (via public Google Places data)
  if (place) {
    const hasAddress = Boolean(place.formattedAddress);
    const hasPhone = Boolean(place.phone);
    const hasHours = place.openingHours.length > 0;
    const filled = [hasAddress, hasPhone, hasHours, Boolean(place.website)].filter(Boolean).length;

    map.set("gbp-info", {
      id: "gbp-info",
      status: filled === 4 ? "pass" : filled >= 2 ? "partial" : "fail",
      evidence: `Google Places (${place.collectedAt.slice(0, 10)}): endereço ${hasAddress ? "presente" : "ausente"}, telefone ${hasPhone ? place.phone : "ausente"}, horários ${hasHours ? "informados" : "ausentes"}, site ${place.website ? "informado" : "ausente"}. Status: ${place.businessStatus}.`,
    });

    map.set("gbp-category", {
      id: "gbp-category",
      status: place.primaryCategory ? "pass" : place.categories.length > 0 ? "partial" : "fail",
      evidence: `Google Places (${place.collectedAt.slice(0, 10)}): categoria principal "${place.primaryCategory || "não informada"}"; tipos: ${place.categories.slice(0, 5).join(", ") || "nenhum"}.`,
    });

    const reviews = place.reviewCount ?? 0;
    const rating = place.rating;
    map.set("reputation-reviews", {
      id: "reputation-reviews",
      status:
        rating !== null && rating >= 4.3 && reviews >= 20
          ? "pass"
          : reviews > 0
            ? "partial"
            : "fail",
      evidence: `Google Places (${place.collectedAt.slice(0, 10)}): nota média ${rating ?? "sem nota"} com ${reviews} avaliações públicas.`,
    });
  }

  // 2. Website & Technical SEO
  if (websiteScan) {
    const psiMobile = pageSpeed?.mobile?.scores.performance;
    const psiDesktop = pageSpeed?.desktop?.scores.performance;
    const psiNote =
      psiMobile !== undefined && psiMobile !== null
        ? ` PageSpeed Mobile: ${psiMobile}/100, Desktop: ${psiDesktop ?? "—"}/100.`
        : "";

    map.set("website-https", {
      id: "website-https",
      status: websiteScan.https && websiteScan.status < 400 ? "pass" : "fail",
      evidence: `Scanner técnico (${websiteScan.collectedAt.slice(0, 10)}): ${websiteScan.finalUrl} respondeu HTTP ${websiteScan.status} (${websiteScan.https ? "HTTPS ativo" : "sem HTTPS"}).${psiNote}`,
    });

    const hasTitle = Boolean(websiteScan.title && websiteScan.title.length >= 10);
    const hasDesc = Boolean(
      websiteScan.metaDescription && websiteScan.metaDescription.length >= 30,
    );
    const hasH1 = websiteScan.h1Count === 1;
    const metaScore = [hasTitle, hasDesc, hasH1, Boolean(websiteScan.canonical)].filter(
      Boolean,
    ).length;

    map.set("website-meta", {
      id: "website-meta",
      status: metaScore >= 4 ? "pass" : metaScore >= 2 ? "partial" : "fail",
      evidence: `Scanner técnico (${websiteScan.collectedAt.slice(0, 10)}): title ${hasTitle ? `"${websiteScan.title?.slice(0, 60)}"` : "ausente/curto"}, meta description ${hasDesc ? "presente" : "ausente/curta"}, H1=${websiteScan.h1Count}, canonical=${websiteScan.canonical ? "sim" : "não"}, robots.txt=${websiteScan.robotsTxt.present ? "sim" : "não"}, sitemap=${websiteScan.sitemapXml.present ? "sim" : "não"}, imagens sem ALT=${websiteScan.images.missingAlt}/${websiteScan.images.total}.`,
    });

    // Local content signal
    const cityMentioned =
      Boolean(city.trim()) &&
      [websiteScan.title, websiteScan.metaDescription, websiteScan.firstH1]
        .filter(Boolean)
        .join(" ")
        .toLowerCase()
        .includes(city.trim().toLowerCase());

    map.set("local-content", {
      id: "local-content",
      status: cityMentioned ? "pass" : "partial",
      evidence: `Scanner técnico (${websiteScan.collectedAt.slice(0, 10)}): ${cityMentioned ? `cidade "${city}" identificada nos elementos principais da página` : `cidade "${city || "não informada"}" não encontrada em title/meta/H1`}. ${websiteScan.indexingDisclaimer}`,
    });

    // Conversion contact signal
    const totalContacts =
      websiteScan.contactLinks.telCount +
      websiteScan.contactLinks.mailtoCount +
      websiteScan.contactLinks.whatsappCount +
      websiteScan.formCount;

    map.set("conversion-contact", {
      id: "conversion-contact",
      status:
        websiteScan.contactLinks.whatsappCount > 0 ||
        (websiteScan.contactLinks.telCount > 0 && websiteScan.formCount > 0)
          ? "pass"
          : totalContacts > 0
            ? "partial"
            : "fail",
      evidence: `Scanner técnico (${websiteScan.collectedAt.slice(0, 10)}): WhatsApp=${websiteScan.contactLinks.whatsappCount}, tel=${websiteScan.contactLinks.telCount}, mailto=${websiteScan.contactLinks.mailtoCount}, formulários=${websiteScan.formCount}.`,
    });

    // GEO & AEO (technical & editorial readiness — never claims AI recommendations)
    map.set("geo-faq", {
      id: "geo-faq",
      status: websiteScan.faqSignals ? "pass" : "fail",
      evidence: `Preparação editorial GEO/AEO (${websiteScan.collectedAt.slice(0, 10)}): ${websiteScan.faqSignals ? "seção ou schema FAQ detectado na página" : "nenhum sinal de FAQ ou perguntas frequentes detectado na página inicial"}.`,
    });

    const hasOrgSchema = websiteScan.schemaTypes.some((t) =>
      /localbusiness|organization|store|medicalbusiness|legalservice|restaurant|professionalservice/i.test(
        t,
      ),
    );
    map.set("geo-schema", {
      id: "geo-schema",
      status: hasOrgSchema ? "pass" : websiteScan.schemaTypes.length > 0 ? "partial" : "fail",
      evidence: `Preparação técnica GEO/AEO (${websiteScan.collectedAt.slice(0, 10)}): JSON-LD Schema.org encontrados: ${websiteScan.schemaTypes.join(", ") || "nenhum"}; Open Graph completo: ${websiteScan.openGraph.title && websiteScan.openGraph.description && websiteScan.openGraph.image ? "sim" : "parcial/ausente"}.`,
    });
  }

  // Note: local-nap, reputation-replies and conversion-ready remain 'unavailable'
  // unless verified manually by the analyst (never assigned zero when unavailable).

  return criteria.map((c) => map.get(c.id)!);
}
