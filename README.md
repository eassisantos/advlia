# ADV: Advocacia Previdenciária

Plugin do Claude Code com uma equipe de treze agentes para o trabalho de um escritório previdenciário, do primeiro
contato ao pós-caso. A equipe prepara e confere; o advogado decide, assina e protocola.

```
contato → triagem → viabilidade* → contratação* → documentos → cálculo → estratégia* → pesquisa → redação → revisão*
→ protocolo → acompanhamento → pagamento → encerrado            (* portões de aprovação do advogado)
```

Funções, fases e indicadores do escritório: `referencias/escritorio.md`.

| Agente | Entrega |
|---|---|
| Atendimento | primeiro contato: resposta, 5 perguntas, urgência, agendamento, lista de documentos (texto que uma pessoa envia) |
| Triagem | consulta: benefícios a investigar, documentos a pedir com o porquê, prazos correndo |
| Analista documental | `vinculos.json` (períodos com fonte e situação) e análise de CNIS, CTPS, PPP |
| Especialista em tempo especial e rural | enquadramento por período e prova que falta |
| Especialista em incapacidade e BPC | qualidade de segurado, carência, DII; no BPC, grupo familiar, renda por pessoa, cadastro (`adv bpc`) |
| Especialista em salário-maternidade | período, qualidade de segurada, valor por categoria, quem paga, prazos (`adv maternidade`) |
| Calculista | todas as regras da EC 103 e o direito adquirido, data provável de cada uma, RMI com descarte |
| Estrategista | viabilidade antes do contrato; depois, via, competência, DER, pedidos, provas, riscos, advogado do diabo |
| Contratação | proposta de honorários, contrato, procurações, hipossuficiência, termo LGPD, roteiro de explicação, assinatura gov.br |
| Pesquisador de jurisprudência | teses com link oficial e data de conferência (sem fonte, não entra) |
| Redator | requerimento, exigência, recurso ao CRPS, inicial, réplica, recurso inominado, parecer ao cliente |
| Revisor independente | refaz os cálculos, confere fatos e links, nota pela rubrica, APROVADO ou REPROVADO |
| Relacionamento | andamento, avisos de perícia e audiência (7 e 1 dia), preparo, resultado (rascunhos que uma pessoa envia) |
| Financeiro | atrasados, RPV ou precatório, honorários e destaque, repasse com recibo |

## Modelos de peça

18 modelos por benefício (aposentadoria, BPC, rural, salário-maternidade, incapacidade e comuns), com quesitos de perícia
e avaliação social e roteiro de testemunhas rurais. `adv peca nova --caso <pasta> --modelo bpc/inicial-jef` gera a peça já
preenchida com o caso e as calculadoras; precedentes só entram da pesquisa conferida. Guia em `modelos/pecas/LEIA-ME.md`.

## Roteamento entre modelos

Opus para julgamento jurídico (estratégia, pesquisa, redação, revisão), Sonnet para análise com calculadora e para o atendimento
(que identifica prazos), Haiku só para mensagens de andamento; o que um comando responde não passa por agente. Tabela em `referencias/roteamento.md`.

## Calculadoras (`node ferramentas/adv.mjs ajuda`)

