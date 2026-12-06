# Apresentação no Railway

Ambiente isolado autorizado em 01/12/2026. O Docker local e seus dados foram preservados. Não houve merge ou publicação de Production.

- Projeto: [Mosaico Links](https://railway.com/project/30c69a03-c3c7-4546-a8d0-e3f199ce2796?environmentId=72d6b591-ddee-4ac7-91e7-01201982a0ea).
- Ambiente: `apresentacao` (`72d6b591-ddee-4ac7-91e7-01201982a0ea`).
- URL publicada: <https://web-apresentacao.up.railway.app>.
- Estado confirmado: web, worker e PostgreSQL online, uma réplica ativa de cada, sem trabalho de deploy pendente. Contas, conteúdo público e armazenamento validados.
- Origem dos serviços `web` e `worker`: [ruandiegl/linktree-mosaico](https://github.com/ruandiegl/linktree-mosaico), branch `feat/centralizador-links`, com deploy automático por push. Os comandos, variáveis, PostgreSQL, bucket e domínio existentes foram preservados.
- Primeiro deploy conectado ao GitHub: web `6bc51c2e-55c0-4470-ae85-2019813cfefc`; worker `d498cae6-b97b-4528-aaf2-4602be07172a`, ambos online. Deploys posteriores são consultáveis no painel e no histórico do repositório.

## Serviços

| Recurso    | Configuração                                                                                                    |
| ---------- | --------------------------------------------------------------------------------------------------------------- |
| `web`      | API e frontend na mesma origem; `node dist/server/index.js`; porta 4310; uma réplica; sem suspensão automática. |
| `worker`   | `node dist/server/worker.js`; sem domínio público; uma réplica.                                                 |
| `Postgres` | Imagem oficial Railway `ghcr.io/railwayapp-templates/postgres-ssl:17`, volume persistente, rede privada.        |
| `Assets`   | Bucket privado Railway, região `iad`, compartilhado por API e worker.                                           |

`web` e `worker` compilam com `Dockerfile.railway`, executam `npm run db:migrate` como pre-deploy (timeout de 180 segundos) e usam reinício `ON_FAILURE`, máximo de cinco tentativas. A configuração final aplica somente migrações; nunca recria contas ou links. A API só recebe tráfego após `/api/v1/health/ready` responder com sucesso, com timeout de 120 segundos. As configurações foram aplicadas pelo MCP; os antigos arquivos `railway.json` foram recusados pelo provedor como descontinuados e não são utilizados.

A imagem fixa Node 22 pelo mesmo digest do Docker local e executa como `node` (UID 1000). Inclui Prisma 6.19 e migrações para o pre-deploy. `.local`, `.env*`, referências de identidade e configurações privadas não entram na imagem. O deploy por CLI deve respeitar `.gitignore`; nunca usar `--no-gitignore`.

## Configuração privada

Chaves RSA, assinatura de cookies e criptografia da outbox foram geradas exclusivamente para este ambiente e configuradas como variáveis compartilhadas do Railway. Não reutilizam as chaves locais. `APP_ORIGIN` corresponde à URL HTTPS exata; `DEPLOYMENT_ORGANIZATION_ID` identifica explicitamente a Mosaico desta instalação; `TRUST_PROXY_HOPS=1` corresponde à entrada HTTP do Railway. Manter somente uma réplica da API enquanto o limitador de requisições usar memória local.

Os serviços referenciam diretamente `Postgres.DATABASE_URL` e os campos `BUCKET`, `ENDPOINT`, `REGION`, `ACCESS_KEY_ID` e `SECRET_ACCESS_KEY` do bucket `Assets`. Não encadear essas referências através de variáveis compartilhadas: isso resolveu a URL do banco como vazia nas duas primeiras tentativas, já corrigidas. As chaves próprias da aplicação referenciam `shared`. Não existem credenciais no código. Railway usa endereçamento S3 virtual-host: `S3_FORCE_PATH_STYLE=false`. Outros provedores mantêm o comportamento anterior quando essa variável é omitida.

A CLI usou um token restrito a este projeto/ambiente, conforme escolha do usuário. A autorização OAuth ampla não foi concedida. O token de envio foi revogado após os deploys, com confirmação no painel, e o arquivo temporário local foi removido. O token anterior exposto no retorno de uma ferramenta também foi revogado, antes de ser utilizado. Um novo envio por CLI requer outro token restrito, fornecido via variável de processo e nunca versionado.

## Dados e acessos

O provisionamento inicial foi executado em banco vazio com `scripts/railway-bootstrap.mjs`, transação e evento de auditoria, após autorização explícita das três contas e de seus papéis. Usa apenas a projeção pública local (seis links simulados e redes sociais), novas contas e novas senhas. Não transfere sessões, convites, auditoria, links pessoais ou credenciais locais. Somente hashes Argon2id foram enviados; senhas não foram armazenadas em variáveis do Railway. O script recusa outro projeto/ambiente ou banco preenchido com outra organização; se a organização já existe, preserva seus dados. Não executa em cada deploy: o comando temporário e `PRESENTATION_BOOTSTRAP_JSON` foram removidos e a configuração limpa foi publicada novamente.

Credenciais de apresentação: `.local/acesso-railway.txt`, ignorado pelo Git. Conta técnica: `ruan@mosaico.local`; edição da página pública: `pagina@mosaico.local`; usuário comum: `apresentacao@mosaico.local`. As senhas são diferentes das contas locais. O papel `EDITOR` permite o catálogo corporativo, sem console técnico ou gestão de membros.

## Verificação e operação

Antes do envio: 50 testes aprovados em PostgreSQL isolado, lint e typecheck aprovados, imagem Linux compilada, CLI Prisma funcional na imagem e UID 1000 confirmado. O script operacional passou por lint, checagem de sintaxe e execução real transacional.

Validação remota concluída:

- HTTPS e prontidão, seis links públicos e três redes sociais; sem edição, favoritos, pesquisa ou filtros para visitantes.
- Login das três contas, editor sem acesso a membros/console técnico, membro sem edição pública e administrador técnico com reautenticação.
- Gravação do cabeçalho, CSRF e cookies Secure; upload privado, publicação/leitura de ícone e bloqueio após despublicação. Link temporário arquivado e imagem removida pela API, restaurando os seis links originais.
- Bucket: criação, leitura, hash de integridade e remoção de imagem temporária confirmados.
- BrowserOS neo: login e retorno à gestão pública, cabeçalho/redes, favoritar e desfavoritar, edição na mesma página, modal de novo link e logout. Screenshot da página anônima inspecionado.
- Novo deployment sem bootstrap preservou contas e links; sessão continuou válida, favoritos foram gravados e a página anônima continuou correta após logout.

O histórico do Railway mantém as duas falhas iniciais de pre-deploy por URL vazia; não são falhas das réplicas atuais. A revisão técnica examinou imagem, exclusão de segredos, referências, permissões e idempotência do bootstrap. As referências e o procedimento de novo deploy foram corrigidos durante a validação. Revisão independente permanece pendente.

Atualização da interface em 01/12/2026: botão de remoção com círculo vermelho de 26 px e área de toque preservada em 44 × 44 px, usando variante própria do Button shadcn. A regra global de tamanho foi considerada na redução visual. “Página inicial” aparece no menu principal e no menu lateral administrativo/técnico; o retorno fecha o menu e sai do modo de edição. Lint, tipos e build Linux aprovados. BrowserOS neo confirmou navegação a partir da gestão pública e do catálogo, encerramento da edição e tamanho/cor renderizados no site publicado. Sem mudanças de API, banco ou worker. Token temporário de envio revogado após a atualização.

O fluxo normal agora é publicar somente a branch da tarefa no GitHub; o Railway compila `Dockerfile.railway` e aplica os comandos próprios de cada serviço. `main` só recebe código por PR após revisão independente. O ambiente de apresentação permanece ligado à branch da tarefa; não foi criado um ambiente de Production.

Como alternativa operacional, após autorizar outro token restrito via variável de processo, a CLI pode publicar cada serviço explicitamente:

```powershell
railway up --project 30c69a03-c3c7-4546-a8d0-e3f199ce2796 --environment apresentacao --service web --detach
railway up --project 30c69a03-c3c7-4546-a8d0-e3f199ce2796 --environment apresentacao --service worker --detach
```

Consultar deployments e logs pelo MCP ou painel. O envio retorna antes de a aplicação ficar saudável. Nesta execução, redeploy reutilizou a configuração do deployment anterior; para aplicar uma mudança de comando, foi necessário um novo `railway up`. Conferir o comando efetivamente executado nos logs, além das configurações do serviço. Para retorno de código, usar o último deployment aprovado no Railway; migrações de dados não são desfeitas por rollback de imagem. Não apontar o Docker local ao banco remoto.

## Limites desta apresentação

O envio de convites por email depende de `SMTP_URL` e `MAIL_FROM`, ainda não configurados. O runtime de produção não grava prévias de emails e as contas já provisionadas permitem a demonstração. URLs dos links/redes continuam simuladas, conforme autorizado. Não foram configurados domínio próprio, backups agendados, PITR, alertas ou escalabilidade horizontal. O ambiente consome recursos do plano Railway existente; não houve troca de plano. A apresentação é compartilhada e não é uma Preview isolada por PR. Pendências técnicas da revisão estão em [REVIEW-GITHUB.md](REVIEW-GITHUB.md); revisão independente continua pendente antes de merge e lançamento definitivo.
