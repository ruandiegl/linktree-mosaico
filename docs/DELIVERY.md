# Entrega local — PRD 1.1

Data de referência: 30 de novembro de 2026. Branch: `feat/centralizador-links`. Base: `main`, commit inicial vazio `60aa850`. Repositório novo e independente, sem remoto. A pasta original `Site-Mosaico` foi preservada.

## Implementação

| Requisitos                       | Entrega                                                                                                                                                                                                                                     |
| -------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| RF01–RF04, RF29, RF31–RF34       | JWT RS256 em cookies HttpOnly/Secure, rotação e detecção de reutilização, CSRF/Origin, sessões consultáveis/revogáveis e credenciais exclusivas do contexto técnico com reautenticação e motivo.                                            |
| RF02, RF27                       | Convite com token aleatório armazenado por hash, 72 h, uso único, credencial provisionada, aceite transacional, painel e seleção inicial por referências.                                                                                   |
| RF05–RF07, RF17, RF19–RF21, RF28 | Catálogo por organização, grupos e tags, busca normalizada antes da paginação, filtros combinados, ordenação, responsáveis ativos, data de revisão, auditoria, destinos validados e links protegidos em nova aba.                           |
| RF08–RF12, RF15, RF18, RF22      | Favoritos idempotentes, biblioteca privada, grupos, arraste e controles acessíveis, versões, preferências por inclusão, reset por escopo e persistência no PostgreSQL.                                                                      |
| RF13–RF14, RF26                  | Tema pessoal e oficial separados, paletas claro/escuro, fontes e tamanho, cores, bordas/foco, raio, sombras de cartões, ícones enviados/biblioteca, fundos e prévias.                                                                       |
| RF16                             | Matriz de papéis no backend, realocação de responsabilidade, suspensão, proteção do proprietário e transferência atômica com índice único.                                                                                                  |
| RF23–RF25                        | Componentes Radix/shadcn, rótulos, diálogos com título, foco, redução de movimento, validação de contraste e uploads privados reencodificados com limites. A conformidade completa de acessibilidade e navegadores ainda exige homologação. |
| RF30, RF33                       | Política pública, somente cookies necessários, recibo versionado, ciência/recusa/retirada e nova escolha em mudança material. Nenhum analytics opcional integrado.                                                                          |

Há rotas para acesso, ajuda, convite, cookies, painel, favoritos, empresa, biblioteca pessoal, aparência, conta, catálogo administrativo, pessoas/convites, organização, auditoria, contas técnicas e segurança. Edição e confirmação usam diálogos, evitando telas duplicadas.

## Verificações executadas

| Comando                         | Resultado local                                                              |
| ------------------------------- | ---------------------------------------------------------------------------- |
| `npm run db:generate`           | Cliente Prisma gerado após as três migrações.                                |
| `npm run lint`                  | Aprovado.                                                                    |
| `npm run typecheck`             | Aprovado para interface, servidor, scripts e testes.                         |
| `npm test`                      | 27 testes aprovados com PostgreSQL real.                                     |
| `npm run build`                 | Frontend e servidor compilados; chunks separados sem aviso de tamanho.       |
| `npm run docs:api`              | Contrato gerado para 61 rotas.                                               |
| Auditoria npm após atualizações | Zero vulnerabilidades reportadas.                                            |
| `git diff --cached --check`     | Diff conferido; SQL gerado preservado sem reescrever migrações já aplicadas. |

Na validação por teclado, focar o controle de mover grupo e pressionar Enter alterou a ordem e confirmou o salvamento. Também foi validada a edição do nome pela interface, com o nome demonstrativo original restaurado ao terminar.

O provider de tema da SPA acompanha `prefers-color-scheme`, sincroniza a preferência visual entre abas e preserva a escolha no servidor. A checagem final em uma nova aba não registrou erros ou avisos no console; as emulações de sistema escuro/claro produziram os dois estados esperados.

Os comandos reproduzíveis estão no README. A suíte usa PostgreSQL real, todas as migrações e duas organizações. Ela cobre isolamento por IDs conhecidos, papéis, favorito, concorrência, movimentação, arquivamento/restauração, convite e worker, credenciais e revogação, JWT inválido, política de cookies, uploads privados, tema e recuperação de backup.

O teste de recuperação cria outro schema, aplica as mesmas migrações, restaura um arquivo criptografado e confirma login, catálogo, painel e imagem privada por HTTP. Ele não sobrescreve o banco de desenvolvimento.

A auditoria npm foi executada e as dependências vulneráveis foram atualizadas. `nodemailer` e `sharp` receberam versões corrigidas; `vitest` foi atualizado para 5.1.2. O Prisma permanece em 6.19.0, com overrides restritos de `effect` e `deepmerge-ts` no pacote de configuração. Geração do cliente e aplicação das migrações foram revalidadas após os overrides. Eles devem ser removidos quando houver atualização compatível do Prisma que os torne desnecessários.

