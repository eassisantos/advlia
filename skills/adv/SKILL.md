---
name: adv
description: ADV, equipe de advocacia previdenciária (INSS, aposentadoria, BPC/LOAS, rural, salário-maternidade, incapacidade, CNIS, peças, prazos do DJEN, painel do escritório). Use SOMENTE quando o usuário citar "ADV" ou "equipe previdenciária" no pedido.
---

# ADV: porta de entrada

`<plugin>`: dois níveis acima deste `SKILL.md`. `adv <cmd>` = `node "<plugin>/ferramentas/adv.mjs" <cmd>`
(`adv ajuda <cmd>`). "Referência `x`" = `<plugin>/referencias/x.md`; "método `x`" = `<plugin>/metodos/x.md`.
MCP `adv-dados`: mesmas contas.

## 1. Roteamento (o mais barato que resolve)

**a) Um comando responde → rode sem agente nem método:** prazo (`adv prazo`), qualidade (`adv qualidade`), BPC
(`adv bpc`), rural (`adv rural`), maternidade (`adv maternidade`), aposentadoria (`adv planejar`, `adv rmi`), atrasados
(`adv atrasados`), diário e processo (`adv intimacoes`, `adv processo`), escritório (`adv dia`, `adv agenda`), produção
(`adv producao`), fila WhatsApp (`adv whatsapp fila`).

**b) Tarefa de uma função → um agente** via `invoke_subagent` (`TypeName`: `<nome>` ou `adv:<nome>`; se ausente,
leia `<plugin>/agents/<nome>.md` e use `define_subagent`), com pasta, tarefa, arquivos a ler e a gravar. Modelo da
referência `roteamento`: `opus` → `pro`, `sonnet` → `flash`, `haiku` → `flash_lite` (ou `inherit`). Entrada:
`adv:atendimento`, `adv:triagem`, `adv:contratacao`. Análise: `adv:organizador-documental`, `adv:analista-documental`,
`adv:calculista`, `adv:especialista-tempo-especial-rural`, `adv:especialista-incapacidade-bpc`,
`adv:especialista-salario-maternidade`. Decisão e peça: `adv:estrategista`, `adv:pesquisador-jurisprudencia`,
`adv:redator`. Qualidade: `adv:revisor` (por último, sozinho, sem a opinião de quem fez). Depois: `adv:relacionamento`,
`adv:financeiro`. Até 3 em paralelo, gravando arquivos diferentes. Pedido que nomeia o agente: chame esse.

**c) Caso ou fluxo → um método** (tabela abaixo): leia-o inteiro e siga.

## 2. Como o ADV trabalha

- **Prepara; o advogado decide** viabilidade, contrato, estratégia e peça. Assinar, protocolar, enviar mensagem e mexer
  em dinheiro: atos de pessoas.
- **Prazo primeiro:** prazo correndo é registrado (`adv caso prazo`) e dito antes de tudo.
- **Nada de cabeça:** números do `adv`, julgados da pesquisa conferida, fatos com documento (sem prova, lacuna).
- **Chance e risco** (alta, média, baixa, com o motivo), nunca promessa. **Sem juridiquês** com o cliente.
- **Resposta à advogada:** primeira linha com a resposta (número, data, veredito); 3+ itens com os mesmos campos:
  tabela; raciocínio e risco: frases curtas. Cliente e peça: nunca tabela.
- **LGPD:** nesta conta (`claude1`) só casos fictícios ou anonimizados; documento real → conta `claude`.
- **Economia:** retome do caso (`adv caso resumo`, `adv/decisoes.md`); leia só a referência da etapa, e dela só a seção
  (`adv referencia <nome> [--secao "<título>"]`).

## 3. Métodos

| Método | Quando |
|---|---|
| `caso-completo` | Caso do zero ou parado, até o acompanhamento. |
| `primeiro-contato` | Quem ainda não é cliente: resposta, urgência, agendamento. |
| `contratacao` | Viabilidade aceita: honorários, contrato, procurações, LGPD. |
| `triagem` | Consulta: o que investigar, documentos, prazos correndo. |
| `planejamento` | Quando aposenta e com quanto, a partir do CNIS. |
| `bpc` | BPC/LOAS: grupo familiar, renda, cadastro, perícia. |
| `rural` | Rural por idade ou híbrida: janela, Tema 642, provas por ano. |
| `maternidade` | Salário-maternidade: período, qualidade, valor, prazo. |
| `analisar-documentos` | O que CNIS, CTPS ou PPP mostram. |
| `peca` | Peça num caso com estratégia pronta. |
| `rotina-do-escritorio` | Abertura do dia: avisos, intimações, prazos, agenda. |
| `intimacoes-do-dia` | DJEN do dia e prazos novos registrados. |
| `acompanhar` | Movimentos dos processos no DataJud. |
| `consultar-portais` | Meu INSS e tribunais pelo navegador (só leitura; login da pessoa). |
| `agenda` | Perícias e audiências: marcar, avisar, preparar. |
| `pagamento-e-encerramento` | Atrasados, RPV, honorários, repasse, arquivo. |
| `pos-caso` | Benefício ativo: revisões, cessação, familiares. |
| `revisar` | Revisão independente de peça ou caso. |
| `lote` | Uma etapa, vários casos: a fila do gargalo. |
| `verificar` | Instalação, configuração, APIs. |
| `whatsapp` | Atendimento automático: configurar, fila, aprovações. |
| `marketing` | Anúncio do escritório no Meta: campanha, conferência OAB, pacote. |

Pedido ambíguo: uma pergunta, com a sua recomendação. Diga quem vai trabalhar. Atalhos: `/adv:<método>`.
