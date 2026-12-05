# Vigia automática

Código: `ferramentas/lib/escritorio/vigia.mjs` (`PRAZO_PROVISORIO`, `MOVIMENTOS_RELEVANTES`, `ALERTAS_DE_PRAZO`) e o comando
`adv vigia`. Agendamento em `ferramentas/agendamento/` (instala a conta que tem os dados reais). Só leitura de fontes
públicas (DJEN e DataJud): a vigia **não** protocola, não peticiona e não envia mensagem. Os alertas ficam em
`<escritorio>/vigia/alertas.jsonl`; o estado (o que já foi visto e avisado) em `<escritorio>/vigia/estado.json`.

## O que roda e quando

| Comando | Sugestão de horário | O que faz |
|---|---|---|
| `adv vigia intimacoes --notificar` | de hora em hora, dias úteis, 7h–20h | DJEN pelas OAB da configuração (últimos 3 dias); trata só as comunicações novas |
| `adv vigia movimentos --notificar` | uma vez por dia, 6h40 | DataJud de cada processo judicial dos casos ativos |
| `adv vigia prazos --notificar` | dias úteis, 8h, 12h e 16h | prazos em aberto de todos os casos |
| `adv vigia alertas` | à mão | alertas das últimas 24 horas |

## Intimações: prazo provisório

Comunicação nova **ligada a um caso** (pelo número do processo): entra na linha do tempo do caso e abre um prazo
**PROVISÓRIO** pelo tipo `manifestacao_generica` de `PRAZOS_COMUNS` (5 dias úteis, CPC, art. 218 §3º), contado da
disponibilização (intimação no 1º dia útil seguinte). É o prazo genérico mais curto: conservador de propósito. O prazo
nasce **sem conferência** e marcado `provisorio: true`, com `intimacao_id`. A advogada lê a intimação, lança o prazo
real (`adv caso prazo` ou + LANÇAR PRAZO no painel) e dá o provisório por cumprido.

Comunicação **sem caso**: alerta para ligar a um caso ou criar o caso. O alerta guarda a comunicação (id, processo,
tribunal, tipo, data e até 4.000 caracteres do texto, só no escritório; o painel recebe só o id). **Ligar** (`adv vigia
ligar --intimacao <id> --caso <caso> --por "Nome"`, ou "Ligar a um caso" em Prazos › Intimações) vincula o processo ao
caso, para as próximas chegarem ligadas, e faz o que a vigia faria: o mesmo prazo PROVISÓRIO, a anotação com quem
ligou, os atos com data na agenda e o alerta do caso. Não liga duas vezes; a ligada sai da lista de sem caso. Atenção a prazos menores que
5 dias úteis (ex.: 48 horas, prazos em horas): o provisório não os cobre; por isso todo alerta de intimação é urgente.

## Movimentos relevantes (DataJud)

Na primeira consulta de um processo a vigia só grava a linha de base (`<caso>/adv/movimentos.json`), sem alertas. Depois,
cada movimento novo que casa com a tabela vira anotação no caso e alerta. O DataJud tem atraso (dias a semanas) e não
substitui o DJEN para prazos. Conferido com a Tabela Processual Unificada do CNJ em 27/11/2026 (pelo nome do movimento).

| Movimento | Nível | Próximo passo sugerido |
|---|---|---|
| Sentença | alto | ler a sentença e avaliar recurso (o prazo corre pela intimação no DJEN) |
| Acórdão | alto | ler o acórdão e avaliar recurso |
| Trânsito em julgado | alto | iniciar o cumprimento: implantação do benefício e cálculo dos atrasados |
| Perícia | alto | confirmar data e local, agendar e avisar o cliente |
| Audiência | alto | confirmar data, preparar testemunhas e avisar o cliente |
| RPV ou precatório | médio | conferir valor, calcular repasse e avisar o cliente |
| Citação do INSS | médio | acompanhar a contestação |
| Intimação expedida | médio | conferir a intimação no DJEN e o prazo |

## Agenda lida das publicações

Perícia, avaliação social e audiência **com data** no texto da intimação (DJEN) ou do movimento (DataJud) entram na
agenda do caso marcadas **A CONFIRMAR** (`a_confirmar: true`, com a origem). A vigia procura a data até 200 caracteres
depois do nome do ato e a hora logo depois da data; só datas futuras. Compromisso já cadastrado na mesma data não é
alterado. Nenhum aviso ao cliente sai enquanto estiver a confirmar: a equipe confere data e local na publicação e
confirma (`adv agenda confirmar --caso <pasta> --data AAAA-MM-DD [--hora] [--local]`, ou CONFIRMAR no painel).

