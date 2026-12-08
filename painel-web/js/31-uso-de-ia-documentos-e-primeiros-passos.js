  // ---------- Uso de IA (item 58, LíderHub: Créditos › Consumo) ----------
  /** Item 340 (LíderHub: consumo por onde): de onde veio cada execução do executor do painel. */
  const ORIGEM_USO = [['lia', 'Lia (assistente do painel)', 'sparkles'], ['conversa', 'Conversas com especialistas', 'message-square'], ['pedido', 'Pedidos da equipe', 'clipboard-list'],
    ['automacao', 'Automações', 'repeat'], ['marketing', 'Equipe de marketing', 'megaphone']];
  const origemDoUso = (x) => (x.tipo === 'pedido' && x.origem === 'automacao' ? 'automacao' : x.tipo);
  /**
   * Gestão › Uso de IA (itens 340 e 341, 0.143.0): período de 7, 30 ou 90 dias na URL (`?periodo=`), chamadas dos agentes
   * nos casos por modelo e, do executor do painel, por onde (Lia, conversas, pedidos, automações, marketing) com o gasto.
   */
  function telaUsoIA() {
    const ia = D.producao?.ia;
    const p = Number((location.hash.match(/[?&]periodo=(7|30|90)\b/) || [])[1] || 30);
    const desdeP = somaDias(HOJE, -p);
    const periodos = el('div', { slot: 'filter-pills', role: 'group', 'aria-label': 'Período' }, [7, 30, 90].map((n) =>
      el('button', { type: 'button', slot: 'filter-pill', 'aria-pressed': String(p === n), on: { click: () => { location.hash = `#/escritorio/ia${n === 30 ? '' : `?periodo=${n}`}`; } } }, `${n} dias`)));
    const barra = el('div', { slot: 'toolbar' }, el('h1', { text: 'Uso de IA' }), el('span', { class: 'espaco' }), periodos);
    carregarExecucoes();
    const regs = (ia?.registros || []).filter(([em]) => em >= desdeP);
    const porModelo = ia?.registros ? regs.reduce((o, [, m]) => ({ ...o, [m]: (o[m] || 0) + 1 }), {}) : (ia?.por_modelo || {});
    const total = ia?.registros ? regs.length : (ia?.total || 0);
    const pctOpus = total ? Math.round(((porModelo.opus || 0) / total) * 100) : null;
    const mods = Object.entries(porModelo).sort((a, b) => b[1] - a[1]);
    const max = Math.max(1, ...mods.map(([, n]) => n));
    const execs = (E.execTodas || []).filter((x) => String(x.criada_em || '').slice(0, 10) >= desdeP);
    const porOrigem = ORIGEM_USO.map(([k, t, ic]) => { const l = execs.filter((x) => origemDoUso(x) === k); return { k, t, ic, n: l.length, usd: l.reduce((s2, x) => s2 + (Number(x.custo_usd) || 0), 0) }; });
    const maxO = Math.max(1, ...porOrigem.map((o) => o.n));
    const gasto = porOrigem.reduce((s2, o) => s2 + o.usd, 0);
    if (!total && !execs.length && !(MODO_API && E.execTodas === undefined)) return [barra, vazio(MODO_API ? `Sem uso de IA registrado nos últimos ${p} dias.` : 'A demonstração estática não traz o uso de IA.')];
    return [barra, el('div', { slot: 'report-corpo' },
      el('div', { slot: 'report-stat-row' },
        cartaoNumero({ ic: 'cpu', rotulo: 'Chamadas nos casos', valor: total, apoio: `últimos ${p} dias`, texto: 'Quantas vezes um agente da equipe do adv foi chamado num caso (cada agente registra a chamada).' }),
        cartaoNumero({ ic: 'percent', rotulo: 'No modelo maior', valor: pctOpus == null ? null : `${pctOpus}%`, apoio: 'opus (julgamento jurídico)', semDado: 'nenhuma chamada registrada', estado: pctOpus > 60 ? 'pendente' : null, texto: 'Parte das chamadas que usou o modelo maior. O roteamento reserva o opus para o julgamento jurídico.' }),
        cartaoNumero({ ic: 'play', rotulo: 'Execuções do painel', valor: MODO_API ? execs.length : null, apoio: gasto ? `${usd(gasto)} no período` : 'sem gasto registrado', semDado: 'só no servidor', texto: 'O que o executor do painel rodou (Lia, conversas, pedidos, automações e marketing) e o custo informado.' })),
      el('div', { slot: 'report-chart-row' },
        el('section', { slot: 'report-chart-card' }, el('div', { slot: 'report-card-cabecalho' }, el('span', { slot: 'report-stat-icone' }, icone('route')), el('h2', { text: 'Por onde' })),
          MODO_API ? porOrigem.map((o) => el('div', { slot: 'report-barra', 'data-valor': true, title: o.usd ? `${usd(o.usd)}` : null }, el('span', { class: 'linha', style: 'gap:6px' }, icone(o.ic), o.t), el('i', { style: `width:${(o.n / maxO) * 100}%` }), el('span', { text: o.usd ? `${o.n} · ${usd(o.usd)}` : String(o.n) })))
            : el('p', { class: 'suave', text: 'No servidor do escritório, mostra o que rodou pela Lia, pelas conversas, pelos pedidos, pelas automações e pelo marketing.' }),
          el('p', { class: 'peq suave', text: 'O atendente do WhatsApp roda no serviço do WhatsApp e aparece em Gestão › Atendimento.' }),
          MODO_API && EXECUTOR?.ligado ? el('p', { class: 'peq suave', text: EXECUTOR.teto_dia_usd ? `Hoje: ${usd(EXECUTOR.gasto_dia_usd)} de um teto de ${usd(EXECUTOR.teto_dia_usd)}.` : `Hoje: ${usd(EXECUTOR.gasto_dia_usd)} (sem teto).` }) : null),
        MODO_API ? el('section', { slot: 'report-chart-card' }, el('div', { slot: 'report-card-cabecalho' }, el('span', { slot: 'report-stat-icone' }, icone('cpu')), el('h2', { text: 'Quem respondeu' })),
          [['cli', 'Claude CLI'], ['api', 'API (gasta crédito)']].map(([k, t]) => { const l = execs.filter((x) => x.caminho === k); const v = l.reduce((s2, x) => s2 + (Number(x.custo_usd) || 0), 0);
            return el('div', { slot: 'report-barra', 'data-valor': true }, el('span', { text: t }), el('i', { style: `width:${(l.length / Math.max(1, execs.length)) * 100}%` }), el('span', { text: v ? `${l.length} · ${usd(v)}` : String(l.length) })); }),
          el('p', { class: 'peq suave', text: 'Na API, o valor é cobrado do crédito. No Claude CLI com assinatura, é só uma estimativa.' })) : null,
        el('section', { slot: 'report-chart-card' }, el('div', { slot: 'report-card-cabecalho' }, el('span', { slot: 'report-stat-icone' }, icone('chart-column')), el('h2', { text: 'Por modelo (nos casos)' })),
          mods.length ? mods.map(([m, n]) => el('div', { slot: 'report-barra' }, el('span', { text: m }), el('i', { style: `width:${(n / max) * 100}%` }), el('span', { text: String(n) }))) : el('p', { class: 'suave', text: 'Nada registrado no período.' }))),
      el('p', { class: 'peq suave', text: 'As chamadas nos casos contam vezes, não dinheiro; o valor em dólar é o informado nas execuções do painel. O total cobrado da API fica no console da Anthropic.' }))];
  }
  // ---------- Documentos (decisão do dono, 03/12/2026: seção própria; item 68, LíderHub: Arquivos) ----------
  const docsAOrganizar = () => ativos().reduce((t, c) => t + (c.documento_novo || 0), 0);
  const origemDoc = (o) => { const [ic, longo] = ORIGEM_DOC[o] || ['file', o || '—']; return el('span', { class: 'linha peq', title: longo }, icone(ic), ORIGEM_CURTA[o] || longo); };
  /** Pede ao Organizador documental (equipe de IA) que classifique o que chegou no caso; roda pelo executor da advogada. */
  const pedirOrganizar = (c) => botao('Pedir para organizar', { variante: 'contorno', compacto: true, icone: 'sparkles', escrita: true,
    on: { click: (e) => { e.stopPropagation(); const b = e.currentTarget; b.disabled = true; fazer(`adv caso pedir --caso casos/${c.id} --agente organizador-documental`, { acao: 'pedido', caso: c.id, agente: 'organizador-documental', texto: 'Organizar os documentos que chegaram (tipo, titular, data, legibilidade) e dizer o que falta.' }).catch(() => { b.disabled = false; }); } } });
  const abrirDocsDoCaso = (c) => el('a', { slot: 'button', 'data-variante': 'fantasma', href: `#/casos/${encodeURIComponent(c.id)}/documentos`, 'aria-label': `Abrir os documentos de ${semFict(c.apelido)}` }, icone('maximize-2'), el('span', { class: 'rotulo-largo', text: 'Abrir' }));
  /** Documentos › A organizar: o que chegou (WhatsApp, painel ou pasta) e ainda não foi classificado, por caso. */
  function telaDocsOrganizar() {
    const l = ativos().filter((c) => c.documento_novo).sort((a, b) => b.documento_novo - a.documento_novo);
    if (MODO_API && l.length && E.docsTodos === undefined) carregar('docs:todos', '/api/documentos/todos', (r) => { E.docsTodos = r.documentos; });
    const arquivos = (c) => (E.docsTodos || []).filter((d) => d.caso === c.id && !d.organizado);
    return [el('div', { slot: 'toolbar' }, el('h1', { text: 'A organizar' }), el('span', { class: 'peq suave', text: l.length ? `${plural(docsAOrganizar(), 'arquivo')} em ${plural(l.length, 'caso')}` : 'nada esperando' })),
      l.length ? el('div', { slot: 'record-table-frame' }, el('table', { slot: 'record-table', 'data-cartoes': true },
        el('thead', {}, el('tr', {}, ['Caso', 'Chegaram', 'De onde', 'Etapa', ''].map((t) => el('th', { scope: 'col' }, t || el('span', { class: 'sr', text: 'Ações' }))))),
        el('tbody', {}, l.map((c) => { const fs = arquivos(c); const origens = [...new Set(fs.map((d) => d.origem))];
          return el('tr', { tabindex: '0', on: { click: () => ir(`casos/${encodeURIComponent(c.id)}/documentos`), keydown: (e) => { if (e.key === 'Enter') ir(`casos/${encodeURIComponent(c.id)}/documentos`); } } },
            el('td', {}, el('strong', {}, ...fict(c.apelido)), el('div', { class: 'peq suave', text: nomeBeneficio(c.beneficio) })),
            el('td', {}, selo(`${c.documento_novo} arquivo${c.documento_novo > 1 ? 's' : ''}`, 'novo', 'file-plus'), fs.length ? el('div', { class: 'peq suave', text: fs.slice(0, 3).map((d) => d.arquivo.split('/').pop()).join(', ') + (fs.length > 3 ? '…' : '') }) : null),
            el('td', {}, origens.length ? el('div', { class: 'linha', style: 'gap:8px;flex-wrap:wrap' }, origens.map(origemDoc)) : '—'),
            el('td', { text: nomeEtapa(c.etapa) }),
            el('td', {}, el('div', { class: 'linha', style: 'gap:6px;justify-content:flex-end' }, pedirOrganizar(c), abrirDocsDoCaso(c))));
        })))) : vazio('Nada chegou para organizar.', null, 'os arquivos que chegam pelo WhatsApp, pelo painel ou direto na pasta do caso e ainda não foram classificados (tipo, titular, data). O Organizador documental classifica; você confere no caso.')];
  }
  /** Documentos › Faltando: o que pedir ao cliente, por caso, com a conversa do WhatsApp quando houver. */
  function telaDocsFaltando() {
    const l = ativos().filter((c) => c.documentos_pendentes?.length).sort((a, b) => b.documentos_pendentes.length - a.documentos_pendentes.length);
    const texto = (c) => `Olá! Para seguir com o seu caso, precisamos destes documentos: ${c.documentos_pendentes.join('; ')}. Pode mandar foto ou PDF por aqui mesmo.`;
    return [el('div', { slot: 'toolbar' }, el('h1', { text: 'Faltando' }), el('span', { class: 'peq suave', text: `${l.length} caso${l.length === 1 ? '' : 's'} esperando documento do cliente` })),
      l.length ? el('div', { slot: 'record-table-frame' }, el('table', { slot: 'record-table', 'data-cartoes': true },
        el('thead', {}, el('tr', {}, ['Caso', 'O que falta', 'Pedir ao cliente'].map((t) => el('th', { scope: 'col', text: t })))),
        // Auditoria de UX (05/12/2026): a lista do que falta saía cortada ("CTPS: páginas de c…") e "Copiar o pedido" ficava
        // fora da tela. Agora a lista vem inteira, um documento por linha, e as duas formas de pedir ficam juntas.
        el('tbody', {}, l.map((c) => el('tr', { tabindex: '0', on: { click: (e) => { if (!e.target.closest('a,button')) ir(`casos/${encodeURIComponent(c.id)}/documentos`); } } },
          el('td', {}, el('strong', {}, ...fict(c.apelido)), el('div', { class: 'peq suave', text: `${nomeBeneficio(c.beneficio)} · ${nomeEtapa(c.etapa)}` })),
          el('td', { 'data-quebra-texto': '', style: 'min-width:260px' }, el('ul', { slot: 'docs-faltando' }, c.documentos_pendentes.map((d) => el('li', { text: d })))),
          // O painel não envia ao cliente: abre a conversa (quem assumiu responde) ou copia o pedido para mandar por fora.
          el('td', { 'data-quebra-texto': '' }, el('div', { slot: 'docs-faltando-acoes' },
            // Mesma ordem em toda linha (auditoria visual, 07/12/2026): a ação principal primeiro, Copiar depois, Abrir por último;
            // sem conversa, o aviso vai na dica do Copiar em vez de uma frase que dobrava a altura da linha.
            c.contato ? el('a', { slot: 'button', 'data-variante': 'primario', href: `#/atendimento/todas/${c.contato}` }, icone('message-circle'), 'Abrir a conversa') : null,
            ((b) => { if (!c.contato) b.title = 'Sem conversa no WhatsApp: copie e mande por outro meio.'; return b; })(botao('Copiar o pedido', { variante: c.contato ? 'contorno' : 'primario', icone: 'copy', on: { click: (e) => { e.stopPropagation(); copiar(texto(c), c.contato ? 'Pedido copiado: cole na conversa com o cliente.' : 'Pedido copiado: mande ao cliente por onde ele fala com o escritório.'); } } })),
            abrirDocsDoCaso(c))))))))
        : vazio('Nenhum caso esperando documento.', pedirALia('Algum caso está parado esperando documento do cliente? Quais pedir primeiro?'), 'os casos com documento faltando, pelo que o adv confere em cada benefício (adv documentos conferir) e pelo que a equipe anotou.')];
  }
  /** Documentos › Todos: os documentos de todos os casos, com busca e filtro por tipo, origem e situação. */
  function telaDocsTodos() {
    if (!MODO_API) return [el('div', { slot: 'toolbar' }, el('h1', { text: 'Todos os documentos' })), vazio('A demonstração estática não lê as pastas dos casos.', null, 'no servidor, os documentos de todos os casos, com tipo, titular, data, de onde vieram e se estão vencidos ou ilegíveis.')];
    if (E.docsTodos === undefined) { carregar('docs:todos', '/api/documentos/todos', (r) => { E.docsTodos = r.documentos; }); return [el('div', { slot: 'toolbar' }, el('h1', { text: 'Todos os documentos' })), esqueleto('Lendo as pastas dos casos…', 8)]; }
    const todos = E.docsTodos || [];
    const q = (E.buscaDocs || '').toLowerCase(); const tipo = E.tipoDocs || ''; const sit = E.sitDocs || '';
    const SIT = [['', 'Todas as situações'], ['organizar', 'A organizar', (d) => !d.organizado], ['vencido', 'Vencidos', (d) => d.vencido], ['ilegivel', 'Ilegíveis', (d) => !d.legivel], ['duplicado', 'Duplicados', (d) => d.duplicado]];
    const tipos = [...new Set(todos.map((d) => d.nome))].sort((a, b) => a.localeCompare(b, 'pt-BR'));
    const l = todos.filter((d) => (!q || `${semFict(d.apelido)} ${d.nome} ${d.arquivo}`.toLowerCase().includes(q)) && (!tipo || d.nome === tipo) && (!sit || SIT.find((x) => x[0] === sit)[2](d)))
      .sort((a, b) => (b.em || '').localeCompare(a.em || ''));
    const situacao = (d) => (!d.organizado ? selo('A organizar', 'novo', 'inbox') : d.vencido ? selo('Vencido', 'pendente', 'clock') : !d.legivel ? selo('Ilegível', 'urgente', 'eye-off') : d.duplicado ? selo('Duplicado', null, 'copy') : selo('Em ordem', 'assinado', 'check'));
    return [el('div', { slot: 'toolbar' }, el('h1', { text: 'Todos os documentos' }), el('span', { class: 'peq suave', text: `${l.length} de ${todos.length}` }),
      el('select', { slot: 'select', 'data-tamanho': 'm', 'aria-label': 'Tipo', on: { change: (e) => { E.tipoDocs = e.target.value; conteudo(rota()); } } }, [['', 'Todos os tipos'], ...tipos.map((t) => [t, t])].map(([v, t]) => el('option', { value: v, text: t, selected: tipo === v }))),
      el('select', { slot: 'select', 'data-tamanho': 'm', 'aria-label': 'Situação', on: { change: (e) => { E.sitDocs = e.target.value; conteudo(rota()); } } }, SIT.map(([v, t, fn]) => el('option', { value: v, text: fn ? `${t} (${todos.filter(fn).length})` : t, selected: sit === v }))),
      botao('Atualizar', { variante: 'fantasma', icone: 'refresh-cw', on: { click: () => { E.docsTodos = undefined; conteudo(rota()); } } }),
      el('label', { slot: 'conversation-busca', style: 'margin:0;min-width:200px' }, icone('search'), el('input', { type: 'search', placeholder: 'Buscar caso ou documento', 'aria-label': 'Buscar documento', value: E.buscaDocs || '', on: { input: (e) => { E.buscaDocs = e.target.value; const pos = e.target.selectionStart; conteudo(rota()); const x = document.querySelector('[aria-label="Buscar documento"]'); x?.focus(); x?.setSelectionRange(pos, pos); } } }))),
      l.length ? el('div', { slot: 'record-table-frame' }, el('table', { slot: 'record-table', 'data-cartoes': true },
        el('thead', {}, el('tr', {}, ['Documento', 'Caso', 'Titular', 'Data', 'De onde', 'Situação', ''].map((t) => el('th', { scope: 'col', text: t })))),
        el('tbody', {}, l.slice(0, 500).map((d) => el('tr', { tabindex: '0', on: { click: () => ir(`casos/${encodeURIComponent(d.caso)}/documentos`), keydown: (e) => { if (e.key === 'Enter') ir(`casos/${encodeURIComponent(d.caso)}/documentos`); } } },
          el('td', {}, el('strong', { text: d.nome }), el('div', { class: 'peq suave mono', text: d.arquivo.split('/').pop() })),
          el('td', {}, ...fict(d.apelido)), el('td', { text: d.titular || '—' }), el('td', { text: d.data ? dataBR(d.data) : '—' }),
          el('td', {}, origemDoc(d.origem), d.em ? el('div', { class: 'peq suave', text: dataBR(d.em) }) : null), el('td', {}, situacao(d)),
          el('td', { slot: 'abrir-celula' }, el('a', { href: `#/casos/${encodeURIComponent(d.caso)}/documentos`, tabindex: '-1', 'aria-label': `Abrir no caso ${semFict(d.apelido)}` }, icone('maximize-2'))))))))
        : todos.length ? vazio('Nenhum documento com esse filtro.', botao('Limpar os filtros', { on: { click: () => { E.buscaDocs = ''; E.tipoDocs = ''; E.sitDocs = ''; conteudo(rota()); } } }))
          : vazioComPrevia(['Documento', 'Caso', 'Titular', 'Data', 'De onde', 'Situação', ''], 'Nenhum documento nas pastas dos casos ainda.', null, 'os arquivos que chegam pelo WhatsApp, pelo painel ou direto na pasta do caso, com tipo, titular, data e situação.')];
  }
  function telaConfigExecucoes() {
    if (!MODO_API) return paginaAjuste('Execuções', 'O que a equipe e as rotinas rodaram.', secaoAjuste('Na demonstração', null, vazio('A demonstração estática não roda a equipe.', null, 'no servidor ligado com --executor, cada pedido rodado, com o estado, o custo e o passo a passo; e quando cada rotina (vigia, backup) rodou.')));
    carregarExecucoes();
    if (E.execTodas === undefined) return esqueleto('Lendo as execuções…', 6);
    const lista = E.execTodas || [];
    const f = FILTROS_EXEC.find(([v]) => v === E.filtroExec) || FILTROS_EXEC[0];
    const vis = lista.filter(f[3]);
    const gasto = lista.reduce((t, x) => t + (x.custo_usd || 0), 0);
    const dt = (iso) => (iso ? new Date(iso).toLocaleString('pt-BR', { day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' }) : '—');
    const chips = el('div', { slot: 'filter-pills', role: 'group', 'aria-label': 'Estado' }, FILTROS_EXEC.map(([v, t, d, fn]) =>
      el('button', { type: 'button', slot: 'filter-pill', 'aria-pressed': String(f[0] === v), title: d, on: { click: () => { E.filtroExec = v; conteudo(rota()); } } }, t, ' ', contagem(lista.filter(fn).length, v === 'problema' && lista.some(fn) ? 'pendente' : null))));
    const trilho = (x) => el('span', { slot: 'exec-trilho' },
      seloCurto(`leu ${x.trilho?.leu || 0}`, `${x.trilho?.leu || 0} leituras (caso, referências, documentos)`, null, 'search'),
      seloCurto(`fez ${x.trilho?.fez || 0}`, `${x.trilho?.fez || 0} ações (gravar, adv, especialistas)`, null, 'pencil'),
      x.trilho?.recusas ? seloCurto(`${x.trilho.recusas} falhou`, `${plural(x.trilho.recusas, 'ação recusada', 'ações recusadas')} pelas regras da execução`, 'pendente', 'circle-x') : null);
    const tabela = vis.length ? el('table', { slot: 'table', 'data-cartoes': true }, el('thead', {}, el('tr', {}, ['Estado', 'O quê', 'Caso', 'Quem pediu', 'Quando', 'Passo a passo', 'Custo', ''].map((t) => el('th', { text: t })))),
      el('tbody', {}, vis.map((x) => { const [tt, ti] = TIPO_EXEC[x.tipo] || TIPO_EXEC.pedido; const k = x.caso ? caso(x.caso) : null;
        return el('tr', {}, el('td', {}, seloExec(x, true)),
          el('td', {}, el('div', { class: 'linha' }, icone(ti), el('strong', { text: x.tipo === 'pedido' ? nomePedido(x) : x.agente && x.tipo === 'conversa' ? `Especialista: ${NOMES_ESPECIALISTA[x.agente] || x.agente}` : tt })), x.erro ? el('div', { class: 'peq', 'data-estado': 'urgente', text: x.erro }) : null, usaOpus(x.agente) ? SELO_CREDITOS() : null),
          el('td', {}, k ? el('a', { href: `#/casos/${encodeURIComponent(k.id)}` }, ...fict(k.apelido)) : el('span', { class: 'suave', text: x.campanha ? 'campanha' : '—' })),
          el('td', { text: semFict(x.por || '') }), el('td', { text: dt(x.criada_em) }), el('td', {}, trilho(x)), el('td', { style: 'white-space:nowrap' }, el('div', { text: x.custo_usd != null ? usd(x.custo_usd) : '—' }), x.caminho ? el('div', { class: 'peq suave', text: nomeCaminho(x.caminho) }) : null),
          el('td', {}, botao('Ver passo a passo', { variante: 'fantasma', compacto: true, icone: 'list', on: { click: () => andamento(x.id) } })));
      }))) : vazio(f[0] === 'todas' ? 'Nenhuma execução ainda.' : `Nenhuma execução "${f[1].toLowerCase()}".`, f[0] === 'todas' ? el('a', { slot: 'button', 'data-variante': 'contorno', href: '#/escritorio/hoje' }, icone('play'), 'Ver os pedidos de hoje') : null, f[2]);
    const r = D.rotinas || {};
    const rot = (r.execucoes || []).slice(0, 15);
    return paginaAjuste('Execuções', 'O que a equipe do ADV e as rotinas do escritório rodaram, com o estado explicado e o passo a passo. Só leitura.',
      el('div', { slot: 'report-numeros' },
        cartaoNumero({ ic: 'list-checks', rotulo: 'Execuções', valor: lista.length, apoio: 'as 100 mais recentes', texto: 'Pedidos dos casos, conversas com especialista, equipe do marketing e as suas perguntas à Lia.' }),
        cartaoNumero({ ic: 'circle-check', rotulo: 'Concluídas', valor: lista.filter(FILTROS_EXEC[1][3]).length, apoio: 'terminaram dentro dos limites', texto: FILTROS_EXEC[1][2] }),
        cartaoNumero({ ic: 'triangle-exclamation-point', rotulo: 'Com problema', valor: lista.filter(FILTROS_EXEC[2][3]).length, apoio: 'erro, interrupção ou ação recusada', estado: lista.some(FILTROS_EXEC[2][3]) ? 'pendente' : null, texto: FILTROS_EXEC[2][2] }),
        cartaoNumero({ ic: 'coins', rotulo: 'Gasto', valor: usd(gasto) || 'US$ 0,00', apoio: 'somado das execuções listadas', texto: 'O custo informado no fim de cada execução. Cada pedido tem um limite, definido no servidor.' })),
      secaoAjuste('Equipe', f[2], chips, tabela),
      secaoAjuste('Rotinas', 'Vigia e backup, pelo estado gravado no escritório (cada rotina guarda as 60 últimas vezes).',
        rot.length ? el('ul', { slot: 'lista-simples' }, rot.map((x) => { const R = ROTINAS.find((y) => y.id === x.rotina); return el('li', { class: 'linha' }, icone(R?.ic || 'timer'), el('strong', { text: R?.nome || x.rotina }), el('span', { class: 'suave peq', text: dt(x.em) }), selo('rodou', 'assinado', 'check')); }))
          : vazio('Nenhuma rotina registrou execução ainda.', el('a', { slot: 'button', 'data-variante': 'contorno', href: '#/operacoes/rotinas' }, icone('timer'), 'Ver as rotinas'), 'cada vez que a vigia ou o backup rodam no computador do escritório.')));
  }
  /**
   * Rotinas (itens 172 e 191; LíderHub: lista de automações Quando · Então · Último uso · 7 dias e prévia antes de abrir).
   * O que dispara, o que faz e o que acontece depois repetem referencias/vigia.md; mudar é no agendamento do escritório.
   */
  /**
   * O que pede atenção na operação do escritório (selo de Gestão no trilho e a tela Agora): servidor fora do ar,
   * automação pausada, rotina atrasada e backup sem pasta. Só com os dados do /api/painel (nada de chave nem pid).
   */
  function problemasDeOperacao() {
    if (!D?.config) return [];
    const out = [];
    const sv = D.config.servidor;
    if (sv?.ligado_alguma_vez && !sv.no_ar) out.push({ t: 'Servidor do escritório fora do ar', estado: 'urgente' });
    for (const f of sv?.no_ar ? sv.fora || [] : []) out.push({ t: `${f.nome === 'lia' ? 'A Lia' : f.nome} desligada: ${f.motivo}`, estado: 'pendente' });
    if (D.config.automacoes?.pausado) out.push({ t: `Automações pausadas: ${D.config.automacoes.pausado.motivo}`, estado: 'pendente' });
    const r = D.rotinas || {};
    for (const R of ROTINAS) if (r[R.id] && (Date.now() - Date.parse(r[R.id])) / 86_400_000 > R.dias) out.push({ t: `Rotina atrasada: ${R.nome}`, estado: 'pendente' });
    if (!D.config.backup) out.push({ t: 'Backup sem pasta definida', estado: 'pendente' });
    return out;
  }
  /** Gestão › Agora: servidor, equipe de IA, automações, rotinas e backup, cada um com o atalho para a tela dele. */
  function telaOperacoes() {
    if (!MODO_API) return paginaAjuste('Agora', 'O estado do servidor do escritório, da equipe de IA e das rotinas.', secaoAjuste('Na demonstração', null, vazio('A demonstração estática não tem servidor nem rotinas.', null, 'no servidor do escritório, o que está no ar, a equipe de IA, as automações, as rotinas e o backup.')));
    carregarExecucoes();
    const c = D.config || {}; const sv = c.servidor || {}; const a = c.automacoes || {}; const r = D.rotinas || {};
    const probs = problemasDeOperacao();
    const hora = (iso) => (iso ? `${dataBR(iso)} ${new Date(iso).toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' })}` : '');
    // O painel está no ar (é ele que mostra esta tela), mesmo ligado à parte do adv servidor; a equipe de IA, pelo
    // executor que respondeu; a Lia, pelo estado do adv servidor.
    const lia = (sv.partes || []).find((x) => x.nome === 'lia'); const liaFora = (sv.fora || []).find((x) => x.nome === 'lia');
    const seloLia = sv.no_ar && lia?.no_ar ? selo(`No ar, porta ${lia.porta}`, 'assinado', 'circle-check') : liaFora ? selo('Desligada', 'pendente', 'circle-dashed') : selo(sv.ligado_alguma_vez ? 'Fora do ar' : 'Não ligada', sv.ligado_alguma_vez ? 'urgente' : null, sv.ligado_alguma_vez ? 'circle-x' : 'circle-dashed');
    const hoje = HOJE;
    const execHoje = (E.execTodas || []).filter((x) => (x.criada_em || '').slice(0, 10) === hoje);
    const gastoHoje = execHoje.reduce((t, x) => t + (x.custo_usd || 0), 0);
    const ir2 = (rot, href) => el('a', { slot: 'button', 'data-variante': 'fantasma', href }, rot, icone('chevron-right'));
    return paginaAjuste('Agora', 'O que está no ar, o que a equipe de IA rodou hoje, as automações, as rotinas e o backup. Só a advogada roda; a equipe vê.',
      probs.length ? el('div', { slot: 'operacoes-alertas' }, probs.map((p) => el('p', { class: 'linha', 'data-estado': p.estado }, icone(p.estado === 'urgente' ? 'circle-x' : 'triangle-exclamation-point'), p.t)))
        : el('p', { class: 'linha', 'data-estado': 'assinado', style: 'padding:0 0 8px' }, icone('circle-check'), 'Tudo em ordem.'),
      secaoAjuste('Servidor do escritório', sv.ligado_alguma_vez ? (sv.no_ar ? `No ar desde ${hora(sv.desde)}.` : 'Fora do ar: ligue de novo no computador do escritório (no Windows, basta entrar de novo).') : 'Nunca foi ligado: ligue no computador do escritório.',
        linhaValor('layout-dashboard', 'Painel', sv.no_ar ? 'pelo servidor do escritório' : 'ligado à parte (sem o servidor do escritório)', selo('No ar', 'assinado', 'circle-check')),
        linhaValor('bot', 'Equipe de IA', EXECUTOR?.ligado ? `${EXECUTOR.rodando ? 'rodando um pedido' : 'esperando pedido'}${EXECUTOR.modo ? ` (${EXECUTOR.modo === 'anthropic-api' ? 'API Anthropic' : 'Claude CLI'})` : ''}${EXECUTOR.fila ? ` · ${EXECUTOR.fila} na fila` : ''}` : 'desligada: abra o painel pelo /adv no Claude Code, que liga a equipe junto',
          EXECUTOR?.ligado ? selo('Ligada', 'assinado', 'circle-check') : selo('Desligada', null, 'circle-dashed')),
        linhaValor('message-circle', 'Lia (WhatsApp)', liaFora ? liaFora.motivo : lia?.no_ar ? 'responde quem escreve' : 'liga com o servidor do escritório e as chaves do WhatsApp', seloLia),
        detalhesTecnicos(el('span', { class: 'peq suave', text: 'Para ligar no computador do escritório:' }), el('div', { slot: 'comando', text: 'adv servidor --fundo --executor' }))),
      secaoAjuste('Equipe de IA hoje', null,
        linhaValor('list-checks', 'Execuções', E.execTodas === undefined ? 'lendo…' : `${execHoje.length} hoje · ${execHoje.filter((x) => ['erro', 'interrompida', 'cancelada'].includes(x.estado)).length} com problema`, ir2('Ver', '#/equipe/execucoes')),
        linhaValor('coins', 'Gasto de hoje', E.execTodas === undefined ? 'lendo…' : usd(gastoHoje), null),
        linhaValor('bot', 'Automações', a.ligado ? (a.pausado ? `pausadas: ${a.pausado.motivo}` : `ligadas · ${usd(a.gasto_hoje_usd || 0)} de ${usd(a.teto_dia_usd || 0)} hoje`) : 'desligadas', ir2('Ajustar', '#/equipe/automacoes'))),
      secaoAjuste('Rotinas', null, ...ROTINAS.filter((R) => R.id !== 'backup').map((R) => linhaValor(R.ic, R.nome, el('span', { class: 'linha', style: 'gap:6px;flex-wrap:wrap' }, el('span', { class: 'peq', text: hora(r[R.id]) || '—' }), estadoRotina(R, r)), botaoRodarRotina(R.id))),
        el('div', { style: 'padding:8px 14px' }, ir2('Ver todas as rotinas', '#/operacoes/rotinas'))),
      secaoAjuste('Backup', c.backup ? null : 'Sem pasta de backup: defina no terminal do computador do escritório (adv config --backup <pasta>), em outro disco ou pasta sincronizada. As cópias guardadas ficam em Gestão › Rotinas.',
        linhaValor('cloud-check', 'Último backup', c.ultimo_backup ? dataBR(c.ultimo_backup) : 'nunca', c.backup ? botaoRodarRotina('backup') : null),
        linhaValor('trash', 'Lixeira', 'restaurar ou apagar de vez', ir2('Abrir', '#/operacoes/lixeira'))));
  }
  function estadoRotina(R, r) {
    const iso = r[R.id];
    if (!iso) return comDica(selo('Nunca rodou', null, 'circle-dashed'), 'Sem registro no estado da vigia. Confira o agendamento no computador do escritório.');
    return (Date.now() - Date.parse(iso)) / 86_400_000 > R.dias
      ? comDica(selo('Atrasada', 'pendente', 'clock'), `Devia rodar a cada ${R.dias} dia${R.dias > 1 ? 's' : ''} e passou disso. Confira o agendamento.`)
      : comDica(selo('Em dia', 'assinado', 'check'), `Rodou dentro do intervalo esperado (até ${R.dias} dia${R.dias > 1 ? 's' : ''}).`);
  }
  /** "Rodar agora" uma rotina (ação rotina_rodar, só a advogada): DJEN e DataJud podem levar até 3 minutos. */
  const botaoRodarRotina = (id, compacto = true) => (MODO_API ? botao('Rodar agora', { variante: 'contorno', compacto, icone: 'play', escrita: true, advogada: true,
    on: { click: (e) => { const b = e.currentTarget; b.disabled = true; avisar('Rodando… DJEN e DataJud podem levar alguns minutos.'); fazer('', { acao: 'rotina_rodar', rotina: id }).catch(() => {}).finally(() => { if (b.isConnected) b.disabled = false; }); } } }) : null);
  function previaRotina(R) {
    const r = D.rotinas || {};
    const no = (ic, t, sub) => el('li', {}, el('span', { slot: 'fluxo-icone', 'aria-hidden': 'true' }, icone(ic)), el('div', {}, el('strong', { text: t }), el('div', { class: 'peq suave', text: sub })));
    const d = el('dialog', { slot: 'dialog', 'aria-labelledby': 'rot-t' }, el('form', { method: 'dialog' },
      el('div', { slot: 'dialog-corpo' }, el('h2', { id: 'rot-t', text: R.nome }),
        el('ol', { slot: 'fluxo-rotina', 'aria-label': 'Como a rotina funciona' }, no('timer', 'Quando', R.quando), no(R.ic, 'Então', R.entao), no('bell', 'Depois', R.depois)),
        el('p', { class: 'linha' }, 'Última vez: ', el('strong', { text: r[R.id] ? new Date(r[R.id]).toLocaleString('pt-BR') : 'nunca' }), estadoRotina(R, r)),
        el('p', { class: 'peq suave', text: MODO_API ? 'O horário fica no agendador do computador do escritório. "Rodar agora" roda uma vez, fora do horário (só a advogada).' : 'Para mudar o horário ou rodar agora, use o terminal do computador do escritório. O painel não agenda nem roda rotinas.' }),
        el('div', { slot: 'settings-row-comando' }, el('code', { text: R.cmd }), el('button', { type: 'button', 'aria-label': `Copiar o comando: ${R.cmd}`, title: 'Copiar o comando', on: { click: () => copiar(R.cmd, CMD_COPIADO) } }, icone('copy')))),
      el('div', { slot: 'dialog-pe' }, botaoRodarRotina(R.id, false), el('button', { slot: 'button', 'data-variante': 'primario', type: 'submit' }, 'Fechar'))));
    d.addEventListener('close', () => d.remove());
    document.body.append(d); d.showModal();
  }
  /** Ajustes › Lia do painel (item 189): as respostas marcadas como útil ou não útil, para a advogada corrigir referencias/lia.md. */
  function telaConfigLia() {
    // Auditoria de UX (04/12/2026): sem jargão nem caminho de arquivo na abertura; o estado da Lia antes das avaliações;
    // números no topo; filtros só quando há o que filtrar (e com respiro dentro do quadro); cada avaliação copiável.
    const intro = 'A Lia é a assistente do painel: responde sobre os casos e o escritório só consultando, sem gravar nem enviar nada. Cada resposta tem Útil e Não útil, e o que foi marcado aparece aqui para você decidir o que ajustar.';
    const ajustar = 'As regras da Lia ficam no plugin, em referencias/lia.md. Para ajustar, copie a avaliação e peça a mudança no Antigravity.';
    const estado = () => secaoAjuste('Situação', null,
      linhaValor('sparkles', 'Lia', EXECUTOR?.ligado ? 'Respondendo. Só a advogada pergunta, uma pergunta por vez.' : 'Desligada: a Lia responde pela equipe de IA, e o painel foi ligado sem ela.',
        EXECUTOR?.ligado ? selo('Ligada', 'assinado', 'circle-check') : el('a', { slot: 'button', 'data-variante': 'contorno', href: '#/operacoes' }, 'Ver em Gestão', icone('chevron-right'))),
      linhaValor('scroll-text', 'Regras', el('span', { class: 'linha' }, 'referencias/lia.md, no plugin', dica(ajustar))));
    if (!MODO_API) return paginaAjuste('Lia do painel', intro, secaoAjuste('Avaliações', null, vazio('Nenhuma avaliação na demonstração.', null, 'as respostas da Lia que você marcou como útil ou não útil, com a pergunta.')));
    if (SESSAO?.papel !== 'advogada') return paginaAjuste('Lia do painel', intro, secaoAjuste('Avaliações', null, vazio('Só a advogada pergunta à Lia e vê as avaliações.')));
    if (E.liaAval === undefined) { carregar('lia:avaliacoes', '/api/lia/avaliacoes', (r) => { E.liaAval = r.avaliacoes; }); return esqueleto('Lendo as avaliações…', 4); }
    const l = E.liaAval || [];
    const nNao = l.filter((a) => a.avaliacao === 'nao_util').length; const nSim = l.length - nNao;
    const filtro = E.filtroLiaAval || (nNao ? 'nao_util' : 'todas');
    const vis = l.filter((a) => filtro === 'todas' || a.avaliacao === filtro);
    const chip = (v, t, n) => el('button', { type: 'button', slot: 'filter-pill', 'aria-pressed': String(filtro === v), on: { click: () => { E.filtroLiaAval = v; conteudo(rota()); } } }, t, ' ', contagem(n, v === 'nao_util' && n ? 'pendente' : null));
    const quando = (iso) => new Date(iso).toLocaleString('pt-BR', { day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' });
    const copiarAval = (a) => copiar(`Avaliação da Lia (${a.avaliacao === 'util' ? 'útil' : 'não útil'}, ${quando(a.em)})\n\nPergunta: ${a.pergunta}\n\nResposta: ${a.resposta || '(sem texto)'}`, 'Avaliação copiada. Cole no Antigravity junto com o ajuste que quer.');
    const itens = vis.map((a) => el('li', {},
      el('div', { class: 'linha' }, selo(a.avaliacao === 'util' ? 'Útil' : 'Não útil', a.avaliacao === 'util' ? 'assinado' : 'urgente', a.avaliacao === 'util' ? 'thumbs-up' : 'thumbs-down'),
        el('span', { class: 'peq suave', text: quando(a.em) }), el('span', { class: 'espaco' }),
        botao('Copiar pergunta e resposta', { variante: 'fantasma', compacto: true, icone: 'copy', on: { click: () => copiarAval(a) } })),
      el('p', {}, el('strong', { text: 'Pergunta: ' }), a.pergunta),
      a.resposta ? el('details', {}, el('summary', { class: 'peq' }, 'Resposta da Lia'), el('p', { class: 'peq', style: 'white-space:pre-wrap', text: a.resposta })) : null));
    return paginaAjuste('Lia do painel', intro,
      l.length ? el('div', { slot: 'report-numeros' },
        cartaoNumero({ ic: 'thumbs-down', rotulo: 'Não útil', valor: nNao, apoio: nNao ? 'comece por estas' : 'nenhuma por enquanto', estado: nNao ? 'pendente' : null, texto: 'Respostas que você marcou como não úteis. São as que mais ensinam o que ajustar nas regras.' }),
        cartaoNumero({ ic: 'thumbs-up', rotulo: 'Útil', valor: nSim, apoio: 'o que já funciona', texto: 'Respostas marcadas como úteis. Servem de exemplo do que manter.' })) : null,
      estado(),
      secaoAjuste('Avaliações', l.length ? 'As 200 mais recentes, da mais nova para a mais antiga.' : null,
        l.length ? el('div', { slot: 'filter-pills', role: 'group', 'aria-label': 'Avaliação' }, chip('nao_util', 'Não útil', nNao), chip('util', 'Útil', nSim), chip('todas', 'Todas', l.length)) : null,
        itens.length ? el('ul', { slot: 'lista-avaliacoes' }, itens)
          : vazio(l.length ? 'Nada com essa marca.' : 'Nenhuma avaliação ainda.', l.length ? null : EXECUTOR?.ligado ? botao('Perguntar à Lia', { variante: 'contorno', icone: 'sparkles', on: { click: () => abrirLia() } }) : null,
            'quando você marcar uma resposta da Lia como útil ou não útil, ela aparece aqui, com a pergunta.')));
  }
  const TELAS_CONFIG = { escritorio: telaConfigEscritorio, pessoas: telaConfigPessoas, metas: telaConfigMetas, alertas: telaConfigAlertas, atendimento: telaConfigAtendimento, integracoes: telaConfigIntegracoes, mcp: telaConfigMcp, rotinas: telaConfigRotinas, automacoes: telaConfigAutomacoes, lixeira: telaConfigLixeira, execucoes: telaConfigExecucoes, lia: telaConfigLia, conta: telaConfigConta, sobre: telaConfigSobre };

  function telaRegistro() {
    const reg = MODO_API
      ? (D.registro || []).map((r) => ({ ...r, quem: r.apelido, quando: `${r.data.split('-').reverse().join('/')}${r.em ? `, ${new Date(r.em).toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' })}` : ''}` }))
      : [...E.aprovados.values()].map((a) => ({ ...a, quando: `${curta(HOJE)}, agora (simulado)` }));
    const porR = E.porRegistro || '';
    const regTodos = reg;
    const regVis = regTodos.filter((a) => !porR || semFict(a.por) === porR);
    const pessoasR = [...new Set(regTodos.map((a) => semFict(a.por)).filter(Boolean))];
    const barra = el('div', { slot: 'toolbar' }, el('h1', { text: 'Registro de aprovações' }),
      // Filtro por pessoa e exportação (item 86).
      pessoasR.length > 1 ? el('select', { slot: 'select', 'data-tamanho': 'm', 'aria-label': 'Quem aprovou', on: { change: (e) => { E.porRegistro = e.target.value; conteudo(rota()); } } }, [['', 'Todas as pessoas'], ...pessoasR.map((x) => [x, x])].map(([v, t]) => el('option', { value: v, text: t, selected: porR === v }))) : null,
      el('span', { class: 'espaco' }),
      regTodos.length ? botao('Exportar planilha', { variante: 'fantasma', icone: 'download', on: { click: () => baixarCsv('registro-aprovacoes', ['O quê', 'Caso', 'Decisão', 'Por', 'Quando', 'SHA-256'], regVis.map((a) => [a.titulo, semFict(a.quem), a.decisao, semFict(a.por), a.quando, a.pacote || ''])) } }) : null);
    if (!reg.length) return [barra, vazio('Nenhuma aprovação registrada ainda. Cada aprovação aparece aqui com quem aprovou, quando e a versão exata do que foi aprovado.', el('a', { slot: 'button', 'data-variante': 'contorno', href: '#/aprovacoes/pendentes' }, icone('file-pen-line'), 'Ver pendentes'))];
    return [barra, el('div', { slot: 'record-table-frame' }, el('table', { slot: 'record-table' },
      el('thead', {}, el('tr', {}, ['O quê', 'Quem', 'Decisão', 'Por', 'Quando', 'Versão lida'].map((t) => el('th', { scope: 'col', text: t })))),
      el('tbody', {}, regVis.map((a) => el('tr', {}, el('td', { text: a.titulo && a.portao && !String(a.titulo).startsWith('Portão') ? `Portão ${a.portao}: ${a.titulo}` : a.titulo }), el('td', {}, ...fict(a.quem)),
        el('td', {}, a.decisao, a.motivo ? el('div', { class: 'peq suave', text: a.motivo }) : null),
        el('td', { text: semFict(a.por) }), el('td', { text: a.quando }), el('td', {}, a.pacote ? comDica(selo('Registrada', 'assinado', 'check'), `${DICA_HASH} (${curtoHash(a.pacote)})`) : '—'))))))];
  }

  // ---------- Página de notificações (item 16: abas Tudo e Não lidas, filtro por tipo, "Você chegou ao fim") ----------
  function telaNotificacoes() {
    const aba = E.abaNotif || 'tudo';
    const tipo = E.tipoNotif || '';
    const todas = lerNotif();
    const l = todas.filter((n) => (aba === 'tudo' || !n.lida) && (!tipo || n.tipo === tipo));
    const marcar = (fn) => { gravarNotif(lerNotif().map((x) => (fn(x) ? { ...x, lida: true } : x))); desenhar(); };
    return [el('div', { slot: 'toolbar' }, el('h1', { text: 'Notificações' }),
      el('div', { slot: 'tabs', role: 'tablist', 'aria-label': 'Notificações', style: 'border:0;padding:0;background:none;position:static' }, [['tudo', 'Tudo', todas.length], ['nao-lidas', 'Não lidas', todas.filter((n) => !n.lida).length]].map(([v, t, n]) =>
        el('button', { type: 'button', role: 'tab', 'aria-selected': String(aba === v), on: { click: () => { E.abaNotif = v; conteudo(rota()); } } }, t, ' ', contagem(n)))),
      el('select', { slot: 'select', 'data-tamanho': 'm', 'aria-label': 'Tipo', on: { change: (e) => { E.tipoNotif = e.target.value; conteudo(rota()); } } },
        [['', 'Todos os tipos'], ...EVENTOS_ALERTA.map((e) => [e.id, e.nome])].map(([v, t]) => el('option', { value: v, text: t, selected: tipo === v }))),
      el('span', { class: 'espaco' }),
      todas.some((n) => !n.lida) ? botao('Marcar todas como lidas', { variante: 'fantasma', icone: 'check-check', on: { click: () => marcar(() => true) } }) : null,
      todas.length ? botao('Limpar lidas', { variante: 'fantasma', icone: 'x', on: { click: () => { const antes = lerNotif(); gravarNotif(antes.filter((x) => !x.lida)); desenhar(); avisar('Notificações lidas removidas.', null, ['Desfazer', () => { gravarNotif(antes); desenhar(); }]); } } }) : null),
    el('div', { slot: 'report-corpo', 'data-notif-pagina': '' }, l.length ? el('div', { slot: 'notif-lista', 'data-pagina': '' }, gruposNotif(l).map((g) => el('section', { slot: 'report-chart-card', 'aria-label': g.nome }, el('h2', { slot: 'notif-grupo', text: g.nome }),
      g.l.map((n) => itemNotif(n, marcar)))), el('p', { class: 'peq suave', style: 'text-align:center;padding:8px', text: 'Você chegou ao fim. O painel guarda as 60 mais recentes, só neste navegador.' }))
      : vazio(aba === 'tudo' ? 'Nenhuma notificação ainda.' : 'Nenhuma não lida.'))];
  }

  // ---------- Primeiros passos (itens 19 e 20: checklist com progresso, % e próximo passo) ----------
  function passos() {
    const c = D.config;
    const im = D.intimacoes;
    return [
      { id: 'advogada', nome: 'Advogada e OAB', desc: 'Identifica quem assina nos contratos, procurações e aprovações.', feito: Boolean(c?.advogado && c?.oabs?.length), acao: 'Configurar em Escritório', cmd: MODO_API ? null : 'adv config --advogado "Nome" --oab 123456/UF', href: '#/config/escritorio' },
      { id: 'usuarios', nome: 'Pessoas no painel (advogada e equipe)', desc: 'Cada pessoa entra com seu login, papel e senha própria.', feito: (D.usuarios || []).length >= 2, acao: 'Gerenciar pessoas', cmd: MODO_API ? null : 'node painel-web/servidor.mjs usuario novo <login> --nome "Nome" --papel equipe', href: '#/config/pessoas' },
      { id: 'vigia', nome: 'Vigia do DJEN lendo as intimações', desc: 'Monitora publicações oficiais e abre prazos automaticamente.', feito: Boolean(im?.ultima_leitura), acao: 'Ver intimações', cmd: MODO_API ? null : 'adv vigia', rodar: 'intimacoes', href: '#/prazos/intimacoes' },
      { id: 'backup', nome: 'Backup da pasta do escritório', desc: 'Cópias diárias dos casos e documentos em segurança.', feito: Boolean(c?.backup), acao: 'Ver em Escritório', cmd: MODO_API ? null : 'adv config --backup <pasta>', rodar: 'backup', href: '#/config/escritorio' },
      { id: 'metas', nome: 'Metas e limites conferidos', desc: 'Define prazos internos por etapa e alertas de processo parado.', feito: Boolean(c && Object.keys(c.metas || {}).length), acao: 'Ajustar metas', cmd: MODO_API ? null : 'adv config --meta <etapa>=<dias>,…', href: '#/config/metas' },
      ...passosDosCanais(),
      { id: 'alertas', nome: 'Alertas e sons deste navegador', desc: 'Avisa na tela e toca som quando chegam prazos ou mensagens.', feito: (() => { try { return Boolean(localStorage.getItem(chaveAlertas())); } catch { return false; } })(), acao: 'Configurar alertas', cmd: null, href: '#/config/alertas' },
    ];
  }
  /**
   * Passos dos canais e da IA (Lote 5 do plano dos dois WhatsApps). `feito: null` = ainda não conferido (as chaves, as
   * propostas e o executor vêm de leituras à parte): não conta como pendente na coluna, e a tela pede a leitura.
   */
  function passosDosCanais() {
    const ch = MODO_API ? E.chaves : null;
    const vars = ch ? (ch.apis || []).flatMap((a) => a.variaveis) : [];
    const tem = (n) => (ch ? Boolean(vars.find((v) => v.nome === n)?.preenchida) : null);
    const canais = ch?.canais_do_escritorio || [];
    const credOk = (c) => (c.provedor === 'evolution' ? ['EVOLUTION_API_URL', 'EVOLUTION_API_KEY'] : ['WHATSAPP_TOKEN', 'WHATSAPP_APP_SECRET', 'WHATSAPP_VERIFY_TOKEN']).every(tem);
    const advogada = !MODO_API || SESSAO?.papel === 'advogada';
    return [
      { id: 'claude', nome: 'Chave do Claude (API da Anthropic)', desc: 'Liga o atendente do WhatsApp, a Lia do painel e a equipe de IA. Sem ela, o resto do painel funciona.', feito: tem('ANTHROPIC_API_KEY'), acao: 'Abrir Integrações', cmd: MODO_API ? null : 'adv chaves --definir ANTHROPIC_API_KEY', href: '#/config/integracoes' },
      { id: 'wa-atendimento', nome: 'WhatsApp de atendimento', desc: 'O número que conversa com quem procura o escritório. No não oficial (Evolution), pareie pelo QR Code em Integrações; no oficial, confira as chaves da Meta.', feito: ch ? canais.some((c) => c.funcao === 'atendimento' && credOk(c)) : null, acao: 'Conectar em Integrações', cmd: MODO_API ? null : 'adv whatsapp canal --id atendimento --provedor evolution --funcao atendimento --instancia <nome>', href: '#/config/integracoes' },
      { id: 'wa-oficial', opcional: true, nome: 'WhatsApp oficial dos anúncios', desc: 'Só se o escritório anuncia com o botão do WhatsApp: o número da API oficial da Meta, com a função marketing.', feito: ch ? canais.some((c) => c.funcao === 'marketing' && c.provedor === 'meta' && credOk(c)) : null, acao: 'Ver canais', cmd: MODO_API ? null : 'adv whatsapp canal --id marketing --provedor meta --funcao marketing --phone-number-id <id>', href: '#/config/integracoes' },
      { id: 'roteiros', nome: 'Atendimento e roteiros', desc: 'Horários, consultas e os assuntos que a assistente atende (roteiros ligados).', feito: Boolean(D.atendimento), acao: 'Ajustar o atendimento', cmd: MODO_API ? null : 'adv whatsapp config', href: '#/config/atendimento' },
      ...(advogada ? [{ id: 'proposta', nome: 'Proposta padrão aprovada', desc: 'O texto de honorários que a assistente pode apresentar sem esperar caso a caso. Só a advogada escreve e aprova.', feito: MODO_API && E.propostasPadrao ? E.propostasPadrao.some((p) => p.estado === 'aprovada') : null, acao: 'Escrever a proposta', cmd: MODO_API ? null : 'adv whatsapp proposta-padrao --roteiro <id> --modelo --por "<nome>"', href: '#/config/atendimento' }] : []),
      { id: 'zapsign', opcional: true, nome: 'ZapSign em modo de teste', desc: 'Assinatura do pacote aprovado. Comece no modo de teste do ZapSign, o sandbox (nada vale juridicamente), e troque para produção depois do teste.', feito: tem('ZAPSIGN_API_TOKEN'), acao: 'Configurar o ZapSign', cmd: MODO_API ? null : 'adv chaves --definir ZAPSIGN_API_TOKEN', href: '#/config/integracoes' },
      { id: 'executor', nome: 'Equipe de IA ligada (executor)', desc: 'Roda os pedidos da equipe de IA e as automações, um por vez, com teto de gasto. Liga com o painel pelo /adv.', feito: MODO_API && EXECUTOR ? Boolean(EXECUTOR.ligado) : null, acao: 'Ver a equipe de IA', cmd: MODO_API ? null : 'adv config --painel-executor sim', href: '#/equipe/execucoes' },
    ];
  }
  /**
   * Contagem única de Primeiros passos (item 252): o trilho, o sino e a página contam igual. Só os obrigatórios entram
   * na conta (item 256); `feito: null` é "a conferir", nunca feito nem pendente.
   */
  function contagemPassos() {
    const l = D.config ? passos() : [];
    const obrig = l.filter((p) => !p.opcional);
    const feitos = obrig.filter((p) => p.feito === true).length;
    const falta = obrig.filter((p) => p.feito === false);
    return { l, obrig, feitos, falta, conferir: obrig.filter((p) => p.feito === null).length, total: obrig.length, pct: obrig.length ? Math.round((feitos / obrig.length) * 100) : 0 };
  }
  const passosPendentes = () => contagemPassos().falta;
  const linhaPassos = () => { const c = contagemPassos(); return `${c.feitos} de ${c.total} feitos`; };

  function telaPrimeirosPassos() {
    // As leituras à parte que dizem se os passos dos canais estão feitos (Lote 5).
    // Item 252: ao chegar, redesenha também a coluna e o sino, para contarem igual à página.
    if (MODO_API && !E.chaves) carregar('chaves', '/api/chaves', (r) => { E.chaves = r; }, { tudo: true });
    if (MODO_API && SESSAO?.papel === 'advogada' && E.propostasPadrao === undefined) carregar('propostas-padrao', '/api/propostas-padrao', (r) => { E.propostasPadrao = r.propostas; }, { tudo: true });
    if (MODO_API && !EXECUTOR) carregarExecucoes();
    const c = contagemPassos();
    // O que falta salta à vista (item 254): primeiro o que falta, depois o que é para conferir, os feitos e os opcionais.
    const ordem = (p) => (p.opcional ? 3 : p.feito === false ? 0 : p.feito === null ? 1 : 2);
    const l = [...c.l].sort((a, b) => ordem(a) - ordem(b));
    const prox = c.falta[0] || null;
    const estado = (p) => (p.feito ? ['Feito', 'assinado'] : p.feito === null ? [MODO_API ? 'A conferir' : 'No servidor', null] : [p.opcional ? 'Não usado' : 'Falta', p.opcional ? null : 'pendente']);
    const acao = (p) => {
      if (p.feito) return null;
      if (MODO_API && p.rodar) return botaoRodarRotina(p.rodar);
      if (p.cmd) return el('div', { slot: 'settings-row-comando', 'data-sempre': '' }, el('code', { text: p.cmd }), el('button', { type: 'button', 'aria-label': `Copiar o comando: ${p.cmd}`, title: 'Copiar o comando', on: { click: () => copiar(p.cmd, CMD_COPIADO) } }, icone('copy')));
      return el('a', { slot: 'button', 'data-variante': p === prox ? 'primario' : 'contorno', 'data-tamanho': 'm', href: p.href }, p.acao, p === prox ? icone('arrow-right') : null);
    };
    // Tudo pronto (item 255): uma faixa no lugar do cartão de progresso; a página segue no menu de ajuda.
    const topo = c.falta.length || c.conferir
      ? el('div', { slot: 'passos-progresso' },
        el('div', { class: 'linha', style: 'justify-content:space-between;width:100%' },
          el('strong', { text: c.falta.length ? `Falta${c.falta.length > 1 ? 'm' : ''} ${c.falta.length} passo${c.falta.length > 1 ? 's' : ''}` : 'Nada falta: confira os marcados "a conferir"' }),
          el('span', { class: 'peq suave', text: `${c.feitos} de ${c.total} feitos · ${c.pct}%` })),
        el('div', { slot: 'case-card-regua', style: 'height:8px', role: 'progressbar', 'aria-label': 'Progresso dos primeiros passos', 'aria-valuemin': '0', 'aria-valuemax': '100', 'aria-valuenow': String(c.pct) },
          c.obrig.map((p) => el('i', { 'data-passo': p.feito ? 'feito' : 'futuro' }))))
      : el('div', { slot: 'passos-pronto', role: 'status' }, icone('circle-check'),
        el('div', {}, el('strong', { text: 'Escritório pronto' }), el('div', { class: 'peq suave', text: 'Todos os passos obrigatórios estão feitos. Esta página continua no menu da conta, em Ajuda.' })),
        el('a', { slot: 'button', 'data-variante': 'contorno', 'data-tamanho': 'm', href: '#/escritorio/hoje' }, 'Ir para Hoje'));
    return [el('div', { slot: 'toolbar' }, el('h1', { text: 'Primeiros passos' }), el('span', { class: 'peq suave', text: `${linhaPassos()} · ${c.pct}%` })),
      el('div', { slot: 'settings-page' },
        topo,
        el('div', { slot: 'passos-lista' }, l.map((p) => {
          const [rot, est] = estado(p);
          return el('div', { slot: 'passo-linha', 'data-estado': p.feito ? 'feito' : p.feito === null ? 'conferir' : 'falta', 'data-proximo': p === prox ? '' : null, 'data-opcional': p.opcional ? '' : null },
            icone(p.feito ? 'circle-check' : p.feito === null ? 'circle-question-mark' : 'circle-dashed'),
            el('div', { slot: 'passo-texto' },
              el('div', { class: 'linha', style: 'gap:6px;flex-wrap:wrap' }, el('a', { href: p.href, text: p.nome }), p.opcional ? selo('Opcional', null) : null, p === prox ? el('span', { class: 'peq', style: 'color:var(--primaria)', text: 'próximo' }) : null),
              el('div', { class: 'peq suave', text: p.desc })),
            selo(rot, est),
            el('div', { slot: 'passo-acao' }, acao(p)));
        })),
        el('p', { class: 'peq suave', text: MODO_API ? 'Os opcionais não entram na conta. Tudo pode ser configurado pelo próprio painel (incluindo chaves e WhatsApp em Ajustes › Integrações).' : 'Os opcionais não entram na conta. No protótipo, os botões levam às telas de configuração.' }))];
  }


