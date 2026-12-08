# Padrão visual do painel

Vale para todo o painel web. Os valores ficam em `painel-web/publico/tokens.css`; o teste `padrao-visual` barra cor,
raio e tamanho de fonte escritos direto no CSS ou no JavaScript. Origem: `referencia-ui/25` (medidas do LíderHub) e os
pedidos do dono de 08/12/2026 (mais contraste), que valem sobre ela.

## Cores e superfícies
- Fundo (`--fundo`) sempre mais escuro que o cartão (`--painel`). Nos dois temas, texto com contraste mínimo de 4,5:1.
- Menu lateral escuro (`--trilho-*`). Azul (`--primaria`) para a ação principal, a opção marcada e a seção atual.
- Estado: urgente, pendente, assinado e novo (`-ink`, `-tint`, `-line`, `-soft`). Cor de estado só com esse sentido.
- Cartões, tabelas e botões principais e secundários têm `--sombra-cartao`; flutuantes, `--sombra-flutuante`.
- Cores de reprodução (WhatsApp, papel, avatares) são tokens próprios e só servem a isso.

## Texto
| Token | px | Uso |
|---|---|---|
| `--t-micro` | 10 | trilho, contadores |
| `--t-meta` | 11 | hora, origem |
| `--t-selo` | 12 | selo, cabeçalho de tabela, texto secundário |
| `--t-pequeno` | 13 | apoio, item de menu |
| `--t-texto` | 14 | **corpo** (decisão do ADV; a referência usa 12–13) |
| `--t-titulo` | 15 | título de bloco |
| `--t-grande` | 19 | título de página |
| `--t-numero` | 24 | número em destaque |

`--t-folha` (16) é o texto do documento no editor de modelo; `--t-saudacao` (32), a Lia em tela cheia.

## Raios
`--raio-p` 8 (peça pequena) · `--raio` e `--raio-g` 10 (campo, botão, cartão) · `--raio-dialogo` 14 · `--raio-pilula`
(selo, avatar). `--raio-fio` 3, `--raio-selo` 4, `--raio-etiqueta` 6; `--raio-balao` e `--raio-aparelho` são da conversa.

## Peças
- **Campo e busca:** altura `--alvo` (32; 44 no toque), borda `--borda-forte`, `--raio`, fundo `--painel`.
- **Escolha e filtro** (segmentado e pílula): marcado = preenchido com `--primaria`. **Abas** (trocar de vista): sublinhado.
- **Título de página:** `--t-grande`, a 16 px da esquerda do conteúdo, no topo.
- **Tabela:** cabeçalho sem caixa alta; a linha acende por inteiro.
- **Área de clique:** no mínimo 24 px nos links e botões de texto (WCAG 2.2, 2.5.8).
- Caixa alta só no rótulo de grupo (menu da seção, painel do contato, blocos do funil e dos relatórios).

## Largura
Toda página usa a largura inteira do conteúdo, com 16 px de margem. Ficam estreitos: janelas e gavetas, balões de
conversa, a folha do documento, a conversa em tela cheia com a Lia e os passos guiados (marketing e modo foco).

## Recolhíveis
Coluna recolhida vira **faixa de ícones** (menu da seção, tópicos do especialista, lista de conversas com avatares),
com a dica do nome em cada item; nunca some inteira.

## Ainda fora do padrão (08/12/2026)
- Botões marcados como pequenos são desenhados com 32 px (a referência usa 28).
- Barras de gráfico: verdes no Atendimento, cinza na Produção.

Mudou o padrão: mude os tokens, este documento e o teste juntos.
