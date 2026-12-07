# Backlog do painel web: funções capturadas no LíderHub

Fila única do que foi capturado no LíderHub (levantamento e gravações em
`internos/conhecendomike/referencia-ui/05` a `09`) para trazer ao painel do ADV.

## Como funciona (decisão do dono, 02/12/2026)

1. O dono explora o LíderHub na janela de automação, com o gravador ligado.
2. A cada "pronto", a gravação é limpa (nomes, documentos, chaves) e comparada com as anteriores por
   `internos/conhecendomike/scripts/gravacao-novos.mjs`. Só o que é novo vira documento (`referencia-ui/NN-…`) e
   **item novo aqui**, com o próximo número. O que já está aqui não é repetido.
3. **Lotes de 50 ou mais** (decisão do dono, 02/12/2026; antes eram 30): quando houver 50 itens `pendente`, eles
   são implementados juntos, numa versão, com calma e teste em cada parte, e um commit. Cada item vira
   `feito (versão)`. Se o dono pedir, um lote menor sai antes.
4. Item que fere as regras do plugin vira `não entra`, com o motivo, e não conta para o lote. Exemplos: enviar
   mensagem ao cliente, gravar fora da lista fechada de `painel-web/servidor/acoes.mjs`, publicar anúncio (o painel
   monta a campanha e gera o pacote; quem publica é a conta `claude`), dado de cliente fora do caso.

Estados: `pendente` · `feito (0.xx.0)` · `não entra (motivo)`.

## Já aplicados antes da fila (0.48.0 a 0.55.0)

Caso em painel lateral; régua no card e rodapé com agregado no Kanban; filtros em 2 níveis e visualizações salvas;
Relatório em abas com período em popover; Ajustes no padrão de página; Alertas e sons; Agenda em Semana/Mês; sino de
notificações; menu da conta com tema; Conversas com escopo, busca e ordem; colunas visíveis na Lista; Caso ›
Contrato; lacunas marcadas nas Aprovações; régua "até onde a assistente vai"; P50 e P90 na Produção; diálogos
Remarcar e Anotar no padrão "Nova atividade".

## Fila

