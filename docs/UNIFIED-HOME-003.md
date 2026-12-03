# Entrega local — página única de links

Execução do [plano 003](../Plans/unificar-pagina-principal-003.md), em 01/12/2026, sobre `3f048a9`, na branch `feat/centralizador-links`. Revisão independente pendente. Sem remoto configurado, PR, Preview hospedada ou deploy de produção.

## Resultado

- `/` reúne a seleção oficial da organização e os links pessoais incluídos, separados por categorias. Visitantes recebem somente os links públicos selecionados. Categorias, cores, rótulos, favoritos e inclusões anteriores foram preservados.
- O lápis do cabeçalho ativa a edição no próprio lugar. O botão passa a concluir a edição. Não há outra tela “Meu espaço” ou “Meus links”, nem edição no hambúrguer. Busca e rolagem permanecem ao alternar o modo.
- Aparência fica no menu da conta, com Claro, Escuro e Sistema. Contas do portal também acessam a personalização existente; visitantes mantêm sua preferência local.
- Estrelas independentes dos links permitem favoritar em leitura e edição, com alvo de 44 px, `aria-pressed`, persistência e retorno de erro. Visitantes entram na conta para concluir a ação pendente.
- Na edição, Adicionar link e Nova categoria reutilizam os componentes shadcn. Foram mantidos ícones, cores, descrições, pesquisa, filtros, X, oscilação, arraste e menus de organização.
- O modal oferece **Links salvos** para recuperar links ocultos e reincluir registros existentes, sem cópias ou outra página de biblioteca. O link de QA criado no navegador foi deixado oculto, disponível nessa opção.
- Endereços antigos de listas redirecionam para `/`; `/meu-espaco/editar` retoma a edição e `/favoritos` aplica o filtro. Administração e contexto técnico conservam as permissões existentes.

## Dados e compatibilidade

A migração **006** acrescenta `Dashboard.homeOverrides`, sem remover registros ou reinicializar a base. O JSON contém preferências esparsas de links projetados, categorias e ordem canônica. Inclusões anteriores continuam usando os mesmos registros e preferências. A leitura autenticada não cria inclusões; favoritos de links projetados funcionam mesmo com as 500 inclusões ocupadas.

`server/home-projection.ts` concentra a composição do resultado; `home-state.ts` descreve as preferências e materializa uma categoria apenas quando recebe uma inclusão. As operações passam por autenticação, organização, validação, transação serializável e versão do dashboard. Ocultação não remove o original. Ordenação conserva posições inativas; recuperação e restauração de padrões também tratam as novas preferências.

Novos contratos: `GET /me/home`, `GET /me/home/saved`, `POST /me/home/items`, `PATCH/DELETE /me/home/items/:id`, `PUT /me/home/order` e `PATCH/DELETE /me/home/sections/:id`. O ID de uma linha da página é o ID canônico do link; `inclusionId` identifica o registro antigo quando existente. O contrato público acrescenta somente categorias publicadas e a data de criação necessária ao filtro de recentes.

O corpo da ordenação aceita até 192 KiB nessa rota, comportando as referências do catálogo e das inclusões. Demais rotas conservam o limite anterior. Nenhuma variável de ambiente, credencial, regra remota ou configuração de produção foi alterada.

## Movimento e interface

GSAP e `@gsap/react` foram adicionados com lockfile. `useGSAP`, refs, escopo e limpeza com `revertOnUpdate` controlam a barra de edição e a região das rotas. Saída de 120 ms e entrada de 220 ms preservam o layout; a edição acomoda as ferramentas em 220 ms. A lista não remonta ao alternar o modo. O dnd-kit mantém os transforms do arraste em elementos separados.

Limites locais de Suspense preservam o cabeçalho durante o carregamento. Transições interrompidas são descartadas. Mudanças de conta descartam a região antiga; logout e respostas de sessão expirada limpam os dados privados imediatamente. Movimento reduzido conclui as transições sem deslocamento e desativa a oscilação. Falhas de atualização em segundo plano mantêm a lista disponível, com erro e nova tentativa.

