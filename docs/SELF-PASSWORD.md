# Troca da própria senha — 03/12/2026

Em **Minha conta**, qualquer pessoa autenticada no portal pode abrir **Trocar senha**. O modal shadcn pede senha atual, nova senha (15 a 128 caracteres) e confirmação. A nova senha precisa ser diferente da atual. Não há geração automática neste fluxo.

Esta solicitação substitui a restrição do PRD original sobre troca da própria senha. A redefinição administrativa de outras pessoas continua com as permissões existentes, sem exigir a senha da conta Ruan ou de outro administrador.

`POST /api/v1/me/password` aceita somente `currentPassword`, `password` e `passwordConfirmation`. A API verifica sessão, contexto PORTAL, CSRF, limites de tentativas, senha atual e confirmação. Senha atual incorreta retorna 403 `INVALID_CURRENT_PASSWORD`, preservando a sessão para corrigir o campo. Dados inválidos retornam 400; a confirmação divergente é associada a `passwordConfirmation`.

A gravação usa Argon2 e transação serializável com controle da versão das credenciais. Trocas concorrentes não podem sobrescrever uma mudança já concluída. Todas as sessões da pessoa, inclusive técnicas e de refresh, são revogadas, os cookies são removidos e o navegador limpa os dados privados e retorna ao login. Nome, email e papéis permanecem iguais. Auditoria `account.password.changed` registra apenas ator e alvo, sem senhas ou hashes. Não há migração nem alteração de credenciais existentes ao publicar a funcionalidade.

Validação HTTP em PostgreSQL isolado: troca por colaborador, senha antiga inválida após a troca, novo login, sessões e refresh revogados, papéis preservados, auditoria sem segredos, autenticação, CSRF, senha incorreta, limites de tamanho, confirmação, campos extras, contexto técnico e concorrência. No navegador, conferir os três campos, erro de confirmação, erro de senha atual, cancelamento e retorno ao login após salvar.

Validação desta entrega: 70 testes em oito arquivos aprovados em Docker (Node 22/PostgreSQL 17), lint, tipos e build aprovados; OpenAPI com 75 rotas. No BrowserOS Neo, usando uma conta descartável no Docker local, foram conferidos os três campos obrigatórios e mascarados, bloqueio por confirmação diferente, erro de senha atual incorreta preservando a sessão, fechamento com Escape, reabertura limpa, sucesso retornando ao login e novo acesso com a senha alterada. Standards e Spec revisaram o inventário contra a main e todo o incremento, incluindo arquivos novos, sem achados relevantes novos; as pendências anteriores da branch e a revisão humana independente continuam registradas no PR.
