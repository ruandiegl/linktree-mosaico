# Direção visual — Mosaico & Co.

## Direção vigente — plano 005

Todas as telas de administração e gestão técnica passam a usar o mesmo SimpleShell da página principal: coluna de até 600 px, marca centralizada, menu hambúrguer fechado, conta e aparência no topo, sem barra lateral fixa. [Plano 005](../Plans/remover-layout-crm-005.md). A referência é o Linktree Mosaico aprovado pelo usuário.

Pessoas e convites são listas de Item com ações em DropdownMenu. Criação de usuários, redefinição de senha, convites e gerenciamento de acesso preservam os diálogos e permissões. Catálogo e página pública reaproveitam LinkTile, com categorias, menus, pesquisa e arquivamento; a grade anterior foi retirada. A auditoria é uma lista cronológica, com descrições para ações conhecidas e detalhes expansíveis que mantêm códigos e identificadores completos.

Organização, identidade, conta e aparência usam formulários em uma coluna. Card recebe uma variante `plain` para apresentar seções sem painéis de dashboard; os estilos padrão de cards e da página principal continuam disponíveis. Paginação aparece quando há outras páginas. A prévia de aparência também usa LinkTile.

SimpleShell concentra os atalhos conforme contexto e papel, incluindo Organização, Auditoria e rotas técnicas. Rotas, APIs, dados, guardas de autorização e contextos PORTAL/PLATFORM são preservados. PageTransition permanece montado entre as rotas e aplica GSAP com saída de 120 ms e entrada de 220 ms; contas diferentes têm fronteiras distintas e movimento reduzido é respeitado.

A alteração não exige migração, credenciais novas ou configuração de ambiente.

### Revisão Standards — 005

Diff completo do incremento desde `00ce13f` revisado, incluindo remoção do Shell, rotas, contexto de autenticação, listas, menus, Card plain, estilos e paginação. Nenhum achado relevante novo; controles do catálogo permanecem fora das âncoras. A revisão automatizada não substitui aprovação humana independente.

### Revisão Spec — 005

Conferidos requisitos do plano 005 e pedido de substituir o CRM pelo padrão da página principal. Funcionalidades e permissões anteriores permanecem acessíveis. Nenhum achado relevante novo. As três pendências anteriores em REVIEW-GITHUB.md continuam fora deste incremento.

### Validação — 005

- `npm run lint`, `npm run build` (inclui os três projetos TypeScript), `git diff --check`: aprovados.
- `npm run docker:test`: 60 testes em seis arquivos aprovados com PostgreSQL real. API e banco não foram alterados; não foram criados testes que reproduzissem a marcação visual.
- Docker local atualizado preservando dados. No BrowserOS neo: Pessoas, Catálogo, Organização e Auditoria navegados pelo menu, com fechamento ao trocar de rota; editor de link, criação de usuário e redefinição de senha abertos; Escape fecha o diálogo. Menus técnicos e Segurança também conferidos. Colaborador recebeu recusa de acesso a Pessoas e menu sem atalhos administrativos.
- Temas claro e escuro conferidos; modo original Sistema restaurado. Na tela Pessoas: coluna de 600 px em viewport de 1680 px, sem overflow horizontal, zero tabelas e zero sidebars. Não houve mudança nas senhas existentes durante este ensaio.
- Aparelho móvel, leitor de tela e ensaio dinâmico de concorrência não realizados. CSS mantém a coluna fluida, quebra de textos e controles de toque. Deploy e checks remotos serão registrados no PR #1.

## Paleta dos links — 01/12/2026

Criação e edição, tanto no espaço pessoal quanto no catálogo/página pública, compartilham LinkColorPicker. As opções rápidas são as três cores com HEX confirmado na seção 5.3 da identidade fornecida: Laranja principal `#F25017`, Laranja de apoio `#FB8627` e Branco `#FFFFFF`, mais **Escuro `#1B1B23`**, solicitado pelo usuário e igual à superfície das caixas do tema dark (`--card`). Esse tom reutiliza o token da interface; não atribui um HEX institucional novo à marca. A opção personalizada ocupa uma linha própria após as quatro cores.

