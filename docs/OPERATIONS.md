# Operação

## Ambientes e publicação

Use bancos, buckets, chaves e contas separados em desenvolvimento, homologação e produção. O remoto é `https://github.com/ruandiegl/linktree-mosaico.git`; a implementação está na branch `feat/centralizador-links`, vinculada aos serviços web/worker de apresentação do Railway. A `main` contém apenas o commit inicial vazio enquanto a implementação aguarda PR e revisão independente. O ambiente está documentado em [Railway](RAILWAY.md); ele não promove a branch para Production. Nenhum merge foi executado e não há projeto Vercel configurado.

O runtime possui uma API Express e um worker contínuo. O frontend pode ser servido pela API a partir de `dist/web` ou por um proxy de mesma origem. Uma hospedagem apenas estática não executa esses serviços. A configuração final da Vercel depende dessa decisão e não foi presumida nem alterada.

O `Dockerfile` possui alvos separados para runtime e ferramentas. O Compose local executa PostgreSQL, migração, API com frontend compilado e worker; o build Linux e a transferência dos dados locais foram executados. A API aguarda banco saudável e migração bem-sucedida; o worker aguarda a API saudável. Consulte [Operação Docker](DOCKER.md) e [evidências do plano 004](DOCKER-004.md). Não expor PostgreSQL ou o diretório de assets publicamente. O Compose local usa `NODE_ENV=development` e prévias de email; não é uma configuração de produção.

O workflow em `.github/workflows/checks.yml` executa instalação, geração Prisma, lint, tipos, testes com PostgreSQL 17 em Docker e build em Ubuntu. A primeira execução remota em Windows parou ao iniciar o PostgreSQL nativo; o CI usa agora o mesmo ambiente Linux/Compose validado para os containers. Configurar proteção de `main`, revisão independente e checks obrigatórios requer autorização específica.

## Publicação dos links e imagens

A migração 005 acrescenta `DashboardItem.createdAt` para ordenar inclusões por data. Inclusões anteriores recebem a data da migração; não há reconstrução de datas históricas. O `PATCH /me/dashboard/items/:id` aceita `personalLink` com versão própria para atualizar o conteúdo pessoal junto às preferências em uma transação. Conteúdo de links oficiais não pode ser alterado por esse campo; versões obsoletas e validações inválidas desfazem a operação inteira.

A migração 004 adiciona `visibility` e `showOnHomepage`. Links existentes permanecem privados e fora da página inicial. Somente editores, administradores e proprietários alteram esses campos. `featured` e `seedOnboarding` não autorizam publicação. Destinos públicos são validados sem exceções de intranet.

`GET /public/home` usa exclusivamente a organização definida por `DEPLOYMENT_ORGANIZATION_ID` (ou a mais antiga, fallback de desenvolvimento). Configure esse ID explicitamente em produção. A resposta contém somente marca e campos de navegação. `GET /organization/home` exige sessão empresarial e usa a própria organização.

Assets continuam em storage privado. `GET /public/assets/:id` só entrega ícone corporativo referenciado por link atualmente público e selecionado, ou o logo corporativo atual com `logoPublic` habilitado. Despublicar/arquivar ou retirar a autorização fecha novas leituras; respostas não são armazenadas em cache. `/assets/:id` continua autenticado. Logos/fonte estáticos ficam em `public/`; manuais e referências ficam fora do build e bloqueados no Vite.

O desenvolvimento cria seis links simulados em example.com uma única vez, registrando `home.demo.initialized`. O script recusa produção e preserva alterações. Para banco externo de desenvolvimento, execute `npx tsx scripts/seed-home-demo.ts` após o seed, se desejado. Esses seeds não são o catálogo de produção.

## Configuração de produção

