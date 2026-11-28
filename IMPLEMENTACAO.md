# Konnexy Audit AI — entrega inicial da Fase 1

## Implementado
- Painel com indicadores provenientes exclusivamente dos registros do workspace, período, evolução e oportunidades.
- Navegação completa em português; temas claro e escuro; menu recolhível e telas para celular.
- Acesso por e-mail/senha, Google e Lovable; formulário de cadastro, confirmação de e-mail e recuperação de senha.
- Perfil e espaço individual criados automaticamente no cadastro; funções em tabela de membros separada dos perfis; dados isolados por organização.
- Cadastro, edição, pesquisa, arquivamento e restauração de empresas; prevenção de duplicidade por nome e cidade na organização.
- Auditoria manual inicial com 12 critérios, evidências obrigatórias, pesos solicitados, cobertura e classificação determinística.
- Validação da pontuação também no banco: alterar a nota enviada não altera o resultado calculado.
- Plano de ação gerado a partir das deficiências, prazo de 7/30/60/90 dias, filtro e conclusão de tarefas.
- Quatro pacotes nos valores informados; propostas com preços ajustáveis por documento, justificativas, status e anúncios bloqueados sem atendimento/conversão confirmados.
- Três modelos de PDF com fontes, evidências, score, cobertura, plano e limitações; resumo executivo revisável e prévia resumida.
- Exportação de dados em JSON e alteração de senha com senha atual.
- Manifest e ícones de instalação; worker configurado apenas para arquivos estáticos, sem cache de páginas ou dados privados.

## Arquivos principais
- `src/styles.css`: identidade e layouts.
- `src/routes/*`: páginas e metadados individuais.
- `src/components/app-shell.tsx`, `workspace-provider.tsx`, `auth-dialog.tsx`: navegação e sessão.
- `src/components/dashboard.tsx`, `companies.tsx`, `company-dialog.tsx`: painel e empresas.
- `src/components/manual-audit.tsx`, `audit-history.tsx`, `commercial.tsx`, `settings.tsx`: fluxos operacionais.
- `src/lib/audit.ts`, `data.functions.ts`, `report.ts`, `pwa.ts`: regras, ações autenticadas, PDF e instalação.
- `drizzle/migrations/0000_konnexy_mvp.sql`, `0001_enforce_audit_scoring.sql`: armazenamento e proteção.
- `public/manifest.webmanifest`, ícones e `vite.config.ts`: instalação.
- `src/test/audit.test.ts`, `AGENTS.md`, `roadmap.md`: testes, decisões e pendências.

## Verificação realizada
- 23 testes aprovados: pesos, faixas, cobertura, evidências, indisponibilidade, preços, preparo para anúncios e página inicial.
- Navegador com conta temporária de teste, não com a conta do proprietário: criar empresa, ler após recarregar, editar, salvar auditoria, gerar plano, concluir/reabrir tarefa, criar proposta, aceitar e exportar PDF.
- PDF de duas páginas inspecionado, com valor de R$250 e evidências presentes.
- Telas de painel, empresas, auditoria, histórico, propostas, relatórios, configurações e integrações em 390 × 844 sem excesso horizontal da página.
- Tema escuro, saída com remoção de dados privados e ausência de worker no preview verificados.
- Última verificação automática sem erros de compilação. Não foi executada uma compilação manual.

## Limitações e riscos
- Fase 1 ainda não está completa para operação comercial: convites, gestão de membros, exclusão de conta, logs, limites de requisições e auditoria aprofundada de segurança não estão entregues.
- Políticas de isolamento e funções existem, mas teste adversarial com duas contas de organizações distintas e certificação WCAG não foram realizados.
- Os 12 critérios são uma metodologia inicial, não a bateria técnica completa de todas as fases.
- Todos os dados são manuais. APIs Google, PageSpeed, OpenAI, Gemini e DataForSEO não estão conectadas; IA e comparação de concorrentes são identificadas como pendentes.
- Listas limitadas a 1.000 registros; paginação/indicadores agregados precisam ser feitos antes de uso em grande escala.
- Não há edição de catálogo global de serviços nem condições personalizadas completas. O preço é ajustável ao criar cada proposta.
- PDF é textual: não contém capa ilustrada, logomarca, gráficos incorporados nem comparação de concorrentes; a prévia é resumida, não renderização do PDF.
- O worker de produção e a instalação ainda não foram verificados, pois o app não foi publicado. Não há acesso offline a páginas privadas. O arquivo gerado `dist/client/sw.js` não estava disponível para inspeção neste ambiente.
- Login por senha/Google/Lovable está configurado, mas o fluxo de confirmação por e-mail e a ida e volta nos provedores não foram exercitados no teste temporário.
- Política de privacidade precisa de responsável, contato, prazo de retenção e revisão jurídica.
- Neon/Vercel não foram integrados; a aplicação mantém a arquitetura nativa suportada do Lovable.
- Nenhuma cobrança real ou publicação foi realizada.

## Próximas etapas
1. Concluir exclusão, convites, logs, limites, paginação e testes entre organizações.
2. Validar política de privacidade e acessibilidade.
3. Aprimorar modelos de PDF e catálogo editável.
4. Publicar apenas com autorização, então validar instalação e worker.
5. Implementar automações da Fase 2 com fontes reais, custos e autorização explícitos.