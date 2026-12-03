# Simplificar o Mosaico Links para a experiência de um Linktree

| Campo      | Valor                                                                                                                                 |
| ---------- | ------------------------------------------------------------------------------------------------------------------------------------- |
| Índice     | 001                                                                                                                                   |
| Data       | 30 de novembro de 2026                                                                                                                |
| Projeto    | `MosaicoLabs/linktree`                                                                                                                |
| Situação   | Implementado localmente; validação em docs/DELIVERY.md.                                                                               |
| Base       | Aplicação atual, commit `c704b1f`, e nova orientação do usuário.                                                                      |
| Referência | [Imagem do Balta enviada pelo usuário](referencias/balta-linktree-001.png).                                                           |
| Identidade | [Material da Mosaico & Co. fornecido pelo usuário](referencias/mosaico-identidade-001/README.md), incorporado ao plano em 30/11/2026. |

## 1. Objetivo e correção de direção

A aplicação entregue possui funcionalidades úteis, mas apresenta navegação e densidade de um sistema administrativo. O novo objetivo é oferecer uma página de links que possa ser entendida imediatamente, tomando a imagem do Balta como referência direta de composição.

A primeira tela deve mostrar a identidade da Mosaico e seus principais links, em uma coluna central. O acesso à conta fica em um ícone de pessoa no canto superior direito. Após o login, um menu hambúrguer inicialmente fechado oferece edição e funcionalidades adicionais. A administração técnica fica em uma área separada.

A marca apresentada ao público será **Mosaico & Co.**, com a assinatura visual **MOSAICO** dos arquivos originais. `MosaicoLabs` continua sendo o nome da pasta de trabalho; ele não deve aparecer como nome da empresa no cabeçalho. A referência do Balta orienta a estrutura e a simplicidade. O pacote `mosaico_identidade.zip` orienta a marca, a tipografia, as cores e a comunicação.

Esta orientação substitui as decisões de apresentação e navegação do PRD anterior: redirecionamento inicial para um painel, sidebar aberta, grade como apresentação principal e exposição constante de ferramentas. Autenticação, persistência, permissões, privacidade e funcionalidades já construídas devem ser reaproveitadas.

## 2. Requisitos definidos pelo usuário

1. Página inicial simples, semelhante ao Linktree do Balta da imagem.
2. Principais links da Mosaico disponíveis nessa tela inicial.
3. Ícone de pessoa no canto superior direito para entrar na própria conta.
4. Após entrar, menu hambúrguer fechado por padrão, inclusive no computador.
5. Edição e demais funcionalidades acessadas a partir desse menu.
6. Administração completa dos programadores em um espaço separado.
7. Interação rápida, com nomes e ações que dispensem treinamento.
8. Aplicar a identidade da Mosaico enviada posteriormente: logotipo original, Work Sans, laranjas institucionais e linguagem direta, preservando a experiência simples definida neste plano.

## 3. Experiência proposta

### Visitante

- Abre `/` e encontra marca, descrição curta e lista de links institucionais publicados.
- Pode abrir um desses links diretamente, sem percorrer telas intermediárias.
- Encontra o ícone de pessoa no topo direito, com nome acessível “Entrar na minha conta”.
- O login abre um formulário curto com email e senha; `/entrar` continua disponível como endereço direto.
- A consulta da sessão não bloqueia o carregamento dos links nem redireciona automaticamente o visitante.
- O menu de edição não aparece antes da autenticação.

**Premissa de planejamento:** a apresentação institucional pode ser consultada sem login. Isso não torna público o catálogo interno existente. Somente links explicitamente classificados para publicação podem ser exibidos a visitantes; a seleção dos links reais será preparada na implementação, sem publicar conteúdos internos automaticamente. Posteriormente, o usuário autorizou links simulados para avaliação local; eles usam example.com e podem ser editados pela interface.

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
- Logotipo original MOSAICO no centro, identificação Mosaico & Co. quando necessária e descrição curta abaixo. Usar “Gerar vendas é o nosso trabalho.” como opção de texto institucional já presente no material, sem criar um novo slogan.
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
          Mosaico & Co.                      Mosaico & Co.
          Descrição curta                    Descrição curta
       [Redes, se existentes]             [Redes, se existentes]

  [ícone  Link principal          >]   [ícone  Link principal          >]
  [ícone  Outro link              >]   [ícone  Outro link              >]
  [ícone  Outro link              >]   [ícone  Outro link              >]

       [Privacidade e cookies]             [Privacidade e cookies]
