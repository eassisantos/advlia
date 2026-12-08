# Controladoria: prazos e agenda

Prazo perdido é a principal causa de dano ao cliente, de processo disciplinar e de indenização. **Tolerância zero.**

## Prazo fatal e prazo interno

Todo prazo tem duas datas no `caso.json`:

| Campo | O que é |
|---|---|
| `vencimento` | prazo fatal, contado com `adv prazo` (referência `prazos`) |
| `interno` | 2 dias úteis antes do fatal (calculado pelo `adv`); é a data que a equipe persegue |
| `conferido_por` | quem conferiu a contagem (não pode ser quem cadastrou) |
| `cumprido` | só depois do protocolo, com a data |

## Rotina diária (método `rotina-do-escritorio`)

1. Ler as publicações do DJEN (`adv intimacoes --registrar`) e, se houver, os sistemas dos tribunais e o Meu INSS.
2. Para cada publicação ligada a um caso: ato, prazo, fundamento, `adv prazo`, `adv caso prazo` com a origem.
3. **Dupla conferência:** outra pessoa refaz a conta e registra `adv caso conferir --descricao "<prazo>" --por "<nome>"`.
4. Agenda: perícias, avaliações sociais, entrevistas rurais e audiências (`adv agenda`) e avisos de 7 e 1 dia.
5. Próximas ações vencidas (antes de hoje) e para hoje de cada caso (`caso.json → proxima_acao`).
6. Relatório do dia (`adv dia --gravar`): vencidos, internos vencendo, sem conferência, agenda da semana, ações vencidas; o escritório inteiro fica no painel web (`/adv`).

## Regras

- Prazo novo é cadastrado **no mesmo dia** em que se tomou ciência.
- Leitura duvidosa do ato: cadastre o prazo menor e marque "[conferir]" na descrição até o advogado decidir.
- Exigência do INSS e recurso ao CRPS contam como prazo (dias corridos).
- Feriado local e suspensão por portaria: em `feriados_extras` da configuração; quem souber registra.
- Prazo cumprido: marque com `adv caso cumprir` só depois do protocolo, com o comprovante na pasta.
- Ninguém sai de férias com prazo sem responsável substituto anotado.

## Agenda

| Tipo | Avisos ao cliente | Preparo |
|---|---|---|
| `pericia_medica` | ao marcar, 7d, 1d | documentos médicos, relato verdadeiro |
| `avaliacao_social` | ao marcar, 7d, 1d | grupo familiar, renda, gastos |
| `entrevista_rural` | ao marcar, 7d, 1d | documentos rurais, testemunhas se pedidas |
| `audiencia` | ao marcar, 7d, 1d | testemunhas, documentos, horário e link |
| `atendimento` / `retorno` | 1d | documentos pedidos |
