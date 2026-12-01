# Simplificar o Mosaico Links para a experiência de um Linktree

| Campo      | Valor                                                                       |
| ---------- | --------------------------------------------------------------------------- |
| Índice     | 001                                                                         |
| Data       | 30 de novembro de 2026                                                      |
| Projeto    | `MosaicoLabs/linktree`                                                      |
| Situação   | Planejamento; sem implementação nesta entrega.                              |
| Base       | Aplicação atual, commit `c704b1f`, e nova orientação do usuário.            |
| Referência | [Imagem do Balta enviada pelo usuário](referencias/balta-linktree-001.png). |

## 1. Objetivo e correção de direção

A aplicação entregue possui funcionalidades úteis, mas apresenta navegação e densidade de um sistema administrativo. O novo objetivo é oferecer uma página de links que possa ser entendida imediatamente, tomando a imagem do Balta como referência direta de composição.

A primeira tela deve mostrar a identidade da Mosaico e seus principais links, em uma coluna central. O acesso à conta fica em um ícone de pessoa no canto superior direito. Após o login, um menu hambúrguer inicialmente fechado oferece edição e funcionalidades adicionais. A administração técnica fica em uma área separada.

Esta orientação substitui as decisões de apresentação e navegação do PRD anterior: redirecionamento inicial para um painel, sidebar aberta, grade como apresentação principal e exposição constante de ferramentas. Autenticação, persistência, permissões, privacidade e funcionalidades já construídas devem ser reaproveitadas.

## 2. Requisitos definidos pelo usuário

1. Página inicial simples, semelhante ao Linktree do Balta da imagem.
2. Principais links da Mosaico disponíveis nessa tela inicial.
3. Ícone de pessoa no canto superior direito para entrar na própria conta.
4. Após entrar, menu hambúrguer fechado por padrão, inclusive no computador.
5. Edição e demais funcionalidades acessadas a partir desse menu.
6. Administração completa dos programadores em um espaço separado.
7. Interação rápida, com nomes e ações que dispensem treinamento.

## 3. Experiência proposta

### Visitante

- Abre `/` e encontra marca, descrição curta e lista de links institucionais publicados.
- Pode abrir um desses links diretamente, sem percorrer telas intermediárias.
- Encontra o ícone de pessoa no topo direito, com nome acessível “Entrar na minha conta”.
- O login abre um formulário curto com email e senha; `/entrar` continua disponível como endereço direto.
- A consulta da sessão não bloqueia o carregamento dos links nem redireciona automaticamente o visitante.
- O menu de edição não aparece antes da autenticação.

**Premissa de planejamento:** a apresentação institucional pode ser consultada sem login. Isso não torna público o catálogo interno existente. Somente links explicitamente classificados para publicação podem ser exibidos a visitantes; a seleção dos links reais será preparada na implementação, sem publicar exemplos ou conteúdos internos automaticamente.

### Pessoa autenticada

- Depois de entrar, permanece na apresentação simples da Mosaico; não é enviada automaticamente para um dashboard.
- O ícone de conta passa a representar sua sessão, com avatar ou iniciais e acesso à própria conta.
- O hambúrguer aparece no topo esquerdo e permanece fechado até a pessoa acioná-lo.
- “Meu espaço” abre sua própria página de links, com a mesma composição simples.
- “Editar meu espaço” ativa as ferramentas de edição somente naquele contexto.
- Sair remove os dados privados da interface e retorna à página institucional.

### Menu fechado por padrão

Usar um `Sheet` do shadcn, sobreposto ao conteúdo, sem reservar largura ou deslocar a coluna de links. Ele deve fechar ao navegar, sair, pressionar Escape ou usar seu botão de fechar. Reabrir a página não deve restaurar o menu aberto.

| Opção                      | Quem vê               | Destino/comportamento                                             |
| -------------------------- | --------------------- | ----------------------------------------------------------------- |
| Página da Mosaico          | Pessoa autenticada    | Lista institucional principal.                                    |
| Meu espaço                 | Pessoa autenticada    | Seus links e organização pessoal.                                 |
| Editar meu espaço          | Pessoa autenticada    | Edição explícita da própria página.                               |
| Favoritos                  | Pessoa autenticada    | Lista simples dos favoritos já existentes.                        |
| Aparência                  | Pessoa autenticada    | Preferências pessoais, fora da tela de consulta.                  |
| Minha conta                | Pessoa autenticada    | Perfil e sessões.                                                 |
| Gerenciar links da empresa | EDITOR, ADMIN e OWNER | Edição do catálogo oficial, com contexto claramente identificado. |
| Administração da empresa   | ADMIN e OWNER         | Membros, identidade e auditoria, em rotas secundárias separadas.  |
| Sair                       | Pessoa autenticada    | Encerrar a sessão.                                                |

