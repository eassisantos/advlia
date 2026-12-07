# Ferramentas do ADV

`node ferramentas/adv.mjs <comando>` — Node ≥ 22, sem dependências. `adv ajuda <comando>` mostra o uso.

## Estrutura

```
ferramentas/
  adv.mjs              despachante (lê argumentos, chama o comando, trata ErroAdv)
  comandos/            um arquivo por comando: { nome, uso, faz, detalhes, executar }
    _comum.mjs         pastaCaso, vinculosDo, json, brl, VERSAO
  lib/                 a lógica (nunca imprime nem encerra o processo; lança ErroAdv)
    nucleo/            erro, datas, tabelas (teto e mínimo), cnj, notificar (aviso na área de trabalho por sistema)
    calculo/           tempo, regras (EC 103), rmi, qualidade de segurado, atrasados
    beneficios/        bpc, rural, maternidade, provas (mapa de provas rurais)
    escritorio/        caso (contrato da pasta, agenda, prazos do caso; com caso-revisao e caso-painel,
                       reexportados por ele), prazos (calendário e contagem), pecas (modelos),
                       dia (relatório do dia), painel-web (o que só o painel web usa: dias na etapa e o que espera a
                       advogada, com o SHA-256 de cada arquivo; `adv painel --web`), equipe (frentes, entregas e
                       chamadas de agente por caso; no `adv caso status`), marketing (campanhas de anúncio do
                       escritório: versão, mídia, pendências, alertas da OAB e o pacote; `adv marketing`; equipe do EMA em marketing-equipe e gerador
                       de mídia em marketing-geracao, reexportados por ele), servidor (o servidor
                       do escritório: liga e religa o painel com o executor e a Lia; `adv servidor`), automacoes (IA
                       automática até o portão; `adv automacoes`), portoes (aprovar, devolver, assumir), edicao
                       (editar e excluir itens e documentos), lixeira (`adv lixeira`), historico (historico.jsonl)
    atendimento/       WhatsApp: regras (fonte única), guardas, ferramentas e atendente (cliente da API injetado), estado e
                       fila, configuração do agente da Meta (meta), lembretes, arquivo das chaves (chaves), modelo falso
    fontes/            apis (DataJud, DJEN, Banco Central, configuração; endpoints), cnis (leitura do PDF), google (Agenda),
                       abertos (ViaCEP, IBGE, temas do STJ)
painel-web/            painel web próprio (fase 1, só leitura): servidor.mjs (node:http) lê pelo adv; publico/ (front comum
                       ao servidor e ao protótipo da fase 0); demonstracao.mjs (escritório fictício). Ver painel-web/LEIA-ME.md
servidor/              MCP adv-dados: mcp.js (protocolo), ferramentas/{fontes,calculos}.mjs (13 ferramentas)
```

## Comandos

| Grupo | Comandos |
|---|---|
| Atendimento | `whatsapp` (meta, fila, contatos, conversa, assumir, devolver, aprovar, fase, simular); serviço em `whatsapp/servico/` |
| Caso e escritório | `caso`, `verificar`, `agenda` (com `confirmar`), `backup`, `painel` (só os dados do painel web: `--web --json`), `dia` (relatório do dia; também pelo gancho `ganchos/inicio-do-dia.mjs`), `peca` (modelos de peça preenchidos) |
| Documentos | `cnis` |
| Aposentadoria | `tempo`, `planejar`, `rmi` |
| Benefícios | `qualidade`, `bpc`, `rural`, `maternidade` |
| Valores | `atrasados`, `indices` |
| Prazos e processos | `prazo`, `intimacoes`, `processo`, `vigia` (automação agendada: intimações, movimentos, prazos; `agendamento/`) |
| Instalação | `config`, `doutor` |

## Comando novo

1. Lógica em `lib/<grupo>/<arquivo>.mjs` com teste em `testes/unidade/`.
2. `comandos/<nome>.mjs` exportando `{ nome, uso, faz, detalhes, executar }`.
3. Import e entrada na lista de `adv.mjs` (a ordem é a da ajuda).
4. Linha nesta tabela, passo na fumaça (`testes/fumaca/fumaca.sh`) e, se for útil a rotinas, ferramenta MCP em
   `servidor/ferramentas/`.