| Comando | O que calcula |
|---|---|
| `planejar`, `rmi`, `tempo` | aposentadoria: todas as regras da EC 103 e o direito adquirido, data provável, RMI com descarte |
| `bpc` | grupo familiar, renda por pessoa com exclusões e deduções, 1/4 e 1/2 do salário mínimo, pendências de CadÚnico e biometria |
| `rural` | rural por idade (janela de 180 meses, Tema 642, art. 142) e híbrida (Tema 1007), mapa de provas por ano |
| `maternidade` | período (internação longa, Zika, aborto), valor por categoria, quem paga, prazo de 5 anos, concessão em 30 dias |
| `qualidade` | período de graça e data da perda da qualidade de segurado |
| `atrasados` | parcelas e 13º, correção (INPC até 11/2021, SELIC depois), honorários, RPV × precatório, valor da causa |
| `caso resumo` | o caso em uma página, gerado na hora: agora (etapa, próxima ação, decisão pendente), prazos e agenda, o direito em números (lidos dos JSON do `adv`, com o comando), documentos, linha do tempo e onde está cada coisa; `--gravar` em `adv/resumo.md` |
| `caso novo --nome` | pasta padrão do caso: `<ano>-<nº>-<nome>-<benefício>[-<detalhe>]` (ex.: `2026-001-joana-silva-bpc-deficiencia`) |
| `prazo`, `agenda` | prazos em dias úteis com prazo interno, agenda com avisos; `agenda google testar\|listar\|enviar [--confirmar]` leva perícias, audiências e consultas à agenda da equipe no Google (prévia antes; só tipo e apelido; nunca apaga) |
| `dia` | relatório do dia para a advogada; sai sozinho na primeira sessão do dia (gancho `SessionStart`) |
| `ditar` | ditado local: `--iniciar` liga o microfone, `--parar` desliga e transcreve neste computador, `--cancelar` desliga sem transcrever (para sozinho em 5 min); ou `--segundos` fixos; `--caso --anotar` vira anotação |
| `doutor` | confere a instalação: Node, configuração, índices, APIs e, nesta máquina, voz (arecord, whisper e modelo), leitura de documentos (pdftotext, tesseract com português), backup e automações agendadas; `--local` só a parte da máquina |
| `documentos` | `listar` o que chegou, `organizar` (subpastas por tipo, nome padrão `data_tipo_titular_detalhe`, inventário, duplicados; nada é apagado) e `conferir` (checklist do benefício, vencidos, ilegíveis; `--gravar` atualiza as pendências) |
| `lote` | a mesma ação em vários casos: mudar a etapa, próxima ação, anotar, adiar, conferir documentos, gerar o resumo; a falha de um não para os outros. Para o Google: `agenda google enviar --casos` |
| `configuracao` | o que falta para o ADV funcionar inteiro (essencial, recomendado, opcional), com o comando ou o guia de cada item; o ADV avisa no chat ao abrir a sessão |
| `sincronizar` | procura casos fora do escritório nas pastas escolhidas (`adv config --busca-casos`): casos do ADV e pastas de cliente (nome + benefício); `importar --pasta` traz um por vez, com a pasta padrão (nada é apagado) |
| `revisao preconferir` | parte mecânica da revisão antes do Revisor: `verificar`, peça anterior ao último cálculo, links da pesquisa abertos, prazos e etapas puladas, por critério da rubrica (`adv/pre-revisao.md`) |
| `precedentes` | temas repetitivos do STJ (dados abertos, o arquivo mais recente): busca por termos ou número, com situação, tese e link oficial; candidatos para o Pesquisador conferir |
| `municipio` | município, UF e código IBGE pelo CEP (ViaCEP e IBGE), para a subseção e o JEF |
| `producao origens` | de onde vêm os casos (anúncio, indicação, WhatsApp): contatos, casos, contratos e protocolos por origem e anúncio; só contagens |
| `chaves` | onde fica o arquivo das chaves das APIs (`~/segredos/adv.env`); `--gerar` cria o modelo com **todas** as APIs que o escritório pode conectar (em uso, opcionais e as do catálogo, cada uma com onde conseguir), sem valores e com permissão 600, em `<escritório>/chaves/` (fora do backup); `--modelo` só imprime; `--apis` lista as APIs disponíveis (o painel mostra). Nunca lê o conteúdo |
| `producao` | linha de produção: casos por etapa x limite, tempo x meta, vazão, retrabalho (por agente e critério), gargalo; `--etapa` para o lote |
| `referencia` | uma seção de uma referência (`--secao`), para ler só o necessário |
| `backup` | cópia diária da pasta do escritório (.tar.gz com SHA-256, conferida, rodízio de 14), agendável |
| `vigia` | automação agendada: intimações novas no DJEN (prazo provisório no caso), movimentos no DataJud (perícia e audiência com data entram na agenda A CONFIRMAR), prazos em risco e datas do direito (aposentadoria que chega, decadência, prescrição, cessação, revisão do BPC, CadÚnico), com notificação (`ferramentas/agendamento/`) |
| `whatsapp` | atendimento pelo WhatsApp: configuração do agente da Meta (caminho A), fila de transferências, conversas, aprovação de proposta e contrato para o serviço próprio (caminho B, `whatsapp/`) |

