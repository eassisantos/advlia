# O escritório: funções, processo e indicadores

Como um escritório previdenciário profissional funciona e quem faz o quê no ADV. Cada fase tem um dono, uma entrada,
uma saída (arquivo do caso) e pontos críticos. O que é **ato** (assinar, protocolar, peticionar, enviar mensagem, receber
dinheiro) é sempre de uma pessoa.

## Funções

| Função | Responsabilidade | No ADV | Pessoa |
|---|---|---|---|
| Advogado responsável | aceita o caso, aprova estratégia e peça, assina, audiências | portões de aprovação | **sim, sempre** |
| Advogado associado | peças, acompanhamento, audiências | `adv:redator` | revisa e assina |
| Atendimento | primeiro contato, pré-qualificação, agendamento, documentos | `adv:atendimento` | envia as mensagens |
| Consulta (entrevista) | história laboral, saúde, família, renda | `adv:triagem` | conduz a conversa |
| Viabilidade | aceitar, recusar ou planejar | `adv:estrategista` (`viabilidade`) | decide |
| Comercial / contratação | proposta, contrato, procurações | `adv:contratacao` | aprova e colhe assinatura |
| Analista / calculista | CNIS, tempo, cálculos | `adv:analista-documental`, `adv:calculista` | confere |
| Especialistas | especial, rural, incapacidade, BPC | 2 especialistas | — |
| Estratégia | via, pedidos, riscos | `adv:estrategista` | aprova (portão 2) |
| Pesquisa jurídica | teses conferidas | `adv:pesquisador-jurisprudencia` | — |
| Revisão | qualidade antes de sair | `adv:revisor` | lê e assina (portão 3) |
| Assistente administrativo | protocolo no Meu INSS, exigências | — (sem API) | **sim** |
| Controladoria | publicações, prazos, agenda, conferência | método `rotina-do-escritorio` | confere em dupla |
| Relacionamento | andamento, avisos, preparo | `adv:relacionamento` | envia |
| Financeiro | atrasados, RPV, honorários, repasse | `adv:financeiro` | movimenta o dinheiro |
| Marketing | conteúdo e anúncios (Provimento 205/2021) | plugin EMA | aprova |
| Parceiros externos | assistente técnico médico, assistente social, correspondente | — | contrata |

## Processo, da captação ao pós-caso

| Fase | Etapa do caso | Dono | Entrada | Saída | Pontos críticos |
|---|---|---|---|---|---|
| A. Captação | — | marketing (EMA) | público, oferta | contato | ética da publicidade (`etica-e-lgpd`) |
| B. Primeiro contato | `contato` | Atendimento | mensagem | `adv/contato.md`, ficha, agenda | responder em minutos; urgência primeiro |
| C. Consulta | `triagem` | Triagem + pessoa | contato, documentos iniciais | `adv/triagem.md` | linguagem simples; não pedir de novo o que já foi dito |
| D. Viabilidade | `viabilidade` | Estrategista | triagem, CNIS | `adv/viabilidade.md` | **portão 1**: advogado decide aceitar, recusar ou planejar |
| E. Contratação | `contratacao` | Contratação | viabilidade aprovada | `adv/contratacao.md`, `adv/contratos/` | advogado aprova minuta; cliente assina; contrato no `caso.json` |
| F. Cadastro | (junto com E) | Atendimento | contrato | ficha completa, pendências, próxima ação | nunca guardar senha do gov.br |
| G1. Documentos | `documentos` | Analista + especialistas | documentos | `vinculos.json`, análises | prova por período |
| G2. Cálculo | `calculo` | Calculista | vínculos | `calculo.json`, `planejamento.md` | estimativa; nada de cabeça |
| G3. Estratégia | `estrategia` | Estrategista | tudo acima | `adv/estrategia.md` | **portão 2**: advogado aprova via e pedidos |
| G4. Pesquisa | `pesquisa` | Pesquisador | teses | `adv/pesquisa.md` | só fonte aberta e conferida |
| G5. Redação | `redacao` | Redator | estratégia, pesquisa | `adv/pecas/` | só citações conferidas |
| G6. Revisão | `revisao` | Revisor | pasta | `adv/revisao.md` | **portão 3**: advogado lê e assina |
| G7. Protocolo | `protocolo` | pessoa | peça aprovada | número do requerimento ou processo (`adv caso processo`) | exigência = prazo de 30 dias |
| H. Acompanhamento | `acompanhamento` | controladoria + Relacionamento | DJEN, DataJud, Meu INSS | prazos, agenda, mensagens | perícia, avaliação social, audiência, recursos |
| I. Controladoria | (todo dia) | controladoria | publicações | prazos com interno e conferência | tolerância zero com prazo perdido (`controladoria`) |
| J. Comunicação | (todo o caso) | Relacionamento | eventos do caso | `adv/comunicacao.md` | no mínimo mensal |
| K. Pagamento | `pagamento` | Financeiro | carta, sentença, requisição | `adv/financeiro.md`, recibo | conferir pago × calculado; destaque de honorários |
| L. Encerramento e pós-caso | `encerrado` | Financeiro + Relacionamento | repasse feito | arquivo, avaliação, alertas futuros | revisão do BPC, cessação, familiares (`pos-caso`) |

Etapa só avança com o arquivo exigido (`adv verificar`). Pular etapa: `adv caso etapa <x> --pular-motivo "..."`.

## Portões de aprovação do advogado

