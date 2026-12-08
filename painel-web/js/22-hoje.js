  // ---------- Hoje ----------
  /**
   * Hoje (pedido do dono, 08/12/2026): uma tela, uma pergunta: "o que eu faço agora?". Uma lista só, com uma linha por
   * cliente (o resto dele em "+N"), a agenda com o que tem data e uma linha de atalhos para o que não é urgente.
   * Cor só em prazo urgente. As contagens ficam no trilho; a Ajuda vai no fim, em links simples, sem cartão.
   */
  function telaHoje() {
    const ag0 = dadosAgenda();
    const advogada = !MODO_API || SESSAO?.papel === 'advogada';
    const eu = semFict(D.usuario?.nome || '');
    const so = Boolean(E.soMinhas);
    const meuCaso = (id) => { const k = caso(id); return !so || (k && (semFict(k.responsavel) === eu || semFict(k.proxima_acao?.responsavel || '') === eu)); };
    const ag = { prazos: ag0.prazos.filter((p) => meuCaso(p.caso)), agenda: ag0.agenda.filter((e) => meuCaso(e.caso)) };
    const casosVis = ativos().filter((c) => meuCaso(c.id));
    const naFila = D.contatos.filter((c) => c.estado === 'pessoa' || (so && c.estado === 'equipe' && semFict(c.com || '') === eu));
    const aprov = pendentes().filter((a) => !so || meuCaso(a.caso));
    const vigia = D.dia?.vigia || [];
    const dia = D.dia || {};
    const pedidos = D.pedidos || [];
    const doCaso = (id) => `#/casos/${encodeURIComponent(id)}`;
    const nome = (id, outro) => semFict(caso(id)?.apelido || outro || '');
    const textoVigia = (a) => String(a.texto).replace(/\s*\((?:rode )?adv [^)]*\)/g, '');

    // Tudo o que pede alguém hoje, na ordem de prioridade.
    const pendencias = [
      ...ag.prazos.filter((p) => p.nivel === 'urgente' || p.vencimento === HOJE).sort((a, b) => a.vencimento.localeCompare(b.vencimento))
        .map((p) => ({ chave: `p|${p.caso}|${p.descricao}`, grupo: p.caso, quem: semFict(p.apelido), t: capitalizar(p.descricao), quando: quando(p.vencimento), urgente: true, href: `${doCaso(p.caso)}/prazos` })),
      ...naFila.filter((c) => c.urgente).map((c) => ({ grupo: c.caso || `c|${c.id}`, quem: nome(c.caso, c.nome), t: 'Espera uma pessoa no WhatsApp', quando: c.ultima, href: `#/atendimento/pessoa/${c.id}` })),
      ...(advogada ? aprov.map((a) => ({ grupo: a.caso || `a|${a.id}`, quem: nome(a.caso, a.quem), t: a.portao ? `Decidir o portão ${a.portao}: ${a.titulo.toLowerCase()}` : `Decidir: ${a.titulo.toLowerCase()}`, quando: a.desde, href: `#/aprovacoes/pendentes/${encodeURIComponent(a.id)}` })) : []),
      ...casosVis.filter((c) => acaoVencida(c) || c.proxima_acao?.data === HOJE).sort((a, b) => a.proxima_acao.data.localeCompare(b.proxima_acao.data))
        .map((c) => ({ grupo: c.id, quem: semFict(c.apelido), t: capitalizar(c.proxima_acao.descricao), quando: quando(c.proxima_acao.data), href: doCaso(c.id) })),
      ...vigia.filter((a) => a.nivel === 'alto' && (!a.caso || meuCaso(a.caso))).map((a, i) => ({ grupo: a.caso || `g|${i}`, quem: a.caso ? nome(a.caso) : 'Vigia', t: textoVigia(a), quando: '', href: a.caso ? doCaso(a.caso) : '#/prazos/intimacoes' })),
      ...pedidos.filter((p) => p.pessoa && semFict(p.pessoa) === eu).map((p) => ({ chave: `e|${p.id}`, grupo: p.caso, quem: semFict(p.apelido), t: `Pedido para você${p.texto ? `: ${p.texto}` : ''}`, quando: '', href: `${doCaso(p.caso)}/equipe` })),
      ...ag.agenda.filter((e) => e.a_confirmar).map((e) => ({ grupo: e.caso, quem: semFict(e.apelido), t: `Confirmar a data: ${e.tipo}`, quando: quando(e.data), href: '#/prazos/agenda' })),
    ];
    const grupos = new Map();
    for (const x of pendencias) grupos.set(x.grupo, [...(grupos.get(x.grupo) || []), x]);
    const agora = [...grupos];
    const MAX = 7;
    const mostrados = E.agoraTudo ? agora : agora.slice(0, MAX);
    E.hojeAbertos ||= new Set();

    const linha = (x, { quem = true } = {}) => el('a', { href: x.href, 'data-urgente': x.urgente || null },
      el('span', { slot: 'hoje-quem', text: quem ? x.quem : '' }), el('span', { slot: 'hoje-oque', text: x.t }), el('span', { slot: 'hoje-quando', text: x.quando || '' }));
    const grupo = ([id, [primeiro, ...resto]]) => {
      const aberto = E.hojeAbertos.has(id);
      return el('li', {}, linha(primeiro),
        resto.length ? el('button', { type: 'button', slot: 'hoje-mais', 'aria-expanded': String(aberto), 'aria-label': `${aberto ? 'Recolher' : 'Mostrar'} mais ${resto.length} de ${primeiro.quem}`,
          on: { click: () => { if (aberto) E.hojeAbertos.delete(id); else E.hojeAbertos.add(id); conteudo(rota()); } } }, `+${resto.length}`) : el('span', {}),
        aberto && resto.length ? el('ul', {}, resto.map((x) => el('li', {}, linha(x, { quem: false })))) : null);
    };

    // Agenda: o que tem data marcada nos próximos 7 dias, e os prazos desse período que não estão na lista.
    const naLista = new Set(pendencias.map((x) => x.chave).filter(Boolean));
    const ate7 = somaDias(HOJE, 7);
    const marcados = [
      ...ag.agenda.filter((e) => e.data === HOJE || (e.data > HOJE && e.data <= ate7 && !e.a_confirmar)).map((e) => ({ d: e.data, h: e.hora || '', quem: semFict(e.apelido),
        t: [capitalizar(e.tipo), e.hora, e.local, e.a_confirmar ? 'a confirmar' : avisoDevido(e) ? 'avisar o cliente' : ''].filter(Boolean).join(' · '), href: '#/prazos/agenda' })),
      ...ag.prazos.filter((p) => p.vencimento > HOJE && p.vencimento <= ate7 && !naLista.has(`p|${p.caso}|${p.descricao}`)).map((p) => ({ d: p.vencimento, h: '', quem: semFict(p.apelido),
        t: [`Prazo: ${p.descricao}`, p.conferido ? '' : 'sem conferência'].filter(Boolean).join(' · '), href: `${doCaso(p.caso)}/prazos` })),
    ].sort((a, b) => a.d.localeCompare(b.d) || a.h.localeCompare(b.h));
    const MAX_AGENDA = 6;

    // O que não é para agora: uma linha de atalhos, só com o que existe.
    const fila = naFila.filter((c) => !c.urgente).length;
    const novidades = vigia.filter((a) => a.nivel !== 'alto').length;
    const acima = casosVis.filter(acimaDaMeta).length;
    const semAcao = casosVis.filter((c) => !c.proxima_acao?.descricao).length;
    const outros = pedidos.filter((p) => !naLista.has(`e|${p.id}`));
    const atalho = (n, um, varios, href) => (n ? el('a', { href, class: 'link-caso' }, `${n} ${n > 1 ? varios : um}`) : null);
    const verPedidos = outros.length ? el('button', { type: 'button', slot: 'hoje-atalho', class: 'link-caso', 'aria-haspopup': 'dialog',
      on: { click: (ev) => popoverEm(ev.currentTarget, 'pedidos', 'Pedidos à equipe', (_r, fechar) => outros.map((p) => el('a', { slot: 'menu-item', href: `${doCaso(p.caso)}/equipe`, on: { click: fechar } },
        `${semFict(p.apelido)}: ${nomePedido(p).replace(/^Especialista: /, '')}${p.texto ? ` (${p.texto})` : ''}`)), 360) } }, `${outros.length} ${outros.length > 1 ? 'pedidos' : 'pedido'} à equipe`) : null;
    const tambem = [
      atalho(fila, 'no WhatsApp', 'no WhatsApp', '#/atendimento/pessoa'),
      advogada ? null : atalho(aprov.length, 'aguarda a advogada', 'aguardam a advogada', '#/aprovacoes/pendentes'),
      atalho(novidades, 'novidade da vigia', 'novidades da vigia', '#/prazos/intimacoes'),
      verPedidos,
      atalho(acima, 'caso acima da meta', 'casos acima da meta', '#/casos/parados'),
      atalho(semAcao, 'caso sem próxima ação', 'casos sem próxima ação', '#/casos/sem-acao'),
    ].filter(Boolean);

    return el('div', { slot: 'hoje' },
      el('header', { slot: 'hoje-cabecalho' },
        el('div', {}, el('h1', { text: 'Hoje' }),
          el('p', { class: 'suave linha' }, `${dia.extenso || curta(HOJE)}${dia.dia_util === false ? ` · não é dia útil${dia.motivo_nao_util ? ` (${dia.motivo_nao_util})` : ''}` : ''}`, sobreTela('hoje'))),
        el('div', { slot: 'toggle-group', role: 'group', 'aria-label': 'Mostrar' }, [[false, 'Escritório'], [true, 'Só as minhas']].map(([v, t]) =>
          el('button', { type: 'button', 'aria-pressed': String(so === v), on: { click: () => { E.soMinhas = v; conteudo(rota()); } } }, icone(v ? 'user' : 'users'), t)))),
      el('section', { slot: 'hoje-agora', 'aria-label': 'Para fazer' },
        el('header', {}, el('h2', { text: 'Para fazer' }), pendencias.length ? contagem(pendencias.length) : null),
        agora.length ? el('ol', { slot: 'hoje-lista' }, mostrados.map(grupo))
          : el('p', { slot: 'hoje-tudo-certo' }, icone('circle-check'), 'Nada urgente agora.'),
        agora.length > MAX ? botao(E.agoraTudo ? `Mostrar só os ${MAX} primeiros` : `Ver mais ${agora.length - MAX}`, { variante: 'fantasma', icone: E.agoraTudo ? 'chevron-up' : 'chevron-down', on: { click: () => { E.agoraTudo = !E.agoraTudo; conteudo(rota()); } } }) : null),
      el('section', { slot: 'hoje-agenda', 'aria-label': 'Agenda' },
        el('header', {}, el('h2', { text: 'Agenda' }), el('a', { href: '#/prazos/agenda', class: 'peq link-caso' }, marcados.length > MAX_AGENDA ? `ver mais ${marcados.length - MAX_AGENDA}` : 'ver agenda')),
        marcados.length ? el('ul', { slot: 'hoje-lista', 'data-agenda': true }, marcados.slice(0, MAX_AGENDA).map((x) => el('li', {}, el('a', { href: x.href },
          el('span', { slot: 'hoje-quem', text: capitalizar(quando(x.d)) }), el('span', { slot: 'hoje-oque', text: x.t }), el('span', { slot: 'hoje-quando', text: x.quem })))))
          : el('p', { class: 'peq suave', text: 'Nada marcado nos próximos 7 dias.' })),
      tambem.length ? el('p', { slot: 'hoje-tambem' }, el('span', { class: 'suave', text: 'Também:' }), tambem) : null,
      el('nav', { slot: 'hoje-ajuda', 'aria-label': 'Ajuda' }, el('span', { class: 'suave', text: 'Ajuda:' }), itensDeAjuda(null, { comLia: true })),
      MODO_API && dia.intimacoes_lidas === false ? el('p', { class: 'peq suave', text: 'Intimações do DJEN: o painel não consulta a rede. Elas entram quando a rotina de intimações roda (Gestão › Rotinas).' }) : null);
  }
