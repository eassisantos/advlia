# Painel web do ADV: 3 conceitos visuais

Uso: advogada + 1 a 3 pessoas da equipe, no computador e no celular. Stack: HTML/JS estático, sem build, sem CDN,
fontes do sistema, ícones SVG inline (Lucide do catálogo do CDS, em sprite `<symbol>` só com os usados). Todos os
dados dos protótipos são fictícios. A escolha é do usuário.

Regras comuns aos três: **cor só para o que pede ação** (urgente e atenção). Concluído e neutro ficam em cinza com
ícone. Todo estado tem ícone + palavra, nunca só cor. Alvos ≥ 44 px (medido: zero abaixo, a 390 e a 1280 px). Texto
mínimo de 14 px (medido). Foco com contorno de 3 px e afastamento de 3 px em qualquer fundo. Conversa só entra por
`textContent`. O painel nunca envia mensagem e a aprovação mostra o texto exato e o SHA-256. Modo claro por padrão,
escuro pelo sistema ou pelo botão "Tema escuro" no rodapé. Movimento até 150 ms, desligado com
`prefers-reduced-motion`.

| | 1. Pauta do dia | 2. Balcão | 3. Quadro |
|---|---|---|---|
| Eixo de organização | prioridade, lida de cima para baixo | canal: a fila é a mesa de trabalho | visão do todo: números, etapas, colunas |
| Navegação | superior (menu no celular) | lateral (abas fixas embaixo no celular) | abas superiores |
| Altura da página, 1280 / 390 px | 5075 / 8024 px | 3138 / 7122 px | 2179 / 5067 px |

---

## 1. Pauta do dia

**Conceito:** o painel como a pauta de um escritório, numerada e lida em ordem: o que pede você primeiro, o resto
depois. Papel, tinta e um verde-garrafa sóbrio; serifa nos títulos e na fala do cliente; sem cartões nem sombras.

**Por que serve:** a advogada lê, não opera. Uma coluna de leitura com 5 itens numerados (Atendimento, Prazos, Para
aprovar, Sugestões, Escritório) responde "o que faço agora?" sem treino. A margem direita guarda o que só se confere
(avisos, assinaturas, backup). É o mais distante de "app de startup".

**Tokens**

| Token | Claro | Escuro | Uso |
|---|---|---|---|
| fundo | `#fbf9f4` | `#191816` | página (papel) |
| suave | `#f2eee4` | `#23211e` | faixa de alertas, linha selecionada, hash |
| texto | `#1f1d1a` | `#eeeae2` | texto e títulos |
| texto-suave | `#57524a` | `#b9b2a5` | apoio, horários |
| borda | `#dcd5c6` | `#3a3631` | filetes (decorativa) |
| borda-forte | `#857d6f` | `#857d70` | botão de contorno, campo |
| primaria / hover | `#1f5244` / `#173f34` | `#8fc7b3` / `#a9d6c6` | botão principal, links, foco, números da pauta |
| sobre-primaria | `#ffffff` | `#10201b` | texto do botão |
| destaque / sobre | `#e6d8b8` / `#2b2620` | `#4a4130` / `#f3ead6` | contagem no menu |
| urgente / fundo | `#9a2b22` / `#f8e9e4` | `#f0a296` / `#3a1e1a` | urgente, vencido (filete de 4 px + palavra) |
| atencao / fundo | `#7a4f00` / `#f6ecd4` | `#e6c27a` / `#352a14` | vence hoje, aguarda aprovação, gargalo |
| ok / fundo | `#1f5244` / `#e4eee9` | `#8fc7b3` / `#1c2e28` | assinado, concluído, aprovado |

- **Tipografia:** títulos em serifa do sistema (`"Iowan Old Style", "Palatino Linotype", Palatino, "Book Antiqua",
  "URW Palladio L", P052, Georgia, serif`), texto em `system-ui, -apple-system, "Segoe UI", Roboto, "Noto Sans",
  Ubuntu, …`. Mono para hash e processo: `ui-monospace, "SF Mono", "Cascadia Mono", "DejaVu Sans Mono", …`.
