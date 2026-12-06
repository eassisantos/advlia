# Editor WYSIWYG de modelos: medições do LíderHub (06/12/2026)

Medido no LíderHub, em Jurídico › Modelos de contrato › abrir um modelo (`?editor=1`), só para leitura. Os valores
de cor estão convertidos para hex com canvas; os de geometria são os do `getBoundingClientRect` e do `getComputedStyle`
com a janela em 1440 × 900. Não copiamos código, fontes nem ícones: só os valores.

## Estrutura da tela

| Região | Medida | Observação |
|---|---|---|
| Trilho de ícones | 64 px (link ativo 56 × 43, raio 10) | ícone e rótulo embaixo, fundo do corpo |
| Coluna de seções | 224 px | "Contratos" e "Modelos de contrato" |
| Topo | 48 px, fundo `#f3f6f8`, sem borda, padding 0 12 px, gap 12 | pílulas "Próximo" e "Trilha ao vivo" |
| Cabeça do editor | o nome do modelo está a 57 px do topo (altura 36); a faixa inteira não foi medida | voltar, nome (input 448 px, 14 px, peso 500), etiquetas, Cancelar, Salvar |
| Barra de formatação | 41 px, padding 6 × 12 | fica sobre a folha, na coluna central |
| Coluna central (folha) | 689 px de largura | fundo levemente quente, borda 1 px, raio 10 |
| Painel lateral | 352 px (x = 1073) | abas "Campos · 21" e "Quem assina" |

## Cores (hex, aproximados)

| Uso | Valor |
|---|---|
| Fundo do corpo e do trilho | `#f9fafc` |
| Topo, barra de formatação | `#f3f6f8` |
| Folha (papel) | `#fdfefe` (quase branco) |
| Texto | `#060809` |
| Texto suave | `#616466` |
| Borda | `#dcdee0` |
| Primária (botão Salvar, chips, aba) | `#2563eb`, texto `#ffffff` |
| Chip de campo | fundo `#2563eb` a 10 %, texto `#2563eb`, raio 4 |
| Aba ativa | fundo ≈ `#f9fafc` sobre o segmento ≈ `#eef0f3`, raio 8 |
| Item ativo do trilho | `#e5e7eb` aprox. (fundo 92 % de `#eef1f4`), raio 10 |
| Botão pressionado (formatação) | ≈ `#eef0f3` (oklch 0,96) |

## Tipografia

- **Interface:** Geist (variável), 14 px, peso 500 nos rótulos e 400 no corpo. Botões de 12,8 px.
- **Folha do contrato:** fonte serifada do sistema (`ui-serif, Georgia, Cambria, Times New Roman`), 16 px, altura de
  linha 26 px, peso 700 nos títulos de cláusula.
- **Chips de campo:** 12,8 px, altura de linha 17,6 px.
- **Painel lateral:** 13 px na aba ativa, 14 px nos rótulos de campo.

## Medidas de componentes

| Componente | Valor |
|---|---|
| Botão Salvar / Cancelar | 28 px de altura, padding 0 10, raio 8, 12,8 px |
| Botão "Campo" e "Papel timbrado" | 28 px de altura |
| Botão de formatação | 28 × 28, raio 8 |
| Segmento de abas | 40 px de altura, padding 4, raio 10 |
| Campo em tela de lista (input) | altura 36 px, padding 4 × 8 |
| Miolo da folha | padding 48 px |

## Comportamento observado

1. **Campos inline:** cada campo do modelo aparece como um chip azul dentro do texto. Clicar no chip seleciona o campo,
   com um contorno azul de 1 px, e não abre um diálogo.
2. **Painel de campos:** a lista de campos fica à direita. Cada item tem o nome (editável), o tipo (combobox: texto
   curto, texto longo, CPF ou CNPJ, e-mail, telefone), e o interruptor "Dado obrigatório" ligado por padrão.
3. **Abas do painel:** "Campos · 21" (com contagem) e "Quem assina". O texto de ajuda do painel fica em cima da lista.
4. **Assinatura arrastável:** o bloco "Assinatura do cliente" tem a dica "Arraste para mudar a assinatura de lugar" e
   o rótulo "Arraste para mover". A assinatura muda de posição com o arrasto.
5. **Barra de formatação:** Título (H1), Cláusula (H2), Negrito, Itálico, Lista, Centralizar, Quebra de página, Campo,
   Papel timbrado. Os botões de estado (Título) ficam marcados com `aria-pressed`.
