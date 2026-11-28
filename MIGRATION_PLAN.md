# Plano de Migração — Independência do Lovable, Neon PostgreSQL e Vercel (Fase 2)

> **Status**: **Implementação da Fase 2 concluída no código** (100% independente do Lovable/Supabase). Aguardando apenas `DATABASE_URL` / `AUTH_SECRET` reais e sua autorização explícita para executar as migrations em `src/db/migrations/` no banco Neon.
> **Premissas**: Nenhuma migration foi executada em produção; os arquivos legados de referência em `drizzle/migrations/` e `supabase/` foram preservados sem exclusão do banco anterior.

---

## 1. Mapeamento de Dependências do Lovable

| Componente / Pacote | Onde é usado | Ação na Fase 2 |
|---|---|---|
| `@lovable.dev/vite-tanstack-config` | `vite.config.ts` | Substituir por configuração padrão explícita do Vite + `@tanstack/react-start/plugin/vite` + `@vitejs/plugin-react` + `@tailwindcss/vite` + `vite-tsconfig-paths` + `nitro` (preset `vercel` para deploy e node/dev local). |
| `@lovable.dev/cloud-auth-js` | `src/integrations/lovable/index.ts`, `src/components/auth-dialog.tsx` | Remover após implementar autenticação independente (E-mail/Senha + Google OAuth padrão). Remover botão "Continuar com Lovable". |
| `@lovable.dev/mcp-js` | `vite.config.ts`, `src/lib/mcp/*`, `src/routes/mcp.ts`, `src/routes/[.well-known]/oauth-protected-resource.ts` | Avaliar se MCP será mantido com `@modelcontextprotocol/sdk` padrão ou desativado temporariamente até OAuth próprio estar pronto. Remover acoplamento a `projectRef.supabase.co` e `screenshot-perfect`. |
| `src/integrations/lovable/` | `src/components/auth-dialog.tsx` | Remover após substituição do fluxo OAuth. |
| `src/integrations/supabase/previewAuthStorage.ts` | `src/integrations/supabase/client.ts` | Remover (específico do iframe do editor Lovable). |
| `src/integrations/supabase/cron-auth.ts` | Não referenciado em rotas | Substituir por validação com `CRON_SECRET` padrão quando jobs agendados forem criados. |
| `src/lib/lovable-error-reporting.ts` | `src/routes/__root.tsx` | Substituir por logger estruturado genérico (pronto para Sentry/Axiom/console server-side). |
| `src/lib/webmcp-telemetry.ts` | `src/components/companies.tsx` | Desacoplar de `window.__lovableEvents` mantendo helper fail-open neutro. |
| `src/routes/[.]lovable.oauth.consent.tsx` | Rota de consentimento OAuth Lovable | Remover ou migrar para rota neutra `/oauth/consent` caso MCP externo seja mantido. |
| `src/lib/pwa.ts` | `src/routes/__root.tsx` | Remover referências a domínios `lovableproject.com` / `lovable.app` e suportar previews da Vercel (`*.vercel.app` opcionalmente controlado). |
| `drizzle.config.ts` | Raiz | Trocar `LOVABLE_DB_MIGRATION_URL` por `DATABASE_URL_UNPOOLED ?? DATABASE_URL`. |

---

## 2. Análise de Compatibilidade: Supabase → Neon PostgreSQL

### 2.1. Incompatibilidades encontradas em `0000_konnexy_mvp.sql`
1. `REFERENCES auth.users(id)` — O schema `auth` e a tabela `auth.users` são exclusivos do Supabase Auth (não existem nativamente em um banco Neon PostgreSQL puro).
2. `TO authenticated` e `TO service_role` — Roles internos do PostgREST/Supabase.
3. `auth.uid()` nas políticas RLS e nas funções `is_member(org)` e `can_edit(org)`.
4. `CREATE TRIGGER create_workspace_on_signup AFTER INSERT ON auth.users` — Depende da tabela `auth.users` e da coluna `raw_user_meta_data`.

### 2.2. Compatibilidade de `0001_enforce_audit_scoring.sql`
- As funções `validate_audit_score()` e `validate_proposal_evidence()` são **100% PostgreSQL padrão** e podem ser portadas diretamente para o Neon!
- Apenas as linhas `GRANT EXECUTE ... TO authenticated;` precisam ser removidas/adaptadas ao role da aplicação no Neon.

### 2.3. Decisão de Arquitetura: Autenticação (Neon Auth vs. Better Auth)

> Neon PostgreSQL **não** substitui o Supabase Auth automaticamente.

Avaliamos duas opções viáveis para TanStack Start + Neon + Vercel:

1. **Opção A (Recomendada): Better Auth + Drizzle Adapter no próprio Neon PostgreSQL**
   - **Prós**: 100% open-source, self-hosted dentro do próprio TanStack Start (server routes `/api/auth/$`), tabelas `users`, `sessions`, `accounts`, `verifications` vivem no mesmo banco Neon gerenciadas pelo Drizzle ORM, suporte nativo a E-mail/Senha, Google OAuth, reset de senha, sessões por cookie `HttpOnly; Secure; SameSite=Lax`, organizações/membros e fácil de testar localmente e em Vitest sem dependência de SaaS externo.
   - **Contras**: Exige configuração de provedor de e-mail transacional (ex: Resend) para envio de links de verificação/recuperação de senha em produção.