- **Escala:** corpo 17 px (1.0625rem), entrelinha 1.6; h1 `clamp(28→40 px)`; h2 `clamp(22→26 px)`; h3 18 px;
  pequeno 14 px; fala do cliente 18 px em serifa.
- **Raios** 4 px (cartão e botão) · **sombra** nenhuma (filetes de 1 px) · **espaço** base 4 px (4, 8, 12, 16, 24,
  32, 48, 64) · **traço dos ícones** 1,5.
- **Som:** senoide com cauda longa (sino suave).

**Modelo de layout**
- Topo: marca + menu horizontal (Hoje, Atendimento, Prazos, Aprovações 2, Casos). Logo abaixo, **faixa de alertas**
  de largura total: "Alertas sonoros desligados" + **Ativar alertas**. Ligada, a faixa fica verde-clara.
- 1280 px: coluna de leitura (até cerca de 46 rem) + margem de 19 rem (Avisos com "Ouvir" por tipo, últimos avisos,
  Assinaturas ZapSign, Backup).
- **Fila:** item 1 da pauta, linhas separadas por filete, urgente com fundo rosado e filete. A **conversa** abre logo
  abaixo, como ata (cliente em serifa, assistente recuado, registro do sistema em itálico).
- **Aprovações:** item 3, como uma "folha" com filete verde no topo. Cada documento abre por `<details>` com o texto
  exato e o hash do arquivo, depois o hash do pacote, Aprovar e uma confirmação em linha com o hash abreviado.
- 390 px: uma coluna; menu vira botão "Menu" (Esc fecha e devolve o foco); a margem desce para o fim; o botão de
  alertas ocupa a largura toda.

## 2. Balcão

**Conceito:** o atendimento no centro: fila à esquerda, conversa à direita, como um balcão de recepção. Petróleo
sereno, cartões brancos sobre cinza-azulado, pílulas de estado, navegação lateral fixa.

**Por que serve:** é o que a equipe usa o dia inteiro: mestre-detalhe igual ao WhatsApp Web, que todos já conhecem.
No celular, as abas fixas embaixo (Início, Atendimento, Aprovar, Prazos) deixam tudo a um toque com o polegar, com o
número de urgentes no ícone.

**Tokens**

| Token | Claro | Escuro | Uso |
|---|---|---|---|
| fundo | `#ffffff` | `#141b20` | cartões |
| suave | `#f1f4f6` | `#0d1317` | página, balão do cliente, item selecionado |
| texto | `#16222c` | `#e8eef2` | texto e títulos |
| texto-suave | `#4a5864` | `#a9b6c0` | apoio |
| borda | `#d6dee4` | `#2b363e` | cartões (decorativa) |
| borda-forte | `#7a8893` | `#6f7f8b` | contorno, caixa do hash |
| primaria / hover | `#0b5c6e` / `#084857` | `#6cc3d5` / `#8fd3e1` | botões, links, foco, barras de etapa |
| sobre-primaria | `#ffffff` | `#062229` | |
| destaque / sobre | `#d6efe9` / `#0a3a33` | `#1d3d39` / `#cdeee7` | balão do assistente, selo "Documentos novos" |
| urgente / fundo / sobre | `#b3261e` / `#fdeceb` / `#ffffff` | `#ff9b93` / `#3a1714` / `#2b0806` | pílula urgente preenchida, prazo vencido |
| atencao / fundo | `#8a5300` / `#fff3d9` | `#f0c06a` / `#33270f` | aguarda aprovação (filete no topo do pacote), vence hoje |
| ok / fundo | `#1b6b40` / `#e5f3ea` | `#84d0a3` / `#15301f` | assinado, respondido, backup ok |

