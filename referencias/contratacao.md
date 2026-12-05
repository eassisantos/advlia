# Contratação: honorários, documentos e assinatura

Base: Lei 8.906/94 (Estatuto da OAB), arts. 22 a 26; Código de Ética e Disciplina da OAB (2015), arts. 48 a 54;
tabela de honorários da seccional. O Pesquisador confere a redação vigente antes de citar artigo em contrato ou peça.

## Honorários no previdenciário (práticas comuns)

| Forma | Como funciona | Cuidados |
|---|---|---|
| Percentual sobre atrasados | % do que o cliente receber de parcelas vencidas (administrativo ou judicial) | é o mais comum; percentual moderado e compatível com a tabela da seccional; base de cálculo clara |
| Percentual + parcelas do benefício | % dos atrasados + algumas mensalidades do benefício concedido | limitar o número de parcelas; não pode comprometer a subsistência |
| Valor fixo | planejamento, consulta, requerimento simples | vencimento e forma definidos |
| Consulta | valor da tabela ou gratuita como política do escritório | decisão do escritório |

- **Moderação** (Código de Ética, art. 49): honorários fixados com moderação, considerando complexidade, valor,
  condição econômica do cliente e tabela. Benefício previdenciário é verba alimentar: o contrato não pode deixar o
  cliente sem meio de subsistência.
- **Sucumbência:** no JEF não há honorários de sucumbência em 1º grau (Lei 9.099/95, art. 55); só na turma recursal,
  conforme o resultado. Fora do JEF, os sucumbenciais pertencem ao advogado (EOAB, art. 23) e não se confundem com os
  contratuais.
- **Destaque na RPV/precatório** (EOAB, art. 22 §4º): juntar o contrato antes da expedição da requisição para que os
  contratuais sejam pagos diretamente ao advogado.
- O percentual e a forma são **decisão do advogado** registrada em `adv/decisoes.md`; a equipe não sugere número sem
  essa decisão.

## Cláusulas essenciais do contrato

1. Partes completas. 2. Objeto delimitado (fase administrativa, judicial, recursos; o que fica fora, como revisões
futuras e outros benefícios). 3. Honorários: forma, percentual ou valor, base, vencimento, destaque. 4. Despesas e quem
paga. 5. Deveres do cliente (documentos, informar mudanças, comparecer a perícias e audiências). 6. Revogação e
renúncia: honorários proporcionais ao trabalho feito. 7. Proteção de dados (LGPD). 8. Foro. 9. Assinaturas e data.

## Documentos da contratação (modelos em `modelos/documentos/`)

| Documento | Quando |
|---|---|
| Contrato de honorários | sempre |
| Procuração judicial (ad judicia et extra) | ação judicial |
| Procuração para o INSS | requerimento, recurso e acompanhamento administrativo |
| Declaração de hipossuficiência | pedido de justiça gratuita |
| Termo de consentimento LGPD | sempre que houver dado de saúde ou de terceiros do grupo familiar |

## Explicação em voz alta

Leia o contrato com o cliente, sobretudo idoso ou com pouca leitura: o que o escritório faz, quanto custa e quando,
o que acontece se perder, como encerrar o contrato, quem guarda os documentos. Pergunte se ficou alguma dúvida. Entregue
uma cópia.

## Assinatura

- **gov.br (gratuita):** o cliente acessa o assinador do gov.br com a própria conta (nível prata ou ouro para
  assinatura avançada), envia o PDF e baixa o assinado. Conferir no validador oficial do ITI. O escritório não acessa a
  conta do cliente.
- **Presencial:** assinatura à mão; digitalizar e guardar na pasta do caso.
- **Plataformas pagas** (ZapSign, Clicksign, D4Sign): só com decisão do escritório. **ZapSign** tem integração: `adv assinatura`
  (conferido em docs.zapsign.com.br em 2026-12-01). `preparar` mostra o que sairia (sem rede); `enviar --confirmar` cria os
  documentos e o ZapSign manda o link ao cliente (WhatsApp, ou e-mail se não houver telefone); começa no **sandbox, que não tem
  validade jurídica** (`--producao` usa o real); `status [--baixar]` acompanha e guarda o PDF assinado em
  `documentos/07-contrato-e-procuracao/`. Só com o pacote aprovado (`adv peca contratacao --aprovar`); não cria duas vezes;
  no contrato assinam o cliente e a advogada (precisa de `contratado.email`), nos demais só o cliente; o link de assinatura
  não é guardado. Aviso automático (`doc_signed`): `POST /zapsign` no serviço do WhatsApp, com `ZAPSIGN_WEBHOOK_SEGREDO` no
  cabeçalho `Authorization: Bearer` combinado no webhook (o ZapSign não assina o corpo); o aviso grava no caso, baixa o PDF
  na hora (o link dura 60 min) e põe `contrato_assinado` na fila. Token em `ZAPSIGN_API_TOKEN`, no arquivo das chaves (a advogada grava em Ajustes › Integrações, no próprio computador; o ambiente vale antes).

Registro no caso: `adv caso contrato --caso <pasta> --modelo <nome> --honorarios_percentual <n> --assinado_em AAAA-MM-DD --meio_assinatura gov.br`.
