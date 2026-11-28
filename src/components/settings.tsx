import { useState, type FormEvent } from "react";
import { useQuery } from "@tanstack/react-query";
import { Link } from "@tanstack/react-router";
import { useServerFn } from "@tanstack/react-start";
import {
  BrainCircuit,
  ChartNoAxesCombined,
  Download,
  Globe,
  KeyRound,
  MapPin,
  Save,
  Search,
  ShieldCheck,
  Unplug,
  UserRound,
} from "lucide-react";
import { toast } from "sonner";

import { Button } from "@/components/ui/button";
import { authClient } from "@/lib/auth-client";
import { getIntegrationStatus, saveProfile } from "@/lib/data.functions";
import { AccessPrompt, EmptyState, PageHeading, WorkspaceStatus } from "./shared";
import { useWorkspace } from "./workspace-provider";

export function Settings() {
  const { data, user, refresh, loading, error } = useWorkspace();
  const save = useServerFn(saveProfile);
  const [busy, setBusy] = useState(false);

  const submit = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const form = new FormData(e.currentTarget);
    setBusy(true);
    try {
      await save({ data: { display_name: String(form.get("display_name") ?? "") } });
      await refresh();
      toast.success("Perfil atualizado.");
    } catch {
      toast.error("Não foi possível atualizar seu perfil.");
    } finally {
      setBusy(false);
    }
  };

  const exportData = () => {
    if (!data) return;
    const blob = new Blob([JSON.stringify(data, null, 2)], { type: "application/json" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = "konnexy-meus-dados.json";
    a.click();
    URL.revokeObjectURL(url);
  };

  const changePassword = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const formElement = e.currentTarget;
    const form = new FormData(formElement);
    const result = await authClient.changePassword({
      currentPassword: String(form.get("current_password") ?? ""),
      newPassword: String(form.get("password") ?? ""),
      revokeOtherSessions: false,
    });
    if (result.error) {
      toast.error("Não foi possível alterar. Confira a senha atual.");
    } else {
      toast.success("Senha alterada.");
      formElement.reset();
    }
  };

  return (
    <>
      <PageHeading
        title="Configurações"
        description="Seu perfil, preferências e segurança do espaço de trabalho."
      />
      {!user ? (
        <AccessPrompt />
      ) : loading || error ? (
        <WorkspaceStatus />
      ) : (
        <div className="grid gap-6">
          <section className="panel">
            <div className="panel-header">
              <h2>Meu perfil</h2>
              <UserRound size={17} className="text-primary" />
            </div>
            <form onSubmit={submit} className="p-6">
              <div className="form-grid">
                <div className="field">
                  <label htmlFor="settings-name">Nome de exibição</label>
                  <input
                    id="settings-name"
                    name="display_name"
                    defaultValue={data?.profile?.display_name ?? user.name ?? ""}
                    required
                    minLength={2}
                  />
                </div>
                <div className="field">
                  <label htmlFor="settings-email">E-mail</label>
                  <input id="settings-email" type="email" value={user.email ?? ""} disabled />
                </div>
              </div>
              <div className="form-actions">
                <Button type="submit" disabled={busy}>
                  <Save />
                  Salvar perfil
                </Button>
              </div>
            </form>
          </section>

          <section className="panel">
            <div className="panel-header">
              <h2>Organização e acesso</h2>
              <ShieldCheck size={17} className="text-success" />
            </div>
            <div className="p-6">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                  <h3 className="text-sm font-medium">Meu espaço de trabalho</h3>
                  <p className="mt-2 text-xs text-muted-foreground">
                    Dados isolados por organização. Funções verificadas no servidor.
                  </p>
                </div>
                <span className="tag">
                  {data?.membership.role === "admin"
                    ? "Administrador"
                    : data?.membership.role === "analyst"
                      ? "Analista"
                      : "Visualizador"}
                </span>
              </div>
              <p className="mt-5 text-xs text-muted-foreground">
                Gestão de convites e membros será disponibilizada na etapa multiempresa.
              </p>
            </div>
          </section>

          <section className="panel">
            <div className="panel-header">
              <h2>Segurança da conta</h2>
              <KeyRound size={17} />
            </div>
            <form className="p-6" onSubmit={changePassword}>
              <div className="form-grid">
                <div className="field">
                  <label htmlFor="current-password">Senha atual</label>
                  <input
                    id="current-password"
                    name="current_password"
                    type="password"
                    required
                    autoComplete="current-password"
                  />
                </div>
                <div className="field">
                  <label htmlFor="new-password">Nova senha</label>
                  <input
                    id="new-password"
                    name="password"
                    type="password"
                    required
                    minLength={8}
                    autoComplete="new-password"
                  />
                </div>
              </div>
              <div className="form-actions">
                <Button variant="outline" type="submit">
                  <KeyRound />
                  Alterar senha
                </Button>
              </div>
            </form>
          </section>

          <section className="panel">
            <div className="panel-header">
              <h2>Privacidade e portabilidade</h2>
              <Download size={17} />
            </div>
            <div className="flex flex-wrap items-center justify-between gap-5 p-6">
              <div>
                <p className="text-xs text-muted-foreground">
                  Exporte as informações do seu espaço de trabalho em formato JSON.
                </p>
                <Link to="/privacidade" className="mt-3 inline-block text-xs text-primary">
                  Política de privacidade
                </Link>
              </div>
              <Button variant="outline" onClick={exportData}>
                <Download />
                Exportar meus dados
              </Button>
            </div>
          </section>
        </div>
      )}
    </>
  );
}

