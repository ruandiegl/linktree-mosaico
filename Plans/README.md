# Planos do linktree

Planejamentos de implementação deste projeto. Cada solicitação de um novo planejamento recebe um arquivo no formato `[nome-da-tarefa]-NNN.md`.

## Numeração

- Usar três dígitos inicialmente: `001`, `002`, `003` e assim por diante.
- O índice é sequencial para a pasta inteira, mesmo quando o nome da tarefa muda.
- Antes de criar um plano, consultar os arquivos existentes e usar o maior índice encontrado mais um. Não sobrescrever outro planejamento nem reutilizar números.
- Atualizar um arquivo anterior somente quando a solicitação for explicitamente uma edição daquele plano.
- Guardar imagens de apoio em `referencias/`, com o índice do plano no nome.

## Índice

| Índice | Tarefa                                             | Plano                                                                | Situação                                                        |
| ------ | -------------------------------------------------- | -------------------------------------------------------------------- | --------------------------------------------------------------- |
| 001    | Simplificar a experiência para o formato Linktree  | [simplificar-linktree-001.md](simplificar-linktree-001.md)           | Implementado localmente; validação em docs/DELIVERY.md.         |
| 002    | Editar o espaço na própria apresentação Linktree   | [editar-espaco-linktree-002.md](editar-espaco-linktree-002.md)       | Implementado localmente.                                        |
| 003    | Unificar a página principal e suavizar a navegação | [unificar-pagina-principal-003.md](unificar-pagina-principal-003.md) | Implementado localmente; validação em docs/UNIFIED-HOME-003.md. |
| 004    | Conteinerizar o banco e a API com Docker           | [conteinerizar-banco-api-004.md](conteinerizar-banco-api-004.md)     | Implementado localmente; validação no Neo pendente.             |
| 005    | Remover o layout de CRM                            | [remover-layout-crm-005.md](remover-layout-crm-005.md)               | Implementado e validado localmente; entrega no PR #1.           |
| 006    | Mapear cliques no PostHog                          | [mapear-cliques-posthog-006.md](mapear-cliques-posthog-006.md)       | Implementação e validação em andamento.                         |

O próximo novo planejamento deve usar o índice **007**.

O plano **001** foi atualizado com a [identidade da Mosaico enviada pelo usuário](referencias/mosaico-identidade-001/README.md). Esta é uma revisão do mesmo planejamento; não consome um novo índice.
