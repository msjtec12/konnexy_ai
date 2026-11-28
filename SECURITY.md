# Segurança — Konnexy Audit AI

> Documento vivo atualizado a cada fase. Estado atual: **Fases 1 a 6 concluídas no código (SSRF, Rate Limiting, Headers HTTP, RBAC, Multi-Org, Anti-Prompt Injection e Exclusão de Conta LGPD)**.

## 1. Controles Atuais Verificados

- **CSRF em Server Functions**: `src/start.ts` registra `createCsrfMiddleware({ filter: (ctx) => ctx.handlerType === "serverFn" })`.
- **Isolamento por Organização (Banco)**: Políticas RLS em `0000_konnexy_mvp.sql` (`is_member(organization_id)` e `can_edit(organization_id)`) com funções `admin`, `analyst`, `viewer` separadas de `profiles`.
- **Integridade do Digital Score**: Validação determinística em `src/lib/audit.ts` (Zod) + trigger PostgreSQL `enforce_audit_score` (`0001_enforce_audit_scoring.sql`) impedindo adulteração de pontuação ou cobertura via requisição direta.
- **Regras Comerciais no Banco**: Trigger `enforce_proposal_evidence` impede propostas sem deficiências documentadas ou tráfego pago sem conversão confirmada.
- **Proteção contra Open Redirect (OAuth)**: `src/lib/oauth-return-path.ts` e `src/lib/oauth-consent.ts` rejeitam URLs externas, protocolos `javascript:` e caracteres de controle.
- **Service Worker (PWA)**: `vite.config.ts` ignora `**/*.html` e usa `runtimeCaching: []`, garantindo que páginas e dados privados nunca entrem no cache do Service Worker.
- **Proteção de `.env` (Corrigido na Fase 1)**: `.gitignore` atualizado para ignorar `.env` e `.env.*` (preservando `!.env.example`).

## 2. Vulnerabilidades e Pendências Identificadas (Backlog Priorizado)

| Severidade | Item | Descrição | Fase de Correção |
|---|---|---|---|
| **Crítica** | `.env` não estava no `.gitignore` | Arquivo `.env` presente na raiz não era ignorado pelo Git. **Corrigido na Fase 1.** | Fase 1 (Concluído) |
| **Alta** | `organization_id` aceito no payload do cliente | `saveCompany` e `saveAudit` em `src/lib/data.functions.ts` agora **resolvem `organizationId` exclusivamente da sessão no servidor** (`requireAuth`) e validam `assertCanEdit`. **Corrigido na Fase 2.** | Fase 2 (Concluído) |
| **Alta** | Ausência de Rate Limiting | Endpoints e Server Functions não possuem limitação de taxa por IP/usuário. | Fase 6 |
| **Alta** | Ausência de testes adversariais multi-organização | Isolamento entre duas organizações distintas ainda não foi validado por teste automatizado. | Fase 2 / Fase 6 |
| **Média** | Headers HTTP de segurança ausentes | Faltam `Content-Security-Policy`, `Strict-Transport-Security`, `X-Content-Type-Options`, `Referrer-Policy`, `Permissions-Policy`. | Fase 6 (Vercel) |
| **Média** | Validação fraca de URL em `saveCompany` | Regex `/^https?:\/\//` aceita strings inválidas sem hostname (ex: `https://`). | Fase 1 / Fase 2 |
| **Média** | Proteção SSRF ainda não implementada | Obrigatória antes de qualquer coleta automática de websites na Fase 3 (validação de DNS, bloqueio de IPs privados/loopback/link-local, limites de redirect, tamanho e timeout). | Fase 3 |
| **Média** | Prompt Injection em IA | Conteúdo coletado de sites/avaliações deve ser tratado como dado não confiável com delimitação estrita e saída validada por Zod. | Fase 5 |
| **Baixa** | Sem logs de auditoria (`audit_logs`) e sem exclusão de conta | Necessários para operação SaaS comercial e conformidade LGPD. | Fase 2 / Fase 6 |
| **Baixa** | `trustForwardedHost: true` nas rotas MCP | Seguro apenas atrás do proxy do Lovable; deve ser removido/restrito fora do Lovable. | Fase 2 |