- **Tipografia:** só o sans do sistema (pilha acima), números tabulares; mono no hash.
- **Escala:** corpo 16 px, entrelinha 1.55; h1 `clamp(24→30 px)`; h2 20 px; h3 17 px; apoio 15 px; pequeno 14 px.
- **Raios** 12 px cartão, 10 px botão, pílulas 99 px · **sombra** `0 1px 2px rgb(22 34 44 / .06), 0 4px 14px
  rgb(22 34 44 / .06)` · **espaço** base 4 px · **traço** 2.
- **Som:** onda triangular, média (campainha clara).

**Modelo de layout**
- 1280 px: barra lateral de 16 rem (marca, 6 seções com contagem, **Ativar alertas** no pé). Conteúdo: título +
  3 atalhos em pílula (1 conversa urgente, 1 prazo vencido, 2 para aprovar), depois **Atendimento** (fila | conversa
  em balões), **Aguardando sua aprovação** (pacote em 2 colunas: documentos | hash e ações; proposta ao lado), Prazos
  | Sugestões, Casos por etapa e documentos | Assinatura, backup e tipos de aviso.
- **Fila:** cartão com itens; urgente em fundo rosado + pílula vermelha preenchida.
- 390 px: barra superior fixa (marca + **Ativar alertas**), abas fixas embaixo (64 px de altura), tudo em uma coluna.
  Tocar na fila rola até a conversa, que tem "Voltar à fila".

## 3. Quadro

**Conceito:** um quadro de situação em grafite, em que a **única cor da tela é a urgência** (terracota): se há cor,
há algo a fazer. Quatro números grandes, a régua de etapas e três colunas: Atendimento, Decidir, Prazos e documentos.

**Por que serve:** é o de menos elementos e o mais curto (2 telas a 1280 px). Os 4 contadores respondem em um
segundo "quanto me espera"; a urgência aparece sem gritar porque nada mais compete com ela. Monocromia de papelaria
jurídica, nada de cara de startup. Formas também codificam: aviso em círculo pede ação, em quadrado só informa.

**Tokens**

| Token | Claro | Escuro | Uso |
|---|---|---|---|
| fundo | `#ffffff` | `#161615` | página |
| suave | `#f4f4f1` | `#20201e` | hash, fundo das barras |
| texto | `#1b1b19` | `#ededea` | texto, réguas de 2 px dos títulos de coluna |
| texto-suave | `#55544f` | `#b3b2ab` | apoio |
| borda | `#e2e1dc` | `#34332f` | filetes |
| borda-forte | `#83827b` | `#807f78` | contorno, barras das etapas |
| primaria / hover | `#262624` / `#000000` | `#ededea` / `#ffffff` | botão principal (grafite), foco |
| sobre-primaria | `#ffffff` | `#1b1b19` | |
| destaque = urgente | `#b3401c` | `#ff9a76` | contador de urgentes, conversa urgente, prazo vencido |
| sobre-destaque / sobre-urgente | `#ffffff` | `#2a0e04` | texto no contador urgente |
| urgente-fundo | `#fbebe5` | `#3a1d13` | linha urgente |
| atencao / fundo | `#6b4f12` / `#f5efe1` | `#e2c27e` / `#312814` | reservado (quase não usado: "vence hoje" é filete preto + palavra) |
| ok / fundo | `#2f5d43` / `#eaf1ec` | `#9ccfae` / `#1b2b21` | assinado, backup concluído, aprovado |

- **Tipografia:** sans do sistema; títulos de coluna em 14 px, caixa alta, espaçamento 0,08 em, com régua de 2 px;
  números `clamp(32→44 px)` peso 700; mono no hash e nos processos.
- **Escala:** corpo 16 px, entrelinha 1.5; h1 `clamp(22→28 px)`; h3 16 px; apoio 15 px; pequeno 14 px.
- **Raios** 6 px · **sombra** nenhuma · **espaço** base 4 px · **traço** 1,5.
- **Som:** senoide curta e mais aguda (clique seco).