| # | Função no LíderHub | No ADV | Fonte | Estado |
|---|---|---|---|---|
| 1 | Menu `…` da etapa no Kanban | "Ver na Lista", "Metas e limites da etapa" e recolher a coluna | 05 | feito (0.56.0) |
| 2 | Período na barra do Funil (vale para Kanban e Lista) | o mesmo popover do Relatório filtrando por entrada ou encerramento | 05, 06 | feito (0.56.0) |
| 3 | Colunas redimensionáveis na Lista | alça no cabeçalho, largura guardada no navegador | 05 | feito (0.56.0) |
| 4 | Ordenação por coluna na Lista (`chevrons-up-down`) | clicar no cabeçalho ordena (asc/desc) | 05 | feito (0.56.0) |
| 5 | Exportar planilha | CSV da Lista filtrada, gerado no navegador, sem dado do cliente além do apelido | 05, 06 | feito (0.56.0) |
| 6 | Barra em massa com mais ações | "Exportar marcados" (CSV) e "Ver na Lista" | 05 | feito (0.56.0) |
| 7 | Menu de contexto da visualização salva (renomear, ícone, excluir) | o mesmo, no navegador | 06 | feito (0.56.0) |
| 8 | Visualizações salvas como sub-itens do Funil na coluna da seção | sub-itens em Escritório › Funil | 08 | feito (0.56.0) |
| 9 | Card do Kanban com [abrir conversa] e menu `…` | abrir a conversa do contato do caso e "Copiar ID do caso" | 05 | feito (0.56.0) |
| 10 | Contador na aba (ex.: "Histórico N") | contagem nas abas do Caso (prazos abertos, documentos que faltam, anotações) | 05 | feito (0.56.0) |
| 11 | Pílulas de status com ícone nas Conversas (`bot`, `circle-dot`, `clock`) | ícone em cada pílula | 08 | feito (0.56.0) |
| 12 | Filtros salvos nas Conversas ("Salvar filtro atual"; diálogo com Nome e Quem vê) | escopo, pílula, ordem, busca e filtros salvos no navegador, com nome (só você vê) | 08, 10 | feito (0.56.0) |
| 13 | Relatório de Atendimentos (abertos por período Dia/Semana/Mês, tempo até a 1ª resposta, distribuição, percentil) | relatório das conversas do WhatsApp, se o `adv whatsapp` der as datas; senão, item a rever | 06, 08 | feito (0.56.0) |
| 14 | [+] por dia na grade e "Novo evento" (tipo em botões, data, dia inteiro) | diálogo de compromisso com o tipo em botões (perícia, audiência, atendimento, retorno…), data e hora, que monta o comando `adv agenda` para copiar (o painel não cria compromisso) | 05, 10 | feito (0.56.0) |
| 15 | Filtro por tipo de compromisso | perícia, audiência, atendimento, retorno… na Agenda | 05 | feito (0.56.0) |
| 16 | "Ver todas" as notificações (abas Tudo, Não lidas · N; "Você chegou ao fim") | página de notificações com abas Tudo e Não lidas e filtro por tipo | 05, 10 | feito (0.56.0) |
| 17 | Busca e filtro de status em Membros | busca por nome em Pessoas e papéis | 07 | feito (0.56.0) |
| 18 | Catálogo de modelos (grade de cartões, prévia, menu Usar/Editar/Etiquetas/Arquivar) | Modelos: lista do `adv peca modelos` por benefício e documentos, com o menu do cartão "Usar no caso…" (comando `adv peca nova`) | 05, 09, 10 | feito (0.56.0) |
| 19 | Início / Primeiros passos (checklist com progresso "3 de 4") | Primeiros passos do escritório: advogada e OAB, usuários, vigia, backup, Google, ZapSign, metas | 05 | feito (0.56.0) |
| 20 | Chip "Próximo: primeiro passo" no cabeçalho | o próximo passo pendente do item 19 | 05 | feito (0.56.0) |
| 21 | Botão [Docs] em cada tela | link para a referência do `adv` de cada tela | 05 | feito (0.56.0) |
| 22 | Selo de status no título do Caso (até 3 selos) | já tem etapa, urgente e contrato; acrescentar desfecho | 05 | feito (0.56.0) |
| 23 | Tooltip "Só você vê / criada por" na visualização | dica em cada aba de visualização | 06 | feito (0.56.0) |
| 24 | Alerta "Sair sem salvar?" / "Descartar alterações?" | ao sair de Alertas e sons com alteração não salva | 07, 09 | feito (0.56.0) |
| 25 | Seção "Detalhes" (ID com copiar, criada em) nos painéis laterais | no Caso: ID com copiar e criado em | 07 | feito (0.56.0) |
| 26 | Versões com a diferença por bloco antes de publicar | Aprovações: o que mudou desde a última versão aprovada do mesmo arquivo | 08 | não entra por ora (o `adv` guarda só o hash da versão aprovada, não o texto) |
| 27 | Modo sombra (ver sem marcar como lida) | — | 05 | não entra (o painel não marca conversa como lida) |
| 28 | Anúncios e Disparos | Marketing › Anúncios: lista e assistente em 6 passos, até o pacote para a conta claude (decisão do dono, 02/12/2026); Disparos continuam fora (envio em massa) | 05, 12 | anúncios feito (0.70.0); disparo não entra |
| 29 | Pergunte ao Mike / página do Mike | conversa com a equipe do ADV | 05 | não entra por agora (última fase, talvez nunca) |
| 30 | Mensagens agendadas | resposta com hora marcada (5 min a 30 dias), cancelável; fora da janela, o convite aprovado na hora | 05 | feito (0.64.0) |
| 31 | Filtrar conversas em 2 níveis (campos, interruptores rápidos, ordem, [Limpar]) | popover das Conversas: fase, motivo, situação, com caso ou sem caso, não lidas, e a ordem | 10 | feito (0.56.0) |
| 32 | Chip de avisos no cabeçalho (popover "Avisos" com ação) | avisos do painel: leitura atrasada ou falhou, vigia sem rodar há dias, backup antigo, alertas desligados, cada um com a ação | 10 | feito (0.56.0) |
| 33 | Cartão ao passar o mouse no avatar | responsável: nome, papel, casos em andamento e urgentes | 10 | feito (0.56.0) |
| 34 | Menu da mensagem | "Copiar texto" e "Anotar no caso" (usa a ação `anotar`) | 10 | feito (0.56.0) |
| 35 | Adicionar ao pipeline (diálogo com campos e explicações) | "Novo caso": diálogo que monta o comando `adv caso novo` para copiar (o painel não cria caso) | 10 | feito (0.56.0) |
| 36 | Contratos com filtros (status, modelo, assinador, período) | Jurídico › Contratos: lista dos contratos de todos os casos (situação, documentos, datas), com filtros | 05, 09, 10 | feito (0.57.0) |
| 37 | Contatos (lista e contato aberto) | Contatos: lista dos contatos do WhatsApp com fase, caso ligado e última mensagem, só leitura | 05, 10 | feito (0.57.0) |
| 38 | Arquivos do contato | aba Documentos no resumo do contato (os do caso ligado) | 10 | feito (0.57.0) |
| 39 | Prioridade da conversa (Alta, Média, Baixa) | — | 10 | não entra (grava fora da lista fechada; a urgência já vem do motivo) |
| 40 | Times, ligações do WhatsApp e "Nova conversa" | — | 10 | não entra (o ADV não tem times nem ligações, e não manda a primeira mensagem) |
| 41 | Editor de modelo ([+ Campo], quebra de página, assinatura arrastável, "Como você quer começar?") | — | 09, 10 | feito (0.91.0: modelos editáveis, decisão do dono de 03/12/2026; sem assinatura arrastável, que é do ZapSign) |
| 42 | Presença ("Ficar disponível") | — | 10 | não entra (sem presença no ADV) |
| 43 | Galeria de modelos com miniatura da página e prévia ("Partir de um modelo") | Modelos de peças: cartão com a miniatura e prévia do texto com os `{{campos}}` marcados, lida pelo `adv` (comando de prévia) | 09 | feito (0.57.0) |
| 44 | Valor do negócio pelos produtos (Manual \| Derivado dos itens), somado no rodapé do Kanban | honorários estimados do caso: `adv/atrasados.json` (gravado pelo `adv atrasados --gravar`) × `contrato.honorarios_percentual`, no Caso e como agregado "Honorários" no rodapé da coluna; sem cálculo, "sem estimativa" | 05, 10 | feito (0.58.0) |
| 45 | Pedido do dono (02/12): Hoje com alertas mais separados e sem espaço em branco entre cartões | Hoje: faixa de alertas própria, separada dos cartões (urgente, pendente, aviso), e cartões em colunas que se encaixam (masonry), sem buraco | dono | feito (0.58.0) |
| 46 | Mensagens rápidas (lista, busca por título/atalho/conteúdo, filtro por tipo, cards | lista) | Atendimento › Mensagens: os modelos de `modelos/mensagens/` lidos pelo `adv` (comando de lista e prévia), com busca e filtro | 07, 11, 20-gravação | feito (0.58.0) |
| 47 | Prévia da mensagem no celular | balão do WhatsApp com as variáveis preenchidas pelo contato aberto, na prévia da mensagem e da sugestão | 11 | feito (0.58.0) |
| 48 | Atalho `/` no compositor para mensagem rápida | no compositor da sugestão, `/` abre a lista das mensagens do escritório e insere o texto (não envia) | operacao/01, 11 | feito (0.58.0) |
| 49 | [Adicionar variável] (nome, telefone, e-mail, empresa, atendente, protocolo) | no compositor da sugestão: inserir `{{nome}}` etc., resolvidos na prévia com o contato aberto | 11, 20-gravação | feito (0.58.0) |
| 50 | Contador de caracteres do compositor (limite 4.096) | contador no compositor da sugestão e da nota | operacao/01 | feito (0.58.0) |
| 51 | Busca de mensagens por conteúdo | buscar dentro da conversa aberta, com destaque e ir para a próxima | operacao/01 | feito (0.58.0) |
| 52 | Painel da conversa em abas (Contexto, Histórico, Mídias, Log) | resumo do contato em abas: Resumo · Documentos · Caso · Registro | operacao/01, 05 | feito (0.58.0) |
| 53 | Aba Log do atendimento | Registro: passagens para pessoa, assumir, devolver e resolver, a partir das mensagens de sistema da conversa | operacao/01 | feito (0.58.0) |
| 54 | Perda › "Onde perdemos" (etapa em que estava ao perder) | Desfechos: "Onde termina sem êxito", a etapa anterior ao Encerrado, lida do histórico do caso pelo `adv` | 05, 06 | feito (0.58.0) |
| 55 | Equipe com cores contra a média da equipe (verde, âmbar, vermelho) | Relatório › Equipe: dias na etapa e acima da meta coloridos contra a média do escritório | operacao/03 | feito (0.58.0) |
| 56 | Exportar planilha nos relatórios | CSV das tabelas do Relatório (por benefício, por responsável) e da Produção | 05, 06 | feito (0.58.0) |
| 57 | Origem do lead (palavras-chave por origem) | Relatório do atendimento: contatos por origem | 10, 11 | feito (0.58.0) |
| 58 | Créditos › Consumo (por dia, por agente, custo médio) | Produção › Uso de IA: chamadas por modelo, parcela do opus e por agente, com o que o `adv producao` já mede | 11 | feito (0.58.0) |
| 59 | Canais e configuração do atendimento | Ajustes › Atendimento: configuração do WhatsApp só leitura (caminho A/B, horário, voz, contratado), sem chave | 11 | feito (0.58.0) |
| 60 | Integrações em cartões (nome, frase, status) | Ajustes › Integrações: Google Agenda, ZapSign (sandbox ou produção), DataJud e WhatsApp, só se está configurado, nunca a chave | 11 | feito (0.58.0) |
| 61 | MCP (conectar ao Claude, pedidos prontos para copiar) | Ajustes › MCP: como ligar o servidor `adv-dados` ao Claude e pedidos prontos para copiar | 11 | feito (0.58.0) |
| 62 | Testar o agente | "Testar a assistente": diálogo que monta `adv whatsapp simular "…"` para copiar | 08, agente-bpc-loas | feito (0.58.0) |
| 63 | Automações (Quando → Se → Então) | Ajustes › Rotinas: o que o `adv` faz sozinho (vigia, lembretes, relatório do dia, backup, organizar) e quando rodou por último, só leitura | 05, operacao/02 | feito (0.58.0) |
| 64 | Mensagens agendadas | Avisos ao cliente: lista dos avisos de 7 e 1 dia que já deviam ter saído, de toda a agenda, com "Aviso enviado" (ação que já existe) | 05 | feito (0.58.0) |
| 65 | Novo contrato em passos | "Gerar o pacote de contratação": diálogo que monta `adv peca contratacao --caso … [--judicial]` para copiar | 08 | feito (0.58.0) |
| 66 | [+ Adicionar ao pipeline em <etapa>] na coluna | [+] no cabeçalho da coluna: Novo caso já com `--etapa` daquela coluna | 05 | feito (0.58.0) |
| 67 | Histórico com selos por evento | Linha do tempo do Caso com filtro por tipo (etapas, anotações, prazos, desfecho) e selos | 05 | feito (0.58.0) |
| 68 | Arquivos (por cliente: arquivos, pastas, último) | Casos › Documentos: por caso, o que falta e o que chegou, com link para a aba | 05 | feito (0.58.0) |
| 69 | Tarefas "só as minhas" / filtro por atendente | Hoje: alternador "Só as minhas" (ações, prazos e conversas da pessoa logada) | 05, 10 | feito (0.58.0) |
| 70 | Busca com `/` e atalhos | atalhos de teclado: `/` busca, `?` lista os atalhos, `g h` Hoje, `g f` Funil, `g a` Agenda, `g c` Conversas | 05, operacao/01 | feito (0.58.0) |
| 71 | Aviso flutuante com ação | aviso com [Desfazer] ao excluir visualização e ao limpar notificações | 05 | feito (0.58.0) |
| 72 | Esqueleto de carregamento (`skeleton`) | esqueleto nas abas do Caso, na prévia do modelo e na conversa enquanto lê | 05 | feito (0.58.0) |
| 73 | [maximize2 Abrir] no hover da linha | botão abrir na linha da Lista, de Contratos e de Contatos | 05 | feito (0.58.0) |
| 74 | Perfil (Minha conta) | Ajustes › Minha conta: nome, papel, login, "Sair deste aparelho" e o comando para trocar a senha | 11 | feito (0.58.0) |
| 75 | Jornada de status (Créditos › Chats) | Lista: coluna opcional "Jornada" com a régua das etapas | 11 | feito (0.58.0) |
| 76 | Alternar cards | lista | Modelos de peças em grade ou lista | 11 | feito (0.58.0) |
| 77 | Exportar planilha de Contatos | CSV da página Contatos (o que está na tela) | 05 | feito (0.58.0) |
| 78 | Ordenar contatos (nome, última interação, criado em) | Contatos: ordenar por nome, fase e última mensagem | 05 | feito (0.58.0) |
| 79 | Exportar planilha de Contratos | CSV da página Contratos | 05 | feito (0.58.0) |
| 80 | Faixas de tempo clicáveis (≤5 min, 5–30, 30–60, >60, sem resposta) | Relatório do atendimento: faixas de espera da fila, clicáveis para a lista | 05, operacao/03 | feito (0.58.0) |
| 81 | Recolher e expandir os blocos | Kanban: [Recolher todos] e [Expandir todos] | 05 | feito (0.58.0) |
| 82 | Grupos recolhíveis Atrasado · A fazer · Concluídos | Agenda (Lista): grupos de dia recolhíveis, lembrando o estado | 05 | feito (0.58.0) |
| 83 | Copiar | Caso: [Copiar resumo] com o texto do resumo para colar | 05 | feito (0.58.0) |
| 84 | Exportar/imprimir | Caso: [Imprimir] com página de impressão limpa (resumo, prazos, documentos) | 05 | feito (0.58.0) |
| 85 | Filtros na lista (status, tipo) | Aprovações: filtro por tipo (portão, contrato, proposta) e busca | 05 | feito (0.58.0) |
| 86 | Histórico com filtro e exportação | Registro de aprovações: filtro por tipo e por pessoa, e CSV | 05, 11 | feito (0.58.0) |
| 87 | Filtros da lista de atendimentos | Intimações: filtro (com caso, sem caso, prazo sem conferência) e busca | 05 | feito (0.58.0) |
| 88 | Variação nos cartões de número | Relatório: variação contra o período anterior em Entraram e Encerrados | 06 | feito (0.58.0) |
| 89 | Agenda do dia | Hoje: compromissos de hoje numa linha do tempo por hora | 05 | feito (0.58.0) |
| 90 | Busca de conversas e mensagens | busca do cabeçalho com resultados agrupados: casos, contatos e modelos | 05, 10 | feito (0.58.0) |
| 91 | Docs e versão | Ajustes › Sobre: versão do plugin, do painel, última leitura e onde ficam os dados | 05, 11 | feito (0.58.0) |
| 92 | "Use as setas para cima e para baixo para navegar" nas tabelas | navegação por setas nas tabelas (Lista, Contratos, Contatos, Relatório) | 06 | feito (0.58.0) |
| 93 | Perfil › Segurança (sair dos outros aparelhos, verificação em duas etapas) | Minha conta › Verificação em duas etapas (aplicativo autenticador, opcional, decisão do dono de 03/12/2026) e Aparelhos conectados | 11 | feito (0.89.0) |
| 94 | Plano e cobrança, Faturas, Créditos (saldo e recarga) | — | 11 | não entra (o ADV não cobra nem usa créditos) |
| 95 | Chaves de API, Aplicativos, Campos personalizados | — | 11 | chaves: feito no item 108; aplicativos e campos não entram (sem API própria; o caso tem campos fixos) |
| 96 | Avaliação (CSAT) e notificações por e-mail | avaliação ao resolver (nota de 1 a 5, janela aberta, sem modelo) e card no relatório; e-mail não entra | 11 | avaliação feita (0.64.0); e-mail não entra (o painel não envia e-mail) |
| 97 | Imagens sensíveis (borrar) | — | 11 | não entra (o painel não mostra imagem do cliente, só o nome do arquivo) |
| 98 | Galeria de modelos com filtro [Etiquetas] | Modelos de peças: filtro por grupo (benefício, documentos, comuns) com contagem | 09, 10 | feito (0.58.0) |
| 99 | Pedido do dono (02/12): barras de rolagem mais discretas | finas, na cor da borda, mais visíveis só ao passar o mouse, no painel inteiro | dono | feito (0.58.0) |
| 100 | Pedido do dono (02/12): levantamento de falhas visuais | passar por todas as telas (computador e celular, claro e escuro), listar as falhas e corrigir | dono | feito (0.60.0) |
| 101 | Pedido do dono (02/12): agentes especialistas mais nativos no painel | avaliar como a equipe do ADV (triagem, calculista, redator, revisor…) aparece e é acionada pelo painel, dentro das regras (o painel não roda o modelo sozinho) | dono | A feito (0.61.0): aba Equipe e "Pedir à equipe…"; B feito (0.62.0): fila de pedidos no caso (`adv caso pedir`), ações `pedido`/`pedido_fechar`, seção no painel lateral que manda para a sessão |
| 102 | Pedido do dono (02/12): arrastar no Kanban | avaliar mover de etapa arrastando, respeitando os portões (só a advogada passa portão) e a lista fechada de ações; antes era "sem arrastar" | dono | feito (0.61.0): ação `etapa`, o adv fecha os portões, diálogo com o que falta, Mover para… e Desfazer |
| 103 | Pedido do dono (02/12): Hoje mais prático, eficiente e clean, com espaçamento adequado | redesenho: números numa faixa fina, "Faça agora" em lista única por prioridade, duas colunas (hoje e próximos dias \| WhatsApp, aprovações, vigia), sem repetir item, rotina recolhida | dono | feito (0.59.0) |
| 104 | Pedido do dono (02/12): proporção dos cards | medir largura, altura e espaçamento dos cards de cada tela e acertar grades, alturas e órfãos | dono | feito (0.60.0) |
| 105 | Pedido do dono (02/12): alargar por padrão o conteúdo da Hoje | largura máxima de 1240 para 1600 px, centrada | dono | feito (0.61.0) |
| 106 | Pedido do dono (02/12): cadastro de usuários dentro do painel | Ajustes › Pessoas: nova pessoa, mudar papel, redefinir senha, remover (só a advogada); senha provisória gerada no navegador; primeiro acesso cria a própria senha; Minha conta › Trocar a senha | dono | feito (0.62.0) |
| 107 | Decisão do dono (02/12): enviar a resposta ao cliente pelo painel | só em conversa assumida, guardas pelo papel, 1 minuto para desfazer, sem massa; o serviço do WhatsApp envia (o painel não tem o token) | dono | feito (0.63.0) |
| 108 | Decisão do dono (02/12): chaves das APIs pelo painel | só a situação (preenchida/vazia); colar só a advogada no próprio computador (localhost), pela entrada padrão do adv | dono | feito (0.63.0) |