1. **Viabilidade:** aceitar, recusar, planejar, devolver ou assumir: `adv caso decidir --decisao aceitar|recusar|planejar|devolver|assumir`.
2. **Contratação e estratégia:** minuta do contrato (`adv peca contratacao --aprovar`); via, regra e pedidos
   (`adv caso aprovar --portao 2 --decisao aprovar|devolver|assumir`).
3. **Peça:** revisão APROVADA, leitura e assinatura: `adv caso aprovar --portao 3 --decisao assinar|devolver|assumir`.

**Devolver e assumir** (decisão do dono, 03/12/2026; `lib/escritorio/portoes.mjs`, teste `aprovacoes`), nos três portões:

- **Devolver** pede o motivo e o destino (`--para ia|pessoa`). Para a IA, vira pedido ao especialista que preparou,
  com o motivo: no portão 1, `adv:estrategista`; no portão 2, `adv:estrategista`; no portão 3, `adv:redator` (o
  revisor confere de novo antes de voltar ao portão). Para uma pessoa (`--pessoa "<nome>"`), vira pedido para ela.
  Antes, devolver só registrava a decisão; agora alguém recebe o trabalho de volta.
- **Assumir**: a advogada pega a etapa. O caso fica com `assumido` (etapa, quem, quando) e a automação não mexe naquela
  etapa (o resto do caso segue). Ela edita os arquivos e decide de novo: aprovar (com o SHA-256 do que ela escreveu)
  ou devolver. Qualquer decisão seguinte do mesmo portão encerra o "assumido". O revisor pode opinar sobre o que ela
  escreveu, mas não bloqueia a aprovação.

Nenhum portão é automático. Cada decisão vai para `aprovacoes[]` no `caso.json` com quem, quando e o SHA-256 de cada
arquivo lido e do conjunto. Quem aprova pode passar o hash que viu (`--hash`; o painel web sempre passa). Se o arquivo
mudou depois de mostrado, a aprovação é recusada. Devolver exige `--motivo`. O comando registra a decisão mas não muda a
etapa: quem avança é a equipe. O `adv/decisoes.md` continua sendo o texto livre da equipe.

**O `adv caso etapa` respeita os portões** (desde a 0.61.0; `bloqueioDePortao` e `portaoPendente` em `lib/escritorio/caso.mjs`,
teste `prazos-e-caso`). Para a frente, o caso só sai de viabilidade com a decisão aceitar ou planejar. De estratégia ou
revisão, só sai com a última decisão do portão sendo aprovar ou assinar e com o SHA-256 dos arquivos igual ao que a
advogada leu: se o arquivo mudou depois, ela decide de novo. Nenhum portão se pula, nem com `--pular-motivo`. Voltar e
encerrar não passam por portão. `--por` grava quem mudou a etapa no histórico. O painel web (arrastar no Kanban ou
"Mover para…") usa o mesmo comando pela ação `etapa` e mostra antes o que o `adv caso exigencias` diz.

## Indicadores

| Indicador | Como medir | Meta de referência |
|---|---|---|
| Tempo de resposta ao primeiro contato | data/hora do contato × da resposta (`contato.md`) | minutos no horário de atendimento |
| Consulta → contrato | casos em `contratacao` ou depois ÷ casos que passaram por `triagem` | acompanhar a tendência |
| Concessão administrativa | concedidos sem ação ÷ requerimentos | quanto maior, melhor a instrução |
| Tempo até o primeiro pagamento | data do contrato × data do repasse | acompanhar por benefício |
| Prazos perdidos | prazos vencidos sem cumprimento | **zero** |
| Prazos sem dupla conferência | painel | zero |
| Casos parados | mesma etapa há mais de 30 dias (painel) | revisar toda semana |
| Origem dos clientes | `cliente.origem` | orienta o marketing |

## O que o painel roda e o que fica no terminal

Decisão do dono, 03/12/2026: onde o painel mostrava "copiar comando", ele roda o `adv` (ações da lista fechada em
`painel-web/servidor/acoes.mjs`, com quem fez; teste `painel-web-acoes`).

| Roda pelo painel | Ação | Quem |
|---|---|---|
| Novo compromisso (`adv agenda add`) | `agenda_novo` | equipe e advogada |
| Lançar prazo (`adv prazo` conta, `adv caso prazo` lança, a conferir) | `prazo_lancar` | equipe e advogada |
| Ligar a um caso a intimação que veio sem caso (`adv vigia ligar`; prazo PROVISÓRIO) | `intimacao_ligar` | equipe e advogada |
| Gerar o pacote de contratação (`adv peca contratacao`) | `contratacao_gerar` | equipe e advogada |
| Prévia do envio ao ZapSign (`adv assinatura preparar`; sem nome de quem assina) | `assinatura_preparar` | equipe e advogada |
| Peça a partir de um modelo (`adv peca nova`) e, se houver lacuna, pedido ao redator | `peca_nova` (+ `pedido`) | equipe e advogada |
| Testar a assistente (`adv whatsapp simular --sem-gravar`) | `simular` | equipe e advogada |
| Rotina agora (`adv vigia intimacoes|movimentos|prazos|direitos`, `adv backup`) | `rotina_rodar` | só a advogada |

Ficam no terminal, com o motivo na tela: pastas (escritório, backup, onde procurar casos); chaves; o envio ao ZapSign
(`adv assinatura enviar --confirmar`, que manda o link ao cliente: o painel nunca envia nada ao cliente); o que usa chave
(`adv assinatura status --baixar`, `adv agenda google testar`, DataJud); o cadastro de pessoas pelo terminal e a
instalação do plugin.

