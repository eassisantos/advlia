# Contrato da pasta do caso e do escritório

Fonte única no código: `ETAPAS`, `BENEFICIOS`, `ARQUIVOS_DA_ETAPA` e `ETAPAS_OPCIONAIS` em `ferramentas/lib/escritorio/caso.mjs`;
modelo em `modelos/caso/`. Mudou um, mude os três e o teste `coerencia`.

```
<escritorio>/                          (adv config --escritorio; o backup copia a pasta, menos FORA_DO_BACKUP)
  casos/<AAAA-NNN-apelido>/            ← um caso por pasta (adv caso novo, a partir de modelos/caso/)
    caso.json                          ← ficha: cliente, contrato, beneficio, processos, etapa, prazos, agenda,
                                         pendências, próxima ação, histórico e anotações (só pelos comandos)
    documentos/                        ← originais do cliente (só em caso real, conta claude)
      recebidos/                       ← o que chegou pelo WhatsApp (com autorização)
    adv/
      decisoes.md                      ← decisões datadas (inclui os portões do advogado)
      contato.md                       ← Atendimento (primeiro contato)
      pre-consulta.md                  ← resumo pré-consulta do atendimento pelo WhatsApp (sem IA)
      triagem.md                       ← Triagem (consulta)
      viabilidade.md                   ← Estrategista (tarefa viabilidade)
      contratacao.md, contratos/       ← Contratação (proposta e documentos preenchidos; aprovados para envio no WhatsApp)
      cnis.txt, cnis-rascunho.json     ← adv cnis ler (o rascunho também sai do CNIS recebido pelo WhatsApp)
      vinculos.json                    ← Analista documental (contrato abaixo)
      analise-documental.md            ← Analista documental
      familia.json                     ← grupo familiar e renda (adv bpc)
      provas-rurais.json, rural.json   ← documentos rurais por ano e cálculo do período (adv rural)
      especial-rural.md                ← Especialista em tempo especial e rural (se houver)
      incapacidade-bpc.md              ← Especialista em incapacidade e BPC (se houver)
      calculo.json, planejamento.md    ← Calculista (a vigia de direitos lê a data provável daqui)
      estrategia.md                    ← Estrategista
      pesquisa.md                      ← Pesquisador
      pecas/<peça>-<data>.md           ← Redator (`adv peca nova`; notas-*.md = notas do Redator, fora da conferência)
      revisao.md                       ← Revisor (última linha: VEREDITO; a anterior fica em revisao-1.md)
      comunicacao.md                   ← Relacionamento (rascunhos e envios)
      atrasados.json, financeiro.md    ← Financeiro (adv atrasados)
      movimentos.json                  ← vigia: movimentos já vistos no DataJud (linha de base)
  atendimento/                         ← atendimento pelo WhatsApp (referência whatsapp)
    config.json                        ← escritório, horários, consultas, modelo, lembretes
    fila.json                          ← conversas que esperam uma pessoa
    whatsapp/<contato>/                ← estado.json, conversa.jsonl, modelo.json, documentos/ (antes de virar caso)
    meta/                              ← configuração gerada para o caminho A (Meta Business Agent)
  intimacoes/AAAA-MM-DD.json           ← adv intimacoes --registrar
  vigia/                               ← automações (referência vigia)
    alertas.jsonl                      ← um alerta por linha (intimação, movimento, agenda, prazo, direito, backup, lembrete)
    estado.json                        ← o que já foi visto e avisado, e a última execução de cada rotina
  relatorios/AAAA-MM-DD.md             ← relatório do dia (adv dia --gravar; gancho de início de sessão)
  marketing/                           ← criador de campanhas (referência marketing)
    gastos.json                        ← teto e gastos dos geradores de mídia pagos
    escritorio/                        ← o "cliente" da equipe do EMA: cliente.md, memoria.md, historico.md
      <campanha>/                      ← campanha.json, midias/, equipe/ (EMA), pacote/pacote.json (vai à conta claude)
  chaves/                              ← chaves das APIs (600; só adv chaves; FORA DO BACKUP)
  .painel-web/                         ← só do painel web (o adv não lê)
    usuarios.json                      ← pessoas do painel (senha só em hash)
    execucoes/                         ← andamento dos pedidos do executor
    conversas/                         ← conversas com a Lia e com os especialistas
    lia/anexos/                        ← anexos da Lia (soltos apagados em 24 h; FORA DO BACKUP, referência lia)
    envios/                            ← arquivo enviado pela tela antes de virar comando adv (temporário; FORA DO BACKUP)

Fora do backup (`FORA_DO_BACKUP` em `ferramentas/lib/escritorio/backup.mjs`, teste `backup-e-lembretes`): `chaves/`,
`.painel-web/lia/anexos/` e `.painel-web/envios/`.
Fora do escritório: backup em `adv config --backup` (adv-backup-AAAA-MM-DD.tar.gz + .sha256, outro disco);
configuração do adv em ~/.config/adv/config.json; cache das APIs em ~/.cache/adv/.
```

