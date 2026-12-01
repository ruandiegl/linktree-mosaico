# Direção visual — Mosaico & Co.

## Direção vigente — plano 003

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
