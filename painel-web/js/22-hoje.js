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
      conviteTour(),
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
        agora.length > MAX ? botao(E.agoraTudo ? 'Mostrar só os 5 primeiros' : `Ver mais ${agora.length - MAX}`, { variante: 'fantasma', icone: E.agoraTudo ? 'chevron-up' : 'chevron-down', on: { click: () => { E.agoraTudo = !E.agoraTudo; conteudo(rota()); } } }) : null),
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
      // Ajuda (item 258): o mesmo grupo do menu da conta, com a Lia no começo; na largura toda, abaixo das colunas.
      el('section', { slot: 'hoje-bloco', 'data-ajuda': '', 'aria-label': 'Ajuda' },
        el('header', {}, icone('life-buoy'), el('h2', { text: 'Ajuda' })),
        el('div', { slot: 'hoje-ajuda' }, itensDeAjuda(null, { comLia: true }))),
      MODO_API && dia.intimacoes_lidas === false ? el('p', { class: 'peq suave', text: 'Intimações do DJEN: o painel não consulta a rede. Elas entram quando a rotina de intimações roda (Gestão › Rotinas).' }) : null);
  }

