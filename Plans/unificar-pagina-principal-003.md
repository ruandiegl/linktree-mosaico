# Unificar a página principal e suavizar a navegação

Índice: **003**. Data: **30/11/2026**. Base analisada: `e578fb3`, branch `feat/centralizador-links`.

Situação: **implementado localmente em 01/12/2026**, após autorização do usuário para executar. Resultados, revisão e limitações em [docs/UNIFIED-HOME-003.md](../docs/UNIFIED-HOME-003.md). Este documento atualiza a direção de navegação dos planos 001 e 002, preservando o histórico e as funcionalidades já implementadas.

## Objetivo

Entregar uma única página de links no formato Linktree. Os links da Mosaico e os links pessoais aparecem na mesma coluna, organizados por categorias. O usuário edita essa própria página pelo lápis do cabeçalho, favorita diretamente nas caixas e encontra a aparência dentro do menu da conta. As mudanças de estado e as navegações restantes recebem transições curtas com GSAP.

## Experiência prevista

### Página única

- A rota `/` passa a ser a entrada principal para visitantes e pessoas autenticadas. Remover as telas separadas de “Links da Mosaico”, “Meu espaço” e “Meus links” da experiência de navegação.
- Sem login, exibir somente os links oficiais aprovados para publicação pública. Com login no portal, compor a seleção inicial de links oficiais daquela organização e as inclusões já salvas pelo usuário, incluindo seus links pessoais.
- Organizar a lista por subtítulos de categoria. Não criar abas, colunas ou blocos obrigatórios chamados “Mosaico” e “Meu espaço”. A origem continua disponível como filtro e como informação de permissão quando necessária.
- Manter pesquisa instantânea, filtros por categoria/origem/favoritos e ordenações existentes. “Favoritos” passa a ser um filtro da página principal, sem outra tela de lista.
- Preservar a coluna de até 600 px, a marca original, Work Sans, laranja `#F25017`, modo claro/escuro e as cores individuais dos links. O tema pessoal, quando houver, aplica-se à página inteira.
- Preservar os links simulados atuais até a substituição pelos canais reais.

### Cabeçalho e menus

| Local                     | Comportamento planejado                                                                                                                                                |
| ------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Esquerda                  | Menu hambúrguer inicialmente fechado, sem os atalhos duplicados de listas e sem “Editar meu espaço”. Manter somente opções úteis e acessos administrativos permitidos. |
| Direita, antes da conta   | Botão com lápis e nome acessível “Editar links”, ocupando o lugar atual do botão de aparência. Durante a edição, indicar o estado ativo e oferecer “Concluir edição”.  |
| Menu da conta autenticada | Identificação, “Minha conta”, “Aparência” e “Sair”. A aparência oferece os modos existentes e acesso à personalização já disponível.                                   |
| Menu da conta sem login   | “Entrar” e a preferência de aparência disponível ao visitante.                                                                                                         |

O lápis sem autenticação abre o diálogo de login. Depois de autenticar no contexto do portal, retomar a intenção de editar na própria página `/`. Contas de gestão técnica mantêm seu contexto e permissões, sem receber um espaço pessoal do portal indevidamente.

### Edição na própria página

1. Clicar no lápis ativa um estado local de edição; não navegar para `/meu-espaco/editar` nem substituir a página por outro componente de lista.
2. Revelar suavemente a barra com **Adicionar link**, **Criar categoria** e uma indicação curta do modo de edição. O botão do cabeçalho permite concluir.
3. As mesmas caixas passam a mostrar X, controles de edição e arraste. Preservar a oscilação discreta, deslocamento suave dos vizinhos, área pontilhada de destino e alternativa por teclado.
4. “Adicionar link” reutiliza o modal com nome, descrição, URL, categoria, cor e seletor de ícones comuns e de marcas. A edição dos links existentes permanece disponível nesse contexto.
5. Concluir oculta as ferramentas com animação breve e retorna à leitura, mantendo posição da página, busca, filtros, categorias e ordem. As alterações continuam sendo persistidas por operação; “Concluir” encerra o modo, sem criar um segundo mecanismo de salvar tudo.

Enquanto houver uma operação de gravação, mostrar seu estado. Falhas preservam os dados digitados e oferecem nova tentativa. Conflitos de versão exigem atualização dos dados, sem sobrescrever silenciosamente a alteração de outra sessão.

### Favoritos nas caixas

