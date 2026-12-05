# Método: produção em lote (uma etapa, vários casos)

**Quando usar:** "ADV, lote de <etapa>" — a etapa com fila (gargalo no relatório do dia, na aba Produção ou em
`adv producao`), ou a rodada semanal do escritório. Em vez de tocar cada caso do começo ao fim, a equipe passa por
todos os casos de uma mesma etapa de uma vez: a referência da etapa é lida uma vez só, o padrão se repete e a fila anda.

## Passos

1. **Fila:** `adv producao` (onde está o gargalo) e `adv producao --etapa <etapa> --json` (os casos, do mais antigo
   na etapa). Regras e metas: `adv referencia producao --secao "Metas e limites"`. Diga ao advogado quantos casos
   entram no lote e quais (no máximo 8 por rodada; o resto fica para a próxima).
2. **Prazo primeiro:** caso com prazo fatal em até 5 dias úteis vai para o topo do lote, mesmo que seja mais novo.
3. **Agrupe por benefício** (BPC, rural, maternidade, aposentadoria): o agente da etapa trabalha um grupo de cada vez,
   com a referência do benefício lida uma vez para o grupo.
4. **Quem faz cada etapa:**

| Etapa | Quem | Entrega por caso |
|---|---|---|
| contato | `adv:atendimento` | resposta, urgência, documentos a pedir, consulta marcada |
| triagem | `adv:triagem` | triagem com a trilha sugerida |
| viabilidade, estrategia | `adv:estrategista` | viabilidade ou estratégia (trilha rápida: as duas juntas) |
| contratacao | `adv:contratacao` | proposta e contrato para aprovação |
| documentos | `adv:analista-documental` | `vinculos.json` e a lista do que ainda falta pedir |
| calculo | `adv:calculista` (ou o especialista do benefício) | cálculo com a data provável e a RMI |
| pesquisa | `adv:pesquisador-jurisprudencia` | teses conferidas (só as que a estratégia pede) |
| redacao | `adv:redator` | a peça do caso |
| revisao | `adv:revisor` | nota e veredito, **um caso por vez, cada um numa chamada nova** (independência) |
| protocolo | o advogado | lista de conferência: peça aprovada, prazo, documentos, procuração |

5. **Ondas:** até 3 agentes em paralelo, cada um num caso diferente (gravam pastas diferentes). Revisor nunca em
   paralelo com o redator do mesmo caso.
6. **Feche cada caso** antes de seguir: `adv caso etapa <próxima> --caso <pasta>` só com a entrega pronta e conferida;
   o que travou (documento faltando, decisão do advogado) vira `adv caso proxima` com responsável e data.
7. **Relatório do lote ao advogado:** quantos andaram, quais travaram e por quê, decisões pendentes dele, e como ficou a
   fila (`adv producao`). Nada é protocolado nem enviado: é o advogado quem assina e protocola.

## Rodada semanal sugerida

Segunda: contato e triagem · terça: documentos e cálculo · quarta: estratégia e pesquisa · quinta: redação ·
sexta: revisão e lista de protocolo. Ajuste ao escritório; o gargalo do dia tem prioridade.

**Pelo painel:** a advogada marca os casos na aba CASOS (☐ SELECIONAR) e o pedido chega com a lista das pastas: siga
este método só nesses casos. Ações sem IA (etapa, próxima ação, anotar, adiar, documentos, resumo) o próprio painel faz
com `adv lote`, depois da confirmação dela.
