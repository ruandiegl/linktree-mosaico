# Mapear cliques no PostHog — 006

## Resultado

Dashboard de acompanhamento no PostHog com nomes legíveis, ranking de links públicos e redes sociais, evolução diária, categorias e uso dos controles. Mapa de coordenadas da página inicial pública em desktop e celular. Acesso por Estatísticas no menu administrativo existente.

## Escopo de dados

- `link_clicked`: `link_id`, `link_scope`, `link_name`, `link_category`, `link_position`, `link_featured`. Na área autenticada, somente links oficialmente PUBLIC + showOnHomepage, usando dados originais e nunca os rótulos/categorias pessoais.
- `social_link_clicked`: `social_network`, `link_position`, sem destino.
- `ui_interaction`: `control_id`, `control_name`; tema restrito a light/dark/system e rotas normalizadas.
- `$$heatmap`: somente pontos click com x/y/type/target_fixed. URL exata da home, sem query/hash; sem movimentos do mouse, texto ou atributos dos elementos.

## Proteções

Consentimento explícito na política versão 3. Migração renova a escolha e preserva políticas personalizadas. Mapas apenas após resolver sessão deslogada, na home e sem modal/menu aberto; SDK indisponível mantém coordenadas bloqueadas. Convites, formulários, destinos e links pessoais fora da coleta; replay desativado.

## Entrega

1. Ampliar o cliente existente com metadados e eventos seguros.
2. Configurar o mapa somente para a URL pública, sem alterar plano de cobrança.
3. Criar e testar consultas nativas do PostHog, filtrando host publicado e environment production.
4. Expor o painel no menu administrativo, documentar filtros e limitações históricas.
5. Validar testes HTTP/SDK, Docker, lint, typecheck, build e fluxos no Neo; revisão técnica antes de publicar branch/PR e acompanhar deploy.

## Critérios

Sem coleta antes do aceite; retirada entre abas preservada. Nomes públicos e controles visíveis no PostHog; dados locais fora do dashboard. Mapa não retém cliques em login/modais ou conteúdo pessoal. Dados anteriores não são reconstruídos; gráficos com nomes começam com a nova versão.
