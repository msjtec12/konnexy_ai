import { useState, type FormEvent } from "react";
import { Link, useNavigate } from "@tanstack/react-router";
import { useServerFn } from "@tanstack/react-start";
import { Check, ClipboardCheck, LoaderCircle, Plus, ShieldCheck, Sparkles } from "lucide-react";
import { toast } from "sonner";

import { Button } from "@/components/ui/button";
import {
  categories,
  checksSchema,
  criteria,
  digitalScore,
  scoreLabel,
  type AuditCheck,
} from "@/lib/audit";
import { runAutomatedCollectionFn, type AutomatedAuditPreview } from "@/lib/automation.functions";
import { saveAudit } from "@/lib/data.functions";
import { AccessPrompt, EmptyState, PageHeading, ScoreRing, WorkspaceStatus } from "./shared";
import { useWorkspace } from "./workspace-provider";

export function ManualAudit() {
  const { user, data, refresh, canEdit, loading, error } = useWorkspace();
  const [company, setCompany] = useState("");
  const [notes, setNotes] = useState("");
  const [busy, setBusy] = useState(false);
  const [collecting, setCollecting] = useState(false);
  const [preview, setPreview] = useState<AutomatedAuditPreview | null>(null);
  const [checks, setChecks] = useState<AuditCheck[]>(
    criteria.map((c) => ({ id: c.id, status: "unavailable", evidence: "" })),
  );

  const score = digitalScore(checks);
  const save = useServerFn(saveAudit);
  const runAuto = useServerFn(runAutomatedCollectionFn);
  const navigate = useNavigate();

  const selectedCompany = data?.companies.find((c) => c.id === company);

  const update = (id: string, change: Partial<AuditCheck>) =>
    setChecks((old) => old.map((c) => (c.id === id ? { ...c, ...change } : c)));

  const handleAutomatedCollection = async () => {
    if (!selectedCompany) {
      toast.error("Selecione uma empresa antes de iniciar a coleta automática.");
      return;
    }
    setCollecting(true);
    try {
      const details =
        selectedCompany.details && typeof selectedCompany.details === "object"
          ? selectedCompany.details
          : {};
      const placeId = typeof details["place_id"] === "string" ? details["place_id"] : "";

      const result = await runAuto({
        data: {
          companyName: selectedCompany.name,
          ...(selectedCompany.city ? { city: selectedCompany.city } : {}),
          ...(selectedCompany.website ? { website: selectedCompany.website } : {}),
          ...(placeId ? { placeId } : {}),
          includePageSpeed: true,
        },
      });
      setPreview(result);
      setChecks(result.suggestedChecks);
      toast.success("Coleta automática concluída. Revise as evidências antes de salvar.");
    } catch (err) {
      toast.error(
        err instanceof Error ? err.message : "Não foi possível executar a coleta automática.",
      );
    } finally {
      setCollecting(false);
    }
  };

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    if (!data) return;
    const validation = checksSchema.safeParse(checks);
    if (!validation.success) {
      toast.error(validation.error.issues[0]?.message ?? "Verifique os critérios.");
      return;
    }
    setBusy(true);
    try {
      await save({ data: { company_id: company, checks: validation.data, notes } });
      await refresh();
      toast.success("Auditoria concluída e salva.");
      await navigate({ to: "/historico" });
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Não foi possível salvar.");
    } finally {
      setBusy(false);
    }
  };

  return (
    <>
      <PageHeading
        title="Nova auditoria"
        description="Um diagnóstico transparente. Cada conclusão, uma evidência."
      >
        <span className="tag muted">
          <ClipboardCheck size={12} />
          Manual + Automação assistida
        </span>
      </PageHeading>
      {!user ? (
        <AccessPrompt />
      ) : loading || error ? (
        <WorkspaceStatus />
      ) : !data?.companies.some((c) => !c.archived) ? (
        <section className="panel">
          <EmptyState
            icon={ClipboardCheck}
            title="Vamos conhecer a primeira empresa"
            description="Cadastre uma empresa para começar a avaliar sua presença digital."
          >
            <Button asChild>
              <Link to="/empresas">
                <Plus />
                Cadastrar empresa
              </Link>
            </Button>
          </EmptyState>
        </section>
      ) : (
        <form onSubmit={submit}>
          <div className="audit-layout">
            <div>
              <section className="panel p-5">
                <div className="flex flex-wrap items-end gap-4">
                  <div className="field min-w-0 flex-1">
                    <label htmlFor="audit-company">Empresa a ser auditada *</label>
                    <select
                      id="audit-company"
                      required
                      value={company}
                      onChange={(e) => {
                        setCompany(e.target.value);
                        setPreview(null);
                      }}
                    >
                      <option value="">Selecione uma empresa</option>
                      {data.companies
                        .filter((c) => !c.archived)
                        .map((c) => (
                          <option value={c.id} key={c.id}>
                            {c.name} {c.city ? `· ${c.city}` : ""}
                          </option>
                        ))}
                    </select>
                  </div>
                  <Button
                    type="button"
                    variant="outline"
                    disabled={!company || collecting || !canEdit}
                    onClick={handleAutomatedCollection}
                  >
                    {collecting ? <LoaderCircle className="animate-spin" /> : <Sparkles />}
                    Coleta automática
                  </Button>
                </div>

                {preview && (
                  <div className="mt-4 space-y-2 border-t pt-4 text-xs">
                    <strong className="block">Etapas da coleta automática</strong>
                    {preview.stages.map((st) => (
                      <div
                        key={st.key}
                        className="flex flex-wrap items-center justify-between gap-2 rounded border p-2"
                      >
                        <div>
                          <span className="font-medium">{st.label}</span>
                          <p className="text-[11px] text-muted-foreground">
                            {st.summary} {st.error ? `(${st.error})` : ""}
                          </p>
                        </div>
                        <span
                          className={`tag ${
                            st.status === "completed"
                              ? ""
                              : st.status === "failed"
                                ? "warning"
                                : "muted"
                          }`}
                        >
                          {st.status}
                        </span>
                      </div>
                    ))}
                  </div>
                )}
              </section>

              {categories.map((category) => (
                <section key={category.id} className="audit-category">
                  <h2>
                    {category.label}
                    <span className="tag muted">Peso {category.weight}%</span>
                  </h2>
                  <div className="panel">
                    {criteria
                      .filter((c) => c.category === category.id)
                      .map((item) => {
                        const check = checks.find((c) => c.id === item.id);
                        return (
                          <div className="audit-check" key={item.id}>
                            <div className="audit-check-head">
                              <label htmlFor={`status-${item.id}`} className="font-medium">
                                {item.title}
                              </label>
                              <select
                                id={`status-${item.id}`}
                                className="select-control"
                                value={check?.status ?? "unavailable"}
                                onChange={(e) =>
                                  update(item.id, {
                                    status: e.target.value as AuditCheck["status"],
                                  })
                                }
                              >
                                <option value="unavailable">Não avaliado</option>
                                <option value="pass">Adequado · 100</option>
                                <option value="partial">Parcial · 50</option>
                                <option value="fail">Deficiência confirmada · 0</option>
                              </select>
                            </div>
                            <div className="field">
                              <label
                                htmlFor={`evidence-${item.id}`}
                                className="text-[10px] text-muted-foreground"
                              >
                                Evidência / fonte {check?.status !== "unavailable" ? "*" : ""}
                              </label>
                              <input
                                id={`evidence-${item.id}`}
                                value={check?.evidence ?? ""}
                                onChange={(e) => update(item.id, { evidence: e.target.value })}
                                placeholder="URL da fonte, observação verificada e data"
                                required={check?.status !== "unavailable"}
                                maxLength={3000}
                              />
                            </div>
                          </div>
                        );
                      })}
                  </div>
                </section>
              ))}

              <section className="panel mt-5 p-5">
                <div className="field">
                  <label htmlFor="audit-notes">Observações e resumo do analista</label>
                  <textarea
                    id="audit-notes"
                    value={notes}
                    onChange={(e) => setNotes(e.target.value)}
                    placeholder="Contexto, limitações e informações complementares"
                    maxLength={5000}
                  />
                </div>
              </section>
              <div className="form-actions">
                <Button asChild variant="outline">
                  <Link to="/">Cancelar</Link>
                </Button>
                <Button disabled={busy || !canEdit} type="submit">
                  {busy ? <LoaderCircle className="animate-spin" /> : <Check />}
                  Concluir auditoria
                </Button>
              </div>
            </div>

            <aside className="panel audit-summary">
              <h2>Konnexy Digital Score</h2>
              <ScoreRing score={score.score} />
              <p className="text-center text-sm font-medium">{scoreLabel(score.score)}</p>
              <div className="mt-6 flex justify-between text-xs text-muted-foreground">
                <span>Cobertura da auditoria</span>
                <strong>{score.coverage}%</strong>
              </div>
              <div className="coverage-bar">
                <progress value={score.coverage} max={100} />
              </div>
              <div>
                {score.breakdown.map((c) => (
                  <div className="legend-row" key={c.id}>
                    <span>{c.short}</span>
                    <strong className="text-foreground">
                      {c.score === null ? "—" : Math.round(c.score)}
                    </strong>
                  </div>
                ))}
              </div>
              <div className="mt-5 border-t pt-4 text-[10px] leading-relaxed text-muted-foreground">
                <ShieldCheck className="mb-2 size-4 text-primary" />
                Itens não avaliados não recebem zero. A cobertura considera o peso dos itens com
                evidência. Cada item possui peso igual dentro da categoria.
              </div>
              <p className="mt-3 text-[10px] leading-relaxed text-muted-foreground">
                Metodologia interna Konnexy. Não é uma métrica oficial do Google ou garantia de
                resultados.
              </p>
            </aside>
          </div>
        </form>
      )}
    </>
  );
}