6. **Cabeçalho:** o nome do modelo é um input sem borda, que mostra a borda só ao ter foco. Etiquetas são um combobox
   com o rótulo "Pôr etiqueta". Salvar é o único botão primário.
7. **Notificações:** o aviso de novidade (LidSign) fica no trilho, com botão de fechar.

## O que levar para o nosso editor

Pontos em que o nosso painel ainda difere (conferir no protótipo antes de mudar):

- **Fonte:** a interface do LíderHub usa Geist, e a nossa usa a pilha do sistema. Trocar exige incluir o arquivo da
  fonte no painel. Decisão do dono, não feita aqui.
- **Folha:** a serifada do sistema, 16 px e altura 26 px. Conferir a nossa folha com esses valores.
- **Chips:** 12,8 px, fundo a 10 % da primária, raio 4. Conferir se os nossos campos seguem o mesmo padrão.
- **Painel lateral:** 352 px com abas segmentadas. Conferir a largura e o estilo das abas.
- **Botões do editor:** 28 px de altura. No painel usamos 32 px (área de toque `--alvo`); manter 32 px.

Os valores de geometria e cor do editor estão aqui para comparação. Os tokens do painel ainda não foram alterados
para este editor.

## Placeholders: lógica observada

Medido sem alterar o modelo (nada foi inserido, editado nem salvo).

- **Motor:** o texto é um editor ProseMirror (Tiptap), `contenteditable` com `role="textbox"` e rótulo "Texto do modelo".
- **Campo como nó:** cada placeholder é um nó atômico (`span.node-field`, `contenteditable="false"`), renderizado por
  componente React. Não se edita o texto do chip dentro da folha: ele é selecionado e apagado como um bloco.
- **Nome compartilhado:** o nome do chip e o valor do input da coluna são o mesmo texto. O input tem `maxlength="80"`
  e identificador técnico no `aria-label` (ex.: `nome_cliente`, `cpf_cliente`).
- **Texto de exemplo entre parênteses:** o nome traz a dica de formato, como "(ex.: 30)" ou "(ex.: SP)". Ela aparece
  no chip e no painel, e é o que o cliente vê ao preencher.
- **Botão "Campo":** abre um diálogo (`aria-haspopup="dialog"`) com a dica "Entra onde o cursor está no papel. É o que
  muda um contrato para o outro". Traz:
  - catálogo fixo de 21 campos em chips, agrupados pelo papel (cliente, contrato, escritório);
  - um campo livre "Outro:" com botão "Inserir" (o exemplo é "Nº do processo");
  - a seção "Assinatura", com o botão "Do cliente".
- **Coluna "Campos · 21":** uma linha por campo, com:
  - nome (input, editável);
  - tipo (combobox `aria-haspopup="listbox"`, rótulo "Tipo do campo …");
  - interruptor "Dado obrigatório", ligado por padrão, exceto em E-mail e Telefone, que vêm desligados.
- **Tipos de campo:** Texto curto, Texto longo, CPF ou CNPJ, Data, Valor em reais, Telefone, E-mail. O efeito do tipo
  no preenchimento não foi medido.
- **Aba "Quem assina":** lista as pessoas que assinam todo contrato do modelo ("1ª pessoa: Cliente", botão
  "+ Mais alguém assina"). O aviso diz "Na hora de enviar, você só escolhe o cliente". Traz o interruptor "Foto do
  rosto (selfie)", que vale para todo contrato do modelo, sem desligar no envio.

## Coluna lateral: lógica observada

- **Largura e posição:** 352 px, colada à direita da folha. Rola sozinha, com barra própria.
- **Abas segmentadas:** a aba ativa tem fundo claro e peso 500.
- **Ajuda no topo:** um parágrafo explica o papel da aba ("É o que você preenche na hora de enviar…").
- **Cartão por campo:** o cartão é o agrupamento do nome, do tipo e do interruptor; o mesmo nome aparece na folha.
- **Seleção:** clicar num chip da folha seleciona o nó (contorno azul). A ligação com a coluna não foi medida.
- **Grupos:** "Do cliente", "Do contrato", "Do escritório", com cabeçalhos de nível 3.

## Para o nosso editor

- O catálogo do botão "Campo" (21 campos em chips e a dica de cursor) é o que falta no nosso painel, se a folha
  ainda não tiver um diálogo de inserção.
- O tipo do campo (7 opções) é o que falta comparar no nosso painel; o efeito dele no preenchimento ainda precisa ser medido.
- A aba "Quem assina" e a selfie são decisões de produto, não de layout: ficam para a conversa com o dono.
