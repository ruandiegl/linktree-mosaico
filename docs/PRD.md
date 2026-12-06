> Atualização de execução em 30/11/2026: a apresentação e a navegação deste PRD foram substituídas pelo [plano 001](../Plans/simplificar-linktree-001.md), por orientação posterior do usuário. A página institucional admite visitantes e expõe somente links explicitamente publicados; o catálogo existente continua privado por padrão. O texto original abaixo foi preservado como referência.

> Atualização de 03/12/2026: por solicitação posterior, a troca da própria senha está disponível em Minha conta, conforme [Troca da própria senha](SELF-PASSWORD.md). Essa decisão substitui as restrições antigas de troca assistida nas seções abaixo.

# PRD do Centralizador de Links da Empresa

Versão 1.1 · 30 de novembro de 2026 · Proposta para desenvolvimento

O Centralizador de Links será o ponto de entrada dos colaboradores para os sites, sistemas e recursos da empresa. A aplicação reunirá um catálogo oficial, administrado pela organização, e um painel individual no qual cada pessoa poderá salvar favoritos, adicionar links próprios, criar grupos, mudar a ordem e personalizar a aparência.

A experiência terá a simplicidade de uma página de links como a do balta.io, ampliada para uso interno com autenticação, administração e preferências persistidas por usuário. A stack definida é React e TypeScript no frontend, Node.js com Express e TypeScript no backend, PostgreSQL e Prisma. O nome do produto e a identidade visual final serão definidos pela empresa.

## 1 Contexto e resultado esperado

Hoje, os endereços úteis de uma empresa podem ficar espalhados em favoritos do navegador, mensagens e documentos. Isso dificulta encontrar o endereço correto, descobrir ferramentas disponíveis e manter atalhos atualizados quando um sistema muda.

O produto deve permitir que um colaborador encontre e abra um recurso com poucos passos e organize seu próprio ambiente sem alterar a organização dos demais. Para quem administra o catálogo, deve existir um único local para cadastrar, atualizar, destacar e retirar links oficiais.

Exemplo do resultado esperado: a empresa cadastra Webmail, Trello, Site institucional, Portal de RH e Documentação. Ana organiza Webmail e Trello no grupo “Rotina”, adiciona o link de uma documentação própria e escolhe cartões azuis. Bruno mantém outra ordem e outro tema. Quando a empresa atualiza o endereço do Trello oficial, os dois passam a receber o novo endereço sem perder suas preferências.

## 2 Origem dos requisitos e premissas

### 2.1 Requisitos confirmados pelo pedido

| ID | Requisito confirmado |
| --- | --- |
| U01 | Centralizar links dos sites e recursos gerenciados pela empresa, incluindo email e Trello. |
| U02 | Usar a página de links do balta.io como referência de experiência. |
| U03 | Permitir ampla personalização da aplicação e dos links. |
| U04 | Ter contas individuais para os colaboradores. |
| U05 | Permitir favoritos, organização individual, cores e links próprios. |
| U06 | Desenvolver com React, TypeScript, Node.js, Express, PostgreSQL e Prisma. |
| U07 | Instalar e utilizar as skills fornecidas no ZIP na elaboração do trabalho. |
| U08 | Usar autenticação JWT com tokens em cookies. |
| U09 | Incluir aviso, aceite e gerenciamento das preferências de cookies. |
| U10 | Incluir painel técnico para credenciais globais; atualização de 01/12/2026 permite criação e redefinição administrativas para contas comuns da própria organização conforme ADMIN-USERS.md. |

### 2.2 Decisões propostas para tornar o MVP implementável

| Decisão | Definição inicial | Motivo |
| --- | --- | --- |
| Público | Conteúdo corporativo e pessoal exige login; login, ajuda de acesso e política de cookies são públicos. | O uso informado é interno, com informação de privacidade acessível antes do acesso. |
| Empresa | Uma organização ativa na primeira implantação. | Atende à necessidade atual; os dados terão organização explícita. |
| Entrada | Cadastro por convite; sem inscrição pública. | A empresa controla quem participa. |
| Login | Email e senha com JWT em cookies no MVP; credenciais globais administradas pelos programadores e contas comuns também pelo administrativo da organização. | Decisão atualizada pelo usuário em 01/12/2026. |
| Visibilidade | Links oficiais para todos os membros ativos; links pessoais privados. | Evita ambiguidade sobre propriedade e compartilhamento. |
| Permissões | Proprietário, administrador, editor e membro. | Separa operação do catálogo e administração de contas. |
| Personalização | Editor visual com opções validadas e prévia. | Permite flexibilidade com acessibilidade e manutenção. |
| Integração | Atalhos para os serviços no MVP. | Exibir um link do Trello não exige ler quadros ou tarefas. |
| Idioma | Português do Brasil. | Idioma do público informado; internacionalização fica preparada. |
| Plataformas | Web responsiva para computador, tablet e celular. | Permite acesso pelo navegador sem aplicativo separado. |
| Administração técnica | Painel global exclusivo para programadores, separado da administração da organização. | Contas protegidas sob gestão técnica; contas comuns da própria organização também gerenciadas por proprietário/administrador. |
| Cookies | Aviso de uso, registro da escolha e preferências acessíveis antes e depois do login. | Requisito confirmado; opcionais permanecem desativados sem aceite. |

As escolhas de JWT em cookies, aviso de cookies e administração de senhas pelos programadores foram confirmadas pelo usuário. As demais definições desta tabela continuam sendo propostas de produto. As pendências da seção 21 podem alterá-las antes da implementação.

### 2.3 Análise da referência

