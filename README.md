# Konnexy Audit AI

Plataforma profissional de auditoria digital, diagnóstico baseado em evidências, planos de ação priorizados, propostas comerciais e relatórios executivos em PDF.

## Stack Tecnológica

- **Frontend & SSR**: React 19, TypeScript, TanStack Start, TanStack Router, TanStack Query
- **Estilização & UI**: Tailwind CSS 4, Shadcn UI, Radix UI, Lucide React, Recharts
- **Validação & Relatórios**: Zod 4, jsPDF
- **Banco de Dados**: PostgreSQL + Drizzle ORM (em migração planejada de Supabase para Neon PostgreSQL na Fase 2)
- **Testes & Qualidade**: Vitest, Testing Library, ESLint, Prettier

## Requisitos

- **Node.js**: `>= 22.12.0` recomendado (exigido por `@tanstack/start-server-core` e Vite 8)
- **Gerenciador de pacotes**: `npm` ou `bun`

## Configuração Local

1. Copie `.env.example` para `.env` e preencha as variáveis necessárias:
   ```bash
   cp .env.example .env
   ```
2. Instale as dependências:
   ```bash
   npm install
   ```
3. Execute o servidor de desenvolvimento:
   ```bash
   npm run dev
   ```

## Scripts Disponíveis

- `npm run dev` — inicia o servidor de desenvolvimento Vite + TanStack Start
- `npm run build` — gera o build de produção
- `npm run preview` — pré-visualiza o build de produção
- `npm run typecheck` — executa verificação de tipos TypeScript (`tsc --noEmit`)
- `npm run lint` — executa ESLint
- `npm test` — executa a suíte de testes Vitest

## Documentação do Projeto

- [AUDITORIA_TECNICA.md](./AUDITORIA_TECNICA.md) — Diagnóstico técnico completo da Fase 1
- [ARCHITECTURE.md](./ARCHITECTURE.md) — Arquitetura e regras de negócio
- [MIGRATION_PLAN.md](./MIGRATION_PLAN.md) — Plano de independência do Lovable, Neon PostgreSQL e Vercel (Fase 2)
- [SECURITY.md](./SECURITY.md) — Postura de segurança e backlog de correções
- [INTEGRATIONS.md](./INTEGRATIONS.md) — Mapa de integrações externas e compliance
- [TEST_REPORT.md](./TEST_REPORT.md) — Resultados de testes, typecheck, lint e build
- [CHANGELOG.md](./CHANGELOG.md) — Histórico de alterações
