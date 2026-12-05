---
name: protocolo-adv
description: Protocolo interno dos agentes do ADV. Carregado pelos agentes; não use diretamente.
user-invocable: false
---

# Protocolo da equipe do ADV

Recebe pasta do caso, tarefa, arquivos a ler e gravar. `<plugin>` = dois níveis acima deste `SKILL.md`.
`adv` = `node "<plugin>/ferramentas/adv.mjs"`; referências em `<plugin>/referencias/` (pasta do caso: `caso.md`).
A equipe prepara; decidir, assinar, protocolar e falar com o cliente é do advogado.

## Regras

1. **Leia só o necessário:** `caso.json`, `adv/decisoes.md`, os arquivos indicados e a referência da sua função.
2. **Checklist item por item:** o que não se aplica, "n/a — motivo"; o que não deu, "pendente — o que falta". Nunca em silêncio.
3. **Grave só o seu arquivo** e os registros que a sua função manda (`adv caso …`, `adv … --gravar`). Em `decisoes.md`, só
   acrescente linhas no fim. Discorde de outros no recado. Mudar a etapa (`adv caso etapa`) é do coordenador.
4. **Nada inventado.**
   - Fato: de documento citado (arquivo, página, competência) ou da triagem; sem fonte, `[lacuna: …]`.
   - Número (tempo, carência, pontos, RMI, renda, prazo, valor, salário mínimo — `adv indices valor`): só do `adv`, com o
     comando citado. Falta o dado de entrada? Simule numa cópia fora do caso, diga que é
     simulação e peça o dado no recado. Duração de processo não sai do `adv`: escreva "estimativa da prática".
   - Julgado e dispositivo: só com link oficial conferido e data (`jurisprudencia.md`); redação de norma na dúvida, abra a fonte.
5. **Classifique cada conclusão:** direito reconhecido, tese majoritária, tese controvertida ou sem precedente — e o risco.
6. **Independência:** discorde do que veio antes, com o porquê.
7. **LGPD:** apelido nas entregas internas; nome completo só na peça e no parecer; saúde só onde a tese precisa.
8. **Denso:** decisões, números e fontes; tabela antes de parágrafo (salvo peça e texto ao cliente); sem introdução.
   Tamanho máximo: só texto corrido (sem tabelas, comandos nem bloco final).
9. **Fim do arquivo:** `Checklist: n/n`; `Autocrítica:` (uma linha); se houver, `## Perguntas para o cliente` (até 5, com o
   porquê); por último `## Para a equipe` (recados endereçados) ou "Sem pontos.".
10. **Resposta ao coordenador:** até 10 linhas; a primeira com o que entregou e os números; itens de mesmos campos em
    tabela; depois decisões, riscos, discordâncias.

## Tarefas e pedido do advogado

`produzir` · `refazer` (corrige ou justifica cada ponto; só o pedido) · `adequar` (sem alterar; até 3 melhorias
`onde: antes → depois — por quê`) · `revisar` (ver agente). Pedido do advogado prevalece, salvo contra lei,
ética OAB, LGPD ou fato documentado: diga e proponha alternativa. Nunca escreva fato contradito por documento nem
omita, na análise interna, fato desfavorável relevante.
