# Método: intimações do dia

**Quando usar:** rotina diária (manual ou agendada) e sempre que pedirem "o que saiu no diário?". Só leitura e contas.

1. `adv intimacoes --registrar` (OAB da configuração; últimos 3 dias) ou a ferramenta MCP `adv_intimacoes`.
2. Para cada publicação **ligada a um caso**: leia o texto, identifique o ato (sentença, despacho, intimação para
   manifestar, perícia, audiência) e o prazo que ele abre (dias e fundamento). Conte com `adv prazo --disponibilizacao
   <data> --dias <n>` (ou `--tipo`). Registre com `adv caso prazo --caso <pasta> --descricao "<ato> — <o que fazer>"
   --vencimento <data> --origem "DJEN <data> id <id>"` (o `adv` calcula o prazo interno, 2 dias úteis antes). Prazo que
   depende de leitura duvidosa: registre o menor, com "[conferir]" na descrição.
   **Dupla conferência:** a contagem é refeita por outra pessoa, que registra `adv caso conferir --descricao "<prazo>"
   --por "<nome>"` (referência `controladoria`). Quem cadastrou não confere.
3. Publicação **sem caso** (processo novo ou não cadastrado): liste à parte para o advogado criar o caso.
4. Audiência ou perícia marcada: registre como prazo com a data do ato.
5. `adv dia --gravar` e responda com: vencidos, internos vencendo hoje e amanhã, prazos sem conferência, publicações sem caso. Nada é cumprido
   automaticamente; a peça de resposta segue o método `peca`.

**Com a vigia ligada** (`adv vigia`, agendada; referência `vigia`): as publicações novas já chegam ao caso com um prazo
**PROVISÓRIO** (5 dias úteis, sem conferência). Comece por `adv vigia alertas`; para cada provisório, leia a intimação,
registre o prazo real (passo 2) e dê o provisório por cumprido com `adv caso cumprir --descricao "<provisório>"`.

Limites do DJEN e do DataJud (consultas por janela, atraso da base): referência `apis`. O `adv` guarda as respostas em
cache por alguns minutos; repetir a mesma consulta não gasta o limite.