Cor personalizada permite seletor nativo ou entrada `#RRGGBB`; valores incompletos/inválidos impedem o envio do formulário. Cores próprias já salvas abrem nesse modo e não são substituídas por um preset. Ao alternar entre presets e a opção personalizada, a última cor própria válida é preservada enquanto o diálogo fica aberto. Nomes, códigos, estado selecionado e marca de seleção acompanham as amostras; o uso não depende apenas da percepção de cores.

O texto recebe contraste automático quando a cor de fundo muda. No editor completo, o texto ainda pode ser ajustado manualmente; apenas alternar o modo sem mudar o fundo preserva essa escolha. Borda, formato e sombra continuam independentes. Nenhuma migração, mudança de permissão ou alteração dos links existentes no deploy.

Validação local: lint, build/typecheck e 60 testes com PostgreSQL em Docker aprovados. No Neo, criados links temporários no espaço pessoal e no catálogo: cor própria `#245A73` e preset de apoio persistiram após recarregar, com texto contrastante. Alternar preset/personalizada recuperou a última cor própria; HEX incompleto bloqueou o envio. Reabertura de cor salva conferida. FormData do editor completo preservou fundo, texto, borda, formato e sombra. Teste visual em desktop; aparelho móvel e leitor de tela não ensaiados.

Revisão Standards: componente novo e diff completo do incremento desde `a4ac663` conferidos; nenhum achado relevante novo. Revisão Spec: três cores confirmadas e opção própria atendidas nos dois formulários, sem regressão concreta identificada. São revisões automatizadas e não substituem aprovação humana independente. Checks e deploy remotos registrados no PR #1.

## Histórico — plano 003

A implementação atual usa uma página única em `/`, com categorias para organizar os links oficiais e pessoais. Lápis e conta ficam no canto superior direito; aparência está no menu da conta. Ferramentas de edição aparecem no próprio lugar, com GSAP, e estrelas independentes permitem favoritar as faixas. Busca e filtros fazem parte da página principal. O tema pessoal passa a cobrir toda a página autenticada.

Marca, fonte, cores e apresentação simples continuam preservadas. A barra de ferramentas se acomoda em 220 ms; navegações internas usam saída de 120 ms e entrada de 220 ms, respeitando movimento reduzido. Os transforms de arraste continuam sob responsabilidade do dnd-kit. Detalhes, revisão e verificações estão em [UNIFIED-HOME-003.md](UNIFIED-HOME-003.md).

As decisões abaixo documentam a evolução anterior; as diferenças de navegação e edição foram substituídas pelo plano 003.

A página principal é um Linktree: abrir um link deve exigir um clique e nenhum treinamento. O [plano 001](../Plans/simplificar-linktree-001.md) substitui a composição anterior de portal, a paleta verde e a fonte Manrope.

## Marca e composição

- SVG original MOSAICO, fornecido pelo usuário, sem redesenho. No tema claro, a assinatura branca recebe um suporte laranja; no escuro, aparece no fundo neutro.
- Work Sans variável convertida do TTF fornecido para WOFF2, hospedada localmente, com licença OFL preservada.
- Laranja oficial `#F25017`; apoio `#FB8627`; branco `#FFFFFF`. Neutros funcionais: fundo escuro `#111116`, superfície `#1B1B23`, texto secundário `#B9BAC7`.
- Coluna de até 600 px, margens de 20 px no celular, intervalos de 12 px, faixas com altura mínima de 80 px. Nome, descrição e seta formam um único link nativo.
- Hambúrguer à esquerda apenas para contas empresariais autenticadas; tema e conta à direita. Menu fechado inicialmente e após navegar.
- Dois links simulados destacados e quatro neutros. Destinos usam `example.com`, com aviso de demonstração.

