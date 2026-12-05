# Plano: roteiros de atendimento (inteligência dos agentes do LíderHub)

Pedido do dono, 04/12/2026: "Importe toda a inteligência, formato, configuração da LíderHub para o plugin adv", com o
BPC/LOAS e os outros 11 modelos da galeria. Estudo de origem: `/mnt/dados/projetos/internos/conhecendomike/agente-bpc-loas/`.

## Decisões do dono (04/12/2026)

1. **Honorários:** proposta padrão por roteiro, aprovada uma vez pela advogada (com hash, como os outros portões). O
   atendimento pode apresentá-la; mudou o texto, a aprovação antiga deixa de valer.
2. **Fora do perfil:** o atendimento anota o critério e passa à equipe com uma frase neutra; uma pessoa decide encerrar.
   Nunca "não tem direito".
3. **Outras áreas:** os seis modelos trabalhistas, bancários e de consumidor ganham roteiro completo, com regras e
   prazos conferidos na fonte oficial.
4. Os textos do agente foram tratados como do escritório; mesmo assim, tudo foi reescrito com texto próprio do ADV
   (o estudo registra que o agente partiu de um modelo da LíderHub).

## Lotes

| Lote | O que entra | Situação |
|---|---|---|
| 1 | Motor de roteiros (`lib/atendimento/roteiros.mjs`), triagem, BPC/LOAS completo, `marcar_fora_do_perfil`, `estimar_renda_bpc` pelo motor do `adv`, critérios do escritório na configuração | feito (0.111.0) |
| 2 | Proposta padrão por roteiro: `adv whatsapp proposta-padrao` (texto, aprovar com hash), o atendimento apresenta a aprovada; aceite e objeção registrados; Ajustes › Atendimento no painel | feito (0.112.0) |
| 3 | Roteiros de incapacidade (auxílio-doença e invalidez, inclusive benefício cortado), auxílio-acidente e salário-maternidade (com `lib/beneficios/maternidade.mjs`); estimativas de cobertura do INSS e do prazo da maternidade pelo motor do `adv` | feito (0.113.0) |
| 4 | Roteiros de outras áreas: trabalhista, reconhecimento de vínculo, rescisão indireta, acidente de trabalho e doença ocupacional, cartão consignado (RMC/RCC), conta suspensa ou invadida, apostas (bets, com o processo de risco à vida). Desligados por padrão; entram por `roteiros.ativos` | feito (0.114.0) |
| 5 | Painel: página Roteiros (Ajustes › Atendimento): roteiros ligados, dados, critérios, fora do perfil e as conversas marcadas; avaliação com cenários por roteiro | feito (0.115.0) |

## O que não entra

Editor de agente pela tela, versões e publicar (o roteiro é código com teste), retorno agendado pelo atendimento (o ADV
não manda a primeira mensagem), cobrança e agenda pelo agente, resposta em áudio.
