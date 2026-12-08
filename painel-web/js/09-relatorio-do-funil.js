  // ---------- Relatório (padrão do LíderHub: abas Visão geral · Equipe · Perda, cartões com dica e minigráfico, funil clicável) ----------
  /** Período do Funil (Kanban e Lista): o mesmo popover do Relatório, com estado próprio e "Todo o período" por padrão. */
  const PF = () => ({ periodo: E.periodoFunil || 'tudo', base: E.baseFunil || 'entrada', de: E.deFunil || '', ate: E.ateFunil || '' });
  function noPeriodoFunil(c) {
    const p = PF();
    if (p.periodo === 'tudo') return true;
    const [de, ate] = intervaloDoPeriodo(p.periodo, p.de, p.ate);
    const d = p.base === 'encerramento' ? c.encerrado_em : c.criado_em;
    return Boolean(d) && d >= de && d <= ate;
  }
  /** Intervalo [de, até] do período escolhido (datas ISO, até hoje). */
  function intervaloDoPeriodo(p = E.periodo, pDe = E.periodoDe, pAte = E.periodoAte) {
    if (p === 'tudo') return ['0000-01-01', HOJE];
    if (p === 'hoje') return [HOJE, HOJE];
    if (p === 'semana') return [somaDias(HOJE, -((new Date(`${HOJE}T12:00:00Z`).getUTCDay() + 6) % 7)), HOJE];
    if (p === 'mes') return [`${HOJE.slice(0, 7)}-01`, HOJE];
    if (p === 'personalizado') return [pDe || somaDias(HOJE, -29), pAte || HOJE];
    return [somaDias(HOJE, -(Number(p) - 1)), HOJE];
  }
  const rotuloPeriodo = () => (E.periodo === 'personalizado' ? (([de, ate]) => `${dataBR(de).slice(0, 5)} a ${dataBR(ate).slice(0, 5)}`)(intervaloDoPeriodo()) : (ATALHOS_PERIODO.find(([v]) => v === E.periodo) || [0, 'Últimos 30 dias'])[1]);
  const noPeriodo = (iso) => { const [de, ate] = intervaloDoPeriodo(); return Boolean(iso) && iso >= de && iso <= ate; };
  const tipoDesfecho = (c) => N.DESFECHOS?.[c.desfecho?.resultado]?.tipo || null;
  /** Dica no ícone de informação: aparece ao passar o mouse ou ao focar (Tab), como o rich tooltip do LíderHub. */
  function dica(texto) {
    const id = `dica-${Math.random().toString(36).slice(2, 9)}`;
    // Perto da borda direita, o balão abre para a esquerda (auditoria de 03/12/2026: passava da tela e era cortado).
    const lado = (e) => { const s = e.currentTarget; const t = s.querySelector('[role="tooltip"]'); const r = s.getBoundingClientRect(); s.toggleAttribute('data-a-esquerda', r.left + Math.min(288, t.offsetWidth || 288) > innerWidth - 8); };
    return el('span', { slot: 'dica', on: { mouseenter: lado, focusin: lado } }, el('button', { type: 'button', 'aria-describedby': id, 'aria-label': 'O que é isto' }, icone('info')), el('span', { role: 'tooltip', id, text: texto }));
  }
  /** Minigráfico (80×16) de contagem por dia, ou por semana se o período passa de 45 dias. */
  function minigrafico(datas) {
    const [de, ate] = intervaloDoPeriodo();
    const n = Math.max(1, Math.round((Date.parse(`${ate}T12:00:00Z`) - Date.parse(`${de}T12:00:00Z`)) / 86_400_000) + 1);
    const passo = n > 45 ? 7 : 1;
    const baldes = Array(Math.ceil(n / passo)).fill(0);
    for (const d of datas) { const k = Math.floor((Date.parse(`${d}T12:00:00Z`) - Date.parse(`${de}T12:00:00Z`)) / 86_400_000 / passo); if (k >= 0 && k < baldes.length) baldes[k]++; }
    const max = Math.max(1, ...baldes);
    const svg = document.createElementNS(SVG, 'svg');
    svg.setAttribute('viewBox', '0 0 80 16'); svg.setAttribute('aria-hidden', 'true'); svg.dataset.slot = 'report-sparkline';
    const pl = document.createElementNS(SVG, 'polyline');
    pl.setAttribute('points', baldes.map((v, i) => `${baldes.length > 1 ? (i / (baldes.length - 1)) * 80 : 40},${15 - (v / max) * 14}`).join(' '));
    svg.append(pl);
    return svg;
  }
  const cartaoNumero = ({ ic, rotulo, valor, apoio, texto, datas, estado, semDado }) => el('div', { slot: 'report-stat-card', 'data-estado': semNumero(valor) ? null : estado || null, 'data-vazio': semNumero(valor) || null },
    el('div', { slot: 'report-stat-topo' }, el('span', { slot: 'report-stat-icone' }, icone(ic)), el('span', { text: rotulo }), dica(texto)),
    el('strong', { text: semNumero(valor) ? '—' : String(valor) }),
    el('div', { slot: 'report-stat-pe' }, el('span', { class: 'peq suave', text: semNumero(valor) && semDado ? semDado : apoio }), datas && !semNumero(valor) ? minigrafico(datas) : null));
  const cabecaSecao = (titulo, texto) => el('div', { slot: 'report-section-head' }, el('h2', { text: titulo }), dica(texto));
  /** Leva para a Lista com um filtro (clique numa etapa, benefício ou pessoa do relatório). */
  const irParaLista = (campo, valor) => () => { E.filtros = { [campo]: [valor] }; E.visao = 'lista'; E.visaoSalva = null; conteudo(rota()); };

  function relatorio(lista) {
    const aba = ABAS_RELATORIO.some(([a]) => a === E.abaRelatorio) ? E.abaRelatorio : 'geral';
    const abas = el('div', { slot: 'tabs', role: 'tablist', 'aria-label': 'Partes do relatório' }, ABAS_RELATORIO.map(([a, t]) =>
      el('button', { type: 'button', role: 'tab', 'aria-selected': String(a === aba), id: `rel-${a}`, 'aria-controls': 'rel-painel', on: { click: () => { E.abaRelatorio = a; conteudo(rota()); } } }, t)));
    const periodo = botao(rotuloPeriodo(), { icone: 'calendar', on: { click: (e) => abrirPeriodo(e.currentTarget) } });
    periodo.setAttribute('aria-haspopup', 'dialog');
    periodo.setAttribute('aria-label', `Período por ${E.periodoBase === 'encerramento' ? 'encerramento' : 'entrada'}: ${rotuloPeriodo()}`);
    // Sem caso que entrou nem encerrou no período (item 197): a prévia esmaecida e o atalho para os últimos 90 dias.
    const semDado = !lista.some((c) => noPeriodo(c.criado_em) || noPeriodo(c.encerrado_em));
    const [pde, pate] = intervaloDoPeriodo();
    const corpo = semDado && aba !== 'equipe'
      ? relatorioVazio(`Nenhum caso entrou nem encerrou de ${dataBR(pde)} a ${dataBR(pate)}`, 'Os números vêm dos casos da pasta casos/ do escritório, pelo dia em que cada um foi criado e encerrado (o histórico de etapas de cada caso).',
        E.periodo !== '90' && E.periodo !== 'tudo' ? botao('Ver últimos 90 dias', { icone: 'calendar', on: { click: () => { E.periodo = '90'; conteudo(rota()); } } }) : null)
      : { geral: relatorioGeral, equipe: relatorioEquipe, desfechos: relatorioDesfechos }[aba](lista);
    return el('div', { slot: 'report-shell' },
      el('div', { slot: 'report-toolbar' }, abas, el('span', { class: 'espaco' }), el('span', { class: 'peq suave', text: E.periodoBase === 'encerramento' ? 'por encerramento' : 'por entrada' }), periodo),
      el('div', { slot: 'report-corpo', role: 'tabpanel', id: 'rel-painel', 'aria-labelledby': `rel-${aba}` }, corpo,
        MODO_API ? null : el('p', { class: 'peq suave', text: 'Protótipo: a demonstração estática não tem as datas de entrada; no servidor os números do período aparecem.' })));
  }
  /**
   * Relatório sem dado (item 197; LíderHub: Ligações vazia): a prévia esmaecida do que vai aparecer, a frase de onde
   * vêm os dados e, quando há período, o atalho para ampliar.
   */
  function relatorioVazio(texto, deOnde, ampliar) {
    const previa = el('div', { slot: 'report-previa', 'aria-hidden': 'true' },
      el('div', { slot: 'report-stat-row' }, [1, 2, 3, 4].map(() => el('div', { slot: 'report-stat-card' }, el('i'), el('b'), el('i')))),
      el('div', { slot: 'report-card' }, [70, 45, 85, 30, 60].map((w) => el('i', { style: `width:${w}%` }))));
    return el('div', { slot: 'report-vazio' }, previa,
      el('div', { slot: 'report-vazio-msg', role: 'status' }, el('span', { slot: 'empty-icone', 'aria-hidden': 'true' }, icone('chart-column')),
        el('strong', { text: texto }), el('p', { class: 'peq suave', text: deOnde }), ampliar || null));
  }
  /** Popover de período: alternador Entrada | Encerramento, atalhos e, em Personalizado, as datas de e até. */
  function abrirPeriodo(ancora, alvo = 'rel') {
    const K = alvo === 'funil' ? { p: 'periodoFunil', b: 'baseFunil', de: 'deFunil', ate: 'ateFunil', padrao: 'tudo' } : { p: 'periodo', b: 'periodoBase', de: 'periodoDe', ate: 'periodoAte', padrao: '30' };
    const atual = () => E[K.p] || K.padrao;
    document.querySelector('[data-slot="filter-popover"]')?.remove();
    const pop = el('div', { slot: 'filter-popover', 'data-largo': true, 'data-unico': true, popover: 'auto', role: 'dialog', 'aria-label': 'Período do relatório' });
    const desenharPop = () => {
      const base = el('div', { slot: 'toggle-group', role: 'group', 'aria-label': 'Contar pela data de' }, [['entrada', 'Entrada'], ['encerramento', 'Encerramento']].map(([v, t]) =>
        el('button', { type: 'button', 'aria-pressed': String((E[K.b] || 'entrada') === v), on: { click: () => { E[K.b] = v; conteudo(rota()); desenharPop(); } } }, t)));
      const lista = alvo === 'funil' ? [['tudo', 'Todo o período'], ...ATALHOS_PERIODO] : ATALHOS_PERIODO;
      const atalhos = el('div', { slot: 'filter-opcoes', role: 'listbox', 'aria-label': 'Atalhos' }, lista.map(([v, t]) =>
        el('button', { type: 'button', role: 'option', slot: 'filter-opcao', 'aria-selected': String(atual() === v), on: { click: () => {
          E[K.p] = v; conteudo(rota());
          if (v === 'personalizado') desenharPop(); else pop.hidePopover();
        } } }, el('span', { slot: 'filter-marca', 'aria-hidden': 'true' }, atual() === v ? icone('check') : null), el('span', { text: t }))));
      const [de, ate] = intervaloDoPeriodo(atual(), E[K.de], E[K.ate]);
      const datas = atual() === 'personalizado' ? el('div', { slot: 'periodo-datas' },
        el('label', {}, 'De', el('input', { slot: 'input', type: 'date', 'aria-label': 'Desde', value: de, max: HOJE, on: { change: (e) => { E[K.de] = e.target.value; conteudo(rota()); } } })),
        el('label', {}, 'Até', el('input', { slot: 'input', type: 'date', 'aria-label': 'Até', value: ate, max: HOJE, on: { change: (e) => { E[K.ate] = e.target.value; conteudo(rota()); } } })),
        el('button', { type: 'button', slot: 'filter-limpar', on: { click: () => { E[K.p] = K.padrao; E[K.de] = ''; E[K.ate] = ''; conteudo(rota()); pop.hidePopover(); } } }, 'Limpar período')) : null;
      pop.replaceChildren(...[base, atalhos, datas].filter(Boolean));
    };
    (ancora.closest('dialog') || document.body).append(pop);
    desenharPop();
    const r = ancora.getBoundingClientRect();
    pop.style.top = `${Math.round(r.bottom + 4)}px`;
    pop.style.left = `${Math.round(Math.max(8, Math.min(r.right - 280, innerWidth - 288)))}px`;
    pop.addEventListener('toggle', (e) => { if (e.newState === 'closed') { pop.remove(); document.querySelector('[data-slot="report-toolbar"] button[aria-haspopup]')?.focus(); } });
    pop.showPopover();
    pop.querySelector('[aria-selected="true"]')?.focus();
  }

  function relatorioGeral(lista) {
    const entraram = lista.filter((c) => noPeriodo(c.criado_em));
    const encerraram = lista.filter((c) => noPeriodo(c.encerrado_em));
    const comDesfecho = encerraram.filter((c) => tipoDesfecho(c) && tipoDesfecho(c) !== 'neutro');
    const exito = comDesfecho.filter((c) => tipoDesfecho(c) === 'favoravel').length;
    const ativos = lista.filter((c) => c.etapa !== 'encerrado');
    // Variação contra o período anterior de mesmo tamanho (item 88).
    const [pde, pate] = intervaloDoPeriodo();
    const dur = Math.round((Date.parse(`${pate}T12:00:00Z`) - Date.parse(`${pde}T12:00:00Z`)) / 86_400_000) + 1;
    const antDe = somaDias(pde, -dur); const antAte = somaDias(pde, -1);
    const noAnt = (d) => Boolean(d) && d >= antDe && d <= antAte;
    const variacao = (agora, antes) => (E.periodo === 'tudo' ? '' : antes ? ` · ${agora >= antes ? '+' : ''}${Math.round(((agora - antes) / antes) * 100)}% vs. anterior` : agora ? ' · novo no período' : '');
    const entAnt = lista.filter((c) => noAnt(c.criado_em)).length;
    const encAnt = lista.filter((c) => noAnt(c.encerrado_em)).length;
    const numeros = el('div', { slot: 'report-stat-row' },
      cartaoNumero({ ic: 'plus', rotulo: 'Entraram', valor: entraram.length, apoio: `caso${entraram.length === 1 ? '' : 's'} aberto${entraram.length === 1 ? '' : 's'}${variacao(entraram.length, entAnt)}`, datas: entraram.map((c) => c.criado_em),
        texto: 'Casos abertos dentro do período, contados pelo dia em que o caso foi criado. É o único número que fala da safra que chegou, e não do desfecho dela; por isso não bate com Encerrados.' }),
      cartaoNumero({ ic: 'circle-check', rotulo: 'Encerrados', valor: encerraram.length, apoio: `chegaram em Encerrado${variacao(encerraram.length, encAnt)}`, datas: encerraram.map((c) => c.encerrado_em),
        texto: 'Casos que chegaram em Encerrado dentro do período, contados pelo dia em que encerraram, com ou sem êxito. Um caso aberto em maio e encerrado hoje conta hoje, não em maio.' }),
      cartaoNumero({ ic: 'trending-up', rotulo: 'Taxa de êxito', valor: pct(exito, comDesfecho.length), apoio: comDesfecho.length ? `${exito} de ${comDesfecho.length} com desfecho` : 'sem desfecho registrado', estado: comDesfecho.length && exito / comDesfecho.length < 0.5 ? 'pendente' : null,
        texto: 'Dos encerrados no período (pelo dia em que encerraram) com desfecho registrado, quantos terminaram a favor do cliente. Desistência e arquivamento não entram na conta. Com poucos desfechos, diz pouco.' }),
      cartaoNumero({ ic: 'activity', rotulo: 'Em andamento', valor: ativos.length, apoio: `foto de agora, em ${Object.keys(N.ETAPAS).length - 1} etapas`,
        texto: 'Casos abertos agora, em qualquer etapa antes de Encerrado. É uma foto de hoje: o período não recorta este número, porque não existe "em andamento de 30 dias atrás" gravado.' }),
      cartaoNumero({ ic: 'hourglass', rotulo: 'Acima da meta', valor: ativos.filter(acimaDaMeta).length, apoio: 'parados além da meta da etapa', estado: ativos.some(acimaDaMeta) ? 'pendente' : null,
        texto: 'Casos em andamento parados há mais dias do que a meta da etapa (adv producao). Foto de hoje, sem período. Cair é bom. Para ver quais são: Casos › Acima da meta da etapa.' }));
    return [numeros,
      cabecaSecao('Funil', 'A jornada dos casos que entraram no período: quantos chegaram a cada etapa, a conversão de uma etapa para a seguinte e a média de dias dos que estão parados nela agora. Clique numa etapa para ver os casos.'),
      funilDoPeriodo(entraram),
      cabecaSecao('Benefício', 'Os casos do período por benefício: quantos entraram, quantos encerraram e quantos terminaram com êxito. Clique numa linha para ver os casos.'),
      tabelaPorBeneficio(lista)];
  }
  function funilDoPeriodo(coorte) {
    const etapas = Object.keys(N.ETAPAS);
    if (!coorte.length) return el('div', { slot: 'report-card' }, el('p', { class: 'suave', text: `Nenhum caso entrou de ${dataBR(intervaloDoPeriodo()[0])} a ${dataBR(intervaloDoPeriodo()[1])}.` }));
    // Item 192 (LíderHub: o funil lê o histórico de movimentações): chegou = passou pela etapa (caso.historico), não
    // "está numa etapa depois dela"; quem pulou aparece como "N pulou" no lugar da conversão. Sem histórico (protótipo),
    // a etapa de hoje.
    const passouPor = (c, e) => (Array.isArray(c.passou) ? c.passou.includes(e) : etapas.indexOf(c.etapa) >= etapas.indexOf(e));
    const chegou = etapas.map((e) => coorte.filter((c) => passouPor(c, e)).length);
    const pulou = etapas.map((e) => coorte.filter((c) => (c.puladas || []).includes(e)).length);
    const media = (e) => { const l = coorte.filter((c) => c.etapa === e && e !== 'encerrado'); return l.length ? Math.round(l.reduce((t, c) => t + (c.parado_dias || 0), 0) / l.length) : null; };
    return el('div', { slot: 'report-card' },
      el('div', { slot: 'report-card-cabecalho' }, el('h3', { text: 'Funil do período' }), el('span', { class: 'peq suave', text: `${coorte.length} caso${coorte.length > 1 ? 's' : ''} que entraram · pelas passagens de etapa · clique numa etapa para ver os casos` })),
      funilComCauda(etapas, chegou, pulou, media, coorte.length));
  }
  /**
   * Item 284: as etapas seguidas com 0 no fim viram uma coluna "+N etapas sem casos", que abre ao clicar (antes empurravam
   * o fim do funil para fora da tela). Só corta com 2 ou mais etapas vazias no fim.
   */
  function funilComCauda(etapas, chegou, pulou, media, total) {
    let ult = chegou.length - 1;
    while (ult > 0 && !chegou[ult]) ult--;
    const vazias = etapas.length - 1 - ult;
    if (vazias < 2 || E.funilTudo) {
      const f = desenhoDoFunil(etapas, chegou, pulou, media, total);
      return vazias < 2 ? f : el('div', { slot: 'report-funnel-com-cauda' }, f, botao(`Recolher as ${vazias} etapas sem casos`, { variante: 'fantasma', compacto: true, icone: 'chevrons-left', on: { click: () => { E.funilTudo = false; conteudo(rota()); } } }));
    }
    const corte = ult + 1;
    return el('div', { slot: 'report-funnel-com-cauda' },
      desenhoDoFunil(etapas.slice(0, corte), chegou.slice(0, corte), pulou.slice(0, corte), media, total),
      el('button', { type: 'button', slot: 'report-funnel-mais', title: etapas.slice(corte).map(nomeEtapa).join(', '), 'aria-label': `Mostrar mais ${vazias} etapas sem casos: ${etapas.slice(corte).map(nomeEtapa).join(', ')}`, on: { click: () => { E.funilTudo = true; conteudo(rota()); } } },
        el('strong', { text: `+${vazias}` }), el('span', { text: 'etapas sem casos' }), icone('chevrons-right')));
  }
  /**
   * Item 192, desenho (LíderHub, referencia-ui/20: "O gráfico de funil, por dentro"): uma coluna de 139 por etapa com
   * bolinha, nome, N casos, selo "N% do topo" e selo de tempo; embaixo, a faixa que afina da primeira etapa para as
   * seguintes e, entre as etapas, a pílula da passagem (conversão) ou o aviso âmbar "↑ N pulou". Rola na horizontal.
   */
  function desenhoDoFunil(etapas, chegou, pulou, media, total) {
    const L = 139; const A = 96; const n = etapas.length; const topo = Math.max(1, chegou[0] || total);
    // Altura de cada etapa proporcional ao topo, com um fio mínimo para a etapa vazia continuar visível.
    const alt = chegou.map((v) => Math.max(v ? 6 : 2, (v / topo) * A));
    let d = `M0 ${(A - alt[0]) / 2}`;
    for (let i = 0; i < n; i++) {
      const x0 = i * L; const y = (A - alt[i]) / 2;
      if (i) { const yAnt = (A - alt[i - 1]) / 2; d += ` C${x0 - L * 0.35} ${yAnt} ${x0 - L * 0.15} ${y} ${x0} ${y}`; }
      d += ` L${x0 + L * 0.6} ${y}`;
    }
    d += ` L${n * L} ${(A - alt[n - 1]) / 2} L${n * L} ${(A + alt[n - 1]) / 2}`;
    for (let i = n - 1; i >= 0; i--) {
      const x0 = i * L; const y = (A + alt[i]) / 2;
      d += ` L${x0 + L * 0.6} ${y} L${x0} ${y}`;
      if (i) { const yAnt = (A + alt[i - 1]) / 2; d += ` C${x0 - L * 0.15} ${y} ${x0 - L * 0.35} ${yAnt} ${x0 - L * 0.4} ${yAnt}`; }
    }
    d += ' Z';
    const NS = 'http://www.w3.org/2000/svg';
    const svg = document.createElementNS(NS, 'svg');
    svg.setAttribute('viewBox', `0 0 ${n * L} ${A}`); svg.setAttribute('width', String(n * L)); svg.setAttribute('height', String(A)); svg.setAttribute('aria-hidden', 'true');
    svg.setAttribute('data-slot', 'report-funnel-faixa');
    const area = document.createElementNS(NS, 'path'); area.setAttribute('d', d); svg.append(area);
    for (let i = 1; i < n; i++) { const linha = document.createElementNS(NS, 'line'); Object.entries({ x1: i * L, x2: i * L, y1: 0, y2: A }).forEach(([k, v]) => linha.setAttribute(k, String(v))); svg.append(linha); }
    const tempo = (m) => (m == null ? '—' : m < 1 ? '<1 dia' : `${m} dia${m > 1 ? 's' : ''}`);
    return el('div', { slot: 'report-funnel', style: `--etapas:${n};--coluna:${L}px` },
      el('div', { slot: 'report-funnel-colunas' }, etapas.map((e, i) => {
        const m = media(e);
        return el('button', { type: 'button', slot: 'report-funnel-stage', 'data-portao': N.PORTOES[e] ? true : null,
          'aria-label': `${nomeEtapa(e)}: ${chegou[i]} casos, ${pct(chegou[i], topo)} do topo${pulou[i] ? `, ${pulou[i]} pularam esta etapa` : i ? `, ${pct(chegou[i], chegou[i - 1])} da etapa anterior` : ''}${m != null ? `, ${m} dias em média` : ''}. Ver os casos na etapa.`,
          on: { click: irParaLista('etapa', e) } },
          el('span', { slot: 'report-funnel-nome' }, el('i', { slot: 'report-funnel-ponto', 'aria-hidden': 'true' }), el('span', { text: nomeEtapa(e) })),
          el('span', { slot: 'report-funnel-numero' }, el('strong', { text: String(chegou[i]) }), el('span', { class: 'peq suave', text: chegou[i] === 1 ? 'caso' : 'casos' })),
          el('span', { slot: 'report-funnel-selos' }, selo(`${pct(chegou[i], topo)} do topo`, null, 'percent'), selo(tempo(m), null, 'clock')));
      })),
      el('div', { slot: 'report-funnel-desenho' }, svg,
        etapas.slice(1).map((e, j) => { const i = j + 1;
          return el('span', { slot: 'report-funnel-passagem', 'data-pulou': pulou[i] ? '' : null, style: `left:${i * L}px`, 'aria-hidden': 'true', title: pulou[i] ? `${plural(pulou[i], 'caso')} ${pulou[i] === 1 ? 'pulou' : 'pularam'} ${nomeEtapa(e)}` : `De ${nomeEtapa(etapas[i - 1])} para ${nomeEtapa(e)}` },
            pulou[i] ? `↑ ${pulou[i]} pulou` : pct(chegou[i], chegou[i - 1])); })));
  }
  function tabelaPorBeneficio(lista) {
    const linhas = Object.keys(N.BENEFICIOS).map((b) => {
      const l = lista.filter((c) => c.beneficio === b);
      const ent = l.filter((c) => noPeriodo(c.criado_em)).length;
      const enc = l.filter((c) => noPeriodo(c.encerrado_em));
      const comD = enc.filter((c) => tipoDesfecho(c) && tipoDesfecho(c) !== 'neutro');
      return { b, ent, enc: enc.length, exito: comD.filter((c) => tipoDesfecho(c) === 'favoravel').length, comD: comD.length, ativos: l.filter((c) => c.etapa !== 'encerrado').length };
    }).filter((x) => x.ent || x.enc || x.ativos).sort((a, b) => b.ativos + b.ent - (a.ativos + a.ent));
    if (!linhas.length) return el('div', { slot: 'report-card' }, el('p', { class: 'suave', text: 'Nenhum caso.' }));
    const totalAtivos = linhas.reduce((t, x) => t + x.ativos, 0);
    const max = Math.max(1, ...linhas.map((x) => x.ativos));
    const cores = ['var(--primaria)', 'var(--assinado-ink)', 'var(--novo-ink)', 'var(--pendente-ink)', 'var(--urgente-ink)', 'var(--texto-suave)'];
    const csvBen = () => baixarCsv('relatorio-beneficio', ['Benefício', 'Em andamento', 'Entraram', 'Encerrados', 'Com êxito', 'Com desfecho'], linhas.map((x) => [nomeBeneficio(x.b), x.ativos, x.ent, x.enc, x.exito, x.comD]));
    return el('div', { slot: 'report-card' },
      el('div', { style: 'display:flex;justify-content:flex-end' }, botao('Exportar planilha', { variante: 'fantasma', icone: 'download', on: { click: csvBen } })),
      el('div', { slot: 'report-share-bar', role: 'img', 'aria-label': `Em andamento por benefício: ${linhas.filter((x) => x.ativos).map((x) => `${nomeBeneficio(x.b)} ${x.ativos}`).join(', ')}` },
        linhas.filter((x) => x.ativos).map((x, i) => el('i', { title: `${nomeBeneficio(x.b)}: ${x.ativos}`, style: `flex:${x.ativos};background:${cores[i % cores.length]}` }))),
      el('div', { slot: 'record-table-frame' }, el('table', { slot: 'record-table' },
        el('thead', {}, el('tr', {}, ['Benefício', 'Em andamento', 'Entraram', 'Encerrados', 'Êxito'].map((t) => el('th', { scope: 'col', text: t })))),
        el('tbody', {}, linhas.map((x, i) => el('tr', { tabindex: '0', on: { click: irParaLista('beneficio', x.b), keydown: (e) => { if (e.key === 'Enter') irParaLista('beneficio', x.b)(); } } },
          el('td', {}, el('span', { class: 'linha' }, el('i', { slot: 'report-cor', style: x.ativos ? `background:${cores[linhas.filter((y) => y.ativos).indexOf(x) % cores.length]}` : null }), nomeBeneficio(x.b))),
          el('td', {}, el('span', { slot: 'report-in-cell' }, el('span', { text: String(x.ativos) }), el('i', { style: `width:${(x.ativos / max) * 100}%` }))),
          el('td', { text: String(x.ent) }), el('td', { text: String(x.enc) }), el('td', { text: x.comD ? `${pct(x.exito, x.comD)} (${x.exito}/${x.comD})` : '—' })))),
        el('tfoot', {}, el('tr', {}, el('th', { scope: 'row', text: `Total · ${linhas.length} benefício${linhas.length > 1 ? 's' : ''}` }), el('td', { text: String(totalAtivos) }),
          el('td', { text: String(linhas.reduce((t, x) => t + x.ent, 0)) }), el('td', { text: String(linhas.reduce((t, x) => t + x.enc, 0)) }),
          el('td', { text: pct(linhas.reduce((t, x) => t + x.exito, 0), linhas.reduce((t, x) => t + x.comD, 0)) }))))));
  }
  function relatorioEquipe(lista) {
    const pessoas = [...new Set([...D.equipe, ...lista.map((c) => c.responsavel || '')])];
    const linhas = pessoas.map((p) => {
      const l = lista.filter((c) => (c.responsavel || '') === p);
      const at = l.filter((c) => c.etapa !== 'encerrado');
      const enc = l.filter((c) => noPeriodo(c.encerrado_em));
      const comD = enc.filter((c) => tipoDesfecho(c) && tipoDesfecho(c) !== 'neutro');
      const media = at.length ? Math.round(at.reduce((t, c) => t + (c.parado_dias || 0), 0) / at.length) : null;
      return { p, at: at.length, urg: at.filter((c) => estadoCaso(c) === 'urgente').length, acima: at.filter(acimaDaMeta).length, sem: at.filter((c) => !c.proxima_acao?.descricao).length,
        ent: l.filter((c) => noPeriodo(c.criado_em)).length, enc: enc.length, exito: comD.filter((c) => tipoDesfecho(c) === 'favoravel').length, comD: comD.length, media };
    }).filter((x) => x.at || x.ent || x.enc);
    const n = (v, est) => el('td', { 'data-estado': v && est ? est : null, text: String(v) });
    // Cores contra a média do escritório (item 55): até a média verde, até 1,5× âmbar, acima disso vermelho.
    const comMedia = linhas.filter((x) => x.media != null);
    const mediaGeral = comMedia.length ? comMedia.reduce((t, x) => t + x.media, 0) / comMedia.length : null;
    const corMedia = (m) => (m == null || mediaGeral == null ? null : m <= mediaGeral ? 'assinado' : m <= mediaGeral * 1.5 ? 'pendente' : 'urgente');
    const csvEq = () => baixarCsv('relatorio-equipe', ['Responsável', 'Em andamento', 'Urgentes', 'Acima da meta', 'Sem próxima ação', 'Dias na etapa (média)', 'Entraram', 'Encerrados', 'Com êxito', 'Com desfecho'], linhas.map((x) => [semFict(x.p) || 'Sem responsável', x.at, x.urg, x.acima, x.sem, x.media ?? '', x.ent, x.enc, x.exito, x.comD]));
    return [el('div', { style: 'display:flex;justify-content:flex-end' }, botao('Exportar planilha', { variante: 'fantasma', icone: 'download', on: { click: csvEq } })),
      cabecaSecao('Por responsável', 'Carga e resultado de cada pessoa: casos em andamento agora (com urgentes, acima da meta e sem próxima ação) e, no período, quantos entraram e encerraram e a taxa de êxito. Clique numa linha para ver os casos da pessoa.'),
      el('div', { slot: 'record-table-frame' }, el('table', { slot: 'record-table', 'aria-label': 'Resultado por responsável' },
        el('thead', {}, el('tr', {}, ['Responsável', 'Em andamento', 'Urgentes', 'Acima da meta', 'Sem próxima ação', 'Dias na etapa (média)', 'Entraram', 'Encerrados', 'Êxito'].map((t) => el('th', { scope: 'col', text: t })))),
        el('tbody', {}, linhas.map((x) => el('tr', { tabindex: '0', on: { click: irParaLista('responsavel', x.p), keydown: (e) => { if (e.key === 'Enter') irParaLista('responsavel', x.p)(); } } },
          el('td', {}, x.p ? el('span', { class: 'linha' }, avatar(x.p, { p: true }), semFict(x.p)) : el('span', { class: 'suave', text: 'Sem responsável' })),
          n(x.at), n(x.urg, 'urgente'), n(x.acima, 'pendente'), n(x.sem, 'pendente'), el('td', { 'data-estado': corMedia(x.media), title: mediaGeral != null ? `média do escritório: ${emDias(Math.round(mediaGeral))}` : null, text: x.media == null ? '—' : `${emDias(x.media)}` }),
          n(x.ent), n(x.enc), el('td', { text: x.comD ? `${pct(x.exito, x.comD)} (${x.exito}/${x.comD})` : '—' })))))),
      el('div', { slot: 'report-chart-row' }, cargaDaEquipe(linhas), destaquesDaEquipe(linhas)),
      el('p', { class: 'peq suave', text: `A pessoa conta pelo responsável do caso. Dias na etapa: verde até a média do escritório (${mediaGeral != null ? emDias(Math.round(mediaGeral)) : '—'}), âmbar até 1,5×, vermelho acima.` })];
  }
  /**
   * Distribuição da carga (item 131; LíderHub: "Quanto cada pessoa puxou do período"): os casos em andamento por
   * responsável, total no centro, "Sem responsável" à parte e cada linha leva à Lista filtrada.
   */
  function cargaDaEquipe(linhas) {
    const com = linhas.filter((x) => x.p && x.at).sort((a, b) => b.at - a.at);
    const sem = linhas.find((x) => !x.p)?.at || 0;
    const total = com.reduce((t, x) => t + x.at, 0) + sem;
    const cab = el('div', { slot: 'report-card-cabecalho' }, el('span', { slot: 'report-stat-icone' }, icone('users')), el('div', { style: 'margin-right:auto' }, el('h3', { text: 'Distribuição da carga' }), el('div', { class: 'peq suave', text: 'Quanto cada pessoa tem em andamento agora' })));
    if (!total) return el('section', { slot: 'report-chart-card' }, cab, el('p', { class: 'peq suave', text: '— Ninguém com casos: nenhum caso em andamento agora.' }));
    let acc = 0;
    const grau = (q) => (q / total) * 360;
    const fatias = [...com.map((x, i) => [x.at, CORES_PESSOA[i % CORES_PESSOA.length]]), ...(sem ? [[sem, 'var(--borda-forte)']] : [])].map(([q, cor]) => { const a = acc; acc += q; return `${cor} ${grau(a)}deg ${grau(acc)}deg`; });
    const linhaLegenda = (nome, q, cor, alvo) => el('li', {}, el('button', { type: 'button', slot: 'report-legenda-botao', 'aria-label': `${nome}: ${q} caso${q > 1 ? 's' : ''} (${pct(q, total)}). Ver na Lista.`, on: { click: irParaLista('responsavel', alvo) } },
      el('i', { style: `background:${cor}` }), el('span', { text: nome }), el('strong', { text: String(q) }), el('span', { class: 'peq suave', text: pct(q, total) })));
    return el('section', { slot: 'report-chart-card' }, cab,
      el('div', { slot: 'report-donut-area' },
        el('div', { slot: 'report-donut-centro' },
          el('div', { slot: 'report-donut', role: 'img', 'aria-label': `${total} casos em andamento: ${com.map((x) => `${semFict(x.p)} ${x.at}`).concat(sem ? [`sem responsável ${sem}`] : []).join(', ')}`, style: `background:conic-gradient(${fatias.join(', ')})` }),
          el('span', { 'aria-hidden': 'true' }, el('strong', { text: String(total) }), el('small', { text: total === 1 ? 'caso' : 'casos' }))),
        el('ul', { slot: 'report-donut-legend' }, com.map((x, i) => linhaLegenda(semFict(x.p), x.at, CORES_PESSOA[i % CORES_PESSOA.length], x.p)),
          sem ? linhaLegenda('Sem responsável', sem, 'var(--borda-forte)', '') : null)),
      el('div', { slot: 'report-card-pe' }, el('span', { class: 'peq suave', text: `${total} caso${total > 1 ? 's' : ''} em andamento, de toda a equipe` }),
        el('button', { type: 'button', slot: 'link-seta', on: { click: () => { E.filtros = {}; E.visao = 'lista'; E.visaoSalva = null; conteudo(rota()); } } }, 'Ver na Lista', icone('arrow-up-right'))));
  }
  /**
   * Destaques do período (item 132; LíderHub: "Quem se destacou em cada métrica"): pelo que o adv mede. Sem quem
   * destacar, "— Ninguém em destaque" e o motivo.
   */
  function destaquesDaEquipe(linhas) {
    const pessoas = linhas.filter((x) => x.p);
    const melhor = (l, v) => l.reduce((m, x) => (m == null || v(x) > v(m) ? x : m), null);
    const item = (ic, titulo, x, valor, vazio) => el('li', { slot: 'destaque' }, el('span', { slot: 'report-stat-icone' }, icone(ic)),
      el('div', {}, el('div', { class: 'peq suave', text: titulo }),
        x ? el('div', { class: 'linha' }, avatar(x.p, { p: true }), el('strong', { text: semFict(x.p) })) : el('div', { class: 'suave', text: '— Ninguém em destaque' }),
        el('div', { class: 'peq suave', text: x ? valor : vazio })));
    const enc = melhor(pessoas.filter((x) => x.enc), (x) => x.enc);
    const totEnc = pessoas.reduce((t, x) => t + x.enc, 0);
    const exito = melhor(pessoas.filter((x) => x.comD >= 3), (x) => x.exito / x.comD + x.comD / 1e4);
    const agil = melhor(pessoas.filter((x) => x.media != null && x.at >= 2), (x) => -x.media);
    const ent = melhor(pessoas.filter((x) => x.ent), (x) => x.ent);
    const totEnt = pessoas.reduce((t, x) => t + x.ent, 0);
    return el('section', { slot: 'report-chart-card' },
      el('div', { slot: 'report-card-cabecalho' }, el('span', { slot: 'report-stat-icone' }, icone('trophy')), el('div', { style: 'margin-right:auto' }, el('h3', { text: 'Destaques do período' }), el('div', { class: 'peq suave', text: 'Quem se destacou em cada medida' }))),
      el('ul', { slot: 'destaques' },
        item('circle-check', 'Encerrou mais', enc, enc && `${enc.enc} caso${enc.enc > 1 ? 's' : ''} · ${pct(enc.enc, totEnc)} do que a equipe encerrou`, 'nenhum caso encerrado no período'),
        item('trending-up', 'Maior taxa de êxito', exito, exito && `${pct(exito.exito, exito.comD)} (${exito.exito} de ${exito.comD} com desfecho)`, 'ninguém com 3 ou mais desfechos registrados no período'),
        item('hourglass', 'Menos dias parados', agil, agil && `${emDias(agil.media)} na etapa, em média, com ${agil.at} casos`, 'ninguém com 2 ou mais casos em andamento'),
        item('plus', 'Recebeu mais casos', ent, ent && `${ent.ent} caso${ent.ent > 1 ? 's' : ''} · ${pct(ent.ent, totEnt)} dos que entraram`, 'nenhum caso entrou no período com responsável')));
  }
  function relatorioDesfechos(lista) {
    const enc = lista.filter((c) => noPeriodo(c.encerrado_em));
    const por = (t) => enc.filter((c) => tipoDesfecho(c) === t);
    const fav = por('favoravel'), parc = por('parcial'), desf = por('desfavoravel'), neutro = por('neutro');
    const sem = enc.filter((c) => !c.desfecho);
    const base = fav.length + parc.length + desf.length;
    const valor = enc.reduce((t, c) => t + (Number.isFinite(c.desfecho?.valor) ? c.desfecho.valor : 0), 0);
    const contagem = Object.entries(N.DESFECHOS).map(([k, v]) => [k, v, enc.filter((c) => c.desfecho?.resultado === k).length]).filter(([, , q]) => q);
    const corTipo = { favoravel: 'var(--assinado-ink)', parcial: 'var(--novo-ink)', desfavoravel: 'var(--urgente-ink)', neutro: 'var(--texto-suave)' };
    let acc = 0;
    const grau = (q) => (q / Math.max(1, enc.length)) * 360;
    const fatias = contagem.map(([, v, q]) => { const a = acc; acc += q; return `${corTipo[v.tipo]} ${grau(a)}deg ${grau(acc)}deg`; });
    const semDesf = sem.length ? `${fatias.length ? ', ' : ''}var(--borda-forte) ${grau(acc)}deg 360deg` : '';
    const porBeneficio = Object.keys(N.BENEFICIOS).map((b) => { const l = enc.filter((c) => c.beneficio === b && tipoDesfecho(c) && tipoDesfecho(c) !== 'neutro'); return [b, l.filter((c) => tipoDesfecho(c) === 'favoravel').length, l.length]; }).filter(([, , t]) => t);
    return [cabecaSecao('Desfechos', 'Como terminaram os casos encerrados no período, pelo desfecho registrado com adv caso desfecho. Desistência e arquivamento ficam fora da taxa de êxito.'),
      el('div', { slot: 'report-stat-row', 'data-colunas': 4 },
        cartaoNumero({ ic: 'trending-up', rotulo: 'Com êxito', valor: fav.length, apoio: valor ? `${reais(valor)} recuperados` : 'concedido, procedente ou acordo', texto: 'Concedido, procedente ou acordo, pelo dia do encerramento dentro do período. O valor recuperado soma só o que foi registrado no desfecho.' }),
        cartaoNumero({ ic: 'trending-down', rotulo: 'Sem êxito', valor: desf.length, apoio: parc.length ? `e ${parc.length} parcial${parc.length > 1 ? 'is' : ''}` : 'indeferido ou improcedente', estado: desf.length ? 'urgente' : null, texto: 'Indeferido ou improcedente, pelo dia do encerramento dentro do período. Cair é bom. Vale olhar a nota do desfecho e se cabe recurso ou novo pedido.' }),
        cartaoNumero({ ic: 'percent', rotulo: 'Taxa de êxito', valor: pct(fav.length, base), apoio: base ? `${fav.length} de ${base}${base < 5 ? ' (amostra pequena)' : ''}` : 'sem desfecho no período', texto: 'Com êxito dividido por (com êxito + parcial + sem êxito). Desistência e arquivamento ficam fora, por isso a soma dos cartões não bate com Encerrados. É a mesma conta do adv producao.' }),
        cartaoNumero({ ic: 'circle-question-mark', rotulo: 'Sem desfecho', valor: sem.length, apoio: 'encerrados sem resultado registrado', estado: sem.length ? 'pendente' : null, texto: 'Casos encerrados no período sem o resultado registrado. Cair é bom: quanto maior, menos dá para confiar na taxa. Registre com adv caso desfecho.' })),
      cabecaSecao('Resultado e benefício', 'Duas leituras dos mesmos encerramentos: o resultado registrado, em fatias, e a taxa de êxito por benefício.'),
      el('div', { slot: 'report-chart-row' },
        el('section', { slot: 'report-chart-card' }, el('div', { slot: 'report-card-cabecalho' }, el('span', { slot: 'report-stat-icone' }, icone('scale')), el('h3', { text: 'Resultados' }), el('span', { class: 'peq suave', text: `${enc.length} encerrado${enc.length === 1 ? '' : 's'}` })),
          enc.length ? el('div', { slot: 'report-donut-area' },
            el('div', { slot: 'report-donut', role: 'img', 'aria-label': contagem.map(([, v, q]) => `${v.nome} ${q}`).concat(sem.length ? [`sem desfecho ${sem.length}`] : []).join(', '), style: `background:conic-gradient(${fatias.join(', ')}${semDesf})` }),
            el('ul', { slot: 'report-donut-legend' }, contagem.map(([, v, q]) => el('li', {}, el('i', { style: `background:${corTipo[v.tipo]}` }), el('span', { text: v.nome }), el('strong', { text: String(q) }))),
              sem.length ? el('li', {}, el('i', { style: 'background:var(--borda-forte)' }), el('span', { text: 'Sem desfecho' }), el('strong', { text: String(sem.length) })) : null))
            : el('p', { class: 'suave', text: 'Nenhum caso encerrou no período.' })),
        // Onde termina sem êxito (item 54): a etapa em que o caso estava antes de ir para Encerrado.
        el('section', { slot: 'report-chart-card' }, el('div', { slot: 'report-card-cabecalho' }, el('span', { slot: 'report-stat-icone' }, icone('kanban')), el('h3', { text: 'Onde termina sem êxito' }), el('span', { class: 'peq suave', text: 'etapa antes do encerramento' })),
          desf.length ? Object.entries(desf.reduce((t, c) => { const e = c.etapa_antes_encerrar || '?'; t[e] = (t[e] || 0) + 1; return t; }, {})).sort((a, b) => b[1] - a[1]).map(([e, q]) => el('div', { slot: 'report-barra', 'data-estado': 'urgente' }, el('span', { text: e === '?' ? 'sem registro' : nomeEtapa(e) }), el('i', { style: `width:${(q / desf.length) * 100}%` }), el('span', { text: String(q) })))
            : el('p', { class: 'suave', text: 'Nenhum caso sem êxito no período.' })),
        el('section', { slot: 'report-chart-card' }, el('div', { slot: 'report-card-cabecalho' }, el('span', { slot: 'report-stat-icone' }, icone('briefcase')), el('h3', { text: 'Êxito por benefício' }), el('span', { class: 'peq suave', text: 'com desfecho' })),
          porBeneficio.length ? porBeneficio.map(([b, f, t]) => el('div', { slot: 'report-barra', 'data-estado': f / t < 0.5 ? 'pendente' : null }, el('span', { text: nomeBeneficio(b) }), el('i', { style: `width:${(f / t) * 100}%` }), el('span', { text: `${f}/${t}` })))
            : el('p', { class: 'suave', text: 'Sem desfecho registrado no período.' }))),
      neutro.length ? el('p', { class: 'peq suave', text: `${neutro.length} desistência${neutro.length > 1 ? 's' : ''} ou arquivamento${neutro.length > 1 ? 's' : ''} no período, fora da taxa.` }) : null];
  }
  function barraEmMassa() {
    if (!E.marcados.size) return null;
    const sel = D.casos.filter((c) => E.marcados.has(c.id));
    const lote = (acaoLote) => () => fazer(`adv lote ${acaoLote} --casos ${sel.map((c) => c.id).join(',')}`, { acao: 'lote', sub: acaoLote, casos: sel.map((c) => c.id) });
    return el('div', { slot: 'bulk-actions-bar', role: 'toolbar', 'aria-label': 'Ações nos casos marcados' },
      el('strong', { text: `${sel.length} marcado${sel.length > 1 ? 's' : ''}` }),
      botao('Remarcar ação', { escrita: true, icone: 'calendar', on: { click: () => remarcar(sel) } }),
      botao('Nova anotação', { escrita: true, icone: 'sticky-note', on: { click: () => anotar(sel) } }),
      botao('Conferir documentos', { escrita: true, icone: 'files', on: { click: lote('documentos') } }),
      botao('Gerar resumo', { escrita: true, icone: 'file-text', on: { click: lote('resumo') } }),
      botao('Exportar marcados', { icone: 'download', on: { click: () => exportarCsv(sel, 'casos-marcados') } }),
      E.visao !== 'lista' ? botao('Ver na Lista', { icone: 'list', on: { click: () => { E.visao = 'lista'; conteudo(rota()); } } }) : null,
      botao('Desmarcar todos', { variante: 'fantasma', soIcone: true, icone: 'x', on: { click: () => { E.marcados.clear(); conteudo(rota()); } } }));
  }

