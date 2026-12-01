# Operação Docker local

O projeto Compose é `mosaico-linktree`. A instalação ativa usa PostgreSQL 17 em Docker, API e frontend compilado em **http://localhost:5174**, e worker separado. A pasta `.local/development-postgres` permanece como cópia nativa anterior à transferência; ela não recebe as gravações feitas no Docker.

## Preparar e executar

Requer Docker Desktop com containers Linux e Compose v2. A implementação foi validada com Desktop 4.40.0, Engine 28.0.4 e Compose 2.34.0. Os auxiliares npm requerem Node.js 22.12+ e `npm ci` no host.

```powershell
npm run docker:prepare
npm run docker:build
npm run docker:up
npm run docker:status
```

`docker:prepare` cria `.env.docker.local` uma única vez, com senha aleatória hexadecimal e `APP_PORT=5174`, sem alterar `.env`. Preserve esse arquivo: mudar apenas a variável não muda a senha de um banco já inicializado. A senha usada na URL deve continuar hexadecimal, sem caracteres reservados. Não publique a saída de `docker compose config` sem `--quiet`, nem a inspeção completa das variáveis dos containers.

As imagens oficiais Node 22 e PostgreSQL 17 estão fixadas por digest. A imagem da aplicação usa `NODE_ENV=production` por padrão; o **Compose local** o substitui por `development`, usa chaves persistentes e `MAIL_MODE=preview`. Homologação/produção exigem outra configuração, HTTPS, chaves explícitas, SMTP/storage e revisão próprios.

Use **localhost**, e não o IP da máquina, para os cookies Secure locais. A porta é publicada apenas em `127.0.0.1`. Pare o runtime nativo/Vite antes de subir o Docker na mesma porta. Para recompilar depois de alterar código, execute novamente `docker:build` e `docker:up`; não há hot reload nessa composição.

## Serviços e volumes

| Serviço   | Comportamento                                                                                                 |
| --------- | ------------------------------------------------------------------------------------------------------------- |
| `db`      | PostgreSQL 17.12, porta 5432 somente interna, prontidão por `pg_isready`.                                     |
| `migrate` | Prisma 6.19.0 no alvo `tooling`; encerra com código 0 após aplicar migrações pendentes. Falha bloqueia a API. |
| `api`     | Usuário `node`, frontend e `/api/v1` na mesma origem; prontidão consulta o banco.                             |
| `worker`  | Usuário `node`, processamento de outbox e retenção; começa após API saudável. Sem healthcheck HTTP.           |
| `tools`   | Perfil operacional opcional, com CLI Prisma e scripts. Compartilha os volumes privados da instalação.         |

Volumes persistentes: `mosaico-linktree_postgres`, `mosaico-linktree_runtime` (chaves), `mosaico-linktree_assets` e `mosaico-linktree_mail`. Não são servidos pelo diretório estático. API e worker usam as mesmas chaves e arquivos. Em instalação vazia, a API prepara as chaves antes do worker.

```powershell
docker compose --env-file .env.docker.local logs --tail=100 api migrate worker
npm run docker:down
npm run docker:up
```

`docker:down` remove containers/rede e mantém volumes. **Não acrescente `--volumes`** na instalação ativa. Os processos recebem SIGTERM, com 20 segundos para aplicação/worker e 30 para o banco. `restart: unless-stopped` cobre saída inesperada dos processos contínuos; um container apenas `unhealthy` não é reiniciado automaticamente.

`docker:up` espera a API saudável e então inicia o worker. A sequência evita a limitação do Compose 2.34 ao usar `--wait` com serviço sem healthcheck. A perda do banco faz a prontidão retornar erro; após seu retorno, a API reconecta e o worker pode ser reiniciado pela política do Docker.

## Instalação vazia e ferramentas

A subida nunca executa seed. Em uma instalação **nova de demonstração**, depois das migrações:

```powershell
docker compose --env-file .env.docker.local run --rm tools npm run db:seed
docker compose --env-file .env.docker.local run --rm tools node node_modules/tsx/dist/cli.mjs scripts/seed-home-demo.ts
```

As credenciais geradas ficam no volume `runtime`, em `/app/.local/acesso.txt`. Para guardá-las localmente sem imprimi-las no terminal:

```powershell
docker compose --env-file .env.docker.local cp api:/app/.local/acesso.txt .local/docker/acesso.txt
```

