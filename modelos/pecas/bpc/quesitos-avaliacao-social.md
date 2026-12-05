> **Modelo de partida — o advogado revisa e assina.**
> Quando usar: quesitos da parte autora para a avaliação social (estudo socioeconômico) no BPC da pessoa idosa ou com
> deficiência (Lei 8.742/93, art. 20 §§1º, 3º e 6º).
> Pronto no caso: `adv/bpc.json` (`adv bpc --gravar`) e o CadÚnico em `documentos/`.
> Marcadores principais: `{{cliente.nome}}`, `{{processo.numero}}`, `{{bpc.*}}`.

**Processo:** {{processo.numero}}
**Autor(a):** {{cliente.nome}}
**Réu:** Instituto Nacional do Seguro Social — INSS

## Quesitos da parte autora — avaliação social

### Composição familiar

1. Quem mora com a parte autora sob o mesmo teto? Informe nome, parentesco, idade, estado civil e ocupação de cada pessoa.
2. Alguma dessas pessoas é casada, vive em união estável, é divorciada, separada ou viúva? Alguma está internada ou
   acolhida em instituição?
3. Há parentes que não moram na casa e prestam ajuda regular? Qual ajuda e com que frequência?

### Renda

4. Qual é a renda mensal de cada morador e qual a origem (trabalho formal, informal, benefício, programa social, estágio,
   aprendizagem, pensão alimentícia)?
5. Algum morador idoso (65 anos ou mais) ou com deficiência recebe benefício previdenciário ou assistencial? De que valor?
6. A renda é regular ou varia de mês a mês?

### Gastos

7. Quais são as despesas mensais da família com aluguel, água, energia, gás, alimentação e transporte?
8. Há gastos contínuos com medicamentos, fraldas, alimentação especial, consultas, terapias ou transporte para
   tratamento que o SUS ou o SUAS não fornecem? Qual o valor?

### Moradia e acesso a serviços

9. Descreva a moradia: tipo, propriedade, número de cômodos, materiais, estado de conservação, saneamento e mobiliário.
10. A família tem acesso a serviços de saúde, assistência social, educação e transporte? A que distância?

### Barreiras e participação

11. <!-- SE: pessoa com deficiência -->Quais barreiras ambientais (acessibilidade da casa e do entorno, transporte) e
    atitudinais a parte autora enfrenta? Elas limitam sua participação na comunidade, no estudo ou no trabalho?<!-- FIM SE -->
12. A parte autora depende de terceiros no dia a dia? Quem presta esse cuidado e o que isso exige da família?

### Conclusão

13. Na avaliação do(a) assistente social, a família tem meios de prover a manutenção da parte autora?
14. Há outros esclarecimentos que o(a) assistente social considere úteis ao julgamento?

[lacuna: cidade], {{hoje}}.

{{escritorio.advogado}}
OAB {{escritorio.oab}}
