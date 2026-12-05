> **Modelo de partida — o advogado revisa e assina.**
> Quando usar: quesitos da parte autora para a perícia médica em auxílio por incapacidade temporária, aposentadoria por
> incapacidade permanente ou auxílio-acidente.
> Pronto no caso: laudos e exames em `documentos/`; `adv/incapacidade-bpc.md` com DID, DII e atividade habitual.
> Marcadores principais: `{{cliente.nome}}`, `{{processo.numero}}`; bloco SE para acidente ou doença do trabalho.

**Processo:** {{processo.numero}}
**Autor(a):** {{cliente.nome}}
**Réu:** Instituto Nacional do Seguro Social — INSS

## Quesitos da parte autora — perícia médica

### Diagnóstico

1. A parte autora tem doença, lesão ou sequela? Qual? (Indicar a CID apenas se necessário à conclusão.)
2. Qual a data de início da doença (DID)? Em que elementos o(a) perito(a) se baseia?

### Incapacidade

3. A doença, lesão ou sequela gera incapacidade para o trabalho? Desde quando (DII)? Em que elementos se baseia a data?
4. Qual a atividade habitual da parte autora? A incapacidade alcança essa atividade?
5. A incapacidade é total (para qualquer atividade) ou parcial (só para algumas)? Quais atividades ficam impedidas?
6. A incapacidade é temporária ou permanente? Se temporária, qual o prazo estimado de recuperação?
7. Houve agravamento ou progressão da doença depois do início? Desde quando?
8. Na data da cessação do benefício anterior ([lacuna: data], se houver), a incapacidade persistia?

### Tratamento e reabilitação

9. Qual o tratamento em curso? Ele está acessível pelo SUS? Há expectativa de melhora com ele?
10. Considerando idade, escolaridade e histórico profissional, a parte autora pode ser reabilitada para outra atividade
    que lhe garanta a subsistência?

### Assistência de terceiro e sequelas

11. A parte autora necessita da assistência permanente de outra pessoa para as atividades da vida diária (Lei 8.213, art. 45)?
12. Há sequela consolidada que reduza a capacidade para o trabalho que habitualmente exercia?

<!-- SE: acidente do trabalho ou doença ocupacional -->
### Nexo com o trabalho

13. Há nexo entre a doença, lesão ou sequela e o trabalho ou um acidente de trabalho? Em que elementos se baseia?
<!-- FIM SE -->

### Documentos e outros esclarecimentos

14. O(A) perito(a) examinou os documentos médicos juntados (Doc. [lacuna: n])? Algum foi desconsiderado? Por quê?
15. Há outros esclarecimentos que o(a) perito(a) considere úteis ao julgamento?

[lacuna: cidade], {{hoje}}.

{{escritorio.advogado}}
OAB {{escritorio.oab}}
