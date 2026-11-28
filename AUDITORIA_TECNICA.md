# Auditoria Técnica — Konnexy Audit AI (Fase 1)

**Data**: 2026-11-27  
**Escopo**: Diagnóstico integral do repositório original gerado no Lovable, validação de testes/compilação, mapeamento de dependências, riscos de segurança, compatibilidade com Neon PostgreSQL e Vercel, e estabilização de baixo risco.

---

## 1. Resumo Executivo

A aplicação **Konnexy Audit AI** possui uma base de código limpa, moderna e funcionalmente coerente para um MVP manual:
- **Stack preservada**: React 19, TypeScript (strict), TanStack Start + Router + Query, Vite 8, Tailwind CSS 4, Shadcn/Radix UI, Recharts, Zod 4, jsPDF 4, Vitest 4.
- **Regras determinísticas sólidas**: O cálculo do **Konnexy Digital Score** (6 categorias com pesos exatos `25 / 20 / 20 / 15 / 10 / 10`), exclusão de itens `unavailable` (sem atribuir nota zero), cobertura ponderada, exigência de evidências e bloqueio de tráfego pago sem conversão confirmada estão implementados tanto em `src/lib/audit.ts` quanto em triggers PostgreSQL (`0001_enforce_audit_scoring.sql`).
- **Principais bloqueadores para produção independente**:
  1. **Acoplamento profundo ao Lovable e Supabase**: `@lovable.dev/vite-tanstack-config`, `@lovable.dev/cloud-auth-js`, `@lovable.dev/mcp-js`, `@supabase/supabase-js`, `auth.users`, `auth.uid()` e roles `authenticated`/`service_role`.
  2. **Drizzle ORM ainda não utilizado em runtime**: `drizzle/schema.ts` está em branco (`// auto-generated and intentionally left blank`); todas as queries rodam via PostgREST (`@supabase/supabase-js`), e `drizzle-orm` / `postgres` estão em `devDependencies`.
  3. **Segurança e SaaS incompletos**: `.env` não estava no `.gitignore` (**corrigido na Fase 1**); `saveCompany` e `saveAudit` aceitam `organization_id` no payload do cliente (mitigado apenas pelo RLS atual); sem rate limiting, sem paginação (`limit(1000)`), sem `audit_logs`, sem gestão de membros/convites, sem exclusão de conta e sem testes adversariais entre duas organizações.
  4. **Módulos pendentes (sem dados simulados)**: Google Places, PageSpeed Insights, SEO/GEO/AEO automatizados, Concorrentes, Inteligência Artificial (OpenAI/Gemini) e PDF executivo visual ainda não estão implementados — mas a interface é honesta e **não exibe métricas fictícias**.
  5. **Ambiente local e controle de versão**: A pasta `konnexy_ai` não possuía repositório `.git` próprio nem `node_modules` instalados; o Node local é `v20.19.0`, enquanto `@tanstack/start-server-core` exige `>= 22.12.0`.

---

## 2. Arquitetura Existente

- **Entrypoints**: `src/server.ts` (wrapper SSR que recupera erros engolidos pelo `h3`), `src/start.ts` (middlewares globais `errorMiddleware`, `csrfMiddleware` e `attachSupabaseAuth`), `src/router.tsx` (`QueryClient` instanciado por requisição SSR).
- **Layout & Sessão**: `src/routes/__root.tsx` concentra `QueryClientProvider`, `WorkspaceProvider` (único subscriber de sessão), `AppShell` (sidebar recolhível, busca global, tema claro/escuro, menu mobile) e `initializePwa()`.
- **Server Functions (`src/lib/data.functions.ts`)**: 9 funções autenticadas via `requireSupabaseAuth` (`getWorkspace`, `saveCompany`, `archiveCompany`, `saveAudit`, `generatePlan`, `toggleTask`, `saveProposal`, `proposalStatus`, `saveProfile`).
- **PWA (`vite.config.ts` + `src/lib/pwa.ts` + `public/manifest.webmanifest`)**: Service Worker configurado com `globIgnores: ['**/*.html']` e `runtimeCaching: []`, evitando cache de páginas e dados privados.

---

## 3. Dependências do Lovable e Supabase

### 3.1. Dependências do Lovable
- `@lovable.dev/vite-tanstack-config` (`vite.config.ts`) — encapsula plugins Vite, TanStack Start, Tailwind, Nitro (default Cloudflare) e injeção de env.
- `@lovable.dev/cloud-auth-js` (`src/integrations/lovable/index.ts`, `src/components/auth-dialog.tsx`) — login social Google e Lovable.
- `@lovable.dev/mcp-js` (`vite.config.ts`, `src/lib/mcp/*`, `src/routes/mcp.ts`, `src/routes/[.well-known]/oauth-protected-resource.ts`) — servidor MCP + metadados OAuth acoplados a `VITE_SUPABASE_PROJECT_ID` e com nome residual `screenshot-perfect`.
- `src/integrations/supabase/previewAuthStorage.ts` — broker `postMessage` exclusivo do preview do editor Lovable.
- `src/integrations/supabase/cron-auth.ts` — validação de `LOVABLE_CRON_SECRET` (não utilizada).
- `src/lib/lovable-error-reporting.ts` e `src/lib/webmcp-telemetry.ts` — hooks `window.__lovableEvents` e `window.__lovableReportRuntimeError`.
- `src/routes/[.]lovable.oauth.consent.tsx` — página de consentimento OAuth.
- `drizzle.config.ts` — lê `LOVABLE_DB_MIGRATION_URL`.
- `.lovable/project.json` e `.lovable/mcp/manifest.json`.

