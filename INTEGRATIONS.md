# Integrações Externas — Konnexy Audit AI

> Documento vivo atualizado a cada fase. Estado atual: **Fases 1 a 6 concluídas — todas as camadas de integração implementadas no servidor com fallback manual seguro**.

## 1. Matriz de Integrações

| Integração | Status no Código | Ativação | Notas Técnicas e Compliance |
|---|---|---|---|
| **Neon PostgreSQL + Drizzle ORM** | Implementado (`src/db/`) | `DATABASE_URL`, `DATABASE_URL_UNPOOLED` | Pool `@neondatabase/serverless`, transações, migrations SQL puras em `src/db/migrations/`. |
| **Better Auth (E-mail/Senha + Google OAuth)** | Implementado (`src/lib/auth.server.ts`) | `AUTH_SECRET`, `APP_URL`, `GOOGLE_CLIENT_ID`/`SECRET` | Cookies `HttpOnly`, criação atômica de workspace, 100% independente do Lovable/Supabase. |
| **Google Places API (New)** | Implementado (`src/lib/google-places.server.ts`) | `GOOGLE_PLACES_API_KEY` | `X-Goog-FieldMask` estrito, atribuição Google Maps Platform, rate limit e tratamento de 429/403. |
| **Google PageSpeed Insights API v5** | Implementado (`src/lib/pagespeed.server.ts`) | `GOOGLE_PAGESPEED_API_KEY` | Mobile + Desktop, separação explícita entre dados de laboratório (Lighthouse) e dados de campo (CrUX / INP). |
| **Scanner Técnico de Websites** | Implementado (`src/lib/website-scanner.server.ts`) | Nativo (sem chave) | Proteção SSRF (`src/lib/ssrf.server.ts`: DNS, IPs privados, redirects, timeout, limite de bytes). Nunca afirma indexação no Google. |
| **OpenAI API** | Implementado (`src/lib/ai.server.ts`) | `OPENAI_API_KEY` | Structured JSON + Zod, defesa contra prompt injection (`<untrusted_evidence>`), `max_tokens` limitado. Nunca altera Digital Score. |
| **Google Gemini API** | Implementado (`src/lib/ai.server.ts`) | `GEMINI_API_KEY` | Provedor desacoplado selecionável na interface Konnexy Intelligence. |
| **DataForSEO** | Variáveis preparadas (`env.server.ts`) | `DATAFORSEO_LOGIN`, `DATAFORSEO_PASSWORD` | Sem credenciais configuradas, nenhum ranking orgânico é exibido. |

## 2. Garantias de Transparência

- A auditoria manual funciona 100% sem integrações externas.
- Nenhuma requisição paga ou externa é feita sem configuração explícita de credenciais no servidor e ação autorizada.
- Nenhuma chave privada usa prefixo `VITE_`.