## Integrações (todas gratuitas, sem cadastro)

| Fonte | O que traz |
|---|---|
| DJEN (Comunica PJe) | intimações por OAB, com inteiro teor → prazos e painel |
| DataJud (CNJ) | capa e movimentos dos processos |
| Banco Central (SGS) | INPC para corrigir os salários |
| `pdftotext` (local) | texto do CNIS em PDF |

Outras APIs úteis ao escritório (o que existe, custo, acesso e o que não tem API): `referencias/catalogo-de-apis.md`.

## Comando por voz

- **Falar com a equipe:** o ditado do próprio Claude Code. Uma vez, na conta que usa o ADV: `/voice tap` e, em
  `/config`, idioma português. Daí em diante, um toque na barra de espaço grava, outro toque envia: "ADV, abre o
  dia". O ADV corrige o "a d v" / "adevê" do ditado para "ADV,". O áudio do `/voice` vai para a Anthropic, como o
  texto da conversa.
- **Ditar notas neste computador:** `adv ditar --iniciar` liga o microfone e `adv ditar --parar` desliga e transcreve
  (whisper.cpp; o áudio é apagado na hora; para sozinho em 5 min). Com `--caso <pasta> --anotar`, vira anotação do caso.

## Painel do escritório

O painel do ADV é o **painel web** (`painel-web/`, em `http://127.0.0.1:8787`, do escritório de `adv config --escritorio`):
o `/adv` sozinho liga e abre no navegador, sem chamar o modelo (módulo em `modulo/`). Na primeira vez,
crie o usuário: `node painel-web/servidor.mjs usuario novo advogada --papel advogada`. Ver `painel-web/LEIA-ME.md`.

## Atendimento pelo WhatsApp

**A:** agente de IA da própria Meta, configurado pelo `adv whatsapp meta`. **B:** serviço próprio (`whatsapp/servico/`,
Claude + Cloud API), ligado aos casos, à agenda e ao relatório do dia. Mesmas regras nos dois (`referencias/whatsapp.md`):
só responde a quem escreveu, não dá parecer nem promete, passa para uma pessoa em prazo, mérito, preço e pedido, dado de
saúde só com autorização. Método: `/adv:whatsapp`. O serviço B é instalado pela conta `claude` (`whatsapp/servico/LEIA-ME.md`).

O que não tem API gratuita (Meu INSS, peticionamento com certificado, WhatsApp, assinatura) fica com o advogado:
`referencias/apis.md`.

## Uso

Chame pelo nome: "ADV, chegou esta mensagem no WhatsApp: …", "ADV, analisa o CNIS do caso da Joana", "ADV, abre o dia".
Atalhos: `/adv:primeiro-contato`, `/adv:caso-completo`, `/adv:rotina-do-escritorio`, `/adv:agenda` etc. Comece por `COMECE-AQUI.md`.

Linha de comando (também usada pelos agentes): `node ferramentas/adv.mjs ajuda`.

## Pacote e instalação

`npm run pacote` roda os testes e gera `entrega/adv-<versão>.zip`, o SHA-256 e `entrega/INSTALAR.md` (quem instala, passos,
rotina automática, atualização).

Instalação a partir desta pasta (marketplace local `adv-local`, o mesmo de `COMECE-AQUI.md`):

```
claude plugin marketplace add /mnt/dados/projetos/plugin-claude/adv
/plugin install adv@adv-local
```

## Limites

Cálculos são estimativas para planejamento (o oficial é a carta de concessão). Fora do cálculo automático: professor,
PcD, rural e híbrida por idade, fator previdenciário, atrasados com juros. Prazos são estimativas: confira feriado local e
portarias do tribunal. Dados reais de clientes só na conta `claude` (LGPD).