### 3.2. Dependências do Supabase e Incompatibilidades com Neon
- `0000_konnexy_mvp.sql` depende diretamente de:
  - `REFERENCES auth.users(id)`
  - `AFTER INSERT ON auth.users` (`create_workspace_on_signup` usando `NEW.raw_user_meta_data`)
  - `auth.uid()` nas políticas RLS e funções `is_member(org)` / `can_edit(org)`
  - Roles `authenticated` e `service_role`
- `0001_enforce_audit_scoring.sql`: triggers `validate_audit_score` e `validate_proposal_evidence` são PostgreSQL padrão (compatíveis com Neon), exigindo apenas remoção dos `GRANT EXECUTE ... TO authenticated`.
- **Conclusão**: As migrations atuais **não podem ser executadas diretamente no Neon**. Será necessário criar o schema Drizzle real e migrations limpas compatíveis com Neon na Fase 2 (ver `MIGRATION_PLAN.md`).

### 3.3. Incompatibilidades com Vercel
- `@lovable.dev/vite-tanstack-config` configura Nitro com target padrão Cloudflare Workers. Para Vercel, a configuração na Fase 2 deverá usar `nitro` com preset `vercel` e Node.js `22.x`.
- `trustForwardedHost: true` nas rotas MCP assume proxy exclusivo do Lovable.

---

## 4. Funcionalidades: Completas vs. Incompletas

### Completas (MVP Manual)
- Dashboard com filtros por período (`7 / 30 / 90 / all`), gráfico Recharts e indicadores derivados exclusivamente do banco.
- Cadastro, edição, busca, arquivamento/restauração de empresas e prevenção de duplicidade (`company_unique`).
- Auditoria manual com 12 critérios, evidências obrigatórias, cálculo determinístico do Digital Score e cobertura ponderada.
- Histórico de auditorias e visões filtradas por categoria (`/google-business`, `/auditoria-sites`, `/seo-local`, `/geo-aeo`).
- Geração de plano de ação (7/30/60/90 dias) com conclusão/reabertura otimista de tarefas.
- Propostas comerciais com os 4 pacotes oficiais, validação de tráfego pago e gestão de status (`draft`, `sent`, `accepted`, `declined`).
- Exportação de PDF client-side via `jsPDF` nos 3 modelos (`summary`, `technical`, `proposal`).
- Exportação de dados do workspace em JSON, troca de senha e temas claro/escuro.

### Incompletas / Pendentes
- Independência do Lovable, migração para Neon PostgreSQL + Drizzle ORM e autenticação própria (Fase 2).
- Integração Google Places API e PageSpeed Insights + scanner técnico com proteção SSRF (Fase 3).
- Auditoria automatizada multi-etapas, expansão dos critérios SEO/GEO/AEO e módulo de Concorrentes (Fase 4).
- Camada de IA desacoplada (OpenAI + Gemini) e relatórios PDF premium com capa, gráficos e concorrentes (Fase 5).
- Gestão de membros/convites, catálogo global editável de pacotes, paginação real, rate limiting, `audit_logs`, exclusão de conta, headers de segurança, revisão jurídica da política de privacidade e testes adversariais multi-org (Fases 2 e 6).

---

## 5. Vulnerabilidades, Performance e Dados Simulados

- **Dados simulados**: Nenhum dado fictício encontrado no dashboard, auditorias, propostas ou integrações.
- **Segurança**: Ver detalhamento completo em `SECURITY.md`. Destaque para `.env` ausente do `.gitignore` (**corrigido na Fase 1**) e `organization_id` enviado no payload do cliente em `saveCompany` e `saveAudit` (a eliminar na Fase 2).
- **Performance**:
  - `getWorkspace` carrega até `1000` registros de 4 tabelas de uma só vez (`companies`, `audits`, `tasks`, `proposals`) em toda atualização de workspace — precisa de paginação e queries por domínio.
  - `recharts` (`2.15.4`) e `eslint` (`9.39.5`) reportaram avisos de deprecation no npm; avaliar atualização planejada sem quebrar a stack.
  - `drizzle-orm` e `postgres` estão em `devDependencies` em vez de `dependencies`.

---

## 6. Correções de Baixo Risco Aplicadas na Fase 1

1. **`.gitignore`**: adicionadas regras `.env`, `.env.*` e `!.env.example` para proteger credenciais locais.
2. **`.env.example`**: criado com variáveis previstas para Neon, Auth, APIs externas e `APP_URL`, sem valores sensíveis.
3. **`package.json`**: adicionado script `"typecheck": "tsc --noEmit"`.
4. **Localização `pt-BR` (`src/routes/__root.tsx`, `src/lib/error-page.ts`)**: traduzidas telas 404, Error Boundary e página fallback SSR.
5. **Segurança / Lint (`src/lib/oauth-return-path.ts`)**: corrigido o único erro funcional de ESLint (`no-control-regex`) substituindo por verificação explícita de códigos ASCII.
6. **Limpeza de imports não utilizados**: `src/components/app-shell.tsx`, `src/components/manual-audit.tsx`, `src/components/settings.tsx`.

---

## 7. Validação (Testes, Typecheck, Lint e Build)

- **`npm run typecheck`**: **PASS** (0 erros).
- **`npm test`**: **PASS** (39/39 testes em 3 arquivos).
- **`npm run lint`**: 1 erro funcional corrigido (`no-control-regex`); restam apenas 1084 erros de formatação Prettier em arquivos legados do Lovable.
- **`npm run build`**: **FAIL no Windows** por bug de separador de caminho em `@lovable.dev/mcp-js` (`C:/...` vs `C:\...`), reforçando a prioridade da Fase 2 (independência do Lovable).

Detalhes completos em [TEST_REPORT.md](./TEST_REPORT.md).
