  // ---------- Hoje ----------
  /** O dia da advogada: números, até 3 coisas que pedem ela agora e o resto em cartões; o que está vazio vira "Em dia". */
  /**
   * Hoje (item 103, pedido do dono): prático e limpo. Ordem de leitura: números → "Faça agora" (lista única por
   * prioridade, no máximo 5) → duas colunas (o dia e os próximos dias | WhatsApp, aprovações, vigia) → rotina recolhida.
   * Nada aparece duas vezes: o que está em "Faça agora" sai dos blocos de baixo.
   */
  function telaHoje() {
    const ag0 = dadosAgenda();
    const advogada = !MODO_API || SESSAO?.papel === 'advogada';
    const eu = semFict(D.usuario?.nome || '');
    const so = Boolean(E.soMinhas);
    const meuCaso = (id) => { const k = caso(id); return !so || (k && (semFict(k.responsavel) === eu || semFict(k.proxima_acao?.responsavel || '') === eu)); };
    const ag = { prazos: ag0.prazos.filter((p) => meuCaso(p.caso)), agenda: ag0.agenda.filter((e) => meuCaso(e.caso)) };
    const casosVis = ativos().filter((c) => meuCaso(c.id));
    const urgentes = ag.prazos.filter((p) => p.nivel === 'urgente').sort((a, b) => a.vencimento.localeCompare(b.vencimento));
    const naFila = D.contatos.filter((c) => c.estado === 'pessoa' || (so && c.estado === 'equipe' && semFict(c.com || '') === eu)).sort((a, b) => Number(b.urgente) - Number(a.urgente));
    const compHoje = ag.agenda.filter((e) => e.data === HOJE);
    const vencidas = casosVis.filter(acaoVencida);
    const aprov = pendentes().filter((a) => !so || meuCaso(a.caso));
    const vigia = D.dia?.vigia || [];
    const dia = D.dia || {};

    // 1. Faça agora: o que tem consequência hoje, em ordem (prazo urgente, cliente urgente, decisão da advogada, ação vencida, data a confirmar).
    const agora = [
      ...urgentes.map((p) => ({ chave: `p|${p.caso}|${p.descricao}`, ic: 'hourglass', est: 'urgente', t: p.descricao, sub: semFict(p.apelido), quando: quando(p.vencimento), href: `#/casos/${encodeURIComponent(p.caso)}/prazos` })),
      ...naFila.filter((c) => c.urgente).map((c) => ({ chave: `c|${c.id}`, ic: 'message-circle', est: 'urgente', t: `${semFict(c.nome)} espera uma pessoa`, sub: N.MOTIVOS[c.motivo] || c.motivo || '', quando: c.ultima, href: `#/atendimento/pessoa/${c.id}` })),
      ...(advogada ? aprov.map((a) => ({ chave: `a|${a.id}`, ic: 'stamp', est: 'pendente', t: a.portao ? `Decidir o portão ${a.portao}: ${a.titulo.toLowerCase()}` : `Decidir: ${a.titulo.toLowerCase()}`, sub: semFict(a.quem), quando: a.desde, href: `#/aprovacoes/pendentes/${encodeURIComponent(a.id)}` })) : []),
      ...vencidas.map((c) => ({ chave: `v|${c.id}`, ic: 'clock', est: 'urgente', t: c.proxima_acao.descricao, sub: semFict(c.apelido), quando: quando(c.proxima_acao.data), href: `#/casos/${encodeURIComponent(c.id)}` })),
      ...ag.agenda.filter((e) => e.a_confirmar).map((e) => ({ chave: `d|${e.caso}|${e.data}`, ic: 'calendar', est: 'pendente', t: `Confirmar a data: ${e.tipo}`, sub: semFict(e.apelido), quando: quando(e.data), href: '#/prazos/agenda' })),
    ];
    const MAX = 5;
    const mostrados = E.agoraTudo ? agora : agora.slice(0, MAX);
    const vistos = new Set(mostrados.map((x) => x.chave));

    const numero = (n, t, href, est) => el('a', { slot: 'hoje-numero', href, 'data-estado': n && est ? est : null }, el('strong', { text: String(n) }), el('span', { text: t }));
    // `noAgora`: quantos deste tipo já estão em "Faça agora" e por isso saem do cartão; o cabeçalho diz, para o número
    // bater com o do topo (auditoria de 05/12/2026: o topo dizia 4 aguardam e o cartão, 3).
    const bloco = (titulo, ic, itens, { href, vazioTexto, n, noAgora } = {}) => el('section', { slot: 'hoje-bloco', 'aria-label': titulo },
      el('header', {}, icone(ic), el('h2', { text: titulo }), n ? contagem(n) : null, noAgora ? el('span', { class: 'peq suave', text: `+ ${noAgora} em Faça agora` }) : null, href && itens.length ? el('a', { href, class: 'peq link-caso' }, 'ver tudo') : null),
      itens.length ? el('ul', { slot: 'hoje-itens' }, itens) : el('p', { class: 'peq suave', text: vazioTexto || 'Nada por aqui.' }));
    const item = ({ ic, est, t, sub, href, direita }) => el('li', { 'data-estado': est || null }, el('a', { href },
      el('span', { slot: 'hoje-item-icone' }, icone(ic)), el('span', { slot: 'hoje-item-texto' }, el('span', { text: t }), sub ? el('span', { class: 'peq suave', text: sub }) : null),
      direita ? el('span', { slot: 'hoje-item-direita', text: direita }) : null));

    // 2. O dia, hora a hora (compromissos, prazos e ações de hoje).
    const doDia = [
      ...compHoje.map((e) => ({ h: e.hora || '', ic: 'calendar', t: `${e.tipo}${e.local ? ` · ${e.local}` : ''}`, sub: semFict(e.apelido), est: e.a_confirmar ? 'pendente' : null, href: '#/prazos/agenda' })),
      ...ag.prazos.filter((p) => p.vencimento === HOJE).map((p) => ({ h: '', ic: 'hourglass', t: `Prazo: ${p.descricao}`, sub: semFict(p.apelido), est: 'urgente', href: `#/casos/${encodeURIComponent(p.caso)}/prazos` })),
      ...casosVis.filter((c) => c.proxima_acao?.data === HOJE).map((c) => ({ h: '', ic: 'clock', t: c.proxima_acao.descricao, sub: `${semFict(c.apelido)} · ${semFict(c.proxima_acao.responsavel) || 'sem responsável'}`, est: null, href: `#/casos/${encodeURIComponent(c.id)}` })),
    ].sort((a, b) => (a.h || '99').localeCompare(b.h || '99'));
    const linhaDoDia = doDia.length ? el('ol', { slot: 'hoje-linha' }, doDia.map((x, i) => el('li', { 'data-estado': x.est }, el('span', { slot: 'hoje-hora', text: x.h || (i && !doDia[i - 1].h ? '' : 'dia todo') }), el('b', { 'aria-hidden': 'true' }),
      el('div', {}, el('a', { href: x.href, class: 'link-caso' }, x.t), el('div', { class: 'peq suave', text: x.sub }))))) : null;

    // 3. Próximos 7 dias (sem hoje e sem o que já está em "Faça agora").
    const ate7 = somaDias(HOJE, 7);
    const proximos = [
      ...ag.prazos.filter((p) => p.vencimento > HOJE && p.vencimento <= ate7 && !vistos.has(`p|${p.caso}|${p.descricao}`)).map((p) => ({ d: p.vencimento, ic: 'hourglass', est: !p.conferido ? 'pendente' : null, t: p.descricao, sub: `${semFict(p.apelido)}${p.conferido ? '' : ' · sem conferência'}`, href: `#/casos/${encodeURIComponent(p.caso)}/prazos` })),
      ...ag.agenda.filter((e) => e.data > HOJE && e.data <= ate7 && !e.a_confirmar).map((e) => ({ d: e.data, ic: 'calendar', est: avisoDevido(e) ? 'pendente' : null, t: `${e.tipo}${e.hora ? ` às ${e.hora}` : ''}`, sub: `${semFict(e.apelido)}${avisoDevido(e) ? ` · avisar o cliente (${avisoDevido(e) === '7d' ? '7 dias' : '1 dia'})` : ''}`, href: '#/prazos/agenda' })),
    ].sort((a, b) => a.d.localeCompare(b.d));

    // Coluna da direita: WhatsApp, aprovações, vigia (sem repetir o que já está em "Faça agora").
    const fila = naFila.filter((c) => !vistos.has(`c|${c.id}`));
    const aprovRest = aprov.filter((a) => !(advogada && vistos.has(`a|${a.id}`)));
    const acima = casosVis.filter(acimaDaMeta);
    const semAcao = casosVis.filter((c) => !c.proxima_acao?.descricao);

    const rotina = acima.length + semAcao.length;
    // A Vigia entra na coluna que tiver menos linhas.
    const linhasEsquerda = doDia.length + Math.min(proximos.length, 7);
    const linhasDireita = Math.min(fila.length, 4) + Math.min(aprovRest.length, 4) + Math.min((D.pedidos || []).length, 4);
    const vigiaNaDireita = linhasDireita < linhasEsquerda;
    const blocoVigia = bloco('Vigia (24 h)', 'scale', vigia.slice(0, 4).map((a) => item({ ic: a.tipo === 'intimacao' ? 'scale' : 'info', est: a.nivel === 'alto' ? 'pendente' : null, t: String(a.texto).replace(/\s*\((?:rode )?adv [^)]*\)/g, ''), sub: { intimacao: 'Intimação', movimento: 'Movimento', prazo: 'Prazo', direito: 'Direito', backup: 'Backup' }[a.tipo] || a.tipo, href: a.caso ? `#/casos/${encodeURIComponent(a.caso)}` : '#/prazos/intimacoes', direita: new Date(a.em).toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' }) })), { href: '#/prazos/intimacoes', n: vigia.length, vazioTexto: 'Sem novidade da vigia.' });
    return el('div', { slot: 'hoje' },
      el('header', { slot: 'hoje-cabecalho' },
        el('div', {}, el('h1', { text: `${dia.saudacao || 'Olá'}${dia.advogado ? `, ${semFict(dia.advogado)}` : D.usuario?.nome ? `, ${semFict(D.usuario.nome)}` : ''}` }),
          el('p', { class: 'suave linha' }, `${dia.extenso || curta(HOJE)}${dia.dia_util === false ? ` · não é dia útil${dia.motivo_nao_util ? ` (${dia.motivo_nao_util})` : ''}` : ''}`, sobreTela('hoje'))),
        el('div', { slot: 'toggle-group', role: 'group', 'aria-label': 'Mostrar' }, [[false, 'Escritório'], [true, 'Só as minhas']].map(([v, t]) =>
          el('button', { type: 'button', 'aria-pressed': String(so === v), on: { click: () => { E.soMinhas = v; conteudo(rota()); } } }, icone(v ? 'user' : 'users'), t)))),
      el('nav', { slot: 'hoje-numeros', 'aria-label': 'Resumo' },
        numero(urgentes.length, 'prazos urgentes', '#/prazos/urgentes', 'urgente'),
        numero(vencidas.length, 'ações vencidas', '#/casos/urgentes', 'urgente'),
        numero(aprov.length, advogada ? 'aguardam você' : 'aguardam a advogada', '#/aprovacoes/pendentes', 'pendente'),
        numero(naFila.length, 'no WhatsApp', '#/atendimento/pessoa', naFila.some((c) => c.urgente) ? 'urgente' : 'pendente'),
        numero(compHoje.length, 'compromissos hoje', '#/prazos/agenda', null)),
      el('section', { slot: 'hoje-agora', 'aria-label': 'Faça agora' },
        el('header', {}, el('h2', { text: 'Faça agora' }), agora.length ? el('span', { class: 'peq suave', text: agora.length > MAX ? `${mostrados.length} de ${agora.length}, por prioridade` : 'por prioridade' }) : null),
        agora.length ? el('ol', { slot: 'hoje-itens', 'data-destaque': true }, mostrados.map((x) => item({ ...x, direita: x.quando })))
          : el('p', { slot: 'hoje-tudo-certo' }, icone('circle-check'), 'Nada urgente agora.'),
        agora.length > MAX ? botao(E.agoraTudo ? 'Mostrar só os 5 primeiros' : `Ver mais ${agora.length - MAX}`, { variante: 'fantasma', compacto: true, icone: E.agoraTudo ? 'chevron-up' : 'chevron-down', on: { click: () => { E.agoraTudo = !E.agoraTudo; conteudo(rota()); } } }) : null),
      el('div', { slot: 'hoje-colunas' },
        el('div', { slot: 'hoje-coluna' },
          el('section', { slot: 'hoje-bloco', 'aria-label': 'Hoje, hora a hora' },
            el('header', {}, icone('calendar-clock'), el('h2', { text: 'Hoje, hora a hora' }), doDia.length ? contagem(doDia.length) : null, el('a', { href: '#/prazos/agenda', class: 'peq link-caso' }, 'agenda')),
            linhaDoDia || el('p', { class: 'peq suave', text: 'Nada marcado para hoje.' })),
          bloco('Próximos 7 dias', 'calendar-days', proximos.slice(0, 7).map((x) => item({ ...x, direita: quando(x.d) })), { href: '#/prazos/agenda', n: proximos.length, vazioTexto: 'Nada nos próximos 7 dias.' }),
          vigiaNaDireita ? null : blocoVigia),
        el('div', { slot: 'hoje-coluna' },
          bloco('WhatsApp', 'message-circle', fila.slice(0, 4).map((c) => item({ ic: 'message-circle', est: c.urgente ? 'urgente' : null, t: semFict(c.nome), sub: N.MOTIVOS[c.motivo] || c.previa || '', href: `#/atendimento/pessoa/${c.id}`, direita: c.ultima })), { href: '#/atendimento/pessoa', n: fila.length, noAgora: naFila.length - fila.length, vazioTexto: 'Ninguém mais esperando.' }),
          bloco(advogada ? 'Aguardam você' : 'Aguardam a advogada', 'stamp', aprovRest.slice(0, 4).map((a) => item({ ic: 'stamp', est: null, t: a.portao ? `Portão ${a.portao}: ${a.titulo}` : a.titulo, sub: semFict(a.quem), href: `#/aprovacoes/pendentes/${encodeURIComponent(a.id)}`, direita: a.desde })), { href: '#/aprovacoes/pendentes', n: aprovRest.length, noAgora: aprov.length - aprovRest.length, vazioTexto: advogada && aprov.length ? 'As decisões estão em "Faça agora".' : 'Nada esperando.' }),
          (D.pedidos || []).length ? bloco('Pedidos à equipe', 'sparkles', D.pedidos.slice(0, 4).map((p) => item({ ic: 'sparkles', est: null, t: `${nomePedido(p).replace(/^Especialista: /, '')}${p.texto ? `: ${p.texto}` : ''}`, sub: `${semFict(p.apelido)} · pedido por ${semFict(p.por)}`, href: `#/casos/${encodeURIComponent(p.caso)}/equipe`, direita: new Date(p.em).toLocaleDateString('pt-BR', { day: '2-digit', month: '2-digit' }) })), { n: D.pedidos.length }) : null,
          vigiaNaDireita ? blocoVigia : null)),
      rotina ? el('details', { slot: 'hoje-rotina' }, el('summary', {}, icone('list'), `Rotina: ${acima.length} acima da meta da etapa · ${semAcao.length} sem próxima ação`),
        el('div', { slot: 'hoje-colunas' },
          bloco('Acima da meta da etapa', 'hourglass', acima.slice(0, 6).map((c) => item({ ic: 'hourglass', est: 'pendente', t: semFict(c.apelido), sub: `${nomeEtapa(c.etapa)} · meta ${emDias(c.meta ?? '—')}`, href: `#/casos/${encodeURIComponent(c.id)}`, direita: `${emDias(c.parado_dias)}` })), { href: '#/casos/parados', n: acima.length }),
          bloco('Sem próxima ação', 'circle-dashed', semAcao.slice(0, 6).map((c) => item({ ic: 'circle-dashed', t: semFict(c.apelido), sub: `${nomeBeneficio(c.beneficio)} · ${nomeEtapa(c.etapa)}`, href: `#/casos/${encodeURIComponent(c.id)}` })), { href: '#/casos/sem-acao', n: semAcao.length }))) : null,
      MODO_API && dia.intimacoes_lidas === false ? el('p', { class: 'peq suave', text: 'Intimações do DJEN: o painel não consulta a rede. Elas entram quando a rotina de intimações roda (Gestão › Rotinas).' }) : null);
  }

  // ---------- Agenda e prazos ----------
  /** Agenda e prazos da janela de 14 dias. No protótipo (sem essas listas), saem dos casos. */
  function dadosAgenda() {
    if (D.agenda && D.prazos) return { agenda: D.agenda, prazos: D.prazos };
    return {
      agenda: D.casos.filter((c) => c.agenda).map((c) => ({ caso: c.id, apelido: c.apelido, tipo: c.agenda.tipo, tipo_id: 'outro', data: c.agenda.data, hora: '', local: '', a_confirmar: false, avisado_7d: diasAte(c.agenda.data) > 7, avisado_1d: false, faltam: diasAte(c.agenda.data) })),
      prazos: D.casos.filter((c) => c.prazo).map((c) => ({ caso: c.id, apelido: c.apelido, descricao: c.prazo.descricao, vencimento: c.prazo.data, interno: '', origem: '', conferido: c.prazo.conferido, faltam: diasAte(c.prazo.data), nivel: c.prazo.nivel })),
    };
  }
  /** Aviso ao cliente que já devia ter saído (7 dias e 1 dia antes; referencias/whatsapp.md). */
  const avisoDevido = (e) => (!e.avisado_7d && e.faltam <= 7 && e.faltam > 1 ? '7d' : !e.avisado_1d && e.faltam <= 1 && e.faltam >= 0 ? '1d' : '');
  const FILTROS_PRAZO = {
    agenda: { titulo: 'Agenda dos próximos 14 dias', fn: () => true },
    urgentes: { titulo: 'Prazos vencidos e urgentes', fn: (i) => i.tipo === 'prazo' && i.p.nivel === 'urgente' },
    proximos: { titulo: 'Próximos prazos', fn: (i) => i.tipo === 'prazo' && i.p.nivel !== 'urgente' },
    'sem-conferencia': { titulo: 'Prazos sem conferência', fn: (i) => i.tipo === 'prazo' && !i.p.conferido },
    // Avisos ao cliente (item 64, LíderHub: Mensagens agendadas): os de 7 e 1 dia que já deviam ter saído e as datas a confirmar.
    avisos: { titulo: 'Avisos ao cliente', fn: (i) => i.tipo === 'compromisso' && (Boolean(avisoDevido(i.e)) || i.e.a_confirmar) },
  };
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
    const pessoa = filtro === 'agenda' ? (E.pessoaAgenda || '') : '';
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
    const chip = (v, t) => el('button', { type: 'button', slot: 'filter-pill', 'aria-pressed': String(so === v), on: { click: () => { E.filtroAgenda = v; conteudo(rota()); } } }, t, ' ', contagem(contaTipo(v)));
    const barra = el('div', { slot: 'toolbar' }, el('h1', { text: filtro === 'agenda' ? 'Agenda' : f.titulo }),
      filtro !== 'agenda' ? el('div', { slot: 'filter-pills' }, el('a', { slot: 'filter-pill', href: '#/prazos/agenda', title: 'Limpar filtro e ver toda a agenda (14 dias)' }, icone('arrow-left'), 'Toda a agenda')) : null,
      filtro === 'agenda' ? el('div', { slot: 'filter-pills', role: 'group', 'aria-label': 'Mostrar' }, chip('tudo', 'Tudo'), chip('prazo', 'Prazos'), chip('compromisso', 'Compromissos'), chip('acao', 'Ações')) : null,
      so === 'compromisso' ? el('select', { slot: 'select', 'data-tamanho': 'm', 'aria-label': 'Tipo de compromisso', on: { change: (e) => { E.tipoAgenda = e.target.value; conteudo(rota()); } } },
        [['', 'Todos os tipos'], ...Object.entries(N.COMPROMISSOS)].map(([v, t]) => el('option', { value: v, text: t, selected: (E.tipoAgenda || '') === v }))) : null,
      filtro === 'agenda' ? el('select', { slot: 'select', 'data-tamanho': 'm', 'aria-label': 'Pessoa', on: { change: (e) => { E.pessoaAgenda = e.target.value; conteudo(rota()); } } },
        [['', 'Toda a equipe'], ...D.equipe.map((p) => [p, semFict(p)])].map(([v, t]) => el('option', { value: v, text: t, selected: pessoa === v }))) : null,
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
    if (visao !== 'lista') return [barra, E.googlePlano ? cartaoGoogle() : null, gradeAgenda(itens, visao)];
    return [barra, E.googlePlano && filtro === 'agenda' ? cartaoGoogle() : null, el('div', { slot: 'agenda-frame' }, lista,
      el('p', { class: 'peq suave', style: 'padding:0 16px 24px', text: 'Prazo é estimativa até alguém conferir: feriado local e portaria de suspensão não entram na conta. Intimações novas entram pela rotina de intimações (Gestão › Rotinas).' }))];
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
      return el('a', { slot: 'agenda-chip', 'data-estado': est, href: `#/casos/${encodeURIComponent(href)}${i.tipo === 'prazo' ? '/prazos' : ''}`, title: `${txt} · ${semFict(ap)}` }, icone(ic), el('span', { text: `${txt} · ${semFict(ap)}` }));
    };
    const max = visao === 'mes' ? 3 : 99;
    const cabecalho = el('div', { slot: 'agenda-grade-cabecalho' },
      el('div', { slot: 'toggle-group', role: 'group', 'aria-label': 'Navegar' },
        el('button', { type: 'button', 'aria-label': visao === 'semana' ? 'Semana anterior' : 'Mês anterior', on: { click: mover(-1) } }, icone('chevron-left')),
        el('button', { type: 'button', on: { click: () => { E.agendaRef = HOJE; conteudo(rota()); } } }, 'Hoje'),
        el('button', { type: 'button', 'aria-label': visao === 'semana' ? 'Próxima semana' : 'Próximo mês', on: { click: mover(1) } }, icone('chevron-right'))),
      el('h2', { text: titulo }),
      el('span', { class: 'peq suave', text: `O painel lê ${curta(HOJE)} a ${curta(limiteDados)} (janela do adv painel); dias fora dela ficam esmaecidos.` }));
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
  const linkCaso = (id, apelido) => el('a', { href: `#/casos/${encodeURIComponent(id)}`, class: 'link-caso' }, ...fict(apelido));
  /**
   * Linha da agenda (redesenho de 03/12/2026): ícone do tipo · quando (só onde informa: hora hoje e amanhã, data nos
   * outros grupos) · o quê e o caso · o que está pendente (selo pequeno) · responsável · ações ao passar o mouse.
   * O prazo processual vem em negrito com "Prazo"; a próxima ação interna, em texto normal.
   */
  function itemAgenda(i, grupo = '') {
    const diaCurto = (d) => (grupo === 'vencidos' ? (diasAte(d) === -1 ? 'ontem' : `há ${emDias(-diasAte(d))}`) : ['hoje', 'amanha'].includes(grupo) ? '' : `${SEMANA[new Date(`${d}T12:00:00Z`).getUTCDay()].slice(0, 3)} ${curta(d)}`);
    const acao = (ic, t, fn, ad) => botao(t, { escrita: true, variante: 'fantasma', soIcone: true, icone: ic, advogada: ad, on: { click: (ev) => { ev.stopPropagation(); fn(); } } });
    const resp = respDoItem(i);
    const linha = (estado, ic, quandoTxt, titulo, sub, pend, acoes) => el('li', { slot: 'agenda-linha', 'data-estado': estado || null, 'data-tipo': i.tipo },
      icone(ic), el('span', { slot: 'agenda-quando', text: quandoTxt }),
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
    return linha(acaoVencida(c) ? 'urgente' : null, 'clock', diaCurto(c.proxima_acao.data),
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
        titulo: 'Enviar ao Google Agenda', descricao: `${g.plano.length} compromisso(s) da prévia. Só tipo, apelido e local; nada é apagado.`, campos: [], confirmar: 'Enviar',
        comando: () => 'adv agenda google enviar --confirmar', pedido: () => ({ acao: 'google', sub: 'enviar' }) }) } }) : null);
  }

  // ---------- Produção ----------
  function telaProducao() {
    const p = D.producao;
    const barra = el('div', { slot: 'toolbar' }, el('h1', { text: 'Produção' }), p ? el('span', { class: 'peq suave', text: `últimos ${p.janela} dias, desde ${curta(p.desde)}` }) : null,
      el('span', { class: 'espaco' }),
      p ? el('label', { class: 'peq suave linha' }, 'Tempo na etapa', el('select', { slot: 'select', 'data-tamanho': 'm', 'aria-label': 'Tempo na etapa: média ou percentil', title: 'A média esconde o caso que travou; o P90 mostra (9 em cada 10 passagens levaram até isso).', on: { change: (e) => { E.tempoProducao = e.target.value; conteudo(rota()); } } },
        [['media', 'Média'], ['p50', 'Mediana (P50)'], ['p90', 'P90']].map(([v, t]) => el('option', { value: v, text: t, selected: (E.tempoProducao || 'media') === v })))) : null);
    if (!p) return [barra, vazio('A demonstração da fase 0 não tem os números de produção. Veja no servidor: node painel-web/servidor.mjs --demo.')];
    // Sem número, diz por quê (item 130): `semDado` vai embaixo do rótulo.
    // LíderHub (referencia-ui/23, cartões do Disparo): cada número diz de onde vem e o que não mede (ⓘ ao lado do rótulo).
    const DEF = {
      perdidos: 'Prazos que venceram no período e foram cumpridos depois do fatal, ou não foram cumpridos. A meta é zero.',
      no_interno: 'Prazos que venceram no período e foram cumpridos até o prazo interno. Prazo marcado como cumprido sem a data não entra.',
      no_fatal: 'Cumpridos depois do prazo interno, mas até o fatal. Não é perda, mas é aperto.',
      sem_conferencia: 'Prazos ainda abertos que ninguém da equipe conferiu. O prazo de intimação nasce provisório: confira na publicação.',
      taxa_exito: 'Favoráveis sobre favoráveis, parciais e desfavoráveis com desfecho no período. Desistência e arquivamento não entram.',
      base: 'Casos com desfecho registrado no período, sem desistência e arquivamento. É a base da taxa de êxito.',
      favoraveis: 'Desfechos favoráveis no período. Os parciais entram na base, mas não aqui.',
      sem_desfecho: 'Casos encerrados sem o desfecho registrado, de qualquer data (não só do período). É o que falta registrar.',
      protocolados: 'Casos que chegaram à etapa Protocolo no período, vindos de uma etapa anterior, pelo histórico do caso.',
      encerrados: 'Casos movidos para Encerrado no período, pelo histórico do caso.',
      por_semana: 'Protocolados no período divididos pelas semanas da janela.',
      reprovadas: 'Saídas da Revisão que voltaram a uma etapa anterior, sobre todas as saídas da Revisão no período.',
      ia: 'Chamadas de IA registradas nos casos no período. Chamada sem registro no caso não conta.',
      opus: 'Parte das chamadas registradas que usou o modelo maior (opus), o do julgamento jurídico.',
    };
    const num = (n, t, est, semDado, def) => el('div', { slot: 'report-numero', 'data-vazio': n == null || n === '—' || null }, el('strong', { style: est && n != null ? `color:var(--${est}-ink)` : null, text: n == null ? '—' : typeof n === 'number' ? n.toLocaleString('pt-BR') : String(n) }), el('span', { class: 'suave peq linha' }, t, def ? dica(DEF[def]) : null), (n == null || n === '—') && semDado ? el('span', { class: 'suave peq', text: semDado }) : null);
    const pct = (x) => (x == null ? '—' : `${Math.round(x * (x <= 1 ? 100 : 1))}%`);
    const linhas = p.etapas.filter((e) => e.etapa !== 'encerrado').map((e) => el('tr', { 'data-estado': e.acima_do_limite ? 'urgente' : e.acima_da_meta ? 'pendente' : null },
      el('td', {}, nomeEtapa(e.etapa), p.gargalo?.etapa === e.etapa ? el('span', {}, ' ', selo('gargalo', 'pendente')) : null),
      el('td', { text: String(e.em_andamento) }), el('td', { text: e.limite ?? '—' }), el('td', { text: e.meta != null ? `${emDias(e.meta)}` : '—' }),
      el('td', { text: e.acima_da_meta ? String(e.acima_da_meta) : '—', style: e.acima_da_meta ? 'color:var(--pendente-ink);font-weight:600' : null }),
      el('td', { text: e.em_andamento ? `${emDias(e.maior_idade)}` : '—' }), el('td', { title: e.passagens ? `${e.passagens} passagem(ns) no período` : null, text: e.passagens ? `${emDias({ media: e.tempo_medio, p50: e.tempo_p50, p90: e.tempo_p90 }[E.tempoProducao || 'media'] ?? '—')}` : '—' })));
    const pz = p.prazos || {};
    const df = p.desfechos || {};
    return [barra, el('div', { slot: 'report' },
      el('section', { slot: 'report-card', style: 'grid-column:1/-1' }, el('h2', { text: 'Linha de produção: casos por etapa' }),
        el('div', { tabindex: '0', 'aria-label': 'Tabela da linha de produção', style: 'overflow-x:auto' }, el('table', { slot: 'record-table' },
          el('thead', {}, el('tr', {}, ['Etapa', 'Na etapa', 'Limite', 'Meta', 'Acima da meta', 'Mais antigo', { media: 'Tempo médio', p50: 'Tempo (mediana)', p90: 'Tempo (P90)' }[E.tempoProducao || 'media']].map((t) => el('th', { scope: 'col', text: t })))),
          el('tbody', {}, linhas))),
        el('p', { class: 'peq suave', text: 'Limite: quantos casos cabem na etapa. Meta: dias na etapa. São a política do escritório: mudam no computador do escritório (Ajustes › Metas).' })),
      el('section', { slot: 'report-card' }, el('h2', { text: 'Atrasados (acima da meta)' }),
        p.atrasados.length ? el('ul', { slot: 'lista-linhas' }, p.atrasados.map((a) => el('li', {}, icone('hourglass'), el('div', {}, linkCaso(a.caso, a.apelido), el('div', { class: 'peq suave', text: `${nomeEtapa(a.etapa)} · ${a.dias} dias (meta ${a.meta}) · ${semFict(a.responsavel) || 'sem responsável'}` }))))) : el('p', { class: 'suave', text: 'Nenhum caso acima da meta.' })),
      el('section', { slot: 'report-card' }, el('h2', { text: 'Eficácia: prazos' }),
        el('div', { slot: 'report-numeros' }, num(pz.perdidos, `perdidos (meta ${pz.meta_perdidos ?? 0})`, pz.perdidos ? 'urgente' : null, null, 'perdidos'), num(pz.no_interno, 'cumpridos no prazo interno', null, null, 'no_interno'),
          num(pz.no_fatal, 'cumpridos só no fatal', pz.no_fatal ? 'pendente' : null, null, 'no_fatal'), num(pz.sem_conferencia, 'abertos sem conferência', pz.sem_conferencia ? 'pendente' : null, null, 'sem_conferencia')),
        el('p', { class: 'peq suave', text: pz.n ? `${pct(pz.taxa_no_prazo)} no prazo, ${pct(pz.taxa_no_interno)} no interno (${pz.n} cumpridos).` : 'Nenhum prazo cumprido na janela ainda.' })),
      el('section', { slot: 'report-card' }, el('h2', { text: 'Efetividade: desfechos' }),
        el('div', { slot: 'report-numeros' }, num(df.taxa_exito == null ? null : pct(df.taxa_exito), 'de êxito', null, 'nenhum caso com desfecho registrado', 'taxa_exito'), num(df.base, 'casos com desfecho', null, null, 'base'), num(df.favoraveis, 'favoráveis', null, null, 'favoraveis'), num(df.encerrados_sem_desfecho, 'encerrados sem desfecho', df.encerrados_sem_desfecho ? 'pendente' : null, null, 'sem_desfecho')),
        df.amostra_pequena ? el('p', { class: 'peq', style: 'color:var(--pendente-ink)', text: 'Amostra pequena (menos de 10 desfechos): a taxa ainda não diz muito.' }) : null),
      el('section', { slot: 'report-card' }, el('h2', { text: 'Eficiência: onde os casos esperam' }),
        ...(p.bola?.por_dono || []).map((b) => el('div', { slot: 'report-barra' }, el('span', { text: b.dono }), el('i', { style: `width:${b.pct}%` }), el('span', { text: `${b.pct}%` }))),
        p.bola?.parados_na_advogada?.length ? el('p', { class: 'peq', text: `Esperando a advogada: ${p.bola.parados_na_advogada.map((x) => `${semFict(x.apelido)} (${emDias(x.dias)})`).join(', ')}.` }) : null),
      el('section', { slot: 'report-card' }, el('h2', { text: 'Vazão e retrabalho' }),
        el('div', { slot: 'report-numeros' }, num(p.vazao.protocolados, 'protocolados', null, null, 'protocolados'), num(p.vazao.encerrados, 'encerrados', null, null, 'encerrados'), num(p.vazao.por_semana, 'protocolados por semana', null, null, 'por_semana'),
          num(p.retrabalho.revisoes ? `${p.retrabalho.reprovadas}/${p.retrabalho.revisoes}` : null, 'revisões reprovadas', p.retrabalho.reprovadas ? 'pendente' : null, 'nenhuma revisão no período', 'reprovadas'))),
      p.ia ? el('section', { slot: 'report-card' }, el('h2', { text: 'Chamadas de IA' }),
        el('div', { slot: 'report-numeros' }, num(p.ia.total, 'chamadas registradas', null, null, 'ia'), num(p.ia.pct_opus == null ? null : `${p.ia.pct_opus}%`, 'no modelo maior (opus)', null, null, 'opus'))) : null)];
  }