| 109 | Botão desligado com a primeira pendência escrita embaixo ("Dê um nome à campanha") | Novo caso, Remarcar, Anotar, Aprovar e Responder: o motivo do botão desligado, uma pendência por vez | 12 | feito (0.66.0) |
| 110 | Formulário com Prévia e Resumo na coluna ao lado (Novo disparo) | Novo caso e Pacote de contratação: resumo ao lado com o comando que será copiado e o que ainda falta | 12 | feito (0.66.0) |
| 111 | Filtro multisseleção: busca, caixas, botão "Status: N selecionado" e [Limpar status] no pé | filtros de Lista, Intimações e Aprovações no mesmo componente (marcar não fecha; contagem no botão) | 12 | feito (0.66.0) |
| 112 | Cartões-rádio com ícone e linha de apoio (serviço do anúncio, "Enviar agora" / "Agendar") | Novo caso: benefício em cartões com ícone e "quando usar", no lugar da lista | 12 | feito (0.66.0) |
| 113 | Predefinições + "Outra" que abre campo próprio (faixas de idade) | Lançar prazo: os prazos comuns da `lib/` (`PRAZOS_COMUNS`) em botões e "Outro" com os dias úteis | 12 | feito (0.66.0) |
| 114 | Saída com 3 opções: [Salvar rascunho] · [Sair sem salvar] · [Continuar editando] | resposta do WhatsApp e anotação: ao sair com texto, guardar como rascunho no navegador (sem gravar no `adv`) | 12 | feito (0.66.0) |
| 115 | "Antes de criar" com itens de atenção e dica de onde resolver, sem bloquear | antes de mover de etapa (botão e arrasto no Kanban): o que o `adv` aponta como faltando, com o link de onde resolver | 12 | feito (0.66.0) |
| 116 | Chip de prontidão na linha ("Falta a imagem ou o vídeo" / "Pronto para enviar") | Lista e Kanban: "Falta: …" ou "Pronto para protocolar" pelo `adv caso status` | 12 | feito (0.66.0) |
| 117 | Aviso flutuante que diz onde ficou e, no erro, o que fazer ("Rascunho salvo. Ele fica na lista…") | revisar os textos dos avisos do painel: resultado + onde ver; erro + próximo passo | 12 | feito (0.66.0) |
| 118 | "O que aparece aqui" explicando a tela antes de haver dados | estado vazio explicativo nas listas (o que aparece, de onde vem, como fazer aparecer) | 12 | feito (0.66.0) |
| 119 | Filtro e passo do assistente na URL (`?situacao=drafts`, `?passo=2`) | abas e filtros de Lista, Intimações e Aprovações na URL: voltar e recarregar mantêm | 12 | feito (0.66.0) |
| 120 | Métricas de anúncio por linha (Gasto, Conversas, Contratos, Por contrato), público e agendamento do disparo | — | 12 | não entra (anúncio é do EMA; disparo envia mensagem em massa) |
| 121 | Itens de menu em duas linhas: título + o que faz, com o limite ("Arquivo — PDF, DOCX… até 10 MB") | menus de ação do caso, da etapa e da visualização | 13 | feito (0.66.0) |
| 122 | Estado em uma linha no item de navegação ("Mensagens rápidas — Tudo resolvido") | coluna da seção: o estado de cada item ao lado do nome (ex.: "2 sem caso", "em dia") | 13 | feito (0.66.0) |
| 123 | Fichas de menção com dica rica (tipo, o que faz, valor configurado) | prévia do modelo de peça: cada `{{campo}}` vira ficha com a dica de onde o `adv` tira o valor | 13 | feito (0.66.0) |
| 124 | Seletor grande de mensagem rápida (busca, filtros, lista com /atalho, prévia, [Usar esta]) | compositor da resposta: botão [Mensagens] abre o seletor com prévia preenchida pelo contato, além do "/" | 13 | feito (0.66.0) |
| 125 | Selo "Alterações não salvas" no topo do que se edita | diálogos com texto (anotação, resposta, Novo caso): selo enquanto há texto não gravado | 13 | feito (0.66.0) |
| 126 | ⓘ com explicação e exemplo concreto nos títulos de seção | títulos de seção do Caso e campos do Novo caso, com um exemplo de preenchimento | 13 | feito (0.66.0) |
| 127 | Aviso junto com a ação que resolve ("ainda não atende conversas" + [Pôr para atender]) | avisos do painel com o botão que resolve ao lado (vigia parada, backup antigo, caso sem próxima ação) | 13 | feito (0.66.0) |
| 128 | Editor de processo em blocos, "Criar etiqueta/motivo…" na lista, base de conhecimento, assistente na lateral | — | 13 | não entra (o painel não edita agente, não cria opção fora da lista fechada e não roda modelo) |

