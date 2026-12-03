# Conteinerizar o banco e a API com Docker

Índice: **004**. Data: **01/12/2026**. Base analisada: `0974f16`, branch `feat/centralizador-links`.

Situação: **implementado localmente em 01/12/2026**, após autorização para execução. Banco e arquivos foram transferidos e verificados; operação em [docs/DOCKER.md](../docs/DOCKER.md), evidências e limites em [docs/DOCKER-004.md](../docs/DOCKER-004.md). A validação autenticada no BrowserOS neo aguarda a conexão MCP; a revisão independente também permanece pendente. As seções abaixo preservam o desenho aprovado e o estado encontrado antes da implementação.

## Objetivo e escopo

Executar PostgreSQL e API do Linktree pelo Docker Compose, com inicialização previsível e persistência dos dados. A página deve continuar acessível em `http://localhost:5174`, com login, links, categorias, favoritos, edição e arquivos existentes.

O foco é o **ambiente local**. O frontend compilado será servido pela própria API Express, como o código já permite; não é necessário outro container para ele. O worker continuará separado da API, usando a mesma imagem, para manter os convites, a outbox e as tarefas periódicas funcionando.

Produção, hospedagem, publicação de imagens, GitHub/Vercel e mudança de credenciais de ambientes existentes ficam fora desta implementação. A imagem deve continuar utilizável em produção com a configuração apropriada, sem confundir o modo local com um ambiente de produção aprovado.

## Estado encontrado

- `Dockerfile` já compila a aplicação e define o runtime Node 22, usuário `node`, listener `0.0.0.0:4310` e healthcheck de prontidão. O runtime ainda recebe todas as dependências e arquivos de ferramentas.
- `compose.yaml` tem somente PostgreSQL 17, um volume chamado `postgres` e publicação local na porta 5434. Exige `POSTGRES_PASSWORD`; não há serviços de API ou worker.
- `npm run dev` inicia PostgreSQL nativo em 5440, Vite em 5174, API em 4310 e worker. O banco fica em `.local/development-postgres`; chaves, assets e prévias também usam `.local`.
- A API aceita origem configurada em `APP_ORIGIN`, usa cookies `Secure` e valida CSRF. Em produção, `server/config.ts` exige HTTPS e chaves explícitas. Apenas adicionar a API ao Compose atual não resolve essas dependências.
- O projeto usa Prisma **6.19.0** e possui seis migrações. O comando existente para aplicá-las é `npm run db:migrate`, que executa `prisma migrate deploy`.
- Não há remoto configurado. A suíte mais recente tem **47 testes aprovados**; isso é uma referência anterior, não uma validação da futura imagem Docker.

## Arquitetura prevista

| Serviço   | Responsabilidade                         | Inicialização e acesso                                                                                                  |
| --------- | ---------------------------------------- | ----------------------------------------------------------------------------------------------------------------------- |
| `db`      | PostgreSQL 17, com volume persistente    | Rede do Compose; porta 5432 interna. Sem publicação no host por padrão.                                                 |
| `migrate` | Aplicar as migrações versionadas uma vez | Aguardar `db` saudável, executar a CLI Prisma instalada e encerrar com código 0. Falha bloqueia a aplicação.            |
| `api`     | API Express e frontend compilado         | Aguardar banco saudável e migrações concluídas; publicar `127.0.0.1:5174:4310`.                                         |
| `worker`  | Outbox, convites, assets e retenção      | Mesmo código/configuração compatível da API; iniciar após sua preparação, compartilhando chaves e arquivos necessários. |

