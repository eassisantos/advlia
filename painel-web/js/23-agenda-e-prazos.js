  // ---------- Agenda e prazos ----------
  /** Agenda e prazos da janela de 14 dias. No protótipo (sem essas listas), saem dos casos. */
  function dadosAgenda() {
    if (D.agenda && D.prazos) return { agenda: D.agenda, prazos: D.prazos };
    return {
      agenda: D.casos.filter((c) => c.agenda).map((c) => ({ caso: c.id, apelido: c.apelido, tipo: c.agenda.tipo, tipo_id: 'outro', data: c.agenda.data, hora: '', local: '', a_confirmar: false, avisado_7d: diasAte(c.agenda.data) > 7, avisado_1d: false, faltam: diasAte(c.agenda.data) })),
      prazos: D.casos.filter((c) => c.prazo).map((c) => ({ caso: c.id, apelido: c.apelido, descricao: c.prazo.descricao, vencimento: c.prazo.data, interno: '', origem: '', conferido: c.prazo.conferido, faltam: diasAte(c.prazo.data), nivel: c.prazo.nivel })),
    };
  }
  function telaAgenda(filtro) {
    const f = FILTROS_PRAZO[filtro] || FILTROS_PRAZO.agenda;
    const ag = dadosAgenda();
    const limite = new Date(Date.parse(`${HOJE}T12:00:00Z`) + 14 * 86_400_000).toISOString().slice(0, 10);
    let itens = [
      ...ag.agenda.map((e) => ({ tipo: 'compromisso', data: e.data, ordem: e.hora || '99', e })),
      ...ag.prazos.map((p) => ({ tipo: 'prazo', data: p.vencimento, ordem: '00', p })),
      ...(filtro === 'agenda' ? D.casos.filter((c) => c.etapa !== 'encerrado' && c.proxima_acao?.descricao && c.proxima_acao.data && c.proxima_acao.data <= limite).map((c) => ({ tipo: 'acao', data: c.proxima_acao.data, ordem: '50', c })) : []),
    ].filter(f.fn);
    // Um filtro só (redesenho de 03/12/2026): chips de tipo com contagem e a pessoa. O tipo de compromisso só aparece
    // com "Compromissos" escolhido.
    // Item 231: a equipe abre em "Meus" (o que é dela), a advogada em "Todos". A escolha fica na URL (item 232).
    const pessoa = filtro === 'agenda' ? (E.pessoaAgenda ?? pessoaPadraoAgenda()) : '';
    const todosItens = itens;
    if (pessoa) itens = itens.filter((i) => respDoItem(i) === pessoa);
    const contaTipo = (t) => itens.filter((i) => t === 'tudo' || i.tipo === t).length;
    const so = filtro === 'agenda' ? (E.filtroAgenda || 'tudo') : 'tudo';
    if (so !== 'tudo') itens = itens.filter((i) => i.tipo === so);
    const tipoAg = filtro === 'agenda' && so === 'compromisso' ? (E.tipoAgenda || '') : '';
    if (tipoAg) itens = itens.filter((i) => i.tipo === 'compromisso' && i.e.tipo_id === tipoAg);
    const visao = filtro === 'agenda' ? (E.agendaVisao || 'lista') : 'lista';
    itens.sort((a, b) => a.data.localeCompare(b.data) || a.ordem.localeCompare(b.ordem));
    // Grupos: Vencidos · Hoje · Amanhã · Esta semana · Depois; as próximas ações internas que não venceram vão para
    // "Ações da equipe", recolhido no começo (o prazo processual e o compromisso vêm antes).
    const fimSemana = somaDias(HOJE, 6 - ((new Date(`${HOJE}T12:00:00Z`).getUTCDay() + 6) % 7));
    const grupoDe = (i) => (i.data < HOJE ? 'vencidos' : i.tipo === 'acao' && so === 'tudo' ? 'acoes' : i.data === HOJE ? 'hoje' : diasAte(i.data) === 1 ? 'amanha' : i.data <= fimSemana ? 'semana' : 'depois');
    const ORDEM_GRUPOS = ['vencidos', 'hoje', 'amanha', 'semana', 'depois', 'acoes'];
    const grupos = ORDEM_GRUPOS.map((chave) => ({ chave, itens: itens.filter((i) => grupoDe(i) === chave) })).filter((g) => g.itens.length);
    const tituloGrupo = (k) => ({ vencidos: 'Vencidos', hoje: 'Hoje', amanha: 'Amanhã', semana: 'Esta semana', depois: 'Depois', acoes: 'Ações da equipe' })[k];
    const chip = (v, t) => el('button', { type: 'button', slot: 'filter-pill', 'aria-pressed': String(so === v), title: v === 'tudo' ? 'Prazos, compromissos e próximas ações dos próximos 14 dias' : `Só ${t.toLowerCase()} dos próximos 14 dias`, on: { click: () => { E.filtroAgenda = v; conteudo(rota()); } } }, t, ' ', contagem(contaTipo(v)));
    const ligados = (so !== 'tudo' ? 1 : 0) + (tipoAg ? 1 : 0) + (pessoa ? 1 : 0);
    const barra = el('div', { slot: 'toolbar', 'data-agenda': '' }, el('h1', { text: filtro === 'agenda' ? 'Agenda' : f.titulo }),
      filtro !== 'agenda' ? el('div', { slot: 'filter-pills' }, el('a', { slot: 'filter-pill', href: '#/prazos/agenda', title: 'Limpar filtro e ver toda a agenda (14 dias)' }, icone('arrow-left'), 'Toda a agenda')) : null,
      filtro === 'agenda' ? el('div', { slot: 'filter-pills', role: 'group', 'aria-label': 'Mostrar' }, chip('tudo', 'Tudo'), chip('prazo', 'Prazos'), chip('compromisso', 'Compromissos'), chip('acao', 'Ações')) : null,
      so === 'compromisso' ? el('select', { slot: 'select', 'data-tamanho': 'm', 'aria-label': 'Tipo de compromisso', on: { change: (e) => { E.tipoAgenda = e.target.value; conteudo(rota()); } } },
        [['', 'Todos os tipos'], ...Object.entries(N.COMPROMISSOS)].map(([v, t]) => el('option', { value: v, text: t, selected: (E.tipoAgenda || '') === v }))) : null,
      filtro === 'agenda' ? el('select', { slot: 'select', 'data-tamanho': 'm', 'aria-label': 'De quem', title: 'De quem é o item: o responsável do caso (na próxima ação, quem tem a ação)', on: { change: (e) => { E.pessoaAgenda = e.target.value; conteudo(rota()); } } },
        [['', 'Todos'], ...D.equipe.map((p) => [p, semFict(p) === semFict(D.usuario?.nome || '') ? `Meus (${semFict(p)})` : semFict(p)])].map(([v, t]) => el('option', { value: v, text: t, selected: pessoa === v }))) : null,
      filtro === 'agenda' && ligados ? el('button', { type: 'button', slot: 'filtros-ligados', title: 'Volta a mostrar tudo de todos', on: { click: () => { E.filtroAgenda = 'tudo'; E.tipoAgenda = ''; E.pessoaAgenda = ''; conteudo(rota()); } } },
        icone('x'), `${ligados} filtro${ligados > 1 ? 's' : ''} ligado${ligados > 1 ? 's' : ''}`) : null,
      el('span', { class: 'espaco' }),
      filtro === 'agenda' ? el('div', { slot: 'toggle-group', role: 'group', 'aria-label': 'Visão da agenda' },
        [['lista', 'Lista', 'list'], ['semana', 'Semana', 'calendar-days'], ['mes', 'Mês', 'calendar']].map(([v, t, ic]) => el('button', { type: 'button', 'aria-pressed': String(visao === v), 'aria-label': t, title: t, on: { click: () => { E.agendaVisao = v; conteudo(rota()); } } }, icone(ic), el('span', { class: 'rotulo-largo' }, t)))) : null,
      filtro === 'agenda' ? botao('Google Agenda', { escrita: true, variante: 'fantasma', icone: 'calendar-days', compacto: true, on: { click: previaGoogle } }) : null,
      botao('Novo compromisso', { variante: 'primario', icone: 'plus', compacto: true, on: { click: () => novoCompromisso() } }));
    E.agendaRecolhidos ||= new Set(['acoes']);
    E.grupoAgenda = null;
    const lista = grupos.length ? el('div', { slot: 'agenda-lista' }, grupos.map((g) => { const fechado = E.agendaRecolhidos.has(g.chave);
      return el('section', { slot: 'agenda-dia', 'aria-label': tituloGrupo(g.chave), 'data-fechado': fechado || null },
        el('h2', { slot: 'agenda-dia-titulo', 'data-estado': g.chave === 'vencidos' ? 'urgente' : null }, el('button', { type: 'button', 'aria-expanded': String(!fechado), on: { click: () => { fechado ? E.agendaRecolhidos.delete(g.chave) : E.agendaRecolhidos.add(g.chave); conteudo(rota()); } } }, icone(fechado ? 'chevron-right' : 'chevron-down'), tituloGrupo(g.chave)), contagem(g.itens.length, g.chave === 'vencidos' ? 'urgente' : null)),
        fechado ? null : el('ul', { slot: 'agenda-linhas' }, g.itens.map((i) => itemAgenda(i, g.chave)))); }))
      : vazio(filtro === 'agenda' ? 'Nada marcado para os próximos 14 dias.' : 'Nenhum prazo nesta lista.');
    // Item 238: o subtítulo diz o que a visão mostra.
    const subtitulo = filtro === 'agenda' ? el('p', { slot: 'agenda-subtitulo', class: 'peq suave', text: visao === 'lista'
      ? `O que vence nos próximos 14 dias, do mais urgente ao mais distante${pessoa ? `, de ${semFict(pessoa)}` : ''}. Clique numa linha para ver e mudar o item.`
      : `Calendário ${visao === 'semana' ? 'da semana' : 'do mês'}: compromissos na hora marcada${visao === 'semana' ? '; prazos, ações e o que não tem hora na faixa “dia inteiro”' : ''}${pessoa ? `, de ${semFict(pessoa)}` : ''}.` }) : null;
    // Item 226: o item abre num painel ao lado, com endereço próprio (?item=), sem tirar a lista da tela.
    const aberto = filtro === 'agenda' && E.agendaItem ? [...todosItens, ...itensDaAgendaSemFiltro()].find((i) => idItemAgenda(i) === E.agendaItem) : null;
    if (E.agendaItem && !aberto) E.agendaItem = null;
    const painel = aberto ? painelItemAgenda(aberto) : null;
    if (visao !== 'lista') return [barra, subtitulo, E.googlePlano ? cartaoGoogle() : null, gradeAgenda(itens, visao), painel];
    return [barra, subtitulo, E.googlePlano && filtro === 'agenda' ? cartaoGoogle() : null, painel, el('div', { slot: 'agenda-frame' }, lista,
      el('p', { class: 'peq suave', style: 'padding:0 16px 24px', text: 'Prazo é estimativa até alguém conferir: feriado local e portaria de suspensão não entram na conta. Intimações novas entram pela rotina de intimações (Gestão › Rotinas).' }))];
  }
  /** Item 231: a equipe abre a Agenda nos itens dela; a advogada (e o protótipo) em todos. */
  const pessoaPadraoAgenda = () => ((SESSAO?.papel || 'advogada') === 'advogada' || !D.equipe.includes(D.usuario?.nome) ? '' : D.usuario.nome);
  /** Endereço do item na Agenda (item 226): tipo, caso, data e o que o distingue no dia. */
  const idItemAgenda = (i) => [i.tipo, i.tipo === 'acao' ? i.c.id : (i.p || i.e).caso, i.data, i.tipo === 'prazo' ? i.p.descricao : i.tipo === 'compromisso' ? `${i.e.tipo_id}${i.e.hora || ''}` : ''].join('~');
  function itensDaAgendaSemFiltro() {
    const ag = dadosAgenda();
    return [...ag.agenda.map((e) => ({ tipo: 'compromisso', data: e.data, ordem: e.hora || '99', e })), ...ag.prazos.map((p) => ({ tipo: 'prazo', data: p.vencimento, ordem: '00', p })),
      ...D.casos.filter((c) => c.etapa !== 'encerrado' && c.proxima_acao?.descricao && c.proxima_acao.data).map((c) => ({ tipo: 'acao', data: c.proxima_acao.data, ordem: '50', c }))];
  }
  const abrirItemAgenda = (i) => { E.agendaItem = idItemAgenda(i); conteudo(rota()); };
  const fecharItemAgenda = () => { E.agendaItem = null; conteudo(rota()); };
  /** Item 233: data relativa ("amanhã", "em 3 dias", "venceu ontem"); a data inteira vai na dica. */
  function dataRelativa(iso, { vence = false } = {}) {
    const d = diasAte(iso);
    if (d === 0) return 'hoje';
    if (d === 1) return 'amanhã';
    if (d === -1) return vence ? 'venceu ontem' : 'ontem';
    if (d < 0) return vence ? `venceu há ${emDias(-d)}` : `há ${emDias(-d)}`;
    if (d <= 13) return `em ${emDias(d)}`;
    return `${SEMANA[new Date(`${iso}T12:00:00Z`).getUTCDay()]} ${curta(iso)}`;
  }
  const dataInteira = (iso, hora = '') => `${new Date(`${iso}T12:00:00Z`).toLocaleDateString('pt-BR', { weekday: 'long', day: '2-digit', month: '2-digit', year: 'numeric', timeZone: 'UTC' })}${hora ? `, ${hora}` : ''}`;
  /** Atalhos de remarcar (item 229), com a data ao lado; o calendário vem depois. */
  const atalhosDeData = () => { const dow = (iso) => (new Date(`${iso}T12:00:00Z`).getUTCDay() + 6) % 7; return [['Hoje', HOJE], ['Amanhã', somaDias(HOJE, 1)], ['Próxima segunda', somaDias(HOJE, 7 - dow(HOJE))], ['Em uma semana', somaDias(HOJE, 7)]]; };
  /** Lê a ficha do caso (com a referência de cada item) e roda `fn(k, item)`; no protótipo, só diz o que rodaria. */
  function comItemDoCaso(i, fn) {
    const id = (i.p || i.e).caso;
    const k = caso(id);
    if (!MODO_API || !k) { avisar('Protótipo: nada foi gravado. No servidor, isto edita o item do caso pela lista fechada (adv caso editar).'); return; }
    const achar = (det) => (i.tipo === 'prazo' ? (det.prazos || []).find((p) => p.descricao === i.p.descricao && p.vencimento === i.p.vencimento && !p.cumprido)
      : (det.agenda || []).find((e) => e.data === i.e.data && e.tipo_id === i.e.tipo_id && (e.hora || '') === (i.e.hora || '') && !e.realizado));
    const seguir = (det) => { const it = achar(det); if (!it?.item) { avisar('Não achei o item no caso: atualize a tela e tente de novo.', null, null, true); return; } fn(k, it); };
    if (k.detalhe) seguir(k.detalhe); else api(`/api/caso?id=${encodeURIComponent(id)}`).then((r) => { k.detalhe = r; seguir(r); }).catch((e) => avisar(`Não consegui ler o caso: ${e.message}`, null, null, true));
  }
  /**
   * Item 230: "Quando" num popover (data, hora e dia inteiro) com Cancelar e Aplicar. `aplicar({ data, hora })`; hora
   * vazia = dia inteiro. Os rótulos são em português (item 237).
   */
  function popoverQuando(ancora, { data = HOJE, hora = '' } = {}, aplicar, { min = HOJE } = {}) {
    popoverEm(ancora, 'quando', 'Quando', (r, fechar) => {
      const dia = el('input', { type: 'date', value: data, min, 'aria-label': 'Data', required: true });
      const hr = el('input', { type: 'time', value: hora, 'aria-label': 'Hora', disabled: !hora && data !== '' && ancora.dataset.diaInteiro === '1' });
      const inteiro = el('input', { type: 'checkbox', checked: !hora, 'aria-label': 'Dia inteiro (sem hora)' });
      hr.disabled = inteiro.checked;
      inteiro.addEventListener('change', () => { hr.disabled = inteiro.checked; if (!inteiro.checked) hr.focus(); });
      const atalhos = el('div', { slot: 'quando-atalhos', role: 'group', 'aria-label': 'Atalhos de data' }, atalhosDeData().map(([t, d]) => el('button', { type: 'button', 'aria-pressed': String(dia.value === d), title: dataInteira(d), on: { click: (e) => { dia.value = d; for (const b of e.currentTarget.parentElement.children) b.setAttribute('aria-pressed', String(b === e.currentTarget)); } } }, el('span', { text: t }), el('span', { class: 'suave', text: curta(d) }))));
      return [el('div', { slot: 'menu-cabecalho', 'data-titulo': true }, el('strong', { text: 'Quando' })),
        el('div', { slot: 'quando-corpo' }, atalhos, el('label', { slot: 'campo' }, el('span', { text: 'Data' }), dia),
          el('label', { slot: 'checkbox-rotulo' }, inteiro, 'Dia inteiro (sem hora)'), el('label', { slot: 'campo' }, el('span', { text: 'Hora' }), hr)),
        el('div', { slot: 'quando-pe' }, botao('Cancelar', { variante: 'fantasma', on: { click: fechar } }),
          botao('Aplicar', { variante: 'primario', on: { click: () => { if (!dia.value) { dia.focus(); return; } if (!inteiro.checked && !hr.value) { hr.focus(); return; } fechar(); aplicar({ data: dia.value, hora: inteiro.checked ? '' : hr.value }); } } }))];
    }, 300);
  }
  /** Remarcar ▾ (item 229): atalhos com a data ao lado e o calendário. Prazo processual só pela edição, com nova conferência. */
  function menuRemarcar(ancora, i) {
    if (i.tipo === 'prazo') { comItemDoCaso(i, (k, p) => editarPrazo(k, p)); return; }
    const remarcarPara = (data) => {
      if (i.tipo === 'acao') return fazer(`adv caso proxima --caso casos/${i.c.id} --descricao "${i.c.proxima_acao.descricao}" --data ${data}`, { acao: 'remarcar', casos: [i.c.id], data }).then(() => { E.agendaItem = null; }).catch(() => {});
      comItemDoCaso(i, (k, e) => gravar({ acao: 'item_editar', caso: k.id, ...e.item, campos: { data } }).then(() => { E.agendaItem = null; k.detalhe = null; }).catch(() => {}));
    };
    popoverEm(ancora, 'remarcar', 'Remarcar', (r, fechar) => [
      el('div', { slot: 'menu-cabecalho', 'data-titulo': true }, el('strong', { text: 'Remarcar para' })),
      atalhosDeData().filter(([, d]) => d !== i.data).map(([t, d]) => el('button', { type: 'button', slot: 'menu-item', title: dataInteira(d), on: { click: () => { fechar(); remarcarPara(d); } } }, el('span', { text: t }), el('span', { class: 'suave', style: 'margin-left:auto', text: `${SEMANA[new Date(`${d}T12:00:00Z`).getUTCDay()]} ${curta(d)}` }))),
      el('hr'),
      el('button', { type: 'button', slot: 'menu-item', on: { click: () => { fechar(); if (i.tipo === 'acao') remarcar([i.c]); else popoverQuando(ancora, { data: i.e.data >= HOJE ? i.e.data : HOJE, hora: i.e.hora || '' }, ({ data, hora }) => comItemDoCaso(i, (k, e) => gravar({ acao: 'item_editar', caso: k.id, ...e.item, campos: { data, hora } }).then(() => { k.detalhe = null; }).catch(() => {}))); } } }, icone('calendar'), 'Escolher no calendário…'),
    ], 280);
  }
  /**
   * Painel do item da Agenda (itens 226 a 230; LíderHub: painel da atividade, ref 28). Não modal: a lista continua na tela.
   * Quando, De quem, Tipo, Caso e Observação; rodapé com Excluir, Remarcar ▾ e Cumprido. Esc fecha.
   */
  function painelItemAgenda(i) {
    const k = caso(i.tipo === 'acao' ? i.c.id : (i.p || i.e).caso);
    const resp = respDoItem(i);
    const [ic, tipoTxt, titulo] = i.tipo === 'prazo' ? ['hourglass', 'Prazo processual', i.p.descricao] : i.tipo === 'compromisso' ? ['calendar', `Compromisso: ${i.e.tipo}`, i.e.tipo] : [ICONE_TIPO_ACAO[i.c.proxima_acao?.tipo] || 'clock', `Próxima ação${i.c.proxima_acao?.tipo ? `: ${(N.TIPOS_ACAO || {})[i.c.proxima_acao.tipo]}` : ''}`, i.c.proxima_acao.descricao];
    const hora = i.tipo === 'compromisso' ? i.e.hora : '';
    const vence = i.tipo !== 'compromisso';
    const linha = (rot, ...v) => el('div', { slot: 'panel-row', role: 'listitem' }, el('span', { text: rot }), el('span', {}, ...v));
    const obs = i.tipo === 'prazo' ? [i.p.interno ? `Prazo interno ${dataBR(i.p.interno)}` : '', i.p.origem ? `Origem: ${i.p.origem}` : ''] : i.tipo === 'compromisso' ? [i.e.local, i.e.descricao] : [];
    const quandoBtn = i.tipo === 'compromisso' ? el('button', { type: 'button', slot: 'link', title: 'Mudar data e hora', on: { click: (ev) => popoverQuando(ev.currentTarget, { data: i.e.data >= HOJE ? i.e.data : HOJE, hora: i.e.hora || '' }, ({ data, hora: h }) => comItemDoCaso(i, (kk, e) => gravar({ acao: 'item_editar', caso: kk.id, ...e.item, campos: { data, hora: h } }).then(() => { kk.detalhe = null; }).catch(() => {}))) } }, 'Mudar') : null;
    const editar = i.tipo === 'acao' ? () => remarcar([i.c]) : () => comItemDoCaso(i, (kk, it) => (i.tipo === 'prazo' ? editarPrazo(kk, it) : editarCompromisso(kk, it)));
    const excluir = i.tipo === 'acao' ? null : () => comItemDoCaso(i, (kk, it) => excluirItemTela(kk, it.item));
    const cumprido = i.tipo === 'prazo' ? () => prazoCumprido(i.p) : i.tipo === 'compromisso' ? () => agendaFazer(i.e, 'feito') : null;
    const aside = el('aside', { slot: 'agenda-painel', role: 'complementary', 'aria-label': `${tipoTxt}: ${titulo}`, tabindex: '-1',
      on: { keydown: (ev) => { if (ev.key === 'Escape' && !ev.defaultPrevented && !document.querySelector('[data-slot="menu-popover"]:popover-open')) { ev.preventDefault(); fecharItemAgenda(); } } } },
      el('div', { slot: 'agenda-painel-topo' }, icone(ic), el('div', { style: 'min-width:0' }, el('span', { class: 'peq suave', text: tipoTxt }), el('h2', { text: titulo })),
        botao('Fechar', { variante: 'fantasma', soIcone: true, icone: 'x', on: { click: fecharItemAgenda } })),
      el('div', { slot: 'agenda-painel-corpo', role: 'list' },
        linha('Quando', el('span', { title: dataInteira(i.data, hora), text: `${dataRelativa(i.data, { vence })} · ${dataInteira(i.data, hora)}` }), quandoBtn),
        linha('De quem', resp ? el('span', { class: 'linha' }, avatar(resp, { p: true }), semFict(resp)) : el('span', { class: 'suave', text: 'Ninguém no caso' })),
        linha('Tipo', tipoTxt),
        linha('Caso', k ? el('a', { href: `#/casos/${encodeURIComponent(k.id)}${i.tipo === 'prazo' || i.tipo === 'compromisso' ? '/prazos' : ''}`, class: 'link-caso' }, ...fict(k.apelido), ' ', icone('arrow-right')) : el('span', { class: 'suave', text: (i.p || i.e)?.apelido || '—' })),
        i.tipo === 'prazo' ? linha('Conferência', i.p.conferido ? selo('Conferido', 'assinado', 'shield-check') : selo('Estimado: conferir', 'pendente', 'shield')) : null,
        linha('Observação', obs.filter(Boolean).length ? obs.filter(Boolean).join(' · ') : el('span', { class: 'suave', text: 'Nada anotado' })),
        el('div', { style: 'padding-top:4px' }, botao(i.tipo === 'acao' ? 'Mudar a ação' : 'Editar', { variante: 'contorno', icone: 'pencil', escrita: true, on: { click: editar } })),
        i.tipo === 'prazo' ? el('p', { class: 'peq suave', text: 'Prazo processual não tem atalho de remarcar: mudar a data recalcula o prazo interno e a conferência cai (alguém confere de novo).' }) : null),
      el('div', { slot: 'agenda-painel-pe' },
        excluir ? botao('Excluir', { variante: 'fantasma', icone: 'trash', escrita: true, on: { click: excluir } }) : null,
        el('span', { class: 'espaco' }),
        botao(i.tipo === 'prazo' ? 'Remarcar…' : 'Remarcar', { variante: 'contorno', icone: 'calendar', escrita: true, on: { click: (ev) => menuRemarcar(ev.currentTarget, i) } }),
        cumprido ? botao(i.tipo === 'prazo' ? 'Cumprido' : 'Realizado', { variante: 'primario', icone: 'circle-check', escrita: true, on: { click: cumprido } }) : null));
    requestAnimationFrame(() => { if (!aside.contains(document.activeElement)) aside.focus({ preventScroll: true }); });
    return aside;
  }
  /** Quem responde pelo item: o responsável do caso (ação: quem tem a próxima ação). */
  const respDoItem = (i) => (i.tipo === 'acao' ? i.c.proxima_acao?.responsavel || i.c.responsavel : caso(i.tipo === 'prazo' ? i.p.caso : i.e.caso)?.responsavel) || '';
  /** Grade Semana/Mês (LíderHub: Tarefas em grade). Os dados vêm da janela de 14 dias do adv painel; o resto fica esmaecido. */
  function gradeAgenda(itens, visao) {
    const ref = E.agendaRef || HOJE;
    const dow = (iso) => (new Date(`${iso}T12:00:00Z`).getUTCDay() + 6) % 7; // segunda = 0
    const inicio = visao === 'semana' ? somaDias(ref, -dow(ref)) : (() => { const p = `${ref.slice(0, 7)}-01`; return somaDias(p, -dow(p)); })();
    const fimMes = visao === 'mes' ? (() => { const [a, m] = ref.split('-').map(Number); return new Date(Date.UTC(a, m, 0, 12)).toISOString().slice(0, 10); })() : null;
    const nDias = visao === 'semana' ? 7 : Math.ceil((Math.round((Date.parse(`${fimMes}T12:00:00Z`) - Date.parse(`${inicio}T12:00:00Z`)) / 86_400_000) + 1) / 7) * 7;
    const limiteDados = somaDias(HOJE, 14);
    const porDia = new Map();
    for (const i of itens) (porDia.get(i.data) || porDia.set(i.data, []).get(i.data)).push(i);
    const MESES = ['janeiro', 'fevereiro', 'março', 'abril', 'maio', 'junho', 'julho', 'agosto', 'setembro', 'outubro', 'novembro', 'dezembro'];
    const titulo = visao === 'semana' ? `${curta(inicio)} a ${curta(somaDias(inicio, 6))}` : `${MESES[Number(ref.slice(5, 7)) - 1].replace(/^./, (l) => l.toUpperCase())} de ${ref.slice(0, 4)}`;
    const mover = (n) => () => { E.agendaRef = visao === 'semana' ? somaDias(ref, 7 * n) : (() => { const [a, m] = ref.split('-').map(Number); return new Date(Date.UTC(a, m - 1 + n, 1, 12)).toISOString().slice(0, 10); })(); conteudo(rota()); };
    const chip = (i) => {
      const [ic, est, txt, href] = i.tipo === 'prazo' ? ['hourglass', i.p.nivel === 'urgente' ? 'urgente' : !i.p.conferido ? 'pendente' : null, `${i.p.descricao}`, i.p.caso]
        : i.tipo === 'compromisso' ? ['calendar', i.e.a_confirmar || avisoDevido(i.e) ? 'pendente' : null, `${i.e.hora ? `${i.e.hora} ` : ''}${i.e.tipo}`, i.e.caso]
          : ['clock', acaoVencida(i.c) ? 'urgente' : null, i.c.proxima_acao.descricao, i.c.id];
      const ap = i.tipo === 'acao' ? i.c.apelido : caso(href)?.apelido || (i.p || i.e).apelido;
      return el('button', { type: 'button', slot: 'agenda-chip', 'data-estado': est, title: `${txt} · ${semFict(ap)}`, on: { click: () => abrirItemAgenda(i) } }, icone(ic), el('span', { text: `${txt} · ${semFict(ap)}` }));
    };
    const max = visao === 'mes' ? 3 : 99;
    if (visao === 'semana') return semanaComHoras(itens, inicio, titulo, mover, limiteDados, porDia);
    const cabecalho = el('div', { slot: 'agenda-grade-cabecalho' },
      el('div', { slot: 'toggle-group', role: 'group', 'aria-label': 'Navegar' },
        el('button', { type: 'button', 'aria-label': visao === 'semana' ? 'Semana anterior' : 'Mês anterior', on: { click: mover(-1) } }, icone('chevron-left')),
        el('button', { type: 'button', on: { click: () => { E.agendaRef = HOJE; conteudo(rota()); } } }, 'Hoje'),
        el('button', { type: 'button', 'aria-label': visao === 'semana' ? 'Próxima semana' : 'Próximo mês', on: { click: mover(1) } }, icone('chevron-right'))),
      el('h2', { text: titulo }),
      el('span', { class: 'peq suave', text: `Mostra de ${curta(HOJE)} a ${curta(limiteDados)}. Antes de hoje, só o que continua em aberto.` }));
    const dias = Array.from({ length: nDias }, (_, k) => somaDias(inicio, k));
    const grade = el('div', { slot: 'agenda-grade', 'data-visao': visao, role: 'grid', 'aria-label': titulo },
      el('div', { slot: 'agenda-grade-semana', role: 'row' }, ['seg', 'ter', 'qua', 'qui', 'sex', 'sáb', 'dom'].map((d) => el('div', { role: 'columnheader', text: d }))),
      ...Array.from({ length: nDias / 7 }, (_, w) => el('div', { slot: 'agenda-grade-linha', role: 'row' }, dias.slice(w * 7, w * 7 + 7).map((d) => {
        const l = porDia.get(d) || [];
        const fora = d > limiteDados || (visao === 'mes' && d.slice(0, 7) !== ref.slice(0, 7));
        return el('div', { slot: 'agenda-celula', role: 'gridcell', 'data-hoje': d === HOJE || null, 'data-fora': fora || null, 'data-passado': d < HOJE || null, 'aria-label': `${curta(d)}: ${l.length} ${l.length === 1 ? 'item' : 'itens'}` },
          el('div', { slot: 'agenda-celula-dia' }, el('span', { text: String(Number(d.slice(8, 10))) }),
            d >= HOJE ? el('button', { type: 'button', slot: 'agenda-mais-dia', 'aria-label': `Novo compromisso em ${curta(d)}`, title: 'Novo compromisso neste dia', on: { click: () => novoCompromisso(d) } }, icone('plus')) : null,
            l.length ? contagem(l.length, l.some((i) => (i.tipo === 'prazo' && i.p.nivel === 'urgente') || (i.tipo === 'acao' && acaoVencida(i.c))) ? 'urgente' : null) : null),
          l.slice(0, max).map(chip),
          l.length > max ? el('button', { type: 'button', slot: 'agenda-mais', on: { click: () => { E.agendaVisao = 'semana'; E.agendaRef = d; conteudo(rota()); } } }, `+${l.length - max} mais`) : null);
      }))));
    return el('div', { slot: 'agenda-frame' }, cabecalho, grade);
  }
  /**
   * Semana com horas (itens 234 e 235; LíderHub: grade da semana, ref 28): compromisso com hora no horário dele, das 7h
   * às 20h (fora disso, na borda); prazo, próxima ação e compromisso sem hora na faixa "dia inteiro" do topo. Hoje
   * destacado e a linha do agora. Clicar abre o painel do item.
   */
  function semanaComHoras(itens, inicio, titulo, mover, limiteDados, porDia) {
    const ALT = 44; // altura de uma hora (px)
    const dias = Array.from({ length: 7 }, (_, k) => somaDias(inicio, k));
    // Das 7h às 21h; compromisso antes ou depois estica a grade, para aparecer na hora certa.
    const marcadas = dias.flatMap((d) => porDia.get(d) || []).filter((i) => i.tipo === 'compromisso' && /^\d{2}:\d{2}$/.test(i.e.hora || '')).map((i) => Number(i.e.hora.slice(0, 2)));
    const H0 = Math.min(7, ...marcadas), H1 = Math.max(21, ...marcadas.map((h) => h + 1));
    const NOMES_DIA = ['seg', 'ter', 'qua', 'qui', 'sex', 'sáb', 'dom'];
    const agora = new Date();
    const minAgora = agora.getHours() * 60 + agora.getMinutes();
    const estadoDe = (i) => (i.tipo === 'prazo' ? (i.p.nivel === 'urgente' ? 'urgente' : !i.p.conferido ? 'pendente' : null) : i.tipo === 'compromisso' ? (i.e.a_confirmar || avisoDevido(i.e) ? 'pendente' : null) : acaoVencida(i.c) ? 'urgente' : null);
    const textoDe = (i) => (i.tipo === 'prazo' ? `Prazo: ${i.p.descricao}` : i.tipo === 'compromisso' ? i.e.tipo : i.c.proxima_acao.descricao);
    const apDe = (i) => semFict(i.tipo === 'acao' ? i.c.apelido : caso((i.p || i.e).caso)?.apelido || (i.p || i.e).apelido);
    const icDe = (i) => (i.tipo === 'prazo' ? 'hourglass' : i.tipo === 'compromisso' ? 'calendar' : ICONE_TIPO_ACAO[i.c.proxima_acao?.tipo] || 'clock');
    const bloco = (i, extra = {}) => el('button', { type: 'button', slot: 'agenda-evento', 'data-estado': estadoDe(i), 'data-tipo': i.tipo, 'aria-current': E.agendaItem === idItemAgenda(i) ? 'true' : null,
      title: `${i.tipo === 'compromisso' && i.e.hora ? `${i.e.hora} · ` : ''}${textoDe(i)} · ${apDe(i)}`, on: { click: () => abrirItemAgenda(i) }, ...extra },
      icone(icDe(i)), el('span', { slot: 'agenda-evento-texto' }, i.tipo === 'compromisso' && i.e.hora ? el('strong', { text: `${i.e.hora} ` }) : null, `${textoDe(i)} · ${apDe(i)}`));
    const comHora = (i) => i.tipo === 'compromisso' && /^\d{2}:\d{2}$/.test(i.e.hora || '');
    const cabecalho = el('div', { slot: 'agenda-grade-cabecalho' },
      el('div', { slot: 'toggle-group', role: 'group', 'aria-label': 'Navegar' },
        el('button', { type: 'button', 'aria-label': 'Semana anterior', title: 'Semana anterior', on: { click: mover(-1) } }, icone('chevron-left')),
        el('button', { type: 'button', title: 'Voltar para a semana de hoje', on: { click: () => { E.agendaRef = HOJE; conteudo(rota()); } } }, 'Hoje'),
        el('button', { type: 'button', 'aria-label': 'Próxima semana', title: 'Próxima semana', on: { click: mover(1) } }, icone('chevron-right'))),
      el('h2', { text: titulo }),
      el('span', { class: 'peq suave', text: `Mostra de ${curta(HOJE)} a ${curta(limiteDados)}. Antes de hoje, só o que continua em aberto.` }));
    const colunaCab = dias.map((d, k) => el('div', { slot: 'semana-dia', role: 'columnheader', 'data-hoje': d === HOJE || null, 'data-fora': d > limiteDados || null, 'data-passado': d < HOJE || null, 'aria-label': dataInteira(d) },
      el('span', { text: NOMES_DIA[k] }), el('strong', { text: String(Number(d.slice(8, 10))) }),
      d >= HOJE ? el('button', { type: 'button', slot: 'agenda-mais-dia', 'aria-label': `Novo compromisso em ${dataInteira(d)}`, title: 'Novo compromisso neste dia', on: { click: () => novoCompromisso(d) } }, icone('plus')) : null));
    const faixa = dias.map((d) => el('div', { slot: 'semana-inteiro', role: 'gridcell', 'data-hoje': d === HOJE || null, 'aria-label': `${dataInteira(d)}, dia inteiro` }, (porDia.get(d) || []).filter((i) => !comHora(i)).map((i) => bloco(i))));
    const horas = Array.from({ length: H1 - H0 }, (_, h) => el('div', { slot: 'semana-hora', text: `${String(H0 + h).padStart(2, '0')}:00` }));
    const colunas = dias.map((d) => {
      const doDia = (porDia.get(d) || []).filter(comHora).sort((a, b) => a.e.hora.localeCompare(b.e.hora));
      const col = el('div', { slot: 'semana-coluna', role: 'gridcell', 'data-hoje': d === HOJE || null, 'data-fora': d > limiteDados || null, 'data-passado': d < HOJE || null, 'aria-label': `${dataInteira(d)}: ${doDia.length} com hora` });
      // Cada bloco ocupa uma hora: quem se cruza no tempo fica lado a lado, nunca por cima.
      const minutos = (i) => Number(i.e.hora.slice(0, 2)) * 60 + Number(i.e.hora.slice(3));
      const grupos = [];
      for (const i of doDia) {
        const m = minutos(i), g = grupos.at(-1);
        const grupo = g && m < g.fim ? g : (grupos.push({ fim: 0, raias: [], itens: [] }), grupos.at(-1));
        let raia = grupo.raias.findIndex((livre) => livre <= m);
        if (raia < 0) raia = grupo.raias.length;
        grupo.raias[raia] = m + 60; grupo.fim = Math.max(grupo.fim, m + 60); grupo.itens.push({ i, m, raia });
      }
      grupos.flatMap((g) => g.itens.map((x) => ({ ...x, n: g.raias.length }))).forEach(({ i, m, raia, n }, ordem) => {
        col.append(bloco(i, { style: `top:${((m - H0 * 60) / 60) * ALT}px;height:${ALT - 4}px;left:${(raia / n) * 100}%;width:calc(${100 / n}% - 4px)`, 'data-n': ordem }));
      });
      if (d === HOJE && minAgora >= H0 * 60 && minAgora <= H1 * 60) col.append(el('div', { slot: 'semana-agora', style: `top:${((minAgora - H0 * 60) / 60) * ALT}px`, 'aria-hidden': 'true' }, el('span', { text: `${String(agora.getHours()).padStart(2, '0')}:${String(agora.getMinutes()).padStart(2, '0')}` })));
      return col;
    });
    const grade = el('div', { slot: 'semana-grade', role: 'grid', 'aria-label': `Semana ${titulo}`, style: `--hora:${ALT}px;--horas:${H1 - H0}` },
      el('div', { slot: 'semana-canto' }), ...colunaCab,
      el('div', { slot: 'semana-canto', class: 'peq suave', text: 'dia inteiro' }), ...faixa,
      el('div', { slot: 'semana-horas' }, horas), ...colunas);
    return el('div', { slot: 'agenda-frame', 'data-visao': 'semana' }, cabecalho, grade);
  }
  const linkCaso = (id, apelido) => el('a', { href: `#/casos/${encodeURIComponent(id)}`, class: 'link-caso' }, ...fict(apelido));
  /**
   * Linha da agenda (redesenho de 03/12/2026): ícone do tipo · quando (só onde informa: hora hoje e amanhã, data nos
   * outros grupos) · o quê e o caso · o que está pendente (selo pequeno) · responsável · ações ao passar o mouse.
   * O prazo processual vem em negrito com "Prazo"; a próxima ação interna, em texto normal.
   */
  function itemAgenda(i, grupo = '') {
    // Item 233: data relativa na linha, a data inteira na dica; nos grupos Hoje e Amanhã, só a hora.
    const diaCurto = (d) => (['hoje', 'amanha'].includes(grupo) ? '' : dataRelativa(d, { vence: i.tipo !== 'compromisso' }));
    const acao = (ic, t, fn, ad) => botao(t, { escrita: true, variante: 'fantasma', soIcone: true, icone: ic, advogada: ad, on: { click: (ev) => { ev.stopPropagation(); fn(); } } });
    const resp = respDoItem(i);
    // Item 233: a linha inteira abre o painel do item (226); links e botões dentro dela fazem o que dizem.
    const abrir = (ev) => { if (ev.target.closest('a,button')) return; if (ev.type === 'keydown' && ev.key !== 'Enter' && ev.key !== ' ') return; ev.preventDefault(); abrirItemAgenda(i); };
    const linha = (estado, ic, quandoTxt, titulo, sub, pend, acoes) => el('li', { slot: 'agenda-linha', 'data-estado': estado || null, 'data-tipo': i.tipo, tabindex: '0', 'aria-current': E.agendaItem === idItemAgenda(i) ? 'true' : null, title: 'Abrir o item', on: { click: abrir, keydown: abrir } },
      icone(ic), el('span', { slot: 'agenda-quando', title: dataInteira(i.data, i.tipo === 'compromisso' ? i.e.hora : ''), text: quandoTxt }),
      el('div', { slot: 'agenda-texto', title: [titulo.textContent || '', sub].filter(Boolean).join(' · ') }, titulo, sub ? el('span', { class: 'suave', text: ` · ${sub}` }) : null),
      el('span', { slot: 'agenda-pend' }, pend),
      resp ? el('span', { title: semFict(resp) }, avatar(resp, { p: true })) : el('span'),
      el('span', { slot: 'acoes-linha' }, acoes));
    if (i.tipo === 'compromisso') {
      const e = i.e;
      const aviso = avisoDevido(e);
      return linha(e.a_confirmar || aviso ? 'pendente' : null, 'calendar', e.hora || diaCurto(e.data),
        el('span', {}, el('strong', { text: e.tipo }), ' · ', linkCaso(e.caso, e.apelido)), [e.hora && diaCurto(e.data) ? diaCurto(e.data) : '', e.local].filter(Boolean).join(' · '),
        [e.a_confirmar ? selo('A confirmar', 'pendente', 'circle-dashed') : null, aviso ? selo(`Avisar (${aviso === '7d' ? '7 dias' : '1 dia'})`, 'pendente', 'bell') : null],
        [e.a_confirmar ? acao('check', 'Confirmar data', () => agendaFazer(e, 'confirmar')) : null,
          aviso ? acao('bell', aviso === '7d' ? 'Aviso de 7 dias enviado' : 'Aviso de 1 dia enviado', () => agendaFazer(e, 'avisado', aviso)) : null,
          acao('circle-check', 'Realizado', () => agendaFazer(e, 'feito'))]);
    }
    if (i.tipo === 'prazo') {
      const p = i.p;
      return linha(p.nivel === 'urgente' ? 'urgente' : null, 'hourglass', diaCurto(p.vencimento),
        el('span', {}, el('strong', { text: `Prazo: ${p.descricao}` }), ' · ', linkCaso(p.caso, p.apelido)), [p.interno ? `interno ${curta(p.interno)}` : '', p.origem].filter(Boolean).join(' · '),
        !p.conferido ? selo('Estimado: conferir', 'pendente', 'shield') : null,
        [!p.conferido ? acao('shield-check', 'Conferi o prazo', () => fazer(`adv caso conferir --caso casos/${p.caso} --descricao "${p.descricao}" --por "${D.usuario.nome}"`, { acao: 'prazo', sub: 'conferir', caso: p.caso, descricao: p.descricao }).catch(() => {})) : null,
          acao('circle-check', 'Cumprido', () => prazoCumprido(p))]);
    }
    const c = i.c;
    return linha(acaoVencida(c) ? 'urgente' : null, ICONE_TIPO_ACAO[c.proxima_acao?.tipo] || 'clock', diaCurto(c.proxima_acao.data),
      el('span', {}, c.proxima_acao.descricao, ' · ', linkCaso(c.id, c.apelido)), '', null,
      [acao('calendar', 'Remarcar ação', () => remarcar([c]))]);
  }
  const agendaFazer = (e, sub, quando7 = '') => fazer(`adv agenda ${sub} --caso casos/${e.caso} --data ${e.data} --tipo ${e.tipo_id}${sub === 'avisado' ? ` --quando ${quando7}` : ''}`,
    { acao: 'agenda', sub, caso: e.caso, data: e.data, tipo: e.tipo_id, ...(sub === 'avisado' ? { quando: quando7 } : {}) }).catch(() => {});
  function prazoCumprido(p) {
    const prot = el('input', { maxlength: 80, placeholder: 'Número do protocolo, se houver' });
    dialogo({ titulo: 'Prazo cumprido', descricao: `${p.descricao} · ${semFict(p.apelido)}`, campos: [campo('Protocolo (opcional)', prot)], confirmar: 'Marcar cumprido',
      comando: () => `adv caso cumprir --caso casos/${p.caso} --descricao "${p.descricao}"${prot.value ? ` --protocolo "${prot.value}"` : ''} --por "${D.usuario.nome}"`,
      pedido: () => ({ acao: 'prazo', sub: 'cumprir', caso: p.caso, descricao: p.descricao, protocolo: prot.value }) });
  }
  function previaGoogle() {
    if (!MODO_API) { avisar('Protótipo: nada foi gravado. Na fase 2, isto roda:', 'adv agenda google enviar (prévia; --confirmar envia)'); return; }
    gravar({ acao: 'google', sub: 'previa' }).then((r) => { E.googlePlano = r.resultado; conteudo(rota()); }).catch(() => {});
  }
  function cartaoGoogle() {
    const g = E.googlePlano;
    return el('section', { slot: 'card', style: 'margin:12px 16px 0', 'data-estado': g.plano.length ? 'novo' : null },
      el('div', { slot: 'card-titulo' }, icone('calendar-days'), el('h2', { text: g.confirmado ? 'Enviado ao Google Agenda' : 'Google Agenda: o que mudaria' }), botao('Fechar', { variante: 'fantasma', soIcone: true, icone: 'x', on: { click: () => { E.googlePlano = null; conteudo(rota()); } } })),
      g.plano.length ? el('ul', { slot: 'lista-linhas' }, g.plano.map((x) => el('li', {}, selo(x.acao === 'criar' ? 'Criar' : 'Atualizar', 'novo'), el('div', { text: `${curta(x.data)}${x.hora ? ` ${x.hora}` : ''} · ${x.titulo}` })))) : el('p', { class: 'suave', text: 'Nada a enviar: já está igual.' }),
      el('p', { class: 'peq suave', text: 'Vai para o Google só o tipo, o apelido e o local, em evento privado. Nada é apagado lá.' }),
      g.plano.length && !g.confirmado ? botao('Enviar ao Google Agenda', { escrita: true, advogada: true, variante: 'primario', icone: 'check', on: { click: () => dialogo({
        titulo: 'Enviar ao Google Agenda', descricao: `${plural(g.plano.length, 'compromisso')} da prévia. Só tipo, apelido e local; nada é apagado.`, campos: [], confirmar: 'Enviar',
        comando: () => 'adv agenda google enviar --confirmar', pedido: () => ({ acao: 'google', sub: 'enviar' }) }) } }) : null);
  }

