# Revisão anterior ao PR — 01/12/2026

Comparação da implementação com `main` (`60aa850`, commit inicial vazio), incluindo o inventário completo de 177 arquivos: código, migrações, componentes, scripts, infraestrutura, contratos, documentos e referências. A revisão em dois eixos foi uma autoavaliação assistida; não substitui aprovação independente do outro desenvolvedor. O PR permanece draft.

## Standards

- **Média, corrigida — referências de imagens incompletas:** `server/asset-references.ts` ignorava `Dashboard.homeOverrides.items[*].styleOverrides.icon`. O worker e a exclusão manual podiam apagar uma imagem ainda usada. A contagem agora inclui esses dados com consulta parametrizada restrita à organização, além de ícones nos estilos dos links. A regressão envelhece uma imagem em uso, executa o worker real e observa pela API leitura preservada, exclusão bloqueada e liberação após retirar a referência.
- **Média, pendente — retenção dos primeiros 50 membros:** `server/worker.ts` seleciona até 50 associações elegíveis; após purgar seus dados, elas continuam elegíveis. Sem cursor ou filtro por conteúdo remanescente, outros membros podem não ser processados. Requer definir progressão e testar mais de 50 associações antes de operação definitiva com dados reais.
- **Média, pendente — varredura dos primeiros 100 assets:** `server/worker.ts` seleciona os 100 mais antigos antes de verificar referências. Se permanecem usados, assets órfãos posteriores podem nunca ser examinados. Requer paginação/progresso da varredura e regressão acima de 100 arquivos. A consulta adicional de referências deve ser medida com volume representativo.

O histórico completo foi verificado para padrões fortes de chave privada e tokens Railway/GitHub/AWS/Slack e para arquivos `.env`/`.local`: 315 blobs históricos examinados, sem correspondências. Exemplos de ambiente contêm placeholders; credenciais e backups privados permanecem ignorados. O pacote de identidade preserva a licença OFL. A inspeção textual/metadados do PDF não identificou segredo concreto, mas não equivale a uma revisão visual integral de todas as páginas.

## Spec

- **Média, corrigida — aparência pública ausente:** `docs/PUBLIC-PAGE-ADMIN.md` promete aparência editável. A projeção de `server/home.ts` omitia `style` e `LinkRow` não o renderizava. Agora cores, borda, formato e sombra corporativos validados chegam ao visitante; `style.icon` é omitido para manter o ícone corporativo validado como fonte. A regressão HTTP falhou antes da correção e passou depois.
- **Média, corrigida — ícones oferecidos e rejeitados:** o seletor oferecia `Instagram`, `Youtube` e `Linkedin`, ausentes na validação de `server/domain.ts`. A lista agora aceita os três; regressões cobrem criação pessoal e oficial com cada opção. Os mesmos caminhos de validação atendem a edição.
- **Média, pendente — recuperação de conflito 409:** `src/components/space-link-dialog.tsx` e `src/components/saved-link-picker.tsx` mantêm versões capturadas na abertura. Após conflito, novas tentativas podem continuar usando versão antiga, e fechar perde a entrada. O plano 001 exige recarregar/reaplicar a intenção. Implementar atualização explícita das versões preservando o rascunho, sem sobrescrita silenciosa, antes do lançamento definitivo.

## Validação e publicação

Lint, tipos e build aprovados. Testes direcionados: home 9, espaço 7, página unificada 10. Suíte completa Docker Linux/PostgreSQL 17: **54 testes aprovados**, cinco arquivos. Os testes novos são regressões HTTP e de fluxo com worker real, com falha observada antes da correção.

A primeira execução remota em Windows passou instalação, geração, lint e tipos, mas falhou no início do PostgreSQL nativo com código 1. O check foi ajustado para Ubuntu e `npm run docker:test`, usando o ambiente Linux/Compose validado. O resultado remoto atualizado deve ser conferido no PR; não considerar o resultado da primeira execução como aprovado.

A branch completa foi enviada ao remoto indicado pelo usuário. `main` foi criada somente no commit vazio após autorização explícita e definida como base padrão. Nenhum merge ou push da implementação diretamente para `main` ocorreu. As proteções atuais foram consultadas: sem rulesets e sem proteção clássica de `main`. A aplicação de proteção/regras obrigatórias exige autorização específica e não foi realizada nesta tarefa.

Web e worker do ambiente Railway `apresentacao` acompanham `ruandiegl/linktree-mosaico` / `feat/centralizador-links`; banco, bucket, domínio e segredos existentes foram preservados. Sem novas migrações nestas correções. SMTP, backups agendados/PITR, alertas e revisão humana independente permanecem pendentes conforme a documentação operacional.