**Modelo de layout**
- Topo: marca, abas (Painel, Atendimento 5, Decidir 2, Prazos 4, Casos 27) e **Ativar alertas** com ponto de estado.
- 4 contadores (link para a seção) → régua "Casos por etapa" em segmentos proporcionais, gargalo hachurado + palavra
  "gargalo" → quadro de 3 colunas a partir de 1200 px.
- **Fila:** coluna 1, linhas compactas com selo curto à direita; a **conversa abre em `<dialog>` modal** (Esc fecha e
  o foco volta ao item). Abaixo, os 4 tipos de aviso com "Ouvir".
- **Aprovações:** coluna 2 ("Decidir"): pacote com os documentos em `<details>`, hash, Aprovar com confirmação;
  proposta; sugestões do Claude.
- 390 px: contadores em 2×2, régua vira lista com barras, colunas empilhadas na ordem Atendimento → Decidir → Prazos;
  alertas em botão de largura total; abas roláveis na horizontal.

---

## Contraste medido (WCAG 2.1, luminância relativa; `fonte/contraste.mjs`)

Os 8 pares do CDS mais os estados do painel, nos modos claro e escuro. Texto: 4,5:1; borda de controle e foco: 3:1.
O aviso flutuante (`fundo` sobre `texto`) tem a mesma razão de `texto`/`fundo`. Barras e hachuras são decorativas:
o número e a palavra estão sempre em texto ao lado.

### Conceito 1: Pauta do dia

| Frente / fundo | Uso | Mínimo | Claro | Escuro |
|---|---|---|---|---|
| `texto` / `fundo` | texto corrido | 4,5:1 | 15,98:1 | 14,79:1 |
| `texto-suave` / `fundo` | apoio, horários, legendas | 4,5:1 | 7,36:1 | 8,43:1 |
| `texto` / `suave` | texto sobre áreas suaves | 4,5:1 | 14,51:1 | 13,38:1 |
| `texto-suave` / `suave` | apoio sobre áreas suaves | 4,5:1 | 6,69:1 | 7,63:1 |
| `sobre-primaria` / `primaria` | botão principal | 4,5:1 | 8,94:1 | 8,83:1 |
| `sobre-primaria` / `primaria-hover` | botão principal ao passar o mouse | 4,5:1 | 11,69:1 | 10,54:1 |
| `sobre-destaque` / `destaque` | selo/balão em destaque | 4,5:1 | 10,62:1 | 8,40:1 |
| `primaria` / `fundo` | links e números pequenos | 4,5:1 | 8,50:1 | 9,28:1 |
| `primaria` / `suave` | links sobre áreas suaves | 4,5:1 | 7,72:1 | 8,40:1 |
| `urgente` / `fundo` | rótulo "Urgente"/"Vencido" | 4,5:1 | 7,28:1 | 8,71:1 |
| `urgente` / `suave` | rótulo urgente em área suave | 4,5:1 | 6,61:1 | 7,89:1 |
| `urgente` / `urgente-fundo` | selo urgente | 4,5:1 | 6,48:1 | 7,47:1 |
| `texto` / `urgente-fundo` | texto na linha urgente | 4,5:1 | 14,23:1 | 12,68:1 |
| `texto-suave` / `urgente-fundo` | horário na linha urgente | 4,5:1 | 6,55:1 | 7,22:1 |
| `sobre-urgente` / `urgente` | contador urgente preenchido | 4,5:1 | 7,66:1 | 8,80:1 |
| `atencao` / `fundo` | rótulo "Vence hoje" | 4,5:1 | 6,77:1 | 10,44:1 |
| `atencao` / `atencao-fundo` | selo de atenção | 4,5:1 | 6,07:1 | 8,28:1 |
| `texto` / `atencao-fundo` | texto na linha de atenção | 4,5:1 | 14,31:1 | 11,73:1 |
| `ok` / `fundo` | rótulo "Assinado", "Concluído" | 4,5:1 | 8,50:1 | 9,28:1 |
| `ok` / `ok-fundo` | selo concluído | 4,5:1 | 7,54:1 | 7,47:1 |
| `texto` / `ok-fundo` | faixa de alertas ligados | 4,5:1 | 14,18:1 | 11,90:1 |
| `texto-suave` / `ok-fundo` | apoio na faixa de alertas ligados | 4,5:1 | 6,53:1 | 6,78:1 |
| `borda-forte` / `fundo` | borda de botão de contorno e campo (WCAG 1.4.11) | 3:1 | 3,87:1 | 4,36:1 |
| `borda-forte` / `suave` | idem em área suave | 3:1 | 3,51:1 | 3,95:1 |
| `foco` / `fundo` | contorno de foco | 3:1 | 8,50:1 | 9,28:1 |
| `foco` / `suave` | contorno de foco em área suave | 3:1 | 7,72:1 | 8,40:1 |
| `foco` / `urgente-fundo` | contorno de foco na linha urgente | 3:1 | 7,56:1 | 7,96:1 |
| `foco` / `atencao-fundo` | contorno de foco na linha de atenção | 3:1 | 7,61:1 | 7,36:1 |
| `foco` / `ok-fundo` | contorno de foco na faixa de alertas ligados | 3:1 | 7,54:1 | 7,47:1 |
| `urgente` / `urgente-fundo` | filete lateral da linha urgente | 3:1 | 6,48:1 | 7,47:1 |

