# Linha de produção do escritório

O ADV trata cada caso como uma peça numa linha: ele passa pelas etapas na ordem (`referencias/caso.md`), cada etapa
tem um responsável (referência `roteamento`) e o revisor é o controle de qualidade no fim. Esta referência diz **como
a linha é medida** (`adv producao` e relatório do dia) e **como trabalhar a fila**
(método `lote`).

Metas e limites são **política do escritório, não regra legal**: os números abaixo são um ponto de partida para um
escritório pequeno. Ajuste ao seu ritmo com `adv config --meta <etapa>=<dias> --limite <etapa>=<n>` (`sem` tira,
`padrao` volta ao padrão). Fonte única: `METAS_PADRAO` e `LIMITES_PADRAO` em `lib/escritorio/producao.mjs` (o
teste `producao` compara com esta tabela).

## Metas e limites

| Etapa | Meta (dias corridos na etapa) | Limite (casos ao mesmo tempo) |
|---|---|---|
| `contato` | 2 | 10 |
| `triagem` | 3 | 6 |
| `viabilidade` | 3 | 6 |
| `contratacao` | 5 | 8 |
| `documentos` | 15 | 15 |
| `calculo` | 3 | 5 |
| `estrategia` | 3 | 5 |
| `pesquisa` | 3 | 5 |
| `redacao` | 5 | 5 |
| `revisao` | 2 | 3 |
| `protocolo` | 2 | 4 |
| `acompanhamento` | — | — |
| `pagamento` | — | — |
| `encerrado` | — | — |

Sem meta (—): etapas que esperam terceiros (INSS, Justiça, pagamento); o prazo delas é vigiado pela vigia, não pela linha.

## Como cada número é calculado

- **Casos na etapa:** casos cuja etapa atual é aquela (`caso.json`). **Acima do limite** quando passam do limite: a fila
  daquela etapa cresce mais rápido do que anda.
- **Há quanto tempo:** dias desde a última entrada do caso na etapa (`historico`), ou desde a criação do caso.
  **Acima da meta** quando passa da meta da etapa.
- **Tempo médio:** média dos dias das passagens já concluídas pela etapa no período (90 dias no `adv producao`, 30 no
  relatório do dia).
- **Mediana (P50) e P90:** percentil pelo posto mais próximo das mesmas passagens (`tempo_p50`, `tempo_p90`): metade
  levou até a mediana; 9 em cada 10, até o P90. A média esconde o caso que travou; o P90 mostra.
- **Vazão:** casos que chegaram a `protocolo` no período, e por semana; e casos encerrados.
- **Retrabalho na revisão:** das saídas da etapa `revisao` no período, quantas voltaram para uma etapa anterior
  (peça REPROVADA). Acima de 30% indica que a redação ou a estratégia precisam de ajuste, não só a peça.
- **Retrabalho por agente:** cada correção da reprovação traz `[agente · critério]` (referência `revisao`); na volta da
  revisão o `adv caso etapa` guarda as marcas no histórico. O `adv producao` soma, por agente, as correções, as
  reprovações em que ele aparece e os critérios; e o total por critério. Reprovação sem marcas conta em "sem registro".
- **Gargalo:** a etapa (com meta) que mais segura casos: primeiro a que está acima do limite; depois, a com mais casos
  acima da meta; depois, a com o caso mais antigo.

## Indicadores de eficácia e de efetividade

A linha acima mede **produtividade** (volume e tempo). Dois indicadores medem se o trabalho **cumpriu o que importa** e
**deu resultado**. Saem de `adv producao` (e do `--json`); só leitura, sem estimativa: sem dado, o número não aparece e o
`n` mostra quantos casos o sustentam.

### Eficácia: prazos cumpridos

Prazos com vencimento na janela (padrão 90 dias), de `caso.prazos` (`interno`, `vencimento`, `cumprido_em`).

| Indicador | Como é calculado | Meta |
|---|---|---|
| **No interno** | cumprido até o prazo interno (2 dias úteis antes do fatal) | o maior possível |
| **No fatal** | cumprido depois do interno, até o último dia | — |
| **Perdidos** | cumprido depois do fatal, ou vencido sem cumprir | **0** (referência `controladoria`: tolerância zero) |
| **% no prazo** | (no interno + no fatal) ÷ (no interno + no fatal + perdidos); `n` é o denominador | 100% |
| **Abertos / sem dupla conferência** | prazos ainda a cumprir e quantos sem `conferido_por` | 0 sem conferência |

Prazo marcado como cumprido sem `cumprido_em` (anterior a este registro) fica fora da taxa e é contado à parte. Um prazo
perdido aparece nominalmente no relatório: é o único indicador que exige ação no mesmo dia.