## Arquivos do caso (leitura pelo painel)

O painel lê o que a equipe escreveu no caso pela aba **Arquivos** (decisão do dono, 03/12/2026), só pelo adv:
`adv caso arquivos --caso <pasta>` lista e `adv caso ler --caso <pasta> --arquivo <arquivo>` lê
(`lib/escritorio/arquivos-do-caso.mjs`, teste `arquivos-do-caso`).

- Só leitura e só a lista fechada: arquivos comuns `.md`, `.json` e `.txt` direto em `adv/`, `adv/pecas/` e
  `adv/contratos/` (`PASTAS_LEGIVEIS`, nome em `NOME_LEGIVEL`). Nunca `documentos/` (originais do cliente), nunca
  `caso.json` (o painel mostra pelos campos), nunca link simbólico (nem do arquivo, nem das pastas) nem `..`.
- Até 512 KB por arquivo (`LIMITE_LEITURA`); acima disso vem só o começo, marcado como cortado.
- Cada arquivo aparece na frente da equipe que o produz (`FRENTES`). Os que não são entrega de frente ficam em
  `ORIGEM_EXTRA`: `pre-consulta.md` em Entrada; `cnis.txt`, `cnis-rascunho.json`, `familia.json`, `provas-rurais.json`,
  `rural.json`, `especial-rural.md`, `incapacidade-bpc.md`, `bpc.json` e `maternidade.json` em Prova; `decisoes.md`,
  `resumo.md` e `movimentos.json` em Registro; `opiniao-do-revisor.md` em Controle (o revisor opina sobre o que a
  advogada escreveu numa etapa assumida, sem bloquear: `referencias/automacoes.md`). O resto, em Outros.
- Cada arquivo traz o SHA-256 e, se ele é o que a advogada aprovou (portão ou pacote de contratação), quem e quando.
  Mudou depois da aprovação: o hash não bate e o arquivo aparece como não aprovado.

## Etapas

contato → triagem → viabilidade → contratacao → documentos → calculo → estrategia → pesquisa → redacao → revisao → protocolo → acompanhamento → pagamento → encerrado

| Etapa | Arquivo exigido para sair dela | Dono |
|---|---|---|
| contato | `adv/contato.md` | Atendimento |
| triagem | `adv/triagem.md` | Triagem |
| viabilidade | `adv/viabilidade.md` (+ decisão do advogado em `decisoes.md`) | Estrategista |
| contratacao | `adv/contratacao.md` (+ contrato registrado no `caso.json`) | Contratação |
| documentos | `adv/analise-documental.md` | Analista documental |
| calculo | `adv/calculo.json`, `adv/planejamento.md` | Calculista |
| estrategia | `adv/estrategia.md` | Estrategista |
| pesquisa | `adv/pesquisa.md` | Pesquisador |
| redacao | `adv/pecas/*.md` | Redator |
| revisao | `adv/revisao.md` com `VEREDITO: APROVADO` | Revisor |
| protocolo | número do requerimento ou processo (`adv caso processo`) | pessoa |
| acompanhamento | — | controladoria + Relacionamento |
| pagamento | `adv/financeiro.md` | Financeiro |
| encerrado | — | — |

O coordenador muda a etapa com `adv caso etapa <etapa>` depois de a etapa atual ter o arquivo exigido; o `adv verificar`
confere as etapas já passadas. Para pular para frente: `adv caso etapa <x> --pular-motivo "..."` (fica em
`etapas_puladas`). `calculo` é opcional em BPC, incapacidade, pensão e salário-maternidade. Protocolo só com revisão
APROVADA.