### Conceito 2: Balcão

| Frente / fundo | Uso | Mínimo | Claro | Escuro |
|---|---|---|---|---|
| `texto` / `fundo` | texto corrido | 4,5:1 | 16,16:1 | 14,86:1 |
| `texto-suave` / `fundo` | apoio, horários, legendas | 4,5:1 | 7,31:1 | 8,40:1 |
| `texto` / `suave` | texto sobre áreas suaves | 4,5:1 | 14,63:1 | 15,98:1 |
| `texto-suave` / `suave` | apoio sobre áreas suaves | 4,5:1 | 6,62:1 | 9,03:1 |
| `sobre-primaria` / `primaria` | botão principal | 4,5:1 | 7,58:1 | 8,20:1 |
| `sobre-primaria` / `primaria-hover` | botão principal ao passar o mouse | 4,5:1 | 10,12:1 | 9,91:1 |
| `sobre-destaque` / `destaque` | selo/balão em destaque | 4,5:1 | 10,43:1 | 9,55:1 |
| `primaria` / `fundo` | links e números pequenos | 4,5:1 | 7,58:1 | 8,62:1 |
| `primaria` / `suave` | links sobre áreas suaves | 4,5:1 | 6,86:1 | 9,27:1 |
| `urgente` / `fundo` | rótulo "Urgente"/"Vencido" | 4,5:1 | 6,54:1 | 8,58:1 |
| `urgente` / `suave` | rótulo urgente em área suave | 4,5:1 | 5,92:1 | 9,23:1 |
| `urgente` / `urgente-fundo` | selo urgente | 4,5:1 | 5,72:1 | 7,89:1 |
| `texto` / `urgente-fundo` | texto na linha urgente | 4,5:1 | 14,14:1 | 13,67:1 |
| `texto-suave` / `urgente-fundo` | horário na linha urgente | 4,5:1 | 6,40:1 | 7,72:1 |
| `sobre-urgente` / `urgente` | contador urgente preenchido | 4,5:1 | 6,54:1 | 9,09:1 |
| `atencao` / `fundo` | rótulo "Vence hoje" | 4,5:1 | 6,33:1 | 10,31:1 |
| `atencao` / `atencao-fundo` | selo de atenção | 4,5:1 | 5,75:1 | 8,66:1 |
| `texto` / `atencao-fundo` | texto na linha de atenção | 4,5:1 | 14,68:1 | 12,48:1 |
| `ok` / `fundo` | rótulo "Assinado", "Concluído" | 4,5:1 | 6,51:1 | 9,55:1 |
| `ok` / `ok-fundo` | selo concluído | 4,5:1 | 5,69:1 | 7,82:1 |
| `texto` / `ok-fundo` | faixa de alertas ligados | 4,5:1 | 14,12:1 | 12,17:1 |
| `texto-suave` / `ok-fundo` | apoio na faixa de alertas ligados | 4,5:1 | 6,39:1 | 6,88:1 |
| `borda-forte` / `fundo` | borda de botão de contorno e campo (WCAG 1.4.11) | 3:1 | 3,64:1 | 4,21:1 |
| `borda-forte` / `suave` | idem em área suave | 3:1 | 3,29:1 | 4,53:1 |
| `foco` / `fundo` | contorno de foco | 3:1 | 7,58:1 | 8,62:1 |
| `foco` / `suave` | contorno de foco em área suave | 3:1 | 6,86:1 | 9,27:1 |
| `foco` / `urgente-fundo` | contorno de foco na linha urgente | 3:1 | 6,63:1 | 7,93:1 |
| `foco` / `atencao-fundo` | contorno de foco na linha de atenção | 3:1 | 6,89:1 | 7,24:1 |
| `foco` / `ok-fundo` | contorno de foco na faixa de alertas ligados | 3:1 | 6,62:1 | 7,06:1 |
| `urgente` / `urgente-fundo` | filete lateral da linha urgente | 3:1 | 5,72:1 | 7,89:1 |

