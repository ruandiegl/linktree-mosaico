# Entrega local — Docker, plano 004

Executada em **01/12/2026**, na branch `feat/centralizador-links`, sobre `fb81c28`. O repositório continua sem remoto; `main` está em `60aa850`. Nenhum fetch, push, PR, merge, Preview ou deploy foi executado. A revisão independente permanece pendente.

## Resultado

- Compose com PostgreSQL, job de migração, API servindo o frontend compilado e worker separado. Acesso em **http://localhost:5174**; banco sem porta publicada no host.
- Imagem Linux Node 22 com Prisma Client gerado no build, runtime sem CLI Prisma/TypeScript e alvo operacional separado. API, worker e ferramentas usam usuário `node`; volumes privados têm permissões compatíveis.
- Chaves, assets, prévias e banco persistem em quatro volumes do projeto `mosaico-linktree`. A subida não executa seed. A imagem mantém padrão de produção; somente o Compose local usa modo de desenvolvimento e prévia de email.
- Auxiliares para preparar ambiente sem sobrescrever arquivos, build, subida, parada, status, teste Docker isolado, verificação HTTP e backup/restore lógico. Procedimentos em [DOCKER.md](DOCKER.md).
- A instalação ativa passou a usar o banco Docker. O frontend e as funcionalidades da aplicação não foram alterados nesta tarefa.

## Dados preservados

A origem foi identificada em `.local/development-postgres`, PostgreSQL 17. Não havia volumes Linktree anteriores a esta implementação. Outros projetos Docker do computador foram preservados.

A exportação nativa foi concluída em `.local/docker/backups/2026-12-01T13-28-33-568Z`. O dump foi restaurado em destino vazio com `pg_restore --single-transaction`; antes de iniciar a API, **18 tabelas** tiveram contagens e hashes de conteúdo comparados com a origem. O arquivo de chaves também teve SHA-256 conferido. Os diretórios de assets/prévias estavam vazios na origem; nenhum arquivo existente foi substituído por demonstração.

O marcador `.local/docker/import.json` registra a importação. A pasta PostgreSQL nativa e os backups foram mantidos fora do Git. O banco nativo foi encerrado depois da exportação; não deve ser tratado como cópia atual após novas gravações no Docker.

O backup da instalação Docker foi executado com saída zero em `.local/docker/backups/2026-12-01T13-45-18-692Z`: dump, manifesto de 18 tabelas e chaves. API e worker foram interrompidos brevemente e retomados. Esse backup também foi restaurado pelo auxiliar em projeto temporário separado: as 18 tabelas e chaves foram verificadas, o marcador original foi preservado e somente os recursos temporários foram removidos. Os arquivos contêm dados sensíveis, sem criptografia adicional, e permanecem ignorados pelo Git.

## Validação executada

| Verificação                    | Evidência                                                                                                                                                                                                                                       |
| ------------------------------ | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Ambiente Docker                | Desktop 4.40.0, Engine 28.0.4, Compose 2.34.0, containers Linux.                                                                                                                                                                                |
| Imagens fixadas                | Node **22.23.5** em Bookworm slim; PostgreSQL **17.12** Alpine, ambos por digest no código.                                                                                                                                                     |
| Configuração                   | `docker compose --env-file .env.docker.local config --quiet` aprovado.                                                                                                                                                                          |
| Build real                     | `npm run docker:build` aprovado; Prisma 6.19.0 gerado para Linux, frontend/servidor compilados.                                                                                                                                                 |
| Testes nativos                 | `npm test`: **47 testes em 5 arquivos aprovados**, PostgreSQL temporário, sem usar o banco ativo.                                                                                                                                               |
| Testes Docker                  | `npm run docker:test`: **47 testes em 5 arquivos aprovados**, banco e arquivos em tmpfs, projeto exclusivo e limpeza concluída. Inclui links, categorias, favoritos, ordem, uploads, convites processados em prévia e recuperação da aplicação. |
| Qualidade                      | `npm run lint`, `npm run typecheck` e `npm run build` aprovados no host.                                                                                                                                                                        |
| HTTP da instalação transferida | `npm run docker:smoke` aprovado: página e API na mesma origem, conta existente, 12 links, 3 favoritos, uma categoria Geral, cookies Secure/HttpOnly, refresh, recusa de CSRF/origem inválida e logout.                                          |
| Persistência                   | `down`/`up` recriou os containers; hashes/contagens das 18 tabelas e SHA-256 das chaves permaneceram iguais.                                                                                                                                    |
| Perda do banco                 | Prontidão retornou **500** com banco parado, enquanto liveness continuou 200; depois do retorno, prontidão 200 e conteúdo preservado. O healthcheck considera qualquer resposta não 2xx como falha.                                             |
| Worker                         | Processo separado, política `unless-stopped`; sua saída durante a perda do banco foi recuperada pelo Docker. O serviço não usa healthcheck HTTP.                                                                                                |
| Migração com falha             | Em projeto temporário separado, job encerrou com código **7** e a API não iniciou. Apenas os recursos desse ensaio foram removidos.                                                                                                             |
| Proteção de restauração        | Nova tentativa contra o destino preenchido foi recusada; hashes das tabelas permaneceram iguais.                                                                                                                                                |