O BrowserOS neo foi usado para verificar criação de link com tag, favorito, criação de grupo, movimentação entre grupos, navegação móvel e salvamento de modo escuro. Foram medidas larguras de 320, 375, 768 e 1920 px sem overflow horizontal do painel. A sessão local também conserva cookies Secure em localhost. Não houve teste em aparelho físico nem certificação WCAG.

Verificação HTTP do Vite identificou exposição de diretórios locais no desenvolvimento. O bloqueio explícito passou a retornar 403 para `.local/acesso.txt`, `.local/keys.json`, `server/config.ts` e `.env`. A versão de produção serve somente `dist/web`.

## Revisão técnica

Escopo: arquivos adicionados e diff integral contra a `main`, incluindo API, modelos/migrações, worker, scripts operacionais, configuração, contratos, UI e componentes shadcn gerados. Arquivos gerados foram conferidos pela configuração/fonte e pelos checks; o lockfile foi auditado. Esta é autoavaliação técnica, sem aprovação independente.

| Gravidade | Achado e correção                                                                                                                                                                                            |
| --------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| Alta      | Vite servia arquivos privados locais. Diretórios de credenciais, backend e operação foram explicitamente bloqueados; HEAD passou de 200 para 403.                                                            |
| Alta      | Dependências de imagem/email e ferramentas continham avisos de segurança. Foram atualizadas e revalidadas.                                                                                                   |
| Alta      | Política pública podia variar entre empresas. Seleção de deployment passou a ser explícita/configurável e determinística.                                                                                    |
| Alta      | Duas rotações rápidas podiam fazer uma requisição antiga revogar a família dentro da disputa. Histórico de hashes por cinco segundos passou a preservar a janela; reutilização posterior continua revogando. |
| Alta      | Aceite concorrente de convite precisava validar token/versão e credencial atuais dentro da transação. Essas condições passaram a ser rechecadas antes de ativar a associação.                                |
| Média     | Posições após exclusões podiam colidir. Novas posições usam máximo + 1; unicidade diferível protege substituições transacionais de ordem.                                                                    |
| Média     | Faltavam invariantes no banco. Foram adicionados XOR, índices parciais de proprietário/convite/defaults/tags e triggers de escopo.                                                                           |
| Média     | A purga podia falhar nas dependências do painel e a suspensão global não tinha data. A ordem de exclusão foi corrigida, a desativação ganhou timestamp e a reativação recria painel ausente.                 |
| Média     | Formulários podiam usar versões novas com campos antigos. Os rascunhos preservam a versão inicial e oferecem descarte/recarregamento explícito.                                                              |
| Média     | Menu móvel permanecia aberto depois de navegar. Ele passa a fechar na troca de rota.                                                                                                                         |
| Média     | Timeouts SMTP eram passados como defaults de mensagem. A configuração agora usa opções do transporte, TLS e bloqueio de acesso a arquivos/URLs.                                                              |

Nenhum achado crítico conhecido permanece nos fluxos locais revisados. Isso não atesta segurança de infraestrutura ainda não configurada ou compatibilidade de provedores não ensaiados.

## Skills utilizadas

- **shadcn:** preset oficial `radix-nova`, componentes instalados via CLI, documentação consultada e composição com FieldGroup/Field, SelectGroup, DialogTitle, Card, Empty, Alert, Tabs, Sidebar e Sonner. Os wrappers foram preservados e ajustes locais de tradução/cookies ficaram explícitos.
- **frontend-design:** direção visual própria, com marca em mosaico, Manrope local, verde floresta, cartões de recursos e hierarquia de navegação voltada ao trabalho diário.
- **ui-ux-pro-max:** pesquisa de design e revisão de contraste, teclado, responsividade e estados de interação, adaptadas ao portal privado.
- **tdd:** ciclos observados de teste falhando e passando nos novos comportamentos na fronteira HTTP/worker/recuperação. Código anterior à solicitação recebeu regressões; não se alega que todo o projeto nasceu em TDD.

O ZIP de 28 skills mencionado na seção 23 do PRD não foi anexado nesta tarefa. Sua instalação e uso não foram presumidos nem declarados.

## Pendências de lançamento

- Criar/configurar repositório remoto e abrir PR somente com autorização; revisão independente e checks obrigatórios antes de merge.
- Configurar domínio, HTTPS, ambientes, bancos e storage persistente privados, SMTP, segredos, deploy da API e worker, backups agendados e alertas.
- Aprovar conteúdo real, identidade, política de privacidade, canais de suporte, fornecedores e prazos de retenção com a empresa.
- Executar carga com 500 membros/100 sessões/2.000 links, medir p95 e Web Vitals, testar leitores de tela, dispositivos e versões de navegadores do PRD.
- Ensaiar recuperação e reaplicação de exclusões/credenciais em homologação e medir RPO/RTO. O ensaio local não substitui esse aceite.
- Validar entrega SMTP e bucket S3 reais; somente prévia de email e storage local foram exercitados.

Não há PR, Preview remota ou Production publicados. Os critérios de lançamento da seção 22 permanecem abertos até essas etapas serem concluídas e aprovadas.
