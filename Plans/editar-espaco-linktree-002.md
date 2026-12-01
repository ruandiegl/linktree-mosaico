# Editar o espaço na própria apresentação Linktree

Índice: 002. Data: 30/11/2026. Base: `912317e`. Execução autorizada pelo pedido atual do usuário.

## Direção

Manter a identidade e a coluna de 600 px do plano 001: Work Sans, assinatura original, laranja #F25017, fundo #111116 e superfícies #1B1B23. “Meu espaço” e “Editar meu espaço” usam a mesma apresentação. Ferramentas de edição aparecem junto às faixas, sem dashboard separado.

## Implementação

- Modo de edição com X no topo direito, oscilação discreta, arraste vertical suave, deslocamento dos vizinhos e posição pontilhada. Respeitar movimento reduzido; oferecer teclado e comandos de mover sem arrastar.
- Adicionar/editar link em diálogo curto com nome, descrição, URL, categoria, cor e seletor visual de ícones comuns e marcas. Cores de texto acompanham a cor escolhida para preservar contraste.
- Categorias como subtítulos entre as listas; permitir criar, renomear, reorganizar e remover categorias preservando seus links.
- Busca instantânea sem distinção de acentos em nome, descrição e URL. Filtros por categoria, favorito e origem; ordem manual, recentes e alfabética. Reorganização manual requer a lista sem filtros para evitar alterações de itens ocultos.
- Reutilizar APIs e permissões do próprio espaço. X retira a inclusão do espaço; o link original permanece na biblioteca. Links oficiais recebem somente preferências pessoais.
- Registrar a data da inclusão para ordenar por adição ao espaço. Itens anteriores à migração recebem a data da migração, sem inventar datas históricas.

## Verificação

Fronteiras já autorizadas nos planos anteriores: HTTP com PostgreSQL real e jornadas no BrowserOS neo. Testar novos contratos em ciclos de falha e implementação; preservar as regressões existentes. Conferir mouse, toque emulado, teclado, conflitos de versão, cancelamento do arraste, categorias vazias, busca, filtros e persistência após recarregar. Executar lint, tipos, testes e build; revisar e criar commit local. Sem publicação remota ou deploy nesta tarefa.

Situação: implementado localmente. Verificações e revisão em [docs/DELIVERY.md](../docs/DELIVERY.md).