- Mostrar uma estrela clicável em cada caixa, inclusive fora da edição. Estado vazio significa não favorito; preenchido significa favorito.
- Favoritar/desfavoritar atualiza a interface e persiste a preferência por usuário, sem abrir o endereço, iniciar arraste ou mover o link de categoria.
- A estrela é um botão independente do elemento de navegação do link, com `aria-pressed`, nome acessível e alvo de toque de pelo menos 44 px. Reservar espaço também para o X no modo de edição.
- Sem login, a estrela solicita autenticação. Depois do login, retomar a ação somente se o link continuar disponível para aquela conta.
- Exibir retorno de falha e restaurar o estado anterior se a gravação não concluir. Impedir requisições concorrentes contraditórias para a mesma estrela.

## Contrato dos dados e preservação

A unificação visual não altera quem pode acessar cada link. O conteúdo pessoal e os links internos continuam protegidos pela autenticação e pela organização do usuário.

### Leitura unificada

- Criar uma projeção autenticada de leitura em `GET /me/home`, compondo a seleção inicial do catálogo permitido, inclusões pessoais e preferências. Manter `GET /public/home` com contrato público mínimo, acrescentando somente as categorias que contenham links publicados.
- A resposta autenticada deve trazer categorias, ordem, origem, identificador canônico, identificação da inclusão quando existente, favorito, apresentação efetiva, permissões e versões necessárias às operações. O front-end não precisa montar duas páginas nem consultar dados de outra organização.
- Usar chaves estáveis por origem e ID. Um link oficial já incluído pelo usuário aparece uma única vez, com as preferências pessoais existentes. Não deduplicar por título ou URL, pois links distintos podem compartilhar esses valores.
- Categorias pessoais existentes conservam suas inclusões e ordem. Links oficiais ainda sem personalização usam a categoria do catálogo. Categorias com o mesmo nome não devem ser mescladas automaticamente: seus identificadores e permissões podem ser diferentes.
- Remover do resultado links e categorias arquivados conforme as regras atuais, preservando o histórico necessário no armazenamento.

### Preferências e migração

- Reaproveitar as inclusões e operações existentes. Preparar uma migração aditiva para representar, quando necessário, preferências pessoais de links oficiais projetados, incluindo ocultação e posição/categoria personalizada.
- A leitura não pode criar inclusões automaticamente. Favoritar um link oficial ainda sem inclusão deve gravar a preferência de forma atômica, sem duplicá-lo ou mudar sua posição. Definir e testar esse caminho considerando o limite atual de 500 inclusões; a simples exibição do catálogo não deve consumir esse limite.
- O X retira o link da apresentação daquele usuário, sem apagar o link oficial ou alterar a página de outros usuários. Registrar a ocultação de um link oficial projetado para que ele não reapareça após recarregar.
- Preservar favoritos, cores, rótulos, categorias, ordem e versões já salvos. A ausência de uma inclusão antiga não informa se houve remoção intencional; não inventar esse histórico nem reincluir em massa os links pessoais ausentes do espaço atual.
- Como “Meus links” deixa de ser uma página, oferecer no próprio modal “Adicionar link” uma opção **Links salvos**, permitindo reincluir links pessoais já existentes sem criar cópias. Disponibilizar também links oficiais permitidos que não estejam na seleção inicial, dentro desse mesmo fluxo.
- Reordenar a projeção completa com validação de versão e transação. Preservar referências ocultas/inativas fora da lista visível. Manter o bloqueio de arraste sob filtros/ordenação automática para não salvar uma ordem parcial.
- Usuários comuns editam suas preferências e seus próprios links. Alterações globais no catálogo, publicação e gestão de membros continuam sujeitas aos papéis e fluxos administrativos existentes.
- Separar caches por conta e organização. Logout, expiração de sessão e troca de conta removem imediatamente os dados privados da interface e do cache.

O desenho físico da migração deve ser fechado na primeira etapa da implementação, após conferir as operações de inclusão, ocultação e ordenação em conjunto. A migração deve preservar os dados existentes; não usar reset, reseed ou exclusão da base como solução para a unificação.

## Transições com GSAP em React

Aplicar a skill [gsap-react](C:/Users/Rv22/.agents/skills/gsap-react/SKILL.md). As dependências `gsap` e `@gsap/react` ainda não estão instaladas; adicioná-las durante a implementação e registrar o lockfile, verificando compatibilidade com a versão de React do projeto.

### Entrada e saída da edição

