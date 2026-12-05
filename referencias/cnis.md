# Leitura do CNIS e dos documentos

## Ordem de leitura

1. **CNIS completo com remunerações** (Meu INSS → Extrato de Contribuição, PDF com texto, não foto). Anote a data de emissão.
2. **CTPS** inteira (física ou digital): datas de admissão e saída, anotações de função, alterações salariais.
3. **Carnês/GPS** do contribuinte individual: competência, data de pagamento, código.
4. **PPP e LTCAT** de cada período especial; **documentos rurais** por ano.
5. **Processo administrativo** e carta de indeferimento: o que o INSS reconheceu, o que negou e por quê (é o mapa do litígio).

## `adv cnis ler`

Extrai o texto com o `pdftotext -layout` e procura linhas de vínculo (Seq. + NIT + datas) e de competência (MM/AAAA +
valor). É heurístico e o layout do CNIS muda: o rascunho **sempre** é conferido contra o PDF, vínculo por vínculo, antes de
virar `vinculos.json`. Vínculo sem data de fim recebe a data de emissão e o indicador `SEM-DATA-FIM` para conferência.

## Indicadores frequentes (conferir a legenda impressa no próprio CNIS)

| Indicador | Significado usual | O que fazer |
|---|---|---|
| PEXT | vínculo com informação extemporânea | provar o vínculo (CTPS, ficha de registro, recibos, testemunhas) |
| AEXT-VI / AEXT-VT | remuneração extemporânea | provar a remuneração ou pedir acerto |
| PREC-MENOR-MIN / PSC-MEN-SM-EC103 | recolhimento abaixo do mínimo | complementar, agrupar ou utilizar excedente (após a EC 103) |
| PREC-FBR, IREC-* | recolhimento com pendência (código, alíquota, plano simplificado) | complementar a alíquota quando o benefício exigir |
| AVRC-DEF | acerto de vínculo/remuneração deferido | conferir se já entrou na contagem |
| IEAN | exposição a agente nocivo informada pela empresa (GFIP) | indício de especial; pedir PPP |
| PADM-EMPR | data de admissão divergente | conferir com a CTPS |

Legenda impressa no CNIS prevalece sobre esta tabela.

## Divergências que mais mudam o resultado

- Vínculo da CTPS que não está no CNIS (ou está sem data de saída): CTPS sem rasura goza de presunção relativa de veracidade.
- Competências com remuneração zerada ou no mínimo num vínculo com salário maior: pedir relação de salários à empresa.
- Contribuinte individual com recolhimento em atraso: separar o que conta tempo do que conta carência.
- Benefício por incapacidade no meio dos vínculos: marcar `intercalado: true` só se houver contribuição antes e depois.