Na instalação transferida, continue usando as contas existentes e `.local/acesso.txt`. O bootstrap operacional de uma instalação real está documentado em [Operação](OPERATIONS.md); exige variáveis temporárias próprias e banco vazio. Não use seed para produção.

Para reaplicar migrações manualmente, com aplicação parada e após backup:

```powershell
docker compose --env-file .env.docker.local run --rm migrate
```

## Transferir a instalação nativa

Esta transferência **já foi realizada neste workspace**. O auxiliar abaixo existe para repetir o procedimento em outro destino vazio; ele recusa banco com tabelas e volumes privados preenchidos.

1. Parar a API/Vite e o worker nativos. Não permitir gravações na origem durante a exportação. O auxiliar verifica as portas comuns, mas o operador também deve conferir workers iniciados separadamente.
2. Preparar ambiente e imagens com `docker:prepare` e `docker:build`. Não subir a API antes da restauração.
3. Exportar o banco nativo PostgreSQL 17 e os arquivos privados:

```powershell
npm run docker:data -- backup-native
```

O auxiliar inicia somente o PostgreSQL nativo se necessário e o encerra se ele próprio o iniciou. Usa `pg_dump` 17 pelo Docker Desktop (`host.docker.internal`); não transfere o diretório físico Windows para Linux. A cópia inclui histórico de migrações, chaves, assets e prévias, com hashes de integridade. Não inclui toda a pasta `.local`.

4. Usar o diretório retornado, imediatamente dentro de `.local/docker/backups`:

```powershell
npm run docker:data -- restore .local/docker/backups/DIRETORIO
npm run docker:up
```

A restauração verifica dump e arquivos, inicia apenas o banco, importa em transação, confere contagens/hashes das tabelas, copia arquivos e ajusta permissões. Não limpa nem sobrescreve banco preenchido. Uma falha depois do commit pode deixar um **destino parcial**: preserve origem e backup, investigue e use outro destino vazio; não repita removendo proteções. O marcador local da importação fica em `.local/docker/import.json`.

## Backup e retorno

```powershell
npm run docker:data -- backup
```

O backup interrompe brevemente API e worker, exporta o banco e copia os arquivos privados. Ao terminar, retoma somente os serviços que estavam em execução. O manifesto só é gravado após concluir as cópias. Confirme código de saída zero e `docker:status` ao final; erros na retomada também fazem o comando falhar.

Os backups ficam em `.local/docker/backups/<data>/`, ignorados pelo Git, com dump customizado, chaves e arquivos **sem criptografia adicional**. São sensíveis: restrinja o acesso e use armazenamento criptografado para cópias externas. Não foram configurados agendamento, retenção automática nem PITR. A restauração exige destino vazio e usa o mesmo comando `docker:data -- restore`.

Esse dump preserva o estado do banco, incluindo sessões e convites. Ele tem semântica diferente do backup criptografado da aplicação descrito em `OPERATIONS.md`, cuja recuperação revoga sessões/convites. Revise ações posteriores ao snapshot antes de disponibilizar qualquer recuperação antiga.

O banco nativo original e os backups foram mantidos. Antes de novas gravações no Docker, o retorno consistia em parar o Docker e retomar o runtime nativo. **Depois de novas gravações**, retornar à cópia antiga exige transferir/reconciliar essas alterações; apenas executar `npm run dev` abre dados antigos.

## Verificações

```powershell
docker compose --env-file .env.docker.local config --quiet
npm run docker:test
npm run docker:smoke
```

`docker:test` usa projeto exclusivo por execução, senha efêmera e PostgreSQL/arquivos em tmpfs. Aplica migrações, cria fixtures e executa os 47 testes HTTP; remove somente seus containers/rede. Não usa o wrapper PostgreSQL nativo nem o banco transferido.

`docker:smoke` verifica a instalação demonstrativa atual pelo endereço público: HTML, prontidão, login de conta existente, uma categoria Geral, favoritos, cookies Secure, refresh, CSRF e logout. Lê a segunda conta de `.local/access.json` do host; não imprime credenciais. Ele cria e encerra uma sessão de teste, portanto produz registros normais de sessão/auditoria. Instalações sem essas fixtures exigem outro teste de acesso.

Os testes nativos continuam disponíveis em `npm test`, com banco temporário próprio. A evidência executada e as limitações estão em [DOCKER-004.md](DOCKER-004.md).
