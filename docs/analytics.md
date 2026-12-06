# Estatísticas do Mosaico Links

A integração usa Product Analytics e Web Analytics do PostHog. Registra visitas, navegação entre páginas, métricas Web Vitals e cliques nos links **públicos** pelo identificador do link. Cliques pessoais, destinos, títulos, descrições, campos de formulários, parâmetros de URL e fragmentos não são enviados. A página de convite não inicia a coleta. Gravação de sessões e captura de erros estão desativadas.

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
3. Nas preferências, permita estatísticas. Verifique `$pageview`, `$pageleave`, `$web_vitals` e `link_clicked` no PostHog; este último contém somente o ID e o escopo público.
4. Navegue entre páginas: deve haver uma visita por mudança de caminho, sem duplicação por renderizações do React. Parâmetros e fragmentos não devem aparecer nos eventos.
5. Retire a autorização, salve e abra outro link: novos eventos devem parar.

No PostHog, restrinja as URLs autorizadas aos domínios da implantação e filtre `environment = development`/localhost ao analisar tráfego real. O projeto usa o host direto de ingestão; um proxy no domínio do site pode ser avaliado posteriormente para reduzir bloqueios por extensões.
