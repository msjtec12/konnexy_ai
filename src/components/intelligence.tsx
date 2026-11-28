import { useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { BrainCircuit, LoaderCircle, ShieldCheck, Sparkles } from "lucide-react";
import { toast } from "sonner";

import { Button } from "@/components/ui/button";
import { generateAiDiagnosticFn, listAiDiagnosticsFn } from "@/lib/ai.functions";
import { getIntegrationStatus } from "@/lib/data.functions";
import { AccessPrompt, dateLabel, EmptyState, PageHeading, WorkspaceStatus } from "./shared";
import { useWorkspace } from "./workspace-provider";

export function IntelligenceModule() {
  const { user, data, loading, error, canEdit } = useWorkspace();
  const [auditId, setAuditId] = useState("");
  const [provider, setProvider] = useState<"openai" | "gemini">("gemini");
  const [busy, setBusy] = useState(false);

  const queryClient = useQueryClient();
  const listDiagnostics = useServerFn(listAiDiagnosticsFn);
  const generateDiagnostic = useServerFn(generateAiDiagnosticFn);
  const fetchIntegrations = useServerFn(getIntegrationStatus);

  const statusQuery = useQuery({
    queryKey: ["integration-status"],
    queryFn: () => fetchIntegrations(),
    staleTime: 60_000,
  });

  const diagnosticsQuery = useQuery({
    queryKey: ["ai-diagnostics", auditId],
    queryFn: () => listDiagnostics({ data: auditId ? { audit_id: auditId } : {} }),
    enabled: Boolean(user),
  });

  const handleGenerate = async () => {
    if (!auditId) {
      toast.error("Selecione uma auditoria concluída.");
      return;
    }
    setBusy(true);
    try {
      await generateDiagnostic({ data: { audit_id: auditId, provider } });
      await queryClient.invalidateQueries({ queryKey: ["ai-diagnostics"] });
      toast.success("Diagnóstico de IA gerado a partir das evidências.");
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Não foi possível gerar o diagnóstico.");
    } finally {
      setBusy(false);
    }
  };

  const audits = data?.audits ?? [];
  const diagnostics = diagnosticsQuery.data ?? [];
  const hasAnyAi = Boolean(statusQuery.data?.openai || statusQuery.data?.gemini);

  return (
    <>
      <PageHeading
        title="Konnexy Intelligence"
        description="Diagnósticos executivos e argumentação comercial baseados exclusivamente nas evidências coletadas."
      />

      {!user ? (
        <AccessPrompt />
      ) : loading || error ? (
        <WorkspaceStatus />
      ) : (
        <>
          {!hasAnyAi && (
            <div className="mb-5 flex items-center gap-3 rounded-md border bg-warning-soft p-4 text-xs text-warning">
              <ShieldCheck className="size-5 shrink-0" />
              <span>
                Configure <code>OPENAI_API_KEY</code> ou <code>GEMINI_API_KEY</code> no servidor
                para gerar diagnósticos assistidos. O Digital Score permanece 100% determinístico e
                nunca é alterado pela IA.
              </span>
            </div>
          )}

          <div className="filter-bar">
            <select
              className="select-control flex-1"
              aria-label="Selecionar auditoria para IA"
              value={auditId}
              onChange={(e) => setAuditId(e.target.value)}
            >
              <option value="">Selecione uma auditoria</option>
              {audits.map((a) => (
                <option key={a.id} value={a.id}>
                  {data?.companies.find((c) => c.id === a.company_id)?.name} · Score{" "}
                  {a.score ?? "—"} · {dateLabel(a.created_at)}
                </option>
              ))}
            </select>

            <select
              className="select-control"
              aria-label="Provedor de IA"
              value={provider}
              onChange={(e) => setProvider(e.target.value as "openai" | "gemini")}
            >
              <option value="gemini">Google Gemini</option>
              <option value="openai">OpenAI</option>
            </select>

            <Button disabled={!auditId || busy || !canEdit} onClick={handleGenerate}>
              {busy ? <LoaderCircle className="animate-spin" /> : <Sparkles />}
              Gerar diagnóstico
            </Button>
          </div>

          {!diagnostics.length ? (
            <section className="panel">
              <EmptyState
                icon={BrainCircuit}
                title="Nenhum diagnóstico de IA gerado"
                description="Selecione uma auditoria com evidências registradas para gerar resumo executivo, diagnóstico, oportunidades e argumentação comercial."
              />
            </section>
          ) : (
            <div className="grid gap-5">
              {diagnostics.map((item) => {
                const audit = audits.find((a) => a.id === item.audit_id);
                const companyName =
                  data?.companies.find((c) => c.id === audit?.company_id)?.name ?? "Empresa";
                return (
                  <article key={item.id} className="panel p-6">
                    <div className="mb-4 flex flex-wrap items-center justify-between gap-2 border-b pb-3">
                      <div>
                        <h2 className="text-base font-semibold">{companyName}</h2>
                        <p className="text-xs text-muted-foreground">
                          {item.provider.toUpperCase()} ({item.model}) ·{" "}
                          {dateLabel(item.created_at)} · Tokens:{" "}
                          {item.prompt_tokens + item.completion_tokens}
                        </p>
                      </div>
                      <span className="tag muted">Score preservado: {audit?.score ?? "—"}/100</span>
                    </div>

                    <div className="grid gap-4 text-xs leading-relaxed">
                      <div>
                        <strong className="block text-sm">Resumo executivo</strong>
                        <p className="mt-1 text-muted-foreground">
                          {item.payload.executiveSummary}
                        </p>
                      </div>
                      <div>
                        <strong className="block text-sm">Diagnóstico</strong>
                        <p className="mt-1 text-muted-foreground">{item.payload.diagnosis}</p>
                      </div>
                      <div className="grid gap-4 md:grid-cols-2">
                        <div>
                          <strong className="block text-sm">Problemas críticos</strong>
                          <ul className="mt-1 list-disc pl-4 text-muted-foreground">
                            {item.payload.criticalIssues.map((x) => (
                              <li key={x}>{x}</li>
                            ))}
                          </ul>
                        </div>
                        <div>
                          <strong className="block text-sm">Oportunidades</strong>
                          <ul className="mt-1 list-disc pl-4 text-muted-foreground">
                            {item.payload.opportunities.map((x) => (
                              <li key={x}>{x}</li>
                            ))}
                          </ul>
                        </div>
                      </div>
                      <div>
                        <strong className="block text-sm">Recomendações e plano de ação</strong>
                        <ul className="mt-1 list-disc pl-4 text-muted-foreground">
                          {item.payload.recommendations.map((x) => (
                            <li key={x}>{x}</li>
                          ))}
                        </ul>
                      </div>
                      <div className="rounded-md bg-muted/40 p-3">
                        <strong className="block text-sm">Argumentação comercial</strong>
                        <p className="mt-1 text-muted-foreground">
                          {item.payload.commercialArgument}
                        </p>
                      </div>
                    </div>
                  </article>
                );
              })}
            </div>
          )}
        </>
      )}
    </>
  );
}