A edição pessoal nunca altera a página oficial. As opções administrativas não aparecem para membros comuns. A console técnica não integra a lista de links institucionais nem o menu comum.

## 4. Direção visual baseada na referência

### Composição

- Coluna única centralizada, com largura máxima aproximada de 600 px.
- Marca no centro, nome/identificação e descrição curta abaixo.
- Redes sociais apenas quando houver destinos reais da Mosaico configurados.
- Links em faixas horizontais, com ícone à esquerda, título, descrição opcional e indicador de abertura à direita.
- Toda a faixa deve ser clicável, com semântica de link.
- Destaques aparecem primeiro e usam um tratamento visual consistente; as demais faixas usam superfície discreta.
- Sem sidebar permanente, métricas, tabelas, saudação de dashboard, grandes blocos de introdução ou botões de gestão na visualização comum.
- Busca e filtros existentes ficam em contextos secundários quando necessários, sem dominar a página inicial.

```text
VISITANTE                         APÓS LOGIN — MENU FECHADO
                         [Conta]  [☰]                         [Avatar]

          [Marca Mosaico]                    [Marca Mosaico]
           Mosaico Labs                       Mosaico Labs
          Descrição curta                    Descrição curta
       [Redes, se existentes]             [Redes, se existentes]

  [ícone  Link principal          >]   [ícone  Link principal          >]
  [ícone  Outro link              >]   [ícone  Outro link              >]
  [ícone  Outro link              >]   [ícone  Outro link              >]

       [Privacidade e cookies]             [Privacidade e cookies]
```

### Tokens iniciais propostos

A composição e a densidade seguem a imagem enviada. A marca, os textos e os destinos devem ser os da Mosaico; não copiar o logotipo, campanhas ou conteúdo comercial do Balta.

| Token            | Proposta  | Uso                                    |
| ---------------- | --------- | -------------------------------------- |
| Fundo escuro     | `#111116` | Base próxima à referência.             |
| Superfície       | `#1B1B23` | Links sem destaque.                    |
| Borda            | `#353540` | Separação discreta das faixas.         |
| Texto principal  | `#F4F4F5` | Títulos e ações sobre fundo escuro.    |
| Texto secundário | `#B9BAC7` | Descrições.                            |
| Destaque Mosaico | `#B9DCB0` | Faixas prioritárias, com texto escuro. |

Manrope local, já instalada, como família única. Títulos dos links em aproximadamente 16 px; descrições entre 13 e 14 px, com contraste validado. Marca centralizada e conteúdo dos links alinhado à esquerda. Faixas com altura confortável de aproximadamente 64–80 px, espaçamento de 12 px e cantos discretos.

Esses valores são proposta visual para a primeira implementação, não uma nova identidade de marca já aprovada. Manter claro/escuro/sistema sem obrigar a pessoa a configurar a aparência para usar a página.

### Responsividade e interação

- No celular, largura fluida com margens laterais de 16–20 px, preservando a coluna única.
- Ícones de conta e menu com área de interação de pelo menos 44 × 44 px e rótulos acessíveis.
- Foco visível e navegação completa por teclado; nenhum botão de ação aninhado dentro do link principal.
- Se houver barra fixa, ela não pode cobrir o primeiro link ou o foco.
- Animações restritas ao feedback de ações, respeitando redução de movimento. Sem carrosséis, parallax ou animação de entrada em cada link.

## 5. Edição simples e reaproveitamento das funções

Ao entrar em “Editar meu espaço”, manter a página como prévia e apresentar somente ferramentas contextualizadas:

