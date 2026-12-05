# Método: caso completo

**Quando usar:** caso novo (do primeiro contato) ou caso parado que precisa ir até a peça revisada e o acompanhamento. **Quando não usar:** só um
cálculo (`planejamento`), só uma peça com o resto pronto (`peca`), só prazos (`intimacoes-do-dia`).

`adv` = `node "<plugin>/ferramentas/adv.mjs"`. Pasta do caso = `<escritorio>/casos/<AAAA-NNN-apelido>`.

## Trilha e ondas

Depois da triagem, escolha a trilha (`adv referencia roteamento --secao "Trilhas"`) e registre em `decisoes.md`:
**rápida** (requerimento ou recurso administrativo de BPC, salário-maternidade, incapacidade ou idade urbana, sem
especial ou rural e sem tese controvertida) ou **completa** (o resto). Na rápida: decisão numa chamada só do
Estrategista (`viabilidade-e-estrategia`, portões 1 e 2 juntos), pesquisa pulada com motivo, cálculo só em
aposentadoria; a revisão nunca é pulada. Rode em ondas (`adv referencia roteamento --secao "Paralelo"`), até 3 agentes.
Comece pelo que a automação já fez: `adv/pre-consulta.md`, `documentos/00-recebidos/`, `adv/cnis-rascunho.json`,
prazos e agenda já no `caso.json`.

## Sequência

1. **Contato.** Sem pasta: método `primeiro-contato` (`adv caso novo`, `adv:atendimento`). Com pasta:
   `adv caso status --caso <pasta>` e retome da etapa registrada (não refaça o que está pronto).
2. **Triagem** — `adv:triagem` (`produzir`), com a consulta. Ponto de verificação: prazos correndo? Se sim, registre já
   (`adv caso prazo`) e avise o advogado antes de seguir.
3. **Viabilidade** — `adv:estrategista` (tarefa `viabilidade`; na trilha rápida, `viabilidade-e-estrategia`, e o passo 7 sai junto). **Portão 1:** o advogado decide aceitar, recusar ou
   planejar: `adv caso decidir --caso <pasta> --decisao aceitar|recusar|planejar --por "<advogado>" --motivo "..."` (e uma
   linha em `decisoes.md`). Recusar já encerra o caso; mande a mensagem respeitosa pelo `adv:relacionamento`.
4. **Contratação** — método `contratacao`. **Portão do advogado** na minuta. Só segue com o contrato assinado e
   registrado no `caso.json` (onda B: o Analista pode começar junto, se o advogado autorizar em `decisoes.md`).
5. **Documentos** — `adv:analista-documental`. Ponto de verificação: `adv tempo` roda sem erro nos dois cenários.
   Se houver período especial ou rural: `adv:especialista-tempo-especial-rural`. Se houver doença, deficiência ou baixa
   renda: `adv:especialista-incapacidade-bpc`. Os dois especialistas podem rodar **em paralelo** (gravam arquivos
   diferentes). Recomendações que mudam `vinculos.json` voltam ao Analista (`refazer`).
6. **Cálculo** — `adv:calculista` (pule em BPC, incapacidade, pensão e salário-maternidade com `--pular-motivo`).
7. **Estratégia** — `adv:estrategista`. **Portão 2:** mostre ao advogado, em até 10 linhas, a via, a regra, a DER, os
   pedidos e a chance; siga só com o "ok" dele (ou com o ajuste, registrado em `decisoes.md`).
8. **Pesquisa** — `adv:pesquisador-jurisprudencia` com as teses da estratégia, junto com o `adv:financeiro` (atrasados da
   DIB escolhida) e o `adv:relacionamento` (andamento ao cliente). Trilha rápida sem tese: `adv caso etapa redacao
   --pular-motivo "trilha rápida: sem tese a pesquisar"`.
9. **Redação** — `adv:redator` com a peça definida na estratégia.
10. **Revisão** — `adv:revisor` (`revisar`), sem passar a ele a opinião de ninguém. REPROVADO: mande cada item ao
    responsável (`refazer`), copie `adv/revisao.md` para `adv/revisao-1.md` e revise de novo (formato "Segunda revisão"
    da referência `revisao`); no máximo 2 voltas, depois leve as pendências ao advogado.
11. **Protocolo.** `adv verificar` sem erro, `adv caso etapa protocolo`. **Portão 3:** entregue ao advogado a peça e a
    lista de documentos a juntar. O protocolo é dele; o número vai para o caso com `adv caso processo`.
12. **Acompanhamento** — `adv caso etapa acompanhamento`; daqui em diante, métodos `rotina-do-escritorio`, `agenda`,
    `acompanhar` e, no resultado, `pagamento-e-encerramento` e `pos-caso`. Mensagem de protocolo ao cliente pelo
    `adv:relacionamento`.

Entre etapas: `adv caso etapa <próxima>` e `adv caso proxima` com a próxima ação. Ao final de cada etapa, diga ao
usuário em 2–3 linhas o que saiu e o próximo passo.