| Variável                                  | Finalidade                                                                                                                                                                                                                    |
| ----------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `DATABASE_URL`                            | PostgreSQL 17 com credencial própria e transporte protegido conforme o provedor.                                                                                                                                              |
| `APP_ORIGIN`                              | Origem HTTPS exata, sem barra final, usada pelo CSRF.                                                                                                                                                                         |
| `PORT`, `HOST`                            | Listener da API; padrão local 4310/127.0.0.1. Container usa 0.0.0.0.                                                                                                                                                          |
| `JWT_PRIVATE_KEY`, `JWT_PUBLIC_KEY`       | RSA, PKCS8/SPKI PEM. Novas linhas podem ser literais ou `\n`.                                                                                                                                                                 |
| `COOKIE_SIGNING_KEY`                      | Segredo aleatório para recibos e CSRF; manter em secret manager.                                                                                                                                                              |
| `OUTBOX_ENCRYPTION_KEY`                   | Chave AES de 32 bytes em hexadecimal.                                                                                                                                                                                         |
| `DEPLOYMENT_ORGANIZATION_ID`              | Empresa responsável pela política pública e suporte deste deployment. Configure após bootstrap. Na ausência, seleciona a primeira empresa por data/slug de forma estável. Dados autenticados sempre usam a empresa da sessão. |
| `MAIL_MODE=smtp`, `SMTP_URL`, `MAIL_FROM` | Provedor transacional. Produção recusa prévias locais.                                                                                                                                                                        |
| `S3_BUCKET`, `S3_REGION`                  | Bucket privado com acesso IAM limitado a Get/Put/DeleteObject no escopo da aplicação.                                                                                                                                         |
| `S3_ENDPOINT`                             | Opcional, para storage compatível; usa path style.                                                                                                                                                                            |
| `ASSET_STORAGE_DIR`                       | Alternativa ao S3: volume privado persistente, compartilhado por API e worker.                                                                                                                                                |
| `TRUST_PROXY_HOPS`                        | Número exato de proxies confiáveis, somente quando a topologia for conhecida. Não usar confiança irrestrita.                                                                                                                  |
| `BACKUP_ENCRYPTION_KEY`                   | Chave independente de 32 bytes hex, guardada fora do backup.                                                                                                                                                                  |

Chaves de produção não são geradas silenciosamente. Sem HTTPS e chaves, a aplicação falha ao iniciar. As credenciais AWS usam a cadeia padrão do SDK; prefira identidade de workload. O `.env.example` contém nomes, sem credenciais utilizáveis.

Os limitadores locais contam por IP e por identidade de login/reautenticação. Antes de múltiplas instâncias, adotar store compartilhado de rate limit e testar a topologia do proxy. O protótipo de operação suporta uma instância da API. Argon2id protege senhas; access JWT dura 15 minutos, refresh tem 12 horas de inatividade e máximo absoluto de sete dias.

## Primeiro administrador

Em banco vazio, após `npm run db:migrate`, forneça por um secret manager ou ambiente temporário `BOOTSTRAP_EMAIL`, `BOOTSTRAP_PASSWORD` (15–128 caracteres), `BOOTSTRAP_NAME` e `BOOTSTRAP_ORGANIZATION`; execute `npm run bootstrap` em um job operacional seguro. O comando cria a empresa, proprietário/programador inicial, grupo Geral e evento de auditoria. Ele não imprime a senha e recusa banco com usuários ou empresas existentes. Remova essas variáveis ao terminar. Não use o seed demonstrativo para produção.

O papel técnico não pode ser concedido pela API comum. A expansão da equipe técnica deve ocorrer por procedimento operacional independente, com revisão humana e auditoria. A recuperação do último programador exige esse mesmo acesso operacional controlado; não existe endpoint público de recuperação de senha.

## Worker e retenção

O worker reserva mensagens em transação serializável com lease de 60 segundos, até oito tentativas e backoff. Convite reenviado invalida o token anterior. O token só é enviado se ainda for o atual, pendente e não expirado. Entregas repetidas de SMTP continuam possíveis; o token atual só pode ser aceito uma vez. Monitorar status `FAILED` e oferecer reenvio pela administração.

As rotinas horárias removem sessões expiradas/revogadas após 24 h, expiram convites, removem outbox processada há sete dias, aplicam 180 dias de auditoria e retenção dos recibos substituídos/retirados. Conteúdo pessoal de associações suspensas ou usuários globalmente desativados há 30 dias é purgado; reativação posterior recria um painel vazio. Links oficiais arquivados permanecem até decisão administrativa. Arquivos sem referências há pelo menos 24 h são candidatos a limpeza; a remoção física passa pela outbox. A empresa deve aprovar os prazos antes de usar dados reais.

