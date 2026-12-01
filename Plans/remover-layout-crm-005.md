# Remover o layout de CRM — 005

## Objetivo

Aplicar a mesma apresentação Linktree da página principal a Pessoas, Catálogo, Organização, Auditoria e gestão técnica. A referência é a página Mosaico já aprovada; o pedido de eliminar o CRM substitui a decisão anterior de manter um console com barra lateral.

## Composição

- Uma coluna de até 600 px, margem lateral de 20 px, Work Sans e identidade Mosaico: laranja `#F25017`, fundo escuro `#111116`, superfície `#1B1B23`, texto `#FFFFFF`, apoio `#B9BAC7` e fundo claro `#FAFAFA`.
- Reutilizar SimpleShell, conta, aparência, rodapé e menu hambúrguer fechado. Marca centralizada, título curto e ações da página. Nenhuma barra lateral fixa, data no topo, grade de dashboard ou tabela administrativa.
- Pessoas e convites em faixas Item do shadcn, com ações individuais em DropdownMenu. Catálogo reutiliza LinkTile em lista vertical, separado por categorias. Auditoria apresenta eventos cronológicos e detalhes expansíveis. Organização mantém formulários em uma coluna e seções simples.
- Manter GSAP para navegação com saída de 120 ms e entrada de 220 ms; movimento reduzido sem animação. Diálogos existentes preservam título, foco e teclado.

## Implementação

1. Unificar as rotas no SimpleShell sem alterar URLs, guardas de autorização ou contexto técnico/portal. Remover o componente Shell antigo.
2. Completar o menu por papel, incluindo Organização, Auditoria e caminhos técnicos; fechamento ao navegar e retorno à página inicial.
3. Substituir tabelas e grade por listas e menus. Preservar criação, redefinição de senha, convites, papéis, publicação, arquivamento, restauração, categorias, ordem, edição da organização e auditoria.
4. Conferir diff, lint, typecheck/build, suíte HTTP/PostgreSQL existente e fluxos no BrowserOS neo. Não criar testes que apenas reproduzam marcação ou CSS.
5. Revisar contra main e o incremento publicado `00ce13f`, publicar na branch existente e atualizar PR draft. Acompanhar checks e deploy Railway sem merge ou promoção de ambiente.

## Critérios de aceite

- As telas citadas abrem com coluna central e menu fechado em desktop e celular, sem aparência de CRM.
- Todas as ações existentes continuam alcançáveis; membro/editor não recebem poderes administrativos novos.
- Nenhuma migração, mudança de conta, variável de ambiente ou conteúdo dos usuários.
- Navegação, pesquisa administrativa, menus, diálogos e estados de erro permanecem utilizáveis com teclado e textos longos.

## Situação

Implementado e validado localmente. Lint, build/typecheck e 60 testes de integração em Docker aprovados. Navegação, menus, formulários, temas e restrições de acesso conferidos no BrowserOS neo em desktop. Detalhes em docs/DESIGN.md; entrega remota e checks registrados no PR #1. Ensaio em aparelho móvel e leitor de tela não realizado.
