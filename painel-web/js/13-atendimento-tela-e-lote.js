  function telaAtendimento(filtro, id) {
    if (FILTROS_WA.some(([f]) => f === filtro)) E.filtroWA = filtro;
    const [, , teste] = FILTROS_WA.find(([f]) => f === E.filtroWA);
    // Layout do LíderHub (Caixa de entrada, 03/12/2026): faixa de escopo de 48 em cima de tudo (busca e botão quadrado
    // sobre a coluna; escopos com contagem à direita) e a coluna de 280 com abas segmentadas, filtro com ordem, pílulas
    // de estado coloridas e a lista.
    const eu = semFict(D.usuario?.nome || '');
    const minha = (c) => c.estado === 'equipe' && semFict(c.com || '') === eu;
    const semAtendente = (c) => c.estado !== 'equipe';
    // Item 160: Menções são as conversas com nota interna que cita você com @.
    const mencionou = (c) => (c.notas || []).some((n) => (n.mencoes || []).some((m) => semFict(m) === eu));
    const ESCOPOS_WA = [['todas', 'Todas', 'inbox', () => true], ['minhas', 'Minhas', 'user', minha], ['sem', 'Sem atendente', 'user-minus', semAtendente], ['mencoes', 'Menções', 'at-sign', mencionou]];
    const escopo = ESCOPOS_WA.some(([v]) => v === E.escopoWA) ? E.escopoWA : 'todas';
    const noEscopo = ESCOPOS_WA.find(([v]) => v === escopo)[3];
    const q = (E.buscaWA || '').trim().toLowerCase();
    const ordem = E.ordemWA || 'recentes';
    const ORDENS_WA = [['recentes', 'Mais recentes'], ['antigos', 'Mais antigos'], ['espera', 'Maior espera'], ['parado', 'Cliente parado'], ['criacao', 'Criadas por último']];
    const fWA = E.filtrosWA || {};
    // Soneca (item 155): some da lista até a hora ou até a pessoa escrever; o filtro "Em soneca" mostra só elas.
    const verSoneca = Boolean(fWA.lidas?.includes('soneca'));
    const emSoneca = D.contatos.filter(teste).filter((c) => c.soneca).length;
    // Item 222 (LíderHub: chips Tags e Interação ao lado da busca): "Sem resposta há 3+ dias" (a pessoa escreveu por último e
    // ninguém respondeu) e a fase do atendimento. Valem junto com os outros filtros.
    const semResposta = (c) => c.ultima_entrada && c.ultima_entrada > (c.ultima_saida || '') && Date.now() - Date.parse(c.ultima_entrada) >= 3 * DIA_MS;
    const chipsWA = E.chipsWA || (E.chipsWA = { semResposta: false, fase: '' });
    const lista = D.contatos.filter(teste).filter((c) => !chipsWA.semResposta || semResposta(c)).filter((c) => !chipsWA.fase || c.fase === chipsWA.fase).filter(noEscopo).filter((c) => verSoneca || !c.soneca).filter((c) => CAMPOS_WA.every((f) => !fWA[f.id]?.length || fWA[f.id].some((v) => f.casa(c, v)))).filter((c) => !q || `${c.nome} ${c.previa}`.toLowerCase().includes(q))
      .sort((a, b) => (Number(fixada(b)) - Number(fixada(a))) || (ordem === 'antigos' ? (a.ultima_em || '').localeCompare(b.ultima_em || '')
        : ordem === 'espera' ? (Number(b.urgente) - Number(a.urgente)) || (Number(b.estado === 'pessoa') - Number(a.estado === 'pessoa')) || (a.ultima_em || '').localeCompare(b.ultima_em || '')
          : ordem === 'parado' ? (a.ultima_entrada || '9').localeCompare(b.ultima_entrada || '9')
            : ordem === 'criacao' ? (b.criado_em || '').localeCompare(a.criado_em || '')
              : (b.ultima_em || '').localeCompare(a.ultima_em || '')));
    const atual = contato(id);
    // Abrir marca como lida (item 153), menos no modo sombra: ver sem marcar.
    if (atual && !E.sombraWA && naoLida(atual)) marcarLida(atual);
    const redesenharBusca = (e) => { E.buscaWA = e.target.value; const pos = e.target.selectionStart; conteudo(rota()); const novo = document.querySelector('[data-slot="conversation-search-trigger"] input'); if (novo) { novo.focus(); novo.setSelectionRange(pos, pos); } };
    // Faixa de escopo.
    const busca = el('label', { slot: 'conversation-search-trigger', title: 'Buscar conversas (atalho /)' }, icone('search'),
      el('input', { type: 'search', placeholder: 'Buscar conversas…', 'aria-label': 'Buscar conversas pelo nome ou pela prévia (atalho /)', value: E.buscaWA || '', on: { input: redesenharBusca } }),
      E.buscaWA ? null : el('kbd', { 'aria-hidden': 'true', text: '/' }));
    const nSemResp = D.contatos.filter(teste).filter(semResposta).length;
    const chipsBusca = el('div', { slot: 'conversation-chips', role: 'group', 'aria-label': 'Filtros rápidos' },
      el('button', { type: 'button', slot: 'filter-pill', 'aria-pressed': String(chipsWA.semResposta), title: 'A pessoa escreveu por último e ninguém respondeu há 3 dias ou mais', on: { click: () => { chipsWA.semResposta = !chipsWA.semResposta; conteudo(rota()); } } },
        icone('clock'), 'Sem resposta há 3+ dias', ' ', contagem(nSemResp, nSemResp ? 'pendente' : null)),
      el('select', { slot: 'select', 'data-tamanho': 'p', 'aria-label': 'Fase do atendimento', title: 'Só as conversas nesta fase', on: { change: (e) => { chipsWA.fase = e.target.value; conteudo(rota()); } } },
        [['', 'Todas as fases'], ...Object.entries(N.FASES_WA || {})].map(([v, t]) => el('option', { value: v, text: t, selected: chipsWA.fase === v }))));
    const topo = el('div', { slot: 'conversation-list-topbar' }, busca,
      el('button', { type: 'button', slot: 'button', 'data-variante': 'primario', 'data-icone': true, 'aria-label': 'Nova conversa de teste com a assistente', title: 'Nova conversa de teste com a assistente', on: { click: testarAssistente } }, icone('plus')));
    const escopoBt = ([v, t, ic, fn]) => { const n = D.contatos.filter(teste).filter(fn).length; return el('button', { type: 'button', slot: 'inbox-scope', 'aria-pressed': String(escopo === v), on: { click: () => { E.escopoWA = v; conteudo(rota()); } } }, icone(ic), el('span', { text: t }), el('span', { slot: 'inbox-scope-n', text: String(n) })); };
    const faixa = el('div', { slot: 'inbox-scope-row' }, topo,
      el('div', { slot: 'inbox-scopes', role: 'group', 'aria-label': 'Escopo' },
        ESCOPOS_WA.map(escopoBt),
        sobreTela('conversas', 'inbox-scope'),
        el('button', { type: 'button', slot: 'inbox-scope', 'aria-haspopup': 'dialog', on: { click: (e) => abrirFiltrosSalvosWA(e.currentTarget) } }, icone('bookmark'), el('span', { text: 'Salvos' })),
        el('button', { type: 'button', slot: 'inbox-scope', 'aria-pressed': String(Boolean(E.sombraWA)), title: 'Modo sombra: abrir uma conversa não a marca como lida',
          on: { click: () => { E.sombraWA = !E.sombraWA; avisar(E.sombraWA ? 'Modo sombra: abrir conversas não as marca como lidas.' : 'Modo sombra desligado.'); conteudo(rota()); } } }, icone(E.sombraWA ? 'eye-off' : 'eye'), el('span', { text: 'Sombra' }))));
    // Coluna: abas segmentadas + filtro (com a ordem dentro).
    const nf = CAMPOS_WA.filter((f) => fWA[f.id]?.length).length;
    const nomeOrdem = ORDENS_WA.find(([v]) => v === ordem)[1];
    const filtroBt = el('button', { type: 'button', slot: 'conversation-filter', 'aria-haspopup': 'dialog', 'aria-pressed': String(nf > 0),
      'aria-label': `Filtrar conversas. Ordem: ${nomeOrdem}${nf ? `. ${nf} filtro${nf > 1 ? 's' : ''} ativo${nf > 1 ? 's' : ''}` : ''}`, title: 'Filtrar conversas',
      on: { click: (e) => { const ancora = e.currentTarget; popoverEm(ancora, 'filtro-wa', 'Filtrar conversas', (redesenhar, fechar) => [
        el('div', { slot: 'menu-cabecalho' }, el('strong', { text: 'Ordem' })),
        ...ORDENS_WA.map(([v, t]) => el('button', { type: 'button', slot: 'menu-item', role: 'menuitemradio', 'aria-checked': String(ordem === v), on: { click: () => { E.ordemWA = v; fechar(); conteudo(rota()); } } }, ordem === v ? icone('check') : el('span', { class: 'ic', 'aria-hidden': 'true' }), t)),
        el('div', { slot: 'menu-separador' }),
        el('button', { type: 'button', slot: 'menu-item', on: { click: () => { fechar(); abrirFiltro(ancora, null, CAMPOS_WA, 'filtrosWA', 'Filtrar conversas'); } } }, icone('list-filter'), nf ? `Filtros (${nf} ativo${nf > 1 ? 's' : ''})` : 'Filtrar por fase, motivo, caso…'),
        nf ? el('button', { type: 'button', slot: 'menu-item', on: { click: () => { E.filtrosWA = {}; fechar(); conteudo(rota()); } } }, icone('x'), 'Limpar filtros') : null,
      ], 240); } } },
      icone('list-filter'), el('span', { slot: 'conversation-filter-ordem', text: nomeOrdem }), nf ? el('span', { slot: 'inbox-scope-n', text: String(nf) }) : icone('chevron-down'));
    // Auditoria de UX (05/12/2026): saiu a aba Conversas/Contatos (Contatos já está no menu); a linha diz quantas e ordena.
    const abas = el('div', { slot: 'conversation-list-tabs-row' },
      el('span', { class: 'peq suave', 'aria-live': 'polite', text: `${lista.length} conversa${lista.length === 1 ? '' : 's'}` }),
      el('span', { class: 'espaco' }), filtroBt);
    // Pílulas de estado (LíderHub: IA · Abertos · Pendentes · Fechados), cor própria e só o número; o nome vai na dica.
    const PILULAS_WA = [['ia', 'bot', 'ia'], ['equipe', 'circle-dot', 'equipe'], ['pessoa', 'clock', 'pessoa'], ['encerradas', 'circle-check', 'encerradas']];
    const pills = el('div', { slot: 'conversation-status-pills', role: 'group', 'aria-label': 'Estado das conversas' },
      PILULAS_WA.map(([f, ic, cor]) => { const [, t, fn] = FILTROS_WA.find(([x]) => x === f); const n = D.contatos.filter(fn).length; const on = E.filtroWA === f;
        return el('button', { type: 'button', 'data-cor': cor, 'aria-pressed': String(on), 'aria-label': `${t}: ${n} conversa${n === 1 ? '' : 's'}${on ? ' (clique de novo para ver todas)' : ''}`, title: t, on: { click: () => ir(`atendimento/${on ? 'todas' : f}`) } }, icone(ic), String(n)); }));
    const sel = E.selWA instanceof Set ? E.selWA : null;
    const itens = lista.map((c) => {
      const est = c.urgente ? 'urgente' : (c.estado === 'pessoa' ? 'pendente' : null);
      const nl = naoLida(c);
      const marcado = Boolean(sel?.has(c.id));
      const menuBt = el('button', { type: 'button', slot: 'conversation-item-menu', 'aria-label': `Ações da conversa com ${semFict(c.nome)}`, title: 'Ações da conversa (ou botão direito)', 'aria-haspopup': 'menu', on: { click: (e) => menuConversa(e.currentTarget, c) } }, icone('ellipsis'));
      const bt = el('button', { slot: 'conversation-item', type: 'button', title: E.listaWAOculta ? semFict(c.nome) : null, 'aria-label': E.listaWAOculta ? `Conversa com ${semFict(c.nome)}` : null, 'data-estado': est, 'aria-current': atual?.id === c.id ? 'true' : null, 'data-nao-lida': nl ? '' : null, 'aria-pressed': sel ? String(marcado) : null,
        on: { click: () => (sel ? alternarSelWA(c.id) : ir(`atendimento/${E.filtroWA}/${c.id}`)), contextmenu: (e) => { if (sel) return; e.preventDefault(); menuConversa(menuBt, c); } } },
        el('span', { slot: 'conversation-item-avatar' }, sel ? el('span', { slot: 'conversation-item-check', 'aria-hidden': 'true' }, icone(marcado ? 'square-check' : 'square')) : avatar(c.nome),
          sel ? null : el('span', { slot: 'platform-badge', role: 'img', 'aria-label': 'WhatsApp' }, icone('message-circle'))),
        el('span', { slot: 'conversation-item-nome' }, fixada(c) ? el('span', { class: 'ic-fixa', title: 'Fixada por você' }, icone('pin'), el('span', { class: 'sr', text: 'Fixada. ' })) : null, ...fict(c.nome)),
        el('span', { slot: 'conversation-item-meta', text: c.ultima || '' }),
        el('span', { slot: 'conversation-item-previa', text: previaLegivel(E.lgpdMascarar ? mascararDadosSensiveis(c.previa) : c.previa) }),
        nl ? el('span', { slot: 'conversation-item-badge', 'data-estado': est, 'data-ponto': c.nao_lidas ? null : '', 'aria-label': 'Não lida', text: c.nao_lidas ? String(c.nao_lidas) : '' }) : el('span'),
        el('span', { slot: 'conversation-item-selos' }, selo(N.FASES_WA[c.fase] || c.fase),
          c.motivo && c.estado !== 'ia' ? selo(N.MOTIVOS[c.motivo] || c.motivo, est, c.urgente ? 'triangle-exclamation-point' : (c.estado === 'equipe' ? 'user-check' : 'hand')) : null,
          c.soneca ? selo(`Soneca até ${quandoCurtoWA(c.soneca.ate)}`, null, 'alarm-clock') : null));
      return el('div', { slot: 'conversation-item-linha', 'data-selecao': sel ? '' : null }, bt, sel ? null : menuBt);
    });
    // Ações em lote (item 156): até 50; assumir e resolver passam pelas mesmas ações de uma conversa; nada vai ao cliente.
    const barraSel = sel ? el('div', { slot: 'conversation-bulk-bar', role: 'region', 'aria-label': 'Conversas selecionadas' },
      el('strong', { 'aria-live': 'polite', text: `${sel.size} selecionada${sel.size === 1 ? '' : 's'}` }),
      botao(`Todas as ${Math.min(lista.length, LOTE_WA)}`, { variante: 'fantasma', compacto: true, icone: 'list-checks', on: { click: () => { E.selWA = new Set(lista.slice(0, LOTE_WA).map((c) => c.id)); conteudo(rota()); } } }),
      el('span', { class: 'espaco' }),
      botao('Assumir', { escrita: true, compacto: true, icone: 'user-plus', motivo: sel.size ? '' : 'Marque ao menos uma conversa.', on: { click: () => emLoteWA('assumir') } }),
      botao('Resolver', { escrita: true, compacto: true, icone: 'circle-check', motivo: sel.size ? '' : 'Marque ao menos uma conversa.', on: { click: () => emLoteWA('resolver') } }),
      botao('Marcar como lidas', { compacto: true, icone: 'mail-open', motivo: sel.size ? '' : 'Marque ao menos uma conversa.', on: { click: () => { for (const x of sel) { const c = contato(x); if (c) marcarLida(c); } E.selWA = null; avisar('Marcadas como lidas neste navegador.'); conteudo(rota()); } } }),
      botao('Sair da seleção', { variante: 'fantasma', soIcone: true, icone: 'x', on: { click: () => { E.selWA = null; conteudo(rota()); } } })) : null;
    // Vazios que dizem o próximo passo (item 157).
    const limparTudo = () => { E.buscaWA = ''; E.filtrosWA = {}; E.escopoWA = 'todas'; conteudo(rota()); };
    const vazioLista = q ? vazio('Nenhuma conversa com esse nome.', botao('Limpar a busca', { variante: 'contorno', icone: 'x', on: { click: () => { E.buscaWA = ''; conteudo(rota()); } } }), 'a busca olha o nome do contato e a prévia da última mensagem.')
      : nf ? vazio('Nenhuma conversa com esses filtros.', botao('Limpar filtros', { variante: 'contorno', icone: 'x', on: { click: () => { E.filtrosWA = {}; conteudo(rota()); } } }), `${nf} filtro${nf > 1 ? 's' : ''} ligado${nf > 1 ? 's' : ''} em cima de "${(FILTROS_WA.find(([f]) => f === E.filtroWA) || [])[1] || 'todas'}".`)
        : escopo === 'minhas' ? vazio('Nenhuma conversa com você agora.', el('a', { slot: 'button', 'data-variante': 'contorno', href: '#/atendimento/pessoa', on: { click: () => { E.escopoWA = 'todas'; } } }, icone('hand'), 'Ver quem espera uma pessoa'), 'as conversas que você assumir.')
          : escopo === 'mencoes' ? vazio('Ninguém mencionou você em nota.', null, `as conversas com nota interna que cita @${eu || 'seu nome'}. Escreva @ numa nota para chamar alguém da equipe.`)
            : E.filtroWA === 'encerradas' ? vazio('Nenhuma conversa encerrada nos últimos 30 dias.', botao('Ver todas', { variante: 'contorno', on: { click: limparTudo } }), 'as conversas resolvidas, com o motivo de fechamento.')
              : vazio('Ninguém esperando aqui agora.', botao('Testar a assistente', { variante: 'contorno', icone: 'bot', on: { click: testarAssistente } }), 'a assistente atende quem escreve e passa para uma pessoa quando precisa (prazo correndo, pedido de pessoa, mérito, valores).');
    const rodapeSoneca = emSoneca && !verSoneca ? el('button', { type: 'button', slot: 'link', class: 'peq', style: 'margin:8px 16px', on: { click: () => { E.filtrosWA = { ...fWA, lidas: ['soneca'] }; conteudo(rota()); } } }, icone('alarm-clock'), `${emSoneca} em soneca`) : null;
    const painelLista = el('section', { slot: 'conversation-list-pane', 'aria-label': 'Conversas' }, chipsBusca, abas,
      el('div', { slot: 'conversation-list-controls' }, el('div', { slot: 'conversation-status' }, pills,
        // Auditoria de UX (04/12/2026): o nome de cada pílula à vista, não só na dica.
        el('div', { slot: 'conversation-status-legenda', 'aria-hidden': 'true' }, ['Assistente', 'Equipe', 'Pessoa', 'Encerradas'].map((t) => el('span', { text: t })))), barraDeFiltros(CAMPOS_WA, 'filtrosWA', 'Filtrar conversas', { semBotao: true })),
      el('div', { slot: 'conversation-list', 'aria-multiselectable': sel ? 'true' : null }, itens.length ? itens : vazioLista, rodapeSoneca), barraSel);
    const shell = el('div', { slot: 'inbox-shell', 'data-vista': atual ? (E.painelAberto ? 'painel' : 'conversa') : 'lista',
      'data-painel-aberto': E.painelAberto || null,
      'data-lista-oculta': (atual && E.listaWAOculta) || null,
      'data-painel-oculto': (atual && E.painelWAOculto) || null,
      style: atual && !E.painelWAOculto ? `--painel-wa:${larguraPainelWA()}px` : null }, faixa, painelLista);
    if (atual) shell.append(conversa(atual), painelContato(atual));
    else { shell.dataset.semConversa = ''; shell.append(el('section', { slot: 'conversation-thread' }, vazio('Escolha uma conversa na lista.', null, 'a conversa com as notas internas. Botão direito numa conversa abre as ações (fixar, soneca, marcar como lida); Esc volta à lista.'))); }
    return [el('h1', { class: 'sr-only', text: 'Conversas do WhatsApp' }), shell];
  }
  function alternarSelWA(id) {
    const sel = E.selWA instanceof Set ? E.selWA : new Set();
    if (sel.has(id)) sel.delete(id); else if (sel.size >= LOTE_WA) { avisar(`Até ${LOTE_WA} conversas de uma vez.`); return; } else sel.add(id);
    E.selWA = sel; conteudo(rota());
  }
  function sonecaWA(c, ate) {
    return fazer(ate ? `adv whatsapp soneca --contato ${c.id} --ate ${ate} --por "${D.usuario.nome}"` : `adv whatsapp soneca --contato ${c.id} --limpar --por "${D.usuario.nome}"`,
      { acao: 'whatsapp_soneca', contato: c.id, ate: ate || '' }).catch(() => {});
  }
  /** Menu "…" e botão direito de cada conversa (item 155; LíderHub: menu do item da caixa de entrada). */
  function menuConversa(ancora, c) {
    const nl = naoLida(c); const fx = fixada(c);
    const abrir = `atendimento/${E.filtroWA}/${c.id}`;
    const item = (ic, t, fn) => el('button', { type: 'button', slot: 'menu-item', role: 'menuitem', on: { click: fn } }, icone(ic), t);
    const amanha8 = () => { const d = new Date(); d.setDate(d.getDate() + 1); d.setHours(8, 0, 0, 0); return d; };
    const daqui = (h) => new Date(Date.now() + h * 3_600_000 + 60_000);
    popoverEm(ancora, 'conversa', `Ações da conversa com ${semFict(c.nome)}`, (r, fechar) => [
      item('message-square', 'Abrir', () => { fechar(); ir(abrir); }),
      item('eye-off', 'Abrir sem marcar como lida', () => { fechar(); E.sombraWA = true; avisar('Modo sombra ligado: abrir conversas não as marca como lidas.'); ir(abrir); }),
      item('square-check', 'Selecionar', () => { fechar(); E.selWA = new Set([c.id]); conteudo(rota()); }),
      item(fx ? 'pin-off' : 'pin', fx ? 'Desafixar' : 'Fixar no topo', () => { fechar(); fixar(c); conteudo(rota()); }),
      item(nl ? 'mail-open' : 'mail', nl ? 'Marcar como lida' : 'Marcar como não lida', () => { fechar(); marcarLida(c, nl); conteudo(rota()); }),
      el('div', { slot: 'menu-separador' }),
      el('div', { slot: 'menu-cabecalho', 'data-titulo': true }, el('strong', { text: c.soneca ? `Em soneca até ${quandoCurtoWA(c.soneca.ate)}` : 'Soneca' }), el('span', { class: 'peq suave', text: 'some da lista; volta na hora ou quando a pessoa escrever' })),
      c.soneca ? item('alarm-clock-off', 'Tirar a soneca', () => { fechar(); sonecaWA(c, ''); })
        : [['Por 1 hora', () => daqui(1)], ['Até amanhã às 8h', amanha8], ['Por 3 dias', () => daqui(72)], ['Por 7 dias', () => daqui(168)]].map(([t, d]) => item('alarm-clock', t, () => { fechar(); sonecaWA(c, isoLocal(d())); })),
      el('div', { slot: 'menu-separador' }),
      item('copy', 'Copiar ID', () => { fechar(); copiar(c.id, 'ID da conversa copiado.'); }),
      el('p', { class: 'peq suave', style: 'margin:6px 10px', text: 'Fixar e lida valem só para você, neste navegador.' }),
    ], 270);
  }
  /** Assumir ou resolver em lote: uma ação por conversa, a mesma de quando se faz uma a uma. */
  function emLoteWA(sub) {
    const todas = [...(E.selWA || [])].map(contato).filter(Boolean);
    const cabe = todas.filter((c) => (sub === 'assumir' ? c.estado !== 'equipe' : c.estado !== 'ia' && !donoDe(c)));
    const fora = todas.length - cabe.length;
    if (!cabe.length) { avisar(sub === 'assumir' ? 'Todas as marcadas já estão com a equipe.' : 'Só dá para resolver o que está com uma pessoa ou esperando uma.'); return; }
    const q = el('dialog', { slot: 'dialog', 'data-estreito': true, role: 'alertdialog', 'aria-labelledby': 'lote-t' }, el('form', { method: 'dialog' },
      el('div', { slot: 'dialog-corpo' }, el('h2', { id: 'lote-t', text: `${sub === 'assumir' ? 'Assumir' : 'Resolver'} ${cabe.length} conversa${cabe.length > 1 ? 's' : ''}?` }),
        el('p', { class: 'suave', text: sub === 'assumir' ? 'A assistente para de responder nelas até alguém devolver. Nada é enviado ao cliente.' : 'Saem da fila, sem motivo de fechamento e sem pedir avaliação. Nada é enviado ao cliente.' }),
        fora ? el('p', { class: 'peq', text: `${fora} das marcadas fica${fora > 1 ? 'm' : ''} de fora (${sub === 'assumir' ? 'já com a equipe' : 'com a assistente'}).` }) : null),
      el('div', { slot: 'dialog-pe' }, el('button', { slot: 'button', 'data-variante': 'contorno', type: 'submit', value: 'nao' }, 'Cancelar'),
        el('button', { slot: 'button', 'data-variante': 'primario', type: 'submit', value: 'ok' }, sub === 'assumir' ? 'Assumir' : 'Resolver'))));
    q.addEventListener('close', async () => {
      const v = q.returnValue; q.remove();
      if (v !== 'ok') return;
      if (!MODO_API) { avisar(`Protótipo: nada foi gravado. Na fase 2, isto roda ${cabe.length}× o comando:`, `adv whatsapp ${sub} --contato <id> --por "${D.usuario.nome}"`); return; }
      E.gravando = true; let ok = 0; const erros = [];
      for (const c of cabe) { try { await postarAcao({ acao: 'whatsapp', sub, contato: c.id }); ok++; } catch (e) { erros.push(`${semFict(c.nome)}: ${e.message}`); } }
      E.gravando = false; E.selWA = null;
      avisar(`${ok} de ${cabe.length} ${sub === 'assumir' ? 'assumida' : 'resolvida'}${ok === 1 ? '' : 's'}.${erros.length ? ` Não foram: ${erros.slice(0, 3).join('; ')}${erros.length > 3 ? '…' : ''}` : ''}`, null, null, Boolean(erros.length));
      await atualizar(true);
    });
    document.body.append(q); abrirPergunta(q, 'nao');
  }
