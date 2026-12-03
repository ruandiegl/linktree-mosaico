# Usuários no administrativo

Solicitação de 1 de dezembro de 2026: criar usuários e redefinir senhas de outras pessoas pelo administrativo. Esta decisão amplia a regra anterior de exclusividade técnica do PRD para contas comuns da própria organização.

Em **Administração → Pessoas e convites** (`/admin/membros`), o proprietário e administradores têm **Criar usuário** e **Redefinir senha**. A criação pede nome, email, papel, motivo e a senha de quem administra. A senha da pessoa pode ser definida (15–128 caracteres) ou gerada. A pessoa fica ativa e recebe um espaço próprio imediatamente, sem depender de SMTP ou convite.

Atualização visual do plano 005: a página segue a coluna central do Linktree, sem tabelas ou barra lateral. **Criar usuário** fica no topo; **Gerenciar acesso** e **Redefinir senha** ficam no menu de três pontos de cada pessoa. As regras abaixo continuam válidas.

O modal segue Work Sans, laranja Mosaico `#F25017`, fundo `#FAFAFA`/`#111116`, texto `#111116`/`#FFFFFF` e tokens de borda existentes. Mantém a tabela e adiciona ações explícitas, com campos alinhados à esquerda, diálogo rolável em telas pequenas e componentes shadcn. A confirmação mostra a identidade da pessoa e o efeito da operação, sem criar uma nova tela de gestão.

| Ação | Administrador | Proprietário |
| --- | --- | --- |
| Criar colaborador ou editor | Sim | Sim |
| Criar administrador | Não | Sim |
| Redefinir senha de colaborador/editor ativo | Sim | Sim |
| Redefinir senha de outro administrador ativo | Não | Sim |
| Desativar, reativar ou excluir conta de colaborador/editor da própria organização | Sim | Sim |
| Desativar, reativar ou excluir conta de outro administrador | Não | Sim |
| Redefinir a própria senha, do proprietário, de programador ou de conta vinculada a outra organização | Gestão técnica | Gestão técnica |

Membros e editores não recebem gestão de credenciais. As regras são aplicadas na API e na interface. Contas suspensas/desativadas precisam ser reativadas antes. Emails existentes não são sobrescritos ou associados automaticamente; o fluxo de convite continua disponível.

## Desativação e exclusão de contas — 03/12/2026

Em **Pessoas e acessos**, o menu de cada pessoa oferece **Desativar conta**, **Reativar conta** e **Excluir conta**, conforme o estado e as permissões. O padrão visual continua Linktree; os formulários usam Dialog/Field shadcn. A exclusão tem botão compacto vermelho, mostra a pessoa e exige digitar seu email e registrar motivo. Nenhuma conta existente é alterada automaticamente ao publicar.

Desativar muda a conta para `DISABLED` e o vínculo para `SUSPENDED`, impede login e revoga todas as sessões/refresh tokens. Reativar restaura os estados ativos e exige novo login. Os dados pessoais continuam sujeitos à política existente: após 30 dias desativada, o worker pode apagá-los; reativar depois disso cria um espaço vazio.

Excluir remove definitivamente usuário, vínculo, sessões, painel, links e tags pessoais. O email fica disponível para um novo cadastro, com outro ID. Antes de desativar ou excluir quem responde por links oficiais, é obrigatório transferi-los para outro editor/administrador/proprietário ativo da organização. Links e arquivos corporativos permanecem. Arquivos pessoais sem referências são removidos dos registros e sua exclusão no armazenamento é enfileirada na outbox; falhas são repetidas pelo worker. Se um arquivo pessoal ainda tiver referência fora do espaço excluído, a operação inteira é bloqueada com `ASSET_IN_USE`, sem mudar a propriedade ou ampliar o acesso ao arquivo. Convites pendentes do mesmo email na organização são revogados; auditoria é preservada pelo prazo existente.