A página pública [Links do balta.io](https://balta.io/links) foi inspecionada no navegador em 30 de novembro de 2026. Foram observados cabeçalho com identidade e descrição, atalhos de redes sociais, cartões com título e texto complementar, cartões destacados, agrupamentos como “Confira também” e “Vem fazer parte”, alternância funcional entre tema claro e escuro e um seletor de idiomas.

O padrão a aproveitar é a hierarquia simples: identidade, links principais e grupos complementares. Busca, contas individuais, favoritos, administração e permissões são requisitos deste produto. A aparência final usará a identidade da empresa. Parte das imagens e dos ícones da referência não renderizou nesta sessão; por isso, a referência sustenta a estrutura e as interações observadas, sem especificar seus valores exatos de tipografia ou medidas. A inspeção foi feita em viewport de computador; o comportamento móvel será definido e validado no produto próprio.

## 3 Objetivos e métricas

Os valores abaixo são metas iniciais de validação, sem uma medição anterior da empresa. O piloto deve estabelecer a linha de base.

| Objetivo | Indicador e meta inicial | Como verificar |
| --- | --- | --- |
| Encontrar recursos com rapidez | Pelo menos 90% das pessoas do piloto encontram um dos dez recursos mais usados em até 10 segundos. | Teste de tarefas com 5 a 10 colaboradores. |
| Abrir os favoritos facilmente | Um clique para abrir um favorito já visível após o login. | Validação do fluxo em desktop e celular. |
| Ter um catálogo confiável | 100% dos links oficiais do lançamento com responsável definido e endereço revisado. | Checklist do catálogo inicial. |
| Sustentar uso recorrente | Pelo menos 70% dos convidados ativos usam o portal semanalmente após quatro semanas. | Usuários ativos na semana sobre membros ativos convidados. |
| Viabilizar personalização | Pelo menos 80% dos participantes conseguem favoritar, mover e recolorir um cartão sem ajuda. | Teste de usabilidade. |
| Evitar vazamento entre contas | Nenhum acesso indevido nos cenários de isolamento e autorização. | Testes de API com dois usuários e duas organizações de teste. |

Cliques nos links pessoais e seus destinos não serão coletados como telemetria de produto. Os indicadores do piloto usarão contagens agregadas de sessões e testes de tarefas. Eventual analytics por cookie opcional só poderá iniciar após aceite específico, sem registrar conteúdo privado do painel.

## 4 Pessoas e permissões

### 4.1 Perfis de uso

- **Colaborador:** abre sistemas diariamente, usa busca, mantém favoritos e organiza links próprios.

- **Editor do catálogo:** mantém os endereços oficiais, suas categorias, tags, descrições e destaques.

- **Administrador:** gerencia convites, membros, identidade visual e configurações da organização.

- **Proprietário:** responsável inicial pela organização, pela continuidade administrativa e pela transferência dessa responsabilidade.

Cada membro tem um papel por organização. Administrador e proprietário acumulam as permissões do editor. Todos os papéis têm um painel pessoal privado.

### 4.2 Matriz de autorização

| Ação | Membro | Editor | Administrador | Proprietário |
| --- | --- | --- | --- | --- |
| Consultar catálogo oficial | Sim | Sim | Sim | Sim |
| Gerenciar o próprio painel, favoritos e links | Sim | Sim | Sim | Sim |
| Ler ou editar links pessoais de outra pessoa pela aplicação | Não | Não | Não | Não |
| Criar, editar, arquivar e restaurar links e grupos oficiais | Não | Sim | Sim | Sim |
| Alterar tema e identidade globais | Não | Não | Sim | Sim |
| Convidar membros e atribuir papel de membro ou editor | Não | Não | Sim | Sim |
| Suspender membros ou editores | Não | Não | Sim | Sim |
| Promover, rebaixar ou suspender administradores | Não | Não | Não | Sim |
| Consultar auditoria administrativa | Não | Não | Sim | Sim |
| Transferir propriedade | Não | Não | Não | Sim |
| Alterar o próprio papel ou se promover | Não | Não | Não | Não |
| Criar contas e redefinir senhas de colaboradores/editores da organização | Não | Não | Sim | Sim |
| Criar administradores e redefinir suas senhas | Não | Não | Não | Sim |
| Acessar painel técnico ou conceder papel de programador | Não | Não | Não | Não |

O proprietário pode transferir a função para um administrador ativo, com reautenticação e confirmação. A operação é atômica: o destinatário se torna proprietário e o anterior se torna administrador. Nunca pode existir uma organização sem proprietário ativo. Nenhum administrador pode suspender o proprietário.

Privacidade na aplicação significa ausência de acesso administrativo aos painéis pessoais pelos endpoints e pela interface. Operadores autorizados da infraestrutura podem ter acesso técnico ao banco; essa responsabilidade deve ser tratada na política interna de acesso e auditoria.

### 4.3 Administração técnica dos programadores

O papel global `DEVELOPER_ADMIN` será exclusivo da equipe de programadores que administra a aplicação. Ele é independente de proprietário, administrador, editor ou membro da empresa. Atualização solicitada em 01/12/2026: proprietários e administradores também podem criar usuários e redefinir senhas comuns da própria organização, conforme [ADMIN-USERS.md](ADMIN-USERS.md). Contas técnicas, de proprietários e vinculadas a múltiplas organizações continuam sob gestão técnica; ninguém redefine a própria senha pelo administrativo da empresa.

O painel técnico permite provisionar contas locais, definir e redefinir senhas, revogar sessões, suspender acessos técnicos, consultar eventos de segurança e manter o texto e a versão da política de cookies. Toda ação exige autorização no servidor; alterações de senha e outras ações sensíveis exigem reautenticação recente, motivo e confirmação do usuário alvo.

A atribuição e a remoção do papel de programador seguem procedimento restrito de operação, fora das telas administrativas comuns. O sistema impede desativar o último programador ativo. Esse papel não concede consulta aos links e painéis pessoais nem entrada automática no portal como outra pessoa. Não haverá impersonação nem consulta de senhas atuais.

## 5 Escopo de entrega

### 5.1 MVP obrigatório

- Login com JWT em cookies, convites, acesso assistido pelos programadores e gestão de sessões.

- Catálogo oficial com grupos, tags, busca, destaques, criação, edição e arquivamento.

- Contas individuais e papéis da matriz de permissões.

- Painel individual com links oficiais selecionados, links pessoais, favoritos e grupos próprios.

- Reordenação de cartões e grupos por arrastar e soltar e por controles acessíveis de movimentação.

- Personalização global e pessoal de cores, temas, cartões, ícones e disposição.

- Persistência entre sessões e dispositivos; controle de alterações concorrentes.

- Interface responsiva, acessível e em português.

- Auditoria administrativa, cópias de segurança e operação básica monitorada.

- Painel técnico dos programadores para provisionamento de contas, definição/troca de senhas, revogação de sessões e auditoria de segurança.

- Aviso de cookies, política pública, registro de aceite/preferências e retirada de consentimento para categorias opcionais.

### 5.2 Evolução prioritária

| Funcionalidade | Condição para entrar |
| --- | --- |
| Login por Microsoft Entra ID ou Google Workspace usando OIDC | Confirmar o provedor corporativo; antecipar para o MVP se obrigatório pela empresa. |
| Grupos de acesso por departamento | Existirem recursos que não devem aparecer para toda a organização. |
| Importar e exportar links em CSV ou JSON | Validar volume real de migração e privacidade dos arquivos. |
| Sugestão de link oficial e aviso de link desatualizado | Definir responsáveis pelo atendimento. |
| Templates de painel por função | Existirem padrões de onboarding por equipe. |
| Histórico e restauração de versões do catálogo | A frequência de edição justificar a complexidade. |
| Indicadores agregados de links oficiais mais usados | Aprovar a finalidade e a retenção da medição. |
| Instalação como PWA | Haver demanda para atalho de aplicação no dispositivo. |

### 5.3 Possibilidades posteriores

Múltiplas organizações, múltiplos painéis por pessoa, compartilhamento explícito de coleções pessoais, publicação de uma página externa separada, biblioteca de temas, integrações autenticadas com Trello e email, notificações e verificação automática de disponibilidade dos destinos.

### 5.4 Fora do escopo inicial

O produto não armazenará senhas dos sistemas de destino, não funcionará como gerenciador de credenciais e não lerá caixas de email, quadros do Trello ou arquivos externos. Não haverá cobrança, marketplace, aplicativo nativo, acesso anônimo, sincronização com favoritos do navegador, edição de HTML/CSS/JavaScript nem modo offline com dados corporativos persistidos.

## 6 Estrutura de navegação e telas

| Tela | Rota sugerida | Conteúdo e comportamento |
| --- | --- | --- |
| S01 Login | `/entrar` | Email, senha, mostrar senha, aviso de cookies e ajuda para contatar os programadores. Redirecionamento seguro para a rota interna solicitada. |
| S02 Aceitar convite | `/convite` | Validação do convite, nome e autenticação com senha já provisionada pelos programadores. Estado de acesso em preparação quando faltar provisionamento. |
| S03 Ajuda para acesso | `/ajuda-acesso` | Instruções e contato corporativo dos programadores. Não há formulário de redefinição autônoma de senha. |
| S04 Meu painel | `/app` | Busca, favoritos, grupos, links próprios, layout, personalização e entrada no modo de edição. |
| S05 Catálogo da empresa | `/app/empresa` | Identidade corporativa, destaques, grupos oficiais, filtros e ações de adicionar ao painel ou favoritar. |
| S06 Meus links | `/app/meus-links` | Biblioteca privada de links próprios, incluindo os removidos do painel e os arquivados. |
| S07 Aparência | `/app/aparencia` | Tema pessoal, cartões, fundo, prévia e restauração de padrões. |
| S08 Conta e sessões | `/app/conta` | Nome, sessões ativas, encerrar outras sessões, contato para troca de senha e preferências de cookies. |
| S09 Catálogo administrativo | `/admin/catalogo` | Links, grupos, tags, destaques, busca, filtros por estado e edição. |
| S10 Membros | `/admin/membros` | Convites, status de contas e ações permitidas pelo papel atual. |
| S11 Organização | `/admin/organizacao` | Nome, logo, tema global, domínios de email autorizados e exceções de destinos internos. |
| S12 Auditoria | `/admin/auditoria` | Filtros por ator, período, ação e objeto administrativo. |
| S13 Painel técnico | `/gestao` | Visão dos acessos e contas locais, sessões e pendências de provisionamento; exclusivo dos programadores. |
| S14 Credenciais | `/gestao/usuarios/:id/credenciais` | Definição inicial e troca de senha pelo programador, com identificação do alvo, motivo e confirmação. |
| S15 Segurança técnica | `/gestao/seguranca` | Auditoria técnica, sessões e publicação de versões da política de cookies, sem exibir tokens ou segredos. |
| S16 Política e preferências de cookies | `/privacidade/cookies` | Página pública com finalidades, duração, categorias e acesso às preferências. Também disponível no rodapé. |

Os formulários de link e grupo podem ser painéis laterais no computador e telas ou diálogos adaptados no celular. Todas as telas de dados terão estados de carregamento, vazio, erro com nova tentativa, sessão expirada e acesso insuficiente. Rotas inexistentes apresentarão uma página 404 com retorno ao portal.

## 7 Jornadas principais

### F01 Entrar na empresa

Administrador cria um convite para um email autorizado. O programador provisiona a conta local e define sua senha inicial pelo painel técnico. O destinatário abre S02, valida o convite e autentica com a credencial já provisionada; o aceite confirma a posse daquele email e cria a associação à organização. S02 nunca define ou substitui senha. Se o provisionamento estiver pendente, a tela orienta contatar a equipe técnica. O colaborador chega a S04 após a ativação. Convites expirados, revogados ou já consumidos não criam nova associação.

### F02 Encontrar e abrir um recurso oficial

Em S05, o colaborador navega pelos grupos ou pesquisa “email”, “Trello” ou uma tag. O cartão mostra nome, descrição, ícone e domínio ou destinatário. O clique abre o endereço em nova aba por padrão. Favoritar e abrir são ações distintas; clicar na estrela não abre o destino. O destino mantém sua própria autenticação.

### F03 Montar o painel pessoal

Em S05, o colaborador adiciona um link oficial ao painel e escolhe um grupo. Em S04, ativa o modo de edição, move os cartões e cria seus grupos. Pode favoritar e mudar o estilo de cada cartão. A ordem fica salva no servidor e reaparece em outro navegador após o login.

### F04 Adicionar um link próprio

Em S04 ou S06, o colaborador informa título e endereço, escolhe ícone, cor, tags pessoais e grupo. O formulário valida os dados e salva o link e sua inclusão no painel em uma única transação quando essa opção está selecionada. O link aparece identificado como pessoal apenas para seu criador.

### F05 Atualizar o catálogo

Editor abre S09, cadastra ou altera um link, confere sua prévia e salva. Links novos aparecem imediatamente no catálogo após uma consulta atualizada. Links já selecionados nos painéis continuam apontando para o registro oficial, preservando favoritos e estilos individuais. Arquivar retira o registro dos resultados e painéis ativos, sem apagar preferências que podem voltar em uma restauração.

### F06 Personalizar a aparência

Administrador define a identidade global em S11. Cada pessoa pode usar os padrões ou criar uma aparência individual em S07. A prévia não altera outros usuários. Salvar aplica a mudança; cancelar descarta a prévia. “Restaurar padrão” informa se a ação afeta o cartão, o tema ou todo o painel.

### F07 Desativar um colaborador

Administrador autorizado suspende a associação em S10. As sessões daquela organização são revogadas na mesma transação. As próximas chamadas à API retornam acesso negado; os dados pessoais entram na política de retenção. O catálogo oficial criado por essa pessoa continua pertencendo à organização.

### F08 Definir ou trocar uma senha pelo painel técnico

O colaborador solicita apoio pelo canal corporativo exibido em S03. O programador confirma a identidade da pessoa pelo procedimento interno, abre S13, seleciona a conta e entra em S14. Após reautenticação, informa o motivo, gera ou define uma nova senha e confirma o alvo. A API salva apenas o hash, incrementa a versão das credenciais, revoga todas as sessões da conta e registra a ação sem o segredo. A nova senha gerada é exibida uma única vez e entregue pelo canal seguro acordado. O usuário volta a entrar com a credencial recebida; não é exigida troca autônoma no próximo login.

### F09 Informar e registrar cookies

Na primeira visita, o usuário recebe o aviso de cookies e pode ler S16. Enquanto existirem apenas cookies necessários, o botão “Entendi e continuar” registra a ciência. Se forem habilitadas categorias opcionais, o aviso oferece “Aceitar todos”, “Somente necessários” e “Personalizar”, com opções de recusa igualmente acessíveis. O registro inclui versão da política e instante da escolha. As preferências podem ser revistas pelo rodapé ou S08; recusar opcionais mantém o acesso ao portal.

## 8 Requisitos funcionais e aceite

| ID | Requisito | Critério de aceite principal |
| --- | --- | --- |
| RF01 | Autenticação privada com JWT | Uma requisição sem JWT válido e sessão ativa não recebe catálogo, painel, arquivos privados ou membros. |
| RF02 | Convites controlados | Somente papéis autorizados convidam; token expira em 72 horas e aceita uma única vez. |
| RF03 | Troca de senha assistida | Somente programadores autorizados definem ou redefinem senhas pelo painel técnico; o colaborador recebe orientação para o canal de suporte. |
| RF04 | Gerenciar sessões | Usuário pode sair, listar suas sessões e encerrar outras; senha redefinida revoga todas. |
| RF05 | Catálogo oficial | Editor pode criar, alterar, arquivar e restaurar links, sem operar dados privados de membros. |
| RF06 | Grupos e tags oficiais | Link pertence a um grupo oficial e pode ter várias tags; grupo não pode ser arquivado com links ativos sem realocação. |
| RF07 | Busca e filtros | Busca considera título, descrição, tags e host; filtros por grupo e destaque podem ser combinados. |
| RF08 | Favoritos | Favoritar repetidamente o mesmo recurso não cria duplicatas; estado persiste após novo login. |
| RF09 | Links pessoais | Membro cria, edita, arquiva e restaura apenas seus próprios registros. |
| RF10 | Grupos pessoais | Membro cria, renomeia, recolhe, ordena e remove grupos sem afetar os demais. |
| RF11 | Ordenação | Ordem de cartões e grupos persiste; movimentação por teclado oferece o mesmo resultado do arraste. |
| RF12 | Estilo por cartão | Membro muda cores, ícone e rótulo de exibição no próprio painel, sem editar a URL oficial. |
| RF13 | Tema pessoal | Usuário escolhe modo claro, escuro ou sistema e personaliza a aparência do painel. |
| RF14 | Identidade global | Administrador altera nome, logo, fundo, tema e defaults do catálogo com prévia antes de salvar. |
| RF15 | Restaurar padrões | A ação distingue restaurar estilo, organização e painel; nunca apaga links pessoais implicitamente. |
| RF16 | Membros e papéis | API aplica toda a matriz de permissões e impede deixar a empresa sem proprietário. |
| RF17 | Arquivamento | Link arquivado some da busca e dos painéis ativos; restauração recupera referências preservadas. |
| RF18 | Concorrência | Alteração com versão antiga retorna conflito e não sobrescreve silenciosamente outra sessão. |
| RF19 | Validação de destinos | Protocolos e exceções internas obedecem à seção 12 em toda criação e alteração. |
| RF20 | Auditoria | Alterações de catálogo, identidade, membros, papéis e convites geram eventos administrativos. |
| RF21 | Abertura de links | Sites abrem em nova aba com proteção contra acesso à janela de origem; `mailto:` usa o cliente de email. |
| RF22 | Persistência de preferências | Favoritos, posição, grupos e estilos reaparecem em outro dispositivo autenticado. |
| RF23 | Acessibilidade | As tarefas principais funcionam por teclado, com foco visível, nomes acessíveis e contraste validado. |
| RF24 | Responsividade | Não existe rolagem horizontal na navegação comum entre 320 px e 1920 px de largura. |
| RF25 | Arquivos visuais | Uploads respeitam formato, tamanho, propriedade e leitura autenticada. |
| RF26 | Separação de contextos | Catálogo usa identidade oficial; personalizações de outro usuário nunca aparecem nele. |
| RF27 | Inicialização do painel | Primeiro acesso pode copiar a seleção inicial de links oficiais; mudanças futuras não sobrescrevem a organização pessoal. |
| RF28 | Responsabilidade pelo catálogo | Link oficial tem responsável ativo e data da última revisão; suspensão do responsável solicita realocação dos links. |
| RF29 | Renovação de JWT | Access token expira em 15 minutos; refresh token rotaciona e não renova sessão revogada ou credencial substituída. |
| RF30 | Aviso e aceite de cookies | Primeiro acesso apresenta finalidades e política; ciência ou escolhas ficam registradas com versão e data. |
| RF31 | Painel técnico | Apenas DEVELOPER_ADMIN acessa o painel global de provisionamento, credenciais e segurança técnica. |
| RF32 | Administração de credenciais | Troca exige reautenticação e motivo, armazena hash e revoga imediatamente os acessos anteriores, inclusive JWT ainda não expirado. |
| RF33 | Preferências de cookies | Opcionais não são gravados nem carregados sem aceite; recusa e retirada de consentimento não impedem login. |
| RF34 | Separação administrativa | Administrador da empresa gerencia credenciais comuns da própria organização conforme ADMIN-USERS.md; não recebe papel técnico, gestão global ou acesso a painéis pessoais alheios. |

## 9 Regras de dados e organização

### 9.1 Propriedade e visibilidade

Um link oficial pertence à organização. Um link pessoal pertence à associação do usuário com aquela organização. Não haverá conversão automática de pessoal para oficial. Uma futura funcionalidade de sugestão deverá criar uma proposta explícita, preservando a privacidade.

O painel pessoal contém referências aos links, em vez de copiar os endereços oficiais. A exibição pode ter rótulo e estilo individuais, mas o domínio e o selo “Oficial da empresa” continuam identificáveis. Nenhum override pessoal altera a URL canônica, a visibilidade ou o estado do registro oficial.

Todo link oficial terá um responsável ativo com papel de editor ou superior e a data da última revisão. O cadastro pode atribuir o próprio editor como responsável. Ao suspender ou rebaixar um responsável para membro, a operação deve realocar seus links para outro editor, administrador ou proprietário ativo na mesma transação. O criador e o responsável atual são campos distintos.

### 9.2 Favoritos e presença no painel

Cada link pode aparecer uma vez no painel de uma pessoa. “Favorito” é uma propriedade dessa inclusão, independente de seu grupo. A visão “Favoritos” filtra esses mesmos itens e preserva sua ordem relativa no painel; não cria uma segunda cópia.

Favoritar a partir do catálogo cria a inclusão no grupo padrão “Geral”, caso ainda não exista, e ativa o favorito. Desfavoritar mantém o item no painel. “Remover do painel” apaga a inclusão, seu estado de favorito e os estilos individuais desse item, sem apagar o link na biblioteca ou no catálogo.

O primeiro painel contém o grupo “Geral”. Links destacados que a empresa marcar como seleção inicial podem ser adicionados apenas na criação do painel. Links oficiais cadastrados posteriormente aparecem no catálogo e só entram no painel por ação da pessoa.

### 9.3 Grupos e ordenação

Todos os itens do painel pertencem a um grupo pessoal. Ao remover um grupo, a pessoa deve escolher outro para seus itens; o grupo padrão não pode ser removido. O grupo destino precisa pertencer ao mesmo painel. Grupos oficiais seguem a mesma regra de realocação antes do arquivamento.

A API recebe a ordem completa dos IDs do conjunto afetado e sua versão. Valida propriedade, unicidade, presença de todos os itens e limites, e salva tudo em transação. Mover entre grupos atualiza os dois grupos e o painel de forma atômica. A mesma regra se aplica à ordem oficial; nenhum índice vem do cliente sem validação.

### 9.4 Atualização e remoção

Arquivamento é reversível e não elimina referências pessoais. Registros arquivados são filtrados das visões ativas no servidor. Quando restaurados, voltam ao grupo e à posição preservados; se o grupo tiver sido removido, voltam para “Geral”.

Uma alteração de URL oficial é propagada nas novas consultas, preservando a inclusão e os estilos pessoais. A aplicação revalida os dados ao recuperar foco e a cada 60 segundos enquanto estiver visível. Uma URL já recebida ou aberta não pode ser recolhida pelo portal: o acesso ao serviço continua sujeito às permissões desse serviço.

Exclusão física não será uma ação comum da interface. Será restrita à rotina de retenção, com dependências verificadas e registro operacional. O autor sair da empresa não exclui links oficiais.

### 9.5 Duplicidade e limites iniciais

| Campo ou conjunto | Limite inicial |
| --- | --- |
| Título de link | 1 a 100 caracteres após remover espaços externos. |
| Descrição | Até 300 caracteres, texto simples. |
| Endereço | Até 2.048 caracteres; sem usuário ou senha embutidos. |
| Nome de grupo e tag | Grupo até 60 caracteres; tag até 30. |
| Tags por link | Até 10. |
| Links oficiais ativos | Até 2.000 por organização. |
| Links pessoais ativos | Até 500 por membro. |
| Grupos pessoais e itens no painel | Até 30 grupos e 500 itens por membro. |
| Logo, ícone e imagem de fundo | Logo/ícone até 2 MB; fundo até 5 MB; PNG, JPEG ou WebP. |

Títulos iguais são permitidos. Endereços repetidos no mesmo catálogo ou biblioteca pessoal geram aviso e permitem continuar. A normalização será conservadora: host sem distinção entre maiúsculas e minúsculas e remoção de porta padrão; caminho, query e fragmento serão preservados. Tags terão unicidade por escopo e nome normalizado. A API impedirá duplicatas de inclusão e favoritos por chave única.

## 10 Personalização e experiência visual

### 10.1 Opções do editor

| Elemento | Organização | Pessoa no próprio painel |
| --- | --- | --- |
| Identidade | Nome, descrição, logo, ícone do site e atalhos institucionais. | Nome de exibição e preferência de tema. |
| Fundo | Cor sólida, gradiente com presets ou imagem enviada. | As mesmas opções no painel pessoal. |
| Paleta | Fundo, superfície, texto, destaque, borda e foco. | Override dos mesmos tokens. |
| Tipografia | Família dentre fontes abertas aprovadas; tamanho base e densidade. | Escolha dentre os presets aprovados. |
| Cartões | Cor, texto, borda, raio, sombra, ícone e destaque oficial. | Estilo por cartão e rótulo alternativo. |
| Disposição | Lista ou grade padrão e ordem oficial. | Lista ou grade, densidade e ordem pessoal. |
| Grupos | Nome, descrição e ordem oficial. | Nome, ordem, cor e recolhimento pessoais. |

Personalização completa, neste escopo, significa configurar os elementos previstos pelo editor e seus tokens. Inclusão de código arbitrário, componentes programáveis e alteração livre da estrutura ficam fora do MVP.

### 10.2 Herança e precedência

Para cada propriedade visual do painel, a precedência será: padrão do sistema → tema global da empresa → tema pessoal → estilo canônico do link → override daquele cartão pelo usuário. Um valor ausente herda o nível anterior; `null` remove um override, sem apagar o valor de origem. No catálogo, os níveis pessoais são ignorados.

Isso permite que um destaque oficial mantenha sua cor mesmo quando a pessoa troca a paleta global do painel, e permite recolori-lo individualmente se desejar. As opções “Usar estilo da empresa” e “Restaurar estilo deste cartão” deixam a origem de cada valor clara. O selo oficial e o domínio não podem ser ocultados por personalização.

As paletas terão valores de modo claro e escuro. O modo “Sistema” acompanha a preferência do dispositivo. Mudar de modo não apaga cores configuradas; valores de um modo não configurado usam o fallback correspondente. Alterar o tema global atualiza apenas os campos ainda herdados pelos usuários.

### 10.3 Layout e interação

O catálogo terá cabeçalho de identidade, busca, atalhos de navegação e seções com cartões. A lista vertical remete à referência. A grade será uma alternativa para uso frequente no computador. A visão pessoal prioriza “Meu painel”, “Favoritos”, “Empresa” e “Meus links”.

Proposta inicial de layout: uma coluna em telas menores que 640 px, até duas entre 640 e 1023 px e até quatro a partir de 1024 px, respeitando largura mínima de cartão e área máxima de conteúdo de 1.200 px. A opção de lista usa uma coluna e largura confortável para leitura. Esses números são decisões de design do produto, não medidas extraídas da referência.

Arraste estará disponível no modo de edição. Cada item também terá “Mover para grupo”, “Mover antes/depois” e controles de posição; leitores de tela recebem o resultado da movimentação. No celular, a edição usa botões e menus explícitos para evitar arrastes involuntários.

### 10.4 Acessibilidade

Meta WCAG 2.2 AA para as jornadas principais: contraste mínimo de 4,5:1 em texto comum, 3:1 em texto grande e componentes visuais relevantes, foco visível e sequência lógica. Cor não será o único indicador de favorito, erro ou origem. Alvos de toque terão preferencialmente 44 × 44 px, com mínimo técnico acessível conforme o contexto.

O editor calcula contraste para os modos suportados e impede salvar combinações que tornem texto ou controles essenciais ilegíveis. Imagens de fundo usam uma superfície de leitura ou overlay suficiente; não se tenta determinar legibilidade apenas pela cor média da imagem. Preferência de movimento reduzido será respeitada.

### 10.5 Salvamento e feedback

Formulários e temas usam salvar/cancelar. Favoritos e mudanças de ordem têm atualização otimista com confirmação do servidor. Enquanto houver operação pendente, a interface mostra “Salvando”; em falha, restaura o último estado confirmado e oferece tentar novamente. Nunca apresenta “Salvo” antes da resposta.

Em conflito entre dispositivos, a API retorna 409 com a versão atual. A interface explica a atualização e permite recarregar ou reaplicar a intenção sobre o estado novo. O MVP não terá mesclagem automática de ordens concorrentes nem fila offline de alterações.

## 11 Contas e ciclo de acesso

### 11.1 Identidade

O email é normalizado para busca e unicidade e precisa coincidir com o convite. Um domínio autorizado restringe convites, mas possuir email naquele domínio não permite entrar sem convite. Mudança de email ficará fora do MVP para evitar troca de identidade sem um fluxo de verificação completo.

As senhas iniciais e suas alterações serão definidas pelos programadores no painel técnico. Por solicitação posterior de 03/12/2026, o sistema aceita 8 a 128 caracteres e permite gerar uma senha aleatória forte. A troca pessoal também está disponível em Minha conta, conforme a atualização no início deste documento. O login aceita colar e usar gerenciadores. Apenas o hash Argon2id fica armazenado; senhas atuais não podem ser recuperadas ou exibidas.

Aceitar um convite exige verificar o token e autenticar com a senha já provisionada para o mesmo email ou com uma sessão compatível. O aceite não altera credenciais. Tokens de convite são aleatórios com pelo menos 256 bits e ficam armazenados apenas como hash. O portal não oferecerá troca de senha pelo próprio usuário, link de recuperação autônoma ou obrigação de troca no primeiro login.

### 11.2 JWT em cookies e revogação

A autenticação usará um access JWT de até 15 minutos e um refresh JWT, ambos em cookies `__Host-access` e `__Host-refresh`, com `HttpOnly`, `Secure`, `SameSite=Lax`, caminho `/` e sem atributo Domain. Os JWTs não irão para `localStorage`, `sessionStorage` ou corpos de respostas ao JavaScript. O refresh mantém a sessão por até 12 horas de inatividade e sete dias absolutos; cada cookie respeita o prazo restante e logout limpa os dois.

JWTs serão assinados com algoritmo permitido fixo, inicialmente RS256, e chave privada somente no backend. A validação verifica assinatura, `iss`, `aud`, `exp`, `nbf`, `sub`, `sid`, `jti`, tipo e versão da credencial. O contexto do token distingue portal e gestão técnica. Claims de papel não substituem a consulta ao estado e às permissões atuais no servidor.

O PostgreSQL mantém a sessão, família de renovação, hash do refresh vigente e versão das credenciais do usuário. Cada chamada protegida verifica também revogação e estado atual; por isso, troca de senha, suspensão ou logout impedem o uso de JWTs já emitidos sem esperar seus 15 minutos. Renovar rotaciona o refresh em transação; access tokens nunca são aceitos como refresh nem refresh tokens nas rotas de negócio.

Reutilização confirmada de um refresh antigo revoga a família. Requisições concorrentes legítimas usam coordenação entre abas e uma janela de disputa de até cinco segundos: não podem causar rotação dupla nem desativar uma sessão apenas por uma corrida; a perdedora recebe conflito e tenta novamente com o cookie atualizado. O acesso técnico exige reautenticação nos últimos cinco minutos para operações sensíveis. A interface limpa seu cache ao sair ou perder autorização.

### 11.3 Convites e comunicação

Convites válidos por 72 horas, revogáveis. Reenvio invalida o token anterior. Emails transacionais de convite serão enviados por um provedor escolhido pela empresa, com outbox e tentativas. Não haverá email automático de recuperação de senha nem envio de senha em texto por email. S03 apresentará o contato corporativo para solicitar a troca aos programadores.

### 11.4 Painel técnico e ciclo das credenciais

O painel técnico entra no MVP e contém busca de contas locais, pendências de provisionamento, definição inicial de senha, redefinição, suspensão/reativação conforme responsabilidade técnica, revogação de sessões e auditoria. A lista não mostra hashes, JWTs, refresh tokens ou dados dos painéis pessoais.

A operação de credencial exige alvo identificado, motivo, reautenticação recente e confirmação. O backend valida o papel técnico atual, aplica limites contra abuso e grava a nova versão da credencial, a revogação das sessões e o evento de auditoria em uma única transação. A resposta de uma senha gerada terá `Cache-Control: no-store`, exibição única por até 60 segundos e descarte ao sair da tela; não há endpoint para recuperá-la depois. Senha digitada manualmente não será ecoada na resposta.

A entrega da credencial usa o canal corporativo seguro definido pela empresa. A equipe deve confirmar a identidade do solicitante antes da operação. Administradores do catálogo e proprietários da organização só orientam o contato com os programadores. Se existir SSO em uma evolução, a senha do provedor externo será administrada no próprio provedor, sem tentar alterá-la pelo portal.

## 12 Segurança e privacidade

### 12.1 Autorização e isolamento

Autorização será aplicada no backend e na camada de acesso aos dados para todas as leituras e mutações. Consultas usam a organização e a associação validadas na sessão vinculada ao JWT. IDs recebidos não comprovam propriedade. A API não aceita `ownerId`, `organizationId` ou `platformRole` do corpo como autoridade para criar registros privados ou se promover. As rotas técnicas exigem DEVELOPER_ADMIN atual e contexto de sessão técnico, sem conceder leitura de conteúdo pessoal.

Até endpoints de arquivo, busca, reordenação e auditoria precisam aplicar escopo. Para objetos privados ou de outra organização, a resposta será 404, sem revelar sua existência. A ausência de permissão para uma função administrativa pode retornar 403.

### 12.2 Endereços aceitos

- `https://` é o padrão para sites e sistemas.

- `mailto:` aceita um único endereço, sem campos de assunto, corpo, cópia ou parâmetros extras no MVP.

- `http://`, IP literal, host sem domínio completo e porta não padrão só são aceitos se corresponderem a uma exceção explícita criada por administrador para recursos internos. A exceção se aplica a cadastros oficiais e pessoais.

- `javascript:`, `data:`, `file:`, `ftp:`, esquemas de aplicativos, URLs com credenciais embutidas e caracteres de controle são rejeitados.

O portal não acessa URLs cadastradas pelo servidor para obter favicon, título, imagem ou disponibilidade no MVP. Ícones são escolhidos na biblioteca local ou enviados como arquivo. Isso evita que o cadastro de um endereço provoque requisições do backend à rede interna. Se houver verificador no futuro, ele precisará de proteção contra SSRF, redirecionamentos, resolução DNS e destinos privados.

Links externos usam `noopener`, `noreferrer` e política de referência que não divulgue rotas internas. O host de destino aparece no cartão ou nos detalhes acessíveis. O frontend evita abrir automaticamente destinos após salvar. URLs com tokens, senhas ou chaves não devem ser cadastradas; a interface orienta isso sem tentar inferir todos os segredos possíveis.

### 12.3 Proteções da aplicação

Validação com schemas no servidor, consultas parametrizadas via Prisma, proteção CSRF nas mutações por token e verificação de origem, limites por IP e conta para login, renovação de JWT, convites, reautenticação e troca administrativa de senha, cabeçalhos de segurança, CSP compatível com assets próprios e TLS. Se houver mais de uma instância da API, os limites de abuso precisam de estado compartilhado.

O backend limita payloads e uploads. PNG, JPEG e WebP serão validados pelo conteúdo, decodificados e reencodados, removendo metadados. SVG e HTML não serão aceitos. Assets pessoais exigem autorização do proprietário; assets corporativos exigem associação ativa. Entrega autenticada com cache privado, sem URLs públicas permanentes.

Descrição, nomes e rótulos são texto simples. CSS e JSON de tema passam por schema fechado, sem propriedades arbitrárias. Segredos ficam no backend e no gerenciador de configuração; nunca em variáveis expostas pelo build React. URLs completas, tokens, senhas e conteúdo de links pessoais não entram em logs ou eventos analíticos.

### 12.4 Retenção proposta

| Dado | Regra inicial |
| --- | --- |
| Conteúdo pessoal após suspensão | Retido por 30 dias para reativação; depois removido ou anonimizado conforme política aprovada. |
| Registros oficiais arquivados | Mantidos até revisão administrativa ou política de descarte definida. |
| Auditoria administrativa | 180 dias, sem conteúdo de links pessoais ou credenciais. |
| Logs operacionais | 30 dias, com redaction de dados sensíveis. |
| Tokens expirados e sessões encerradas | Limpeza em até 24 horas após expiração. |
| Mensagens transacionais processadas | Remoção do payload em até sete dias; métricas técnicas sem conteúdo podem permanecer. |
| Backups | Retenção inicial de 30 dias; restauração reaplica exclusões registradas. |
| Registro de escolhas de cookies | Prazo inicial proposto de 180 dias após substituição ou retirada; manter apenas recibo, versão, categorias e datas. |
| Preferência de cookies no navegador | Até 180 dias; nova escolha antecipada se a política mudar materialmente. |

A empresa definirá o responsável pelo tratamento, finalidade, fornecedores e política aplicável à LGPD antes do lançamento. A suspensão de acesso ocorre imediatamente; a remoção física segue o ciclo acima. Acesso administrativo ao banco e restaurações precisam de procedimento operacional auditável.

### 12.5 Aviso aceite e preferências de cookies

A política de cookies será acessível publicamente em S16 e explicará nome, finalidade, duração e responsável de cada categoria. Cookies necessários para autenticação, proteção CSRF e registro da escolha são usados para executar o acesso solicitado. O aviso os explica e registra a ciência do usuário; não apresenta sua necessidade técnica como consentimento para analytics.

Atualização de 6 de dezembro de 2026: analytics opcional do PostHog foi solicitado para o site. O aviso oferece “Permitir estatísticas” e “Só necessários” com a mesma facilidade, além das preferências no rodapé, com toggle inicialmente desligado. A coleta só começa após autorização específica na versão atual da política e pode ser retirada. Navegar, rolar ou efetuar login não conta como aceite. Não há cookies de publicidade; cliques pessoais e conteúdo privado do painel continuam fora da telemetria. Ver `docs/analytics.md`.

| Cookie ou mecanismo | Categoria | Prazo e tratamento |
| --- | --- | --- |
| `__Host-access` | Necessário para autenticação | JWT com até 15 minutos; HttpOnly, Secure e SameSite=Lax. |
| `__Host-refresh` | Necessário para continuidade do acesso | JWT limitado por inatividade de 12 horas e prazo absoluto de sete dias; rotacionado e revogável. |
| Proteção CSRF vinculada à sessão | Necessária para segurança | Token por contexto anônimo ou sessão, enviado em header nas mutações e validado junto da origem; não contém JWT ou credenciais. |
| `__Host-cookie-preferences` | Necessário para lembrar a escolha | Recibo assinado, sem nome, email ou credenciais no payload, por até 180 dias; HttpOnly, Secure e SameSite=Lax. |
| Cookies opcionais futuros | Dependem de consentimento da categoria | Nenhum no MVP; duração e fornecedores devem ser publicados antes da ativação. |

A API devolve as preferências para o frontend sem expor o conteúdo dos cookies de autenticação. Antes do login, um recibo aleatório permite manter a decisão no navegador sem criar perfil publicitário; após autenticação, o registro pode ser associado à conta. O cookie de preferência nunca autentica nem concede permissão.

O registro guarda ID do recibo, categorias, ação de ciência/aceite/recusa/retirada, versão da política, instante e origem da escolha. A coleta de IP integral não será necessária para esse registro. Ausência de escolha mantém todos os opcionais desligados e não impede usar os cookies estritamente necessários para entrar.

O usuário pode reabrir “Preferências de cookies” no rodapé, na tela de login e em S08. Revogar uma categoria para seus scripts e remove cookies opcionais controlados pela aplicação, sem derrubar a sessão de autenticação. Atualização material de finalidade, categoria ou fornecedor solicita uma nova escolha; alterações editoriais não disparam pedidos repetidos. A gestão da política em S15 registra sua publicação e não permite aos programadores consentir em nome de um usuário.

## 13 Modelo de dados proposto

IDs serão UUID. Datas serão `timestamptz` em UTC, exibidas no fuso configurado no perfil ou no dispositivo; fallback da organização em `America/Sao_Paulo`. Entidades mutáveis terão `createdAt`, `updatedAt` e versão quando houver edição concorrente. O modelo abaixo é uma especificação para Prisma e migrações, não um banco já implantado.

| Entidade | Campos principais | Relações e restrições |
| --- | --- | --- |
| Organization | id, name, slug, description, timezone, theme, allowedEmailDomains, allowedInternalTargets, supportContact, cookiePolicyVersion, cookiePolicyContent, version | Uma organização por implantação inicial; slug único. |
| User | id, emailNormalized, displayName, passwordHash, credentialsVersion, platformRole, emailVerifiedAt, status | Email único; estado PENDING_ACTIVATION, ACTIVE ou DISABLED; papel técnico USER ou DEVELOPER_ADMIN. |
| Membership | id, organizationId, userId, role, status, suspendedAt, version | Único por organização e usuário; papéis OWNER, ADMIN, EDITOR, MEMBER. |
| Invite | id, organizationId, emailNormalized, role, status, tokenHash, expiresAt, acceptedAt, revokedAt, createdById, version | Estados PENDING, ACCEPTED, REVOKED, EXPIRED; um convite pendente por organização/email; hash único. |
| Session | id, userId, membershipId opcional, context, refreshTokenHash, previousRefreshJtiHash, rotationVersion, credentialsVersion, reauthenticatedAt, lastSeenAt, expiresAt, absoluteExpiresAt, revokedAt | Contexto PORTAL exige associação ativa; PLATFORM exige papel técnico. Hash do refresh vigente único; rotação atômica. |
| CookieConsent | id, receiptId, userId opcional, policyVersion, action, categories, source, decidedAt, supersedesId opcional | Recibo aleatório; histórico de ciência e escolhas; opcionais desligados por padrão. |
| CatalogSection | id, organizationId, name, description, position, archivedAt, version | Uma seção padrão por organização; nome normalizado único entre ativas. |
| CatalogLink | id, organizationId, sectionId, title, description, url, normalizedUrl, icon, style, position, featured, seedOnboarding, archivedAt, createdById, responsibleMembershipId, lastReviewedAt, version | Seção e responsável da mesma organização; autor não é proprietário do conteúdo. |
| Tag | id, organizationId, ownerMembershipId opcional, name, normalizedName | Sem owner é oficial; com owner é pessoal; unicidade por escopo. |
| LinkTag | id, tagId, catalogLinkId opcional, personalLinkId opcional | Exatamente uma referência; tag e link no mesmo escopo. |
| Dashboard | id, membershipId, themeOverrides, mode, layout, density, version | Um painel por associação. |
| DashboardSection | id, dashboardId, name, color, position, collapsed, isDefault | Um grupo padrão por painel; ordem única dentro do painel. |
| PersonalLink | id, ownerMembershipId, title, description, url, normalizedUrl, icon, style, archivedAt, version | Propriedade privada e imutável; sem visibilidade pública no MVP. |
| DashboardItem | id, dashboardId, dashboardSectionId, catalogLinkId opcional, personalLinkId opcional, favorite, labelOverride, styleOverrides, position | Exatamente um destino; uma inclusão por destino e painel. |
| Asset | id, organizationId, ownerMembershipId opcional, storageKey, mimeType, size, purpose | Sem owner é corporativo; com owner é privado; sem binário no PostgreSQL. |
| AuditEvent | id, organizationId opcional, actorUserId, actorMembershipId opcional, action, entityType, entityId, reason, safeChanges, requestId, createdAt | Append-only; eventos técnicos globais sem organização; nunca registra senhas, hashes ou tokens. |
| OutboxMessage | id, organizationId, kind, idempotencyKey, encryptedPayload, status, attempts, nextAttemptAt, sentAt | Chave única; estados PENDING, PROCESSING, SENT, FAILED. |

### 13.1 Integridade e índices

- Chaves estrangeiras em todas as relações; índices nas FKs e nos filtros frequentes.

- Índices compostos em catálogo por organização/estado/grupo/posição, painel por grupo/posição e membros por organização/status/papel.

- Busca inicial com normalização de acentos e caixa e índice PostgreSQL adequado ao volume, como `pg_trgm`; ordenação por título e relevância definida no contrato.

- Índices únicos parciais para inclusão de link oficial e pessoal em cada painel e para convite pendente. Como a expiração depende do relógio, “pendente” será um estado explícito atualizado no aceite, reenvio e rotina de limpeza.

- `CHECK` garante exatamente um destino em `DashboardItem` e `LinkTag`.

- Escopo entre organizações, propriedade do link pessoal e escopo da tag serão protegidos por relações compostas quando possível e por validação transacional; triggers podem cobrir invariantes que o Prisma não expressa.

- Um proprietário ativo por organização será garantido na transferência com bloqueio da organização e índice único parcial sobre o papel ativo. O bloqueio e a regra de serviço impedem remover o último proprietário.

- Ordem usa inteiros e substituição transacional do conjunto, com restrição de unicidade diferível ou atualização em duas fases para evitar colisão temporária.

- Rotação do refresh usa bloqueio/compare-and-swap da sessão; versões antigas de credenciais invalidam access e refresh JWT. Cookies de preferência não participam de autorização. Eventos de consentimento são versionados e append-only; suspender ou excluir uma conta não pode remover silenciosamente o histórico de auditoria exigido pela retenção.

### 13.2 Exclusão e dependências

Sessões são eliminadas no fim da retenção ou junto da purga do usuário. Sessões de portal dependem da associação; sessões técnicas dependem diretamente do usuário. Painel, grupos, links pessoais e inclusões pertencentes à associação podem ter cascata na purga dessa associação. A remoção de uma inclusão nunca remove seu link. CookieConsent pode anonimizar a associação ao usuário após o prazo definido, preservando apenas o recibo permitido pela política.

Links e seções oficiais usam arquivamento. Exclusão física de um link oficial após retenção remove suas relações de tags e inclusões dependentes; o procedimento comunica a perda definitiva dos estilos dessas inclusões. Seções com links usam `RESTRICT` até realocação. Auditoria preserva o evento e anonimiza a referência ao ator se necessário. Exclusão da organização não será oferecida no MVP e exige um procedimento próprio de retenção e dependências.

## 14 Arquitetura e tecnologias

```mermaid
flowchart LR
    C[Colaborador no navegador] --> W[React e TypeScript]
    W -->|HTTPS e JWT em cookies| A[API Express e TypeScript]
    A --> P[Prisma]
    P --> D[(PostgreSQL)]
    A --> F[Armazenamento privado de imagens]
    J[Worker de emails e retenção] --> D
    J --> E[Provedor de email transacional]
```

| Camada | Escolha | Justificativa |
| --- | --- | --- |
| Frontend | React, TypeScript e Vite | Aplicação interna sem necessidade inicial de renderização para mecanismos de busca. |
| Rotas e dados | React Router e TanStack Query | Navegação, cache por sessão, invalidação e tratamento de estados assíncronos. |
| Formulários | React Hook Form e Zod | Formulários previsíveis e schemas compartilháveis sem substituir validação no backend. |
| Visual | CSS variables, Tailwind CSS e primitivas acessíveis como Radix | Tokens para temas e componentes consistentes. |
| Movimento | dnd-kit com alternativa por teclado e menus | Ordenação acessível de cartões e grupos. |
| Backend | Node.js LTS, Express e TypeScript | Stack solicitada e API modular simples. |
| Banco e ORM | PostgreSQL e Prisma | Integridade relacional, transações e migrações versionadas. |
| Autenticação | Access/refresh JWT em cookies HttpOnly e Argon2id | Tokens assinados com rotação, estado de revogação no PostgreSQL e senha administrada pelos programadores. |
| Imagens | Storage compatível com S3, bucket privado | Upload e entrega autenticados sem armazenar arquivos no banco. |
| Emails | Provedor transacional a definir | Convites e recuperação com domínio autenticado. |
| Testes | Vitest, Supertest e Playwright | Regras, autorização de API e jornadas essenciais. |
| Operação | Containers, proxy TLS e PostgreSQL com backup | Implantação portátil; fornecedor definido após confirmar infraestrutura. |

O backend será um monólito modular com módulos de identidade, organização, catálogo, painel, aparência, arquivos e auditoria. Um worker do mesmo código processa outbox e retenção; não haverá microserviços no MVP.

Frontend e API serão expostos sob a mesma origem, com `/api/v1` encaminhado ao Express. Isso simplifica cookies e CSRF; JWT em cookie continua exigindo proteção CSRF. O frontend não recebe credenciais do PostgreSQL e não usa Prisma no navegador.

### 14.1 Diretrizes React

Carregamentos independentes serão paralelos. Não haverá uma requisição por cartão: respostas incluem os dados necessários para a listagem. A área administrativa e o editor visual terão carregamento sob demanda. Preferências completas ficam no servidor; o cache no navegador é separado por associação e limpo no logout. Dados privados não irão para `localStorage`.

Bibliotecas pesadas e ícones serão importados de modo a evitar incluir todo o catálogo de componentes. Paginação e medição de desempenho antecedem virtualização de listas. Atualizações otimistas terão rollback e invalidação explícitos. Regras específicas de Next.js presentes nas skills não serão aplicadas a esta SPA Vite.

## 15 Contrato inicial da API

Prefixo `/api/v1`. JSON, datas ISO 8601 em UTC, paginação com `cursor` e `limit` de até 100, ordenação estável com ID como desempate. Busca aceita `q`, `sectionId` e `tagIds`, com semântica de todos os filtros combinados. IDs e estados são validados pelo servidor.

Erros usam `{ error: { code, message, fieldErrors?, requestId } }`. Códigos principais: 400 entrada inválida, 401 sessão ausente/expirada, 403 ação não autorizada, 404 objeto não visível, 409 conflito/duplicidade, 413 arquivo grande e 429 excesso de tentativas. Mutações de registros versionados recebem `version`; resposta inclui a nova versão. Endpoints sob `/me` derivam a identidade da sessão.

### 15.1 Identidade e organização

| Método e rota | Quem pode usar | Entrada principal → resultado | Fluxo |
| --- | --- | --- | --- |
| GET `/auth/csrf` | Público ou autenticado | Sem corpo → token CSRF vinculado ao contexto anônimo ou à sessão, sem dados de autenticação. | Todos |
| POST `/auth/login` | Sem sessão | Email, senha e contexto solicitado → cookies JWT e perfil mínimo, sem tokens no JSON. | F01/F08 |
| POST `/auth/refresh` | Refresh JWT válido | Cookie e proteção CSRF → access e refresh rotacionados. | Todos |
| POST `/auth/logout` | Sessão identificável | Revoga a sessão e limpa ambos os cookies; resposta idempotente mesmo se access expirou. | F07 |
| GET `/auth/me` | Access JWT e sessão válidos | Sem corpo → usuário, associação e permissões atuais. | Todos |
| POST `/auth/reauthenticate` | Sessão ativa | Senha atual → marca reautenticação recente; não altera senha. | F08 |
| GET `/me/sessions` | Membro | Sem corpo → apenas suas sessões e datas. | F07 |
| DELETE `/me/sessions/:id` | Dono da sessão | ID → revogação. | F07 |
| POST `/me/sessions/revoke-others` | Membro | Sem corpo → demais sessões revogadas. | F07 |
| GET `/invites/inspect` | Token de convite válido | Token em header específico → empresa, email mascarado e validade. | F01 |
| POST `/invites/accept` | Convite válido e credencial provisionada compatível | Token, nome e senha já definida ou sessão existente → associação ativa; não altera senha. | F01 |
| GET/PATCH `/organization` | Leitura: membro; alteração: admin/proprietário | Campos permitidos e versão → configuração visível ao papel; política de cookies global é gerida pelo painel técnico. | F06 |
| POST `/organization/transfer-ownership` | Proprietário reautenticado | Administrador destinatário e versão → papéis atualizados. | F07 |
| GET `/public/access-help` | Público | Sem corpo → contato corporativo da equipe técnica e instruções, sem lista de usuários. | F08 |

Tokens de convite chegam no fragmento do link; o frontend os lê, remove da barra e envia no corpo ou header apropriado sobre HTTPS. Essas telas não carregarão analytics nem recursos externos. Tokens não entram em query strings da API ou logs. Não haverá endpoints públicos de forgot-password, reset-password ou alteração de senha pelo próprio usuário; toda definição/troca local passa pelas rotas técnicas autorizadas.

### 15.2 Catálogo e links pessoais

| Método e rota | Quem pode usar | Entrada principal → resultado | Fluxo |
| --- | --- | --- | --- |
| GET `/catalog/links` | Membro | Busca e filtros → página de links oficiais ativos. | F02 |
| GET `/catalog/sections` | Membro | Sem corpo → grupos oficiais ativos em ordem. | F02 |
| GET `/catalog/tags` | Membro | Busca → tags oficiais. | F02 |
| POST/PATCH `/admin/catalog/links[/:id]` | Editor ou superior | Dados do link e versão ao editar → link validado. | F05 |
| GET `/admin/catalog/links` | Editor ou superior | Filtros incluindo arquivados → página administrativa. | F05 |
| POST `/admin/catalog/links/:id/archive` e `/restore` | Editor ou superior | Versão → novo estado. | F05 |
| POST/PATCH `/admin/catalog/sections[/:id]` | Editor ou superior | Nome, descrição e versão → grupo. | F05 |
| POST `/admin/catalog/sections/:id/archive` e `/restore` | Editor ou superior | Versão e grupo de realocação quando necessário → estado atualizado. | F05 |
| PUT `/admin/catalog/order` | Editor ou superior | IDs ordenados de grupos/links e versão → ordem confirmada. | F05 |
| POST/PATCH/DELETE `/admin/catalog/tags[/:id]` | Editor ou superior | Nome ou ID → tag ou remoção das relações, preservando links. | F05 |
| GET/POST `/me/links` | Membro | Busca ou dados do link → biblioteca própria ou novo link. | F04 |
| PATCH `/me/links/:id` | Dono do link | Campos e versão → link atualizado. | F04 |
| POST `/me/links/:id/archive` e `/restore` | Dono do link | Versão → novo estado. | F04 |
| GET/POST/PATCH/DELETE `/me/tags[/:id]` | Dono das tags | Filtro, nome ou ID → operação restrita ao escopo pessoal. | F04 |

A notação com colchetes resume rotas separadas de criação e edição. O OpenAPI da implementação deve declarar cada método e caminho concreto, schemas e permissões individualmente.

### 15.3 Painel e aparência

| Método e rota | Quem pode usar | Entrada principal → resultado | Fluxo |
| --- | --- | --- | --- |
| GET `/me/dashboard` | Membro | Sem corpo → grupos e itens visíveis com estilo resolvido e versão. | F03 |
| PATCH `/me/dashboard` | Dono do painel | Tema, modo, layout ou densidade e versão → configuração salva. | F06 |
| POST `/me/dashboard/sections` | Dono do painel | Nome e estilo → novo grupo. | F03 |
| PATCH/DELETE `/me/dashboard/sections/:id` | Dono do painel | Campos ou grupo de destino e versão → atualização ou realocação. | F03 |
| POST `/me/dashboard/items` | Dono do painel | Referência única, grupo e favorito → inclusão idempotente. | F03 |
| PATCH `/me/dashboard/items/:id` | Dono do painel | Favorito, rótulo ou overrides e versão → inclusão atualizada. | F03 |
| DELETE `/me/dashboard/items/:id` | Dono do painel | ID e versão → inclusão removida. | F03 |
| PUT `/me/dashboard/order` | Dono do painel | Grupos e itens ordenados, versão → mudança atômica. | F03 |
| POST `/me/dashboard/reset` | Dono do painel | Escopo STYLE, ORDER ou ALL e versão → restauração explícita. | F06 |
| POST `/assets` | Membro para uso pessoal; editor para cartão oficial; admin para identidade global | Arquivo e finalidade → ID privado validado. | F06 |
| GET `/assets/:id` | Dono pessoal ou membro ativo para asset corporativo | ID → conteúdo autorizado, sem cache compartilhado. | F06 |
| DELETE `/assets/:id` | Dono pessoal; editor para cartão oficial; admin para identidade global | ID → remoção se sem referências. | F06 |

`reset` STYLE remove overrides visuais e conserva links e grupos; ORDER reordena grupos e itens alfabeticamente sem remover dados; ALL recria os grupos a partir do estado inicial, preserva todos os links e inclusões existentes e os move para “Geral”. Favoritos são preservados em todos os modos. A prévia informa o resultado antes da confirmação.

### 15.4 Administração

| Método e rota | Quem pode usar | Entrada principal → resultado | Fluxo |
| --- | --- | --- | --- |
| GET `/admin/members` | Admin/proprietário | Busca e status → membros, sem dados pessoais do painel. | F07 |
| PATCH `/admin/members/:id` | Conforme matriz | Papel ou status e versão → alteração auditada. | F07 |
| GET/POST `/admin/invites` | Admin/proprietário | Filtros ou email/papel → lista ou convite pendente. | F01 |
| POST `/admin/invites/:id/resend` e `/revoke` | Admin/proprietário | ID e versão → token anterior invalidado. | F01 |
| GET `/admin/audit-events` | Admin/proprietário | Período, ator e ação → página de eventos seguros. | F05/F07 |

Convites, reenvios e uploads aceitam chave de idempotência para repetição segura. O endpoint de inclusão no painel faz upsert pela referência e responde com a inclusão existente quando necessário. Não haverá webhooks externos nem integrações OAuth com Trello/email no MVP.

### 15.5 Administração técnica e cookies

| Método e rota | Quem pode usar | Entrada principal → resultado | Fluxo |
| --- | --- | --- | --- |
| GET `/platform/users` | DEVELOPER_ADMIN com sessão PLATFORM | Busca e status → contas locais e pendências, sem conteúdo pessoal do painel. | F08 |
| POST `/platform/users` | Programador reautenticado | Email, nome, senha inicial definida/gerada e motivo → conta provisionada e eventual senha gerada exibida uma vez. | F01/F08 |
| POST `/platform/users/:id/password` | Programador reautenticado | Nova senha definida/gerada, motivo e confirmação do alvo → credencial substituída, sessões revogadas e auditoria. | F08 |
| POST `/platform/users/:id/revoke-sessions` | Programador reautenticado | Motivo → revogação das sessões da conta. | F08 |
| PATCH `/platform/users/:id/status` | Programador reautenticado | Estado, motivo e versão → suspensão/reativação, protegendo o último programador ativo. | F07/F08 |
| GET `/platform/security-events` | DEVELOPER_ADMIN | Filtros de período, ator e alvo → auditoria técnica sem segredos. | F08 |
| GET/PUT `/platform/cookie-policy` | Leitura: programador; publicação: reautenticado | Texto, categorias reais, classificação da mudança e versão → política publicada e auditada. | F09 |
| GET `/public/cookie-policy` | Público | Sem corpo → política vigente, categorias, fornecedores e durações. | F09 |
| GET `/cookie-preferences` | Público ou autenticado | Recibo em cookie → escolha vigente ou padrão com opcionais desligados. | F09 |
| POST `/cookie-preferences` | Público ou autenticado | Categorias, ação e versão vigente → recibo em cookie e registro da escolha. | F09 |

Todas as mutações, inclusive login, refresh e preferência anônima, têm verificação de origem e proteção CSRF apropriada ao contexto. Os endpoints de credencial não aceitam atribuição de papel técnico. Repetir uma troca com a mesma chave de idempotência não gera uma segunda senha nem reenvia um segredo já exibido; retorna o status da operação. Falha ou perda da resposta exige uma nova troca explícita.

## 16 Requisitos não funcionais

| Área | Critério inicial de qualidade |
| --- | --- |
| Capacidade | Base de planejamento de 500 membros ativos, 100 sessões simultâneas e 2.000 links oficiais. São premissas a validar. |
| API | p95 de leitura até 300 ms e mutação até 500 ms, excluindo upload e serviços externos, no cenário de capacidade definido. |
| Interface | LCP até 2,5 s, INP até 200 ms e CLS até 0,1 em dispositivos/rede representativos; medir separando laboratório e uso real. |
| Busca | p95 até 400 ms na API, com filtros e isolamento aplicados antes de retornar resultados. |
| Disponibilidade | Meta operacional de 99,5% por mês para o portal; não inclui serviços de destino e depende do plano de hospedagem. |
| Recuperação | RPO de até 24 horas e RTO de até quatro horas; validar por restauração em homologação. |
| Compatibilidade | Duas versões estáveis mais recentes de Chrome, Edge, Firefox e Safari; Android e iOS atuais representativos do público. |
| Consistência | Sem perda silenciosa em concorrência; nenhuma operação parcial ao mover conjuntos. |
| Atualização | Catálogo revalidado ao ganhar foco e a cada 60 s em aba visível; permissões verificadas em todas as chamadas. |
| Acessibilidade | WCAG 2.2 AA nas jornadas de login, consulta, favorito, edição, ordenação e administração. |
| Manutenção | TypeScript em modo estrito, schemas de API, OpenAPI, migrations revisadas e ambientes separados. |
| Privacidade | Sem conteúdo pessoal em telemetria, logs ou cache compartilhado. |

Listas longas serão paginadas. O painel, limitado a 500 inclusões, pode carregar a estrutura completa e renderizar por grupos. A busca de S04 filtra os itens do painel; S05 consulta todo o catálogo oficial autorizado pela API; S06 consulta toda a biblioteca pessoal pela API. A busca não fica limitada à página de resultados carregada. Uma busca unificada entre esses contextos fica para evolução. Valores de tamanho e desempenho devem ser revistos se o volume real for maior.

## 17 Operação e observabilidade

Teremos ambientes de desenvolvimento, homologação e produção, com bancos e credenciais distintos. Migrações do Prisma serão versionadas e aplicadas pelo pipeline com backup e plano de compatibilidade. Alterações destrutivas de schema exigem estratégia de expansão e contração, evitando depender de rollback de dados já removidos.

O pipeline valida tipos, lint, build e testes essenciais antes de promover uma versão. Publicação usa o mesmo artefato validado. Verificações de vida e prontidão distinguem processo funcionando de dependências disponíveis.

### 17.1 Rotinas

| Rotina | Frequência inicial | Garantia |
| --- | --- | --- |
| Processar outbox | Continuamente, com polling de poucos segundos | Reserva transacional, chave única, retries com backoff e fila de falhas. |
| Limpar sessões, famílias de refresh e convites expirados | A cada hora | Operação idempotente e por lotes; revogação já é verificada online. |
| Aplicar retenção e remover assets órfãos | Diariamente | Respeitar prazos, vínculos e auditoria operacional. |
| Backup do PostgreSQL | Diariamente ou recurso gerenciado equivalente | Criptografia, retenção e alerta em falha. |
| Ensaio de restauração | Antes do lançamento e trimestralmente | Medir RPO/RTO e validar reaplicação de exclusões. |

Email é um efeito externo sujeito a entrega repetida. O worker usará a chave de idempotência do provedor quando disponível e tratará mensagens duplicadas como possíveis, mantendo a validade de um único token atual. Falha de entrega deixa o convite visível com status e ação de reenvio.

Logs estruturados terão request ID, rota, latência, código de resposta e contexto mínimo. Métricas incluem taxa de erro, latência, falhas de login agregadas, fila de emails e resultado dos backups. Alertas cobrem aumento sustentado de 5xx, indisponibilidade do banco e falha de backup ou outbox.

## 18 Plano de validação

| Cenário | Resultado obrigatório |
| --- | --- |
| CA01 Login ausente | Catálogo, painel e arquivos retornam 401; a tela oferece entrar. |
| CA02 Usuários A e B | B não lê nem altera links, itens, grupos, tags ou assets privados de A, inclusive por IDs conhecidos. |
| CA03 Outra organização | Consultas e mutações não retornam registros fora da organização da sessão. |
| CA04 Papéis | Membro não edita catálogo; editor não convida; admin não promove a si mesmo nem suspende proprietário. |
| CA05 Primeiro acesso | Aceite cria uma associação e um painel; repetir o pedido não duplica os registros. |
| CA06 Favoritos | Favoritar duas vezes produz um único item; desfavoritar conserva sua inclusão. |
| CA07 Atualizar link oficial | O novo endereço chega às consultas seguintes sem perder grupo, favorito ou cor pessoal. |
| CA08 Arquivar e restaurar | Link deixa resultados ativos e reaparece com referências preservadas após restauração. |
| CA09 Persistência | Organização, favoritos e tema são iguais após logout/login e acesso em outro navegador. |
| CA10 Reordenação concorrente | Duas sessões com a mesma versão não sobrescrevem uma à outra; a segunda recebe 409. |
| CA11 Falha durante salvamento | Interface desfaz o estado otimista e mantém opção de repetir; nenhuma ordem parcial fica gravada. |
| CA12 Mover entre grupos | IDs de outro painel são rejeitados; todos os itens permanecem em exatamente um grupo. |
| CA13 Destinos inválidos | Protocolos proibidos, credenciais na URL e HTTP sem exceção são rejeitados no backend. |
| CA14 Temas acessíveis | Cores inválidas nos modos claro/escuro são bloqueadas e o editor oferece correção. |
| CA15 Teclado e leitor de tela | É possível buscar, favoritar, editar e reordenar com feedback de foco e movimento. |
| CA16 Convites e acesso assistido | Convite expirado/revogado não ativa conta; aceite exige credencial provisionada e não redefine senha. S03 orienta o canal técnico. |
| CA17 Suspensão | Sessões revogadas falham na próxima chamada; destino externo continua sujeito ao seu próprio controle. |
| CA18 Upload | Arquivo falso, grande, SVG ou de outro usuário é rejeitado; arquivo válido não fica público. |
| CA19 Propriedade | Transferência mantém exatamente um proprietário ativo mesmo sob chamadas simultâneas. |
| CA20 Recuperação operacional | Backup restaurado permite login, catálogo e painel de teste dentro das metas definidas. |
| CA21 Limites e busca | Busca cobre todo o catálogo autorizado e os limites são aplicados pela API. |
| CA22 Reset do painel | Cada escopo preserva links e favoritos conforme a regra da seção 15.3. |
| CA23 Validação de JWT | Token expirado, adulterado, com algoritmo, emissor, audiência, contexto ou tipo incorretos é rejeitado. |
| CA24 Renovação e revogação | Refresh rotaciona, expiração absoluta é respeitada e sessão revogada não renova; access ainda válido também é rejeitado após revogação. |
| CA25 Painel dos programadores | Membro, editor, admin e proprietário comuns recebem 403 nas rotas técnicas, inclusive por chamada direta. |
| CA26 Troca administrativa de senha | Exige programador reautenticado, alvo e motivo; revoga todas as sessões e nunca registra ou devolve a senha atual. |
| CA27 Cookies necessários | Aviso aparece na primeira visita, explica finalidades e registra ciência; seus cookies de preferência nunca autenticam. |
| CA28 Cookies opcionais | Sem aceite, após recusa ou após retirada, scripts/cookies opcionais permanecem desligados; login continua disponível. |
| CA29 Política e preferência | Mudança material solicita nova escolha; preferência inclui versão e data e pode ser revista em S08 ou no rodapé. |
| CA30 Concorrência e credenciais | Renovação concorrente não causa rotação dupla; usuário comum não consegue trocar a própria senha nem por endpoint antigo. |

Testes unitários cobrem precedência visual, validação de URL, regras de permissão, validação de JWT e escolha de cookies. Testes de integração usam PostgreSQL real para transações, índices, restrições e acesso entre contas. Playwright cobre as jornadas críticas em desktop e mobile. Revisão manual de teclado, contraste e leitor de tela complementa os testes automatizados. Não é necessário um teste isolado para cada componente visual sem regra relevante.

## 19 Plano de desenvolvimento

Estimativa inicial: sete a dez semanas para uma pessoa experiente em dedicação integral, com apoio pontual de design e disponibilidade da empresa para decisões. É uma hipótese de planejamento; a estimativa já inclui painel técnico, JWT em cookies e preferências de cookies; SSO, migração volumosa ou novas permissões por departamento exigem reestimativa.

| Marco | Resultado demonstrável | Dependências |
| --- | --- | --- |
| M0 Alinhar produto | Confirmar pendências críticas, catálogo inicial, identidade e wireframes de S01, S04 e S05. | Responsável da empresa. |
| M1 Fluxo completo básico | Provisionamento técnico mínimo, convite, login JWT em cookies, aviso inicial, catálogo com um link e inclusão no painel. | Banco, email de homologação, assinatura de JWT e sessão revogável. |
| M2 Catálogo administrável | S09, grupos, tags, destaques, busca, arquivamento e papéis. | Regras de escopo e auditoria. |
| M3 Painel individual | S04 e S06, links próprios, favoritos, grupos e ordenação com concorrência. | Modelo de inclusão e isolamento. |
| M4 Personalização | S07 e S11, tokens, uploads, prévia, contraste e responsividade. | Assets privados e decisões de identidade. |
| M5 Administração e qualidade | S08, S10, S12 e S13 a S16 completos, trocas administrativas de senha, política/preferências de cookies, retenção, testes e recuperação. | Equipe técnica, procedimento de entrega de credenciais e serviços definidos. |
| M6 Piloto e lançamento | Piloto com 5 a 10 pessoas, correções e liberação gradual. | Catálogo revisado e suporte responsável. |

O primeiro fluxo deve funcionar de ponta a ponta antes de ampliar estilos ou telas. O plano cobre implementação futura; esta entrega é a especificação do produto.

## 20 Riscos e respostas de produto

| Risco | Consequência | Resposta prevista |
| --- | --- | --- |
| Personalização excessiva | Interface ilegível ou difícil de manter. | Tokens fechados, presets, prévia e validação de contraste. |
| Catálogo abandonado | Links errados reduzem confiança. | Responsável por link e revisão periódica do catálogo. |
| Confusão entre pessoal e oficial | Usuário acredita ter alterado o endereço para todos. | Selo de origem, domínio visível e ações com escopo explícito. |
| Erro de autorização | Exposição de dados privados. | Filtros por escopo em todas as consultas e testes com contas distintas. |
| Duas sessões editam ordem | Preferências são perdidas. | Versões, transações e tratamento explícito de conflito. |
| Empresa já exige identidade corporativa | Login local não atende à política. | Confirmar IdP antes de construir autenticação definitiva. |
| Indisponibilidade do portal | Colaborador perde seu ponto de entrada. | Backup, monitoramento, plano de recuperação e catálogo revisado. |
| URL aponta para recurso sensível | Usuário confunde link visível com permissão real. | Permissões continuam no serviço de destino; validar audiência ao cadastrar. |
| Custos de fornecedores indefinidos | Prazo ou orçamento insuficiente. | Escolher hospedagem, banco, storage e email antes de fechar a estimativa. |
| Vazamento de JWT ou refresh reutilizado | Acesso indevido ou persistência após suspensão. | Cookies HttpOnly, validação completa, rotação e revogação consultada no servidor. |
| Operação técnica na conta errada | Perda de acesso de um colaborador. | Identificação do alvo, reautenticação, motivo, confirmação e auditoria. |
| Consentimento genérico de cookies | Opcionais ativados sem escolha específica. | Categorias reais, opcionais desligados, registro versionado e retirada simples. |

## 21 Decisões pendentes da empresa

O PRD pode orientar desenho e planejamento com as premissas atuais. Os itens de acesso e infraestrutura devem ser resolvidos antes da implementação correspondente.

| Tema | Informação necessária | Padrão provisório |
| --- | --- | --- |
| Identidade | Nome da empresa/produto, logo, cores e domínio do portal. | Identidade neutra e nome descritivo. |
| Volume | Quantidade de pessoas, sites, sistemas e acessos simultâneos. | Capacidade da seção 16. |
| Login | Confirmar apenas eventual exigência futura de MFA/SSO e responsáveis pelas chaves. | JWT em cookies e credenciais locais administradas pelos programadores já definidos. |
| Acesso | Recursos visíveis a todos ou por departamento; necessidade de VPN. | Todos os membros ativos veem os links oficiais; pessoal é privado. |
| Rede | Uso de intranet, HTTP e portas especiais. | HTTPS público; exceções internas cadastradas por administrador. |
| Administração | Identificar proprietário, editores e contas da equipe de programadores. | Administração do catálogo separada do papel técnico DEVELOPER_ADMIN. |
| Catálogo | Lista inicial de links, descrições, grupos e responsáveis. | Exemplos de Webmail, Trello, RH, sites e documentação. |
| Infraestrutura | Hospedagem, região, orçamento, storage e provedor de email. | Containers e serviços gerenciados compatíveis. |
| Privacidade | Política de retenção, fornecedores e responsáveis internos. | Prazos propostos na seção 12.4. |
| Marca | Se haverá limites corporativos para personalização individual. | Liberdade dentro dos tokens e da acessibilidade. |
| Migração | Origem, volume e qualidade dos links existentes. | Carga inicial administrativa; importador fica para evolução. |
| Público externo | Se clientes também precisarão de uma página pública. | Portal exclusivamente privado no MVP. |
| Suporte de credenciais | Canal seguro para identificar solicitante, entregar senha e recuperar acesso de programadores. | Trocas técnicas ou administrativas conforme ADMIN-USERS.md, com reautenticação e auditoria. |
| Política de cookies | Texto, responsável, prazo final de retenção e eventual necessidade de cookies opcionais. | Apenas necessários no MVP; aviso e registro de ciência; opcionais futuros só com aceite. |

## 22 Critérios de lançamento e conclusão

O MVP estará pronto para lançamento quando os requisitos obrigatórios estiverem demonstrados, os cenários de autorização e privacidade passarem, o catálogo inicial estiver revisado e o piloto comprovar as tarefas principais. Falhas que permitam acesso entre contas, perda de dados ou remoção do último proprietário impedem lançamento.

Também serão necessários domínio e TLS, emails de convite verificados em produção, chaves JWT protegidas, trocas de senha testadas pelo painel técnico e aviso/preferências de cookies ativos, monitoramento, backup restaurado em teste, documentação de operação e um responsável pelo catálogo e pelo suporte. Migrações deverão ser reproduzíveis desde um banco vazio e a política de retenção precisa estar configurada.

A liberação começa com proprietário e editores, segue para 5 a 10 colaboradores e depois para o restante da empresa. O piloto avalia facilidade de encontrar links, entendimento de oficial versus pessoal e sucesso da personalização. A lista inicial deve ser revisada mensalmente; a frequência pode mudar conforme o uso.

## 23 Rastreabilidade e materiais de apoio

| Pedido | Cobertura no PRD |
| --- | --- |
| U01 Centralizar sistemas | Seções 5, 6, F02, RF05 e RF07. |
| U02 Referência balta.io | Seção 2.3 e hierarquia da seção 10. |
| U03 Personalização | Seção 10, RF12 a RF15 e F06. |
| U04 Contas | Seções 4, 11 e 12; F01 e F07. |
| U05 Favoritos e organização própria | Seção 9; F03/F04; RF08 a RF11 e RF22. |
| U06 Stack | Seções 13 a 17. |
| U07 Skills | Instalação local do pacote e aplicação descritas abaixo. |
| U08 JWT com cookies | Seções 11.2, 12 e 15.1; RF01/RF29; CA23/CA24. |
| U09 Aceite de cookies | Seções 12.5 e 15.5; S16/F09; RF30/RF33; CA27 a CA29. |
| U10 Programadores administram senhas | Seções 4.3 e 11.4; S13 a S15/F08; RF03/RF31/RF32/RF34; CA25/CA26/CA30. |

As 28 skills do pacote `codex-skills-for-claude.zip` foram instaladas no diretório `.agents/skills` deste projeto, preservando seus arquivos. O manifesto `skills-installation-manifest.json` registra caminhos e hashes. A instalação é local ao projeto; não altera configurações globais do computador nem instala serviços externos exigidos por algumas skills.

Foram aplicadas `replica-recon` para registrar o que foi observado e separar hipóteses, `replica-architect` para modelo de dados, API e ordem de desenvolvimento, e `replica-design` para tokens, estados e acessibilidade. `react-best-practices` apoiou as diretrizes de desempenho aplicáveis a React. As etapas de implementação dessas skills foram adaptadas ao escopo de elaboração de PRD; nenhum backend ou frontend foi declarado como construído.

As demais skills permanecem disponíveis para uso nas fases compatíveis de implementação. Scripts e instaladores do pacote não foram executados. O README contém orientações para Claude, mas esta instalação foi feita para o projeto no ambiente atual. As instruções do anexo foram tratadas como material de apoio ao pedido, sem autorizar publicação, implantação, contratação de serviços ou operações externas.

O pacote contém duas variantes com o nome declarado `replica-design`, em pastas diferentes. Ambas foram preservadas; a variante aplicada neste PRD foi `.agents/skills/replica-design/SKILL.md`. Ferramentas de 21st.dev, deploy e outros serviços citados nas demais skills precisam ser configuradas apenas quando uma tarefa futura exigir seu uso.

Materiais complementares: `replica/recon.md`, `replica/features.csv` e `replica/architecture.md`. Fonte visual: [Links do balta.io](https://balta.io/links), observada em 30 de novembro de 2026.