A API conecta ao host **`db:5432`**, e não a `localhost` ou à antiga porta do PostgreSQL nativo. O navegador continua usando a origem pública `http://localhost:5174` e caminhos `/api/v1`, sem CORS adicional. A rede interna do Compose mantém o banco acessível aos serviços pelo nome. [Referência: rede do Compose](https://docs.docker.com/compose/how-tos/networking/).

Usar `service_healthy` para o banco e `service_completed_successfully` para o job de migração, conforme a versão do Compose validada na implementação. Não substituir prontidão por pausas fixas. [Referência: ordem de inicialização](https://docs.docker.com/compose/how-tos/startup-order/).

O worker aguarda `api` com `service_healthy`. Na instalação local vazia, isso permite que a API prepare o estado de chaves antes de o worker lê-lo; na instalação migrada, ambos recebem o estado preservado antes de subir.

## Imagem e processo de inicialização

1. Manter Node 22 e PostgreSQL 17; não atualizar Prisma, React ou a versão principal do banco como parte desta tarefa. Fixar versões de imagem reproduzíveis, conferindo as variantes disponíveis durante a execução.
2. Revisar o build em estágios: instalação com lockfile, geração do Prisma Client para Linux e compilação do frontend/servidor. O build não depende de um banco ativo nem recebe credenciais reais por argumentos de build.
3. Separar o runtime das ferramentas. API e worker recebem dependências necessárias à execução; o alvo de ferramentas/migração mantém a CLI Prisma e os utilitários exigidos pelos comandos operacionais. Não remover a CLI e depois presumir que o job de migração continuará disponível.
4. Preservar bibliotecas necessárias a OpenSSL, Argon2 e Sharp, além dos arquivos gerados do Prisma. Testar a imagem Linux efetivamente, sem copiar `node_modules` do Windows.
5. Executar os serviços de aplicação como usuário sem privilégios. Preparar os diretórios persistentes com propriedade compatível com esse usuário antes de iniciar a aplicação.
6. Usar `node dist/server/index.js` para a API e `node dist/server/worker.js` para o worker. Não executar o wrapper `scripts/runtime.ts dev` dentro deles, pois ele iniciaria outro PostgreSQL e o Vite.
7. Garantir encerramento por SIGTERM e desconexão do Prisma. Dar ao worker tempo para finalizar seu ciclo, sem depender de encerramento forçado.

O Prisma Client é gerado no build; as migrações são aplicadas contra o destino em tempo de execução. Manter a sintaxe compatível com o Prisma 6 instalado, mesmo que guias atuais documentem versões mais novas. [Referência geral do comando de deploy](https://docs.prisma.io/docs/cli/v7/migrate/deploy).

## Ambiente, autenticação e persistência

### Configuração local

- Criar `.env.docker.example` versionado, somente com nomes e valores de exemplo, e usar `.env.docker.local` ignorado para os valores efetivos. Atualizar `.gitignore` para permitir apenas o novo exemplo. Não reutilizar indiscriminadamente o `.env` nativo nem sobrescrevê-lo.
- Declarar explicitamente as variáveis passadas aos containers. A URL do banco usa o serviço `db`; senhas com caracteres reservados precisam ser codificadas corretamente na URL.
- O Compose local sobrescreve `NODE_ENV` para `development`, preserva `HOST=0.0.0.0`, `PORT=4310` e define `APP_ORIGIN=http://localhost:5174`. A imagem continua com configuração de produção por padrão; o override local deve estar claramente documentado.
- Usar **localhost** no navegador e validar login/refresh/logout/CSRF nesse endereço. Não desativar `Secure`, alterar prefixos de cookies ou relaxar a validação de origem para fazer o Docker funcionar. Se o navegador não suportar o fluxo local atual, tratar a necessidade de HTTPS local explicitamente.
- Preservar as chaves atuais da instalação migrada. Não gerar uma nova chave da outbox sobre mensagens existentes, nem rotacionar JWT ou assinatura de cookies silenciosamente.
- Em um ambiente novo e vazio, gerar o estado local uma vez antes de iniciar o worker. Evitar que API e worker criem chaves diferentes simultaneamente. A criação do primeiro usuário/seed é uma operação explícita e separada, nunca executada a cada subida.

### Volumes

| Conteúdo         | Persistência planejada                                                                                                                                    |
| ---------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Dados PostgreSQL | Volume nomeado no caminho compatível com a imagem PostgreSQL 17. Inventariar o volume `postgres` existente antes de decidir reutilização ou destino novo. |
| Chaves locais    | Estado privado persistente, com o mesmo conjunto de chaves para API e worker. Não copiar toda a pasta `.local` indiscriminadamente.                       |
| Assets enviados  | Volume privado configurado por `ASSET_STORAGE_DIR`, compartilhado pelos processos que leem/removem esses arquivos.                                        |
| Prévias de email | Diretório persistente de desenvolvimento configurado por `MAIL_PREVIEW_DIR`; `MAIL_MODE=preview`, sem disparos SMTP reais.                                |

Volumes devem resistir à recriação dos containers. Chaves e arquivos não podem depender da camada descartável da imagem. Não publicar esses diretórios pelo servidor estático. Definir nomes estáveis de projeto/volumes para não criar um banco aparentemente vazio ao executar de outra pasta. [Referência: volumes Docker](https://docs.docker.com/engine/storage/volumes/).

Preservar o `.dockerignore` para impedir entrada de `.env`, `.local`, credenciais, backups e dependências do host no contexto de build. Logs e documentação não devem expor URLs com senha ou valores de chaves.

## Transferência dos dados atuais

A mudança para Docker não autoriza apagar ou substituir o banco atual por dados de demonstração. A transferência precisa manter IDs, usuários, permissões, vínculos, favoritos, categorias, ordem, preferências e arquivos.

1. **Inventariar a origem e o destino:** confirmar o diretório nativo realmente utilizado, versão do banco, volumes Docker existentes, portas em uso e arquivos privados necessários. Registrar somente metadados sem segredos.
2. **Preparar a imagem e o destino isolado:** confirmar acesso ao Docker Desktop/Engine e Compose com containers Linux. Nunca restaurar em banco/volume já preenchido sem identificar seu conteúdo e definir outro destino seguro.
3. **Abrir uma janela sem gravações:** parar API, interface nativa e worker de forma controlada. O runtime atual também encerra o PostgreSQL; se necessário, iniciar somente o banco de origem para exportação, sem seed ou migração. Nunca abrir dois processos no mesmo diretório de dados.
4. **Gerar backup lógico e dos arquivos:** usar `pg_dump` compatível com PostgreSQL 17, em formato customizado, incluindo `_prisma_migrations`. Guardar backup das chaves e dos assets e registrar integridade. Não copiar o diretório físico de dados do PostgreSQL do Windows para o container Linux. [Referência: backup lógico do PostgreSQL 17](https://www.postgresql.org/docs/17/backup-dump.html).
5. **Restaurar em destino vazio:** iniciar somente `db` e aplicar o dump com `pg_restore`, sem reaplicar proprietários/privilégios do host e sem limpeza destrutiva. Não aplicar primeiro um schema vazio que depois conflite com o schema contido no dump.
6. **Preparar arquivos e migrações:** copiar somente os arquivos privados necessários para seus volumes, ajustar permissões e executar o job `migrate`. Ele deve reconhecer o histórico restaurado e aplicar apenas migrações pendentes.
7. **Validar a cópia:** iniciar API, conferir autenticação, amostras/contagens e arquivos; depois validar o worker em modo de prévia. Não encaminhar convites reais durante o ensaio. Manter a origem intacta até concluir o aceite.
8. **Adotar o ambiente Docker:** liberar o uso da origem local prevista somente após a verificação e documentar qual banco/volume passou a ser o ativo.

O backup lógico deve ser tratado como arquivo sensível, com acesso restrito e fora do Git. A chave da outbox precisa acompanhar os dados criptografados. O backup/restore da aplicação existente é uma alternativa com semântica diferente: revoga sessões e convites. Não usá-lo como substituto transparente do dump sem registrar esses efeitos.

**Retorno:** antes de liberar novas gravações no destino, é possível parar os containers e retomar a instalação nativa preservada. Depois que houver novos dados no Docker, voltar ao banco antigo exige transferir/reconciliar essas alterações; simplesmente reiniciá-lo perderia o trabalho novo. Não apagar a origem ou volumes ao encerrar a tarefa.

## Saúde, recuperação e operação

- Banco com healthcheck `pg_isready`; API com `/api/v1/health/live` e `/api/v1/health/ready`. A prontidão deve falhar se o banco não estiver acessível.
- Desativar o healthcheck HTTP herdado da imagem nos serviços `worker` e `migrate`, que não escutam a porta da API. O sucesso do job é seu código de saída; verificar o worker pelo processo, logs e processamento observado.
- Definir políticas de reinício para processos contínuos, e nenhuma repetição silenciosa do job com falha. Um status `unhealthy` isolado não deve ser apresentado como garantia de reinício automático.
- Testar perda e retorno do banco depois da inicialização. `depends_on` resolve a subida, não toda recuperação em tempo de execução.
- Documentar comandos para build, subida, status, logs limitados, migração, backup e parada. `docker compose down` deve preservar os volumes; remoção de volumes não faz parte do encerramento normal.

Exemplos de comandos esperados **após a implementação**, ainda não executados neste planejamento:

```powershell
docker compose --env-file .env.docker.local config --quiet
docker compose --env-file .env.docker.local build
docker compose --env-file .env.docker.local up -d
docker compose --env-file .env.docker.local ps --all
docker compose --env-file .env.docker.local logs --tail=100 api migrate worker
docker compose --env-file .env.docker.local down
```

A primeira transferência de dados usa a sequência controlada da seção anterior, em vez de subir todos os serviços sobre um destino ainda não restaurado.

## Etapas e arquivos previstos

1. **Preparação:** conferir Git, Docker/Compose, recursos locais, volumes e situação do runtime atual. Identificar limitações de acesso antes de prometer execução.
2. **Imagem:** revisar `Dockerfile` e `.dockerignore`, separando runtime e ferramentas, geração Prisma, arquivos necessários e permissões.
3. **Orquestração:** expandir `compose.yaml` com banco, migração, API e worker, rede, volumes, condições de dependência e publicação somente local da API.
4. **Configuração e operação:** adicionar o exemplo de ambiente Docker e scripts auxiliares mínimos para preparação/exportação/restauração, quando necessários. Usar PowerShell/Node compatível com o workspace e sem segredos em argumentos/logs.
5. **Dados:** executar a transferência controlada e verificar a persistência sem remover a origem.
6. **Validação:** executar os checks e jornadas abaixo; revisar o diff, corrigir falhas e atualizar `README.md`, `docs/OPERATIONS.md` e a documentação de entrega.
7. **Entrega local:** criar commits coesos na branch adequada. Reutilizar a branch atual se continuar sendo a branch ativa da tarefa; remoto, PR e produção seguem o fluxo Git e autorização correspondentes.

`server/config.ts`, scripts de migração/backup e o encerramento dos processos só devem mudar se a validação mostrar uma necessidade concreta. Preservar o caminho nativo de desenvolvimento como alternativa; não alterar a interface do Linktree nesta tarefa.

## Critérios de aceite

Estado após a implementação. Os checks realizados e as limitações estão detalhados no documento de entrega.

- [x] Docker Compose sobe banco, job de migração, API e worker com a sequência prevista, sem iniciar outro PostgreSQL dentro da API.
- [x] API atende a página e `/api/v1` pela mesma origem em `http://localhost:5174`; o banco não fica exposto na rede do host por padrão.
- [x] Migração com falha bloqueia a subida da aplicação; execuções seguintes não duplicam dados nem aplicam seed automaticamente.
- [ ] Login, refresh, logout e CSRF funcionam no navegador mantendo as regras de autenticação existentes.
- [x] Dados atuais, incluindo a categoria Geral unificada, usuários, favoritos, ordem, aparência e assets, permanecem corretos após a transferência.
- [x] Recriar os containers e parar/subir a composição preserva dados e arquivos, sem regenerar chaves sobre o banco restaurado.
- [x] Incluir/editar/favoritar/reordenar links e enviar/ler um asset funciona no ambiente Docker. Convite de teste é processado em prévia, sem SMTP real.
- [x] Serviço consegue operar após reiniciar o banco; healthchecks e logs indicam falhas sem divulgar segredos.
- [x] Existem procedimentos reproduzíveis de backup, restauração, parada e retorno; a cópia original permanece preservada.
- [x] Não há credenciais, dump, `.env.docker.local`, assets privados ou arquivos nativos do PostgreSQL no Git ou nas camadas da imagem.
- [x] Testes, lint, tipos, build e build real da imagem foram executados e registrados. Verificações indisponíveis aparecem explicitamente como pendentes.

O item de login/refresh/logout/CSRF passou pela fronteira HTTP da instalação ativa, mantendo Secure e validação de origem. A marcação permanece pendente porque a jornada autenticada no Neo ainda não foi executada.

## Estratégia de verificação

Manter as fronteiras já autorizadas de **HTTP com PostgreSQL real** e jornadas de navegador. Usar o CLI Docker para validar configuração, imagem, dependências, persistência e parada, sem testes que apenas repitam o YAML.

- Executar `npm run lint`, `npm run typecheck`, `npm run build` e a suíte atual `npm test`, preservando as 47 regressões como referência.
- Fazer build real, conferir healthchecks, dependência de migração, usuário de execução e operações HTTP no container.
- Para rodar a suíte contra um PostgreSQL Docker, criar composição/volumes de teste isolados e preparar fixtures ali. Usar as ferramentas de teste da imagem apropriada; não rodar o wrapper que inicia PostgreSQL nativo nem apontar a suíte para o banco migrado do usuário.
- Testar tanto destino inicialmente vazio quanto restauração de uma cópia representativa. Conferir falha de configuração, reinício e rollback antes de abrir gravações.
- Conferir os fluxos pelo navegador disponível, preferindo BrowserOS neo quando conectado. Se o navegador ou o daemon Docker não estiver disponível, registrar o bloqueio e não declarar a etapa concluída.

## Entrega e riscos a registrar

O resultado esperado é um fluxo local reproduzível, com dados preservados e comandos documentados. Os riscos concretos são conflito com a porta 5174 já ocupada pelo Vite, permissões dos volumes para o usuário `node`, imagem sem CLI de migração, divergência de origem/cookies, chaves diferentes entre API e worker e perda de dados em uma transferência ou retorno incorretos. As etapas acima devem verificar cada um deles antes do aceite.

O planejamento não configura produção. A entrega futura deve informar branch, commits, checks, volumes utilizados, endereço local, resultado da transferência e pendências. Não há remoto para fetch/PR/Preview nem vínculo Vercel confirmado no estado atual; revisão independente continua necessária antes de qualquer merge.
