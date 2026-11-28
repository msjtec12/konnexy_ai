# Integrações de agentes

## Configurado
- OAuth do Lovable Cloud ativado nesta entrega; banco, perfis e login já existiam.
- Catálogo MCP gerado com `list_companies`, `list_audits` e `list_action_tasks`.
- Consultas limitadas a 100 registros, identidade do token OAuth e políticas de organização existentes; sem cliente privilegiado e sem políticas públicas adicionais.
- Tokens de sessão comuns não substituem tokens OAuth: exigência de `client_id` mantida.
- Consentimento público em `/.lovable/oauth/consent`; entrar por senha mantém a página, cadastro e provedores sociais retornam à solicitação de autorização.
- Ferramenta WebMCP `read_visible_companies` na página Empresas, respeitando pesquisa e arquivamento. Sem mutações, exclusões, envios ou publicação.
- Nome do catálogo segue o nome atual do projeto Lovable, “Screenshot Perfect”; a interface permanece Konnexy.

## Verificado
- Extração do manifesto concluída com três ferramentas.
- 39 testes aprovados incluindo aprovar/recusar com SDK simulado, solicitações expiradas, erros de decisão e retornos inseguros.
- Endpoint local sem autenticação retorna 401.
- Página sem identificador mostra erro; pedido com usuário desconectado abre login sem perder autorização.
- Navegador com conta temporária confirma erro legível em pedido inválido.

## Pendente
- A alteração para assinatura assimétrica foi recusada. Não foi aplicada, nem substituída por acesso público; a compatibilidade do acesso externo continua não validada.
- Aplicativo não publicado: o catálogo não está disponível para clientes externos.
- Não foi testado um consentimento real completo de um cliente externo. Antes de uso, validar aprovação, recusa, retorno por e-mail e provedores e a lista de URLs de retorno permitidas nas configurações de acesso.
- WebMCP não estava disponível no navegador de verificação; o registro usa detecção automática e não afeta a interface normal.