As ações exigem sessão administrativa, CSRF, motivo, ID confirmado e versão atual do vínculo; exclusão exige também email confirmado. A permissão do ator é validada novamente dentro da transação serializável. Conta própria, proprietário, conta técnica e usuário associado a outra organização ficam protegidos; somente proprietário gerencia outros administradores. A gestão técnica mantém seu fluxo anterior de status global. As novas ações do portal usam a sessão autenticada, sem pedir novamente a senha do administrador. Em conflito, a lista é atualizada e o diálogo preserva o preenchimento para nova confirmação.

API: `PATCH /api/v1/admin/members/:id/account-status` e `DELETE /api/v1/admin/members/:id/account`, documentadas no OpenAPI. A listagem informa `canManageAccount` e motivo de indisponibilidade, sem expor associações de outras organizações. Sem migração de banco, nova dependência ou alteração de variáveis de ambiente.

Testes de integração em `tests/admin-accounts.test.ts`: desativação/reativação com dados pessoais, login e sessões revogados, exclusão com email/ID/versão confirmados, necessidade de transferência e preservação dos links/imagens oficiais, liberação do email, auditoria, CSRF, hierarquia, contas protegidas e isolamento. Os primeiros testes de cada nova rota falharam com 404 antes da implementação. A validação visual depende do BrowserOS neo conectado; testes HTTP não substituem ensaio do diálogo.

Revisão Standards encontrou um achado **alto, corrigido antes da publicação**: converter um arquivo pessoal ainda referenciado em arquivo sem proprietário ampliaria sua leitura. A exclusão agora falha atomicamente e preserva conta e ACL. Também foi corrigida a entrada de `style.icon` em criação/edição de links, que passa pela mesma autorização do ícone principal; arquivos de outra pessoa não podem ser referenciados. As regressões falharam antes das correções (exclusão 200 em vez de 409, criação 201 em vez de 404). Dados legados são cobertos com fixture explícita de referência antiga e verificação pela API de leitura 404 antes/depois do bloqueio.

Validação final: `npm run docker:test` com **66 testes aprovados em sete arquivos**; lint, typecheck, build, geração do OpenAPI (74 rotas) e `git diff --check` aprovados. A suíte inicialmente revelou um link oficial de teste que permanecia publicado entre cenários; a fixture passou a arquivá-lo após verificar sua preservação, e a suíte completa foi repetida com sucesso. Standards reavaliou e confirmou a correção do achado alto, sem outro achado relevante novo; Spec sem novo achado relevante. Permanecem as três pendências médias anteriores de `REVIEW-GITHUB.md`, a validação visual no Neo e a revisão humana independente. Nenhuma conta existente foi excluída ou desativada na validação.

A criação exige reautenticação recente (5 minutos). A redefinição de senha, por solicitação de 3 de dezembro de 2026, usa a sessão autenticada e as permissões do administrador, sem pedir novamente sua senha; isso também se aplica à gestão técnica. As duas ações exigem CSRF e motivo. A redefinição confirma o ID do usuário, grava apenas hash Argon2 e revoga todas as sessões, inclusive refresh e JWT ainda válido. Auditoria registra ator, alvo e motivo sem senha. Respostas não são armazenáveis; senha gerada só aparece no modal, que fecha em 60 segundos, sem persistência no cache de consultas. Não há envio automático de senha por email. Uma sessão administrativa comprometida pode redefinir as contas permitidas sem outra confirmação de senha; as demais operações sensíveis mantêm a reautenticação.

API: `POST /api/v1/admin/members` e `POST /api/v1/admin/members/:membershipId/password`, documentadas em OpenAPI. Sem migração ou alteração de credenciais existentes no deploy. Criação/redefinição não concedem `DEVELOPER_ADMIN`, acesso aos links pessoais alheios ou impersonação.

## Redefinição sem reconfirmar a senha — 03/12/2026

Em Pessoas e acessos e em Contas e credenciais, a redefinição pede a nova senha opcional, sua confirmação e o motivo, identificando a conta que será alterada. O campo de senha do administrador e a chamada a `/auth/reauthenticate` permanecem somente na criação de contas e nas outras operações técnicas que já os exigiam. A conta editora da página continua sem permissão para gerenciar credenciais.

