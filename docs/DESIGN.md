# Direção visual

Portal interno da Mosaico Labs. A tarefa principal é encontrar e abrir um recurso; o painel pessoal é o ponto de entrada após autenticação.

## Tokens e composição

- Floresta `#173e32`: identidade e ações principais.
- Folha `#d6edce`: superfícies de acolhimento.
- Papel frio `#f5f8f6`: plano de fundo.
- Branco `#ffffff`: conteúdo e formulários.
- Grafite verde `#183c30`: texto principal.
- Âmbar `#daa65e`: detalhe da marca, sem uso como texto em fundo claro.

Manrope variável, hospedada localmente, traz uma voz humana ao ambiente corporativo. Hierarquia alinhada à esquerda, títulos de 28–36 px, corpo de 16 px e metadados legíveis.

```text
Marca e navegação  | Busca e conta
                  | Saudação e adicionar link
Meu painel        | Favoritos de acesso rápido
Empresa           | Grupos pessoais
Meus links        | Cartões com domínio e origem
Aparência         |
Administração     | Preferências de cookies
```

Os cartões são atalhos, sem métricas decorativas. A personalidade fica na marca em mosaico e nos ícones das ferramentas; o restante é discreto. Essa direção substitui o padrão de marketplace retornado pela pesquisa, inadequado ao portal privado. A pesquisa confirmou a utilidade de busca, categorias e cores verificadas; não adotamos seus CTAs comerciais.

Componentes oficiais `@shadcn`, preset `radix-nova`, com tokens semânticos. Formulários usam FieldGroup e Field; diálogos usam títulos; estados vazios usam Empty; feedback usa Alert e Sonner. Temas escuros são resolvidos por tokens, sem sobrescrever cores nos componentes.

## Fronteiras de teste

O PRD executado pelo usuário já define as fronteiras públicas na seção 18: API HTTP com PostgreSQL real, e jornadas de navegador. Os ciclos TDD posteriores à solicitação das skills trabalham nessas fronteiras, uma capacidade por vez. Fixtures são preparadas pelo comando público de seed; as asserções consultam a API, sem inspecionar tabelas. O código anterior à adoção explícita de TDD recebe testes de regressão, sem alegar que foi escrito primeiro pelo teste.