1. Adicionar ou editar título, endereço, descrição e ícone por formulário curto em `Dialog`/`Sheet`.
2. Reordenar no modo de edição, preservando os controles de mover antes/depois e entre grupos para teclado.
3. Organizar grupos e favoritos sem expor esses controles ao visitante.
4. Mudar aparência em um painel próprio; opções avançadas recolhidas e com descrições claras.
5. Salvar ou cancelar explicitamente. Em erro, conservar o rascunho; em conflito 409, explicar e permitir recarregar/reaplicar a intenção.

Não exigir que a pessoa aprenda a diferença técnica entre inclusão e registro de link. A interface deve explicar o resultado da ação: “Remover do meu espaço” preserva o link de origem; “Arquivar link pessoal” tem confirmação própria. Alterações oficiais continuam sujeitas ao papel apropriado.

O banco existente deve conservar links pessoais, referências oficiais, favoritos, grupos, ordem e estilos. A mudança altera como essas funções são apresentadas, sem reconstruir o domínio ou apagar preferências.

## 6. Separação entre página, edição e consoles

| Área                     | Rota proposta                          | Regra                                                                 |
| ------------------------ | -------------------------------------- | --------------------------------------------------------------------- |
| Página institucional     | `/`                                    | Apresentação simples; somente conteúdo autorizado para o visitante.   |
| Login comum              | `/entrar` ou diálogo no ícone          | Contexto PORTAL; retorno padrão para `/`.                             |
| Página pessoal           | `/meu-espaco`                          | Autenticada, com aparência de Linktree.                               |
| Edição pessoal           | `/meu-espaco/editar`                   | Autenticada, restrita ao proprietário dos dados.                      |
| Conta e preferências     | Rotas secundárias ou painéis pelo menu | Sem ferramentas administrativas na página principal.                  |
| Administração da empresa | `/admin/*`                             | Rotas separadas, respeitando os papéis atuais.                        |
| Login dos programadores  | `/gestao/entrar`                       | Entrada técnica explícita, sem seletor técnico no login comum.        |
| Console técnica          | `/gestao/*`                            | Contexto PLATFORM e DEVELOPER_ADMIN; preserva as verificações atuais. |

Manter convites, suporte e política de cookies acessíveis pelos endereços existentes. Planejar redirecionamentos dos antigos `/app/*` para os novos contextos equivalentes, preservando links salvos e sem ciclos. Validar o parâmetro de retorno do login para aceitar apenas destinos internos permitidos.

As consoles podem reutilizar a estrutura administrativa atual, carregada apenas nas suas rotas. Fechar ou esconder uma sidebar por CSS não atende à separação: a página simples deve ter seu próprio layout e não carregar consultas administrativas.

## 7. Dados públicos e preservação da privacidade

O PRD anterior protege todo o catálogo por login. A página inicial proposta exige uma projeção pública específica, sem retirar essa proteção das rotas existentes.

- Acrescentar uma classificação explícita de publicação e seleção para a página inicial aos links oficiais, por exemplo `visibility` e `showOnHomepage`. Nomes finais podem ser ajustados à implementação.
- Migração aditiva: registros existentes começam privados e não publicados. Destaque e seleção de onboarding não significam autorização de publicação.
- Reutilizar a ordem oficial dos links selecionados; não duplicar links em uma segunda biblioteca.
- Definir a empresa pela configuração do deployment, sem permitir que um parâmetro público consulte outra organização.
- Criar uma resposta pública mínima: identidade aprovada e título, descrição, endereço, ícone e destaque dos links publicados e ativos. Excluir membros, responsáveis, emails, auditoria, favoritos, grupos e estilos pessoais.
- Imagens públicas de marca exigem uma leitura específica para assets corporativos explicitamente publicados. Não tornar pública a rota atual de arquivos nem buckets/diretórios privados.
- Conteúdo interno selecionado para a página da empresa só aparece mediante sessão ativa e autorização na organização.
- Arquivamento, retirada de publicação e suspensão devem continuar surtindo efeito nas próximas consultas. Começar sem cache compartilhado de dados privados.
- Se não houver links reais liberados, apresentar um estado vazio claro na preparação local. Não publicar os dados demonstrativos como se fossem os links oficiais da Mosaico.

## 8. Mapa de alterações previstas