Ao definir uma senha manualmente, **Confirmar nova senha** exige repetir exatamente o mesmo valor. Diferenças, inclusive apenas um dos campos preenchido, bloqueiam o envio e exibem erro. A validação ocorre no formulário, inclusive antes das chamadas à API; a confirmação não é enviada nem persistida. Os dois campos vazios mantêm a geração automática. O mesmo par de campos também é usado na criação administrativa e técnica para evitar erros de digitação da senha inicial. O componente compartilhado `NewPasswordFields` usa os controles shadcn existentes, erro associado ao campo e validação nativa do formulário. Sem alteração do contrato da API, migrações ou credenciais existentes.

Revisão deste complemento: componente novo e integração nos dois formulários integralmente conferidos, considerando a revisão anterior da branch. Standards e Spec sem achados relevantes novos. Lint, tipos, build e `git diff --check` aprovados. A validação dinâmica da confirmação no navegador ficou pendente por indisponibilidade das ferramentas do Neo; testes HTTP não cobrem a interação dos campos. Para conferir no formulário, testar senhas diferentes, apenas um campo preenchido, dois valores iguais, alteração do primeiro após confirmar, limpeza dos dois para gerar automaticamente e reabertura sem valores anteriores.

**Standards:** inventário da branch contra `origin/main=60aa850` e revisão anterior conferidos; incremento integralmente revisto, incluindo middleware, formulários, permissões, transações, testes e documentação. Nenhum achado relevante novo. As três pendências médias anteriores de retenção e conflitos permanecem em `REVIEW-GITHUB.md`.

**Spec:** os dois fluxos deixam de pedir novamente a senha do administrador, conforme o pedido, mantendo sessão autenticada, contexto, permissões, confirmação do alvo, motivo, auditoria e encerramento das sessões anteriores. Nenhum achado relevante novo. Revisão automatizada não substitui aprovação humana independente.

**Validação:** o teste de redefinição com sessão administrativa sem reautenticação falhou inicialmente com HTTP 403 e passou após a mudança. Testes direcionados de API/administração: 33 aprovados. Suíte Docker Linux/PostgreSQL: 60 aprovados em seis arquivos. `npm run lint`, `npm run build` (inclui os três projetos TypeScript), `npm run docs:api` e `git diff --check` aprovados. Não houve teste visual deste incremento: ferramentas do BrowserOS neo indisponíveis na sessão.

Validação de integração em `tests/admin-users.test.ts`: criação e primeiro login, geração de senha, redefinição e revogação de sessões, auditoria sem segredos, confirmação do alvo, permissões, contas protegidas e isolamento entre organizações. Primeiros testes falharam por rotas inexistentes antes da implementação. Revisão final e resultados completos são registrados no PR.

## Revisão e validação

### Standards

Revisados schemas, handlers, transações, DTOs, revogação, auditoria e exposição das credenciais. Nenhum achado relevante novo. A revisão detectou durante a implementação que o ramo de editores elegíveis também precisava do DTO sanitizado; o teste falhou antes da correção e passou depois. As pendências de retenção descritas em REVIEW-GITHUB.md são anteriores a esta tarefa.

### Spec

Criação, acesso imediato, redefinição e permissões conferidos contra a solicitação e as regras desta página. Nenhum achado relevante novo. A pendência anterior de conflitos em modais de links permanece fora deste incremento. Esta revisão automatizada não substitui aprovação humana independente.

Executado: `npm test -- tests/admin-users.test.ts` (6 aprovados), `npm run docker:test` (60 testes em 6 arquivos aprovados), `npm run lint`, `npm run build` (inclui typecheck dos três projetos), `npm run docs:api` e `git diff --check`. Docker local atualizado preservando dados existentes. No BrowserOS neo, o proprietário criou uma conta de validação pelo formulário, viu a confirmação com credencial gerada e redefiniu sua senha pelo botão da tabela. A credencial não foi registrada no relatório. Teste visual em desktop; aparelho móvel e leitor de tela não ensaiados.