A verificação da imagem final também confere usuário 1000, padrão `NODE_ENV=production`, ausência de arquivos privados e de ferramentas de desenvolvimento, carregamento de Prisma/Argon2 e processamento PNG por Sharp. O histórico das tabelas de sessão/auditoria evolui normalmente quando os testes HTTP entram e saem da conta; a comparação original foi feita antes de iniciar a aplicação.

## Navegador e limites

A página anônima compilada e a abertura/fechamento do modal de entrada foram inspecionadas no Chrome local durante a implementação, antes da orientação posterior para usar o Neo. A validação autenticada ocorreu por HTTP; não equivale a uma jornada autenticada completa no navegador.

O usuário solicitou **BrowserOS neo**. Sua skill foi consultada, mas as ferramentas MCP do Neo não estão expostas nesta sessão. Foi solicitada a conexão no painel MCP; a verificação específica pelo Neo permanece **pendente**, sem substituição silenciosa por outro navegador. Não foram executados novos ensaios móveis ou em aparelhos físicos nesta tarefa de infraestrutura.

Produção, TLS real, SMTP/S3, agendamento/PITR, RPO/RTO e publicação de imagens não foram configurados. Não houve alteração de credenciais existentes. A senha nova do banco Docker foi gerada somente para esse destino local e não está no Git.

## Autoavaliação técnica

Escopo revisado: Dockerfile e camadas, Compose principal e de testes, variáveis/volumes, ordem de inicialização, permissões, exclusão de arquivos privados, comandos npm, exportação/restore e documentação. Os arquivos novos também foram lidos; esta avaliação não substitui a revisão independente.

Achados corrigidos durante implementação/verificação:

- **Média — runtime:** o npm mantinha Prisma CLI e TypeScript como peers opcionais do cliente. Removidos somente esses pacotes e seus executáveis no estágio de dependências de produção, preservando cliente gerado, engines e bibliotecas nativas; ferramentas continuam no alvo operacional.
- **Média — retomada:** Compose 2.34 não aceita `start --wait` e falha ao aguardar healthcheck desativado do worker. Auxiliares passaram a aguardar apenas a API e iniciar o worker depois; backup completo foi repetido com saída zero.
- **Média — isolamento:** o projeto dos testes recebe nome exclusivo por execução, sem herdar o nome da instalação ativa; banco e arquivos são temporários.
- **Baixa — compatibilidade:** corrigidos o mount tmpfs de testes, permissões do cache Vitest e herança de pipes do `pg_ctl` no Windows.

Não foram identificados achados críticos ou altos remanescentes no escopo revisado. A validação pelo Neo e a revisão independente estão pendentes. Não há entrega remota pronta para merge.

## Como revisar

1. Conferir `npm run docker:status`: banco/API saudáveis, migração com saída 0, worker executando.
2. Abrir `http://localhost:5174` e usar as contas existentes de `.local/acesso.txt`; verificar edição, favoritos e a única categoria Geral.
3. Executar os checks e o teste Docker isolado descritos acima.
4. Revisar backup/restore em destino vazio antes de qualquer necessidade de recuperação; não remover volumes da instalação ativa para testar.
5. Obter revisão independente antes de autorizar merge/publicação. Não há remoto ou Preview hospedada neste repositório.
