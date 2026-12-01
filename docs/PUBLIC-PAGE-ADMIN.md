# Administração da página pública

Entrega local em **01/12/2026**, branch `feat/centralizador-links`, sobre `15c7b27`.

## Conta e acesso

Foi criada e ativada a conta local **`pagina@mosaico.local`**, com nome **Gestão da página pública**, papel empresarial **EDITOR** e papel de plataforma **USER**. O usuário escolheu uma conta separada. A senha aleatória está somente em `.local/acesso-pagina-publica.txt`, ignorado pelo Git; o arquivo não faz parte da imagem Docker.

Acesso: **http://localhost:5174/admin/pagina-publica**. Sem sessão, o endereço abre o login e retorna à administração depois de entrar. Também existe **Gerenciar página pública** no menu da conta empresarial. Use a mesma entrada comum de login; o acesso técnico permanece separado.

O provisionamento ocorreu pelas APIs existentes da equipe técnica, seguido de convite com papel EDITOR e aceitação usando a credencial provisionada. O worker entregou somente uma prévia local. Nenhum email real foi enviado, e nenhuma senha existente foi alterada. O novo usuário não recebeu gestão de membros nem acesso à plataforma técnica. O papel EDITOR também mantém as permissões existentes sobre o catálogo oficial da empresa.

## Usar

- **Links e categorias:** mostra somente os registros escolhidos para a página inicial, com estado publicado/oculto. Adicione nome, descrição, endereço, ícone e aparência; novos links dessa tela já iniciam como públicos. A escolha **Oculto para visitantes** suspende a publicação sem apagar o registro. Arquivamento e restauração continuam disponíveis.
- **Grupos e tags oficiais / Ordem oficial:** ferramentas existentes para organizar categorias e ordem do catálogo. A ordem geral também pode conter outros recursos empresariais; a página pública mantém somente os links autorizados.
- **Cabeçalho e redes sociais:** altere nome, descrição e logo; adicione/remova até 12 canais, escolha ícones padrão ou de marcas e reorganize pelos botões de subir/descer. Salve para publicar as alterações. Rascunhos são preservados ao alternar as duas abas.
- **Logo:** PNG, JPEG ou WebP, até 2 MB conforme a validação existente. O upload permanece privado até marcar a publicação e salvar. **Usar logo original** retoma a marca fornecida no projeto.

Nome e descrição são a identidade compartilhada da organização, também usada na apresentação autenticada. Cores e configurações empresariais existentes são preservadas ao salvar essa página. As redes sociais aceitam endereços HTTPS públicos; os ícones do cabeçalho usam a biblioteca, e os cards continuam aceitando ícones enviados. Uma lista vazia remove os atalhos sociais do cabeçalho.

Os três destinos de demonstração anteriores continuam como padrões quando ainda não existe configuração. A partir do primeiro salvamento, os canais passam a ser lidos da configuração da organização no banco. A tela pública continua sem pesquisa, filtros, edição, favoritos ou contagem de links.

## API, permissões e dados

- `GET/PATCH /api/v1/admin/home`: leitura/edição para OWNER, ADMIN ou EDITOR da organização desta implantação, no contexto PORTAL. Conta comum, sessão técnica e outras empresas são recusadas.
- O PATCH valida a versão da organização, URLs e finalidade/propriedade do logo; retorna conflito 409 quando os dados mudaram. Alterações são auditadas com o ator autenticado.
- Preferências dos canais ficam em `Organization.theme.publicHome.socialLinks`, usando o JSON já existente; não houve migração de schema. O endpoint público projeta somente os campos públicos necessários.
- Editores passaram a poder enviar `CORPORATE_LOGO`, além de `CORPORATE_ICON`. O envio não torna um arquivo público automaticamente. Fundos corporativos e gestão de pessoas continuam com as permissões administrativas anteriores; exclusão de logos também mantém a regra anterior.
- O filtro `homepage=true` do catálogo administrativo seleciona somente os registros destinados à página inicial. O catálogo geral continua no endereço anterior.

## Verificação e revisão

- Falha observada antes da implementação: o editor recebia 403 ao consultar a configuração pública. O primeiro fluxo passou depois de criar o endpoint com permissão própria.
- `npm test`: **50 testes aprovados** em PostgreSQL nativo isolado. Após o ajuste de escopo do catálogo, os nove testes de página pública foram repetidos e aprovados.
- `npm run docker:test`: **50 testes aprovados** na composição isolada com o escopo final do catálogo. Inclui publicação por editor, isolamento entre empresas/contextos, URLs inválidas, logo pessoal recusado, logo público autorizado/revogado, lista social vazia e conflito de versão.
- Lint, typecheck, geração OpenAPI (**71 rotas**) e build real Docker aprovados. A imagem compila frontend e servidor. `git diff --check` sem erros.
- No **BrowserOS neo**, a conta criada entrou pelo endereço administrativo; foram conferidos seis cards públicos sem ações pessoais, formulário de novo link com publicação pública, cabeçalho/redes, adição de canal, escolha de ícone de marca, remoção do rascunho e salvamento. O rascunho sobreviveu à troca de abas. A auditoria confirmou o salvamento pela nova conta; os canais de demonstração foram preservados.

Diff revisado: autorização, escopo da organização, projeção pública, upload/leitura de arquivos, controle de versão, preservação de tema, formulários, navegação e contrato. Corrigidos durante a verificação: ausência de permissão de upload de logo para editor, presença de recursos pessoais na administração e largura das abas em telas estreitas. Não foram identificados achados críticos/altos remanescentes no escopo revisado. Novos ensaios em aparelhos físicos não foram realizados.

Esta autoavaliação não substitui revisão independente. Não há remoto, PR, Preview hospedada ou configuração de produção; nenhuma entrega remota ou merge foi executado.