## `caso.json`

| Campo | Conteúdo |
|---|---|
| `id`, `apelido`, `beneficio_alvo`, `fase`, `etapa`, `responsavel` | identificação; `fase`: `administrativa`, `judicial`, `planejamento` |
| `cliente` | `nome`, `cpf`, `rg`, `nascimento`, `nacionalidade`, `estado_civil`, `profissao`, `endereco`, `telefone`, `email`, `cidade_uf`, `contato_confianca`, `canal_preferido` (`whatsapp`, `telefone`, `email`, `presencial`), `origem` (`indicacao`, `anuncio`, `organico`, `parceiro`, `outro`), `consentimento_lgpd`, `consentimento_em` — gravado com `adv caso cliente --<campo> <valor>` |
| `contrato` | `modelo`, `honorarios_percentual`, `honorarios_outros`, `assinado_em`, `meio_assinatura` (`gov.br`, `presencial`, `outro`), `procuracao_em`; ao aprovar o pacote: `pacote_aprovado_por`, `pacote_aprovado_em`, `pacote_documentos`, `pacote_arquivos` (com `sha256`) e `pacote_hash` |
| `beneficio` | `nb`, `especie`, `der`, `dib`, `primeira_prestacao`, `indeferido_em`, `dcb`, `cadunico_atualizado_em`, `dispensa_revisao` — `adv caso beneficio --<campo> <valor>` (datas que a vigia de direitos acompanha: referência `vigia`) |
| `documentos_pendentes[]` | `adv caso pendente --documento "..."` |
| `agenda[]` | `tipo` (`atendimento`, `retorno`, `pericia_medica`, `avaliacao_social`, `audiencia`, `entrevista_rural`, `outro`), `data`, `hora`, `local`, `descricao`, `avisado_7d`, `avisado_1d` (e `_em`), `a_confirmar`, `origem`, `confirmado_por`, `confirmado_em` — `adv agenda add` / `adv agenda avisado` / `adv agenda confirmar` (compromisso lido pela vigia nasce A CONFIRMAR) |
| `prazos[]` | `descricao`, `vencimento` (fatal), `interno` (2 dias úteis antes), `origem`, `conferido_por`, `cumprido`, `cumprido_em`, `cumprido_por`, `protocolo` — `adv caso prazo` / `adv caso conferir` / `adv caso cumprir [--protocolo]` |
| `anotacoes[]` | `data`, `tipo` (`nota`, `documento`, `prazo`, `intimacao`, `movimento`, `agenda`, `aviso`), `texto`, `por` — `adv caso anotar`, `adv caso pendente --remover --recebido`, `adv caso cumprir`, `adv caso prazo`, `adv vigia`, `adv agenda confirmar` e os lembretes do WhatsApp (registro automático) |
| `nota` | `texto`, `por`, `em` — nota fixa do caso, à vista na coluna da ficha (0.141.0): `adv caso nota --texto … | - | --limpar --por`; até 1.000 caracteres, reescreve (de/para em `alteracoes` e no `historico.jsonl`); as anotações datadas continuam na linha do tempo. Só vai na ficha (`/api/caso`), nunca no `/api/painel` |
| `proxima_acao` | `descricao`, `data`, `responsavel` e, opcional, `tipo` (`TIPOS_ACAO`: `tarefa`, `ligar`, `reuniao`, `email`; só registro, para o ícone; sem `--tipo`, fica o de antes se a descrição não mudou) — `adv caso proxima` (o responsável pelo caso muda com `adv caso responsavel --nome`) |
| `decisao_viabilidade` | `decisao` (`aceitar`, `recusar`, `planejar`), `data`, `por`, `motivo`, `arquivos` e `pacote` (SHA-256 de `adv/viabilidade.md`, quando existe) — `adv caso decidir [--hash]` (portão 1; recusar encerra o caso) |
| `aprovacoes[]` | registro de cada decisão da advogada: `portao` (1 a 3) ou `tipo: contrato`, `etapa`, `decisao`, `por`, `data`, `em`, `motivo`, `arquivos` (`nome`, `sha256`) e `pacote` (SHA-256 do conjunto) — `adv caso decidir`, `adv caso aprovar --portao 2\|3`, `adv peca contratacao --aprovar` (todos aceitam `--hash` e recusam se o arquivo mudou) |
| `desfecho` | `resultado` (`concedido`, `procedente`, `acordo`, `parcial`, `indeferido`, `improcedente`, `desistencia`, `arquivado`), `em`, `valor` (opcional), `nota`, `por` — `adv caso desfecho` (mede a efetividade; referência `producao`) |
| `ia` | lista `{em, agente, modelo, etapa}` das chamadas de agente (últimas 300) — `adv caso agente` (mede a eficiência; referência `producao`) |
| `processos[]` | `numero`, `tipo` (`judicial`, `administrativo`: NB ou requerimento, desde o atendimento), `tribunal` — `adv caso processo` |
| `etapas_puladas[]`, `historico[]` | registro automático |
| `criado_por` | quem criou (`adv caso novo --por`; no painel, a pessoa logada) |
| `alteracoes[]` | `em`, `por`, `grupo`, `campo`, `de`, `para` de cada campo de `cliente`, `contrato` e `beneficio` que mudou; CPF e RG só com os 2 últimos dígitos |
| `arquivado` | `em`, `por`, `motivo` — `adv caso arquivar` (reversível com `--desfazer`) |