```

### Identidade oficial e tokens de interface

A identidade fornecida substitui a paleta verde e a fonte Manrope propostas na primeira versão deste plano. A coluna única, o tamanho dos links e a navegação permanecem baseados na imagem do Balta. O roxo da referência e a estética do dashboard anterior não definem a marca da Mosaico.

| Token             | Valor     | Classificação e uso                                                                                     |
| ----------------- | --------- | ------------------------------------------------------------------------------------------------------- |
| Laranja principal | `#F25017` | Cor documentada no pacote e nos vetores; identidade, destaque e ações principais.                       |
| Laranja de apoio  | `#FB8627` | Cor documentada nos grafismos; detalhes e estados de apoio.                                             |
| Branco            | `#FFFFFF` | Cor documentada; logotipo original e textos sobre superfícies escuras.                                  |
| Fundo escuro      | `#111116` | Neutro funcional proposto para a experiência inspirada no Balta; não é um HEX institucional confirmado. |
| Superfície escura | `#1B1B23` | Neutro funcional proposto para links sem destaque.                                                      |
| Texto secundário  | `#B9BAC7` | Neutro funcional proposto, sujeito a verificação de contraste na superfície final.                      |

Derivar bordas discretas dos tokens funcionais, sem anunciar novos tons como cores oficiais. O material não confirma HEX institucional de amarelo ou preto/grafite. O tema claro continua previsto, com branco e laranjas institucionais; o escuro mantém a referência de navegação recebida. A recomendação de base clara do material é uma aplicação sugerida, não uma mudança do escopo para uma landing page comercial.

### Logotipo, ícone e grafismos

- Usar [mosaico-logo.svg](referencias/mosaico-identidade-001/logos/mosaico-logo.svg), branco e transparente, sobre a superfície escura do cabeçalho.
- Para aplicações que precisem do fundo institucional, usar a variante [mosaico-logo_bg.svg](referencias/mosaico-identidade-001/logos/mosaico-logo_bg.svg) ou uma aplicação compatível com o manual. Preservar proporção, cores e proteção da marca; não inventar uma versão preta ou laranja do vetor branco.
- Substituir o favicon e o símbolo genérico atuais pelo ícone original apropriado: [transparente](referencias/mosaico-identidade-001/logos/mosaico-icon.svg) ou [com fundo](referencias/mosaico-identidade-001/logos/mosaico-icon_bg.svg). O ícone de pessoa para login continua sendo um controle funcional distinto da marca.
- Não redesenhar a marca, redigitar “MOSAICO” em Work Sans, montar um mosaico genérico de quadrados ou acrescentar “Labs” ao logotipo.
- Usar grafismos A/B/C originais somente se contribuírem para a composição, sem sobreposição aos textos ou repetição em cada link. Wallpapers e o personagem Saic não entram por padrão nessa tela mínima.
- Consultar o manual para zona de proteção e aplicações reduzidas. Não inventar medidas mínimas oficiais que a consolidação não documenta.

### Tipografia e comunicação

Usar **Work Sans**, a família entregue no pacote, hospedada localmente. Substituir Manrope nos tokens de interface desta nova experiência. Preservar a [fonte variável original](referencias/mosaico-identidade-001/fontes/WorkSans-VariableFont_wght.ttf) e a [licença OFL](referencias/mosaico-identidade-001/fontes/OFL.txt); preparar WOFF2 para a web na implementação, com os caracteres acentuados necessários e sem uma chamada externa obrigatória ao Google Fonts.

Aplicar 400 em textos, 500 em interações, 600 em ênfases e 700 em títulos, conforme a orientação de uso do material. Títulos dos links em aproximadamente 16 px; descrições entre 13 e 14 px, com contraste validado. Manter faixas de aproximadamente 64–80 px de altura, espaçamento de 12 px, cantos discretos e conteúdo alinhado à esquerda. Não usar caixa alta ou espaçamento artificial como decoração; preservar a caixa alta que já faz parte do vetor oficial.

A comunicação deve ser direta, clara e responsável, com rótulos como “Entrar”, “Meu espaço”, “Editar” e “Salvar”. A Mosaico é apresentada como empresa de vendas. O slogan já fornecido é uma opção de descrição curta, sem importar o manifesto completo, promessas de desempenho, CTAs comerciais adicionais ou exemplos fictícios para a página de links. Domínios, contatos e redes sociais ainda não validados não devem ser inventados.

### Contraste e adaptação técnica necessária

O laranja institucional precisa ser aplicado sem reduzir a legibilidade. Cálculo dos pares sólidos para texto comum:

| Fundo / texto         | Contraste aproximado | Aplicação prevista                                                                                                                  |
| --------------------- | -------------------- | ----------------------------------------------------------------------------------------------------------------------------------- |
| `#F25017` / `#FFFFFF` | 3,54:1               | Não usar como combinação padrão de texto funcional pequeno. A aplicação do logotipo branco original deve ser tratada separadamente. |
| `#F25017` / `#111116` | 5,32:1               | Par proposto para texto de botões e links preenchidos de laranja.                                                                   |
| `#FB8627` / `#111116` | 7,66:1               | Par proposto para ações ou superfícies de apoio.                                                                                    |