| Arquivo/área atual                                 | Trabalho planejado                                                                                                                    |
| -------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------- |
| `src/App.tsx`                                      | Retirar o redirecionamento inicial obrigatório para o painel; separar rotas públicas, pessoais e administrativas.                     |
| `src/components/layout.tsx`                        | Restringir o layout administrativo aos contextos que precisam dele.                                                                   |
| Novos componentes de layout e faixa de link        | Compor a coluna central, cabeçalho mínimo, conta e menu fechado. Não reutilizar o cartão de dashboard completo na visualização comum. |
| `src/pages/access.tsx`                             | Simplificar o acesso comum; separar a entrada dos programadores e preservar convite/suporte.                                          |
| `src/pages/dashboard.tsx`                          | Apresentar o espaço pessoal em lista simples e isolar o modo de edição.                                                               |
| `src/pages/catalog.tsx` e `src/pages/settings.tsx` | Reaproveitar as funções atrás do menu, com formulários e ações contextualizados.                                                      |
| `src/pages/administration.tsx`                     | Manter a administração em rotas próprias e sem interferir no caminho de consulta de links.                                            |
| `src/index.css` e `src/lib/theme.tsx`              | Adaptar tokens, largura, tipografia e superfícies; manter preferências e temas isolados por contexto.                                 |
| `server/catalog.ts` / novo módulo público          | Preservar o catálogo autenticado e adicionar consulta pública mínima e filtrada.                                                      |
| `server/files.ts`                                  | Preservar arquivos privados e tratar apenas a publicação explícita de identidade visual.                                              |
| `prisma/schema.prisma` + nova migração             | Registrar seleção e visibilidade de publicação, com defaults seguros e sem editar migrações aplicadas.                                |
| `tests/api.test.ts` e jornadas de navegador        | Proteger os fluxos existentes e verificar a nova experiência.                                                                         |
| PRD, documentação visual e OpenAPI                 | Registrar a mudança de direção e o contrato público após a implementação.                                                             |

## 9. Etapas de implementação

### Etapa 1 — Apresentação principal

Criar o layout simples e a faixa de link, usando a referência preservada neste plano. Preparar a página da Mosaico com uma seleção de conteúdo identificada como local durante o desenvolvimento. Comparar visualmente a primeira tela com a imagem antes de expandir a edição.

**Resultado:** abrir a página e reconhecer marca e links como a finalidade do produto, sem moldura de dashboard.

### Etapa 2 — Conteúdo institucional e contrato público

Adicionar a publicação explícita, migração e projeção pública. Integrar identidade visual e links reais quando definidos. Preservar a autenticação das rotas internas e a privacidade dos arquivos existentes.

**Resultado:** a tela inicial funciona sem depender da sessão; visitantes só recebem informações autorizadas para publicação.

### Etapa 3 — Conta e navegação após o login

Conectar o ícone de pessoa, login, retorno para a página simples e menu fechado por padrão. Separar o login técnico e os layouts das consoles. Tratar estados de sessão desconhecida, expirada e encerrada sem derrubar a página pública.

**Resultado:** a pessoa entra na própria conta sem ser enviada para um CRM, e decide quando abrir ferramentas.

### Etapa 4 — Espaço pessoal e edição contextual

Adaptar os dados existentes à página pessoal em lista, conectar edição, favoritos, ordem, grupos e aparência. Preservar versões e rascunhos. Disponibilizar funções empresariais somente aos papéis autorizados e em contextos secundários.

**Resultado:** as funcionalidades atuais continuam disponíveis por ações intencionais, sem sobrecarregar a consulta diária.

### Etapa 5 — Regressão, revisão visual e documentação

Validar as jornadas abaixo, revisar o diff completo e executar os checks do projeto. Atualizar PRD, direção visual, OpenAPI e relatório de entrega com o comportamento realmente implementado. Versionar na branch da tarefa; publicação remota e merge seguem as autorizações e a revisão independente do workspace.

**Resultado:** entrega local verificável, com diferenças em relação ao PRD anterior documentadas.

## 10. Validação e critérios de aceite

As fronteiras propostas para TDD são as interfaces HTTP da aplicação e as jornadas reais no navegador. Na execução, trabalhar um comportamento de cada vez: observar a falha, implementar o necessário e verificar a passagem. Não testar estado interno de componentes ou consultar tabelas para substituir o comportamento da API.

