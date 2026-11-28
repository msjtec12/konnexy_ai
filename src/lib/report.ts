import { checksSchema, criteria, digitalScore, money, packages, scoreLabel } from "./audit";
import type { CompetitorRecord } from "./competitors.functions";
import type { Workspace } from "./data.functions";

export interface ExportReportOptions {
  competitors?: CompetitorRecord[];
  download?: boolean;
}

const BRAND_DARK: [number, number, number] = [20, 36, 43];
const BRAND_TEAL: [number, number, number] = [25, 77, 87];
const TEXT_DARK: [number, number, number] = [31, 41, 55];
const TEXT_MUTED: [number, number, number] = [100, 116, 139];
const BORDER_LIGHT: [number, number, number] = [226, 232, 240];
const BG_SOFT: [number, number, number] = [248, 250, 252];

function scoreRgb(score: number | null): [number, number, number] {
  if (score === null) return [148, 163, 184];
  if (score >= 75) return [22, 163, 74];
  if (score >= 40) return [217, 119, 6];
  return [220, 38, 38];
}

export async function exportReport(
  workspace: Workspace,
  auditId: string,
  kind: "summary" | "technical" | "proposal" = "technical",
  executive = "",
  options: ExportReportOptions = {},
) {
  const audit = workspace.audits.find((a) => a.id === auditId);
  if (!audit) throw new Error("Selecione uma auditoria.");
  const company = workspace.companies.find((c) => c.id === audit.company_id);
  if (!company) throw new Error("Empresa indisponível.");

  const checks = checksSchema.parse(audit.checks);
  const result = digitalScore(checks);
  const proposal =
    kind === "proposal" ? workspace.proposals.find((p) => p.audit_id === auditId) : undefined;
  if (kind === "proposal" && !proposal) {
    throw new Error("Gere uma proposta para esta auditoria primeiro.");
  }

  const { jsPDF } = await import("jspdf");
  const doc = new jsPDF({ unit: "mm", format: "a4" });
  const pageWidth = 210;
  const marginX = 20;
  const contentWidth = pageWidth - marginX * 2;
  const maxY = 272;

  const docTitle =
    kind === "proposal"
      ? "Proposta Comercial Personalizada"
      : kind === "summary"
        ? "Diagnóstico Comercial Resumido"
        : "Auditoria Técnica Completa";

  // =========================================================================
  // PAGE 1 — PROFESSIONAL COVER PAGE
  // =========================================================================
  doc.setFillColor(...BRAND_DARK);
  doc.rect(0, 0, pageWidth, 108, "F");

  // Brand monogram badge
  doc.setFillColor(...BRAND_TEAL);
  doc.roundedRect(marginX, 20, 14, 14, 3, 3, "F");
  doc.setTextColor(255, 255, 255);
  doc.setFont("helvetica", "bold");
  doc.setFontSize(14);
  doc.text("K.", marginX + 4.2, 29.5);

  doc.setFontSize(18);
  doc.text("KONNEXY AUDIT AI", marginX + 19, 27);
  doc.setFont("helvetica", "normal");
  doc.setFontSize(9);
  doc.setTextColor(186, 214, 220);
  doc.text("INTELIGÊNCIA DIGITAL BASEADA EM EVIDÊNCIAS", marginX + 19, 33);

  doc.setTextColor(255, 255, 255);
  doc.setFont("helvetica", "bold");
  doc.setFontSize(22);
  const titleLines = doc.splitTextToSize(docTitle, contentWidth) as string[];
  doc.text(titleLines, marginX, 58);

  doc.setFont("helvetica", "normal");
  doc.setFontSize(13);
  doc.setTextColor(226, 232, 240);
  doc.text(company.name, marginX, 78);

  const metaLine = [company.segment, company.city, company.state].filter(Boolean).join(" · ");
  if (metaLine) {
    doc.setFontSize(10);
    doc.text(metaLine, marginX, 86);
  }
  doc.setFontSize(9);
  doc.text(
    `Emitido em ${new Date(audit.created_at).toLocaleDateString("pt-BR")} · Documento confidencial`,
    marginX,
    96,
  );

  // Score Summary Card on Cover
  doc.setFillColor(...BG_SOFT);
  doc.setDrawColor(...BORDER_LIGHT);
  doc.roundedRect(marginX, 122, contentWidth, 56, 3, 3, "FD");

  const badgeColor = scoreRgb(result.score);
  doc.setFillColor(...badgeColor);
  doc.roundedRect(marginX + 8, 132, 38, 36, 3, 3, "F");
  doc.setTextColor(255, 255, 255);
  doc.setFont("helvetica", "bold");
  doc.setFontSize(24);
  doc.text(result.score === null ? "—" : String(result.score), marginX + 27, 151, {
    align: "center",
  });
  doc.setFontSize(8);
  doc.setFont("helvetica", "normal");
  doc.text("DE 100 PONTOS", marginX + 27, 160, { align: "center" });

  doc.setTextColor(...TEXT_DARK);
  doc.setFont("helvetica", "bold");
  doc.setFontSize(14);
  doc.text(`Konnexy Digital Score: ${scoreLabel(result.score)}`, marginX + 54, 141);

  doc.setFont("helvetica", "normal");
  doc.setFontSize(10);
  doc.setTextColor(...TEXT_MUTED);
  doc.text(`Cobertura ponderada verificada: ${result.coverage}%`, marginX + 54, 150);

  // Coverage progress bar
  doc.setFillColor(226, 232, 240);
  doc.roundedRect(marginX + 54, 155, contentWidth - 62, 4, 2, 2, "F");
  doc.setFillColor(...BRAND_TEAL);
  doc.roundedRect(
    marginX + 54,
    155,
    Math.max(2, ((contentWidth - 62) * result.coverage) / 100),
    4,
    2,
    2,
    "F",
  );

  doc.setFontSize(8);
  doc.text(
    "Metodologia interna Konnexy. Critérios indisponíveis não recebem nota zero.",
    marginX + 54,
    168,
  );

  // Executive summary box on cover
  doc.setTextColor(...TEXT_DARK);
  doc.setFont("helvetica", "bold");
  doc.setFontSize(12);
  doc.text("Sumário Executivo", marginX, 195);
  doc.setFont("helvetica", "normal");
  doc.setFontSize(10);
  const execText =
    executive.trim() ||
    audit.notes.trim() ||
    "Auditoria fundamentada exclusivamente nas evidências documentadas neste relatório. Sem promessa de posicionamento orgânico ou previsão fictícia de receita.";
  const execLines = doc.splitTextToSize(execText, contentWidth) as string[];
  doc.text(execLines.slice(0, 10), marginX, 203);

  // =========================================================================
  // CONTENT PAGES
  // =========================================================================
  doc.addPage();
  let y = 26;

  const ensureSpace = (neededMm: number) => {
    if (y + neededMm > maxY) {
      doc.addPage();
      y = 26;
    }
  };

  const sectionHeading = (title: string) => {
    ensureSpace(16);
    y += 4;
    doc.setFillColor(...BRAND_TEAL);
    doc.rect(marginX, y - 4.5, 3, 6, "F");
    doc.setTextColor(...BRAND_DARK);
    doc.setFont("helvetica", "bold");
    doc.setFontSize(13);
    doc.text(title, marginX + 6, y);
    y += 7;
    doc.setFont("helvetica", "normal");
    doc.setTextColor(...TEXT_DARK);
  };

  const paragraph = (text: string, size = 10, muted = false) => {
    doc.setFontSize(size);
    doc.setTextColor(...(muted ? TEXT_MUTED : TEXT_DARK));
    const lines = doc.splitTextToSize(text, contentWidth) as string[];
    const lineHeight = size * 0.45 + 1.4;
    for (const item of lines) {
      ensureSpace(lineHeight + 2);
      doc.text(item, marginX, y);
      y += lineHeight;
    }
    y += 2;
  };

  // Vector Bar Chart — Categories Breakdown
  sectionHeading("Desempenho por Categoria (Gráfico)");
  for (const cat of result.breakdown) {
    ensureSpace(15);
    doc.setFont("helvetica", "bold");
    doc.setFontSize(9.5);
    doc.setTextColor(...TEXT_DARK);
    doc.text(`${cat.label} (Peso ${cat.weight}%)`, marginX, y);
    doc.setFont("helvetica", "normal");
    doc.setTextColor(...TEXT_MUTED);
    const labelRight =
      cat.score === null
        ? `Não avaliado · Cob. ${Math.round(cat.coverage)}%`
        : `${Math.round(cat.score)}/100 · Cob. ${Math.round(cat.coverage)}%`;
    doc.text(labelRight, pageWidth - marginX, y, { align: "right" });

    y += 2.5;
    doc.setFillColor(226, 232, 240);
    doc.roundedRect(marginX, y, contentWidth, 4.5, 1.5, 1.5, "F");
    if (cat.score !== null) {
      const barColor = scoreRgb(cat.score);
      doc.setFillColor(...barColor);
      doc.roundedRect(
        marginX,
        y,
        Math.max(2, (contentWidth * cat.score) / 100),
        4.5,
        1.5,
        1.5,
        "F",
      );
    }
    y += 9.5;
  }

  // Evidence & Issues
  sectionHeading("Evidências e Pontos de Atenção");
  const filteredChecks = checks.filter(
    (c) => kind === "technical" || c.status === "fail" || c.status === "partial",
  );
  if (!filteredChecks.length) {
    paragraph("Nenhuma deficiência registrada nos critérios filtrados.", 10, true);
  } else {
    for (const c of filteredChecks) {
      const label = criteria.find((x) => x.id === c.id)?.title ?? c.id;
      const statusLabel = {
        pass: "Adequado",
        partial: "Parcial",
        fail: "Deficiência confirmada",
        unavailable: "Não avaliado",
      }[c.status];
      ensureSpace(16);
      doc.setFont("helvetica", "bold");
      doc.setFontSize(10);
      doc.setTextColor(...TEXT_DARK);
      doc.text(`${label} — ${statusLabel}`, marginX, y);
      y += 5;
      doc.setFont("helvetica", "normal");
      paragraph(`Evidência: ${c.evidence || "Informação indisponível."}`, 9.5, true);
    }
  }

  // Competitors Comparison (if provided)
  if (options.competitors && options.competitors.length > 0) {
    sectionHeading("Comparação de Concorrentes (Dados Públicos)");
    for (const comp of options.competitors) {
      ensureSpace(14);
      doc.setFont("helvetica", "bold");
      doc.setFontSize(10);
      doc.setTextColor(...TEXT_DARK);
      doc.text(comp.name, marginX, y);
      y += 4.5;
      doc.setFont("helvetica", "normal");
      paragraph(
        `Categoria: ${comp.category || "n/d"} · Nota: ${comp.rating ?? "—"} (${comp.review_count ?? 0} avaliações) · Perf: ${comp.performance_score ?? "—"} · SEO: ${comp.seo_score ?? "—"} · HTTPS: ${comp.has_https ? "Sim" : "n/d"} · Fonte: ${comp.source}`,
        9,
        true,
      );
    }
  }

  // Action Plan
  sectionHeading("Plano de Ação Priorizado");
  const auditTasks = workspace.tasks.filter((t) => t.audit_id === auditId);
  if (!auditTasks.length) {
    paragraph("Plano de ação ainda não gerado para esta auditoria.", 10, true);
  } else {
    for (const task of auditTasks) {
      ensureSpace(14);
      doc.setFont("helvetica", "bold");
      doc.setFontSize(9.5);
      doc.setTextColor(...TEXT_DARK);
      doc.text(
        `[${task.completed ? "Concluída" : "Pendente"} · ${task.horizon} dias] ${task.title}`,
        marginX,
        y,
      );
      y += 4.5;
      doc.setFont("helvetica", "normal");
      paragraph(`Evidência vinculada: ${task.evidence}`, 9, true);
    }
  }

  // Commercial Proposal
  if (kind === "proposal" && proposal) {
    sectionHeading("Proposta Comercial e Investimento");
    const pkg = packages.find((p) => p.id === proposal.package_id);
    ensureSpace(34);
    doc.setFillColor(...BG_SOFT);
    doc.setDrawColor(...BORDER_LIGHT);
    doc.roundedRect(marginX, y, contentWidth, 28, 2, 2, "FD");
    doc.setFont("helvetica", "bold");
    doc.setFontSize(12);
    doc.setTextColor(...BRAND_DARK);
    doc.text(pkg?.name ?? proposal.package_id, marginX + 6, y + 8);
    doc.setFont("helvetica", "normal");
    doc.setFontSize(10);
    doc.setTextColor(...TEXT_DARK);
    doc.text(
      `Implantação / pagamento único: ${money(proposal.setup)}   ·   Mensalidade: ${money(proposal.monthly)}`,
      marginX + 6,
      y + 16,
    );
    doc.setFontSize(9);
    doc.setTextColor(...TEXT_MUTED);
    doc.text(
      `Verba de anúncios (paga diretamente às plataformas, separada): ${money(proposal.ads_budget)}`,
      marginX + 6,
      y + 23,
    );
    y += 34;

    if (pkg?.services.length) {
      pkg.services.forEach((s) => paragraph(`• ${s}`, 9.5));
    }
    paragraph(`Justificativa baseada em evidências: ${proposal.justification}`, 9.5, true);
  }

  // Sources & Limitations
  sectionHeading("Fontes, Metodologia e Limitações");
  paragraph(
    "As conclusões deste documento refletem exclusivamente as evidências registradas na data da auditoria. Itens não avaliados são excluídos do cálculo do Konnexy Digital Score e reduzem a cobertura. Posições orgânicas no Google, indexação no Search Console e recomendações por modelos de IA não são garantidas nem afirmadas sem medição por fonte autorizada. Revisão humana obrigatória antes do envio comercial.",
    9,
    true,
  );

  // Page numbers & running header on pages 2..N
  const totalPages = doc.getNumberOfPages();
  for (let i = 1; i <= totalPages; i += 1) {
    doc.setPage(i);
    if (i > 1) {
      doc.setFontSize(8);
      doc.setTextColor(...TEXT_MUTED);
      doc.text(`KONNEXY AUDIT AI · ${company.name}`, marginX, 13);
      doc.setDrawColor(...BORDER_LIGHT);
      doc.line(marginX, 16, pageWidth - marginX, 16);
    }
    doc.setFontSize(8);
    doc.setTextColor(...TEXT_MUTED);
    doc.text(
      `Konnexy Audit AI · Documento confidencial · Página ${i} de ${totalPages}`,
      marginX,
      289,
    );
  }

  if (options.download !== false) {
    doc.save(`Konnexy-${company.name.replace(/[^\p{L}\p{N}-]/gu, "-")}-${kind}.pdf`);
  }

  return { pages: totalPages, score: result.score, coverage: result.coverage };
}
