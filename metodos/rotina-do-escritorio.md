# Método: rotina do escritório (abertura do dia)

**Quando usar:** todo dia útil, no início do expediente (manual ou agendado — referência `autonomia`). Só leitura,
contas e rascunhos; nenhum ato é praticado.

0. Se o relatório do dia já saiu nesta sessão (`<escritorio>/relatorios/<hoje>.md`), parta dele; a rotina registra o
   que o relatório só mostra.
1. **Avisos automáticos:** `adv vigia alertas` (últimas 24 h). Cada aviso tem um dono
   (`adv referencia roteamento --secao "Quem atende cada aviso"`): distribua, urgências primeiro (prazo, cessação, decadência).
   **Intimações:** método `intimacoes-do-dia` (DJEN → ato → prazo fatal e interno → `adv caso prazo`; provisórios da vigia).
2. **Prazos:** `adv dia` — vencidos (alerta máximo), internos vencendo hoje e amanhã, prazos **sem dupla
   conferência**. Para cada um sem conferência, liste para a segunda pessoa conferir (`adv caso conferir --por`).
3. **Agenda:** `adv agenda --dias 7` — atos da semana, compromissos A CONFIRMAR (confira a publicação e `adv agenda
   confirmar`) e avisos de 7 e 1 dia pendentes. Os de cliente com WhatsApp saem sozinhos; rascunho pelo
   `adv:relacionamento` só para quem não tem canal automático.
4. **Próximas ações:** vencidas (`proxima_acao.data` antes de hoje) e para hoje, em blocos separados (`adv dia`: `acoes_vencidas` e `acoes_hoje`); para cada uma, o que fazer e quem. A de hoje não é vencida.
5. **Linha de produção:** `adv producao` — casos acima da meta da etapa, fila acima do limite e o gargalo; para o
   gargalo, proponha o lote do dia (método `lote`). Regras: `adv referencia producao --secao "Como agir"`.
6. **Documentos pendentes** há mais de 15 dias: rascunho de cobrança ao cliente.
   Com as automações ligadas (`adv automacoes`; `referencias/automacoes.md`), diga o que a IA fez sozinha ontem, o
   gasto do dia e o que parou em portão esperando a advogada.
7. `adv dia --gravar` e responda ao usuário, nesta ordem: vencidos → internos de hoje → sem conferência → agenda →
   ações vencidas → linha de produção (gargalo e lote sugerido). Em até 20 linhas.

No painel web, a **Lia** (Ctrl+I) responde às mesmas perguntas do dia ("como está o dia", prazos da semana, gargalo) só
consultando o `adv`; o que precisar ser feito ela propõe e a pessoa confirma na tela (`referencias/lia.md`).