A implementação atual presume texto branco para a cor de destaque em `src/components/layout.tsx`, e `server/rules.ts` valida o destaque contra branco fixo. Planejar a adaptação dos tokens de primeiro plano e da validação para verificar o **par de cores realmente renderizado**. Não alterar o laranja oficial para contornar essa limitação nem afrouxar o contraste mínimo de 4,5:1 para texto comum. Conferir também foco, estados ativos/desabilitados e ambos os temas.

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
| `server/rules.ts`                                  | Validar o par de destaque/primeiro plano para suportar o laranja oficial com texto escuro, mantendo contraste.                        |
| `public/favicon.svg` e ativos de interface         | Aplicar os SVGs originais e Work Sans a partir das referências, sem distribuir manuais no bundle público.                             |
| `server/files.ts`                                  | Preservar arquivos privados e tratar apenas a publicação explícita de identidade visual.                                              |
| `prisma/schema.prisma` + nova migração             | Registrar seleção e visibilidade de publicação, com defaults seguros e sem editar migrações aplicadas.                                |
| `tests/api.test.ts` e jornadas de navegador        | Proteger os fluxos existentes e verificar a nova experiência.                                                                         |
| PRD, documentação visual e OpenAPI                 | Registrar a mudança de direção e o contrato público após a implementação.                                                             |

## 9. Etapas de implementação

### Etapa 1 — Apresentação principal

Criar o layout simples e a faixa de link, usando a estrutura do Balta e a identidade oficial preservadas neste plano. Preparar a página da Mosaico com uma seleção de conteúdo identificada como local durante o desenvolvimento. Comparar visualmente a primeira tela com a imagem antes de expandir a edição.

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
| Identidade Mosaico         | SVG original, Work Sans carregada localmente, laranjas corretos e texto funcional legível nos dois temas.                               |
| Aparência                  | Comparação com a referência confirma coluna única, hierarquia simples e faixas horizontais.                                             |
| Dispositivos               | Verificar 320, 375, 768, 1440 e 1920 px, sem rolagem horizontal e com textos legíveis.                                                  |
| Acessibilidade             | Validar foco, Escape, rótulos, contraste e alternativas ao arraste, incluindo revisão com leitor de tela.                               |

Na implementação, executar `npm run lint`, `npm run typecheck`, `npm test`, `npm run build` e regenerar o contrato quando a API mudar. Verificar a interface pelo BrowserOS neo e registrar evidências de desktop/celular e dos fluxos principais. Os resultados de execução estão em docs/DELIVERY.md; homologação com leitor de tela e revisão independente continuam pendentes.

## 11. Aplicação das skills

- **frontend-design:** usar a imagem do Balta para composição e o pacote da Mosaico para identidade. A marca e a lista são protagonistas; eliminar a composição de dashboard da jornada comum e substituir a proposta anterior de verde/Manrope por laranja/Work Sans.
- **ui-ux-pro-max:** aplicar hierarquia, áreas de toque, teclado, contraste e comportamento responsivo. A busca de design retornou uma proposta genérica de diretório/marketplace, inadequada ao pedido; não adotar busca como hero, categorias comerciais ou CTAs de marketplace. As orientações verificadas de navegação por teclado e conteúdo não encoberto são aplicáveis.
- **shadcn:** manter o preset `radix-nova` existente. Compor `Button`, `Avatar` com fallback, `Sheet` com título, `DropdownMenu` com grupos e formulários `FieldGroup`/`Field`. A faixa de recurso deve ser um link acessível, sem ferramentas embutidas em modo de consulta.
- **tdd:** ciclos por comportamento nas fronteiras propostas, com PostgreSQL real para autorização/publicação e navegador para a experiência. Reaproveitar as regressões existentes, sem escrever um teste superficial por componente.

## 12. Limites e próximos dados necessários

Este plano não inclui reescrever a autenticação, substituir a stack, criar outro CRM, apagar o sistema atual ou efetuar deploy. A migração é de apresentação e navegação, com publicação institucional explicitamente controlada.

Antes de publicar, definir a seleção e a ordem dos links reais, quais são públicos ou internos e os destinos sociais. A identidade e os arquivos da marca já foram fornecidos e estão referenciados neste plano. A descrição pode usar o texto institucional curto indicado acima; contatos e URLs não confirmados no material continuam pendentes. Isso não impede preparar a interface e os mecanismos de publicação em desenvolvimento.

O plano foi executado localmente após autorização do usuário. Página inicial, login por ícone, menu fechado, espaço pessoal simples, publicação explícita, proteção dos assets e identidade oficial foram implementados. Nenhum dado pessoal foi reinicializado. Links reais e homologação de produção continuam como próximos passos; consulte docs/DELIVERY.md para evidências e limites.
