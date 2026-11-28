# Arquitetura — Konnexy Audit AI

> Documento vivo atualizado ao final de cada fase. Estado atual: **Fases 1 a 6 concluídas no código (Pronto para conectar Neon, chaves de API e Vercel)**.

## 1. Stack Tecnológica

- **Frontend / SSR**: React 19, TypeScript (strict + `exactOptionalPropertyTypes` + `noUncheckedIndexedAccess`), TanStack Start (`1.168.61`), TanStack Router (`1.170.42`), TanStack Query (`5.101.1`)
- **Build & Bundling**: Vite 8 (`8.1.7`), Tailwind CSS 4 (`@tailwindcss/vite`), Nitro (`3.0.260603-beta`), `vite-plugin-pwa`
- **UI**: Shadcn UI, Radix UI, Lucide React, Recharts, Sonner
- **Validação & Documentos**: Zod 4, React Hook Form, jsPDF 4
- **Banco de Dados & Autenticação**:
  - **Banco**: Neon PostgreSQL via `@neondatabase/serverless` (`Pool` com suporte a transações) + **Drizzle ORM** (`src/db/schema.ts`, `src/db/index.ts`) + migrations SQL puras em `src/db/migrations/` (incluindo triggers determinísticos e `audit_logs`).
  - **Autenticação**: **Better Auth** (`src/lib/auth.server.ts`, `src/lib/auth-client.ts`, rota `/api/auth/$`) com e-mail/senha, Google OAuth opcional, sessões `HttpOnly` e criação atômica de organização/perfil em transação.
  - **Deploy / Build**: Vite 8 + TanStack Start + Nitro (`preset: "vercel"` quando `VERCEL=1`), 100% independente do Lovable e Supabase.
- **Testes & Qualidade**: Vitest 4, Testing Library, JSDOM, ESLint 9, Prettier

## 2. Topologia da Aplicação

```
src/
├── server.ts                    # Entrypoint SSR com normalização de erros h3
├── start.ts                     # Instância TanStack Start (errorMiddleware, csrfMiddleware, attachSupabaseAuth)
├── router.tsx                   # Criação do router por requisição (QueryClient isolado por SSR request)
├── routes/                      # Rotas baseadas em arquivos (TanStack Router)
│   ├── __root.tsx               # Shell HTML (pt-BR), QueryClientProvider, WorkspaceProvider, AppShell, PWA
│   ├── index.tsx                # Dashboard executivo
│   ├── nova-auditoria.tsx       # Fluxo de auditoria manual (12 critérios)
│   ├── empresas.tsx             # Gestão de empresas + WebMCP (read_visible_companies)
│   ├── historico.tsx            # Histórico de auditorias
│   ├── google-business.tsx      # Visão filtrada por categoria GBP
│   ├── auditoria-sites.tsx      # Visão filtrada por categoria Website/SEO
│   ├── seo-local.tsx            # Visão filtrada por categoria SEO Local
│   ├── geo-aeo.tsx              # Visão filtrada por categoria GEO/AEO
│   ├── concorrentes.tsx         # Módulo pendente (Fase 4)
│   ├── inteligencia.tsx         # Módulo pendente (Fase 5)
│   ├── plano-de-acao.tsx        # Tarefas priorizadas (7/30/60/90 dias)
│   ├── propostas.tsx            # Catálogo de 4 pacotes e propostas comerciais
│   ├── relatorios.tsx           # Geração de PDF (jsPDF) em 3 modelos
│   ├── integracoes.tsx          # Status das integrações externas
│   ├── configuracoes.tsx        # Perfil, organização, senha e exportação JSON
│   ├── privacidade.tsx          # Aviso de privacidade (revisão jurídica pendente)
│   ├── reset-password.tsx       # Redefinição de senha via token de recuperação
│   ├── mcp.ts                   # Endpoint MCP (gerado por @lovable.dev/mcp-js)
│   ├── [.well-known]/oauth-protected-resource.ts
│   └── [.]lovable.oauth.consent.tsx
├── components/                  # Componentes de domínio e UI (Shadcn em components/ui/)
├── lib/
│   ├── audit.ts                 # Regras determinísticas do Digital Score, pesos e pacotes comerciais
│   ├── data.functions.ts        # TanStack Server Functions autenticadas
│   ├── report.ts                # Exportação de PDF client-side via jsPDF
│   ├── pwa.ts                   # Registro seguro do Service Worker (sem cache privado)
│   ├── mcp/                     # Catálogo MCP read-only (list_companies, list_audits, list_tasks)
│   ├── oauth-consent.ts         # Validação de consentimento OAuth
│   ├── oauth-return-path.ts     # Sanitização contra open redirect
│   ├── webmcp-telemetry.ts      # Telemetria fail-open WebMCP
│   ├── error-capture.ts         # Captura de stack traces SSR
│   ├── error-page.ts            # Página de erro fallback (pt-BR)
│   └── lovable-error-reporting.ts # Telemetria de erros Lovable (a ser desacoplada na Fase 2)
└── integrations/
    ├── lovable/                 # Wrapper OAuth (@lovable.dev/cloud-auth-js) — remover na Fase 2
    └── supabase/                # Clientes browser/server, middleware JWT, preview storage — migrar na Fase 2
```

## 3. Regras de Negócio Preservadas

1. **Konnexy Digital Score (100% determinístico)**:
   - Google Business Profile: **25%**
   - Website e SEO técnico: **20%**
   - SEO local: **20%**
   - Reputação digital: **15%**
   - Conversão digital: **10%**
   - GEO e AEO: **10%**
   - Critérios `unavailable` **não** recebem nota zero — são excluídos do denominador e reduzem a cobertura ponderada (`coverage`).
   - Validação dupla: client/server (`src/lib/audit.ts` + Zod) e banco (`validate_audit_score` trigger).
2. **Regras Comerciais**:
   - **Kit Visibilidade**: R$ 250 (único)
   - **Presença Completa**: R$ 697 (único)
   - **Motor de Clientes**: R$ 197 + R$ 350/mês (exige conversão preparada)
   - **Pacote Full**: R$ 597 + R$ 350/mês (exige conversão preparada)
   - Verba de anúncios sempre separada (`ads_budget`).
   - Propostas exigem deficiências documentadas e justificativa mínima de 10 caracteres (enforced também por trigger `validate_proposal_evidence`).
3. **Isolamento e Segurança**:
   - Todo dado privado pertence a uma `organization_id`.
   - Funções (`admin`, `analyst`, `viewer`) em tabela separada `organization_members`.
   - Service Worker não faz cache de páginas HTML nem dados privados (`globIgnores: ['**/*.html']`, `runtimeCaching: []`).