2. **Opção B: Neon Auth (Stack Auth gerenciado pela Neon)**
   - **Prós**: Gerenciado na console da Neon, sincroniza usuários para o schema `neon_auth.users_sync`.
   - **Contras**: Introduz novo vendor lock-in de autenticação, menor controle sobre fluxos customizados de criação automática de workspace e maior atrito para testes locais/CI offline.

**Recomendação**: **Opção A (Better Auth + Drizzle + Neon PostgreSQL)**, mantendo a abstração em `src/lib/auth.server.ts` e middleware `requireAuth` para que as Server Functions nunca dependam diretamente de detalhes do provedor.

---

## 3. Arquitetura de Banco de Dados no Neon (Fase 2)

1. **Schema Drizzle real em `src/db/schema.ts`** (e `drizzle.config.ts` apontando para ele):
   - Tabelas de autenticação (`users`, `sessions`, `accounts`, `verifications`)
   - Tabelas de domínio (`profiles`, `organizations`, `organization_members`, `companies`, `audits`, `tasks`, `service_packages`, `proposals`)
   - Novas tabelas de suporte SaaS: `audit_logs` (trilha de auditoria)
2. **Conexão & Pool (`src/db/index.ts`)**:
   - Driver `@neondatabase/serverless` (HTTP/WebSocket pool compatível com Vercel Serverless/Edge) ou `postgres` com `max` ajustado para serverless.
   - `DATABASE_URL` (pooled) para runtime da aplicação.
   - `DATABASE_URL_UNPOOLED` (direct) para `drizzle-kit migrate`.
3. **Isolamento Multi-tenant & Autorização Server-Side**:
   - **Nenhuma Server Function aceitará `organization_id` confiável do cliente** (correção da vulnerabilidade arquitetural identificada na Fase 1).
   - O middleware `requireAuth` valida o cookie/sessão no servidor, carrega `userId`, `organizationId` ativa e `role` (`admin` | `analyst` | `viewer`).
   - Todas as queries Drizzle filtram obrigatoriamente por `eq(table.organizationId, ctx.organizationId)` dentro de helpers/repositórios dedicados.
   - Transações (`db.transaction`) para criação atômica de workspace no cadastro, geração de plano de ação e gravação de auditoria + evidências.
4. **Validação de Pontuação no Banco**:
   - Preservar os triggers `enforce_audit_score` e `enforce_proposal_evidence` nas migrations Neon (com versionamento de metodologia preparado para expansão na Fase 4).

---

## 4. Plano Seguro de Migração de Usuários e Dados (Supabase → Neon)

1. **Não excluir** o banco Supabase atual até validação completa em produção.
2. **Se houver dados reais no Supabase**:
   - Exportar via `pg_dump --data-only` (apenas tabelas `public.*`) ou script de migração autenticado por `service_role` em ambiente seguro.
   - Mapear `profiles`, `organizations`, `organization_members`, `companies`, `audits`, `tasks`, `proposals` preservando UUIDs originais.
   - Para usuários: importar registros de `auth.users` (e-mail, `id`, `display_name`). Caso hashes `bcrypt` sejam compatíveis, preservar; caso contrário, marcar fluxo de redefinição segura de senha no primeiro acesso.
3. **Se for ambiente novo (sem dados produtivos ainda)**:
   - Executar migrations limpas no branch `dev` do Neon primeiro.
   - Validar testes automatizados (incluindo testes adversariais entre 2 organizações).
   - Somente após aprovação explícita, aplicar migrations no branch `production` do Neon.

---

## 5. Checklist de Entrega da Fase 2

- [x] Aprovação do usuário sobre escolha de Auth (**Better Auth**) e remoção do Lovable.
- [x] Validação de variáveis de ambiente no servidor (`src/lib/env.server.ts` com Zod).
- [x] Substituição de `@lovable.dev/vite-tanstack-config` por configuração Vite + TanStack Start + Nitro (`vercel`) + PWA independente.
- [x] Implementação de `src/db/` (Drizzle ORM + `@neondatabase/serverless` + migrations SQL versionadas em `src/db/migrations/` + triggers `enforce_audit_score`, `enforce_task_organization`, `enforce_proposal_evidence`).
- [x] Implementação de autenticação server-side (`Better Auth`, `/api/auth/$`, `requireAuth`, criação automática de organização em transação).
- [x] Refatoração de `src/lib/data.functions.ts` para Drizzle + Neon com `organizationId` resolvido exclusivamente no servidor e registro em `audit_logs`.
- [x] Remoção segura das dependências `@lovable.dev/*` e `@supabase/supabase-js`.
- [x] Testes automatizados (29/29 passando), `tsc --noEmit` (0 erros) e `vite build` + PWA passando no Windows.
- [ ] Executar `src/db/migrations/0000_neon_init.sql` e `0001_audit_triggers.sql` no banco Neon após configuração de `DATABASE_URL` e autorização explícita.