## Cadastro do caso (decisão do dono, 03/12/2026)

- **Novo** (`adv caso novo`): recusa se já há caso com o mesmo nome (sem acento, sem diferença de maiúscula) ou os
  mesmos 8 últimos dígitos do telefone, a menos que venha `--mesmo-assim` (outro caso da mesma pessoa). Com
  `--contato <id>`, o caso nasce ligado à conversa do WhatsApp e o telefone vem do contato. No painel (ação
  `caso_novo`), a equipe abre até a Triagem; depois do primeiro portão, só a advogada.
- **Editar** (`adv caso cliente|beneficio|contrato --<campo> <valor> --por`): cada mudança vai para `alteracoes`.
  `CAMPOS_DO_PACOTE` (`lib/escritorio/caso.mjs`; teste `caso-cadastro`): `cliente` nome, cpf, rg, nacionalidade,
  estado_civil, profissao, endereco; `contrato` modelo, honorarios_percentual, honorarios_outros. Mudou um deles com o
  pacote aprovado e o contrato ainda não assinado: a aprovação vai para `contrato.pacote_anterior` (com o motivo),
  `pacote_desatualizado` fica `true` e o pacote é refeito e aprovado de novo. Depois de `assinado_em`, os campos de
  contrato do pacote não mudam (aditivo). No painel, contrato só a advogada. Os campos pessoais (nome, CPF, RG,
  nascimento, endereço, telefone, e-mail, contato de confiança, NB): a advogada vê e edita o valor (Lote B, decisão do
  dono de 03/12/2026); para a equipe, chegam à tela só como "preenchido" ou com os 2 últimos dígitos.
- **Arquivar** (`adv caso arquivar --por --motivo`; painel: só a advogada): o caso sai do funil, dos prazos e da agenda
  e fica em Arquivados, na mesma etapa. Recusa com prazo aberto ou compromisso por vir. `--desfazer` volta.
- **Excluir** (`adv caso excluir --confirmar "<apelido>" --por [--motivo]`; painel: só a advogada): qualquer caso vai
  para a lixeira, inteiro (Lote B). Antes de confirmar, o adv avisa o que vai junto (prazo aberto, compromisso,
  processo, aprovação, arquivos, contato do WhatsApp ligado). Restaura com `adv lixeira restaurar`.

## Editar, excluir e a lixeira

Lote B (decisão do dono, 03/12/2026; `lib/escritorio/edicao.mjs`, `lixeira.mjs`, `historico.mjs`; teste
`edicao-e-lixeira`). Tudo passa pelo `adv`, com o mesmo histórico no terminal e no painel.

- **Itens do caso** (`adv caso editar|excluir-item --lista <lista> --indice <n> --chave <impressão>`). Os itens não têm
  id: a tela manda a posição e a impressão do item (10 caracteres do SHA-256); se ele mudou depois de mostrado, o adv
  recusa. Campos que se editam:
  - `anotacoes`: texto, tipo;
  - `prazos`: descricao, vencimento, origem, justica. Data ou justiça mudada: o prazo interno é recalculado e a
    conferência cai (alguém confere de novo);
  - `agenda`: tipo, data, hora, local, descricao. Data ou hora mudada: os avisos ao cliente (7 e 1 dia) voltam a valer.
