# Modelos de peça

Modelos de partida: o Redator adapta à estratégia do caso e o advogado revisa e assina. Comece sempre por
`adv peca nova --caso <pasta> --modelo <benefício>/<peça>`, que copia o modelo para `adv/pecas/<peça>-<data>.md` e preenche
o que o caso já sabe. `adv peca modelos` lista os modelos.

## Marcadores

| Marcador | Quem resolve | Regra |
|---|---|---|
| `{{campo}}` | `adv peca nova` | preenchido com o caso e as calculadoras; sem o dado, vira `[lacuna: campo]` |
| `[lacuna: o que falta]` | Redator, com o advogado | dado que nenhum arquivo do caso tem |
| `[[pesquisa: Tema 642/STJ — assunto]]` | Redator | só vira citação se o precedente estiver em `adv/pesquisa.md` ("Pode citar"); senão, a frase sai |
| `<!-- SE: condição -->` … `<!-- FIM SE -->` | Redator | bloco opcional: fica (sem os marcadores) ou sai inteiro, conforme a estratégia |

O `adv verificar` reprova peça com qualquer marcador restante e julgado que não esteja na pesquisa.

## Campos de `{{…}}`

- `contrato.honorarios_percentual`, `contrato.honorarios_outros`, `contrato.assinado_em`, `contrato.meio_assinatura`
- `cliente.nome`, `cliente.cpf`, `cliente.nascimento`, `cliente.cidade_uf`, `cliente.telefone`, `cliente.email`
- `caso.id`, `caso.beneficio_alvo`, `processo.numero` (o primeiro judicial), `processo.nb` (`caso.json → processos` com
  `tipo: administrativo`), `der` (`vinculos.json → der`)
- `escritorio.oab`, `escritorio.advogado` (`adv config --advogado "Nome"`), `hoje` (por extenso: 27 de novembro de 2026)
- qualquer valor dos JSON gerados pelos comandos: `bpc.*` (`adv bpc --gravar`), `rural.*`, `maternidade.*`, `atrasados.*`,
  `calculo.*`, `vinculos.*` — por caminho com ponto, por exemplo `bpc.per_capita_com_deducoes`,
  `atrasados.valor_da_causa.total`, `maternidade.valor_mensal`, `rural.regras.0.na_der.contados`. Valores em reais saem
  formatados (`R$ 1.621,00`) quando o campo termina em `valor`, `total`, `renda`, `per_capita`, `limite`, `minimo`,
  `corrigido`, `principal`, `honorarios`, `rmi` ou `salario_de_beneficio`; datas `AAAA-MM-DD` saem como `DD/MM/AAAA`;
  tempo `{anos, meses, dias}` sai por extenso (32 anos, 1 mês e 22 dias).
- textos prontos do BPC: `bpc.grupo_texto` (cônjuge, filho(a)…), `bpc.fora_texto` (quem não integra e por quê),
  `bpc.excluidas_texto` (rendas que não entram e o fundamento).

Depois de apagar blocos `SE`, **renumere** fatos, pedidos e documentos.

## Estilo (referência `redacao`)

Frases curtas; fatos com data e prova (`Doc. n`); números copiados do `adv`; dispositivos de lei conferidos nas
referências do plugin (cite artigo, parágrafo e inciso); nenhum adjetivo contra o INSS ou o perito; nenhuma promessa.

## Modelos

| Pasta | Peças |
|---|---|
| `aposentadoria/` | `requerimento`, `inicial-jef` |
| `bpc/` | `requerimento`, `inicial-jef`, `quesitos-pericia-medica`, `quesitos-avaliacao-social` |
| `rural/` | `requerimento`, `inicial-jef`, `justificacao-administrativa`, `roteiro-testemunhas` |
| `maternidade/` | `requerimento`, `inicial-jef` |
| `incapacidade/` | `inicial-jef`, `quesitos-pericia-medica` |
| `comum/` | `recurso-crps`, `cumprimento-exigencia`, `recurso-inominado`, `replica` |
| `documentos/` | `contrato-honorarios`, `procuracao-inss`, `procuracao-judicial`, `declaracao-hipossuficiencia`, `termo-lgpd`, `recibo-repasse` (gerados em `adv/contratos/`) |

## Modelos do escritório (editáveis pelo painel)

Decisão do dono, 03/12/2026. Código: `ferramentas/lib/escritorio/modelos-escritorio.mjs` (e o resolvedor em
`pecas.mjs`); comando `adv peca modelo …`; teste `modelos-escritorio`.

- **O plugin não muda.** Editar um modelo grava uma cópia em `<escritório>/modelos/<grupo>/<nome>.md`, que passa a
  valer no lugar do original (selo "Alterado no escritório"). Atualizar o plugin não apaga a cópia; "Voltar ao
  original" tira a cópia e o do plugin volta a valer.
- **Modelo novo:** do zero (título, campos de partida e fecho) ou a partir de outro (cópia; o de partida fica como
  está). Sem grupo, vai para `escritorio/` ("Criados pelo escritório").
- **Versões:** cada gravação guarda a anterior em `modelos/.versoes/<grupo>/<nome>/` (também ao voltar ao original).
  Tudo vai para o `historico.jsonl` do escritório, com quem fez.
- **Organizar:** etiquetas (até 8, até 30 caracteres) e arquivar, em `modelos/modelos.json`. Arquivado sai da lista
  e do uso (`adv peca nova` recusa); restaurar devolve. Os documentos do pacote de contratação não se arquivam (o
  pacote ficaria incompleto): edite.
- **Não se move** modelo entre grupos (como no LíderHub: só se organiza por etiqueta, arquivo e busca).
- **Quem pode:** editar, criar, etiquetar, arquivar e voltar ao original, só a advogada (texto jurídico). A equipe vê
  e usa.
- **O que já foi gerado não muda:** a peça e o pacote guardam o texto do momento em que foram gerados; a peça nova
  registra no cabeçalho `(versão do escritório, alterado|escritorio)`.
- **Campos:** o editor oferece os campos que os modelos do plugin usam e todo o cadastro do cliente; campo que o adv
  não conhece é aceito, com aviso, e vira `[lacuna]` na peça. Cada `{{` precisa do seu `}}`.
- **Texto pela entrada padrão** (`adv peca modelo salvar --modelo <grupo>/<nome> --por "…" < arquivo.md`), até 200 KB:
  sem limite de argumento do Windows.
