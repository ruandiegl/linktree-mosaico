# Mosaico Links

Página pública de links da Mosaico e espaço pessoal autenticado, implementados a partir do [PRD 1.1](docs/PRD.md) e dos refinamentos dos planos. Projeto independente dentro de `MosaicoLabs/linktree`; o repositório vizinho `Site-Mosaico` não faz parte desta alteração.

React + TypeScript + Vite, componentes oficiais shadcn/ui com Radix, Tailwind CSS, TanStack Query, Express, Prisma e PostgreSQL. A página inicial segue o formato Linktree, com a assinatura original da Mosaico & Co., Work Sans local e a paleta laranja oficial.

## Repositório e apresentação

Código em [ruandiegl/linktree-mosaico](https://github.com/ruandiegl/linktree-mosaico), branch `feat/centralizador-links`. A `main` foi inicializada somente com o commit vazio `60aa850`, conforme autorização, para receber a implementação por PR e revisão independente. Não enviar código diretamente para `main`.

[Abrir apresentação](https://web-apresentacao.up.railway.app). Os serviços `web` e `worker` do Railway acompanham a branch de apresentação; PostgreSQL e bucket privados existentes foram preservados. Consulte [operação Railway](docs/RAILWAY.md) e [revisão técnica e pendências](docs/REVIEW-GITHUB.md). A publicação de apresentação não equivale à aprovação para merge ou lançamento definitivo.

## Executar com Docker

Requer Docker Desktop com containers Linux, Docker Compose v2 e Node.js 22.12+ para os scripts auxiliares. Banco, API e worker executam em containers; a API também serve o frontend compilado.

```powershell
cd C:\Users\Rv22\Desktop\MosaicoLabs\linktree
npm ci
npm run docker:prepare
npm run docker:build
npm run docker:up
npm run docker:status
```

Abra [http://localhost:5174](http://localhost:5174). A instalação local atual já foi transferida para Docker, preservando dados e chaves. O PostgreSQL fica apenas na rede interna; `docker:down` preserva os quatro volumes. A subida aplica migrações e **não executa seed**. Para instalação vazia, transferência, backup e recuperação, siga [Operação Docker](docs/DOCKER.md).

## Desenvolvimento nativo

Requer Node.js 22.12 ou superior e npm. Na primeira instalação, o npm baixa as dependências e o PostgreSQL nativo usado somente no desenvolvimento e nos testes.

```powershell
cd C:\Users\Rv22\Desktop\MosaicoLabs\linktree
npm ci
npm run setup
npm run db:generate
npm run dev
```

Abra [http://localhost:5174](http://localhost:5174). Use **localhost** para o fluxo completo de cookies Secure em desenvolvimento. O comando inicia PostgreSQL local em `127.0.0.1:5440`, aplica migrações, prepara os dados demonstrativos e executa API, interface e worker. Encerre com Ctrl+C. O banco e os arquivos locais persistem em `.local/`.

As três contas demonstrativas e suas senhas aleatórias ficam em **`.local/acesso.txt`**, criado pelo seed e ignorado pelo Git. A conta de Ruan é proprietária e também pode entrar pelo acesso técnico; Ana é colaboradora e Lívia é editora. Não há senha padrão publicada. Os links iniciais são exemplos para avaliação, não um catálogo aprovado pela empresa.

Convites locais são gravados como prévias em `.local/mail/`. A credencial deve ser provisionada no painel técnico antes de aceitar o convite. Nenhum email real é enviado no modo local. O seed preserva dados existentes e se recusa a executar em produção.

Para um PostgreSQL externo, configure `DATABASE_URL`, execute `npm run db:migrate` e, somente em desenvolvimento, `npm run db:seed`; depois use `npm run dev:external-db` e `npm run worker`. O Compose executa a instalação Docker completa; o banco nativo continua separado. Pare o Docker com `npm run docker:down` antes de usar o Vite na mesma porta. Depois de novas gravações no Docker, o banco nativo antigo precisa ser reconciliado antes de um retorno.

## Usar e editar

Para administrar o conteúdo visto sem login, use [Gerenciar página pública](http://localhost:5174/admin/pagina-publica). A conta local separada `pagina@mosaico.local` possui perfil de editor; a senha está em `.local/acesso-pagina-publica.txt`. A tela reúne links, categorias, publicação, logo e redes sociais. Consulte [acesso e permissões](docs/PUBLIC-PAGE-ADMIN.md).

A página inicial está em `/`. Entre pelo ícone de pessoa no topo direito. O menu oferece **Página inicial**, ajuda e, para editores e administradores, a gestão da página pública e dos links da empresa. O lápis no topo ativa **Editar links** na mesma página; aparência fica no menu da conta. Na gestão, cada link possui visibilidade e seleção para a página pública. **Ordem oficial** permite reorganizar os links. Trocar os endereços simulados usa o mesmo formulário, sem alterações de código.

Os programadores usam `/gestao/entrar`; o console fica separado da experiência comum. Os links simulados são criados uma vez no desenvolvimento e nunca em produção. Alterações posteriores são preservadas.

No modo **Editar links**, as mesmas faixas recebem X para remover, menu de ações e arraste vertical com preview pontilhado. Arraste com mouse, mantenha pressionado no celular ou use espaço e setas no teclado. O menu também oferece mover para cima/baixo e trocar de categoria. **Adicionar link** abre o formulário com nome, descrição, endereço, cor e ícones padrão ou de marcas; **Nova categoria** cria um subtítulo para separar os links. O X retira o link do espaço e preserva sua origem na biblioteca.

Após login, a pesquisa encontra nome, descrição e endereço sem exigir acentos. **Filtros** combina categoria, favoritos, origem e ordenação por adição ou nome. A ordenação por nome/data mostra uma lista de resultados; a ordem manual mantém os subtítulos. Limpe busca e filtros para reorganizar manualmente. Edições são salvas automaticamente.

## Funcionalidades

- Página institucional sem login, com seleção explícita de links públicos e proteção dos links internos.
- Login no ícone de conta, menu fechado por padrão e espaço pessoal em coluna única.
- Login privado, sessões revogáveis, convites de uso único e contextos separados de empresa e programador.
- Catálogo oficial com grupos, tags, busca, filtros, responsáveis, ordenação, arquivamento e restauração.
- Biblioteca pessoal, painel com referências, favoritos, grupos, arraste e alternativas por teclado.
- Cores, ícones da biblioteca ou enviados, rótulos, claro/escuro/sistema, fundos e identidade corporativa.
- Administração de membros e propriedade, provisionamento técnico de credenciais, reautenticação e auditoria.
- Cookies necessários com recibo versionado, arquivos privados, outbox criptografada e retenção.
- Backup de recuperação criptografado, migrações e verificações de vida/prontidão.

## Verificar

```powershell
npm run lint
npm run typecheck
npm test
npm run build
npm run docs:api
```

`npm test` cria PostgreSQL real em uma porta livre, aplica todas as migrações, executa as integrações HTTP e remove somente seu diretório temporário ao terminar. O ensaio de recuperação restaura em outro schema, sem apagar o banco de desenvolvimento. Os testes verificam comportamento pelas APIs, incluindo duas empresas e dois usuários, credenciais, convites, arquivos e recuperação.

## Documentação

- [Operação, infraestrutura e recuperação](docs/OPERATIONS.md)
- [Comandos e recuperação com Docker](docs/DOCKER.md)
- [Validação da conteinerização — plano 004](docs/DOCKER-004.md)
- [Estado de atendimento e validação do PRD](docs/DELIVERY.md)
- [Direção visual e aplicação das skills](docs/DESIGN.md)
- [Contrato OpenAPI 3.1](docs/openapi.json), regenerado por `npm run docs:api`

A apresentação Railway está publicada. SMTP, domínio próprio, backups agendados, monitoramento, políticas finais, pendências técnicas e revisão independente precisam ser concluídos antes do lançamento definitivo.
