# Painel web do ADV: protótipo da fase 0

Quatro telas estáticas com **dados fictícios**, para o dono aprovar o visual no navegador e no celular antes da fase 1.
Nada é gravado: os botões mostram o comando `adv` que a fase 2 vai rodar. Demanda e decisões em
`docs/painel-web-demanda.md`; stack em `docs/painel-web-stack.md`.

## Ver

```bash
node painel-web/prototipo/servir.mjs          # http://127.0.0.1:8765
node painel-web/prototipo/servir.mjs --rede   # também no celular da mesma rede (mostra o endereço)
```

Também abre direto: `painel-web/prototipo/index.html` (um arquivo só, sem rede, sem CDN).

| Tela | Endereço | O que mostrar ao dono |
|---|---|---|
| T1 Funil | `#/escritorio/funil` | 14 etapas em 4 blocos (Encerrado recolhido), portões marcados, cartão com próxima ação, prazo, aprovação e tempo parado; Kanban, Lista e Relatório; marcar casos abre a barra de ações em massa |
| T2 Atendimento | `#/atendimento/pessoa/c-rosa` | fila em 3 colunas, balões, separador de dia, evento de sistema, nota interna (`c-jose`), compositor travado até Assumir; o painel não envia mensagem |
| T3 Caso | `#/casos/2026-002-damiana` | régua das 14 etapas com os portões, abas Resumo, Documentos, Prazos e agenda, Decisões e Linha do tempo; Remarcar ação e Nova anotação |
| T4 Aprovações | `#/aprovacoes/pendentes/ap-contrato-jose` | texto exato de cada arquivo, SHA-256 por arquivo e do pacote, confirmação; depois de confirmar, aparece em Registro |

Tema claro e escuro pelo botão do cabeçalho (segue o sistema na primeira vez). Abaixo de 48rem: barra inferior,
abas da seção e uma coluna por vez.

## Mudar

O front é o mesmo do servidor (`painel-web/publico/`); daqui saem só os dados fictícios e o modelo da página
(`fonte/`). O `index.html` é gerado e o teste `painel-web-prototipo` confere que está em dia.

| Arquivo | O quê |
|---|---|
| `../publico/tokens.css` | **Provisório.** Cores e medidas; a identidade do EDM entra trocando só este arquivo |
| `../publico/estilo.css` | Casca e peças, por `data-slot` |
| `../publico/app.js` | As telas (protótipo e servidor); texto sempre por `textContent` |
| `../publico/nomes.json` | Etapas, benefícios, fases, portões: repetem a `lib/` (o teste compara) |
| `fonte/dados.json` | Casos, conversas e aprovações fictícios; o SHA-256 é calculado ao gerar |
| `../publico/icones.json` | Só os ícones usados (Lucide, do catálogo do CDS) |

```bash
node painel-web/prototipo/fonte/gerar.mjs            # refaz index.html
node painel-web/prototipo/fonte/gerar.mjs --icones   # entrou ícone novo no app.js
```
