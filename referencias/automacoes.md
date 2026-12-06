# Automações (IA automática do escritório)

Decisão do dono (03/12/2026; `docs/plano-servidor-do-escritorio.md`, Lote C). Código: `lib/escritorio/automacoes.mjs`
(`GATILHOS`, `LIMITES_AUTOMACAO`, `ETAPAS_DA_IA`, `CORRECOES_AUTOMATICAS`), comando `adv automacoes`, teste
`automacoes` (compara esta página com o código).

**Regra de ouro: a IA anda até o próximo portão e para.** A decisão da advogada no portão (aprovar, devolver ou
assumir; `referencias/escritorio.md`) é o gatilho da etapa seguinte. Nada protocola, assina, decide portão nem manda
mensagem ao cliente, ao INSS ou à Justiça.

## Como roda

- **Desligada por padrão.** Liga a advogada, no painel (Equipe de IA › Automações) ou com `adv automacoes config --ligar`.
- O servidor do escritório (`adv servidor`) roda `adv automacoes passo` a cada minuto. O passo faz o que não é IA
  (organizar, avançar etapa, deixar pedido) e devolve os pedidos que o executor do painel roda.
- Os pedidos automáticos usam a mesma fila do executor: **um por vez**, e o pedido de uma pessoa passa na frente.
  Cada um aparece em Execuções, marcado como automático, com o custo.
- Um pedido automático por caso de cada vez; no máximo `novos_por_passo` pedidos novos por passo no escritório.
- **Não repete:** cada pedido nasce de uma "impressão" da pasta (nomes, tamanhos e datas dos arquivos). Se a IA tentou
  e parou (faltou documento), o mesmo pedido só volta quando algo mudar na pasta.
- **Assentar:** espera `assentar_min` minutos sem arquivo novo na pasta antes de disparar (a pessoa ainda pode estar
  copiando documentos).
- **Etapa assumida** pela advogada (`caso.assumido`): a automação não faz a etapa nem a avança. O resto do caso segue.
  Com o gatilho `revisao` ligado, o revisor **opina sem bloquear**: quando o que ela escreve muda (`ARQUIVOS_DA_ASSUMIDA`:
  viabilidade, estratégia ou as peças), sai um pedido ao `adv:revisor` para escrever em `adv/opiniao-do-revisor.md`
  (fora do arquivo do portão, para não mexer na aprovação), uma vez por conteúdo. A decisão continua dela.
- Caso arquivado ou encerrado: nada.

## Gatilhos (cada um tem interruptor)

| Gatilho | IA | O que faz |
|---|---|---|
| `organizar` | não | `adv organizar`: pasta de cliente em `00-entrada/` ou `casos/` vira caso; arquivo solto vai para `documentos/00-recebidos/` |
| `documentos` | sim | método `analisar-documentos` quando chega arquivo em `documentos/00-recebidos/` (organizador e analista documental) |
| `etapas` | sim | o método da etapa quando falta a entrega dela (`METODO_DA_ETAPA`; no cálculo, o do benefício); e, quando o cliente aceitou a proposta pelo WhatsApp e os dados do contrato estão completos (`contrato.proposta_aceita`), o especialista de contratação gera o pacote e para no portão da advogada (Lote 4) |
| `avancar` | não | leva o caso à etapa seguinte quando a entrega está pronta e o portão, se houver, foi liberado; contratação só avança com o contrato assinado pelo cliente |
| `devolucoes` | sim | roda o pedido que a advogada devolveu para a IA refazer (com o gatilho desligado, o pedido espera alguém rodar pelo painel) |
| `revisao` | sim | revisão REPROVADA volta uma vez ao redator; a peça mudou depois da revisão, revisa de novo; reprovou de novo, fica para a advogada no portão 3; na etapa assumida, o revisor opina sem bloquear |

Etapas em que a IA produz a entrega: contato, triagem, viabilidade, contratacao, documentos, calculo, estrategia, pesquisa, redacao, revisao.
Protocolo, acompanhamento, pagamento e encerramento são de pessoas.

## Limites

| Limite | Padrão | Ajuste |
|---|---|---|
| `teto_dia_usd` | 20 | gasto com IA automática por dia no escritório; passou, pausa e avisa (`--teto-dia`) |
| `teto_caso_dia_usd` | 8 | gasto por caso por dia (`--teto-caso`) |
| `assentar_min` | 2 | minutos sem arquivo novo antes de disparar |
| `novos_por_passo` | 2 | pedidos novos por passo, no escritório |

Cada execução continua com o teto do executor (US$ 5 e 30 minutos por pedido). O gasto conta só as execuções
automáticas do dia (`.painel-web/execucoes/`). Estado da automação em `.painel-web/automacoes.json`.