### Conceito 3: Quadro

| Frente / fundo | Uso | Mínimo | Claro | Escuro |
|---|---|---|---|---|
| `texto` / `fundo` | texto corrido | 4,5:1 | 17,25:1 | 15,44:1 |
| `texto-suave` / `fundo` | apoio, horários, legendas | 4,5:1 | 7,59:1 | 8,51:1 |
| `texto` / `suave` | texto sobre áreas suaves | 4,5:1 | 15,65:1 | 13,91:1 |
| `texto-suave` / `suave` | apoio sobre áreas suaves | 4,5:1 | 6,89:1 | 7,67:1 |
| `sobre-primaria` / `primaria` | botão principal | 4,5:1 | 15,16:1 | 14,71:1 |
| `sobre-primaria` / `primaria-hover` | botão principal ao passar o mouse | 4,5:1 | 21,00:1 | 17,25:1 |
| `sobre-destaque` / `destaque` | selo/balão em destaque | 4,5:1 | 5,73:1 | 8,72:1 |
| `primaria` / `fundo` | links e números pequenos | 4,5:1 | 15,16:1 | 15,44:1 |
| `primaria` / `suave` | links sobre áreas suaves | 4,5:1 | 13,76:1 | 13,91:1 |
| `urgente` / `fundo` | rótulo "Urgente"/"Vencido" | 4,5:1 | 5,73:1 | 8,74:1 |
| `urgente` / `suave` | rótulo urgente em área suave | 4,5:1 | 5,20:1 | 7,88:1 |
| `urgente` / `urgente-fundo` | selo urgente | 4,5:1 | 4,94:1 | 7,43:1 |
| `texto` / `urgente-fundo` | texto na linha urgente | 4,5:1 | 14,88:1 | 13,11:1 |
| `texto-suave` / `urgente-fundo` | horário na linha urgente | 4,5:1 | 6,55:1 | 7,23:1 |
| `sobre-urgente` / `urgente` | contador urgente preenchido | 4,5:1 | 5,73:1 | 8,72:1 |
| `atencao` / `fundo` | rótulo "Vence hoje" | 4,5:1 | 7,63:1 | 10,56:1 |
| `atencao` / `atencao-fundo` | selo de atenção | 4,5:1 | 6,65:1 | 8,48:1 |
| `texto` / `atencao-fundo` | texto na linha de atenção | 4,5:1 | 15,05:1 | 12,40:1 |
| `ok` / `fundo` | rótulo "Assinado", "Concluído" | 4,5:1 | 7,59:1 | 10,30:1 |
| `ok` / `ok-fundo` | selo concluído | 4,5:1 | 6,61:1 | 8,45:1 |
| `texto` / `ok-fundo` | faixa de alertas ligados | 4,5:1 | 15,03:1 | 12,66:1 |
| `texto-suave` / `ok-fundo` | apoio na faixa de alertas ligados | 4,5:1 | 6,61:1 | 6,98:1 |
| `borda-forte` / `fundo` | borda de botão de contorno e campo (WCAG 1.4.11) | 3:1 | 3,86:1 | 4,51:1 |
| `borda-forte` / `suave` | idem em área suave | 3:1 | 3,50:1 | 4,06:1 |
| `foco` / `fundo` | contorno de foco | 3:1 | 15,16:1 | 15,44:1 |
| `foco` / `suave` | contorno de foco em área suave | 3:1 | 13,76:1 | 13,91:1 |
| `foco` / `urgente-fundo` | contorno de foco na linha urgente | 3:1 | 13,08:1 | 13,11:1 |
| `foco` / `atencao-fundo` | contorno de foco na linha de atenção | 3:1 | 13,22:1 | 12,40:1 |
| `foco` / `ok-fundo` | contorno de foco na faixa de alertas ligados | 3:1 | 13,21:1 | 12,66:1 |
| `urgente` / `urgente-fundo` | filete lateral da linha urgente | 3:1 | 4,94:1 | 7,43:1 |