- **Documentos** (`adv documentos renomear|mover|excluir --arquivo documentos/<…>`): só dentro de `documentos/`.
  Renomear mantém a extensão; mover vai para `documentos/00-recebidos/` do outro caso (o organizador classifica de novo).
- **Lixeira** (`<escritório>/lixeira/<id>/`, entra no backup; `adv lixeira`): guarda o que se exclui — caso inteiro,
  documento ou item (anotação, prazo, compromisso) — com quem, quando, de onde e o motivo. `adv lixeira restaurar`
  devolve ao lugar (o caso precisa estar em `casos/`; documento com o mesmo nome volta com "(restaurado)"). Apagar de vez
  (`adv lixeira apagar --confirmar APAGAR`) só a advogada, sem volta (pedido de eliminação de dados, LGPD).
  **Exceção:** apagar um contato do WhatsApp a pedido da pessoa (`referencias/whatsapp.md`, "Apagar um contato") não
  passa pela lixeira. É o pedido de eliminação do próprio titular (LGPD, art. 18, VI): guardar na lixeira (e no backup
  seguinte) iria contra o pedido.
- **Quem pode no painel**: editar e mandar para a lixeira o operacional (anotação, prazo, compromisso, documento) e
  restaurar: a equipe e a advogada. Excluir o caso e apagar de vez: só a advogada.
- **Histórico** (`historico.jsonl`): do caso, na pasta dele (vai junto para a lixeira; `adv caso historico`), e do
  escritório, na raiz (`adv lixeira historico`). Uma linha por mudança: quando, quem, a ação, o alvo, o campo, de e
  para. CPF, RG e NB só com os 2 últimos dígitos. Apagado de vez: o histórico diz que foi apagado, não o conteúdo.

## `adv/vinculos.json`

```json
{
  "segurado": { "sexo": "F", "nascimento": "1968-05-10" },
  "der": "2026-11-27",
  "fonte": "CNIS emitido em 2026-11-20 (documentos/cnis.pdf)",
  "periodos": [
    { "id": "seq1", "origem": "CNIS seq. 1, p. 2 — Empresa X", "tipo": "empregado",
      "inicio": "1988-02-01", "fim": "1995-04-28", "situacao": "reconhecido",
      "especial": 25, "indicadores": [], "conta_tempo": true, "conta_carencia": true, "intercalado": false }
  ],
  "salarios": [ { "competencia": "1994-07", "valor": 180.0, "vinculo": "seq1" } ]
}
```

- `tipo`: `empregado`, `domestico`, `avulso`, `contribuinte_individual`, `facultativo`, `segurado_especial`,
  `beneficio_incapacidade`, `militar`, `rpps_ctc`, `outro` (padrões de tempo e carência em `TIPOS`, `lib/calculo/tempo.mjs`).
- `situacao`: `reconhecido` (no CNIS, sem pendência), `controverso` (o INSS não reconhece ou há indicador), `a_comprovar`
  (só prova fora do CNIS). O cenário `reconhecido` usa só os reconhecidos; o `pretendido`, todos.
- `especial`: 15, 20 ou 25 (anos exigidos para a atividade) ou `null`.
- `conta_tempo` / `conta_carencia`: sobrescrevem o padrão do tipo, com o motivo na `origem` ou na análise.
- `intercalado: true` em benefício por incapacidade com contribuição antes e depois.
- `salarios[].vinculo`: liga o salário ao período (fica fora no cenário que exclui o período).

`adv/familia.json` (BPC) e `adv/provas-rurais.json` (rural): contratos nas referências `bpc` e `rural`. Outros arquivos gravados pelos comandos: `bpc.json`, `rural.json`, `maternidade.json`, `atrasados.json`, `maternidade.md` (Especialista em salário-maternidade).

Resultados das calculadoras (`calculo`, `bpc`, `rural`, `maternidade`, `atrasados`, `qualidade` `.json`) levam
`gerado_por: "adv <versão>"`; o `adv verificar` avisa quando a versão difere da instalada (refaça com `--gravar`).
