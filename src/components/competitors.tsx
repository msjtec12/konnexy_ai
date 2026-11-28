import { useState, type FormEvent } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import {
  ArrowUpRight,
  Check,
  LoaderCircle,
  Plus,
  Search,
  ShieldCheck,
  Star,
  Trash2,
  Users,
} from "lucide-react";
import { toast } from "sonner";

import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogTitle } from "@/components/ui/dialog";
import { searchPlacesFn } from "@/lib/automation.functions";
import {
  deleteCompetitor,
  listCompetitors,
  saveCompetitor,
  type CompetitorRecord,
} from "@/lib/competitors.functions";
import type { PlaceCandidate } from "@/lib/google-places.server";
import { AccessPrompt, EmptyState, PageHeading, WorkspaceStatus } from "./shared";
import { useWorkspace } from "./workspace-provider";

export function CompetitorsModule() {
  const { user, data, loading, error, canEdit } = useWorkspace();
  const [companyId, setCompanyId] = useState("");
  const [dialogOpen, setDialogOpen] = useState(false);
  const [placesQuery, setPlacesQuery] = useState("");
  const [placesResults, setPlacesResults] = useState<PlaceCandidate[]>([]);
  const [searchingPlaces, setSearchingPlaces] = useState(false);
  const [busy, setBusy] = useState(false);

  const queryClient = useQueryClient();
  const fetchList = useServerFn(listCompetitors);
  const createCompetitor = useServerFn(saveCompetitor);
  const removeCompetitor = useServerFn(deleteCompetitor);
  const searchPlaces = useServerFn(searchPlacesFn);

  const competitorsQuery = useQuery({
    queryKey: ["competitors", companyId],
    queryFn: () => fetchList({ data: companyId ? { company_id: companyId } : {} }),
    enabled: Boolean(user),
  });

  const companies = data?.companies.filter((c) => !c.archived) ?? [];
  const list = competitorsQuery.data ?? [];

  const handlePlacesSearch = async () => {
    if (placesQuery.trim().length < 2) return;
    setSearchingPlaces(true);
    try {
      const selectedCompany = companies.find((c) => c.id === companyId);
      const res = await searchPlaces({
        data: {
          query: placesQuery.trim(),
          ...(selectedCompany?.city ? { location: selectedCompany.city } : {}),
          maxResults: 5,
        },
      });
      if (!res.configured) {
        toast.info(res.warning ?? "Google Places não configurado. Use o cadastro manual.");
      }
      setPlacesResults(res.candidates);
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Erro ao pesquisar concorrentes.");
    } finally {
      setSearchingPlaces(false);
    }
  };

  const importCandidate = async (candidate: PlaceCandidate) => {
    if (!companyId) {
      toast.error("Selecione a empresa de referência antes de importar.");
      return;
    }
    setBusy(true);
    try {
      await createCompetitor({
        data: {
          company_id: companyId,
          name: candidate.name,
          place_id: candidate.placeId,
          website: candidate.website,
          category: candidate.primaryCategory,
          rating: candidate.rating,
          review_count: candidate.reviewCount,
          has_https: candidate.website ? candidate.website.startsWith("https://") : null,
          source: "Google Places API (New)",
          notes: candidate.formattedAddress,
        },
      });
      await queryClient.invalidateQueries({ queryKey: ["competitors"] });
      toast.success(`Concorrente "${candidate.name}" adicionado.`);
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Não foi possível salvar.");
    } finally {
      setBusy(false);
    }
  };

  const handleManualSubmit = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const form = new FormData(e.currentTarget);
    const targetCompanyId = String(form.get("company_id") ?? companyId);
    if (!targetCompanyId) {
      toast.error("Selecione a empresa de referência.");
      return;
    }
    setBusy(true);
    try {
      const ratingRaw = String(form.get("rating") ?? "").trim();
      const reviewsRaw = String(form.get("review_count") ?? "").trim();
      const perfRaw = String(form.get("performance_score") ?? "").trim();
      const seoRaw = String(form.get("seo_score") ?? "").trim();
      const website = String(form.get("website") ?? "").trim();

      await createCompetitor({
        data: {
          company_id: targetCompanyId,
          name: String(form.get("name") ?? "").trim(),
          category: String(form.get("category") ?? "").trim(),
          website,
          rating: ratingRaw ? Number(ratingRaw) : null,
          review_count: reviewsRaw ? Number(reviewsRaw) : null,
          performance_score: perfRaw ? Number(perfRaw) : null,
          seo_score: seoRaw ? Number(seoRaw) : null,
          has_https: website ? website.startsWith("https://") : null,
          has_whatsapp: form.get("has_whatsapp") === "on",
          has_schema: form.get("has_schema") === "on",
          notes: String(form.get("notes") ?? "").trim(),
          source: "manual",
        },
      });
      await queryClient.invalidateQueries({ queryKey: ["competitors"] });
      setDialogOpen(false);
      toast.success("Concorrente salvo com evidências.");
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Não foi possível salvar o concorrente.");
    } finally {
      setBusy(false);
    }
  };

  const handleDelete = async (item: CompetitorRecord) => {
    try {
      await removeCompetitor({ data: { id: item.id } });
      await queryClient.invalidateQueries({ queryKey: ["competitors"] });
      toast.success("Concorrente removido.");
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Erro ao remover.");
    }
  };

  return (
    <>
      <PageHeading
        title="Concorrentes"
        description="Comparação competitiva baseada exclusivamente em evidências verificáveis."
      >
        <Button
          disabled={!user || !canEdit || !companies.length}
          onClick={() => setDialogOpen(true)}
        >
          <Plus />
          Adicionar concorrente
        </Button>
      </PageHeading>

      {!user ? (
        <AccessPrompt />
      ) : loading || error ? (
        <WorkspaceStatus />
      ) : (
        <>
          <div className="filter-bar">
            <select
              className="select-control flex-1"
              aria-label="Filtrar por empresa"
              value={companyId}
              onChange={(e) => setCompanyId(e.target.value)}
            >
              <option value="">Todas as empresas</option>
              {companies.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name} {c.city ? `· ${c.city}` : ""}
                </option>
              ))}
            </select>
            <span className="text-xs text-muted-foreground">{list.length} concorrentes</span>
          </div>

          <section className="panel mb-6 p-5">
            <h2 className="text-sm font-semibold">Pesquisar concorrentes via Google Places</h2>
            <p className="mt-1 text-xs text-muted-foreground">
              Selecione a empresa acima e busque estabelecimentos do mesmo segmento. Faturamento,
              tráfego e verba de mídia nunca são inventados.
            </p>
            <div className="mt-4 flex flex-wrap gap-3">
              <div className="field min-w-0 flex-1">
                <input
                  aria-label="Buscar concorrentes no Google Places"
                  placeholder="Ex.: clínica odontológica, pizzaria, advocacia..."
                  value={placesQuery}
                  onChange={(e) => setPlacesQuery(e.target.value)}
                />
              </div>
              <Button
                type="button"
                variant="outline"
                disabled={searchingPlaces || !canEdit}
                onClick={handlePlacesSearch}
              >
                {searchingPlaces ? <LoaderCircle className="animate-spin" /> : <Search />}
                Pesquisar API
              </Button>
            </div>
            {placesResults.length > 0 && (
              <div className="mt-4 grid gap-2">
                {placesResults.map((cand) => (
                  <div
                    key={cand.placeId}
                    className="flex flex-wrap items-center justify-between gap-3 rounded-md border p-3 text-xs"
                  >
                    <div>
                      <strong className="font-medium">{cand.name}</strong>
                      <p className="text-muted-foreground">
                        {cand.primaryCategory || "Categoria n/d"} · Nota {cand.rating ?? "—"} (
                        {cand.reviewCount ?? 0} avaliações) · {cand.formattedAddress}
                      </p>
                    </div>
                    <Button
                      size="sm"
                      variant="outline"
                      disabled={busy || !companyId}
                      onClick={() => importCandidate(cand)}
                    >
                      <Plus />
                      Importar
                    </Button>
                  </div>
                ))}
              </div>
            )}
          </section>

          <section className="panel">
            {!list.length ? (
              <EmptyState
                icon={Users}
                title="Nenhum concorrente cadastrado"
                description="Adicione concorrentes manualmente ou via Google Places para comparar nota média, avaliações, website e recursos de conversão."
              >
                {canEdit && companies.length > 0 && (
                  <Button variant="outline" onClick={() => setDialogOpen(true)}>
                    <Plus />
                    Cadastrar primeiro concorrente
                  </Button>
                )}
              </EmptyState>
            ) : (
              <div className="table-scroll">
                <table className="data-table">
                  <thead>
                    <tr>
                      <th>CONCORRENTE</th>
                      <th>EMPRESA REF.</th>
                      <th>AVALIAÇÕES</th>
                      <th>WEBSITE / HTTPS</th>
                      <th>CONVERSÃO & SEO</th>
                      <th>FONTE</th>
                      <th>AÇÕES</th>
                    </tr>
                  </thead>
                  <tbody>
                    {list.map((item) => (
                      <tr key={item.id}>
                        <td>
                          <strong className="font-medium">{item.name}</strong>
                          <p className="text-[10px] text-muted-foreground">
                            {item.category || "Categoria não informada"}
                          </p>
                        </td>
                        <td>{companies.find((c) => c.id === item.company_id)?.name ?? "—"}</td>
                        <td>
                          <span className="inline-flex items-center gap-1 font-medium">
                            <Star size={12} className="text-warning" />
                            {item.rating ?? "—"}
                          </span>
                          <span className="ml-1 text-xs text-muted-foreground">
                            ({item.review_count ?? 0})
                          </span>
                        </td>
                        <td>
                          {item.website ? (
                            <a
                              href={item.website}
                              target="_blank"
                              rel="noreferrer"
                              className="text-primary"
                            >
                              {item.has_https ? "HTTPS" : "HTTP"}{" "}
                              <ArrowUpRight className="inline size-3" />
                            </a>
                          ) : (
                            "Sem site"
                          )}
                        </td>
                        <td className="text-xs">
                          Perf: {item.performance_score ?? "—"} · SEO: {item.seo_score ?? "—"} ·
                          WhatsApp: {item.has_whatsapp ? "Sim" : "—"} · Schema:{" "}
                          {item.has_schema ? "Sim" : "—"}
                        </td>
                        <td>
                          <span className="tag muted">{item.source}</span>
                        </td>
                        <td>
                          {canEdit && (
                            <Button
                              variant="ghost"
                              size="icon"
                              aria-label={`Remover ${item.name}`}
                              onClick={() => handleDelete(item)}
                            >
                              <Trash2 />
                            </Button>
                          )}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </section>

          <p className="mt-5 flex items-center gap-2 text-[11px] text-muted-foreground">
            <ShieldCheck className="size-4 shrink-0" />
            Comparação baseada apenas em dados públicos verificáveis. Faturamento, tráfego pago e
            investimento em mídia nunca são estimados sem fonte autorizada.
          </p>
        </>
      )}

      <Dialog open={dialogOpen} onOpenChange={setDialogOpen}>
        <DialogContent className="company-dialog">
          <DialogTitle>Cadastrar concorrente</DialogTitle>
          <DialogDescription>
            Registre dados públicos observados para comparação com a empresa auditada.
          </DialogDescription>
          <form onSubmit={handleManualSubmit} className="grid gap-4">
            <div className="field">
              <label htmlFor="comp-ref">Empresa de referência *</label>
              <select
                id="comp-ref"
                name="company_id"
                required
                defaultValue={companyId || companies[0]?.id || ""}
              >
                <option value="">Selecione uma empresa</option>
                {companies.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name}
                  </option>
                ))}
              </select>
            </div>
            <div className="form-grid">
              <div className="field">
                <label htmlFor="comp-name">Nome do concorrente *</label>
                <input id="comp-name" name="name" required minLength={2} />
              </div>
              <div className="field">
                <label htmlFor="comp-cat">Categoria</label>
                <input id="comp-cat" name="category" />
              </div>
              <div className="field">
                <label htmlFor="comp-site">Website</label>
                <input id="comp-site" name="website" placeholder="https://..." />
              </div>
              <div className="field">
                <label htmlFor="comp-rating">Nota média (0–5)</label>
                <input id="comp-rating" name="rating" type="number" step="0.1" min="0" max="5" />
              </div>
              <div className="field">
                <label htmlFor="comp-reviews">Qtd. avaliações</label>
                <input id="comp-reviews" name="review_count" type="number" min="0" />
              </div>
              <div className="field">
                <label htmlFor="comp-perf">Performance (0–100)</label>
                <input id="comp-perf" name="performance_score" type="number" min="0" max="100" />
              </div>
              <div className="field">
                <label htmlFor="comp-seo">SEO Técnico (0–100)</label>
                <input id="comp-seo" name="seo_score" type="number" min="0" max="100" />
              </div>
            </div>
            <div className="flex flex-wrap gap-5 text-xs">
              <label className="flex items-center gap-2">
                <input type="checkbox" name="has_whatsapp" /> Botão WhatsApp
              </label>
              <label className="flex items-center gap-2">
                <input type="checkbox" name="has_schema" /> Schema.org (JSON-LD)
              </label>
            </div>
            <div className="field">
              <label htmlFor="comp-notes">Observações e evidências</label>
              <textarea id="comp-notes" name="notes" maxLength={2000} />
            </div>
            <div className="form-actions">
              <Button type="button" variant="outline" onClick={() => setDialogOpen(false)}>
                Cancelar
              </Button>
              <Button type="submit" disabled={busy}>
                {busy ? <LoaderCircle className="animate-spin" /> : <Check />}
                Salvar concorrente
              </Button>
            </div>
          </form>
        </DialogContent>
      </Dialog>
    </>
  );
}
