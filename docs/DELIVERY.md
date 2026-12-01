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
