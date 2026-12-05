# Plano de organização do painel

04/12/2026. Revisão das telas na demonstração fictícia (1300 px, tema claro, perfil advogada) e do menu em
`painel-web/publico/app.js`. Celular, tema escuro, folha do caso e perfil de equipe não foram revisados.
**Aplicado em 04/12/2026 (0.116.0), com a seção "Gestão".**

## Regra para decidir o lugar

1. **Trabalho do dia** (Hoje, Conversas, Casos, Documentos, Prazos, Aprovações): onde se age sobre um cliente.
2. **Acompanhar** (Gestão): números e o que a máquina fez.
3. **Configurar** (Ajustes): o que se muda raramente.

Cada função tem uma casa; nas outras telas, só atalho.

## O que está espalhado

| Assunto | Onde está hoje | Casa proposta |
|---|---|---|
| Funil e lista de casos | Escritório › Funil; Casos (mesma tela) | Casos (funil e visões salvas) |
| Números | Escritório › Produção e Uso de IA; Conversas › Relatório; Casos › Relatório; Ajustes › Lia (avaliações) | Gestão: Produção, Atendimento, IA |
| Rotinas | Operações › Agora e Rotinas; Ajustes › Escritório ("Rotina"); Ajustes › Automações | Operações › Rotinas |
| Automações e tetos de gasto | Ajustes › Automações; resumo em Operações | Operações › Automações |
| Backup | Ajustes › Escritório; Operações › Agora; Operações › Rotinas | Operações (rodar, estado, cópias guardadas) |
| Metas e limites | Ajustes › Metas; mostrados em Produção | Fica em Ajustes, com atalho em Produção |
| WhatsApp (Lia) | Ajustes › Atendimento, Integrações e Operações; "Lia" em Ajustes é outra assistente (a do painel) | Ajustes › Atendimento; renomear "Lia" para "Lia do painel" |
| Mensagens, agendadas, contatos, relatório | Botões no topo de Conversas (cortados a 1300 px) | Coluna lateral de Conversas, como nas outras seções |
| Dados do escritório | Ajustes › Escritório e Ajustes › Atendimento ("O escritório") | Escritório; Atendimento fica só com o que é da assistente |
| Alertas e sons | Ajustes, botão no trilho e sino | Ajustes; sino para notificações; tirar o botão do trilho |
| Nome "Escritório" | Seção do trilho e item de Ajustes | Seção vira "Início"; Ajustes mantém "Escritório" |

## Menu proposto

| Seção | Itens |
|---|---|
| Início | Hoje; Primeiros passos |
| Conversas | Caixa; Contatos; Mensagens prontas; Agendadas |
| Casos | Ativos; Funil; Pedem atenção; Encerrados e arquivados |
| Documentos | como está |
| Prazos | como está |
| Aprovações | como está |
| Marketing | como está |
| Gestão | Produção; Atendimento; Uso de IA; Operações (Agora, Rotinas, Automações, Execuções, Lixeira) |
| Ajustes | Minha conta (com alertas); Escritório; Pessoas; Metas; Atendimento; Lia do painel; Técnico (Integrações, MCP, Sobre) |

O trilho continua com 9 itens: "Operações" entra em "Gestão". Alternativa com menos mudança: manter
"Operações" como nome da seção e levar Produção e Uso de IA para ela.

## Etapas (uma versão e um commit por etapa)

1. **Nomes e atalhos** (baixo risco): "Início", "Lia do painel", tirar o botão de som do trilho.
2. **Rotinas, automações e backup em Operações**; Ajustes fica só com cadastro.
3. **Números juntos** em Gestão; Funil passa para Casos.
4. **Conversas com coluna lateral**; corrige os botões cortados.
5. **Revisão**: celular, tema escuro, folha do caso, perfil de equipe, ajuda e Primeiros passos.

Em todas: endereços antigos redirecionam para os novos; permissões por papel não mudam; testes, protótipo e
guias atualizados.
