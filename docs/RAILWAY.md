# Apresentação no Railway

Ambiente isolado autorizado em 01/12/2026. O Docker local e seus dados foram preservados. Não houve merge ou publicação de Production.

- Projeto: [Mosaico Links](https://railway.com/project/30c69a03-c3c7-4546-a8d0-e3f199ce2796?environmentId=72d6b591-ddee-4ac7-91e7-01201982a0ea).
- Ambiente: `apresentacao` (`72d6b591-ddee-4ac7-91e7-01201982a0ea`).
- URL reservada: <https://web-apresentacao.up.railway.app>.
- Estado inicial deste registro: infraestrutura criada; envio da aplicação e validação remota pendentes.

## Serviços

| Recurso | Configuração |
| --- | --- |
| `web` | API e frontend na mesma origem; `node dist/server/index.js`; porta 4310; uma réplica; sem suspensão automática. |
| `worker` | `node dist/server/worker.js`; sem domínio público; uma réplica. |
| `Postgres` | Imagem oficial Railway `ghcr.io/railwayapp-templates/postgres-ssl:17`, volume persistente, rede privada. |
| `Assets` | Bucket privado Railway, região `iad`, compartilhado por API e worker. |

`web` e `worker` compilam com `Dockerfile.railway`, executam `npm run db:migrate` como pre-deploy e usam reinício `ON_FAILURE`, máximo de cinco tentativas. O pre-deploy aplica somente migrações; nunca recria contas ou links. A API só recebe tráfego após `/api/v1/health/ready` responder com sucesso, com timeout de 120 segundos. As configurações foram aplicadas pelo MCP; os antigos arquivos `railway.json` foram recusados pelo provedor como descontinuados e não são utilizados.

A imagem fixa Node 22 pelo mesmo digest do Docker local e executa como `node` (UID 1000). Inclui Prisma 6.19 e migrações para o pre-deploy. `.local`, `.env*`, referências de identidade e configurações privadas não entram na imagem. O deploy por CLI deve respeitar `.gitignore`; nunca usar `--no-gitignore`.

## Configuração privada

Chaves RSA, assinatura de cookies e criptografia da outbox foram geradas exclusivamente para este ambiente e configuradas como variáveis compartilhadas do Railway. Não reutilizam as chaves locais. `APP_ORIGIN` corresponde à URL HTTPS exata; `DEPLOYMENT_ORGANIZATION_ID` identifica explicitamente a Mosaico desta instalação; `TRUST_PROXY_HOPS=1` corresponde à entrada HTTP do Railway. Manter somente uma réplica da API enquanto o limitador de requisições usar memória local.

Os serviços referenciam `Postgres.DATABASE_URL` e os campos `BUCKET`, `ENDPOINT`, `REGION`, `ACCESS_KEY_ID` e `SECRET_ACCESS_KEY` do bucket `Assets`. Não existem credenciais no código. Railway usa endereçamento S3 virtual-host: `S3_FORCE_PATH_STYLE=false`. Outros provedores mantêm o comportamento anterior quando essa variável é omitida.

A CLI usa um token restrito a este projeto/ambiente, conforme escolha do usuário. A autorização OAuth ampla não foi concedida. O token está em arquivo ignorado `.local/railway/token`, nunca em comandos versionados ou na documentação. Revogar no painel de tokens após concluir os envios, se não for manter o acesso operacional.

## Dados e acessos

O provisionamento inicial é operacional, em banco vazio, com transação e evento de auditoria. Usa apenas a projeção pública local (seis links simulados e redes sociais), novas contas e novas senhas. Não transfere sessões, convites, auditoria, links pessoais ou credenciais locais. O script recusa outro projeto/ambiente ou banco já preenchido e não executa em cada deploy.

Credenciais de apresentação: `.local/acesso-railway.txt`, ignorado pelo Git. Conta técnica: `ruan@mosaico.local`; edição da página pública: `pagina@mosaico.local`; usuário comum: `apresentacao@mosaico.local`. As senhas são diferentes das contas locais. O papel `EDITOR` permite o catálogo corporativo, sem console técnico ou gestão de membros.

## Verificação e operação

Antes do envio: 50 testes aprovados em PostgreSQL isolado, lint e typecheck aprovados, imagem Linux compilada, CLI Prisma funcional na imagem e UID 1000 confirmado. A validação remota deverá cobrir página anônima, login, permissões, edição, upload/leitura no bucket e persistência após reinício.

Após autenticar a CLI com o token via variável de processo, publicar cada serviço explicitamente:

```powershell
railway up --project 30c69a03-c3c7-4546-a8d0-e3f199ce2796 --environment apresentacao --service web --detach
railway up --project 30c69a03-c3c7-4546-a8d0-e3f199ce2796 --environment apresentacao --service worker --detach
```

Consultar deployments e logs pelo MCP ou painel. O envio retorna antes de a aplicação ficar saudável. Para retorno de código, usar o último deployment aprovado no Railway; migrações de dados não são desfeitas por rollback de imagem. Não apontar o Docker local ao banco remoto.

## Limites desta apresentação

O envio de convites por email depende de `SMTP_URL` e `MAIL_FROM`, ainda não configurados. O runtime de produção não grava prévias de emails e as contas já provisionadas permitem a demonstração. URLs dos links/redes continuam simuladas, conforme autorizado. Não foram configurados domínio próprio, backups agendados, PITR, alertas ou escalabilidade horizontal. O ambiente consome recursos do plano Railway existente; não houve troca de plano. Repositório sem remoto: não há PR, Preview de PR ou deploy automático por Git. Revisão independente continua pendente antes de merge e lançamento definitivo.