| Ato | Tipo na agenda | Reconhece |
|---|---|---|
| Avaliação social | `avaliacao_social` | avaliação social, estudo social, perícia social, assistente social |
| Perícia | `pericia_medica` | perícia, exame pericial |
| Audiência | `audiencia` | audiência |

## Datas do direito (`adv vigia direitos`)

Datas que criam ou destroem direito do cliente. Conferido no Planalto em 27/11/2026; a Lei 15.371/2026, anotada na
página da Lei 8.213, não foi lida (conferir se altera os arts. 60 ou 103). Os dados vêm de `beneficio` e `contrato`
do `caso.json` (`adv caso beneficio --dib … --primeira_prestacao … --dcb … --cadunico_atualizado_em …`,
`adv caso contrato --procuracao_em …`) e do `adv/calculo.json`. Um aviso por caso, data e marco (dias antes do alvo).

| Data | Chave | Avisa (dias antes) | Fonte |
|---|---|---|---|
| Direito à aposentadoria | `aposentadoria` | 30 e no dia | `adv/calculo.json` (adv planejar): primeira regra cumprida no cenário reconhecido, nota do pretendido; só antes do protocolo. Projeção supõe contribuição contínua |
| Decadência da revisão | `decadencia` | 180, 90, 30 e no dia | Lei 8.213/91, art. 103, caput: 10 anos do dia 1º do mês seguinte ao da 1ª prestação (inciso I); da ciência do indeferimento (inciso II, vide ADI 6096: aviso por cautela). Conservador: vence no dia anterior ao aniversário de 10 anos |
| Prescrição das parcelas | `prescricao` | 180, 90, 30 e no dia | Lei 8.213/91, art. 103, parágrafo único: 5 anos de cada parcela. Alvo: DIB + 5 anos, enquanto o caso não tem processo judicial. Conferir causas de suspensão |
| Cessação do auxílio por incapacidade | `cessacao` | 30, 15 e no dia | Lei 8.213/91, art. 60, §§ 8º e 9º; Decreto 3.048/99, art. 78, §§ 2º e 4º: sem data fixada, 120 dias da concessão, salvo pedido de prorrogação (sem DCB: estimada pela DIB + 120 dias) |
| Revisão bienal do BPC | `revisao_bpc` | 60 e 30 | Lei 8.742/93, art. 21, caput: a cada 2 anos da DIB (dispensas: §§ 5º e 6º → `dispensa_revisao`) |
| Atualização do CadÚnico | `cadunico` | 60, 30 e no dia | Decreto 6.214/07, art. 12, § 2º (redação do Decreto 12.534/2025): atualizado há no máximo 24 meses; BPC sem a data recebe aviso para registrá-la |
| Procuração com mais de 12 meses | `procuracao` | 30 e no dia | Política do escritório, não é prazo legal: o limite de 12 meses da Lei 8.213/91, art. 109, vale para o mandato de quem recebe o benefício |

## Backup

`adv backup` (timer `adv-backup`, 22h30) grava `adv-backup-AAAA-MM-DD.tar.gz` com `.sha256` no destino de
`adv config --backup`, confere (o arquivo abre e tem todos os arquivos da origem) e mantém os 14 mais novos
(`--backup-manter`). Falha vira alerta urgente; a vigia de prazos avisa quando o último backup tem mais de 36 horas.
O backup tem dados de clientes (LGPD): destino em disco ou pasta de confiança, de preferência cifrado. Restaurar:
`tar -xzf <arquivo> -C <pasta>`; conferir: `adv backup verificar <arquivo>`.

## Alertas de prazo

Um alerta por prazo, por motivo e por dia (não repete no mesmo dia).

| Chave | Quando |
|---|---|
| `interno_sem_conferencia` | o prazo interno chegou e ninguém registrou a dupla conferência |
| `ultimo_dia_util` | falta 1 dia útil (ou nenhum) para o fatal |
| `vencido_em_aberto` | o fatal passou e o prazo não foi marcado como cumprido |
| `provisorio` | prazo provisório de intimação ainda sem conferência |