**Pares abaixo de 4,5:1 que sobraram: nenhum** (132 medições de texto e 54 de borda e foco: 31 pares × 3 conceitos × 2 modos). Menor par de texto:
`urgente`/`urgente-fundo` do Quadro claro, 4,94:1. Menor borda: `borda-forte`/`suave` do Balcão claro, 3,29:1 (mínimo
3:1).

## Recomendação: 3. Quadro

É o que melhor cumpre "poucos elementos, urgência visível sem gritar, confiável": a única cor é a urgência, a tela
inteira cabe em 2 alturas a 1280 px e 5067 px no celular (o menor dos três), e os 4 contadores fazem da tela inicial
uma resposta, não um lugar para procurar. A monocromia envelhece bem e não lembra nenhum produto da moda.

**Riscos**

| Conceito | Riscos |
|---|---|
| 1. Pauta do dia | página longa (8024 px no celular); a serifa do sistema muda muito entre Windows, Mac e Linux/Android (cai em Georgia, Noto Serif ou DejaVu); a conversa inline empurra os prazos para baixo quando a fila cresce |
| 2. Balcão | o mais perto de "cara de app" (pílulas, sombras, barra lateral); mais cor competindo com a urgência; duas navegações para manter (lateral e abas) |
| 3. Quadro | pode parecer frio ou austero; a conversa exige um toque a mais (modal); a 390 px a última aba ("Casos") fica fora da tela e só aparece rolando a faixa; a terracota está a 4,94:1 sobre o fundo urgente, pouca folga se alguém clarear o tom |

Autocrítica: os protótipos medem contraste, alvos, fonte e transbordo, mas o som e a leitura confortável só se
confirmam com a advogada usando no celular dela, de manhã e com volume baixo.

## Perguntas para o cliente

1. Quem abre o painel mais vezes por dia: a advogada (decide) ou a equipe (atende)? Sugestão: se for a equipe, o
   Quadro ganha a conversa em painel lateral fixo a partir de 1200 px, em vez do modal.
2. O escritório tem cor de marca? Sugestão: entra só no sinal da marca e no botão principal, nunca nos estados.
3. Alertas fora do expediente: só prazo urgente? Sugestão: sim, como na recomendação técnica.

## Para a equipe

Para quem construir o painel: os tokens estão em `fonte/tokens.mjs` (claro e escuro, mesmos nomes do CDS mais
`urgente`, `atencao`, `ok` e `borda-forte`); `node fonte/gerar.mjs` refaz os protótipos e `node fonte/contraste.mjs`
mede de novo. Os ícones vêm do catálogo do CDS (sprite gerado); o JS comum (`fonte/src/comum.js`) já mostra o padrão
`textContent` e o Web Audio com os 4 sons da recomendação técnica.
