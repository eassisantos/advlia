# Comece aqui

## 1. Instalar

```
claude plugin marketplace add /mnt/dados/projetos/plugin-claude/adv
claude plugin install adv@adv-local
```

Precisa de Node 22 ou mais novo e do `pdftotext` (`sudo apt install poppler-utils`).

## 2. Configurar (uma vez)

No Claude: "ADV, verificar". Ou direto no terminal:

```
node ferramentas/adv.mjs config --oab 123456/SP --escritorio <pasta do escritório>
node ferramentas/adv.mjs indices atualizar
node ferramentas/adv.mjs doutor
```

A OAB não é segredo. Em casos reais, a pasta do escritório fica em `/home/mrson/dados-clientes/` e é usada pela conta
`claude`. Nesta conta, use o escritório de teste (fictício), gerado numa pasta temporária.

## 3. Testar com o caso fictício

```
node testes/dados/escritorio-de-teste.mjs /tmp/adv-teste
node ferramentas/adv.mjs planejar --caso /tmp/adv-teste/casos/2026-001-joana
```

ou, no Claude: "ADV, faz o planejamento do caso /tmp/adv-teste/casos/2026-001-joana". Apague `/tmp/adv-teste` no fim.

## O que pedir

| Pedido | Método |
|---|---|
| "ADV, chegou esta mensagem: …" | `primeiro-contato` |
| "ADV, caso novo: <relato do cliente>" | `caso-completo` |
| "ADV, consulta com este cliente: …" | `triagem` |
| "ADV, prepara o contrato do caso X" | `contratacao` |
| "ADV, o que tenho hoje?" | `adv dia` (sai sozinho na 1ª sessão do dia) |
| "ADV, abre o dia" | `rotina-do-escritorio` |
| "ADV, marca a perícia do caso X para 15/12 às 9h" | `agenda` |
| "ADV, saiu a RPV do caso X" | `pagamento-e-encerramento` |
| "ADV, quais clientes precisam de revisão do BPC?" | `pos-caso` |
| "ADV, quando ela pode se aposentar e com quanto?" | `planejamento` |
| "ADV, a dona Maria tem direito ao BPC?" | `bpc` |
| "ADV, o seu João consegue a aposentadoria rural?" | `rural` |
| "ADV, salário-maternidade da Lia, parto em maio" | `maternidade` |
| "ADV, lê este CNIS" | `analisar-documentos` |
| "ADV, faz o recurso ao CRPS do caso X" | `peca` |
| "ADV, o que saiu no diário hoje?" | `intimacoes-do-dia` |
| "ADV, como está o processo 0000000-00.0000.4.01.0000?" | `acompanhar` |
| "ADV, busca o CNIS da Joana no Meu INSS" | `consultar-portais` (navegador; o login é seu) |
| "ADV, atendimento no WhatsApp" | `whatsapp` |
| "ADV, revisa esta inicial" | `revisar` |
| "ADV, monta uma campanha de BPC" | `marketing` |
| "ADV, lote de redação" (ou da etapa do gargalo) | `lote` |
| Falar em vez de digitar | `/voice tap` (ditado do Claude Code) ou `adv ditar --iniciar` / `--parar` (transcrição neste computador) |
| "ADV, verificar" ou "ADV, configura o ADV" | `verificar` (começa pelo `adv configuracao`: o que falta, por importância) |

## Rotina automática

`referencias/autonomia.md`: intimações e relatório do dia todo dia útil às 7h, por cron, sem ferramenta paga.