- Manter a página e os cartões montados. Hoje o modo depende da rota e participa da chave de `PersonalHome`; retirar essa causa de remontagem.
- Compartilhar o estado de edição entre cabeçalho e conteúdo. As chaves dos cartões permanecem iguais nos modos de leitura e edição.
- Animar o aparecimento das ferramentas e a acomodação do espaço com opacidade e deslocamentos pequenos, usando como referência 180–240 ms. Não apagar toda a lista ou disparar uma animação por cartão a cada busca, favorito ou atualização dos dados.
- No acionamento repetido, interromper/reverter a transição anterior e atender à intenção mais recente, sem deixar botões invisíveis focáveis ou cartões presos entre estados.

### Navegação entre as páginas restantes

- Aplicar uma transição ao conteúdo das rotas reais que continuarem existindo, como conta e aparência, preservando o cabeçalho/rodapé do layout correspondente.
- Manter o conteúdo de saída montado durante a saída, e iniciar a entrada quando o novo conteúdo estiver pronto. Usar uma saída de aproximadamente 100–140 ms e entrada de 180–240 ms, sem atrasos artificiais de rede.
- Reposicionar os limites de `Suspense` para que o carregamento de uma página não substitua todo o layout por uma tela genérica. Prever estado de carregamento e erro dentro da região de conteúdo.
- Tratar voltar/avançar do navegador e navegações rápidas sem mostrar páginas antigas fora de ordem. Gerenciar o foco da nova página e restaurar a rolagem conforme o tipo de navegação.
- Logout e perda de autorização removem conteúdo privado imediatamente; não aguardar a animação de saída para ocultá-lo.

### Integração e acessibilidade

- Registrar `useGSAP` com `gsap.registerPlugin(useGSAP)`, utilizar refs e `scope` por componente, e aplicar `revertOnUpdate` quando as dependências da transição mudarem.
- Envolver os callbacks que criarem animações após o hook com `contextSafe`. Cancelar callbacks/listeners/timelines pendentes no descarte e verificar se o destino ainda está montado, inclusive em Strict Mode.
- Preservar a responsabilidade do dnd-kit pelos transforms do arraste. GSAP atua em wrappers ou ferramentas distintos; não disputar o mesmo transform com o arraste ou a oscilação das caixas.
- Respeitar `prefers-reduced-motion`, inclusive mudanças dessa preferência durante o uso: eliminar oscilação e deslocamentos, concluir transições imediatamente e manter todas as operações disponíveis.
- Não animar o foco ou interromper a digitação. Diálogos e menus mantêm o gerenciamento de foco dos componentes shadcn/Radix.

## Compatibilidade de rotas

| Endereço anterior                                     | Comportamento após a alteração                                                                                                                              |
| ----------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `/meu-espaco`, `/meus-links`, `/empresa`              | Redirecionar para `/`, sem manter outra lista independente.                                                                                                 |
| `/meu-espaco/editar`                                  | Redirecionar para `/` e solicitar o modo de edição, após autenticação quando necessária. É compatibilidade para atalhos antigos; o lápis não usa essa rota. |
| `/favoritos`                                          | Abrir `/` com filtro de favoritos ativo, respeitando autenticação.                                                                                          |
| Atalhos legados em `/app/*`                           | Atualizar os destinos para os mesmos comportamentos, evitando cadeias e ciclos de redirecionamento.                                                         |
| `/aparencia`, `/minha-conta`, `/admin/*`, `/gestao/*` | Preservar as funcionalidades e permissões aplicáveis; aparência passa a ser acessada pelo menu da conta.                                                    |

## Pontos principais de alteração

- `src/App.tsx`: rotas, compatibilidade dos endereços e limites de carregamento/transição.
- `src/pages/simple.tsx` e `src/pages/personal-space.tsx`: composição da página única, cabeçalho, menus e estado de edição compartilhado.
- `src/components/link-tile.tsx` e componentes do espaço: estrela, ferramentas e preservação dos diálogos, filtros e arraste existentes.
- `server/home.ts`, operações de dashboard/domínio, contratos em `src/lib` e schema/migrações em `prisma`: projeção unificada e persistência segura.
- `tests/api.test.ts`, documentação de API/entrega e arquivos de dependências: regressões, novos contratos e integração do GSAP.

## Etapas de execução