### Efetividade: desfecho dos casos

Ao terminar, registre como o caso acabou: `adv caso desfecho --caso <pasta> --resultado <resultado> [--em AAAA-MM-DD]
[--valor <reais recuperados>] [--nota "..."] [--por "<nome>"]`. O `adv caso verificar` avisa quando um caso está
`encerrado` sem desfecho.

| Resultado | Conta como | Quando usar |
|---|---|---|
| `concedido` | favorável | benefício concedido (administrativo) |
| `procedente` | favorável | ação julgada procedente |
| `acordo` | favorável | acordo homologado |
| `parcial` | parcial | concedido em parte (valor, período ou pedido) |
| `indeferido` | desfavorável | indeferido sem reversão |
| `improcedente` | desfavorável | ação julgada improcedente |
| `desistencia` | neutro | o cliente desistiu ou foi recusado na viabilidade |
| `arquivado` | neutro | arquivado sem mérito |

- **Taxa de êxito** = favoráveis ÷ (favoráveis + parciais + desfavoráveis). Os neutros ficam fora (não dizem nada sobre a
  qualidade do trabalho). Por benefício, ordenada pelo maior número de casos.
- **Amostra pequena:** com menos de 10 casos na base, o painel e o relatório dizem "relato, não indicador". Uma taxa de
  4 em 5 não prova nada; só serve para olhar os casos, um a um.
- **Valor recuperado:** soma do `--valor` dos casos favoráveis e parciais (atrasados e valores obtidos; sem valor, não
  entra). É o que o cliente obteve, não honorário.
- **Janela:** o desfecho entra pela data `em`. Para efetividade a janela de 90 dias é curta: use `--janela 365`.
- Dados do cliente nunca entram: só contagens e valores agregados (LGPD).

### Eficiência: onde o caso espera e quanto a IA é chamada

- **Quem tem a bola:** cada etapa tem um dono (política do escritório, não medição): `equipe` (contato, triagem, cálculo,
  estratégia, pesquisa, redação, revisão), `advogada` (viabilidade, contratação, protocolo), `cliente` (documentos) e
  `terceiros` (acompanhamento e pagamento: INSS e Justiça). Ajuste com `adv config --bola documentos=equipe,contratacao=cliente`
  (`padrao` volta). O `adv producao` soma os **dias-caso** que os casos passaram com cada dono na janela e lista os casos
  **esperando a advogada** (há mais tempo primeiro). É onde o caso espera, não quem "demora": tempo de terceiros ninguém do
  escritório controla; tempo da advogada é decisão, assinatura e protocolo.
- **Chamadas de IA:** o coordenador registra cada agente chamado (`adv caso agente`, veja `roteamento`); o `adv producao`
  conta por modelo, agente e etapa e mostra o % de `opus`. **Conta chamadas, não custo** (o ADV não vê tokens): o valor está
  na conta do Claude. Sem registro, aparece "nenhuma registrada" e nada é estimado.
- **Como agir:** muito tempo com a advogada → reservar uma hora fixa por dia para decidir, assinar e protocolar (e usar o
  `FOCO AGORA`); muito tempo com o cliente → antecipar o pedido de documentos (agente `relacionamento`); `opus` acima do
  esperado numa etapa → conferir se aquele agente precisa mesmo do modelo maior (tabela do `roteamento`, e eval antes de trocar).

### Limite: a eficiência não corta a segurança

Ganhar tempo nunca justifica pular a dupla conferência de prazo, a revisão independente ou a conferência de citações. Se
um indicador de produtividade melhora enquanto os **perdidos** ou o **retrabalho** pioram, a melhora é falsa.

## Como agir

1. Gargalo ou fila acima do limite → método `lote` naquela etapa ("ADV, lote de <etapa>").
2. Caso acima da meta → ver o motivo na ficha (documento faltando, decisão do advogado, cliente sem resposta) e registrar
   a próxima ação com responsável e data (`adv caso proxima`).
3. Retrabalho alto → olhar a tabela por agente: o agente com mais correções e o critério que mais se repete dizem o
   que ajustar (orientação do agente, modelo de peça, referência, ou o modelo e o esforço em `roteamento`). Mude uma
   coisa por vez e compare a tabela do mês seguinte; repetir o lote de redação só depois.
4. Revisar metas e limites a cada mês, com o tempo médio real de cada etapa.
5. Prazo perdido: tratar no mesmo dia (referência `controladoria`), registrar a causa e só então voltar à fila.
6. Caso encerrado: registrar o desfecho (`adv caso desfecho`) no mesmo dia; sem isso a efetividade não se mede.
