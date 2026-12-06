# Estatísticas do Mosaico Links

A integração usa Product Analytics e Web Analytics do PostHog. Registra visitas, navegação, Web Vitals, nomes/categorias dos links **públicos**, redes sociais e controles. Cliques pessoais, destinos, descrições, campos de formulários, parâmetros de URL e fragmentos não são enviados. Convites não iniciam a coleta; gravação de sessões e captura de erros permanecem desativadas.

## Onde acompanhar

- [Mosaico — Links e cliques](https://us.posthog.com/project/795309/dashboard/2465399): visitas à home, cliques em links/redes, ranking por nome, evolução diária, categorias e controles. Também acessível por **Estatísticas** no menu administrativo do portal.
- [Mapa visual da página pública](https://us.posthog.com/project/795309/heatmaps/MuSi2Oog): capturas em 390px e 1440px; escolher cliques e o período desejado no visualizador.
- [Activity](https://us.posthog.com/project/795309/activity/events): detalhes de cada evento.

O painel usa consultas nativas com janela inicial de 30 dias e filtros do host publicado + `environment = production`; localhost fica fora. Os contadores são relatórios operacionais, sem definição canônica aprovada no catálogo. A configuração e os identificadores dos gráficos estão em `analytics-dashboard.json`.

| Evento                | Informações registradas                                                                                                                                                |
| --------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `link_clicked`        | ID, nome/categoria públicos, posição na lista pública e destaque. Após login, usa os dados originais do link PUBLIC + showOnHomepage, sem rótulos/categorias pessoais. |
| `social_link_clicked` | Nome da rede oficial e posição; sem endereço de destino.                                                                                                               |
| `ui_interaction`      | Controle predefinido, tema validado ou rota normalizada; sem texto digitado.                                                                                           |
| `$$heatmap`           | Somente x/y/type/target_fixed de cliques na home anônima, com URL sem query/hash.                                                                                      |

Os nomes e mapas começam com esta versão; os dados anteriores não são reconstruídos. As métricas representam quem autorizou estatísticas, podem conter tráfego de validação e podem demorar alguns minutos para aparecer.

## Mapa visual e proteção dos formulários

A captura fica restrita a `https://web-apresentacao.up.railway.app/`, no plano gratuito existente. O SDK só habilita o mapa após confirmar a sessão deslogada, na home, sem menus ou modais abertos. Abrir login, conta, navegação ou preferências suspende a coleta e descarta o buffer; fechar retoma somente se a página ainda for pública e autorizada. Uma falha ao suspender desativa o mapa até recarregar. Somente coordenadas de cliques são enviadas: sem movimentos do mouse, texto, atributos ou conteúdo dos campos. As áreas autenticadas não alimentam o mapa.

A política versão 3 descreve essa coleta e exige nova escolha antes de ativá-la. A migração preserva políticas personalizadas. Manter **Enable heatmaps for web** desligado globalmente: abas com versões anteriores não possuem essas proteções. O cliente novo habilita explicitamente `capture_heatmaps` apenas no contexto seguro, prevalecendo sobre o padrão global. Manter **Only listed URLs** com a home exata; verificar a ingestão real após o deploy sem ligar a coleta para clientes antigos.

## Configuração

O projeto PostHog está identificado em `posthog.json`. O fluxo oficial de instalação e verificação é `hog setup`; a autenticação da CLI fica fora do repositório.

Defina as variáveis opcionais antes do build do Vite:

```dotenv
VITE_POSTHOG_PROJECT_TOKEN=<token público de ingestão do projeto>
VITE_POSTHOG_HOST=https://us.i.posthog.com
```

Use `.env.local` no desenvolvimento, `.env.docker.local` para Docker ou as variáveis do serviço **web** no Railway. Nunca use uma chave pessoal do PostHog nessas variáveis: os valores `VITE_*` são públicos no navegador. Docker e Railway recebem os valores como argumentos de build; alterar uma variável exige reconstruir a imagem. Sem configuração, o site continua funcionando e a coleta fica desativada; em desenvolvimento, uma tentativa de habilitar analytics informa a variável ausente no console.

## Preferências de cookies

A API mantém um recibo assinado de consentimento. O SDK só é inicializado após `recorded: true` e `analytics: true` na versão atual da política. Login, rolagem e o antigo botão de ciência não autorizam estatísticas. A pessoa escolhe **Só necessários** ou **Permitir estatísticas**, com a mesma facilidade, e pode mudar em **Preferências de cookies** no rodapé. Uma nova versão material da política exige nova escolha. A migração preserva textos personalizados e atualiza o texto padrão anterior.

A identificação usa apenas o UUID da conta, sem nome ou email. O SDK gera os identificadores anônimos e a identidade é reiniciada ao sair ou trocar de conta. O envio é assíncrono e não condiciona a abertura dos links.

Ao salvar uma recusa, a coleta para imediatamente no navegador, inclusive se a API estiver indisponível. A preferência local necessária `mosaico-analytics-denied` preserva essa retirada após recarregar; somente uma nova autorização salva com sucesso remove o bloqueio. O recibo do servidor continua registrando a escolha e a versão da política.

## Verificação

1. Abra a página sem escolha anterior: não deve haver requisições ao PostHog.
2. Escolha **Só necessários**, navegue e abra links: a coleta continua desativada.
3. Nas preferências, permita estatísticas. Clique em um link público, uma rede e abra o menu: verifique `$pageview`, `link_clicked`, `social_link_clicked` e `ui_interaction`, com nomes legíveis e sem destinos ou conteúdo privado.
4. Navegue entre páginas: deve haver uma visita por mudança de caminho, sem duplicação por renderizações do React. Parâmetros e fragmentos não devem aparecer nos eventos.
5. Retire a autorização, salve e abra outro link: novos eventos devem parar.
6. Na home deslogada publicada, clique em áreas públicas e confira o mapa. Abra o login e interaja com o formulário: essas coordenadas não devem entrar no mapa. Repita após fechar, navegar, entrar e sair da conta. No ambiente local, a lista de URLs do PostHog bloqueia a ingestão do mapa por design.

No PostHog, restrinja as URLs autorizadas aos domínios da implantação e filtre `environment = development`/localhost ao analisar tráfego real. O projeto usa o host direto de ingestão; um proxy no domínio do site pode ser avaliado posteriormente para reduzir bloqueios por extensões.
