  // ---------- Relatório do atendimento (itens 133 a 138; LíderHub: Atendimentos › Relatório, abas Visão geral · Satisfação · Motivos) ----------
  const relWA = () => D.relatorio_atendimento || { dias: 30, voltou_horas: 24, chegadas: Array.from({ length: 7 }, () => Array(24).fill(0)), resolucoes: [], eventos: {} };
  const nomeFechamento = (m) => (m ? N.MOTIVOS_FECHAMENTO?.[m]?.nome || m : 'Sem motivo');
  const categoriaDe = (m) => (m ? N.MOTIVOS_FECHAMENTO?.[m]?.categoria || null : null);
  const estrelas = (n) => el('span', { slot: 'estrelas', 'aria-label': `${n} de 5`, title: `${n} de 5` }, ...[1, 2, 3, 4, 5].map((i) => el('i', { 'data-cheia': i <= n || null, 'aria-hidden': 'true' }, icone('star'))));
  /** Leva às Conversas com um filtro (o mesmo do botão Filtrar conversas). */
  const irConversasCom = (campo, valores) => () => { E.filtrosWA = { [campo]: valores }; E.escopoWA = 'todas'; E.buscaWA = ''; ir('atendimento/todas'); };
  /** Barra clicável (LíderHub: linha de distribuição com N e %, leva à lista filtrada); desligada quando é 0. */
  const barraClicavel = (texto, n, total, max, acao, estado) => el('button', { type: 'button', slot: 'report-barra', 'data-clicavel': true, 'data-estado': estado || null, disabled: !n || null,
    'aria-label': `${texto}: ${n}${total ? ` (${pct(n, total)})` : ''}${n ? '. Ver as conversas.' : ''}`, on: { click: acao } },
    el('span', { text: texto }), el('i', { style: `width:${(n / Math.max(1, max)) * 100}%` }), el('span', { text: String(n) }), el('span', { class: 'peq suave', text: total ? pct(n, total) : '' }));
  const cartaoGrafico = (ic, titulo, sub, ...filhos) => el('section', { slot: 'report-chart-card' },
    el('div', { slot: 'report-card-cabecalho' }, el('span', { slot: 'report-stat-icone' }, icone(ic)), el('div', { style: 'margin-right:auto' }, el('h3', { text: titulo }), sub ? el('div', { class: 'peq suave', text: sub }) : null)), ...filhos);

  function telaRelatorioAtendimento() {
    const aba = ABAS_REL_WA.some(([a]) => a === E.abaRelWA) ? E.abaRelWA : 'geral';
    const R = relWA();
    const abas = el('div', { slot: 'tabs', role: 'tablist', 'aria-label': 'Partes do relatório do atendimento' }, ABAS_REL_WA.map(([a, t]) =>
      el('button', { type: 'button', role: 'tab', 'aria-selected': String(a === aba), id: `relwa-${a}`, 'aria-controls': 'relwa-painel', on: { click: () => { E.abaRelWA = a; conteudo(rota()); } } }, t)));
    const corpo = !D.contatos.length && !(R.resolucoes || []).length
      ? relatorioVazio(`Nenhuma conversa do WhatsApp nos últimos ${R.dias} dias`, 'Os números vêm do atendimento do escritório (atendimento/ do adv): mensagens, passagens para a equipe, resoluções e avaliações. Aparecem quando a primeira conversa chegar.')
      : { geral: relWAGeral, satisfacao: relWASatisfacao, motivos: relWAMotivos }[aba](R);
    return [el('div', { slot: 'toolbar' }, el('h1', { text: 'Relatório do atendimento' }), el('span', { class: 'espaco' }), botao('Testar a assistente', { icone: 'bot', on: { click: testarAssistente } })),
      el('div', { slot: 'report-shell' },
        el('div', { slot: 'report-toolbar' }, abas, el('span', { class: 'espaco' }), el('span', { class: 'peq suave', text: aba === 'geral' ? `agora e últimos ${R.dias} dias` : aba === 'motivos' ? `últimos ${R.dias} dias` : 'todas as notas' })),
        el('div', { slot: 'report-corpo', role: 'tabpanel', id: 'relwa-painel', 'aria-labelledby': `relwa-${aba}` }, corpo))];
  }
  function relWAGeral(R) {
    const abertas = D.contatos.filter((c) => c.fase !== 'encerrado');
    const naFila = abertas.filter((c) => c.estado === 'pessoa');
    // Sem a data da última mensagem não há espera (antes: "NaN d" no cartão e na fila).
    const espera = (c) => { const t = Date.parse(c.ultima_em || ''); return Number.isFinite(t) ? Math.max(0, Math.round((Date.now() - t) / 60000)) : null; };
    const fmt = (m) => (m == null ? '—' : m < 60 ? `${m} min` : m < 1440 ? `${Math.round(m / 60)} h` : `${emDias(Math.round(m / 1440))}`);
    const esperas = naFila.map(espera).filter((m) => m != null);
    const maior = esperas.length ? Math.max(...esperas) : null;
    const barras = (pares) => { const max = Math.max(1, ...pares.map(([, n]) => n)); return pares.length ? pares.map(([t, n]) => el('div', { slot: 'report-barra' }, el('span', { text: t }), el('i', { style: `width:${(n / max) * 100}%` }), el('span', { text: String(n) }))) : [el('p', { class: 'suave peq', text: 'Nada agora.' })]; };
    const contar = (l, chave, nomes) => Object.entries(l.reduce((t, c) => (c[chave] ? { ...t, [c[chave]]: (t[c[chave]] || 0) + 1 } : t), {})).sort((a, b) => b[1] - a[1]).map(([k, n]) => [nomes[k] || k, n]);
    const notas = D.contatos.flatMap((c) => c.avaliacoes || []);
    const media = notas.length ? notas.reduce((t, a) => t + a.nota, 0) / notas.length : null;
    const res = R.resolucoes;
    const fechou = res.filter((r) => r.voltou != null);
    // Duas faixas (item 134; LíderHub: report-hero-kpis com 3 e report-secondary-kpis com 4).
    return [
      el('div', { slot: 'report-stat-row', 'data-nivel': 'principal' },
        cartaoNumero({ ic: 'message-circle', rotulo: 'Conversas abertas', valor: abertas.length, apoio: 'não encerradas', texto: 'Contatos do WhatsApp em qualquer fase antes de Encerrado. Foto de agora: o período não recorta este número.' }),
        cartaoNumero({ ic: 'hand', rotulo: 'Esperando uma pessoa', valor: naFila.length, apoio: naFila.filter((c) => c.urgente).length ? (() => { const u = naFila.filter((c) => c.urgente).length; return `${u} urgente${u === 1 ? '' : 's'}`; })() : 'nenhuma urgente', estado: naFila.length ? 'pendente' : null, texto: 'A assistente passou para a equipe e ninguém assumiu ainda. Foto de agora. Cair é bom.' }),
        cartaoNumero({ ic: 'star', rotulo: 'Satisfação', valor: media == null ? null : media.toLocaleString('pt-BR', { maximumFractionDigits: 1 }), apoio: `média de ${notas.length} nota${notas.length === 1 ? '' : 's'} (1 a 5)`, semDado: D.atendimento?.avaliacao ? 'nenhuma avaliação recebida ainda' : 'avaliação desligada (Ajustes › Atendimento)', texto: 'Média das notas de 1 a 5, pelo dia em que a nota chegou dentro do período. Só conta quem foi convidado a avaliar ao resolver; uma média alta de poucas notas diz pouco.' })),
      el('div', { slot: 'report-stat-row', 'data-nivel': 'secundario' },
        cartaoNumero({ ic: 'bot', rotulo: 'Com a assistente', valor: abertas.filter((c) => c.estado === 'ia').length, apoio: 'respondendo sozinha agora', texto: 'Conversas que a assistente conduz agora, dentro do que pode fazer. Foto de agora.' }),
        cartaoNumero({ ic: 'user-check', rotulo: 'Com a equipe', valor: abertas.filter((c) => c.estado === 'equipe').length, apoio: `${abertas.filter((c) => c.nao_lidas).length} com não lidas`, texto: 'Conversas assumidas por alguém da equipe agora. Foto de agora: somada a Com a assistente e Esperando, dá Conversas abertas.' }),
        cartaoNumero({ ic: 'circle-check', rotulo: 'Resolvidas', valor: res.length || null, apoio: fechou.length ? `${pct(fechou.filter((r) => r.voltou).length, fechou.length)} voltaram em ${R.voltou_horas} h` : `nos últimos ${R.dias} dias`, semDado: `nenhuma conversa resolvida nos últimos ${R.dias} dias`, texto: `Conversas resolvidas por alguém da equipe nos últimos ${R.dias} dias, pelo dia em que foram resolvidas. "Voltaram": a pessoa escreveu de novo até ${R.voltou_horas} horas depois; cair é bom.` }),
        cartaoNumero({ ic: 'hourglass', rotulo: 'Maior espera', valor: maior == null ? null : fmt(maior), apoio: 'desde a última mensagem', semDado: naFila.length ? 'sem a data da última mensagem' : 'ninguém esperando agora', estado: maior != null && maior > 120 ? 'urgente' : null, texto: 'Há quanto tempo a conversa mais antiga da fila espera, contado da última mensagem da pessoa. Foto de agora. Cair é bom.' })),
      faixaDeTempos(R, fmt),
      el('div', { slot: 'report-chart-row' },
        cartaoGrafico('milestone', 'Por fase', 'conversas abertas agora', ...barras(contar(abertas, 'fase', N.FASES_WA))),
        cartaoGrafico('hand', 'Por que passou para pessoa', 'na fila ou com a equipe', ...barras(contar(abertas.filter((c) => c.estado !== 'ia'), 'motivo', N.MOTIVOS)))),
      el('div', { slot: 'report-chart-row' },
        cartaoGrafico('megaphone', 'Por origem', 'de onde a pessoa veio', ...barras(contar(abertas, 'origem', {}))),
        // Faixas de espera (item 80): quanto tempo a fila espera, clicável para a fila.
        cartaoGrafico('timer', 'Faixas de espera da fila', `${naFila.length} esperando agora`,
          ...[['até 30 min', 0, 30], ['30 min a 2 h', 30, 120], ['2 h a 8 h', 120, 480], ['mais de 8 h', 480, Infinity]].map(([t, a, b]) => { const n = naFila.filter((c) => espera(c) != null && espera(c) >= a && espera(c) < b).length;
            return el('a', { slot: 'faixa', href: '#/atendimento/pessoa', 'data-estado': n && a >= 120 ? 'urgente' : n && a >= 30 ? 'pendente' : null }, el('span', { text: t }), el('strong', { text: String(n) }), el('span', { class: 'peq suave', text: naFila.length ? pct(n, naFila.length) : '—' }), icone('arrow-up-right')); }))),
      mapaDeChegadas(R),
      naFila.length ? cartaoGrafico('clock', 'Fila: quem espera há mais tempo', 'clique para ver o atendimento',
        el('ul', { slot: 'lista-linhas' }, [...naFila].sort((a, b) => (espera(b) ?? -1) - (espera(a) ?? -1)).map((c) => el('li', {}, icone(c.urgente ? 'triangle-exclamation-point' : 'hand'),
          el('button', { type: 'button', slot: 'link-linha', on: { click: (e) => abrirGavetaWA(c.id, 'eventos', e.currentTarget) } }, ...fict(c.nome)), espera(c) == null ? null : selo(fmt(espera(c)), c.urgente ? 'urgente' : 'pendente'))))) : null,
    ];
  }
  function faixaDeTempos(R, fmt) {
    const med = MEDIDAS_TEMPO.some(([k]) => k === E.medidaWA) ? E.medidaWA : 'p50';
    const nome = MEDIDAS_TEMPO.find(([k]) => k === med)[1];
    const T = R.tempos || {};
    const cartao = (k, ic, rotulo, texto, vazio) => { const t = T[k] || { n: 0, pendentes: 0 };
      const v = t[med];
      const espera = k === 'resolucao' ? 'em aberto' : 'esperando';
      return cartaoNumero({ ic, rotulo, valor: v == null ? null : fmt(v), texto,
        apoio: `${med === 'media' ? 'média' : med.toUpperCase()} de ${t.n} · ${t.pendentes ? `${t.pendentes} ${espera}` : k === 'resolucao' ? 'nenhuma em aberto' : 'ninguém esperando'}`,
        semDado: t.pendentes ? `${t.pendentes} ${espera}, nenhuma concluída nos últimos ${R.dias} dias` : vazio,
        estado: k === 'resposta_pessoa' && v != null && v > 120 ? 'pendente' : null }); };
    const u = R.uso;
    return el('div', { slot: 'report-tempos' },
      u ? el('p', { class: 'peq suave', text: `Gasto estimado da assistente com a API: ${usd(u.hoje_usd)} hoje, ${usd(u.periodo_usd)} nos últimos ${R.dias} dias (${u.chamadas} chamadas). O teto fica em Ajustes › Atendimento.` }) : null,
      el('div', { slot: 'report-section-head' }, el('h2', { text: 'Tempos' }), dica(`Em minutos, horas ou dias, nos últimos ${R.dias} dias, pelas horas das mensagens. Média: soma dividida pelo total, puxada por quem esperou muito. P50: metade esperou até isso. P90: 9 em cada 10 esperaram até isso. O adv arredonda sempre para cima.`),
        el('span', { class: 'espaco' }),
        el('label', { class: 'peq suave linha' }, 'Medida', el('select', { slot: 'select', 'data-tamanho': 'm', 'aria-label': 'Medida dos tempos: média ou percentil', on: { change: (e) => { E.medidaWA = e.target.value; conteudo(rota()); } } },
          MEDIDAS_TEMPO.map(([v, t]) => el('option', { value: v, text: t, selected: v === med }))))),
      el('div', { slot: 'report-stat-row', 'data-nivel': 'principal', 'aria-label': `Tempos (${nome})` },
        cartao('primeira_resposta', 'message-circle-reply', 'Primeira resposta', 'Da mensagem da pessoa que abre a espera até a próxima mensagem do escritório (da assistente ou da equipe), pelas esperas que começaram no período. Na mediana, um atendimento esquecido não distorce o número como na média. Quem ainda espera não entra: fica em "esperando". Cair é bom.', `nenhuma mensagem recebida nos últimos ${R.dias} dias`),
        cartao('resposta_pessoa', 'user-check', 'Resposta de uma pessoa', 'De quando a conversa passou para a equipe até a primeira mensagem de alguém da equipe pelo painel, pelas passagens do período. É maior que a Primeira resposta de propósito: a assistente responde na hora. Cair é bom.', `nada passou para a equipe nos últimos ${R.dias} dias`),
        cartao('resolucao', 'circle-check', 'Resolução', 'Da primeira mensagem do episódio até alguém resolver a conversa (Resolver, no painel), pelas resolvidas no período. As em aberto não entram, por isso o número não bate com Conversas abertas. Cair é bom.', `nenhuma conversa resolvida nos últimos ${R.dias} dias`)));
  }
  /** Quando as mensagens chegam (item 135; LíderHub: "Quando os atendimentos entram"): dia da semana × hora. */
  function mapaDeChegadas(R) {
    const ORDEM = [1, 2, 3, 4, 5, 6, 0];
    const NOME = ['Domingo', 'Segunda', 'Terça', 'Quarta', 'Quinta', 'Sexta', 'Sábado'];
    const m = R.chegadas || [];
    const total = m.flat().reduce((t, n) => t + n, 0);
    const sub = `Mensagens das pessoas nos últimos ${R.dias} dias, por dia e hora (horário de Brasília)`;
    if (!total) return cartaoGrafico('calendar-clock', 'Quando as mensagens chegam', sub, el('p', { class: 'peq suave', text: `— Sem dado: nenhuma mensagem recebida nos últimos ${R.dias} dias.` }));
    const max = Math.max(...m.flat());
    let pico = [0, 0];
    for (const d of ORDEM) for (let h = 0; h < 24; h++) if (m[d][h] > m[pico[0]][pico[1]]) pico = [d, h];
    const porDia = ORDEM.map((d) => [d, m[d].reduce((t, n) => t + n, 0)]).sort((a, b) => b[1] - a[1]);
    const resumo = `Pico: ${NOME[pico[0]].toLowerCase()}, ${pico[1]} h (${m[pico[0]][pico[1]]} mensagem${m[pico[0]][pico[1]] > 1 ? 's' : ''}). Dia mais movimentado: ${NOME[porDia[0][0]].toLowerCase()} (${pct(porDia[0][1], total)}).`;
    const grade = el('div', { slot: 'report-heatmap', role: 'img', 'aria-label': `${total} mensagens. ${resumo}` },
      el('span', { 'aria-hidden': 'true' }), ...Array.from({ length: 24 }, (_, h) => el('span', { slot: 'heatmap-hora', 'aria-hidden': 'true', text: h % 3 === 0 ? String(h) : '' })),
      ...ORDEM.flatMap((d) => [el('span', { slot: 'heatmap-dia', 'aria-hidden': 'true', text: NOME[d].slice(0, 3) }),
        ...m[d].map((n, h) => el('i', { 'aria-hidden': 'true', style: `--n:${n ? 0.15 + (n / max) * 0.85 : 0}`, title: `${NOME[d]}, ${h} h: ${n} mensage${n === 1 ? 'm' : 'ns'}` }))]));
    return cartaoGrafico('calendar-clock', 'Quando as mensagens chegam', sub, grade,
      el('div', { slot: 'report-card-pe' }, el('span', { class: 'peq suave', text: resumo }),
        el('span', { slot: 'heatmap-legenda', 'aria-hidden': 'true' }, 'Menos', ...[0.15, 0.4, 0.65, 1].map((n) => el('i', { style: `--n:${n}` })), 'Mais')));
  }
  /** Satisfação (item 133; LíderHub: Distribuição das notas + Evolução + Avaliações recebidas). */
  function relWASatisfacao() {
    const notas = D.contatos.flatMap((c) => (c.avaliacoes || []).map((a) => ({ ...a, c }))).sort((a, b) => (b.em || '').localeCompare(a.em || ''));
    const n = notas.length;
    const ligada = Boolean(D.atendimento?.avaliacao);
    const porque = ligada ? 'nenhuma avaliação recebida ainda' : 'avaliação desligada (Ajustes › Atendimento)';
    const media = n ? notas.reduce((t, a) => t + a.nota, 0) / n : null;
    const satisfeitos = notas.filter((a) => a.nota >= 4).length;
    const qtd = (k) => notas.filter((a) => a.nota === k).length;
    const max = Math.max(1, ...NOTAS.map(([k]) => qtd(k)));
    return [
      el('div', { slot: 'report-stat-row', 'data-nivel': 'principal' },
        cartaoNumero({ ic: 'star', rotulo: 'Nota média', valor: media == null ? null : media.toLocaleString('pt-BR', { maximumFractionDigits: 1 }), apoio: 'de 1 a 5', semDado: porque, texto: 'Média das notas de 1 a 5 que chegaram no período (pelo dia da nota). Com poucas avaliações, diz pouco: olhe o cartão do lado.' }),
        cartaoNumero({ ic: 'message-square', rotulo: 'Avaliações recebidas', valor: n || null, apoio: `${notas.filter((a) => a.comentario).length} com comentário`, semDado: porque, texto: 'Quantas notas chegaram no período, pelo dia da nota. A nota é pedida ao resolver a conversa, só com a janela de 24 horas aberta, e vale por 3 dias; por isso não bate com Resolvidas.' }),
        cartaoNumero({ ic: 'thumbs-up', rotulo: 'Pessoas satisfeitas', valor: n ? pct(satisfeitos, n) : null, apoio: `${satisfeitos} de ${n} deram 4 ou 5`, semDado: porque, estado: n && satisfeitos / n < 0.7 ? 'pendente' : null, texto: 'Notas 4 e 5 sobre o total de notas do período (é o CSAT). Períodos sem nota ficam em branco, não viram zero.' })),
      cartaoGrafico('star', 'Distribuição das notas', n ? 'clique numa nota para ver as conversas' : porque,
        ...NOTAS.map(([k, t]) => barraClicavel(`${k} · ${t}`, qtd(k), n, max, irConversasCom('avaliacao', [String(k)]), k <= 2 && qtd(k) ? 'urgente' : null)),
        n ? el('div', { slot: 'report-card-pe' }, el('span', { class: 'peq suave', text: `${n} avaliaç${n === 1 ? 'ão' : 'ões'} no total` }), el('button', { type: 'button', slot: 'link-seta', on: { click: irConversasCom('avaliacao', ['5', '4', '3', '2', '1']) } }, 'Ver nas conversas', icone('arrow-up-right'))) : null),
      cabecaSecao('Avaliações recebidas', 'Cada nota com o comentário, quem pediu a avaliação ao resolver e quando chegou. Clique numa linha para ver o atendimento.'),
      n ? el('div', { slot: 'record-table-frame' }, el('table', { slot: 'record-table', 'aria-label': 'Avaliações recebidas' },
        el('thead', {}, el('tr', {}, ['Contato', 'Avaliação', 'Comentário', 'Quem atendeu', 'Quando'].map((t) => el('th', { scope: 'col', text: t })))),
        el('tbody', {}, notas.map((a) => el('tr', { tabindex: '0', on: { click: (e) => abrirGavetaWA(a.c.id, 'eventos', e.currentTarget), keydown: (e) => { if (e.key === 'Enter') abrirGavetaWA(a.c.id, 'eventos', e.currentTarget); } } },
          el('td', {}, el('span', { class: 'linha' }, avatar(a.c.nome, { p: true }), ...fict(a.c.nome))), el('td', {}, estrelas(a.nota)),
          el('td', { class: a.comentario ? null : 'suave', text: a.comentario || 'sem comentário' }), el('td', { text: semFict(a.por) || '—' }), el('td', { class: 'suave', text: quandoCurtoWA(a.em) }))))))
        : el('div', { slot: 'report-card' }, el('p', { class: 'suave', text: ligada ? 'Nenhuma avaliação ainda. Ao resolver uma conversa com a janela de 24 h aberta, marque "Pedir a avaliação".' : 'A avaliação está desligada. Ligue em Ajustes › Atendimento para pedir a nota ao resolver uma conversa.' }))];
  }
  /** Motivos (item 138; LíderHub: fechados com e sem motivo, voltou em N h, categoria que mais volta, por categoria e pessoa). */
  function relWAMotivos(R) {
    const res = R.resolucoes;
    const total = res.length;
    const comMotivo = res.filter((r) => r.motivo);
    const fechou = res.filter((r) => r.voltou != null);
    const voltou = fechou.filter((r) => r.voltou);
    const conta = (l, f) => Object.entries(l.reduce((t, r) => { const k = f(r); if (k != null) t[k] = (t[k] || 0) + 1; return t; }, {})).sort((a, b) => b[1] - a[1]);
    const porMotivo = conta(comMotivo, (r) => r.motivo);
    const porCat = Object.keys(N.CATEGORIAS_FECHAMENTO || {}).map((k) => [k, comMotivo.filter((r) => categoriaDe(r.motivo) === k).length]).filter(([, q]) => q).sort((a, b) => b[1] - a[1]);
    const voltaCat = Object.keys(N.CATEGORIAS_FECHAMENTO || {}).map((k) => { const l = fechou.filter((r) => categoriaDe(r.motivo) === k); return [k, l.filter((r) => r.voltou).length, l.length]; }).filter(([, , t]) => t >= 2).sort((a, b) => b[1] / b[2] - a[1] / a[2]);
    const sem = `nenhuma conversa resolvida nos últimos ${R.dias} dias`;
    const destaque = (ic, titulo, valor, linha, vazio) => el('li', { slot: 'destaque' }, el('span', { slot: 'report-stat-icone' }, icone(ic)),
      el('div', {}, el('div', { class: 'peq suave', text: titulo }), valor ? el('strong', { text: valor }) : el('div', { class: 'suave', text: '— Sem destaque' }), el('div', { class: 'peq suave', text: valor ? linha : vazio })));
    const vc = voltaCat[0];
    const pessoas = conta(res, (r) => r.por || '').map(([p, q]) => { const l = res.filter((r) => (r.por || '') === p); const f = l.filter((r) => r.voltou != null); return { p, q, com: l.filter((r) => r.motivo).length, volt: f.filter((r) => r.voltou).length, fech: f.length }; });
    const voltaram = conta(voltou, (r) => r.contato).slice(0, 5);
    const motivosDaCat = (k) => Object.entries(N.MOTIVOS_FECHAMENTO || {}).filter(([, m]) => m.categoria === k).map(([id]) => id);
    return [
      el('div', { slot: 'report-stat-row', 'data-nivel': 'secundario' },
        cartaoNumero({ ic: 'circle-check', rotulo: 'Resolvidas', valor: total || null, apoio: `nos últimos ${R.dias} dias`, semDado: sem, texto: 'Conversas resolvidas por alguém da equipe no período, pelo dia em que foram resolvidas (Resolver, no painel). Uma conversa que voltou e foi resolvida de novo conta duas vezes.' }),
        cartaoNumero({ ic: 'tag', rotulo: 'Com motivo', valor: total ? pct(comMotivo.length, total) : null, apoio: `${total - comMotivo.length} resolvida${total - comMotivo.length === 1 ? '' : 's'} sem motivo`, estado: total && comMotivo.length / total < 0.7 ? 'pendente' : null, semDado: sem, texto: 'Resolvidas no período com o motivo escolhido na lista fechada. Quanto menor em relação a Resolvidas, menos confiável fica o gráfico de motivos.' }),
        cartaoNumero({ ic: 'rotate-ccw', rotulo: `Voltaram em ${R.voltou_horas} h`, valor: fechou.length ? pct(voltou.length, fechou.length) : null, apoio: `${voltou.length} de ${fechou.length} resolvidas`, estado: fechou.length && voltou.length / fechou.length > 0.3 ? 'pendente' : null, semDado: total ? `as resolvidas ainda estão dentro das ${R.voltou_horas} h` : sem, texto: `A pessoa escreveu de novo até ${R.voltou_horas} horas depois de resolvida. Pode ser dúvida que ficou ou assunto novo.` }),
        cartaoNumero({ ic: 'list', rotulo: 'Motivo mais comum', valor: porMotivo[0] ? nomeFechamento(porMotivo[0][0]) : null, apoio: porMotivo[0] ? `${porMotivo[0][1]} vez${porMotivo[0][1] > 1 ? 'es' : ''} (${pct(porMotivo[0][1], comMotivo.length)})${porMotivo[1]?.[1] === porMotivo[0][1] ? ', empatado com outros' : ''}` : '', semDado: total ? 'nenhuma resolvida com motivo' : sem, texto: 'O motivo de fechamento que mais aparece entre as resolvidas do período que têm motivo (as sem motivo não entram).' })),
      el('div', { slot: 'report-chart-row' },
        cartaoGrafico('trophy', 'Destaques do período', 'o que pede atenção nos motivos',
          el('ul', { slot: 'destaques' },
            destaque('rotate-ccw', 'Categoria que mais volta', vc && vc[1] ? N.CATEGORIAS_FECHAMENTO[vc[0]] : null, vc && `${vc[1]} de ${vc[2]} voltaram em ${R.voltou_horas} h`, comMotivo.length ? `nenhuma categoria com 2 ou mais resolvidas fora das ${R.voltou_horas} h e alguém que voltou` : 'nenhuma resolvida tem motivo com categoria'),
            destaque('layers', 'Categoria mais comum', porCat[0] ? N.CATEGORIAS_FECHAMENTO[porCat[0][0]] : null, porCat[0] && `${porCat[0][1]} resolvida${porCat[0][1] > 1 ? 's' : ''} (${pct(porCat[0][1], comMotivo.length)})`, 'nenhuma resolvida tem motivo com categoria'))),
        cartaoGrafico('layers', 'Motivos por categoria', comMotivo.length ? 'clique para ver as conversas' : 'nenhuma resolvida com motivo',
          ...porCat.map(([k, q]) => barraClicavel(N.CATEGORIAS_FECHAMENTO[k], q, comMotivo.length, porCat[0][1], irConversasCom('fechamento', motivosDaCat(k)))))),
      el('div', { slot: 'report-chart-row' },
        cartaoGrafico('tag', 'Por motivo', total ? 'sobre todas as resolvidas; clique para ver as conversas' : sem,
          ...porMotivo.map(([k, q]) => barraClicavel(nomeFechamento(k), q, total, Math.max(porMotivo[0][1], total - comMotivo.length), irConversasCom('fechamento', [k]))),
          total > comMotivo.length ? barraClicavel('Sem motivo', total - comMotivo.length, total, Math.max(porMotivo[0]?.[1] || 0, total - comMotivo.length), irConversasCom('fechamento', ['sem']), 'pendente') : null),
        cartaoGrafico('repeat', 'Quem mais voltou', `escreveu de novo até ${R.voltou_horas} h depois de resolvida`,
          voltaram.length ? el('ul', { slot: 'lista-linhas' }, voltaram.map(([id, q]) => { const c = contato(id); return el('li', {}, icone('rotate-ccw'),
            el('button', { type: 'button', slot: 'link-linha', on: { click: (e) => abrirGavetaWA(id, 'eventos', e.currentTarget) } }, ...fict(c?.nome || 'Contato')), selo(`${q} vez${q > 1 ? 'es' : ''}`, q > 1 ? 'pendente' : null)); }))
            : el('p', { class: 'peq suave', text: fechou.length ? '— Ninguém voltou a escrever.' : `— Sem dado: ${total ? `as resolvidas ainda estão dentro das ${R.voltou_horas} h` : sem}.` }))),
      cabecaSecao('Por pessoa', 'Quem resolveu, quantas vezes escolheu o motivo e quantas pessoas voltaram a escrever depois.'),
      pessoas.length ? el('div', { slot: 'record-table-frame' }, el('table', { slot: 'record-table', 'aria-label': 'Resolvidas por pessoa' },
        el('thead', {}, el('tr', {}, ['Pessoa', 'Resolvidas', 'Com motivo', `Voltaram em ${R.voltou_horas} h`].map((t) => el('th', { scope: 'col', text: t })))),
        el('tbody', {}, pessoas.map((x) => el('tr', {},
          el('td', {}, x.p ? el('span', { class: 'linha' }, avatar(x.p, { p: true }), semFict(x.p)) : el('span', { class: 'suave', text: 'Sem registro de quem' })),
          el('td', { text: String(x.q) }), el('td', { 'data-estado': x.com < x.q ? 'pendente' : null, text: `${pct(x.com, x.q)} (${x.com})` }),
          el('td', { text: x.fech ? `${pct(x.volt, x.fech)} (${x.volt} de ${x.fech})` : '—' }))))))
        : el('div', { slot: 'report-card' }, el('p', { class: 'suave', text: `— Sem dado: ${sem}.` }))];
  }