1. **Contrato e preservação:** conferir schema, limites e dados existentes; fechar a projeção unificada e a migração aditiva. Escrever primeiro os testes HTTP dos novos comportamentos, seguindo os ciclos da skill TDD.
2. **Dados e API:** implementar leitura pública/autenticada, preferências, favoritos sem inclusão prévia e operações de ordem/ocultação. Atualizar contratos TypeScript e OpenAPI; validar a migração com dados representativos.
3. **Página e navegação:** compor a lista única, remover entradas duplicadas, implementar compatibilidade de rotas e compartilhar o estado de edição entre o cabeçalho e a página. Reaproveitar os componentes e diálogos shadcn existentes.
4. **Interações:** adicionar estrela acessível, migrar aparência para a conta e manter criação/edição de links, categorias, busca, filtros e arraste na própria página. Aplicar frontend-design e ui-ux-pro-max preservando a identidade Mosaico.
5. **Movimento:** instalar GSAP e integrar `useGSAP`, transições locais e de rotas, carregamento, cancelamento e movimento reduzido.
6. **Verificação e entrega local:** executar os checks abaixo, revisar o diff, corrigir regressões, atualizar a documentação de entrega e criar commits coesos na branch da tarefa.

## Critérios de aceite e verificação

Os itens abaixo compõem o aceite planejado. A execução e as evidências, incluindo verificações indisponíveis, estão registradas em [docs/UNIFIED-HOME-003.md](../docs/UNIFIED-HOME-003.md).

- [x] Autenticado, acessar `/` e encontrar links oficiais e pessoais na mesma apresentação por categorias, sem duplicatas nem perda de preferências.
- [x] Visitante acessar a mesma entrada e receber somente dados públicos; outra organização/conta não receber dados pessoais alheios.
- [x] Acionar o lápis, adicionar/editar um link e concluir sem alterar a URL, remontar a lista ou perder rolagem, busca e filtros.
- [x] Cabeçalho mostrar lápis e conta; aparência funcionar pelo menu da conta, também para visitantes. Hambúrguer não conter edição nem listas duplicadas.
- [x] Favoritar/desfavoritar pela estrela fora da edição, por mouse, toque e teclado; persistir após recarregar e refletir no filtro de favoritos, sem abrir a URL ou mudar a posição do link.
- [x] Favoritar link oficial sem inclusão prévia e ocultá-lo pelo X sem duplicatas, efeitos globais ou reaparecimento após recarregar.
- [x] Reutilizar links pessoais salvos sem a antiga tela “Meus links”, preservando os registros e evitando cópias.
- [x] Criar, renomear e reordenar categorias; manter cores, ícones, X, arraste, teclado, cancelamento e destino pontilhado.
- [x] Testar falha de gravação, conflito de versões, limite de inclusões e remoção/arquivamento de link enquanto a página estiver aberta.
- [x] Validar as rotas antigas, voltar/avançar, login com intenção pendente, logout e sessão expirada, sem exposição transitória de conteúdo privado.
- [ ] Verificar transições em alternância rápida, carregamento lento e navegação interrompida; ausência de piscadas, sobreposição clicável e animações duplicadas em Strict Mode.
- [x] Validar desktop e viewport móvel no BrowserOS neo, além de navegação por teclado, contraste, foco e movimento reduzido. Registrar limitações de dispositivos/navegadores não testados.

Na implementação, executar `npm run lint`, `npm run typecheck`, `npm test` e `npm run build`. Os testes de API devem usar PostgreSQL real, preservar a suíte existente e acrescentar cenários de composição, isolamento, permissões, persistência, migração e concorrência. Usar as jornadas no BrowserOS neo para verificar a interface e as animações; não criar testes que apenas reproduzam detalhes internos do GSAP.

## Riscos e entrega

- **Perda de dados ou reaparecimento de links removidos:** mitigados por migração aditiva, ausência de reinclusão automática em massa e testes com preferências anteriores.
- **Duplicação e mudança inesperada de categoria ao favoritar:** mitigadas por identidade canônica estável, composição determinística e gravações atômicas.
- **Regressões no arraste e travamento entre estados:** mitigados por separar os alvos de animação, cancelar transições antigas e testar teclado/toque/movimento reduzido.
- **Vazamento ao trocar de sessão:** mitigado por validação no servidor, cache por usuário e descarte imediato do conteúdo privado.

Reutilizar a branch adequada `feat/centralizador-links`, preservando o trabalho existente. No estado analisado, não há remoto configurado; não é possível confirmar uma linha publicada ou gerar PR/Preview. A implementação futura deve registrar commits, checks, revisão técnica e limitações. Publicação remota, PR, merge e deploy seguem o fluxo Git do projeto e a autorização correspondente; a revisão independente continua necessária antes de qualquer merge.