| Cenário                    | Resultado esperado                                                                                                                      |
| -------------------------- | --------------------------------------------------------------------------------------------------------------------------------------- |
| Acesso à raiz sem sessão   | Página da Mosaico aparece; não há redirecionamento obrigatório para login.                                                              |
| Primeiro contato           | Marca e links são o conteúdo principal; nenhum menu administrativo aberto.                                                              |
| Abertura de link publicado | Um clique abre o destino; sem etapa intermediária.                                                                                      |
| Ícone de pessoa            | Login fácil de localizar no canto superior direito.                                                                                     |
| Login comum                | Retorno à experiência simples; não abre dashboard ou console.                                                                           |
| Menu autenticado           | Fechado inicialmente em todas as larguras e após recarregar.                                                                            |
| Abrir/fechar menu          | Funciona por mouse, toque e teclado, sem deslocar a coluna; foco retorna ao acionador.                                                  |
| Edição pessoal             | Altera apenas o próprio espaço e conserva dados após entrar novamente.                                                                  |
| Cancelar e conflito        | Cancelar preserva o salvo; erro/conflito não perde o rascunho nem sobrescreve outra versão silenciosamente.                             |
| Publicação                 | Somente registros explicitamente liberados são expostos a visitantes.                                                                   |
| Privacidade                | Rotas internas e arquivos privados continuam protegidos; nenhuma informação de outra pessoa ou organização aparece na resposta pública. |
| Permissões                 | Membro não edita links oficiais; papéis empresariais não recebem privilégios técnicos.                                                  |
| Área dos programadores     | Console acessível pelo contexto técnico separado, sem se tornar a página inicial comum.                                                 |
| Retorno e logout           | Sem ciclos de redirecionamento; logout remove conteúdo pessoal da interface.                                                            |
| Arquivamento/despublicação | Link deixa de aparecer na página pública nas consultas seguintes.                                                                       |
| Aparência                  | Comparação com a referência confirma coluna única, hierarquia simples e faixas horizontais.                                             |
| Dispositivos               | Verificar 320, 375, 768, 1440 e 1920 px, sem rolagem horizontal e com textos legíveis.                                                  |
| Acessibilidade             | Validar foco, Escape, rótulos, contraste e alternativas ao arraste, incluindo revisão com leitor de tela.                               |

Na implementação, executar `npm run lint`, `npm run typecheck`, `npm test`, `npm run build` e regenerar o contrato quando a API mudar. Verificar a interface pelo BrowserOS neo e registrar evidências de desktop/celular e dos fluxos principais. Esta entrega de planejamento não executa esses testes nem declara os novos critérios aprovados.

## 11. Aplicação das skills

- **frontend-design:** usar a imagem enviada como direção principal. A marca e a lista são protagonistas; eliminar a composição de dashboard da jornada comum.
- **ui-ux-pro-max:** aplicar hierarquia, áreas de toque, teclado, contraste e comportamento responsivo. A busca de design retornou uma proposta genérica de diretório/marketplace, inadequada ao pedido; não adotar busca como hero, categorias comerciais ou CTAs de marketplace. As orientações verificadas de navegação por teclado e conteúdo não encoberto são aplicáveis.
- **shadcn:** manter o preset `radix-nova` existente. Compor `Button`, `Avatar` com fallback, `Sheet` com título, `DropdownMenu` com grupos e formulários `FieldGroup`/`Field`. A faixa de recurso deve ser um link acessível, sem ferramentas embutidas em modo de consulta.
- **tdd:** ciclos por comportamento nas fronteiras propostas, com PostgreSQL real para autorização/publicação e navegador para a experiência. Reaproveitar as regressões existentes, sem escrever um teste superficial por componente.

## 12. Limites e próximos dados necessários

Este plano não inclui reescrever a autenticação, substituir a stack, criar outro CRM, apagar o sistema atual ou efetuar deploy. A migração é de apresentação e navegação, com publicação institucional explicitamente controlada.

Antes de publicar, definir a seleção e a ordem dos links reais, quais são públicos ou internos, a descrição curta, os destinos sociais e a marca que aparecerá no cabeçalho. Isso não impede preparar a interface e os mecanismos de publicação em desenvolvimento.

A próxima ação de desenvolvimento é executar este plano, começando pela página visual simples. Nesta solicitação foram produzidos apenas o planejamento, seu índice e a cópia da referência.
