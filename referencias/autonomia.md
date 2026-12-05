# Autonomia: rotinas e gestão do escritório

O ADV roda sozinho o que é **leitura e conta**; o que é **ato** (protocolar, peticionar, enviar mensagem, assinar)
fica com o advogado.

| Rotina | O que faz | Como rodar |
|---|---|---|
| Relatório do dia | na 1ª sessão do dia, sozinho: urgências, intimações novas no DJEN, próximos 7 dias, pendências; só leitura, salvo em `<escritorio>/relatorios/` | gancho `SessionStart` do plugin (`adv dia`); desligue com `adv config --relatorio-diario nao` |
| Abertura do dia | intimações, prazos (fatal, interno, conferência), agenda e avisos, ações vencidas, relatório do dia | método `rotina-do-escritorio` |
| Intimações do dia | busca no DJEN pelas OAB configuradas, liga cada publicação ao caso, conta o prazo e registra em `caso.json` | método `intimacoes-do-dia` |
| Acompanhamento | movimentos novos no DataJud dos processos de cada caso | método `acompanhar` |
| Índices | INPC do mês | `adv indices atualizar` (mensal) |

## Agendar (sem ferramenta paga)

Cron local, em dias úteis às 7h, gravando o relatório no escritório:

```
0 7 * * 1-5  cd <escritorio> && claude -p "/adv:rotina-do-escritorio" --permission-mode acceptEdits >> rotinas.log 2>&1
```

Só leitura e contas: `node <plugin>/ferramentas/adv.mjs intimacoes --registrar && node <plugin>/ferramentas/adv.mjs dia --gravar`
roda sem o Claude. Em casos reais, o agendamento fica na conta `claude` (é ela que acessa os dados dos clientes).

## Portões de aprovação (não automatizar)

1. Escolha da tese e da via (estratégia aprovada pelo advogado).
2. Peça com `VEREDITO: APROVADO` lida e assinada pelo advogado.
3. Qualquer mensagem ao cliente, ao INSS ou ao Judiciário.