O peso visual fica na assinatura e nas faixas laranja. Não há hero comercial, métricas, busca ou ferramentas administrativas na página inicial. A referência do Balta orienta a estrutura; a identidade da Mosaico orienta cores, fonte e assinatura.

## Componentes e acessibilidade

Componentes oficiais shadcn/ui, preset `radix-nova`: Item, Button, Avatar, Sheet, Dialog, DropdownMenu, FieldGroup e Field. Variantes dos componentes concentram a apresentação das faixas e botões utilitários. CSS próprio cuida da composição da página.

Texto de botão sobre o laranja usa `#111116`: contraste aproximado de 5,3:1. Branco sobre esse laranja não atende 4,5:1 para texto normal. Temas personalizados escolhem texto escuro ou branco conforme o contraste; texto/fundo e foco continuam validados no servidor.

Links têm foco visível, indicação de nova aba e proteção `noopener noreferrer`. Conta e navegação têm nomes acessíveis. Diálogos mantêm título, foco e Escape pelo Radix. O aviso de cookies fica no fluxo da página. Os estilos respeitam movimento reduzido.

## Navegação e personalização

`/` mostra a empresa; `/meu-espaco` e `/favoritos` mostram listas pessoais. Ferramentas aparecem em `/meu-espaco/editar`, `/meus-links`, `/empresa`, `/aparencia` e `/minha-conta`. Administração empresarial permanece em `/admin/*`; programadores entram por `/gestao/entrar`, com console em `/gestao/*`. Endereços antigos `/app/*` redirecionam para os equivalentes.

Tema pessoal e imagens privadas são aplicados apenas ao espaço pessoal e retirados ao sair desse contexto. A página institucional conserva sua identidade. Grupos, ordem, favoritos, rótulos, estilos e dados existentes são preservados; o editor mantém controles avançados.

## Skills e validação

**frontend-design** orientou a composição fiel ao pedido. **ui-ux-pro-max** confirmou a direção minimalista na busca explícita por estilo; a sugestão genérica de hero comercial foi descartada. **shadcn** orientou a instalação do Item oficial e a composição dos controles. **tdd** foi aplicado às fronteiras HTTP/PostgreSQL: página anônima, publicação e contraste tiveram falha observada antes da implementação. As demais verificações novas de isolamento e imagens são regressões, sem alegar escrita anterior ao código.

O pacote completo permanece em `Plans/referencias/`; somente logos e fonte necessários são servidos em `public/`. A documentação da identidade e o PDF não são publicados pelo Vite nem pelo build.

## Edição na mesma apresentação — plano 002

Consulta e edição pessoais compartilham `IdentityHeader` e `LinkTile` com a página institucional. A edição mantém a largura de 600 px; adiciona controles de remoção, ações e arraste nas faixas, sem a antiga grade de dashboard. Categorias aparecem como subtítulos. Preferências e cores já salvas são preservadas.

O arraste usa dnd-kit já instalado, lista vertical e overlay. Vizinhos se deslocam com transição de 220 ms; a faixa ativa deixa uma posição tracejada. Mouse, toque com pressão prolongada, teclado e menus oferecem caminhos equivalentes. A pequena oscilação é exclusiva da edição e para com movimento reduzido, assim como a animação de soltura.

Busca e filtros ficam no próprio espaço pessoal. Resultados são calculados localmente enquanto se digita; a ordem por nome/data não altera a ordem salva. Arraste fica indisponível com filtros ativos, com ação explícita para limpá-los. A cor escolhida define automaticamente um texto contrastante, incluindo preto puro para cinzas intermediários.

Ícones padrão usam Lucide; 17 marcas usam caminhos SVG locais do pacote [Simple Icons](https://github.com/simple-icons/simple-icons), sem consultas a CDNs. O seletor visual usa Popover e ToggleGroup do shadcn, com busca e separação entre padrão e marcas. O backend mantém uma lista fechada de identificadores permitidos.