Referência técnica consultada: [documentação oficial do GSAP para React](https://gsap.com/resources/React/). Skills aplicadas: frontend-design, ui-ux-pro-max, shadcn, TDD, gsap-react e BrowserOS neo.

## Validação

As fronteiras continuam sendo HTTP com PostgreSQL real e jornadas pelo BrowserOS neo, conforme os planos autorizados. Os ciclos de falha observada antes do código cobriram leitura unificada, favorito/ocultação, ordenação, recuperação e restauração de padrões. Regressões adicionais verificam categoria projetada, isolamento de organizações, contexto técnico e capacidade de 500 inclusões.

No BrowserOS neo:

- Pesquisa por “projetos” continuou preenchida e com o mesmo nó de entrada após concluir/reabrir a edição; URL permaneceu `/`.
- Favorito de um link oficial persistiu após recarregar. A ação foi desfeita ao terminar a verificação, sem abrir o destino.
- Criar link no modal, ocultar pelo X e recuperar por Links salvos funcionou. A lista não ganhou cópias.
- Menu da conta mostrou os três modos e acesso à personalização. Navegar para aparência e voltar preservou o layout; a página foi carregada dentro da região de conteúdo.
- Viewport emulado de 390 × 844 px apresentou largura total de 390 px, sem rolagem horizontal, e estrelas de 44 × 44 px.
- Movimento reduzido desativou `space-wiggle`. Arraste por teclado exibiu o destino pontilhado; Escape cancelou. Soltar confirmou a nova ordem, depois restaurada na verificação.
- Seis alternâncias rápidas terminaram no estado correto, com ferramentas recolhidas, inertes e altura zero.
- Logout removeu os links pessoais; a estrela pública abriu login e retomou o favorito após autenticar, mantendo `/`.
- `/meus-links` e `/meu-espaco/editar` redirecionaram corretamente. `/favoritos` exibiu somente estrelas ativas na página principal.

A emulação de rede offline via `Network.emulateNetworkConditions` não é suportada neste alvo do BrowserOS neo; esse ensaio não foi concluído. Não foram usados aparelhos físicos, Safari ou leitor de tela. Essas verificações ficam para homologação; não são apresentadas como executadas.

Os resultados finais dos comandos e da revisão estão registrados ao fim deste documento.

## Revisão técnica

Escopo: contratos, migração, composição/deduplicação, autorização, preferências, concorrência, ordenação, recuperação, cabeçalho, rotas, diálogos, foco, cache, animações e arquivos de dependências.

Achados corrigidos durante a autoavaliação:

- **Média:** restaurar padrões tratava somente as inclusões antigas. A operação passou a incluir preferências projetadas, preservando favoritos e ocultação.
- **Média:** recuperar uma inclusão já existente podia não incrementar a versão. A recuperação agora sempre registra a alteração de estado com controle de concorrência.
- **Média:** falha de refetch poderia desmontar a lista mesmo havendo dados válidos em cache. A apresentação agora mantém esses dados e restaura o estado otimista em falha, respeitando versões mais recentes.
- **Média:** o atalho antigo de edição podia pedir login antes de a sessão terminar de carregar. A intenção agora aguarda a resolução da sessão.
- **Média:** reordenar durante um arquivamento deslocava o link restaurado para o fim da categoria. A ordem agora conserva as posições temporariamente ausentes, com teste de falha e correção.
- **Baixa:** a região de saída podia mudar de largura antes da animação. O tamanho agora acompanha o conteúdo apresentado até a troca.

A autoavaliação não substitui aprovação de outro desenvolvedor. Merge e publicação seguem o fluxo controlado do projeto.

## Como conferir

Com `npm run dev`, abrir [a versão local](http://localhost:5174/). Contas demonstrativas continuam no arquivo local ignorado `.local/acesso.txt`. Usar o lápis, criar/recuperar um link, marcar uma estrela, reorganizar por teclado e consultar a aparência pelo menu da conta. Nenhuma credencial deve ser enviada ao repositório.

## Checks finais

| Comando             | Resultado                                                                                                          |
| ------------------- | ------------------------------------------------------------------------------------------------------------------ |
| `npm test`          | **46 testes aprovados**, em quatro arquivos, com PostgreSQL isolado real; nove cenários novos da página unificada. |
| `npm run lint`      | Aprovado, sem erros ou avisos.                                                                                     |
| `npm run typecheck` | Aprovado no build final, incluindo front-end, servidor, ferramentas e testes.                                      |
| `npm run build`     | Aprovado para front-end e servidor, sem aviso de tamanho de chunk.                                                 |
| `npm run docs:api`  | OpenAPI atualizado, 70 caminhos.                                                                                   |
| `git diff --check`  | Sem erros.                                                                                                         |

A migração 006 também foi aplicada ao ambiente local existente; o runtime confirmou a preservação dos dados. A confirmação final no navegador manteve o mesmo campo de pesquisa, a URL `/` e as ferramentas recolhidas/inertes após concluir a edição. Nenhum achado crítico ou alto conhecido permanece no escopo revisado. As limitações de homologação acima e a revisão independente continuam pendentes.

## Correção — categorias Geral duplicadas, 01/12/2026

O teste HTTP reproduziu dois grupos “Geral”: a categoria padrão do catálogo e a categoria padrão pessoal. A composição agora usa a categoria padrão pessoal como referência comum, reunindo links e posições anteriores em uma única entrada da lista, dos filtros e do formulário. Categorias empresariais explicitamente personalizadas continuam respeitando seus nomes e destinos.

Referências antigas à categoria padrão empresarial também são resolvidas ao incluir links, evitando criar outra categoria salva. Nenhuma categoria ou link existente foi apagado; não houve migração ou reinicialização da base. O teste novo verifica uma única Geral, conservação dos links, uso do identificador antigo e renomeação da categoria comum sem separar os links novamente.

Validação da correção: **47 testes aprovados em cinco arquivos**, lint, typecheck e build aprovados; diff sem erros. No BrowserOS neo, confirmados um único grupo Geral na edição, uma única opção Geral no formulário e persistência após recarregar. Revisados os aliases, deduplicação da ordem, preservação das categorias personalizadas e escopo por organização. Revisão independente segue pendente; nenhuma publicação remota foi realizada.
