# Entregas

Estado atual em 01/12/2026: código publicado em [GitHub](https://github.com/ruandiegl/linktree-mosaico), branch `feat/centralizador-links`, e serviços web/worker de apresentação vinculados ao repositório no Railway. A revisão antes do PR e suas pendências estão em [REVIEW-GITHUB.md](REVIEW-GITHUB.md). Abaixo fica o histórico das entregas, incluindo registros anteriores à criação do remoto.

A conta separada e a administração da página pública foram entregues em 01/12/2026: [acesso, funcionalidades e validação](PUBLIC-PAGE-ADMIN.md). Login em `/admin/pagina-publica`; credenciais apenas no arquivo local ignorado `.local/acesso-pagina-publica.txt`.

A entrega vigente é a [conteinerização do banco e da API — plano 004](DOCKER-004.md), executada em 01/12/2026. A interface continua sendo a [página única com edição no lugar e GSAP — plano 003](UNIFIED-HOME-003.md). Abaixo está o histórico das entregas anteriores.

## Ajuste — página pública simples e redes sociais

Em 01/12/2026, pesquisa e filtros passaram a aparecer somente na conta conectada. A página pública mostra os links diretamente por categoria. A contagem de links foi removida das duas apresentações; o editor mantém suas instruções e o aviso de salvamento.

O cabeçalho compartilhado ganhou Instagram, YouTube e LinkedIn abaixo da descrição, em botões circulares shadcn de 44 px, com ícones Lucide monocromáticos, rótulos acessíveis e abertura segura em nova aba. Os destinos são simulados, conforme autorização anterior; ficam centralizados em [social-links.ts](../src/lib/social-links.ts) para substituição pelos canais aprovados.

Validação no **BrowserOS neo**, com a versão final no Docker: três redes sociais, seis cards públicos, nenhuma contagem e nenhum controle de pesquisa/filtro/edição/favorito sem login. Na conta conectada, pesquisa e filtros aparecem, o painel de filtros abre e a pesquisa atualiza os resultados; sair da conta volta à apresentação simples. Capturas das duas apresentações foram inspecionadas.

Lint, formatação e build Docker, incluindo typecheck e compilação de frontend/servidor, aprovados. Diff revisado: apresentação pública, cabeçalho, destinos de demonstração, categorias e feedback da edição; sem achados relevantes identificados. A suíte HTTP não foi repetida nesta alteração de interface. Branch `feat/centralizador-links`; revisão independente pendente, sem remoto/PR/Preview.

## Ajuste — edição e favoritos após login

Em 01/12/2026, a página pública deixou de mostrar o lápis e as estrelas dos links. O lápis só é renderizado com sessão do portal; os favoritos continuam na página autenticada. A entrada permanece disponível no ícone de conta.

Validado no **BrowserOS neo**, na instalação Docker: antes da correção havia sete controles privados visíveis sem login; depois, nenhum, mantendo os seis links públicos. Login exibiu o lápis e 12 estrelas; favoritar/desfavoritar funcionou e o item de teste voltou ao estado original. A edição abriu na mesma URL. Sair da conta durante a edição removeu novamente todos os controles privados.

`npm test`: **47 testes aprovados**; lint e build Docker (incluindo typecheck, frontend e servidor) aprovados. Diff revisado: renderização condicional, remoção dos controles públicos e imports correspondentes, sem alterações de API ou migrações. Não foram encontrados achados relevantes nessa revisão. Branch `feat/centralizador-links`; revisão independente pendente, sem remoto/PR/Preview.

## Plano 002 — edição do espaço Linktree

O [plano 002](../Plans/editar-espaco-linktree-002.md) foi executado em 30/11/2026 na branch `feat/centralizador-links`, sobre `912317e`. A experiência anterior do plano 001 continua descrita abaixo como histórico. Repositório sem remoto; nenhuma publicação, PR ou configuração de produção foi feita.

## Resultado atual

- “Meu espaço” e “Editar meu espaço” usam o mesmo cabeçalho e as mesmas faixas da página Linktree, com coluna de 600 px. O editor antigo em grade foi substituído.
- Em edição: X no canto superior direito, oscilação discreta, arraste vertical com vizinhos animados e posição tracejada. Há alternativas por teclado e menus de mover para cima/baixo ou trocar categoria.
- Modal curto para criar/editar com nome, descrição, endereço, cor e seletor visual de ícones. São 13 opções padrão e 17 marcas, incluindo Instagram, Facebook, Figma, WhatsApp e GitHub. Links oficiais recebem somente preferências pessoais; seus endereços não são alterados pela pessoa.
- Categorias como subtítulos, criação, renomeação, ordenação e remoção com realocação dos links para a categoria principal.
- Busca instantânea em nome, descrição e URL, sem exigir acentos. Filtros por categoria, favoritos e origem, com ordem manual, recentes, antigos e A–Z/Z–A. Ordenação de resultados não altera a ordem salva. Filtros ativos suspendem o arraste manual e oferecem ação de limpeza.
- Remover pelo X retira a inclusão do espaço; a biblioteca e o catálogo original são preservados.
- Migração 005 aditiva para data da inclusão. Edição de conteúdo pessoal e preferências ocorre na mesma transação, com versões e rollback. Datas anteriores não conhecidas recebem a data da migração.

## Validação desta implementação

| Verificação         | Resultado                                                                                         |
| ------------------- | ------------------------------------------------------------------------------------------------- |
| `npm test`          | **37 testes aprovados**, PostgreSQL real isolado; 33 regressões anteriores e quatro testes novos. |
| `npm run lint`      | Aprovado.                                                                                         |
| `npm run typecheck` | Aprovado para frontend, servidor, ferramentas e testes.                                           |
| `npm run build`     | Aprovado, frontend e servidor; sem aviso de tamanho de chunk.                                     |
| `npm run docs:api`  | Contrato atualizado, 64 rotas.                                                                    |
| `git diff --check`  | Sem erros.                                                                                        |

Ciclos de falha observada antes da implementação: data da inclusão, ícones de marcas permitidos e edição conjunta com preferências antigas. Regressões adicionais verificam rollback em erro e recusa de alteração de conteúdo oficial.

No BrowserOS neo, com conta local existente e preservação dos dados anteriores:

- Criar categoria e link de demonstração pelo formulário, selecionar Instagram, escolher categoria e salvar.
- Encontrar “Documentação” por `documentacao`, Webmail por trecho da descrição sem acentos e por `outlook.office`. Busca sem correspondência apresenta orientação e limpeza.
- Arrastar o link com mouse entre categorias, recarregar e confirmar a persistência. Organizar por teclado e confirmar a nova ordem depois de o salvamento concluir.
- Observar deslocamentos de `+101/-101 px` com transição de `0.22s`, placeholder com borda `dashed` e animação `space-wiggle`. Escape preservou a ordem anterior.
- Ativar o arraste por pressão prolongada com toque emulado e cancelar. Emulação de movimento reduzido desativou a oscilação.
- Filtrar favoritos, categoria e últimos adicionados; o link novo apareceu primeiro nos resultados de recentes.
- Editar descrição, endereço e cor do link pessoal. Cinza `#777777` recebeu texto preto, com atualização confirmada na interface.
- Remover o link temporário pelo X e conferir o estado sem resultados. Dados e preferências anteriores não foram reinicializados.
- Em viewport de 375 px, largura de conteúdo de 375 px, sem rolagem horizontal. A validação usou navegador emulado, não aparelhos físicos.

## Autoavaliação técnica

Revisados o diff e os arquivos novos: separação de rotas, arraste entre categorias, cancelamento, ordenação completa incluindo inclusões arquivadas, filtros sem mutação da ordem, formulário, biblioteca de ícones, migração, escopo do conteúdo e versões.

Achados corrigidos: edição pessoal poderia deixar o nome/cor antigos em preferências (**média**), resolvida com gravação transacional; ordenar recentes mantendo grupos impedia uma ordenação global (**média**), resolvida com lista de resultados; cinzas intermediários exigiam um terceiro primeiro plano para contraste (**baixa**), resolvida com preto puro. Verificados rollback e recusa de alteração oficial pela nova operação. Nenhum achado crítico ou alto conhecido permanece nesta implementação.

A autoavaliação não substitui a revisão independente. Homologação com leitor de tela, outros navegadores e aparelhos físicos continua pendente, assim como remoto, PR e Preview hospedada.

Para revisar: abrir `http://localhost:5174`, entrar com uma conta de `.local/acesso.txt`, acessar **Editar meu espaço**, criar categoria/link, arrastar, pesquisar e filtrar. A URL direta é `/meu-espaco/editar`. Nenhum segredo está incluído no commit.

---

## Histórico — entrega do plano 001

# Entrega local — experiência Linktree

Plano executado: [simplificar-linktree-001](../Plans/simplificar-linktree-001.md), em 30/11/2026. Branch `feat/centralizador-links`, reutilizada. Repositório independente, sem remoto; `main` permanece no commit inicial `60aa850`. A pasta vizinha `Site-Mosaico` foi preservada. Nenhum push, PR, merge, configuração Vercel ou deploy foi feito.

## O que foi entregue

- Página inicial institucional em coluna única, sem sidebar, busca, métricas ou ferramentas de edição visíveis. Logo original MOSAICO, fonte Work Sans local e paleta oficial laranja, com temas claro e escuro.
- Seis links simulados, conforme autorização posterior do usuário, apontando para `example.com`. O aviso de demonstração aparece discretamente. Nome, descrição, URL, visibilidade, seleção e ordem podem ser alterados pela interface.
- Ícone de conta no topo direito com login em diálogo; após entrar, a pessoa permanece na página institucional. Hambúrguer fechado inicialmente em todas as larguras e após navegar. Logout limpa o cache privado e retorna à página da empresa.
- Espaço pessoal em lista e favoritos; edição, grupos, ordem, estilos, fundos e biblioteca preservados em contextos secundários. Ajustes avançados de aparência recolhidos por padrão.
- Administração empresarial em `/admin/*` e acesso técnico separado em `/gestao/entrar`, com console em `/gestao/*`. Rotas antigas `/app/*` redirecionam para as equivalentes.
- Publicação explícita com `visibility` e `showOnHomepage`. A migração 004 não publica dados existentes. Somente papéis empresariais autorizados gerenciam os links oficiais. Seleção pública exclui conteúdo pessoal, outras organizações, links internos, links arquivados e grupos arquivados.
- Imagens continuam privadas. A leitura pública limita-se a ícones corporativos atualmente publicados e ao logo corporativo explicitamente autorizado; novas consultas são bloqueadas após revogação. Rotas privadas e cookies de autenticação existentes foram mantidos.
- Contrato OpenAPI atualizado para 64 rotas e documentação ajustada à nova direção.

## Validação executada

| Verificação                 | Resultado                                                                                                             |
| --------------------------- | --------------------------------------------------------------------------------------------------------------------- |
| Geração Prisma              | Cliente gerado e migração aditiva aplicada ao banco local.                                                            |
| `npm test`                  | **33 testes aprovados**, com PostgreSQL real isolado, incluindo as 27 regressões existentes.                          |
| `npm run lint`              | Aprovado.                                                                                                             |
| `npm run typecheck`         | Aprovado para frontend, servidor, ferramentas e testes.                                                               |
| `npm run build`             | Frontend e servidor compilados, sem aviso de tamanho de chunk.                                                        |
| `npm run docs:api`          | 64 rotas geradas.                                                                                                     |
| `git diff --check`          | Sem erros de whitespace.                                                                                              |
| Seed demonstrativo repetido | Preservou a descrição já editada e os dados existentes. Marcadores local e de auditoria impedem recriação automática. |

Os testes novos cobrem projeção pública mínima, seleção/visibilidade, retirada/arquivamento, imagens autorizadas/revogadas, papel de membro, contexto técnico, links pessoais, outra organização e destinos de intranet. Houve falhas observadas antes da implementação da página anônima, publicação e adaptação do contraste; os demais testes novos são regressões.

No **BrowserOS neo**, foram verificados:

- Visual claro/escuro e coluna central em viewport de **320, 375, 768, 1440 e 1920 px**, sem rolagem horizontal. Em 320 px, a coluna mede 280 px; em desktop, limita-se a 600 px.
- Login pelo ícone, retorno à raiz e menu fechado. Logout remove o hambúrguer e apresenta novamente o ícone de entrada.
- Abrir menu por teclado, fechar com Escape e devolver o foco ao acionador.
- Abrir o espaço pessoal, entrar na edição e concluir retornando à apresentação simples.
- Alterar a descrição de um link oficial, salvar, recarregar a raiz e confirmar o texto persistido.
- Ajustes avançados de aparência inicialmente recolhidos, com modo e paleta acessíveis diretamente.
- Work Sans efetivamente aplicada; destaque renderizado como `rgb(242, 80, 23)` e texto `rgb(17, 17, 22)`. Tema institucional volta ao normal ao sair do contexto pessoal.

As capturas foram inspecionadas durante a execução. O Neo apresentou falha ao reter seus arquivos de saída; as imagens não foram adicionadas ao repositório. Os tamanhos móveis foram emulados no navegador, não em aparelhos físicos. Homologação com leitor de tela, Safari/Firefox e dispositivos reais continua pendente.

## Autoavaliação técnica

Revisados os arquivos novos e o diff da implementação em relação ao estado anterior: rotas, publicação, autenticação, migração, isolamento de dados/imagens, preservação de versões, limpeza de tema/cache, seed, componentes, responsividade e contrato.

Achados corrigidos durante a revisão:

- **Média — contraste:** o branco fixo dos botões não atendia ao laranja oficial. A escolha do primeiro plano e a validação passaram a considerar o par realmente renderizado.
- **Média — personalização:** o tema pessoal poderia contaminar a página institucional, e texto/fonte personalizados não acompanhavam todos os tokens. O escopo visual agora tem limpeza, preferência de modo separada e cores coerentes para os itens.
- **Média — inicialização:** depender somente de um evento sujeito à retenção poderia recriar demonstrações no futuro. O marcador local persistente complementa a auditoria; registros editados continuam preservados.
- **Baixa — revisão:** removida a reformatação desnecessária do PRD original; somente a nota de atualização foi acrescentada.

Não ficaram achados críticos ou altos conhecidos no diff desta implementação. Esta autoavaliação não substitui a revisão independente de outro desenvolvedor e não aprova merge.

## Como revisar

1. Executar `npm run dev` e abrir `http://localhost:5174`.
2. Verificar a página anônima e os dois temas. Os destinos são de demonstração.
3. Usar uma conta do arquivo local ignorado `.local/acesso.txt` pelo ícone de pessoa. Conferir menu inicialmente fechado e espaço pessoal.
4. Como proprietário/editor, abrir **Gerenciar links da empresa**, editar um link e selecionar a visibilidade e **Mostrar na página inicial**. Conferir com sessão anônima que somente links públicos selecionados aparecem.
5. Desmarcar a seleção ou arquivar um link e recarregar a página anônima. Conferir a remoção.
6. Entrar pelo endereço técnico separado para revisar a gestão de credenciais. Não há senha padrão publicada nem cadastro público.

## Pendências de entrega remota

Repositório remoto, PR e Preview hospedada indisponíveis neste projeto. A aplicação está disponível localmente na porta 5174. Antes do lançamento: substituir os destinos simulados, configurar infraestrutura e organização do deployment, executar homologação e obter revisão independente. As regras de proteção de `main`, checks e vínculo Vercel exigem repositório e autorização específicos; nenhuma configuração foi presumida.