| 129 | Visão salva também na coluna da seção (sub-item do grupo Funil, com alça para reordenar) | visões salvas do painel (já guardadas no navegador) aparecem na coluna da seção Casos, reordenáveis | 14 | feito (0.73.0) |
| 130 | Cartão sem dado diz por quê ("— sem registro", "Ninguém em destaque: ninguém recebeu avaliação") | cartões do Relatório, do Relatório do atendimento e da Produção: no lugar de 0 ou "—", o motivo de não haver número | 14 | feito (0.73.0) |
| 131 | Distribuição da carga: total no centro, uma fatia por pessoa com N e %, "Sem atendente" separado, [Ver na listagem ↗] | Relatório › Equipe: casos por responsável, "Sem responsável" à parte, clique leva à Lista filtrada | 14 | feito (0.73.0) |
| 132 | Destaques do período (Atendeu mais, Mais bem avaliado, Responde mais rápido, Resolve mais rápido; vazio com o motivo) | Relatório › Equipe: destaques pelo que o `adv` mede (mais casos movidos, mais peças aprovadas, menos dias parados); sem dado, o motivo | 14 | feito (0.73.0) |
| 133 | Satisfação: distribuição das notas 1–5 em linhas clicáveis + tabela "Avaliações recebidas" (nota, comentário, quem atendeu, quando) | Relatório do atendimento: notas da avaliação em linhas clicáveis e a lista das avaliações com comentário (sem número do cliente) | 14 | feito (0.73.0) |
| 134 | Duas faixas de cartões: 3 principais (volume, 1ª resposta, satisfação) e 4 secundários (aberto, pendente, resolvido, tempo de resolução) | Relatório do atendimento: faixa principal e faixa da situação de agora, no lugar de uma linha só | 14 | feito (0.73.0) |
| 135 | "Quando os atendimentos entram" (mapa de horário) | Relatório do atendimento: quando as mensagens chegam (dia da semana × hora), pelas datas das mensagens do `adv whatsapp` | 14 | feito (0.73.0) |
| 136 | Gaveta de detalhe do atendimento: abas Eventos (linha do tempo) · Mensagens, ficha rótulo → valor, [Abrir conversa] e [Ver contato] no pé | WhatsApp: gaveta da conversa com a linha do tempo (assumida, devolvida, resolvida, avaliação) e a ficha (fase, quem, caso, início, fim), saídas para a conversa e o caso | 14 | feito (0.73.0) |
| 137 | Motivo de fechamento escolhido na gaveta ("Selecionar motivo do atendimento") | resolver conversa com um motivo de uma lista fechada do `adv` (precisa da lista no `adv whatsapp` e em `nomes.json`) | 14 | feito (0.73.0) |
| 138 | Motivos: fechados com e sem motivo, "Voltou em N h", categoria mais lenta e que mais volta | Relatório do atendimento: resolvidas com e sem motivo e quem voltou a escrever em 24 h, se o `adv` registrar a data da resolução | 14 | feito (0.73.0) |
| 139 | Percentil escolhível nos tempos (P50 · P75 · P90 · P95) | Relatório do atendimento › Visão geral: faixa Tempos (primeira resposta, resposta de uma pessoa, resolução) com a medida escolhível (média, P50, P75, P90, P95), pelas horas das mensagens do `adv whatsapp` | 14 | feito (0.74.0) |
| 140 | Assistente "Mike" (doca, início, raciocínio, propostas que expiram, histórico, tela cheia; doc 15 do conhecendomike) | A Lia, assistente do painel: só consulta pelo executor, propostas confirmadas pela ação comum do painel (`referencias/lia.md`) | 15 | feito (0.75.0) |
| 141 | [Editar dados] abre painel lateral de 448 (asterisco, exemplo, [Salvar] desligado até mudar, "Descartar alterações?") | Ajustes › Escritório: Quem assina (advogada, OAB, justiça), Equipe e Backup (cópias guardadas) pelo `adv config`, só a advogada | 16 | feito (0.76.0) |
| 142 | Interruptor que grava ao mudar ("Pedir avaliação ao fechar o atendimento") | Ajustes: relatório do dia, organizar ao ligar, lembretes de compromisso e avaliação ao resolver | 16 | feito (0.76.0) |
| 143 | Pipeline › Etapas: lista editável com [Cancelar] [Salvar alterações] desligados até mudar | Ajustes › Metas e limites: meta (dias), limite (casos) e bola por etapa, linha mudada em destaque, "N etapas com mudança" | 16 | feito (0.76.0) |
| 144 | Painéis de edição do atendimento | Ajustes › Atendimento: O escritório (nome, como chama a advogada, cidade, texto da consulta, aviso de privacidade), Horário, Consultas e A assistente (modelo, esforço, benefícios) pelo `adv whatsapp config` | 16 | feito (0.76.0) |
| 145 | Equipe vê os ajustes sem poder mudar | Ajustes: aviso "Só a advogada muda", sem [Editar], interruptores desligados; o servidor recusa (403) | 16 | feito (0.76.0) |
| 146 | Etapas com emoji, cor, reordenar e "etapa de ganho" | não entra: as 14 etapas são lista fixa do `adv` (`ETAPAS`), com teste | 16 | não entra |
| 147 | Motivos de perda / de fechamento editáveis | não entra: `MOTIVOS_FECHAMENTO` é lista fechada do `adv` (fonte única com teste) | 16 | não entra |
| 148 | Serviços com honorário, SKU e foto | não entra agora: honorários ficam na proposta do caso (`peca contratacao`); rever se o dono pedir tabela de serviços | 16 | não entra |
| 149 | Origem do lead com palavras-chave | não entra agora: a origem vem da campanha (marketing) e do WhatsApp; precisa de registro no `adv` antes | 16 | não entra |
| 150 | Campos personalizados (contato, negócio) e Tags com cor | não entra: o caso tem campos fixos (`CAMPOS_CLIENTE`, `CAMPOS_BENEFICIO`) e nada de rótulo livre com dado de saúde | 16 | não entra |
| 151 | Mensagens rápidas com Arquivar e filtro "Mostrar arquivadas" | não entra agora: os modelos de mensagem são do plugin (`modelos/mensagens/`), só leitura | 16 | não entra |
| 152 | Dados do escritório com CNPJ; Membros com coluna de permissão por pessoa | não entra: CNPJ e endereço ficam no arquivo (terminal); permissões são pelo papel (advogada/equipe) | 16 | não entra |
| 153 | Modo sombra (olho 28, "abrir não marca como lida") | WhatsApp: alternador para ver a conversa sem marcar como lida, se o painel passar a marcar ao abrir | 17 | feito (0.81.0) |
| 154 | Filtro, segundo nível: Inatividade do cliente (24 h, 3, 7, 30 dias), Data de criação (atalhos + calendário), Interação; o botão diz a ordem em vigor | Conversas: os mesmos campos, calculados pelas datas do `adv whatsapp` | 17 | feito (0.81.0) |
| 155 | Menu `…` do item: Abrir · Selecionar · Fixar · Marcar como lida · Modo soneca · Copiar ID | Conversas: Abrir, Selecionar, Fixar (no navegador), Marcar como lida e Copiar ID; soneca só com registro no `adv` | 17 | feito (0.81.0) |
| 156 | Barra em lote com Status ▾ ("Aberto assumir comigo" · "Fechado encerrar") | Conversas: assumir e resolver em lote (até 50), pela ação comum, nada vai ao cliente | 17 | feito (0.81.0) |
| 157 | Estados vazios com o que fazer ("Selecione uma conversa…", "Nenhuma menção…", "Nada agendado — Use a seta ao lado de Enviar") | WhatsApp: textos de vazio que dizem o próximo passo | 17 | feito (0.81.0) |
| 158 | Esc fecha a conversa aberta | WhatsApp: Esc volta à lista (quando não há menu aberto) | 17 | feito (0.81.0) |
| 159 | Painel do atendimento: Log por dia, Histórico › Atendimentos (N · CSAT médio · tempo médio), Mídias (Tudo · Imagens · Vídeos · Docs) | gaveta da conversa: abas Log, Atendimentos e Arquivos, pelo que o `adv whatsapp` já registra | 17 | feito (0.81.0) |
| 160 | Modo Nota no compositor ("Nota só para a equipe · '@' menciona", "Salvar comentário") e escopo Menções | WhatsApp: nota interna da conversa (nunca vai ao cliente), com @ e a lista "Menções" | 17 | feito (0.81.0) |
| 161 | Placeholder "'/' resposta rápida · '$' variável" | compositor: "/" abre as mensagens-modelo do plugin (`modelos/mensagens/`), "$" os campos | 17 | feito (0.81.0) |
| 162 | Menu da mensagem: Responder · Copiar texto · Copiar ID · Deletar | mensagem: Copiar texto e Copiar ID; responder citando e deletar não entram | 17 | feito (0.81.0) |
| 163 | Dica da linha Telefone ("número desta conversa no canal, não da ficha") e seletores com busca e "Criar …" no pé | gaveta: dicas que explicam de onde vem cada dado; criar lista livre (time, origem, tag) não entra | 17 | feito (0.81.0) |
| 164 | Reações rápidas (7 emojis) e Figurinhas | não entra: manda algo ao cliente fora do envio com guardas | 17 | não entra |
| 165 | Emoji no compositor (busca, tons, categorias) | compositor: seletor de emoji local, sem rede | 17 | feito (0.81.0) |
| 166 | Aba Ligações (Todas · Perdidas · Recebidas · Encerradas, "Só minhas ligações") | não entra: o ADV não tem telefonia | 17 | não entra |
| 167 | Selo "Grupo", "Buscar foto no WhatsApp" e contagem de não lidas no item | contagem de não lidas entra; grupo e foto não (o serviço não traz) | 17 | entra (só a contagem) |
| 168 | Execuções com filtro por estado explicado (Concluídas, Com problema, Canceladas, Não se aplicaram, Bloqueadas) e passo a passo (gatilho → valeu → feita) | pedidos à equipe e rotinas do `adv`: lista de execuções com estado explicado e o trilho do que rodou (`.painel-web/execucoes/`, estado da vigia e do backup) | 18 | feito (0.81.0) |
| 169 | Selo de estado/versão com dica que explica o termo ("Publicado · vN", "Concluída") | selos de pedido, aprovação (hash) e rotina com dica explicando o termo | 18 | feito (0.81.0) |
| 170 | Selo "Usa mais créditos" ao lado da opção que gasta mais | Ajustes › Atendimento › modelo (Opus) e executor: selo de custo com dica | 18 | feito (0.81.0) |
| 171 | Prévia num balão de WhatsApp com "Onde entra no processo" | mensagens-modelo do plugin e resposta da equipe: prévia como o cliente vê, com onde a mensagem é usada | 18 | feito (0.81.0) |
| 172 | Lista de automações: Quando · Então · Último uso (estado) · Últimos 7 dias · Ativa | Ajustes › Rotinas em tabela: o que dispara, o que faz, última vez (com estado) e quantas vezes em 7 dias | 18 | feito (0.81.0) |
| 173 | Mensagens agendadas (lista + Desempenho 7/30/90 dias; "Nada agendado — Agende pela conversa…") | WhatsApp: lista das mensagens agendadas pelo `adv whatsapp enviar --quando`, com cancelar (ação existente) | 18 | feito (0.81.0) |
| 174 | Testar o agente com "a IA faz o cliente" e anexos simulados (RG, CNH, comprovante, PDF, áudio…) | não entra agora: o `adv whatsapp simular` usa modelo falso e só texto; rever com o dono | 18 | feito no avaliador (0.90.0: personas com a IA no papel do cliente, anexos fictícios; roda no terminal da conta claude, não no painel) |
| 175 | Mapa do agente (agente → regras, dados, ações, processos) | não entra: o painel não edita agente; a equipe já tem a tabela de frentes | 18 | não entra |
| 176 | Editor de automação em fluxo com painel do passo (Quando/Se/Então) | não entra: o painel não cria automação (as rotinas são do `adv`) | 18 | não entra |
| 177 | Compartilhar como modelo, foto do agente, agendas e cobranças do agente | não entra: fora do escopo do painel (nada que cobre ou exporte) | 18 | não entra |
| 178 | Tempo de espera em segmentado (Na hora · 10 s · 20 s · 30 s · 1 min · Outro) e resposta em áudio | não entra agora: o serviço do WhatsApp não tem espera nem áudio configuráveis; precisa de campo no `adv whatsapp config` | 18 | não entra |
| 179 | Anexar arquivo e Gravar áudio no assistente; perguntas em cartão; início da tela cheia centrado com pílulas (doc 15) | Lia: anexos da conversa (juntar ao caso por proposta), ditado local pelo `adv ditar`, perguntas em cartão, "@" com casos e contatos, tela cheia no padrão (0.77.0) | 15 | feito |
| 180 | Execuções por dentro: resumo com dicas (respondeu · transferiu · com problema), filtro com explicação por opção, chips de estado coloridos com dica e passo a passo em grupos com título-resumo (Recebeu · Leu · Fez · Terminou) | execuções do executor (pedidos à equipe e Lia): filtro Todas · Com problema · Canceladas, chips com dica e o trilho em grupos (pedido → leu → ferramentas → terminou, com "N falhou"), lido de `.painel-web/execucoes/` | 19 | feito (0.81.0) |
| 181 | Seletor de versões: rascunho "igual à versão N", versões salvas com quem e quando, a no ar com selo | peças e pacotes do caso: versões com quem gravou e quando, a aprovada (hash) com selo; o rascunho diz de qual versão partiu | 19 | feito (0.81.0) |
| 182 | Recurso explicado pela menção que o usa; folha lateral com aviso de integração que não bloqueia ("Dá para salvar agora…") | Ajustes: chaves e integrações (Google, ZapSign, fal) com aviso "falta conectar" que não impede salvar o resto e leva a Ajustes › Chaves | 19 | feito (0.81.0) |
| 183 | Condição em frase de chips (dado ▾ · operador pelo tipo ▾ · ×, "E mais uma regra") | filtros salvos da lista de casos e da caixa do WhatsApp em frase de chips, operador pelo tipo do campo | 19 | feito (0.81.0) |
| 184 | Menções coloridas pelo tipo (ação, dado, outro processo) com valor trocável no próprio chip | Lia: "@" na caixa vira chip colorido (caso, contato), removível, em vez de texto solto | 19 | feito (0.81.0) |
| 185 | Base de conhecimento com medidor "N % da leitura inteira" e Texto/Arquivo; Agenda e Cobrança do agente | não entra: o atendimento do WhatsApp lê `referencias/whatsapp.md` e o escritório; agenda e cobrança pelo agente estão fora do escopo (nada que cobre) | 19 | não entra |
| 186 | Simular conversa com cenários prontos (qualificado, desqualificado, objeção, quer pessoa, manda tudo, some, já é cliente, outra) | mesmo motivo do 174 (`adv whatsapp simular` só texto e modelo falso); os cenários ficam anotados para quando o dono decidir | 19 | feito no avaliador (0.90.0: personas com a IA no papel do cliente, anexos fictícios; roda no terminal da conta claude, não no painel) |
| 187 | Propriedades: de-para do modelo para o escritório (etiquetas, etapas, motivos, times), cada item com "onde é usado", seletor com busca e "criar novo", estado "Do modelo" e "Tudo resolvido" | modelos de peça e de mensagem (`adv peca modelos`, mensagens-modelo): lista do que o modelo pede (assinatura, OAB, cidade, dados do escritório) com onde é usado e o que falta preencher em Ajustes | 19 | feito (0.81.0) |
| 188 | Trilho com rótulos de grupo (CONFIGURAR · ACOMPANHAR) e o avançado à parte, em abas | Ajustes: grupos com rótulo (Escritório · Atendimento · Acompanhar) e o que é técnico (chaves, executor) separado embaixo | 19 | feito (0.81.0) |
| 189 | Feedback 👍/👎 nas respostas do assistente, reunido numa aba "Feedbacks" ("Nenhum feedback ainda — Quando o time marcar…") | Lia: 👍/👎 em cada resposta e uma lista dos marcados em Ajustes › Lia, para a advogada corrigir `referencias/lia.md` | 19 | feito (0.81.0) |
| 190 | Estado vazio com ação recomendada ("Criar com o Mike — Recomendado" · "Criar manualmente") | estados vazios do painel com a ação certa e, quando houver, "Pedir à Lia" como opção recomendada | 19 | feito (0.81.0) |
| 191 | Prévia em diálogo antes de abrir (fluxo desenhado, zoom, [Abrir automação]) | Ajustes › Rotinas: prévia da rotina (quando → o que faz) antes de mudar | 19 | feito (0.81.0) |
| 192 | Funil do relatório lê o histórico de movimentações: pílula de passagem entre etapas e aviso "↑ N pulou" quando contatos pularam etapa (doc 20) | Relatório › Visão geral: funil do período pelas passagens de `caso.historico` (com `etapas_puladas`), conversão de uma etapa para a seguinte e "N pulou" no lugar da conversão | 20 | feito (0.80.0) |
| 193 | Gaveta do card: motivo da perda em selo com a frase que justificou entre aspas; seções FUNIL · DATAS · MOTIVO com título em caixa alta; rodapé com o estado ("Contato perdido.") e [Reabrir] | caso aberto: seção "Desfecho" com o motivo e a nota que o explicou (a do `adv caso` ao encerrar), datas em seção própria, e o estado escrito no pé | 20 | feito (0.80.0) |
| 194 | Visão salva recorta as etapas mostradas; filtro diz "N filtros ativos"; botão direito: Editar nome e acesso · Duplicar · Mover para a esquerda · Mover para a direita · Excluir | visões dos Casos: guardar também as etapas visíveis no Kanban, contagem de filtros no rótulo e Duplicar/Mover no menu (hoje: Renomear, ícone, Excluir) | 20 | feito (0.80.0) |
| 195 | Dicas que dizem a base e o jeito de ler ("contado pelo dia em que fechou", "foto de agora", "cair é bom", "não bate de propósito", "mediana: um esquecido não distorce", "sem nota fica em branco, não zero") | revisar as dicas dos dois relatórios (Casos e Atendimento) com essas quatro perguntas: por qual data conta, se é de agora ou do período, se cair é bom, e por que não bate com o vizinho | 20 | feito (0.80.0) |
| 196 | Arquivos: pasta do escritório no topo, "Recebidos na conversa" automática e painel "de onde veio e se tem link" | Documentos do caso: painel de detalhe do arquivo com a origem (WhatsApp, Lia, envio pelo painel, `00-recebidos`) e quando chegou; nada de link público | 20 | feito (0.80.0) |
| 197 | Vazio com o relatório esmaecido por trás, a frase de onde vêm os dados e [Ver últimos 90 dias] | relatórios sem dado no período: prévia esmaecida dos cartões e gráficos, de onde os dados vêm e atalho para ampliar o período | 20 | feito (0.80.0) |
| 198 | Cartão de modelo na lista com a miniatura da 1ª página (56×69), título truncado com dica e a linha "Usado N vezes" / "Ainda não usado" | Casos › Modelos: miniatura também na lista (hoje só na prévia) e quantas vezes o modelo foi usado nos casos, contado pelas versões das peças (campo `modelo`) | 21 | feito (0.107.0): `usos` no catálogo (`usoDosModelos` conta pela 1ª linha das peças), "Usado N vezes"/"Ainda não usado", título com dica e miniatura também na Lista; a miniatura continua desenhada (não é a página de verdade) |
| 199 | Etiquetas do modelo: criar e aplicar no submenu do cartão ("Buscar ou criar etiqueta"); filtro da barra vazio que ensina onde criar ("Para criar, use o menu de um modelo") | o ADV filtra modelos por grupo fixo; etiqueta livre por escritório precisa de lugar no `adv` (lista em `adv config`). O texto do vazio que ensina onde criar vale para todos os filtros vazios do painel | 21 | feito (0.91.0: etiquetas por escritório, filtro na barra) |
| 200 | Arquivar modelo com [Desfazer] no aviso e a seção "Arquivados" no fim da tela com [Restaurar] | esconder um modelo do escritório (os modelos são do plugin, iguais para todos): lista de ocultos em `adv config` | 21 | feito (0.91.0: arquivar com Desfazer, Arquivados com Restaurar; os do pacote não se arquivam) |
| 201 | Editor de modelo por dentro: nome no cabeçalho, Etiquetas do modelo, barra (Título, Cláusula, Negrito, Itálico, Lista, Centralizar, Quebra de página), [+ Campo] com campos prontos no cursor, "Outro" e Assinatura por pessoa, aba Campos (tipo, obrigatório, sem reordenar), Quem assina com selfie | — (complementa o item 41) | 21 | feito (0.91.0: editor com barra, [+ Campo], aba Campos e "Sair sem salvar?"; sem tipo/obrigatório por campo nem quebra de página) |
| 202 | Lugar da assinatura arrastável no texto ("Arraste para mover"; sem dono fica em vermelho "Ninguém assina aqui"); no fundo timbrado, linhas "O texto começa/termina aqui" arrastáveis | — (o "mover" do LíderHub é só isso: modelos e contratos não se movem) | 21 | não entra (a assinatura é posta pelo ZapSign, não no texto do modelo) |
| 203 | "Sair sem salvar?" com o foco inicial em [Ficar] (Enter não descarta) | conferir todos os alertas de descarte do painel (rascunho, alertas e sons, editor de campanha): o foco começa no botão que não perde nada | 21 | feito (0.106.1): `abrirPergunta` nas 6 perguntas de descarte (rascunho, ajustes, editor de modelo, alertas e sons, campanha, descartar campanha) e nas 4 confirmações com Cancelar (lote de conversas, apagar conversa da Lia, tirar anúncio, gerar mídia paga) |
| 204 | Contratos: a linha inteira abre o detalhe e a última coluna tem [Baixar o PDF original]; ordenação só em Gerado em / Assinado em; filtro Modelo com as combinações usadas | Jurídico › Contratos (item 36): linha inteira clicável e download do PDF na própria linha (só leitura, o arquivo do caso) | 21 | feito em parte (0.107.0): linha inteira abre, filtro Modelo com os usados, ordenação só em Pacote aprovado e Assinado, coluna "PDF assinado: Na pasta". **Falta [Baixar o PDF original]**: o PDF fica em `documentos/`, que o painel não lê; precisa de decisão do dono |
| 205 | Linha de meta no cabeçalho da ficha, com ícones: "Cadastrado há N dias" · última interação ("3 sem atrás") · canal de origem | Caso: abaixo do nome, "aberto há N dias · última movimentação há N · de onde veio" (origem do caso), no lugar de só benefício · fase · id (o id continua em Detalhes) | 27 | feito (0.141.0) |
| 206 | Destaques em 2 × 2 na aba Geral (Próxima atividade, Último atendimento, Negócio em aberto, Satisfação), cartão de raio 14 com título de 11 px, ícone à direita e vazio centrado que diz o que falta | Caso › Resumo: quatro cartões (Próxima ação e prazo, Última conversa do WhatsApp, Documentos que faltam, Contrato e assinatura), cada um clicável para a aba dele | 27 | feito (0.141.0) |
| 207 | Coluna de dados em grupos (Dados, Documento, Endereço, Presença online) com [Mostrar mais campos] / [Mostrar menos] animado | Caso: coluna de campos em grupos recolhíveis (Caso, Datas, Pessoa, Detalhes); os de dado pessoal só para a advogada, como hoje | 27 | feito (0.141.0) |
| 208 | Interruptor "Simplificar campos" no título da coluna de dados | Caso: "Esconder vazios" na coluna de campos, guardado no navegador; com uma dica que diga o que faz (no LíderHub ela não diz) | 27 | feito (0.141.0) |
| 209 | Campo vazio que diz a ação ("Adicionar e-mail", "Adicionar tags", "Sem origem ▾") e abre a edição no lugar | Caso: campo vazio da lista fechada (`caso_campos`) mostra "Adicionar …" e edita na linha, pelo papel (contrato só a advogada) | 27 | feito (0.141.0) |
| 210 | Nota fixa do contato: um quadro amarelo-claro na coluna, [Editar nota] no título, "Enter salva · Shift+Enter quebra linha" e Esc sai da edição sem fechar a ficha | Caso: "Nota do caso" fixa na coluna (campo novo da lista fechada, com histórico de/para); as anotações datadas continuam na linha do tempo | 27 | feito (0.141.0) |
| 211 | Esc dentro de um campo da ficha cancela a edição e não fecha o painel lateral | Painel inteiro: conferir que Esc num campo, na nota ou num seletor aberto só fecha aquilo, e o segundo Esc fecha a ficha | 27 | feito (0.141.0) |
| 212 | Compositor de atividade na própria aba (campo "Nova atividade (ex.: Ligar para o cliente)", tipo, prazo com padrão amanhã, atendente, [Adicionar] desligado até ter texto), sem diálogo | Caso › Prazos e agenda: compositor no topo para anotar, remarcar a próxima ação ou lançar um compromisso; prazo processual continua pelo diálogo, com a conferência | 27 | feito (0.141.0) |
| 213 | Tipos de atividade: Tarefa, Ligação, Reunião, E-mail, Nota | Caso: tipo na próxima ação (ligar, reunião, e-mail, tarefa) com ícone na lista e na agenda; só registro, nada liga nem envia | 27 | feito (0.141.0) |
| 214 | Faixa de 4 números na aba Atendimentos (N atendimentos, avaliações, resolvidos, 1ª resposta), travessão quando falta dado | Caso › Conversas deste caso: faixa com mensagens, última resposta da equipe, avaliações e tempo da 1ª resposta | 27 | feito em parte (0.141.0): conversas, última resposta da equipe, avaliação e resolvidos; o tempo da 1ª resposta por caso fica para quando o relatório do atendimento guardar esse tempo por contato |
| 215 | Filtros de status e período na aba Atendimentos do contato | Caso › Conversas deste caso: filtro por fase do atendimento e por período, quando houver mais de uma conversa | 27 | feito (0.141.0) |
| 216 | Arquivos do contato com chips por tipo e contagem (Todos, Imagens, Documentos, Áudio, Vídeo) | Caso › Documentos: chips pelo tipo do documento previdenciário (Identidade, CNIS, CTPS, PPP, Laudos, Comprovantes, Outros) com contagem, e "Falta organizar" | 27 | feito (0.141.0) |
| 217 | Ladrilhos de 116 × 116 com miniatura, nome e data, rolagem infinita | Caso › Documentos: alternar lista ou grade de miniaturas (imagem e 1ª página do PDF), sem ler conteúdo além da miniatura | 27 | feito em parte (0.141.0): grade com miniatura das imagens (borradas até passar o mouse); PDF mostra o ícone, sem a 1ª página, porque o painel não tem leitor de PDF próprio |
| 218 | Vazio de Arquivos que ensina de onde vêm: "Fotos, áudios e documentos trocados nas conversas aparecem aqui." | Caso › Documentos vazio: dizer que o que o cliente manda pelo WhatsApp cai em "A organizar" e como pedir o que falta | 27 | feito (0.141.0) |
| 219 | Arquivo abre numa aba com a URL assinada do armazenamento, sem visor (achado: não copiar) | Caso › Documentos: abrir num visor dentro do painel (imagem e PDF), com [Baixar] e voltar; nunca expor caminho do disco | 27 | feito (0.141.0) |
| 220 | Contagens que não batem: "Todos 1" com todos os tipos em 0; "Conversas 28" na lista e "Nenhum atendimento" na aba (achado: não copiar) | Painel: toda contagem diz o que conta (dica no rótulo) e o total é a soma das partes; conferir chips de Documentos, Conversas e o funil | 27 | feito (0.141.0) |
| 221 | [Copiar telefone] ao passar o mouse na célula e na ficha | Conversas e caso: copiar o telefone do contato com um clique, só para quem pode ver o número (a equipe vê os 2 últimos dígitos) | 27 | feito (0.141.0) |
| 222 | Lista de Contatos com chips rápidos Tags e Interação (Com interação · Sem interação) ao lado de Ordenar e Colunas visíveis | Conversas › contatos: chip "Sem resposta há N dias" e chip de fase, ao lado da busca | 27 | feito (0.141.0) |
| 223 | Menu de ordenar com o nome do campo em inglês ("Ordenar por name") (achado: não copiar) | Painel: conferir que todo menu de ordenar e filtro usa o rótulo da tela, nunca o nome do campo (teste `nomes`) | 27 | feito (0.141.0) |
| 224 | [Unir]: "Unir com outro contato. Depois você escolhe, campo a campo, o que fica. Sobra um contato só." | — | 27 | não entra (caso é pasta com documentos, peças e histórico; o ADV recusa o caso parecido na criação com `adv caso novo`, e o contato do WhatsApp já é um por telefone) |
| 225 | Negócios do contato: cartão com valor, etapa, "parado há N dias", atendente e [Ver no funil] | Contato do WhatsApp com mais de um caso: lista dos casos dele com etapa, "parado há N dias" e [Abrir o caso] | 27 | feito (0.141.0) |
| 226 | Painel da atividade não modal (420, sem véu, lista visível), id na URL (`?task=`), linha aberta com barra azul à esquerda | Prazos › Agenda: prazo, compromisso e próxima ação abrem um painel lateral do item, com endereço próprio, sem tirar a lista da tela | 28 | feito (0.141.0) |
| 227 | Campos do painel em linhas de 28 (Quando, Atendente, Tipo, Contato com [↗] e [×]), Negócio em caixa tracejada "Associar a um negócio" e Descrição | Painel do item: Quando, Responsável, Tipo, Caso (com [Abrir o caso]) e Observação; editar pela lista fechada (`item_editar`) | 28 | feito (0.141.0) |
| 228 | Rodapé do painel: [Excluir] em texto vermelho à esquerda, [Reagendar ▾] e [Concluir] à direita | Painel do item: [Cumprido] (prazo, com quem e quando), [Remarcar ▾] e [Excluir] (vai à lixeira); prazo processual só remarca com nova conferência | 28 | feito (0.141.0) |
| 229 | [Reagendar ▾] com atalhos e a data ao lado: Hoje, Amanhã, Próxima segunda, Em uma semana | Remarcar a próxima ação e o compromisso: atalhos com a data ao lado antes do calendário (não vale para prazo processual) | 28 | feito (0.141.0) |
| 230 | "Quando" em popover: calendário, interruptor Dia inteiro e [Cancelar] [Aplicar]; nada muda antes de Aplicar | Compromisso: data, hora e "dia inteiro" num popover com [Aplicar], no painel do item e no diálogo de agenda | 28 | feito (0.141.0) |
| 231 | Lista abre filtrada em "só as minhas" (pessoa logada marcada), com o número de filtros no botão | Prazos › Agenda: a equipe abre em "Meus", a advogada em "Todos"; o botão de filtro mostra quantos estão ligados | 28 | feito (0.141.0) |
| 232 | Período na URL (`?from&to`), seletor que fica aberto marcando o intervalo, "Voltar para hoje" no pé | Prazos › Agenda: período e visão (Lista, Semana, Mês) na URL, para voltar e compartilhar o mesmo recorte; "Voltar para hoje" | 28 | feito (0.141.0) |
| 233 | Linha da atividade com data relativa ("amanhã") e avatar do responsável à direita; botão invisível "Abrir …" cobre a linha | Prazos › Agenda (Lista): data relativa ("amanhã", "em 3 dias", "venceu ontem") com a data na dica, avatar do responsável, linha inteira abre | 28 | feito (0.141.0) |
| 234 | Semana com horas, coluna de hoje tingida, número de hoje num círculo e linha do "agora" com a hora numa pílula vermelha | Prazos › Agenda › Semana: grade de horas para compromissos (perícia, audiência, atendimento), hoje destacado e linha do agora | 28 | feito (0.141.0) |
| 235 | Atividade de dia inteiro vira bloco de 0h a 24h na Semana, título fora da vista (achado: não copiar) | Semana do ADV: faixa "dia inteiro" no topo para prazos e próximas ações sem hora | 28 | feito (0.141.0) |
| 236 | Quadro "Avisos" flutuante cobre o rodapé do painel lateral (achado: não copiar) | Painel: aviso flutuante e toasts nunca cobrem os botões de rodapé de painel ou diálogo (sobem ou se deslocam) | 28 | feito (0.141.0) |
| 237 | Setas do calendário com nome em inglês ("Go to the Previous Month") (achado: não copiar) | Painel: rótulos acessíveis em português em todo calendário e seletor de data, conferido no teste | 28 | feito (0.141.0) |
| 238 | Subtítulo da página muda com a visão (Lista: "agrupado por urgência"; Grade: "compromissos, prazos e atividades") | Prazos › Agenda: subtítulo que diz o que a visão mostra (Lista: o que vence, por urgência; Semana e Mês: o calendário) | 28 | feito (0.141.0) |
| 239 | Mensagens seguidas do mesmo lado em grupo: 4 px dentro do grupo, 16 entre grupos | Conversas: agrupar mensagens seguidas do mesmo remetente (hoje são 10 px entre todas) | 29 | feito (0.141.0) |
| 240 | Canto de 8 px onde o grupo continua (primeiro: o de cima do lado; meio: os dois; último: o de baixo), 18 nos outros | Conversas: cantos do balão pela posição no grupo, no lugar do canto de 6 em todos | 29 | feito (0.141.0) |
| 241 | Balão com largura máxima de 480 (cerca de 60% da coluna) | Conversas: largura de leitura do balão (hoje `min(520px, 82%)`, linhas longas em tela larga) | 29 | feito (0.141.0) |
| 242 | Texto do balão em 13 px com altura da linha 21 (1,625) | Conversas: altura da linha 1,6 no balão (hoje 14/20,3) | 29 | feito (0.141.0) |
| 243 | Avatar de 24 do remetente ao lado do balão; agente de IA com avatar quadrado de raio 8 | Conversas: avatar do cliente ou da pessoa no último balão do grupo; a assistente com avatar quadrado, no lugar do robô fora do balão | 29 | feito (0.141.0) |
| 244 | Hora completa ao passar o mouse na mensagem (`message-hover-time`), meta em 11/15 | Conversas: dia e hora completos na dica da hora; meta em 11 px | 29 | feito (0.141.0) |
| 245 | Botão [Ir para a última] de 40 × 40 quando a conversa está rolada para cima; conversa abre no fim | Conversas: [Ir para a última] com contagem de novas, e a conversa abre na última mensagem | 29 | feito (0.141.0) |
| 246 | 👍 👎 sob a mensagem do agente de IA (`ai-message-feedback`) | Conversas: [Útil] [Não útil] nas mensagens da assistente do WhatsApp (só a equipe vê), guardado para rever roteiros e critérios | 29 | feito (0.141.0) |
| 247 | Campo do compositor de 44 que cresce com o texto, sem alça | Conversas: compositor começa com 44 e cresce até um teto (hoje 64 no mínimo, com alça de redimensionar) | 29 | feito (0.141.0) |
| 248 | Contador de caracteres perto do limite (4.096) | Conversas: contador quando a resposta passa de 3.500 caracteres, e [Enviar…] desligado acima do limite do WhatsApp | 29 | feito (0.141.0) |
| 249 | "Enviando de <número>" (seletor de conexão) no compositor | Conversas: "Sai pelo <canal>" só para leitura (a resposta sai pelo canal de entrada; regra dos canais) | 29 | feito (0.141.0) |
| 250 | Cabeçalho da conversa de 44 com nome 13/600; item da lista de 80 com hora 11; títulos de seção do painel 10/600 e linhas de 12 px | Conversas: acabamentos de medida (hoje 52 e 15/600, 86 e 12, 12/600 e 13) | 29 | feito (0.141.0) |
| 251 | [Intervenção pontual]: mandar uma mensagem sem assumir a conversa | — | 29 | não entra (a equipe responde só em conversa assumida: `referencias/whatsapp.md`, envio pela equipe) |
| 252 | Um número só de passos feitos (achado do ADV: o menu diz "9 de 13 feitos" e a página "4 de 13") | Início › Primeiros passos: contar igual no menu, no sino e na página; o passo "ainda não conferido" (`feito: null`) aparece como "a conferir", nunca como feito | 30 | feito (0.142.0) |
| 253 | Linha do passo de 61: ícone de 32 com a marca sobreposta, título e descrição numa coluna larga, selo à direita e ação do tamanho do texto | Primeiros passos: trocar a grade dos Ajustes (220 · 328 · 361, texto em 4 a 6 linhas e botão de 361) por uma linha própria | 30 | feito (0.142.0) |
| 254 | Passo feito esmaecido e riscado, com a ação só ao passar o mouse; o próximo com barra azul à esquerda e fundo azul claro | Primeiros passos: o que falta salta à vista; o cartão "Próximo passo recomendado" deixa de repetir o passo | 30 | feito (0.142.0) |
| 255 | Faixa verde "Sua conta está configurada" quando os obrigatórios estão feitos | Primeiros passos: faixa "Escritório pronto" no lugar do cartão de progresso; a página continua no menu de ajuda | 30 | feito (0.142.0) |
| 256 | Passo opcional com selo "Opcional", fora do "tudo pronto" | Primeiros passos: WhatsApp oficial dos anúncios e os outros opcionais com selo "Opcional" e fora da conta dos obrigatórios | 30 | feito (0.142.0) |
| 257 | Endereço da Início sempre existe | `#/inicio` (e `#/escritorio`) abre a Início › Hoje em vez de "Página não encontrada" | 30 | feito (0.142.0) |
| 258 | Coluna "Quero ajuda" na Início (assistente, tutoriais, documentação, suporte) | Início: bloco "Ajuda" com Pergunte à Lia, Como funciona, Glossário, Atalhos de teclado e Fazer o tour | 30 | feito (0.142.0) |
| 259 | Tour guiado de 5 passos: holofote de raio 10 no item do trilho que desliza (0,5 s), cartão de 352 com ilustração, "Passo N de 5", barras de progresso, Voltar/Continuar, × | Painel: tour do ADV (Conversas, Casos, Prazos, Aprovações, Lia), só no navegador, sem gravar nada; guarda que já viu no navegador | 30 | feito (0.142.0) |
| 260 | Teclado no tour: foco no cartão, ← → trocam o passo, Esc sai | Tour do ADV: o mesmo, com `role="dialog"`, `aria-live` no texto do passo e o foco preso no cartão | 30 | feito (0.142.0) |
| 261 | O tour abre uma conversa real no passo 1 (achado: não copiar) | Tour do ADV: mostra a seção sem abrir conversa, caso ou aprovação (abrir conversa pode marcá-la como lida) | 30 | feito (0.142.0) |
| 262 | Ao sair do tour, a pessoa fica na última página e o foco vai para o trilho (achado: não copiar) | Tour do ADV: ao sair, volta para a tela de onde saiu e o foco para o botão que abriu | 30 | feito (0.142.0) |
| 263 | [Fazer o tour pela plataforma] no cabeçalho da Início | Início e menu [?]: "Fazer o tour"; na primeira entrada da pessoa, um convite discreto (nunca abre sozinho) | 30 | feito (0.142.0) |
| 264 | Tutoriais em vídeo (diálogo com player e lista "na ordem dos seus próximos passos") | — | 30 | não entra (o painel não carrega conteúdo de fora: CSP `default-src 'none'`; o plugin não tem vídeos) |
| 265 | Baixar o app (iPhone e Android) | — | 30 | não entra (o painel é web, no computador do escritório; sem app) |
| 266 | Trilha ao vivo (aulas do fornecedor) com chip no cabeçalho | — | 30 | não entra (serviço do fornecedor, sem equivalente no ADV) |
| 267 | Página de Notificações em coluna de leitura de 640, centrada | Notificações: largura máxima de leitura (hoje ocupa toda a área de conteúdo) | 30 | feito (0.142.0) |
| 268 | Grupos por período ("Esta semana", "Novembro de 2026") na página e no sino | Notificações: os mesmos grupos na página (hoje só o sino tem "Hoje") | 30 | feito (0.142.0) |
| 269 | Tempo relativo curto à direita ("3d", "1sem") | Notificações: "há 2 h", "ontem", "3 d" à direita, com data e hora completas na dica (hoje "07/12/2026 14:20" sob o título) | 30 | feito (0.142.0) |
| 270 | O rótulo do item diz o estado ("… Lida.") | Notificações e sino: `aria-label` com a frase e "lida" ou "não lida" | 30 | feito (0.142.0) |
| 271 | O agente percebe que conversa com outro robô (resposta automática repetida), para e passa a conversa para a fila, com aviso | WhatsApp (serviço B): guarda contra laço com outra automação (mensagens do outro lado iguais ou automáticas seguidas): a assistente para, a conversa vai para uma pessoa e o sino avisa; regra em `regras.mjs` = `referencias/whatsapp.md`, com teste | 30 | feito (0.142.0) |
| 272 | Mensagens agendadas em abas Mensagens · Desempenho, com a aba no endereço (`?vista=`) e o subtítulo da página por aba | Conversas › Agendadas: abas Fila · Desempenho (`?vista=` no endereço); hoje o desempenho e a fila dividem a mesma tela | 31 | feito (0.142.0) |
| 273 | Frase do período ("Envios e respostas dos últimos 30 dias. Em andamento é agora.") ao lado de 7 · 30 · 90 dias | Agendadas › Desempenho: dizer o que o período cobre (enviadas no período; a fila é a de agora) | 31 | feito (0.142.0) |
| 274 | Filtros Só as minhas · Atendente · Canal acima da tabela | Agendadas: "Só as minhas" (quem agendou) e Canal, com a contagem de filtros ligados | 31 | feito (0.142.0) |
| 275 | Coluna Canal (e Conexão) na tabela das agendadas | Agendadas: coluna "Sai pelo" com o canal de saída (o de entrada da conversa) | 31 | feito (0.142.0) |
| 276 | Vazio com o cabeçalho da tabela e linhas tracejadas esmaecidas por trás do texto | Listas vazias (Agendadas, Contatos, Documentos › Todos): o cabeçalho fica e a prévia esmaecida mostra a forma, sem perder o texto que explica de onde os itens vêm | 31 | feito (0.142.0) |
| 277 | Tabela vazia com rolagem horizontal e a última coluna fora da vista em 1440 (achado: não copiar) | Agendadas e as outras tabelas do painel: cabem em 1280 sem rolagem; mensagem longa trunca com dica | 31 | feito (0.142.0) |
| 278 | Coluna do Kanban de 280 e cartão de 240 | Casos › Kanban: coluna de 280 (hoje 248) e cartão de 264 | 31 | feito (0.142.0) |
| 279 | Coluna da altura da janela, corpo com rolagem própria e rodapé sempre no pé | Kanban: colunas da altura da janela em todos os blocos, rodapés alinhados (hoje 503 e 436, conforme o bloco) | 31 | feito (0.142.0) |
| 280 | Cartão de altura fixa, sempre 4 linhas | Kanban: benefício · fase numa linha truncada (todo na dica), ação numa linha com a data ao lado, pé com tempo e avatar; altura igual (hoje 130 a 164) | 31 | feito (0.142.0) |
| 281 | Botão da conversa (24 × 24) na primeira linha do cartão | Kanban: abrir a conversa do WhatsApp pelo cartão quando o caso tem conversa (só abre, nada envia) | 31 | feito (0.142.0) |
| 282 | Cabeçalho da coluna com "N · X%" e nome 13/600 | Kanban: "N · X%" (parte dos casos ativos) e nome 13/600 (hoje 15/600 e só N) | 31 | feito (0.142.0) |
| 283 | Cartão de indicador do relatório 204 × 114, raio 14, valor 24/600 | Casos › Relatório: cartões com raio 14 e valor 24/600 (hoje raio 10, 28/650 e 131 de altura) | 31 | feito (0.142.0) |
| 284 | Funil cabe na largura (achado do ADV: 7 das 13 colunas com 0 e rolagem horizontal) | Relatório › Funil: as etapas seguidas com 0 no fim viram uma coluna "+N etapas sem casos", que abre ao clicar | 31 | feito (0.142.0) |
| 285 | Bugs e Enviar sugestão no menu da conta | Menu da conta: "Relatar um problema" copia para a área de transferência a versão, a tela, o navegador e os últimos erros do painel (sem dado de cliente nem conteúdo de caso); nada sai do computador | 31 | feito (0.142.0) |
| 286 | Documentação, tutoriais e suporte no menu da conta | Menu da conta: grupo Ajuda com Como funciona, Atalhos de teclado e Fazer o tour (item 259) | 31 | feito (0.142.0) |
| 287 | Navegação do celular que sempre funciona (achado do 25: no LíderHub em 390 o menu não abre) | Celular: barra de baixo com 5 itens fixos (Início, Conversas, Casos, Prazos, Aprovações) e [Mais] com o resto; hoje 8 itens rolam de lado e os nomes das bordas aparecem cortados | 32 | feito (0.142.0) |
| 288 | — (achado do ADV) | Casos no celular: [+ Novo caso] não cobre o texto da barra; a barra vira uma linha com título, visões e [+] | 32 | feito (0.142.0) |
| 289 | Cabeçalho da conversa de 44 numa linha | Conversa no celular: cabeçalho numa linha (voltar, avatar, nome, fase) com [⋯] para Caso, Etapa, Buscar e os painéis; hoje 3 linhas, cerca de 140 de altura | 32 | feito (0.142.0) |
| 290 | — (achado do ADV) | Celular (`pointer: coarse`): alvo de toque de 40 nas ações da mensagem (hoje 22), em [Útil] [Não útil] (24) e nos chips (28) | 32 | feito (0.142.0) |
| 291 | — (achado do ADV) | Agenda no celular: data relativa e título na mesma linha, avatar no fim; hoje a data fica sozinha na 1ª linha e cada item tem cerca de 70 de altura | 32 | feito (0.142.0) |
| 292 | — (achado do ADV) | Agenda no celular: chips de tipo numa faixa que rola, e De quem, visões e [+] numa linha só (hoje 3 linhas de barra) | 32 | feito (0.142.0) |
| 293 | — (achado do ADV) | Faixas que rolam de lado (régua das etapas e abas da ficha, abas do Marketing, sub-abas das seções): sem barra de rolagem à vista, com esmaecido na borda que indica que tem mais | 32 | feito (0.142.0) |
| 294 | Linha de meta do cabeçalho em uma linha | Ficha do caso no celular: meta em uma linha (benefício · há N dias); o resto na dica | 32 | feito (0.142.0) |
| 295 | — (achado do ADV) | Notificações no celular: título "Notificações" no topo e sem as abas da Início (hoje diz "Início" e mostra Hoje, Como funciona, Primeiros passos) | 32 | feito (0.142.0) |
| 296 | — (achado do ADV) | Diálogos que mostram "O que o painel roda": no celular, o comando recolhido em [Ver o comando] | 32 | feito (0.142.0) |
| 297 | Coluna Canal na lista de Contatos | Conversas › Contatos: coluna Canal (por qual número do escritório a pessoa escreveu), com o nome do canal | 33 | feito (0.142.0) |
| 298 | Colunas visíveis na lista de Contatos (gaveta com Restaurar padrão) | Contatos: o mesmo [Colunas visíveis] da Lista de casos, guardado no navegador | 33 | feito (0.142.0) |
| 299 | Colunas Conversas (quantas) e Criado em na lista de Contatos | Contatos: colunas opcionais "Conversas" (quantos atendimentos) e "Primeiro contato" (data), escondidas por padrão | 33 | feito (0.142.0) |
| 300 | Linha da tabela de 37 | Contatos: linha de 37 a 40 (hoje 45), como nas outras tabelas | 33 | feito (0.142.0) |
| 301 | — (achado do ADV) | Contatos: a tabela cabe na moldura em 1440 (hoje passa 8 px, aparece a rolagem e a coluna Abrir fica cortada); a coluna Abrir fica fixa à direita | 33 | feito (0.142.0) |
| 302 | Linha focável que abre com Enter | Contatos: cursor de clique na linha (hoje a mãozinha de arrastar, `grab`, numa linha que não arrasta) | 33 | feito (0.142.0) |
| 303 | — (achado do ADV) | Contatos e lista de conversas: quando a última mensagem é mídia, dizer "[áudio]", "[foto]", "[documento]"; nunca a hora com um ponto solto ("08:32 ·") | 33 | feito (0.142.0) |
| 304 | — (achado do ADV) | Documentos › Faltando: tirar a borda tracejada que atravessa as células de "O que falta" (parece uma caixa quebrada); separador igual ao das outras linhas | 33 | feito (0.142.0) |
| 305 | [Adicionar contato] na lista de Contatos | — | 33 | não entra (o contato nasce pela conversa do WhatsApp, um por telefone; o caso nasce em [Novo caso]) |
| 306 | — (achado do ADV) | Ajustes: com uma mudança pendente, duas tentativas de sair abriam dois "Descartar alterações?" empilhados (o de baixo coberto, os dois com `id="dlg-t"`); um aviso por vez e ids únicos | 34 | feito (0.143.0) |
| 307 | — (achado do ADV) | Diálogo aberto (ex.: Novo compromisso) fecha quando o endereço muda (Voltar, sino, link); se tiver mudança, pergunta antes | 34 | feito (0.143.0) |
| 308 | — (achado do ADV) | Celular: o interruptor não vira círculo (hoje 36 × 36, sem a bolinha, por causa da altura mínima de toque); fica 44 × 26 com a área de toque por fora | 34 | feito (0.143.0) |
| 309 | — (achado do ADV) | Integrações › Comunicação: os dois [Como configurar] iguais lado a lado viram "Como configurar a Meta" e "Como configurar a Evolution" | 34 | feito (0.143.0) |
| 310 | Erro junto do campo, borda vermelha | Painéis de ajuste e diálogos: campo obrigatório vazio mostra a mensagem em português embaixo do campo, borda de erro, `aria-invalid` e `aria-describedby` (hoje só a dica nativa "Preencha este campo.") | 34 | feito (0.143.0) |
| 311 | Aviso do navegador ao sair com mudança não salva ("Tudo é salvo de uma vez") | Ajustes (Alertas, Metas e painéis abertos): aviso ao fechar a aba ou recarregar com mudança pendente, como já fazem Modelos e Marketing | 34 | feito (0.143.0) |
| 312 | — (achado do ADV) | Sobre o painel: a versão do servidor e a da tela lado a lado; quando diferem, "O painel foi atualizado: religue o servidor" (hoje mostra 0.141.0 com a tela já na 0.142.0) | 34 | feito (0.143.0) |
| 313 | Largura única nas páginas de configuração (801) | Ajustes: uma largura só para todas as páginas (hoje 772 em seis e 781 em quatro) | 34 | feito (0.143.0) |
| 314 | [Docs] no topo de toda página de configuração | Ajustes: [Ajuda] no topo de todas as páginas, abrindo "Sobre esta tela" com o que a página faz e quem pode mudar | 34 | feito (0.143.0) |
| 315 | — (achado do ADV) | Ajustes: [Mostrar comandos] só para a advogada e nunca no celular (não há terminal no celular) | 34 | feito (0.143.0) |
| 316 | Página de configuração dividida em abas com endereço próprio (Mensagens rápidas | Motivos de fechamento | Avaliação) | Ajustes › Atendimento (WhatsApp), hoje 3.175 px com 12 blocos, em abas na URL (`?aba=`): Assistente (situação, escritório, horário, consultas), Roteiros e propostas, Avisos e avaliação, Contrato, Testar | 34 | feito (0.143.0) |
| 317 | Integrações | Aplicativos | Credenciais da API em abas | Ajustes › Integrações e chaves (2.823 px) em abas na URL: Serviços e Chaves | 34 | feito (0.143.0) |
| 318 | Busca "Buscar integrações…" | Integrações: busca que filtra os cartões pelo nome e pela categoria | 34 | feito (0.143.0) |
| 319 | Cartões de integração em duas colunas | Integrações: cartões em duas colunas em todas as categorias (hoje só o Jurídico) | 34 | feito (0.143.0) |
| 320 | Cartão com logotipo, uma linha e [Conectar] | Integrações: o cartão mostra o selo ("Falta 1 chave", "Ligado") e um botão; o bloco bege "Falta conectar: …" sai do cartão (hoje repete o que a lista de chaves já diz) | 34 | feito (0.143.0) |
| 321 | [Conectar canal] abre painel de 672 com as opções explicadas | Integrações: [Conectar] abre um painel lateral do serviço com os passos, as chaves dele com o estado, [Testar conexão] e o link Como configurar | 34 | feito (0.143.0) |
| 322 | — (achado do ADV) | Chaves com nome legível na frente ("Token do WhatsApp (Meta)", "Chave do Claude") e o nome técnico (`WHATSAPP_TOKEN`) na dica e no terminal; vale para os avisos do Atendimento | 34 | feito (0.143.0) |
| 323 | Canais em tabela: Nome, Tipo, Número com copiar, Status, ⋯, filtro de status | Ajustes › Atendimento: canais do WhatsApp em tabela (nome, função, tipo oficial ou não oficial, número com copiar, situação) no lugar do cartão em Integrações | 34 | feito (0.143.0) |
| 324 | Motivos de fechamento em tabela com Categoria | Ajustes › Atendimento: os motivos de fechamento e as categorias à vista, só leitura (lista fechada de `MOTIVOS_FECHAMENTO`) | 34 | feito (0.143.0) |
| 325 | "Prévia · como o cliente recebe" com o texto e as estrelas, mesmo desligada | Avaliação do atendimento: a prévia mostra a mensagem e as estrelas mesmo com a pesquisa desligada, com o rótulo "Prévia · como o cliente recebe" | 34 | feito (0.143.0) |
| 326 | Mensagens rápidas dentro das configurações do atendimento | Ajustes › Atendimento: link "Mensagens prontas" (que moram em Conversas) | 34 | feito (0.143.0) |
| 327 | "Último acesso: ontem" nos aparelhos | Minha conta › Aparelhos: "último uso há 2 h", "ontem" (data completa na dica), no lugar de "entrou 07/12/2026 14:30 · último uso 15:44" | 34 | feito (0.143.0) |
| 328 | [Sair dos outros aparelhos] no cabeçalho da seção, [Desconectar] por linha, sem botão no aparelho atual | Minha conta › Aparelhos: o aparelho atual só com o selo; [Desconectar] nos outros; [Sair dos outros aparelhos] no cabeçalho da seção | 34 | feito (0.143.0) |
| 329 | Dois cartões de prévia (Borrar / Não borrar) | Minha conta › Privacidade: "Borrar imagens sensíveis" com dois cartões de prévia para escolher, no lugar do interruptor sozinho | 34 | feito (0.143.0) |
| 330 | Cargo como selo com bolinha de cor | Pessoas e papéis: papel como selo com bolinha (Advogada e Equipe), igual em toda parte | 34 | feito (0.143.0) |
| 331 | [Gerenciar acesso] abre painel de 448 com cargo, permissões, detalhes e [Remover] no rodapé | Pessoas e papéis: painel lateral da pessoa com papel, duas etapas, aparelhos abertos, desde quando e último acesso, e [Remover] no rodapé | 34 | feito (0.143.0) |
| 332 | Ação visível na linha ([Gerenciar acesso]) | Pessoas e papéis: botão [Gerenciar] visível na linha, não só no ⋯ | 34 | feito (0.143.0) |
| 333 | Filtro Situação (Ativos) na lista de membros | Pessoas e papéis: desativar o acesso sem apagar a pessoa (o nome continua no histórico); filtro Ativas, Desativadas e Todas; só a advogada | 34 | feito (0.143.0) |
| 334 | — (achado do ADV) | Pessoas e papéis: coluna "Último acesso" (relativo, com a data na dica) | 34 | feito (0.143.0) |
| 335 | — (achado do ADV) | Pessoas e papéis no celular: lista de cartões (nome, login, papel, situação) no lugar da tabela que rola de lado | 34 | feito (0.143.0) |
| 336 | — (achado do ADV) | Pessoas e papéis: o bloco "Pelo terminal" só aparece com [Mostrar comandos] | 34 | feito (0.143.0) |
| 337 | — (achado do ADV) | Escritório: "Equipe" (nomes para escolher responsável) e Pessoas e papéis não são duas listas soltas: cada nome diz se entra no painel e há link para Pessoas | 34 | feito (0.143.0) |
| 338 | — (achado do ADV) | Escritório › Dados do escritório: "N de 9 preenchidos" no título e as linhas vazias recolhidas em "Mostrar os N vazios" | 34 | feito (0.143.0) |
| 339 | [Copiar pedido] com texto em cada pedido | Ajustes › MCP: [Copiar pedido] com texto e "Copiado" por 2 s (hoje só o ícone) | 34 | feito (0.143.0) |
| 340 | Consumo por onde: Agente de IA, Mike, IA no atendimento, Automações, Testes | Gestão › Uso de IA: chamadas por onde (Lia, atendente do WhatsApp, pedidos da equipe, automações, testes), além de por modelo | 34 | feito (0.143.0) |
| 341 | Período do consumo escolhível | Gestão › Uso de IA: período 7, 30 ou 90 dias na URL (hoje fixo em 90) | 34 | feito (0.143.0) |
| 342 | Clique no contrato abre painel de 560 na própria lista | Documentos › Contratos: a linha abre um painel lateral do contrato com o id na URL (situação, quem assina, histórico, PDFs) sem sair para a ficha do caso; [Abrir o caso] no painel | 34 | feito (0.143.0) |
| 343 | Filtro Período (Hoje, 7 e 30 dias, Este mês, Mês passado, calendário) | Documentos › Contratos: filtro de período (gerado, enviado ou assinado) | 34 | feito (0.143.0) |
| 344 | Colunas Contrato · Contato · Status · Modelo · …, sem rolagem | Documentos › Contratos: a tabela cabe em 1152 (hoje rola de lado), com Modelo em coluna própria | 34 | feito (0.143.0) |
| 345 | Quem assina com "Ainda não abriu" e até quando o link vale | Contratos: estado de cada signatário e validade do link, quando o retorno do ZapSign trouxer | 34 | feito (0.143.0) |
| 346 | Histórico do contrato no painel | Contratos: histórico (pacote gerado, aprovado, enviado, assinado) a partir do `historico.jsonl` do caso | 34 | feito (0.143.0) |
| 347 | PDF assinado e PDF original no painel | Contratos: baixar o PDF original e o assinado pelo painel do contrato | 34 | feito (0.143.0) |
| 348 | Filtro Assinador | Documentos › Contratos: filtro Ambiente (sandbox ou produção) | 34 | feito (0.143.0) |
| 349 | Filtro Status com as opções | Documentos › Contratos: cada situação do filtro com a contagem ("Assinado 13") | 34 | feito (0.143.0) |
| 350 | Cartão da mensagem rápida com o texto limpo | Conversas › Mensagens prontas: a prévia do cartão com o Markdown já formatado (sem `**` nem crases) e as variáveis como fichas ("nome do cliente") | 34 | feito (0.143.0) |
| 351 | — (achado do ADV) | Mensagens prontas: sem comando de terminal na descrição (`adv agenda avisado --quando 7d|1d`); no lugar, o que fazer no painel | 34 | feito (0.143.0) |
| 352 | ⋯ por cartão de mensagem rápida | Mensagens prontas: ⋯ por cartão com Copiar o texto e Ver inteira | 34 | feito (0.143.0) |
| 353 | — (achado do ADV) | Metas e limites: o rótulo "Com quem fica a bola" igual no celular (hoje "Bola") | 34 | feito (0.143.0) |
| 354 | Selo de pendência na navegação das configurações | Coluna de Ajustes: selo nas páginas com algo a resolver (Integrações com chaves faltando, Atendimento com o servidor desligado) | 34 | feito (0.143.0) |
| 355 | — (achado do ADV) | Integrações: [Testar conexão] mostra o resultado no próprio cartão (ok, ou o erro em português) e a hora do teste | 34 | feito (0.143.0) |
| 356 | Pipeline com etapas editáveis (nome, ícone, cor, ordem) | — | 34 | não entra (as 14 etapas são fonte única (`ETAPAS`)) |
| 357 | Serviços com preço e SKU | — | 34 | não entra (os benefícios são lista fechada (`BENEFICIOS`); honorários vão na proposta) |
| 358 | Origem do lead editável | — | 34 | não entra (a origem do caso é campo do cadastro, sem lista própria a manter) |
| 359 | Campos personalizados (0 de 20, Contato e Negócio) | — | 34 | não entra (os campos são lista fechada (`CAMPOS_*`)) |
| 360 | Tags do contato | — | 34 | não entra (o ADV classifica por etapa, benefício e fase) |
| 361 | "Ver telefone dos contatos" por pessoa | — | 34 | não entra (a regra é única: a equipe vê os 2 últimos dígitos (LGPD, decisão de 03/12/2026)) |
| 362 | Times (Atendimento, Financeiro, Suporte) | — | 34 | não entra (o painel tem dois papéis; as frentes são da equipe de IA) |
| 363 | Notificação por e-mail | — | 34 | não entra (o painel não manda e-mail) |
| 364 | Plano, cobrança, créditos e recarga automática | — | 34 | não entra (o ADV não vende créditos; o gasto aparece no Uso de IA) |
| 365 | Credenciais da API e Aplicativos dentro do atendimento | — | 34 | não entra (o ADV não tem API de escrita nem apps de terceiros no painel) |
| 366 | Sair da organização e workspaces | — | 34 | não entra (um escritório por instalação) |