API e worker precisam compartilhar o mesmo storage e `OUTBOX_ENCRYPTION_KEY`. O teste local validou o volume privado e a prévia de emails; entrega SMTP e S3 reais ainda não foram ensaiados.

## Backup e recuperação

Antes de liberar tráfego real, habilite backup diário/PITR gerenciado do PostgreSQL e versionamento/backup do bucket, com criptografia, retenção inicial de 30 dias e alertas. Agendamento, retenção de arquivos de backup e alertas pertencem à infraestrutura e ainda não foram configurados.

O comando complementar abaixo cria um arquivo de recuperação da aplicação, com snapshot consistente das tabelas e cópia criptografada de cada asset. Exige janela sem mutações e worker parado para manter a consistência entre banco e arquivos. Cada arquivo usa AES-256-GCM, e o manifesto só é escrito quando todas as cópias terminam.

```powershell
# BACKUP_ENCRYPTION_KEY deve vir do secret manager.
npm run backup -- create CAMINHO_DE_UM_DIRETORIO_NOVO
```

Para restaurar, use uma instalação isolada, com o mesmo código e exatamente as migrações do manifesto. Configure outro `DATABASE_URL` e outro storage vazio, rode `npm run db:migrate`, defina `RESTORE_CONFIRM=EMPTY_DATABASE` e execute:

```powershell
npm run backup -- restore CAMINHO_DO_BACKUP
```

O comando recusa banco com dados e nunca o limpa. Verifica autenticação criptográfica e integridade dos assets antes de escrever. A inserção das tabelas é transacional; falha de restauração exige descartar o ambiente isolado antes de repetir. Arquivos copiados antes de uma falha de banco podem permanecer nesse storage isolado.

Todas as sessões restauradas são revogadas; convites pendentes são revogados e mensagens de convite não são reenviadas automaticamente. Antes de abrir tráfego, reaplique **exclusões, suspensões e trocas de credenciais posteriores ao snapshot**, consultando o registro operacional externo. Rode a retenção e revise dados restaurados. Um backup antigo não conhece acontecimentos posteriores: esse registro externo e seu procedimento são obrigatórios para cumprir privacidade e impedir a volta de uma credencial substituída.

`npm test` inclui recuperação em schema isolado com novo login, leitura do catálogo, painel e imagem privada. Esse ensaio comprova a mecânica local. Não comprova RPO de 24 h ou RTO de quatro horas na infraestrutura final; medir em homologação antes do lançamento e trimestralmente.

## Observabilidade e incidentes

`GET /api/v1/health/live` verifica o processo; `/health/ready` consulta o PostgreSQL. Logs JSON trazem request ID, rota sem query, método, código e duração. Eventos de falha da outbox incluem ID e tentativa, sem email ou token. Não habilitar logs de corpo, cabeçalhos, cookies, SQL com parâmetros ou URL de convite. Configurar coleta privada, retenção de 30 dias e redaction no provedor.

Configurar alertas para indisponibilidade do banco, 5xx sustentado, p95, outbox FAILED ou atrasada e backup ausente/falho. O coletor de métricas e esses alertas não foram provisionados. Incidente de credencial: suspender/redefinir pelo painel técnico reautenticado, confirmar revogação na próxima chamada e registrar a ocorrência. Comprometimento das chaves: suspender tráfego, rotacionar segredos de forma coordenada e revogar sessões. Preservar chaves antigas da outbox apenas para drenar/recriptografar mensagens pendentes.

## Aprovação de lançamento

Revisão independente, SMTP/storage reais, TLS e cookies em homologação, ensaio de recuperação, testes de carga, Web Vitals, teclado/leitor de tela, navegadores suportados, política de privacidade e aprovação da empresa continuam necessários. Nunca promover uma branch de tarefa diretamente para Production. Publicação e merge dependem de autorização e do fluxo Git do workspace.
