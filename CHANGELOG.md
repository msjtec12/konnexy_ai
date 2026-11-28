# Changelog — Konnexy Audit AI

Todas as alterações relevantes do projeto serão documentadas neste arquivo.

## [Fases 3 a 6 — Automação, Concorrentes, IA, PDF Premium e Segurança SaaS] - 2026-11-28

### Adicionado
- **Fase 3 (Coleta & SSRF)**: `src/lib/ssrf.server.ts`, `src/lib/google-places.server.ts`, `src/lib/pagespeed.server.ts`, `src/lib/website-scanner.server.ts` e `src/lib/automation.functions.ts`.
- **Fase 4 (Auditoria Automatizada & Concorrentes)**: `src/lib/audit-engine.ts`, `src/lib/competitors.functions.ts`, `src/components/competitors.tsx`, `src/db/migrations/0002_competitors_and_catalog.sql`, coleta automática assistida integrada em `src/components/manual-audit.tsx` e módulo funcional em `/concorrentes`.
- **Fase 5 (IA & Relatórios Premium)**: camada desacoplada OpenAI + Gemini (`src/lib/ai.server.ts`, `src/lib/ai.functions.ts`), UI funcional em `/inteligencia` (`src/components/intelligence.tsx`), catálogo global editável (`updateServicePackage`) e motor PDF premium em `src/lib/report.ts` (capa visual, gráficos vetoriais de categorias, concorrentes, plano de ação, proposta, paginação segura e rodapé).
- **Fase 6 (Segurança & Vercel)**: `src/lib/rate-limit.server.ts`, `vercel.json` (headers HTTP de segurança e `no-store` em `/api/*` e `/sw.js`), headers de segurança SSR em `src/server.ts`, paginação (`listCompaniesPaginated`), exclusão de conta LGPD (`deleteMyAccount`) e suíte ampliada para **62 testes** (`security-and-ssrf.test.ts`, `automation-and-ai.test.ts`, `report.test.ts`).

---

## [Fase 2 — Independência do Lovable, Neon PostgreSQL e Autenticação] - 2026-11-27

### Adicionado
- **Neon PostgreSQL + Drizzle ORM**: `src/db/schema.ts`, `src/db/index.ts` (pool `@neondatabase/serverless` com suporte a transações) e migrations SQL puras em `src/db/migrations/0000_neon_init.sql` e `0001_audit_triggers.sql` (incluindo tabela `audit_logs` e triggers determinísticos).
- **Autenticação independente (Better Auth)**: `src/lib/auth.server.ts`, `src/lib/auth-client.ts`, `src/lib/auth-middleware.ts`, `src/lib/authorization.ts` e endpoint `src/routes/api/auth/$.ts`.
- **Validação de ambiente server-side**: `src/lib/env.server.ts` com Zod e `getIntegrationAvailability()`.
- **Testes**: `src/test/env-and-auth.test.ts` cobrindo validação de env, RBAC e isolamento multi-organização.

### Alterado
- `vite.config.ts`: configuração independente com TanStack Start, Tailwind 4, Nitro (preset `vercel` automático via `VERCEL=1`) e PWA (`sw.js` em `.output/public` / `.vercel/output/static`).
- `drizzle.config.ts`: apontado para `src/db/schema.ts`, `src/db/migrations` e `DATABASE_URL_UNPOOLED ?? DATABASE_URL`.
- `src/lib/data.functions.ts`: migrado para Drizzle ORM + `requireAuth` + `assertCanEdit`; `organization_id` removido do payload do cliente e resolvido exclusivamente no servidor.
- UI (`workspace-provider.tsx`, `auth-dialog.tsx`, `app-shell.tsx`, `settings.tsx`, `company-dialog.tsx`, `manual-audit.tsx`, `reset-password.tsx`, `privacidade.tsx`): migrados para Better Auth e status real de integrações no servidor.

### Removido
- Pacotes `@lovable.dev/cloud-auth-js`, `@lovable.dev/mcp-js`, `@lovable.dev/vite-tanstack-config` e `@supabase/supabase-js`.
- Módulos legados em `src/integrations/`, `src/lib/mcp/`, `src/lib/lovable-error-reporting.ts`, `src/lib/oauth-consent.ts`, `src/lib/oauth-return-path.ts`, `src/routes/mcp.ts`, `src/routes/[.]lovable.oauth.consent.tsx` e `src/routes/[.well-known]/`.

---

## [Fase 1 — Auditoria técnica e estabilização] - 2026-11-27

### Adicionado
- `.env.example` com todas as variáveis previstas para Neon, Autenticação, Google Places, PageSpeed Insights, OpenAI, Gemini, DataForSEO e `APP_URL` (sem valores sensíveis).
- Script `"typecheck": "tsc --noEmit"` em `package.json`.
- Documentação técnica inicial: `AUDITORIA_TECNICA.md`, `ARCHITECTURE.md`, `MIGRATION_PLAN.md`, `SECURITY.md`, `TEST_REPORT.md` e `CHANGELOG.md`.

### Corrigido
- **Segurança (`.gitignore`)**: adicionadas regras `.env`, `.env.*` e `!.env.example` para impedir exposição acidental de credenciais.
- **UX / Localização (`src/routes/__root.tsx`, `src/lib/error-page.ts`)**: traduzidas as telas de erro 404, Error Boundary e fallback SSR de inglês para português (`pt-BR`).
- **Segurança / Lint (`src/lib/oauth-return-path.ts`)**: corrigido erro `no-control-regex` com verificação explícita de caracteres de controle e barra invertida.
- **Higiene de código**: removidos imports não utilizados em `src/components/app-shell.tsx`, `src/components/manual-audit.tsx` e `src/components/settings.tsx`.