const integrations = [
  {
    key: "database",
    name: "Neon PostgreSQL",
    icon: Unplug,
    description: "Banco de dados principal com Drizzle ORM, pool serverless e triggers de validação.",
  },
  {
    key: "googlePlaces",
    name: "Google Places",
    icon: MapPin,
    description: "Informações públicas de empresas e estabelecimentos.",
  },
  {
    key: "gbp",
    name: "Google Business Profile",
    icon: MapPin,
    description: "Perfis sob gestão autorizada pelo proprietário.",
  },
  {
    key: "pageSpeed",
    name: "PageSpeed Insights",
    icon: Globe,
    description: "Performance, acessibilidade e SEO de websites.",
  },
  {
    key: "gsc",
    name: "Google Search Console",
    icon: Search,
    description: "Indexação e desempenho com autorização do proprietário.",
  },
  {
    key: "ga",
    name: "Google Analytics",
    icon: ChartNoAxesCombined,
    description: "Métricas de tráfego de propriedades autorizadas.",
  },
  {
    key: "openai",
    name: "OpenAI",
    icon: BrainCircuit,
    description: "Diagnósticos com respostas estruturadas e evidências.",
  },
  {
    key: "gemini",
    name: "Gemini",
    icon: BrainCircuit,
    description: "Inteligência artificial para análises e recomendações.",
  },
  {
    key: "dataForSeo",
    name: "DataForSEO",
    icon: Search,
    description: "Posicionamentos de pesquisa com fonte verificável.",
  },
] as const;

export function Integrations() {
  const fetchIntegrations = useServerFn(getIntegrationStatus);
  const statusQuery = useQuery({
    queryKey: ["integration-status"],
    queryFn: () => fetchIntegrations(),
    staleTime: 60_000,
  });

  const status = statusQuery.data;
  const isConfigured = (key: (typeof integrations)[number]["key"]) => {
    if (!status) return false;
    if (key === "database") return status.database;
    if (key === "googlePlaces") return status.googlePlaces;
    if (key === "pageSpeed") return status.pageSpeed;
    if (key === "openai") return status.openai;
    if (key === "gemini") return status.gemini;
    if (key === "dataForSeo") return status.dataForSeo;
    return false;
  };

  return (
    <>
      <PageHeading
        title="Integrações"
        description="Fontes verificáveis. Conexões seguras. Nenhum dado presumido."
      />
      <div
        className={`mb-6 flex items-center gap-3 rounded-md border p-4 text-xs ${
          status?.database ? "bg-success-soft text-success" : "bg-warning-soft text-warning"
        }`}
      >
        <ShieldCheck className="size-5 shrink-0" />
        <div>
          <strong className="block">
            {status?.database
              ? "Neon PostgreSQL configurado no servidor"
              : "Banco Neon PostgreSQL aguardando configuração de DATABASE_URL"}
          </strong>
          <p className="mt-1">
            {status?.database
              ? "Armazenamento de empresas, auditorias, perfis, propostas e trilha de auditoria ativo."
              : "Defina DATABASE_URL e AUTH_SECRET no servidor e execute as migrations em src/db/migrations."}
          </p>
        </div>
      </div>
      <section className="integration-grid">
        {integrations.map((item) => {
          const active = isConfigured(item.key);
          return (
            <article className="panel integration" key={item.name}>
              <div className="stat-icon">
                <item.icon size={20} />
              </div>
              <h3>{item.name}</h3>
              <p>{item.description}</p>
              <div className="integration-footer">
                <span className={`tag ${active ? "" : "muted"}`}>
                  {active ? "Configurada" : "Não configurada"}
                </span>
                <Button
                  variant="ghost"
                  size="sm"
                  onClick={() =>
                    toast.info(
                      active
                        ? `${item.name} possui credencial configurada no servidor.`
                        : `${item.name} ainda não configurada. Nenhuma requisição externa foi realizada.`,
                    )
                  }
                >
                  Ver status <Unplug />
                </Button>
              </div>
              <div className="mt-4 border-t pt-3 text-[10px] text-muted-foreground">
                Última sincronização: — · Consumo: 0
              </div>
            </article>
          );
        })}
      </section>
      <p className="mt-6 text-xs leading-relaxed text-muted-foreground">
        A auditoria manual funciona sem serviços externos. Conexões e operações potencialmente pagas
        exigirão autorização.
      </p>
    </>
  );
}

export function PendingModule({
  title,
  description,
  icon: Icon = BrainCircuit,
}: {
  title: string;
  description: string;
  icon?: typeof BrainCircuit;
}) {
  return (
    <>
      <PageHeading title={title} description={description} />
      <section className="panel">
        <EmptyState
          icon={Icon}
          title={
            title === "Concorrentes"
              ? "Nenhum concorrente avaliado"
              : "Nenhum diagnóstico de IA gerado"
          }
          description={
            title === "Concorrentes"
              ? "Comparações automáticas e cadastro de concorrentes serão disponibilizados na Fase 4. Nenhum ranking ou dado privado é presumido."
              : "O assistente de IA (OpenAI / Gemini) será conectado na Fase 5. Por enquanto, os diagnósticos e planos são baseados em regras determinísticas e evidências."
          }
        >
          <Button asChild variant="outline">
            <Link to="/nova-auditoria">Iniciar auditoria manual</Link>
          </Button>
        </EmptyState>
      </section>
    </>
  );
}
