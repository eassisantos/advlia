  // ---------- T2: atendimento ----------
  const FILTROS_WA = [
    ['pessoa', 'Precisa de pessoa', (c) => c.estado === 'pessoa'],
    ['ia', 'Com a assistente', (c) => c.estado === 'ia'],
    ['equipe', 'Com a equipe', (c) => c.estado === 'equipe'],
    ['todas', 'Todas', (c) => c.fase !== 'encerrado'],
    ['encerradas', 'Encerradas', (c) => c.fase === 'encerrado'],
  ];
  /**
   * Lida/não lida e fixadas (itens 153 e 155; LíderHub: "Marcar como lida", "Fixar"): de cada pessoa, só neste navegador.
   * O escritório não grava quem leu: a conversa é não lida quando a pessoa escreveu depois da última leitura daqui.
   */
  const chaveLocalWA = (k) => `adv-wa-${k}:${D.usuario?.login || 'demo'}`;
  const lerLocalWA = (k) => { try { return JSON.parse(localStorage.getItem(chaveLocalWA(k)) || '{}') || {}; } catch { return {}; } };
  const gravarLocalWA = (k, v) => { try { localStorage.setItem(chaveLocalWA(k), JSON.stringify(v)); } catch { /* sem armazenamento: vale só agora */ } };
  function naoLida(c) {
    const lido = lerLocalWA('lidas')[c.id];
    if (lido === '0') return true;
    const ent = c.ultima_entrada || '';
    if (lido) return ent > lido;
    return ent ? ent > (c.ultima_saida || '') : Boolean(c.nao_lidas);
  }
  function marcarLida(c, lida = true) { const l = lerLocalWA('lidas'); l[c.id] = lida ? (c.ultima_entrada || new Date().toISOString()) : '0'; gravarLocalWA('lidas', l); }
  const fixada = (c) => Boolean(lerLocalWA('fixadas')[c.id]);
  function fixar(c) { const l = lerLocalWA('fixadas'); if (l[c.id]) delete l[c.id]; else l[c.id] = new Date().toISOString(); gravarLocalWA('fixadas', l); }
  const DIA_MS = 86_400_000;
  const desde = (iso) => (iso ? Date.now() - Date.parse(iso) : NaN);
  /** Filtro das Conversas em 2 níveis (LíderHub: Filtrar conversas): fase, motivo, caso ligado e não lidas. */
  const CAMPOS_WA = [
    { id: 'fase', nome: 'Fase', icone: 'milestone', opcoes: () => Object.entries(N.FASES_WA), casa: (c, v) => c.fase === v },
    { id: 'motivo', nome: 'Motivo da passagem', icone: 'hand', opcoes: () => Object.entries(N.MOTIVOS), casa: (c, v) => c.motivo === v },
    { id: 'caso', nome: 'Caso', icone: 'folder-open', opcoes: () => [['com', 'Com caso aberto'], ['sem', 'Sem caso']], casa: (c, v) => (v === 'com' ? Boolean(c.caso) : !c.caso) },
    { id: 'lidas', nome: 'Leitura', icone: 'check-check', opcoes: () => [['nao_lidas', 'Com mensagem não lida'], ['urgente', 'Urgentes'], ['fixadas', 'Fixadas por você'], ['soneca', 'Em soneca']],
      casa: (c, v) => (v === 'nao_lidas' ? naoLida(c) : v === 'fixadas' ? fixada(c) : v === 'soneca' ? Boolean(c.soneca) : Boolean(c.urgente)) },
    // Item 154 (LíderHub: filtro de 2 níveis): inatividade do cliente, data de criação e quem falou por último.
    { id: 'inatividade', nome: 'Inatividade do cliente', icone: 'clock', operador: () => 'é de', opcoes: () => [['1', 'Sem escrever há 24 h ou mais'], ['3', 'Há 3 dias ou mais'], ['7', 'Há 7 dias ou mais'], ['30', 'Há 30 dias ou mais']],
      casa: (c, v) => desde(c.ultima_entrada) >= Number(v) * DIA_MS },
    { id: 'criacao', nome: 'Data de criação', icone: 'calendar-plus', operador: () => 'está', opcoes: () => [['1', 'Nas últimas 24 h'], ['7', 'Nos últimos 7 dias'], ['30', 'Nos últimos 30 dias'], ['90', 'Nos últimos 90 dias']],
      casa: (c, v) => desde(c.criado_em) < Number(v) * DIA_MS },
    { id: 'interacao', nome: 'Interação', icone: 'message-square', opcoes: () => [['cliente', 'O cliente escreveu por último'], ['escritorio', 'O escritório respondeu por último'], ['nunca', 'O escritório ainda não respondeu']],
      casa: (c, v) => { const e = c.ultima_entrada || '', s2 = c.ultima_saida || ''; return v === 'cliente' ? e > s2 : v === 'escritorio' ? Boolean(s2) && s2 >= e : !s2; } },
    // Itens 133 e 138: as linhas do relatório levam às conversas com estes filtros.
    { id: 'avaliacao', nome: 'Avaliação', icone: 'star', opcoes: () => [['5', '5 estrelas'], ['4', '4 estrelas'], ['3', '3 estrelas'], ['2', '2 estrelas'], ['1', '1 estrela'], ['sem', 'Sem avaliação']],
      casa: (c, v) => (v === 'sem' ? !(c.avaliacoes || []).length : (c.avaliacoes || []).some((a) => String(a.nota) === v)) },
    { id: 'fechamento', nome: 'Motivo de fechamento', icone: 'circle-check', opcoes: () => [...Object.entries(N.MOTIVOS_FECHAMENTO || {}).map(([k, m]) => [k, m.nome]), ['sem', 'Resolvida sem motivo']],
      casa: (c, v) => { const r = (c.resolucoes || []).at(-1); return Boolean(r) && (v === 'sem' ? !r.motivo : r.motivo === v); } },
  ];
  const ICONE_PILULA = { pessoa: 'hand', ia: 'bot', equipe: 'user-check', todas: 'circle-dot', encerradas: 'circle-check' };
  const chaveFiltrosWA = () => `adv-filtros-wa:${D.usuario?.login || 'demo'}`;
  function lerFiltrosWA() { try { const v = JSON.parse(localStorage.getItem(chaveFiltrosWA()) || '[]'); return Array.isArray(v) ? v : []; } catch { return []; } }
  /** Filtros salvos das Conversas (LíderHub: "Salvar filtro atual"): pílula, escopo, ordem, busca e filtros, com nome. */
  function abrirFiltrosSalvosWA(ancora) {
    popoverEm(ancora, 'filtros-wa', 'Filtros salvos', (redesenhar, fechar) => {
      const l = lerFiltrosWA();
      const aplicar = (f) => { Object.assign(E, { escopoWA: f.escopo, ordemWA: f.ordem, buscaWA: f.busca, filtrosWA: copiaFiltros(f.filtros || {}) }); fechar(); ir(`atendimento/${f.pilula || 'todas'}`); conteudo(rota()); };
      return [
        el('div', { slot: 'menu-cabecalho', 'data-titulo': true }, el('strong', { text: 'Filtros salvos' }), el('span', { class: 'peq suave', text: 'só você vê' })),
        l.length ? l.map((f) => el('div', { slot: 'menu-item', style: 'display:grid;grid-template-columns:1fr 24px' },
          el('button', { type: 'button', style: 'text-align:left', on: { click: () => aplicar(f) } }, el('span', { text: f.nome }), fraseDosFiltros(CAMPOS_WA, f.filtros) ? el('span', { class: 'peq suave', style: 'display:block', text: fraseDosFiltros(CAMPOS_WA, f.filtros) }) : null),
          el('button', { type: 'button', 'aria-label': `Excluir o filtro ${f.nome}`, title: 'Excluir', on: { click: () => { try { localStorage.setItem(chaveFiltrosWA(), JSON.stringify(lerFiltrosWA().filter((x) => x.id !== f.id))); } catch { /* nada */ } redesenhar(); } } }, icone('x'))))
          : el('p', { class: 'peq suave', style: 'padding:6px 8px', text: 'Nenhum filtro salvo ainda.' }),
        el('div', { slot: 'menu-separador' }),
        el('button', { type: 'button', slot: 'menu-item', on: { click: () => { fechar(); salvarFiltroWA(); } } }, icone('plus'), 'Salvar filtro atual'),
      ];
    }, 260);
  }
  function salvarFiltroWA() {
    const nome = el('input', { required: true, maxlength: '40', placeholder: 'Ex.: Prazo correndo sem caso' });
    const resumo = [FILTROS_WA.find(([f]) => f === E.filtroWA)?.[1], E.escopoWA === 'minhas' ? 'minhas' : null, fraseDosFiltros(CAMPOS_WA, E.filtrosWA) || null, E.buscaWA ? `busca "${E.buscaWA}"` : null].filter(Boolean).join(' · ');
    const d = el('dialog', { slot: 'dialog', 'aria-labelledby': 'dlg-t' });
    d.append(el('form', { method: 'dialog' },
      el('div', { slot: 'dialog-corpo' }, el('h2', { id: 'dlg-t', text: 'Salvar filtro' }), el('p', { class: 'suave', text: resumo }), campo('Nome', nome), el('p', { class: 'peq suave', text: 'Só você vê, e só neste navegador.' })),
      el('div', { slot: 'dialog-pe' }, el('button', { slot: 'button', 'data-variante': 'contorno', type: 'button', on: { click: () => d.close() } }, 'Cancelar'), el('button', { slot: 'button', 'data-variante': 'primario', type: 'submit', value: 'ok' }, 'Salvar filtro'))));
    d.addEventListener('close', () => {
      if (d.returnValue === 'ok' && nome.value.trim()) {
        try { localStorage.setItem(chaveFiltrosWA(), JSON.stringify([...lerFiltrosWA(), { id: chaveNova().slice(0, 10), nome: nome.value.trim().slice(0, 40), pilula: E.filtroWA, escopo: E.escopoWA || 'todas', ordem: E.ordemWA || 'recentes', busca: E.buscaWA || '', filtros: copiaFiltros(E.filtrosWA || {}) }])); avisar('Filtro salvo neste navegador.'); } catch { avisar('Este navegador não deixou guardar.'); }
      }
      d.remove();
    });
    document.body.append(d); d.showModal(); nome.focus();
  }
  /** Relatório do atendimento (LíderHub: Atendimentos › Relatório), com o que o adv tem: estado, fase, motivo e espera. */
  /** Avaliação do atendimento (item 96): média, quantas, distribuição de 1 a 5 e os últimos comentários. */
  // ---------- Relatório do atendimento (itens 133 a 138; LíderHub: Atendimentos › Relatório, abas Visão geral · Satisfação · Motivos) ----------
  const ABAS_REL_WA = [['geral', 'Visão geral'], ['satisfacao', 'Satisfação'], ['motivos', 'Motivos']];
  const NOTAS = [[5, 'Muito satisfeito'], [4, 'Satisfeito'], [3, 'Neutro'], [2, 'Insatisfeito'], [1, 'Muito insatisfeito']];
  const relWA = () => D.relatorio_atendimento || { dias: 30, voltou_horas: 24, chegadas: Array.from({ length: 7 }, () => Array(24).fill(0)), resolucoes: [], eventos: {} };
  const nomeFechamento = (m) => (m ? N.MOTIVOS_FECHAMENTO?.[m]?.nome || m : 'Sem motivo');
  const categoriaDe = (m) => (m ? N.MOTIVOS_FECHAMENTO?.[m]?.categoria || null : null);
  const estrelas = (n) => el('span', { slot: 'estrelas', 'aria-label': `${n} de 5`, title: `${n} de 5` }, ...[1, 2, 3, 4, 5].map((i) => el('i', { 'data-cheia': i <= n || null, 'aria-hidden': 'true' }, icone('star'))));
  const quandoCurtoWA = (iso) => (iso ? new Date(iso).toLocaleString('pt-BR', { day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' }) : '—');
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
        cartaoNumero({ ic: 'hand', rotulo: 'Esperando uma pessoa', valor: naFila.length, apoio: naFila.filter((c) => c.urgente).length ? `${naFila.filter((c) => c.urgente).length} urgente(s)` : 'nenhuma urgente', estado: naFila.length ? 'pendente' : null, texto: 'A assistente passou para a equipe e ninguém assumiu ainda. Foto de agora. Cair é bom.' }),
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
  /**
   * Tempos do atendimento (item 139; LíderHub: seletor de percentil P50 · P75 · P90 · P95 nos tempos). A média esconde
   * quem esperou muito; o percentil diz até quanto esperaram 9 em cada 10 (P90). Calculado pelo adv sobre as horas das
   * mensagens, arredondando para cima.
   */
  const MEDIDAS_TEMPO = [['media', 'Média'], ['p50', 'Mediana (P50)'], ['p75', 'P75'], ['p90', 'P90'], ['p95', 'P95']];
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
    return el('div', { slot: 'report-tempos' },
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

  // ---------- Detalhe do atendimento (item 136; LíderHub: gaveta 880 com Eventos · Mensagens, ficha e as saídas no pé) ----------
  /** Abre a gaveta do atendimento por cima da tela atual (fica aberta enquanto a tela de trás se atualiza). */
  /* Item 1 (gavetas, 0.124.0): em telas até 1024 px os dados ficam depois das abas, recolhidos por padrão, com um botão. */
  function colapsavelNaGaveta(folha) {
    const aside = folha?.querySelector('[data-slot="sheet-campos"]');
    if (!aside || aside.querySelector(':scope > [data-slot="sheet-campos-alternar"]')) return;
    const b = el('button', { type: 'button', slot: 'sheet-campos-alternar', 'aria-expanded': 'false' }, el('span', {}, aside.getAttribute('aria-label') || 'Dados'), icone('chevron-down'));
    b.addEventListener('click', () => {
      const recolhido = aside.hasAttribute('data-recolhido');
      aside.toggleAttribute('data-recolhido', !recolhido);
      b.setAttribute('aria-expanded', String(recolhido));
      b.lastElementChild.replaceWith(icone(recolhido ? 'chevron-up' : 'chevron-down'));
    });
    aside.toggleAttribute('data-recolhido', true);
    aside.prepend(b);
  }
  function abrirGavetaWA(id, aba = 'eventos', origem = null) { E.gavetaWA = { id, aba }; E._origemGaveta = origem; conteudo(rota()); }
  function fecharGavetaWA() {
    E.gavetaWA = null;
    document.querySelector('dialog[data-gaveta]')?.remove();
    const o = E._origemGaveta; E._origemGaveta = null;
    (o?.isConnected ? o : document.getElementById('conteudo'))?.focus({ preventScroll: true });
  }
  function mostrarGavetaWA(rolagem) {
    const g = E.gavetaWA;
    const c = g && contato(g.id);
    if (!c) { E.gavetaWA = null; return; }
    const folha = gavetaAtendimento(c, g.aba);
    if (rolagem == null) folha.dataset.entrando = '';
    document.body.append(folha);
    colapsavelNaGaveta(folha);
    folha.showModal();
    if (rolagem != null) folha.querySelector('[data-slot="sheet-principal"]').scrollTop = rolagem;
    else folha._foco.focus({ preventScroll: true });
  }
  const TIPOS_EVENTO = {
    chegou: ['message-circle', null], consentimento: ['shield-check', null], passou: ['hand', 'pendente'], assumida: ['user-check', null],
    fila_resolvida: ['circle-check', null], resolvida: ['circle-check', 'assinado'], resposta: ['send', null], avaliacao: ['star', 'novo'],
  };
  function gavetaAtendimento(c, aba) {
    if (!['eventos', 'atendimentos', 'arquivos', 'mensagens'].includes(aba)) aba = 'eventos';
    if ((aba === 'mensagens' || aba === 'arquivos') && !c.mensagens && MODO_API) carregar(`conversa:${c.id}`, urlConversa(c.id), (r) => { c.mensagens = r.mensagens; });
    const arquivos = (c.mensagens || []).filter((m) => m.documento);
    const ev = (relWA().eventos || {})[c.id] || [];
    const ult = (c.resolucoes || []).at(-1);
    const nota = (c.avaliacoes || []).at(-1);
    const titulo = el('h2', { id: 'gaveta-t', tabindex: '-1' }, ...fict(c.nome));
    const situacao = c.estado === 'ia' ? selo('Com a assistente', null, 'bot') : c.estado === 'equipe' ? selo(comQuem(c), donoDe(c) ? 'pendente' : null, 'user-check') : selo('Esperando uma pessoa', c.urgente ? 'urgente' : 'pendente', 'hand');
    const cab = el('header', { slot: 'sheet-cabecalho' },
      avatar(c.nome, { g: true }),
      el('div', { slot: 'sheet-titulo' },
        el('div', { style: 'display:flex;gap:6px;flex-wrap:wrap' }, selo('WhatsApp', null, 'message-circle'), selo(N.FASES_WA[c.fase] || c.fase, null, 'milestone'), situacao,
          ult && c.estado !== 'pessoa' ? selo(`Resolvida · ${nomeFechamento(ult.motivo).toLowerCase()}`, ult.motivo ? 'assinado' : null, 'circle-check') : null),
        titulo,
        el('div', { class: 'peq suave', text: [c.criado_em ? `desde ${dataBR(c.criado_em.slice(0, 10))}` : '', c.ultima ? `última mensagem ${c.ultima}` : '', c.caso ? `caso ${c.caso}` : 'sem caso'].filter(Boolean).join(' · ') })),
      botao('Fechar', { variante: 'fantasma', soIcone: true, icone: 'x', on: { click: fecharGavetaWA } }));
    const trocar = (a) => () => { E.gavetaWA = { ...E.gavetaWA, aba: a }; conteudo(rota()); };
    const abas = el('div', { slot: 'tabs', role: 'tablist', 'aria-label': 'Partes do atendimento' },
      [['eventos', 'Log', ev.length], ['atendimentos', 'Atendimentos', (c.resolucoes || []).length], ['arquivos', 'Arquivos', c.mensagens ? arquivos.length : null], ['mensagens', 'Mensagens', c.mensagens ? c.mensagens.filter((m) => m.tipo !== 'dia' && m.tipo !== 'sistema').length : null]].map(([a, t, n]) =>
        el('button', { type: 'button', role: 'tab', 'aria-selected': String(a === aba), id: `gav-${a}`, 'aria-controls': 'gav-painel', on: { click: trocar(a) } }, t, n ? el('span', {}, ' ', contagem(n)) : null)));
    let corpo;
    if (aba === 'eventos') {
      corpo = ev.length ? el('ol', { slot: 'timeline', 'aria-label': 'Eventos do atendimento' }, [...ev].reverse().map((x) => {
        const [ic, est] = TIPOS_EVENTO[x.tipo] || ['circle-dot', null];
        const detalhe = x.tipo === 'passou' ? `${N.MOTIVOS[x.motivo] || x.motivo || ''}${x.urgente ? ' · urgente' : ''}`
          : x.tipo === 'resolvida' ? `${nomeFechamento(x.motivo)}${x.por ? ` · por ${semFict(x.por)}` : ''}`
            : x.tipo === 'resposta' && x.por ? `por ${semFict(x.por)}` : '';
        return el('li', { slot: 'timeline-item', 'data-estado': x.urgente ? 'urgente' : est },
          el('span', { class: 'peq suave', text: quandoCurtoWA(x.em) }), el('b', { 'aria-hidden': 'true' }),
          el('div', {}, el('div', { class: 'linha' }, icone(ic), el('strong', { text: x.texto })), x.tipo === 'avaliacao' && x.nota ? estrelas(x.nota) : null, detalhe ? el('div', { class: 'peq suave', text: detalhe }) : null));
      })) : el('div', { style: 'padding:16px' }, vazio(MODO_API ? 'Sem eventos registrados para este contato.' : 'A demonstração estática traz eventos só de alguns contatos.'));
    } else if (aba === 'atendimentos') {
      // Item 159 (LíderHub: aba Atendimentos da gaveta): cada vez que alguém resolveu, com a nota e o tempo desde a passagem.
      const res = [...(c.resolucoes || [])].reverse();
      const notas = (c.avaliacoes || []).map((a) => Number(a.nota)).filter((n) => n >= 1);
      const csat = notas.length ? Math.round((100 * notas.filter((n) => n >= 4).length) / notas.length) : null;
      const inicioDe = (r) => [...ev].filter((x) => (x.tipo === 'passou' || x.tipo === 'assumida') && x.em && x.em < r.em).map((x) => x.em).sort().at(-1);
      const duracoes = res.map((r) => { const i = inicioDe(r); return i ? Date.parse(r.em) - Date.parse(i) : null; }).filter((x) => x != null && x >= 0);
      const mediana = duracoes.length ? [...duracoes].sort((a, b) => a - b)[Math.floor(duracoes.length / 2)] : null;
      const tempo = (ms) => (ms < 3_600_000 ? `${Math.max(1, Math.round(ms / 60_000))} min` : ms < DIA_MS ? `${Math.round(ms / 3_600_000)} h` : `${emDias(Math.round(ms / DIA_MS))}`);
      corpo = el('div', { style: 'padding:12px 16px;display:grid;gap:12px' },
        el('div', { slot: 'resumo-atendimentos' },
          el('span', {}, el('strong', { text: String(res.length) }), ` atendimento${res.length === 1 ? '' : 's'} resolvido${res.length === 1 ? '' : 's'}`),
          el('span', {}, 'CSAT ', el('strong', { text: csat == null ? '—' : `${csat}%` }), dica(`Parte das notas que foram 4 ou 5. Base: ${notas.length} avaliaç${notas.length === 1 ? 'ão' : 'ões'} deste contato; com poucas notas, o número diz pouco.`)),
          el('span', {}, 'Tempo ', el('strong', { text: mediana == null ? '—' : tempo(mediana) }), dica('A mediana entre a passagem para uma pessoa e o resolver. Sem passagem registrada antes, o atendimento fica de fora da conta.'))),
        res.length ? el('ol', { slot: 'timeline', 'aria-label': 'Atendimentos resolvidos' }, res.map((r) => {
          const i = inicioDe(r);
          const av = (c.avaliacoes || []).find((a) => a.em && a.em >= r.em);
          return el('li', { slot: 'timeline-item', 'data-estado': r.motivo ? 'assinado' : null },
            el('span', { class: 'peq suave', text: quandoCurtoWA(r.em) }), el('b', { 'aria-hidden': 'true' }),
            el('div', {}, el('div', { class: 'linha' }, icone('circle-check'), el('strong', { text: nomeFechamento(r.motivo) })),
              el('div', { class: 'peq suave', text: [r.por ? `por ${semFict(r.por)}` : '', i ? `levou ${tempo(Date.parse(r.em) - Date.parse(i))}` : '', r.voltou ? 'a pessoa voltou a escrever' : ''].filter(Boolean).join(' · ') }),
              av ? estrelas(av.nota) : null));
        })) : vazio('Nenhum atendimento resolvido ainda.', null, 'cada vez que alguém resolve a conversa, com o motivo, quem resolveu, quanto levou e a nota do cliente.'));
    } else if (aba === 'arquivos') {
      corpo = !c.mensagens ? (MODO_API ? esqueleto('Lendo a conversa…', 3) : el('div', { style: 'padding:16px' }, vazio('Abra a conversa para ver os arquivos.')))
        : arquivos.length ? el('ul', { slot: 'lista-arquivos-wa' }, arquivos.map((m) => el('li', {}, icone(m.documento.tipo === 'PDF' ? 'file-text' : 'image'),
          el('span', { text: m.documento.nome }), el('span', { class: 'peq suave', text: `${m.documento.tipo} · ${m.hora}` }))))
          : el('div', { style: 'padding:16px' }, vazio('Nenhum arquivo nesta conversa.', null, 'o que a pessoa mandou pelo WhatsApp. Depois de organizados, ficam em Documentos do caso, com a origem "WhatsApp".'));
      if (arquivos.length && c.caso) corpo = [corpo, el('p', { class: 'peq suave', style: 'padding:0 16px 12px' }, 'Para juntar ao caso, organize em ', el('a', { href: `#/casos/${encodeURIComponent(c.caso)}/documentos`, on: { click: () => { E.gavetaWA = null; } } }, 'Documentos do caso'), '.')];
    } else {
      corpo = el('div', { slot: 'conversation-thread-messages', role: 'log', 'aria-label': 'Mensagens', 'aria-busy': c.mensagens || !MODO_API ? null : 'true', style: 'padding:12px 16px' },
        c.mensagens ? (c.mensagens.length ? c.mensagens.map((m) => mensagem(m, c)) : el('div', { slot: 'message-log', text: 'Sem mensagens registradas.' })) : MODO_API ? esqueleto('Lendo a conversa…', 5) : el('div', { slot: 'message-log', text: 'Abra a conversa para ler as mensagens.' }));
    }
    // Item 163: cada campo diz de onde vem o dado.
    const DE_ONDE = {
      Fase: 'A fase do contato no funil do WhatsApp; a assistente muda quando avança, e a equipe pode mudar à mão.',
      Com: 'Quem responde agora: a assistente, até alguém assumir; depois, quem assumiu.',
      'Passou porque': 'O motivo que a assistente registrou ao passar para uma pessoa (lista fechada de referencias/whatsapp.md).',
      Caso: 'O caso ligado ao contato. Sem caso, nada da conversa entra numa pasta de cliente.',
      Origem: 'De onde o contato veio, quando o anúncio ou o link trazem essa informação.',
      'Início': 'Quando o contato escreveu pela primeira vez ao número do escritório.',
      'Última mensagem': 'A mais recente, do cliente ou do escritório.',
      Resolvida: 'A última vez que alguém resolveu. Resolver tira da fila; não apaga nada.',
      Motivo: 'O motivo de fechamento escolhido por quem resolveu. Sem motivo, o relatório não sabe por que fechou.',
      'Avaliação': 'A nota de 1 a 5 que a pessoa deu depois de resolvida, quando o escritório pede.',
    };
    const linha = (ic, rotulo, ...valor) => el('div', { slot: 'panel-row' }, el('dt', {}, icone(ic), rotulo, DE_ONDE[rotulo] ? dica(DE_ONDE[rotulo]) : null), el('dd', {}, ...valor));
    const suave = (t) => el('span', { class: 'suave', text: t });
    const k = c.caso ? caso(c.caso) : null;
    const campos = el('aside', { slot: 'sheet-campos', 'aria-label': 'Dados do atendimento' },
      c.estado !== 'ia' ? el('div', { slot: 'sheet-campos-acoes' }, botao('Resolver…', { escrita: true, icone: 'circle-check', on: { click: () => resolverConversa(c) } })) : null,
      el('dl', {},
        linha('milestone', 'Fase', N.FASES_WA[c.fase] || c.fase),
        linha(c.estado === 'ia' ? 'bot' : c.estado === 'equipe' ? 'user-check' : 'hand', 'Com', c.estado === 'ia' ? 'a assistente' : c.estado === 'equipe' ? el('span', { class: 'linha' }, avatar(c.com, { p: true }), semFict(c.com)) : el('span', { 'data-estado': c.urgente ? 'urgente' : 'pendente', text: 'esperando uma pessoa' })),
        c.motivo && c.estado !== 'ia' ? linha('hand', 'Passou porque', N.MOTIVOS[c.motivo] || c.motivo) : null,
        linha('folder-open', 'Caso', k ? el('a', { href: `#/casos/${encodeURIComponent(k.id)}`, on: { click: () => { E.gavetaWA = null; } } }, ...fict(k.apelido)) : suave('sem caso')),
        c.origem ? linha('megaphone', 'Origem', c.origem) : null,
        linha('calendar-plus', 'Início', c.criado_em ? quandoCurtoWA(c.criado_em) : suave('—')),
        linha('clock', 'Última mensagem', c.ultima || suave('—')),
        linha('calendar-check', 'Resolvida', ult ? `${quandoCurtoWA(ult.em)}${ult.por ? ` · ${semFict(ult.por)}` : ''}` : suave('não resolvida')),
        linha('circle-check', 'Motivo', ult ? (ult.motivo ? nomeFechamento(ult.motivo) : el('span', { 'data-estado': 'pendente', text: 'sem motivo' })) : suave('—')),
        linha('star', 'Avaliação', nota ? estrelas(nota.nota) : suave(c.avaliacao_pendente ? 'pedida, sem resposta' : 'sem avaliação'))));
    const rodape = el('footer', { slot: 'sheet-rodape' },
      el('a', { slot: 'button', 'data-variante': 'contorno', href: `#/atendimento/todas/${encodeURIComponent(c.id)}`, on: { click: () => { E.gavetaWA = null; } } }, icone('message-square'), 'Abrir conversa'),
      k ? el('a', { slot: 'button', 'data-variante': 'contorno', href: `#/casos/${encodeURIComponent(k.id)}`, on: { click: () => { E.gavetaWA = null; } } }, icone('folder-open'), 'Ver caso') : null);
    const d = el('dialog', { slot: 'sheet', 'data-gaveta': c.id, 'aria-labelledby': 'gaveta-t' },
      cab,
      el('div', { slot: 'sheet-corpo' }, el('div', { slot: 'sheet-principal' }, abas, el('div', { role: 'tabpanel', id: 'gav-painel', 'aria-labelledby': `gav-${aba}` }, corpo)), campos),
      rodape);
    d.addEventListener('cancel', (e) => { e.preventDefault(); fecharGavetaWA(); });
    d._foco = titulo;
    return d;
  }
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
    const lista = D.contatos.filter(teste).filter(noEscopo).filter((c) => verSoneca || !c.soneca).filter((c) => CAMPOS_WA.every((f) => !fWA[f.id]?.length || fWA[f.id].some((v) => f.casa(c, v)))).filter((c) => !q || `${c.nome} ${c.previa}`.toLowerCase().includes(q))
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
      const bt = el('button', { slot: 'conversation-item', type: 'button', 'data-estado': est, 'aria-current': atual?.id === c.id ? 'true' : null, 'data-nao-lida': nl ? '' : null, 'aria-pressed': sel ? String(marcado) : null,
        on: { click: () => (sel ? alternarSelWA(c.id) : ir(`atendimento/${E.filtroWA}/${c.id}`)), contextmenu: (e) => { if (sel) return; e.preventDefault(); menuConversa(menuBt, c); } } },
        el('span', { slot: 'conversation-item-avatar' }, sel ? el('span', { slot: 'conversation-item-check', 'aria-hidden': 'true' }, icone(marcado ? 'square-check' : 'square')) : avatar(c.nome),
          sel ? null : el('span', { slot: 'platform-badge', role: 'img', 'aria-label': 'WhatsApp' }, icone('message-circle'))),
        el('span', { slot: 'conversation-item-nome' }, fixada(c) ? el('span', { class: 'ic-fixa', title: 'Fixada por você' }, icone('pin'), el('span', { class: 'sr', text: 'Fixada. ' })) : null, ...fict(c.nome)),
        el('span', { slot: 'conversation-item-meta', text: c.ultima || '' }),
        el('span', { slot: 'conversation-item-previa', text: E.lgpdMascarar ? mascararDadosSensiveis(c.previa) : c.previa }),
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
    const painelLista = el('section', { slot: 'conversation-list-pane', 'aria-label': 'Conversas' }, abas,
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
  const LOTE_WA = 50;
  function alternarSelWA(id) {
    const sel = E.selWA instanceof Set ? E.selWA : new Set();
    if (sel.has(id)) sel.delete(id); else if (sel.size >= LOTE_WA) { avisar(`Até ${LOTE_WA} conversas de uma vez.`); return; } else sel.add(id);
    E.selWA = sel; conteudo(rota());
  }
  /** Data local "AAAA-MM-DDTHH:MM" (o adv lê no fuso do escritório). */
  const isoLocal = (d) => new Date(d.getTime() - d.getTimezoneOffset() * 60_000).toISOString().slice(0, 16);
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
  /** Notas internas (item 160) entram na conversa pela hora; as do protótipo, sem hora, vão para o fim. */
  function comNotas(msgs, notas) {
    if (!notas?.length) return msgs;
    const out = [...msgs];
    for (const n of [...notas].sort((a, b) => (a.em || '').localeCompare(b.em || ''))) {
      const item = { tipo: 'nota', id: n.id, em: n.em, texto: n.texto, autor: n.por, mencoes: n.mencoes || [], hora: n.em ? new Date(n.em).toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' }) : '' };
      let j = -1; out.forEach((m, i) => { if (m.em && n.em && m.em <= n.em) j = i; });
      out.splice(j >= 0 ? j + 1 : out.length, 0, item);
    }
    return out;
  }
  function conversa(c) {
    const situacao = c.estado === 'ia' ? selo('Com a assistente', null, 'bot') : c.estado === 'equipe' ? selo(comQuem(c), donoDe(c) ? 'pendente' : null, 'user-check') : selo('Esperando uma pessoa', c.urgente ? 'urgente' : 'pendente', 'hand');
    const acoes = donoDe(c) ? [botaoTomar(c)]
      : c.estado === 'equipe'
      ? [botao('Devolver à assistente', { escrita: true, icone: 'undo-2', on: { click: whats(c, 'devolver') } }),
        botao('Resolver', { escrita: true, icone: 'circle-check', on: { click: () => resolverConversa(c) } })]
      // Sem ninguém na conversa, o único "Assumir" fica no lugar de escrever (compositor), não repetido aqui.
      : [];
    const cab = el('header', { slot: 'conversation-thread-header' },
      el('a', { slot: 'voltar', class: '', href: `#/atendimento/${E.filtroWA}`, 'aria-label': 'Voltar à lista', 'data-variante': 'fantasma', 'data-icone': true, style: 'min-height:var(--alvo);width:var(--alvo);align-items:center;justify-content:center' }, icone('chevron-left')),
      el('button', { slot: 'button', type: 'button', 'data-variante': 'fantasma', 'data-icone': true, 'data-alternar-lista-wa': true,
        'aria-label': E.listaWAOculta ? 'Mostrar lista de conversas' : 'Ocultar lista de conversas',
        title: E.listaWAOculta ? 'Mostrar conversas' : 'Ocultar conversas',
        'aria-pressed': String(Boolean(E.listaWAOculta)),
        on: { click: () => { E.listaWAOculta = !E.listaWAOculta; try { E.listaWAOculta ? localStorage.setItem('adv-inbox-lista-oculta', '1') : localStorage.removeItem('adv-inbox-lista-oculta'); } catch {} conteudo(rota()); } } },
        icone(E.listaWAOculta ? 'panel-left-open' : 'panel-left-close')),
      avatar(c.nome), el('h2', {}, ...fict(c.nome)), selo(N.FASES_WA[c.fase] || c.fase), situacao,
      el('span', { class: 'espaco' }),
      (() => {
        const k = c.caso ? caso(c.caso) : null;
        if (!k) return null;
        const portao = Boolean(N.PORTOES[k.etapa]);
        const apCaso = k.aprovacao ? pendentes().find((a) => a.id === k.aprovacao) : null;
        return [
          el('a', { slot: 'button', 'data-variante': 'contorno', 'data-compacto': true, href: `#/casos/${encodeURIComponent(k.id)}`, title: `Abrir caso: ${semFict(k.apelido)}` }, icone('folder-open'), el('span', { class: 'rotulo-largo' }, semFict(k.apelido))),
          k.etapa !== 'encerrado' ? el('button', { slot: 'button', type: 'button', 'data-variante': 'contorno', 'data-compacto': true, 'data-estado': portao ? 'pendente' : null,
            title: apCaso ? `Aguarda decisão no portão: ${nomeEtapa(k.etapa)}` : `Etapa atual do caso: ${nomeEtapa(k.etapa)} (clique para mover)`,
            on: { click: () => (apCaso ? ir(`aprovacoes/pendentes/${encodeURIComponent(apCaso.id)}`) : moverCaso(k)) } },
            icone(portao ? 'stamp' : 'kanban'), el('span', { class: 'rotulo-largo' }, `${nomeEtapa(k.etapa)}${portao ? ' · portão' : ''}`)) : null,
        ];
      })(),
      el('button', { slot: 'button', type: 'button', 'data-variante': 'fantasma', 'data-icone': true, 'aria-label': 'Buscar nesta conversa', title: 'Buscar nesta conversa', 'aria-pressed': String(Boolean(E.buscaNaConversa)), on: { click: () => { E.buscaNaConversa = E.buscaNaConversa ? null : { q: '' }; conteudo(rota()); setTimeout(() => document.querySelector('[data-slot="busca-conversa"] input')?.focus()); } } }, icone('search')),
      ...acoes,
      el('button', { slot: 'button', type: 'button', 'data-variante': 'fantasma', 'data-icone': true, 'aria-label': 'Detalhes do atendimento', title: 'Detalhes do atendimento (eventos e ficha)', 'aria-haspopup': 'dialog', on: { click: (e) => abrirGavetaWA(c.id, 'eventos', e.currentTarget) } }, icone('ticket')),
      el('button', { slot: 'button', type: 'button', 'data-variante': 'fantasma', 'data-icone': true, 'data-botao-painel': true, 'aria-label': 'Resumo do caso', title: 'Resumo do caso',
        'aria-pressed': String(window.innerWidth <= 1280 ? E.painelAberto : !E.painelWAOculto),
        on: { click: () => {
          if (window.innerWidth <= 1280) { E.painelAberto = !E.painelAberto; }
          else { E.painelWAOculto = !E.painelWAOculto; try { E.painelWAOculto ? localStorage.setItem('adv-inbox-painel-oculto', '1') : localStorage.removeItem('adv-inbox-painel-oculto'); } catch {} }
          conteudo(rota());
        } } }, icone('panel-right')));
    if (!c.mensagens) carregar(`conversa:${c.id}`, urlConversa(c.id), (r) => { c.mensagens = r.mensagens; });
    const msgs = el('div', { slot: 'conversation-thread-messages', role: 'log', 'aria-label': 'Mensagens', 'aria-busy': c.mensagens ? null : 'true' },
      c.mensagens ? (c.mensagens.length || c.notas?.length ? comNotas(c.mensagens, c.notas).map((m) => mensagem(m, c)) : el('div', { slot: 'message-log', text: 'Sem mensagens registradas.' })) : esqueleto('Lendo a conversa…', 5));
    const comp = compositor(c);
    // Busca dentro da conversa (item 51): destaca os trechos e vai de um a outro.
    let barraBusca = null;
    if (E.buscaNaConversa) {
      const info = el('span', { class: 'peq suave' });
      let atual = -1;
      const destacar = (q) => {
        for (const mk of msgs.querySelectorAll('mark[data-slot="achado"]')) mk.replaceWith(document.createTextNode(mk.textContent));
        msgs.normalize();
        if (q.length < 2) { info.textContent = ''; return []; }
        const achados = [];
        const andar = document.createTreeWalker(msgs, NodeFilter.SHOW_TEXT);
        const nos = []; while (andar.nextNode()) nos.push(andar.currentNode);
        for (const n of nos) {
          const t = n.textContent; const low = t.toLowerCase(); let i = low.indexOf(q); if (i < 0) continue;
          const frag = document.createDocumentFragment(); let pos = 0;
          while (i >= 0) { frag.append(t.slice(pos, i)); const mk = el('mark', { slot: 'achado', text: t.slice(i, i + q.length) }); frag.append(mk); achados.push(mk); pos = i + q.length; i = low.indexOf(q, pos); }
          frag.append(t.slice(pos)); n.replaceWith(frag);
        }
        info.textContent = achados.length ? `${achados.length} achado${achados.length > 1 ? 's' : ''}` : 'nada';
        return achados;
      };
      let achados = [];
      const ir2 = (d) => { if (!achados.length) return; achados[atual]?.removeAttribute('data-atual'); atual = (atual + d + achados.length) % achados.length; achados[atual].dataset.atual = ''; achados[atual].scrollIntoView({ block: 'center' }); info.textContent = `${atual + 1} de ${achados.length}`; };
      const inp = el('input', { type: 'search', placeholder: 'Buscar nas mensagens', 'aria-label': 'Buscar nas mensagens desta conversa', value: E.buscaNaConversa.q,
        on: { input: (e) => { E.buscaNaConversa.q = e.target.value; achados = destacar(e.target.value.trim().toLowerCase()); atual = -1; ir2(1); }, keydown: (e) => { if (e.key === 'Enter') { e.preventDefault(); ir2(e.shiftKey ? -1 : 1); } if (e.key === 'Escape') { E.buscaNaConversa = null; conteudo(rota()); } } } });
      barraBusca = el('div', { slot: 'busca-conversa' }, el('label', { slot: 'conversation-busca', style: 'margin:0;flex:1' }, icone('search'), inp), info,
        botao('Anterior', { variante: 'fantasma', soIcone: true, icone: 'chevron-up', on: { click: () => ir2(-1) } }), botao('Próximo', { variante: 'fantasma', soIcone: true, icone: 'chevron-down', on: { click: () => ir2(1) } }),
        botao('Fechar a busca', { variante: 'fantasma', soIcone: true, icone: 'x', on: { click: () => { E.buscaNaConversa = null; conteudo(rota()); } } }));
      if (E.buscaNaConversa.q) requestAnimationFrame(() => { achados = destacar(E.buscaNaConversa.q.trim().toLowerCase()); ir2(1); });
    }
    const sombra = E.sombraWA ? el('div', { slot: 'aviso-sombra', role: 'status' }, icone('eye-off'), el('span', { text: 'Modo sombra: você está vendo sem marcar como lida.' }),
      el('button', { type: 'button', slot: 'link', on: { click: () => { E.sombraWA = false; marcarLida(c); conteudo(rota()); } } }, 'Desligar e marcar como lida')) : null;
    const t = el('section', { slot: 'conversation-thread', 'aria-label': `Conversa com ${semFict(c.nome)}` }, cab, sombra, barraBusca, msgs, comp);
    requestAnimationFrame(() => { msgs.scrollTop = msgs.scrollHeight; });
    return t;
  }
  const whats = (c, sub) => () => fazer(`adv whatsapp ${sub} --contato ${c.id} --por "${D.usuario.nome}"`, { acao: 'whatsapp', sub, contato: c.id }).catch(() => {});
  const assumir = (c) => whats(c, 'assumir');
  /**
   * Dono da conversa (05/12/2026): assumida por outra pessoa, só ela responde, devolve e resolve; a advogada pode tomar.
   * Devolve o nome de quem está com a conversa quando não é você (vazio se é sua, se ninguém assumiu ou se é antiga).
   */
  const donoDe = (c) => (c.estado === 'equipe' && c.com_dono && semFict(c.com) !== semFict(D.usuario?.nome || '') ? c.com : '');
  const desdeDe = (c) => (c.com_desde ? new Date(c.com_desde).toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' }) : '');
  const comQuem = (c) => `Com ${semFict(c.com)}${c.com_dono && desdeDe(c) ? ` desde ${desdeDe(c)}` : ''}`;
  function tomarConversa(c) {
    dialogo({ titulo: 'Tomar a conversa?', perigo: false, campos: [], confirmar: 'Tomar a conversa',
      descricao: `Está com ${semFict(c.com)}${desdeDe(c) ? ` desde ${desdeDe(c)}` : ''}. Depois de tomar, só você responde, devolve ou resolve; ${semFict(c.com)} vê que passou para você. Avise ${semFict(c.com)} antes, se der.`,
      comando: () => `adv whatsapp assumir --contato ${c.id} --por "${D.usuario?.nome || ''}" --forcar`,
      pedido: () => ({ acao: 'whatsapp', sub: 'assumir', contato: c.id, forcar: true }) });
  }
  const botaoTomar = (c) => (SESSAO?.papel === 'advogada' ? botao('Tomar a conversa', { escrita: true, variante: 'contorno', icone: 'hand', on: { click: () => tomarConversa(c) } }) : null);
  /**
   * Resolver (tira da fila). Com a avaliação ligada no escritório e a janela de 24 h aberta, quem resolve escolhe pedir a
   * nota de 1 a 5 (item 96). Sem isso, resolve direto, como antes.
   */
  /**
   * Resolver (item 137; LíderHub: "Selecionar motivo do atendimento"): o motivo de fechamento da lista fechada do adv,
   * ou nenhum; e, se der, pedir a avaliação.
   */
  function resolverConversa(c) {
    const aberta = c.janela_ate && new Date(c.janela_ate) > new Date();
    const podeAvaliar = D.atendimento?.avaliacao && aberta && !c.parou && !c.avaliacao_pendente;
    const motivo = el('select', { slot: 'select', 'aria-describedby': 'motivo-ajuda' }, el('option', { value: '', text: 'Sem motivo' }),
      Object.entries(N.CATEGORIAS_FECHAMENTO || {}).map(([cat, nome]) => el('optgroup', { label: nome },
        Object.entries(N.MOTIVOS_FECHAMENTO || {}).filter(([, m]) => m.categoria === cat).map(([k, m]) => el('option', { value: k, text: m.nome })))));
    const marca = podeAvaliar ? el('input', { type: 'checkbox', checked: true }) : null;
    dialogo({
      titulo: `Resolver a conversa de ${semFict(c.nome)}`,
      descricao: 'Tira da fila e registra quando, quem e o motivo; a conversa segue com quem está.',
      campos: [el('label', {}, 'Motivo do fechamento', motivo, el('span', { id: 'motivo-ajuda', class: 'peq suave', style: 'font-weight:400', text: 'Aparece no relatório (aba Motivos). Se a pessoa escrever de novo em 24 h, conta como "voltou".' })),
        marca ? el('label', { slot: 'checkbox-rotulo' }, marca, 'Pedir a avaliação do atendimento (nota de 1 a 5)') : null].filter(Boolean),
      confirmar: 'Resolver',
      comando: () => `adv whatsapp resolver --contato ${c.id}${motivo.value ? ` --motivo ${motivo.value}` : ''}${marca?.checked ? ` && adv whatsapp avaliar --contato ${c.id} --por "${D.usuario?.nome || ''}"` : ''}`,
      pedido: () => ({ acao: 'whatsapp', sub: 'resolver', contato: c.id, ...(motivo.value ? { motivo: motivo.value } : {}), avaliar: Boolean(marca?.checked) }),
    });
  }
  function mensagem(m, c) {
    if (m.tipo === 'dia') return el('div', { slot: 'message-day-divider', text: m.texto });
    if (m.tipo === 'sistema') return el('div', { slot: 'message-log' }, icone('info'), el('span', { text: `${m.texto} · ${m.hora}` }));
    const saida = m.tipo !== 'cliente';
    const origem = { cliente: 'smartphone', assistente: 'bot', equipe: 'user', nota: 'sticky-note' }[m.tipo];
    const origemDica = {
      cliente: 'Recebida do cliente pelo WhatsApp',
      assistente: 'Respondida automaticamente pela assistente (IA)',
      equipe: 'Enviada pela equipe pelo painel',
      nota: 'Nota interna (visível só para a equipe)',
    }[m.tipo] || '';
    const docSensivel = m.documento && E.lgpdBorrar;
    const conteudoMsg = m.documento
      ? el('div', { slot: 'message-document', 'data-borrado': docSensivel || null, title: docSensivel ? 'Privacidade ativa (LGPD): abra o caso para revelar se precisar' : null }, icone(m.documento.tipo === 'PDF' ? 'file-text' : 'image'), el('span', { text: m.documento.nome }), el('small', { class: 'suave', text: m.documento.tipo }))
      : m.audio ? el('div', { slot: 'message-audio' }, icone('play'), el('i', { 'aria-hidden': 'true' }), el('span', { class: 'peq suave', text: m.audio }), el('span', { class: 'sr', text: 'Áudio sem transcrição' }))
        : textoDaMensagem(m.texto, c?.id);
    const meta = el('div', { slot: 'message-meta' }, el('span', { class: 'sr', text: { cliente: 'Cliente', assistente: 'Assistente', equipe: 'Equipe', nota: 'Nota interna' }[m.tipo] }),
      el('span', { class: 'linha', title: origemDica }, icone(origem)), m.hora,
      saida && m.tipo !== 'nota' && 'lida' in m ? el('span', { 'data-lida': m.lida || null, class: 'linha', title: m.lida ? 'Lida no WhatsApp' : 'Entregue ao WhatsApp' }, icone(m.lida ? 'check-check' : 'check'), el('span', { class: 'sr', text: m.lida ? 'lida' : 'entregue' })) : null);
    const autor = m.tipo === 'nota' ? `Nota interna · ${semFict(m.autor)} (só a equipe vê)${m.mencoes?.length ? ` · para ${m.mencoes.map(semFict).join(', ')}` : ''}` : m.tipo === 'equipe' ? semFict(m.autor) : (m.autor || null);
    return el('div', { slot: 'message-row', 'data-lado': saida ? 'saida' : 'entrada', 'data-nota': m.tipo === 'nota' || null },
      m.tipo === 'cliente' ? null : avatar(m.tipo === 'assistente' ? 'IA' : m.autor || '', { p: true, ia: m.tipo === 'assistente', titulo: m.tipo === 'assistente' ? 'Assistente (IA)' : semFict(m.autor) }),
      el('div', { slot: 'message-bubble' }, autor ? el('span', { slot: 'message-autor', text: autor }) : null, conteudoMsg, meta,
        m.texto && !m.documento && !m.audio ? el('button', { type: 'button', slot: 'message-menu', 'aria-label': 'Ações da mensagem', title: 'Ações da mensagem', 'aria-haspopup': 'menu', on: { click: (e) => menuMensagem(e.currentTarget, m) } }, icone('ellipsis')) : null));
  }
  /** Menu da mensagem (LíderHub: message-menu): copiar o texto e anotar no caso (ação "anotar", que já existe). */
  function menuMensagem(ancora, m) {
    const c = contato(rota()[2]);
    const k = c?.caso ? caso(c.caso) : null;
    popoverEm(ancora, 'mensagem', 'Ações da mensagem', (r, fechar) => [
      el('button', { type: 'button', slot: 'menu-item', on: { click: () => { fechar(); copiar(m.texto, 'Texto copiado.'); } } }, icone('copy'), 'Copiar o texto'),
      m.id ? el('button', { type: 'button', slot: 'menu-item', title: 'Para achar esta mensagem no registro da conversa (conversa.jsonl)', on: { click: () => { fechar(); copiar(m.id, 'ID da mensagem copiado.'); } } }, icone('hash'), 'Copiar ID') : null,
      k ? el('button', { type: 'button', slot: 'menu-item', on: { click: () => { fechar(); anotar([k], `Mensagem de ${m.hora}: "${m.texto.slice(0, 400)}"`); } } }, icone('sticky-note'), 'Anotar no caso') : el('div', { slot: 'menu-item', class: 'suave', 'aria-disabled': 'true' }, icone('folder-open'), 'Sem caso para anotar'),
    ], 220);
  }
  /** Variáveis das mensagens (as que aparecem em modelos/mensagens) e o que o painel sabe preencher. */
  const VARIAVEIS = [['cliente.nome', 'nome do contato'], ['caso.beneficio', 'benefício do caso'], ['agenda.tipo', 'tipo do próximo compromisso'], ['agenda.data', 'data do próximo compromisso'], ['agenda.hora', 'hora'], ['agenda.local', 'local'], ['escritorio.advogada', 'advogada que assina'], ['escritorio.horario', 'horário de atendimento']];
  /** Troca {{…}} pelo que o painel sabe do contato e do caso; o que não sabe vira [campo] para a pessoa completar. */
  function resolverVariaveis(texto, c) {
    const k = c?.caso ? caso(c.caso) : null;
    const ag = k?.agenda || null;
    const mapa = {
      'cliente.nome': c ? semFict(c.nome).split(' ')[0] : '', 'caso.beneficio': k ? nomeBeneficio(k.beneficio) : '',
      'agenda.tipo': ag?.tipo || '', 'agenda.data': ag?.data ? dataBR(ag.data) : '', 'agenda.hora': '', 'agenda.local': '',
      'escritorio.advogada': semFict(D.config?.advogado || ''), 'escritorio.horario': D.atendimento?.horario?.texto || '',
    };
    return String(texto || '').replace(/\{\{\s*([^}]+?)\s*\}\}/g, (m, v) => mapa[v] || `[${v}]`);
  }
  /** Balão do WhatsApp (prévia no celular, item 47): só textContent; *negrito* vira <b>. */
  function bolhaWhatsApp(texto) {
    const corpo = el('div', { slot: 'celular-bolha' });
    // Markdown dos modelos (**negrito**) vira o negrito do WhatsApp (*negrito*).
    for (const linha of String(texto || '').replace(/\*\*([^*\n]+)\*\*/g, '*$1*').split('\n')) {
      const p = el('div', {});
      for (const pedaco of linha.split(/(\*[^*\n]+\*|\[lacuna[^\]]*\]|\[[a-z_.]+\])/)) {
        if (/^\*[^*]+\*$/.test(pedaco)) p.append(el('b', { text: pedaco.slice(1, -1) }));
        else if (/^\[(lacuna[^\]]*|[a-z_.]+)\]$/.test(pedaco)) p.append(el('mark', { slot: 'lacuna', title: 'Falta completar antes de enviar', text: pedaco }));
        else p.append(document.createTextNode(pedaco));
      }
      corpo.append(p.childNodes.length ? p : el('div', {}, '\u00a0'));
    }
    return el('div', { slot: 'celular-tela' }, el('div', { slot: 'celular-topo' }, icone('chevron-left'), el('span', { text: 'WhatsApp' })), corpo, el('div', { slot: 'celular-hora', text: new Date().toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' }) }));
  }
  /** "/" no compositor (item 48): lista as mensagens do escritório e troca o "/termo" pelo texto preenchido. */
  function atalhoBarra(ta, c, depois) {
    document.querySelector('[data-slot="barra-mensagens"]')?.remove();
    const antes = ta.value.slice(0, ta.selectionStart);
    const m = /(^|\s)\/([\w-]*)$/.exec(antes);
    if (!m || !(D.mensagens || []).length) return;
    const termo = m[2].toLowerCase();
    const lista = (D.mensagens || []).filter((x) => x.nome.includes(termo) || x.quando.toLowerCase().includes(termo)).slice(0, 8);
    const inserir = (x) => {
      const ini = ta.selectionStart - m[2].length - 1;
      ta.setRangeText(resolverVariaveis(x.texto, c), ini, ta.selectionStart, 'end');
      document.querySelector('[data-slot="barra-mensagens"]')?.remove(); ta.focus(); depois();
    };
    const caixa = el('div', { slot: 'barra-mensagens', role: 'listbox', 'aria-label': 'Mensagens do escritório' },
      el('div', { slot: 'busca-grupo', text: lista.length ? `Mensagens do escritório · /${termo}` : 'Nenhuma mensagem com esse nome' }),
      lista.map((x) => el('button', { type: 'button', slot: 'busca-item', role: 'option', on: { click: () => inserir(x), keydown: (e) => {
        const l = [...caixa.querySelectorAll('button')]; const i = l.indexOf(e.currentTarget);
        if (e.key === 'ArrowDown' && l[i + 1]) { e.preventDefault(); l[i + 1].focus(); } if (e.key === 'ArrowUp') { e.preventDefault(); (l[i - 1] || ta).focus(); } if (e.key === 'Escape') { caixa.remove(); ta.focus(); }
      } } }, icone('message-square-text'), el('span', { text: `/${x.nome}` }), el('span', { class: 'peq suave', text: x.quando.slice(0, 60) }))));
    ta.addEventListener('keydown', function primeira(e) { if (e.key === 'ArrowDown' && caixa.isConnected) { e.preventDefault(); caixa.querySelector('button')?.focus(); } ta.removeEventListener('keydown', primeira); });
    ta.parentElement.insertBefore(caixa, ta);
  }
  /** Barra de sugestões ao digitar um gatilho no texto ('$' campos, '@' pessoas); a mesma caixa do '/'. */
  function sugestoesNoTexto(ta, re, titulo, itens, inserir) {
    const antes = ta.value.slice(0, ta.selectionStart);
    const m = re.exec(antes);
    if (!m) return;
    const lista = itens(m[2].toLowerCase()).slice(0, 8);
    const caixa = el('div', { slot: 'barra-mensagens', role: 'listbox', 'aria-label': titulo },
      el('div', { slot: 'busca-grupo', text: lista.length ? titulo : 'Nada com esse nome' }),
      lista.map((x) => el('button', { type: 'button', slot: 'busca-item', role: 'option', on: { click: () => { ta.setRangeText(inserir(x), ta.selectionStart - m[2].length - 1, ta.selectionStart, 'end'); caixa.remove(); ta.focus(); ta.dispatchEvent(new Event('input')); }, keydown: (e) => {
        const l = [...caixa.querySelectorAll('button')]; const i = l.indexOf(e.currentTarget);
        if (e.key === 'ArrowDown' && l[i + 1]) { e.preventDefault(); l[i + 1].focus(); } if (e.key === 'ArrowUp') { e.preventDefault(); (l[i - 1] || ta).focus(); } if (e.key === 'Escape') { caixa.remove(); ta.focus(); }
      } } }, icone(x.ic), el('span', { text: x.rotulo }), el('span', { class: 'peq suave', text: x.desc || '' }))));
    ta.addEventListener('keydown', function primeira(e) { if (e.key === 'ArrowDown' && caixa.isConnected) { e.preventDefault(); caixa.querySelector('button')?.focus(); } ta.removeEventListener('keydown', primeira); });
    ta.parentElement.insertBefore(caixa, ta);
  }
  /** Item 161: '$' abre os campos ({{cliente.nome}}…), que o painel preenche com o contato. */
  const atalhoCampo = (ta) => sugestoesNoTexto(ta, /(^|\s)\$([\w.]*)$/, 'Campos · o painel preenche com o contato',
    (t) => VARIAVEIS.filter(([v, d]) => v.includes(t) || d.includes(t)).map(([v, d]) => ({ ic: 'braces', rotulo: `{{${v}}}`, desc: d, v })), (x) => `{{${x.v}}}`);
  /** Pessoas que dá para citar numa nota: a equipe do escritório e quem está logado. */
  const pessoasDaEquipe = () => [...new Set([...(D.equipe || []), D.usuario?.nome].filter(Boolean))];
  const atalhoMencao = (ta) => sugestoesNoTexto(ta, /(^|\s)@([\p{L}\w-]*)$/u, 'Chamar alguém da equipe',
    (t) => pessoasDaEquipe().filter((p) => semFict(p).toLowerCase().includes(t)).map((p) => ({ ic: 'at-sign', rotulo: semFict(p), desc: 'vê em Menções', p })), (x) => `@${semFict(x.p)} `);
  /** Item 165: emojis do próprio painel (sem biblioteca nem rede), os que um escritório usa. */
  const EMOJIS = ['🙂', '😊', '🙏', '👍', '👏', '🤝', '👋', '😉', '✅', '☑️', '📄', '📎', '📅', '⏰', '📍', '📞', '✍️', '⚖️', '💬', '❤️', '⚠️', '❗', '❓', '🎉'];
  function escolherEmoji(ancora, ta, depois) {
    popoverEm(ancora, 'emoji', 'Emoji', (r, fechar) => [
      el('div', { slot: 'menu-cabecalho' }, el('strong', { text: 'Emoji' })),
      el('div', { slot: 'emoji-grade', role: 'group', 'aria-label': 'Emojis' }, EMOJIS.map((x) => el('button', { type: 'button', 'aria-label': `Inserir ${x}`, text: x, on: { click: () => { fechar(); ta.focus(); ta.setRangeText(x, ta.selectionStart, ta.selectionEnd, 'end'); depois(); } } }))),
    ], 236);
  }
  /**
   * Escolher mensagem (item 124; LíderHub: "Escolher mensagem rápida", 896 px): busca por atalho ou nome, grupos, lista
   * e a prévia já preenchida com o contato; [Usar esta] põe o texto na caixa de resposta. Nada é enviado daqui.
   */
  function escolherMensagem(c, ta, depois) {
    const l = D.mensagens || [];
    if (!l.length) { avisar(MODO_API ? 'Nenhuma mensagem em modelos/mensagens do plugin.' : 'A demonstração estática não traz as mensagens. Veja no servidor.'); return; }
    let grupo = ''; let escolhida = l[0];
    const busca = el('input', { type: 'search', placeholder: 'Buscar por atalho ou nome', 'aria-label': 'Buscar mensagem' });
    const lista = el('div', { slot: 'escolher-lista', role: 'listbox', 'aria-label': 'Mensagens do escritório' });
    const previa = el('div', { slot: 'escolher-previa', 'aria-live': 'polite' });
    const grupos = el('div', { slot: 'toggle-group', role: 'group', 'aria-label': 'Grupo' });
    const usar = el('button', { slot: 'button', 'data-variante': 'primario', type: 'submit', value: 'ok' }, icone('check'), 'Usar esta');
    const d = el('dialog', { slot: 'dialog', 'data-largo': true, 'aria-labelledby': 'dlg-t' });
    const desenharL = (focar) => {
      const q = busca.value.trim().toLowerCase();
      const vis = l.filter((m) => (!grupo || grupoMsg(m) === grupo) && (!q || `${m.nome} ${nomeMsg(m)} ${m.quando}`.toLowerCase().includes(q)));
      if (!vis.includes(escolhida)) escolhida = vis[0] || null;
      lista.replaceChildren(...(vis.length ? vis.map((m) => el('button', { type: 'button', role: 'option', slot: 'escolher-item', 'aria-selected': String(m === escolhida),
        on: { click: () => { escolhida = m; desenharL(true); }, dblclick: () => { escolhida = m; d.close('ok'); } } }, icone('message-square-text'), el('span', {}, el('code', { text: `/${m.nome}` }), el('span', { class: 'peq suave', text: m.quando || nomeMsg(m) }))))
        : [el('p', { class: 'peq suave', style: 'padding:8px', text: 'Nenhuma mensagem com esse nome.' })]));
      previa.replaceChildren(...(escolhida ? [el('strong', { text: nomeMsg(escolhida) }), el('div', { slot: 'celular' }, bolhaWhatsApp(resolverVariaveis(escolhida.texto, c))),
        el('p', { class: 'peq suave', text: 'Preenchida com o contato. O que estiver entre [colchetes] falta completar antes de enviar.' })] : [el('p', { class: 'suave', text: 'Escolha uma mensagem.' })]));
      usar.disabled = !escolhida;
      if (focar) lista.querySelector('[aria-selected="true"]')?.focus();
    };
    lista.addEventListener('keydown', (e) => {
      const bs = [...lista.querySelectorAll('button')]; const i = bs.indexOf(document.activeElement);
      if (e.key === 'ArrowDown' && bs[i + 1]) { e.preventDefault(); bs[i + 1].click(); }
      if (e.key === 'ArrowUp') { e.preventDefault(); if (i > 0) bs[i - 1].click(); else busca.focus(); }
    });
    for (const [v, t] of GRUPOS_MSG) grupos.append(el('button', { type: 'button', 'aria-pressed': String(v === grupo), 'data-v': v, on: { click: () => { grupo = v; for (const b of grupos.children) b.setAttribute('aria-pressed', String(b.dataset.v === v)); desenharL(); } } }, t));
    busca.addEventListener('input', () => desenharL());
    busca.addEventListener('keydown', (e) => { if (e.key === 'ArrowDown') { e.preventDefault(); lista.querySelector('button')?.focus(); } });
    d.append(el('form', { method: 'dialog' },
      el('div', { slot: 'dialog-corpo' }, el('h2', { id: 'dlg-t', text: 'Escolher mensagem' }), el('p', { class: 'peq suave', text: `Para a resposta a ${semFict(c.nome)}. Nada é enviado: o texto vai para a caixa de resposta.` }),
        el('div', { slot: 'escolher-filtros' }, el('label', { slot: 'conversation-busca', style: 'margin:0;flex:1' }, icone('search'), busca), grupos),
        el('div', { slot: 'escolher-corpo' }, lista, previa)),
      el('div', { slot: 'dialog-pe' }, el('button', { slot: 'button', 'data-variante': 'fantasma', type: 'button', style: 'margin-right:auto', on: { click: () => { d.close(); ir('atendimento/mensagens'); } } }, icone('list'), 'Ver todas'),
        el('button', { slot: 'button', 'data-variante': 'contorno', type: 'submit', value: 'cancelar' }, 'Cancelar'), usar)));
    d.addEventListener('close', () => {
      const vol = d._volta; d.remove();
      if (d.returnValue === 'ok' && escolhida) { ta.focus(); ta.setRangeText(resolverVariaveis(escolhida.texto, c), ta.selectionStart, ta.selectionEnd, 'end'); depois(); } else vol?.focus?.();
    });
    d._volta = document.activeElement;
    document.body.append(d); d.showModal(); desenharL(); busca.focus();
  }
  /** Janela de 24 h da Meta: aberta (resposta sai em 1 minuto) ou fechada (o serviço manda o convite antes). */
  function situacaoJanela(c) {
    if (c.parou) return el('span', { class: 'peq linha', 'data-estado': 'urgente' }, icone('ban'), 'Pediu para parar: não envie.');
    const ate = c.janela_ate ? new Date(c.janela_ate) : null;
    const aberta = ate && ate > new Date();
    return el('span', { class: 'peq suave linha', title: 'Regra da Meta: resposta livre só até 24 h depois da última mensagem da pessoa; fora disso, só modelo aprovado.' }, icone(aberta ? 'clock' : 'clock-fading'),
      aberta ? `Janela aberta até ${ate.toLocaleString('pt-BR', { weekday: 'short', hour: '2-digit', minute: '2-digit' })}` : 'Janela de 24 h fechada: o serviço manda o convite antes da resposta');
  }
  /** O que está na fila do serviço para este contato (a resposta da equipe ainda se cancela). */
  function filaDeEnvio(c) {
    const l = c.envios || [];
    if (!l.length) return null;
    return el('div', { slot: 'fila-envio', 'aria-label': 'Na fila de envio' }, l.map((x) => el('div', {},
      icone(x.agendada ? 'calendar-clock' : x.tipo === 'avaliacao' ? 'star' : 'send'), el('div', {}, el('strong', { text: x.agendada ? `Agendada para ${new Date(x.liberar_em).toLocaleString('pt-BR', { weekday: 'short', day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' })}` : x.tipo === 'avaliacao' ? 'Pedido de avaliação na fila de envio' : x.tipo === 'resposta' ? 'Resposta na fila de envio' : `${x.tipo === 'contrato' ? 'Contrato' : 'Proposta'} aprovada, esperando a janela` }),
        x.texto ? el('div', { class: 'peq', text: x.texto.length > 140 ? `${x.texto.slice(0, 140)}…` : x.texto }) : null,
        el('div', { class: 'peq suave', text: `${semFict(x.por)}${x.em ? ` · ${new Date(x.em).toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' })}` : ''}` })),
      x.tipo === 'resposta' ? botao(x.agendada ? 'Cancelar o agendamento' : 'Cancelar', { variante: 'fantasma', escrita: true, on: { click: () => cancelarEnvio(c, x.id, x.texto) } }) : el('span'))));
  }
  /**
   * Tira uma resposta da fila (Desfazer do aviso ou Cancelar da fila) e devolve o texto à caixa de resposta, para
   * corrigir e enviar de novo (achado do teste 8.2, 02/12/2026: o texto sumia). O texto volta na próxima vez que a
   * conversa desenha o compositor; se a caixa já tiver outro texto, não o sobrescreve.
   */
  function cancelarEnvio(c, id, texto) {
    E.textoDeVolta = texto ? { contato: c.id, texto } : null;
    return fazer(`adv whatsapp cancelar-envio --contato ${c.id} --id ${id}`, { acao: 'enviar_cancelar', contato: c.id, id }).catch(() => { E.textoDeVolta = null; });
  }
  /**
   * Enviar a resposta (decisão do dono, 02/12/2026): prévia no celular, a janela e a confirmação. Uma pessoa, um contato.
   * O servidor põe na fila do serviço do WhatsApp; o aviso traz Desfazer (vale até o serviço pegar, 1 minuto).
   */
  function comAssinaturaWA(texto) {
    const corpo = String(texto || '').trim();
    const quem = semFict(D.usuario?.nome || '');
    if (!E.assinarWA || !quem || !corpo) return corpo;
    const prefixo = `*${quem}:*`;
    return corpo.startsWith(prefixo) ? corpo : `${prefixo}\n${corpo}`;
  }
  function enviarResposta(c, ta) {
    const original = ta.value;
    const texto = comAssinaturaWA(resolverVariaveis(original, c));
    if (!texto) { avisar('Escreva a resposta primeiro.'); ta.focus(); return; }
    const falta = texto.match(/\[(?:lacuna[^\]]*|[a-z_.]+)\]/);
    if (falta) { avisar(`Falta completar ${falta[0]} antes de enviar.`); ta.focus(); return; }
    const d = el('dialog', { slot: 'dialog', 'aria-labelledby': 'dlg-t' });
    const ok = el('button', { slot: 'button', 'data-variante': 'primario', type: 'submit', value: 'ok' }, icone('send'), 'Enviar');
    // Agendar (item 30): de 5 minutos a 30 dias. Fora da janela na hora marcada, vai antes o convite aprovado pela Meta.
    const local = (dt) => new Date(dt.getTime() - dt.getTimezoneOffset() * 60_000).toISOString().slice(0, 16);
    const hora = el('input', { type: 'datetime-local', min: local(new Date(Date.now() + 5 * 60_000)), max: local(new Date(Date.now() + 30 * 86_400_000)), value: local(new Date(Date.now() + 86_400_000)), 'aria-label': 'Quando enviar', hidden: true, required: false });
    const modo = el('div', { slot: 'toggle-group', role: 'group', 'aria-label': 'Quando' });
    const notaAgenda = el('p', { class: 'peq suave', hidden: true, text: 'Na hora marcada, se a janela de 24 h estiver fechada, o serviço manda antes o convite aprovado pela Meta (rotina das 9h) e a mensagem sai quando a pessoa responder.' });
    const janelaAgora = situacaoJanela(c);
    const notaAgora = el('p', { class: 'peq suave', text: `Sai pelo WhatsApp do escritório, com o seu nome no registro (${semFict(D.usuario?.nome || '')}). Dá para desfazer por 1 minuto; depois de enviada, não volta.` });
    const escolher = (agendar) => { for (const b of modo.children) b.setAttribute('aria-pressed', String((b.dataset.v === 'agendar') === agendar)); hora.hidden = !agendar; hora.required = agendar; notaAgenda.hidden = !agendar; janelaAgora.hidden = agendar; notaAgora.textContent = agendar ? `Fica na conversa como agendada, com o seu nome (${semFict(D.usuario?.nome || '')}); até a hora marcada dá para cancelar.` : `Sai pelo WhatsApp do escritório, com o seu nome no registro (${semFict(D.usuario?.nome || '')}). Dá para desfazer por 1 minuto; depois de enviada, não volta.`; ok.lastChild.textContent = agendar ? 'Agendar' : 'Enviar'; };
    for (const [v, t] of [['agora', 'Enviar agora'], ['agendar', 'Agendar']]) modo.append(el('button', { type: 'button', 'data-v': v, 'aria-pressed': String(v === 'agora'), on: { click: () => escolher(v === 'agendar') } }, icone(v === 'agora' ? 'send' : 'calendar-clock'), t));
    d.append(el('form', { method: 'dialog' },
      el('div', { slot: 'dialog-corpo' }, el('h2', { id: 'dlg-t', text: `Enviar para ${semFict(c.nome)}?` }),
        el('div', { slot: 'celular' }, bolhaWhatsApp(texto)), modo, hora, notaAgenda, janelaAgora, notaAgora),
      el('div', { slot: 'dialog-pe' }, el('button', { slot: 'button', 'data-variante': 'contorno', type: 'button', on: { click: () => d.close() } }, 'Revisar'), ok)));
    d.addEventListener('close', async () => {
      const vol = d._volta; d.remove(); vol?.focus?.();
      if (d.returnValue !== 'ok') return;
      const quando = !hora.hidden && hora.value ? new Date(hora.value).toISOString() : '';
      const r = await fazer(`adv whatsapp enviar --contato ${c.id} --texto "…" --por "${D.usuario?.nome || ''}"${quando ? ` --quando ${quando}` : ''}`, { acao: 'enviar', contato: c.id, texto, ...(quando ? { quando } : {}) }).catch(() => null);
      if (r) apagarRascunho(`resposta:${c.id}`);
      if (r && MODO_API && r.resultado?.id) avisar(r.mensagem, null, ['Desfazer', () => cancelarEnvio(c, r.resultado.id, original)]);
    });
    d._volta = document.activeElement;
    document.body.append(d);
    d.showModal();
    ok.focus();
  }
  function compositor(c) {
    const nota = E.abaWA === 'nota';
    // Auditoria de UX (05/12/2026): sem assumir, a resposta não sai. Em vez do compositor desligado (7 controles apagados
    // e o aviso por cima do texto), um bloco só: o que acontece, Assumir e a nota interna (que não pede assumir).
    if (donoDe(c) && !nota) {
      return el('div', { slot: 'chat-input', 'data-portao': '' },
        el('div', { slot: 'chat-status-gate' },
          el('span', { class: 'suave', text: `${comQuem(c)}: só ${semFict(c.com)} responde nesta conversa.${SESSAO?.papel === 'advogada' ? '' : ` Para atender, combine com ${semFict(c.com)}.`}` }),
          botaoTomar(c),
          botao('Escrever nota interna', { variante: 'fantasma', icone: 'sticky-note', on: { click: () => { E.abaWA = 'nota'; conteudo(rota()); } } })));
    }
    if (c.estado !== 'equipe' && !nota) {
      return el('div', { slot: 'chat-input', 'data-portao': '' },
        el('div', { slot: 'chat-status-gate' },
          el('span', { class: 'suave', text: `${c.estado === 'ia' ? 'A assistente está atendendo.' : 'Esperando uma pessoa.'} Assuma para responder${c.sugestao ? ': a sugestão da assistente já vem no texto' : ''}.` }),
          botao('Assumir', { escrita: true, variante: 'primario', icone: 'user-plus', on: { click: assumir(c) } }),
          botao('Escrever nota interna', { variante: 'fantasma', icone: 'sticky-note', on: { click: () => { E.abaWA = 'nota'; conteudo(rota()); } } })));
    }
    const ta = el('textarea', { slot: 'chat-input-textarea', 'data-nota': nota || null, rows: 2, 'aria-label': nota ? 'Nota interna' : 'Resposta ao cliente',
      placeholder: nota ? 'Só a equipe vê. Ex.: cliente prefere ligação à tarde.' : 'Escreva a resposta. Enviar põe na fila do serviço do WhatsApp (sai em 1 minuto; dá para desfazer). Ou guarde como sugestão.' });
    if (!nota && E.textoDeVolta?.contato === c.id) { ta.value = E.textoDeVolta.texto; E.textoDeVolta = null; } else if (!nota && c.sugestao) ta.value = c.sugestao;
    // Item 114: o que se escreve fica nesta aba (sessionStorage) até gravar ou enviar; a releitura a cada 30 s não apaga.
    const chaveR = `${nota ? 'nota' : 'resposta'}:${c.id}`;
    const guardado = lerRascunho(chaveR)?.[0];
    if (guardado && guardado !== ta.value) ta.value = guardado;
    const naoSalvo = el('span', { slot: 'nao-salvo', hidden: !guardado, title: 'Fica só nesta aba até você gravar ou enviar; fechar a aba apaga.' }, icone('pencil'), 'Rascunho nesta aba');
    ta.addEventListener('input', () => { if (ta.value.trim() && ta.value !== (nota ? '' : c.sugestao || '')) { gravarRascunho(chaveR, [ta.value]); naoSalvo.hidden = false; } else { apagarRascunho(chaveR); naoSalvo.hidden = true; } });
    // Itens 48–50 e 47: atalho "/" para mensagem do escritório, variáveis, contador (4.096) e prévia no celular.
    const LIMITE = 4096;
    const conta = el('span', { class: 'peq suave', 'aria-live': 'polite' });
    const previa = el('div', { slot: 'celular', hidden: true });
    const atualizarCompositor = () => {
      const txt = comAssinaturaWA(resolverVariaveis(ta.value, c));
      conta.textContent = `${txt.length.toLocaleString('pt-BR')}/${LIMITE.toLocaleString('pt-BR')}`;
      conta.dataset.estado = txt.length > LIMITE ? 'urgente' : txt.length > LIMITE * 0.9 ? 'pendente' : '';
      if (!previa.hidden) previa.replaceChildren(bolhaWhatsApp(txt || '…'));
    };
    ta.addEventListener('input', () => { atualizarCompositor(); atalhoBarra(ta, c, atualizarCompositor); if (nota) atalhoMencao(ta); else atalhoCampo(ta, atualizarCompositor); });
    ta.addEventListener('keydown', (e) => { if (e.key === 'Escape') document.querySelector('[data-slot="barra-mensagens"]')?.remove(); });
    setTimeout(atualizarCompositor);
    const assinarToggle = nota || !semFict(D.usuario?.nome || '') ? null : el('button', { type: 'button', 'aria-pressed': String(Boolean(E.assinarWA)),
      title: `Prefixa *${semFict(D.usuario.nome)}:* ao enviar`,
      on: { click: (e) => { E.assinarWA = !E.assinarWA; try { E.assinarWA ? localStorage.setItem('adv-wa-assinar', '1') : localStorage.removeItem('adv-wa-assinar'); } catch {} e.currentTarget.setAttribute('aria-pressed', String(Boolean(E.assinarWA))); atualizarCompositor(); } } },
      icone('signature'), 'Assinar');
    const ferramentas = nota ? null : el('div', { slot: 'chat-input-ferramentas' },
      el('button', { type: 'button', title: 'Mensagens do escritório (ou digite / no texto)', 'aria-haspopup': 'dialog', on: { click: () => escolherMensagem(c, ta, () => ta.dispatchEvent(new Event('input'))) } }, icone('message-square-text'), 'Mensagens'),
      el('button', { type: 'button', title: 'Adicionar variável', 'aria-haspopup': 'menu', on: { click: (e) => popoverEm(e.currentTarget, 'variaveis', 'Variáveis', (r, fechar) => [
        el('div', { slot: 'menu-cabecalho', 'data-titulo': true }, el('strong', { text: 'Variáveis' }), el('span', { class: 'peq suave', text: 'o painel preenche com o contato' })),
        VARIAVEIS.map(([v, t]) => el('button', { type: 'button', slot: 'menu-item', on: { click: () => { fechar(); ta.focus(); ta.setRangeText(`{{${v}}}`, ta.selectionStart, ta.selectionEnd, 'end'); atualizarCompositor(); } } }, el('code', { text: `{{${v}}}` }), el('span', { class: 'peq suave', text: t }))),
      ], 300) } }, icone('braces'), 'Variável'),
      el('button', { type: 'button', title: 'Emoji', 'aria-haspopup': 'dialog', on: { click: (e) => escolherEmoji(e.currentTarget, ta, atualizarCompositor) } }, icone('sticker'), 'Emoji'),
      el('button', { type: 'button', 'aria-pressed': 'false', title: 'Prévia no celular', on: { click: (e) => { previa.hidden = !previa.hidden; e.currentTarget.setAttribute('aria-pressed', String(!previa.hidden)); atualizarCompositor(); } } }, icone('smartphone'), 'Prévia'),
      assinarToggle,
      el('span', { class: 'espaco' }), naoSalvo, conta);
    const comp = el('div', { slot: 'chat-input' },
      el('div', { slot: 'chat-input-abas', role: 'group', 'aria-label': 'Tipo de texto' },
        [['sugestao', 'Resposta'], ['nota', 'Nota interna']].map(([v, t]) => el('button', { type: 'button', 'aria-pressed': String(E.abaWA === v), on: { click: () => { E.abaWA = v; conteudo(rota()); } } }, t))),
      ta, ferramentas || (nota ? el('div', { slot: 'chat-input-ferramentas' }, el('span', { class: 'peq suave', text: 'Digite @ para chamar alguém da equipe: a conversa aparece em Menções para essa pessoa.' })) : null), previa,
      nota ? null : filaDeEnvio(c),
      el('div', { slot: 'chat-input-pe' }, nota ? el('span', { class: 'peq suave linha' }, icone('lock'), 'Nota interna: nunca vai ao cliente.') : situacaoJanela(c),
        el('span', { class: 'espaco' }),
        nota ? null : el('span', { slot: 'pendencia', 'aria-live': 'polite', text: c.parou ? 'Cliente pediu para parar.' : c.estado !== 'equipe' ? 'Assuma a conversa para enviar.' : '' }),
        nota ? null : botao('Enviar…', { escrita: true, variante: 'primario', icone: 'send', motivo: c.parou ? 'A pessoa pediu para não receber mais mensagens.' : c.estado !== 'equipe' ? 'Assuma a conversa para enviar.' : '', on: { click: () => enviarResposta(c, ta) } }),
        botao(nota ? 'Guardar nota' : 'Guardar sugestão', { escrita: true, variante: nota ? 'primario' : 'contorno', icone: nota ? 'sticky-note' : 'file-pen-line', on: { click: () => {
          if (!ta.value.trim()) { avisar('Escreva o texto primeiro.'); ta.focus(); return; }
          // Item 160: a nota fica na conversa (só a equipe vê); quem foi citado com @ a vê em Menções.
          const mencoes = nota ? pessoasDaEquipe().filter((p) => ta.value.includes(`@${semFict(p)}`)) : [];
          fazer(nota ? `adv whatsapp nota --contato ${c.id} --texto "…" --por "${D.usuario.nome}"${mencoes.length ? ` --mencoes "${mencoes.map(semFict).join(',')}"` : ''}` : `adv whatsapp sugestao --contato ${c.id} --texto "…"`,
            nota ? { acao: 'whatsapp_nota', contato: c.id, texto: ta.value, mencoes } : { acao: 'sugestao', contato: c.id, texto: ta.value }).then(() => apagarRascunho(chaveR)).catch(() => {});
        } } })));
    return comp;
  }
  /**
   * "Até onde a assistente vai" (LíderHub: régua do agente). Os degraus repetem as fases e os portões de
   * referencias/whatsapp.md: a assistente faz os três primeiros; proposta e contrato só com aprovação; o resto é gente.
   */
  const DEGRAUS_ASSISTENTE = [
    { fases: ['novo', 'qualificacao'], nome: 'Atende e qualifica', quem: 'ia', nota: 'até 5 perguntas; avisa na hora se há prazo correndo' },
    { fases: ['agendado'], nome: 'Marca a consulta', quem: 'ia' },
    { fases: ['documentos'], nome: 'Pede os documentos', quem: 'ia', nota: 'lista e CNIS; saúde só com consentimento' },
    { fases: ['consulta_feita'], nome: 'Consulta com a advogada', quem: 'pessoa' },
    { fases: ['proposta'], nome: 'Envia a proposta', quem: 'aprovacao', nota: 'só a proposta aprovada pela advogada, com o mesmo texto' },
    { fases: ['contrato'], nome: 'Envia o contrato', quem: 'aprovacao', nota: 'só o pacote aprovado; o cliente assina pelo link' },
    { fases: ['cliente', 'encerrado'], nome: 'Vira cliente', quem: 'pessoa', nota: 'contrato assinado conferido por uma pessoa' },
  ];
  const MOTIVOS_HANDOFF = ['prazo_correndo', 'pedido_de_pessoa', 'merito', 'honorarios', 'negociacao', 'reclamacao', 'processo_em_curso', 'vulnerabilidade', 'documento_sensivel', 'nao_sabe', 'fora_do_perfil'];
  function reguaAssistente(c) {
    const pos = DEGRAUS_ASSISTENTE.findIndex((d) => d.fases.includes(c.fase));
    const quem = { ia: ['bot', 'a assistente faz'], aprovacao: ['stamp', 'só com aprovação'], pessoa: ['user', 'fica com a equipe'] };
    return el('section', { slot: 'panel-section' }, el('h3', { slot: 'panel-section-titulo', text: 'Até onde a assistente vai' }),
      c.estado !== 'ia' && c.fase !== 'encerrado' ? el('p', { class: 'peq', style: 'color:var(--pendente-ink)', text: 'Agora com a equipe: a assistente não responde nesta conversa até alguém devolver.' }) : null,
      el('ol', { slot: 'assistente-regua', 'aria-label': `Fase ${pos + 1} de ${DEGRAUS_ASSISTENTE.length}` }, DEGRAUS_ASSISTENTE.map((d, i) =>
        el('li', { 'data-passo': i < pos ? 'feito' : i === pos ? 'atual' : 'futuro', 'data-quem': d.quem, 'aria-current': i === pos ? 'step' : null },
          el('span', { slot: 'assistente-marca', 'aria-hidden': 'true' }, icone(i < pos ? 'check' : quem[d.quem][0])),
          el('div', {}, el('div', { text: d.nome }), el('div', { class: 'peq suave', text: [quem[d.quem][1], d.nota].filter(Boolean).join(' · ') }))))),
      el('details', { slot: 'assistente-handoff' }, el('summary', { class: 'peq' }, 'Passa para uma pessoa quando…'),
        el('ul', {}, MOTIVOS_HANDOFF.map((m) => el('li', { class: 'peq', 'data-atual': c.motivo === m || null }, N.MOTIVOS[m] || m))),
        el('p', { class: 'peq suave', text: 'Lista fechada (referencias/whatsapp.md). Nunca manda a primeira mensagem, não diz se há direito e não fala de valores fora da proposta aprovada.' })));
  }
  function painelContato(c) {
    const k = caso(c.caso);
    const linha = (rot, ic, valor) => el('div', { slot: 'panel-row' }, el('span', {}, icone(ic), rot), el('span', {}, valor));
    const alcaWA = el('div', { slot: 'inbox-painel-alca', role: 'separator', 'aria-orientation': 'vertical', 'aria-label': 'Ajustar largura do resumo do caso', title: 'Arraste para ajustar a largura · Clique duplo volta ao padrão (340 px)',
      on: {
        dblclick: () => { try { localStorage.removeItem('adv-inbox-painel-largura'); } catch {} p.closest('[data-slot="inbox-shell"]')?.style.setProperty('--painel-wa', '340px'); },
        pointerdown: (e) => {
          e.preventDefault();
          const sh = p.closest('[data-slot="inbox-shell"]');
          if (!sh) return;
          const iniX = e.clientX;
          const iniW = p.getBoundingClientRect().width || larguraPainelWA();
          let ult = iniW;
          document.documentElement.setAttribute('data-lia-arrastando', '');
          const mover = (ev) => { ult = Math.max(300, Math.min(560, Math.round(iniW + (iniX - ev.clientX)))); sh.style.setProperty('--painel-wa', `${ult}px`); };
          const soltar = () => {
            document.documentElement.removeAttribute('data-lia-arrastando');
            window.removeEventListener('pointermove', mover); window.removeEventListener('pointerup', soltar);
            try { localStorage.setItem('adv-inbox-painel-largura', String(ult)); } catch {}
          };
          window.addEventListener('pointermove', mover); window.addEventListener('pointerup', soltar);
        },
      } });
    const p = el('aside', { slot: 'contact-panel', 'aria-label': 'Resumo do caso' },
      alcaWA,
      el('div', { slot: 'panel-header' }, avatar(c.nome), el('div', {}, el('strong', {}, ...fict(c.nome)), el('div', { class: 'peq suave', text: k ? k.id : 'sem caso aberto' })),
        el('span', { class: 'espaco' }), botao('Fechar resumo', { variante: 'fantasma', soIcone: true, icone: 'x', on: { click: () => {
          if (window.innerWidth <= 1280) E.painelAberto = false;
          else { E.painelWAOculto = true; try { localStorage.setItem('adv-inbox-painel-oculto', '1'); } catch {} }
          conteudo(rota());
        } } })),
      el('section', { slot: 'panel-section' }, el('h3', { slot: 'panel-section-titulo', text: 'Atendimento' }),
        linha('Fase', 'milestone', N.FASES_WA[c.fase] || c.fase),
        linha('Situação', 'user-check', c.estado === 'ia' ? 'com a assistente' : c.estado === 'equipe' ? `com ${semFict(c.com)}` : 'esperando uma pessoa'),
        c.motivo ? linha('Motivo', 'hand', N.MOTIVOS[c.motivo] || c.motivo) : null,
        linha('Origem', 'megaphone', c.origem || 'WhatsApp do escritório'),
        linha('Última', 'clock', c.ultima)),
      reguaAssistente(c), secaoFechamento(c));
    if (k) {
      p.append(el('section', { slot: 'panel-section' }, el('h3', { slot: 'panel-section-titulo', text: 'Caso' }),
        linha('Benefício', 'briefcase', nomeBeneficio(k.beneficio)),
        linha('Etapa', 'square-kanban', `${nomeEtapa(k.etapa)} · ${k.fase}`),
        linha('Próxima ação', 'clock', k.proxima_acao?.descricao ? `${k.proxima_acao.descricao} (${quando(k.proxima_acao.data)})` : '—'),
        k.prazo ? linha('Prazo', 'hourglass', selo(`${quando(k.prazo.data)}: ${k.prazo.descricao}`, k.prazo.nivel === 'urgente' ? 'urgente' : null)) : null,
        k.documentos_pendentes?.length ? linha('Faltam', 'files', k.documentos_pendentes.join('; ')) : null,
        k.documento_novo ? linha('Chegaram', 'file-plus', selo(`${k.documento_novo} documento${k.documento_novo > 1 ? 's' : ''} para organizar`, 'novo')) : null,
        el('a', { slot: 'button', 'data-variante': 'fantasma', href: `#/casos/${encodeURIComponent(k.id)}/documentos`, style: 'justify-self:start' }, icone('files'), 'Documentos do caso'),
        el('a', { slot: 'button', 'data-variante': 'contorno', href: `#/casos/${encodeURIComponent(k.id)}`, style: 'justify-self:start' }, icone('folder-open'), 'Abrir caso')),
      el('section', { slot: 'panel-section' }, el('h3', { slot: 'panel-section-titulo', text: 'Resumo' }),
        el('p', { class: 'peq', text: resumo(k) })));
    } else {
      p.append(el('section', { slot: 'panel-section' }, el('h3', { slot: 'panel-section-titulo', text: 'Caso' }),
        el('p', { class: 'peq suave', text: 'Ainda sem caso. Abra quando a consulta confirmar o benefício.' }),
        botao('Novo caso', { escrita: true, icone: 'plus', on: { click: () => novoCaso('contato', { contato: c }) } })));
    }
    // Abas do resumo do contato (itens 52 e 53, LíderHub: Contexto · Histórico · Log): Atendimento · Caso · Registro.
    const secoesP = [...p.children].filter((x) => x.matches('section'));
    const grupos = { atendimento: secoesP.slice(0, 3), caso: secoesP.slice(3) }; // Atendimento, régua e Fechamento (Lote 4)
    const registro = (c.mensagens || []).filter((m) => m.tipo === 'sistema' || m.tipo === 'nota');
    const abaP = ['atendimento', 'caso', 'registro'].includes(E.abaContato) ? E.abaContato : 'atendimento';
    const abasP = el('div', { slot: 'tabs', role: 'tablist', 'aria-label': 'Partes do resumo', style: 'position:static;padding:0 8px' }, [['atendimento', 'Atendimento'], ['caso', 'Caso'], ['registro', 'Registro']].map(([a, t]) =>
      el('button', { type: 'button', role: 'tab', 'aria-selected': String(a === abaP), on: { click: () => { E.abaContato = a; conteudo(rota()); } } }, t, a === 'registro' && registro.length ? el('span', {}, ' ', contagem(registro.length)) : null)));
    for (const [g, l] of Object.entries(grupos)) for (const x of l) x.hidden = g !== abaP;
    p.children[0].after(abasP);
    // Apagar a pedido da pessoa (LGPD; decisão do dono, 03/12/2026): só a advogada; o caso, se existe, fica.
    if (abaP === 'atendimento') p.append(el('section', { slot: 'panel-section' }, el('h3', { slot: 'panel-section-titulo', text: 'Privacidade' }),
      el('p', { class: 'peq suave', text: 'Se a pessoa pedir para apagar os dados, apague aqui: conversa, ficha e documentos recebidos.' }),
      botao('Apagar contato…', { escrita: true, advogada: true, variante: 'fantasma', icone: 'trash', on: { click: () => apagarContato(c, k) } })));
    if (abaP === 'registro') {
      p.append(el('section', { slot: 'panel-section' }, el('h3', { slot: 'panel-section-titulo', text: 'Registro do atendimento' }),
        !c.mensagens ? esqueleto('Lendo a conversa…', 3)
          : registro.length ? el('ol', { slot: 'timeline' }, [...registro].reverse().map((m) => el('li', { slot: 'timeline-item' }, el('span', { class: 'peq suave', text: m.hora }), el('b', { 'aria-hidden': 'true' }),
            el('div', {}, el('div', { class: 'linha' }, icone(m.tipo === 'nota' ? 'sticky-note' : 'info'), m.tipo === 'nota' ? 'Nota interna' : m.texto), m.tipo === 'nota' ? el('div', { class: 'peq suave', text: `${semFict(m.autor)}` }) : null))))
            : el('p', { class: 'peq suave', text: 'Sem passagens, notas nem eventos registrados nesta conversa.' })));
    }
    return p;
  }
  /**
   * Fechamento pela conversa (Lote 4 do plano dos dois WhatsApps): mudar a fase (equipe e advogada) e, só a advogada,
   * aprovar a proposta individual ou a mensagem do contrato. Duas etapas: o servidor mostra o texto e o hash; a
   * aprovação vai com esse hash. O serviço envia com a janela de 24 h aberta; o painel não envia.
   */
  function secaoFechamento(c) {
    const fase = () => {
      const sel = el('select', { required: true }, Object.entries(N.FASES_WA).map(([v, n]) => el('option', { value: v, selected: v === c.fase || null }, n)));
      dialogo({ titulo: 'Mudar a fase da conversa', descricao: 'A fase muda o que a assistente faz (por exemplo, "cliente": conta o andamento pelo caso). Fica registrado quem mudou.',
        campos: [campo('Fase', sel)], confirmar: 'Mudar fase',
        comando: () => `adv whatsapp fase --contato ${c.id} --fase ${sel.value} --por "<seu nome>"`,
        pedido: () => ({ acao: 'whatsapp_fase', contato: c.id, fase: sel.value }) });
    };
    const aprovar = (tipo) => {
      const nome = tipo === 'proposta' ? 'proposta' : 'mensagem do contrato';
      const ta = el('textarea', { required: true, rows: 9, maxlength: 4000, placeholder: tipo === 'proposta' ? 'Honorários e condições, como o cliente vai ler.' : 'Ex.: o contrato chegou no link de assinatura; confira os dados e assine pelo celular.' });
      dialogo({ titulo: tipo === 'proposta' ? 'Proposta para esta pessoa' : 'Mensagem do contrato', rascunho: `aprovar:${tipo}:${c.id}`,
        descricao: `A assistente repete a ${nome} sem mudar uma palavra. Sem promessa de resultado nem de prazo (o adv recusa).`,
        campos: [campo('Texto', ta)], confirmar: 'Conferir…',
        comando: () => `adv whatsapp aprovar --contato ${c.id} --${tipo} - --por "<seu nome>"`,
        pedido: () => ({ acao: 'whatsapp_aprovar', contato: c.id, tipo, texto: ta.value, previa: true }),
        depois: (r) => {
          const pr = r?.resultado;
          if (!pr?.previa) return;
          dialogo({ titulo: `Aprovar a ${nome}?`, confirmar: 'Aprovar e pôr na fila',
            descricao: 'É este texto, exatamente, que vai ao cliente quando a janela de 24 h estiver aberta. Mudou alguma coisa? Cancele e escreva de novo.',
            campos: [el('pre', { class: 'peq', style: 'white-space:pre-wrap;max-height:40vh;overflow:auto', text: pr.texto }), el('p', { class: 'peq suave', text: `SHA-256 ${pr.sha256.slice(0, 12)}…` })],
            comando: () => `adv whatsapp aprovar --contato ${c.id} --${tipo} - --hash ${pr.sha256} --por "<seu nome>"`,
            pedido: () => ({ acao: 'whatsapp_aprovar', contato: c.id, tipo, texto: pr.texto, hash: pr.sha256 }) });
        } });
    };
    return el('section', { slot: 'panel-section' }, el('h3', { slot: 'panel-section-titulo', text: 'Fechamento' }),
      c.motivo === 'preparar_contrato' ? el('p', { class: 'peq', 'data-estado': 'pendente', text: 'Aceitou a proposta e mandou os dados: preparar o contrato (pacote na ficha do caso).' }) : null,
      el('div', { class: 'linha', style: 'flex-wrap:wrap;gap:6px' },
        botao('Mudar fase…', { escrita: true, variante: 'contorno', icone: 'milestone', on: { click: fase } }),
        botao('Proposta…', { escrita: true, advogada: true, variante: 'contorno', icone: 'file-pen-line', on: { click: () => aprovar('proposta') } }),
        botao('Mensagem do contrato…', { escrita: true, advogada: true, variante: 'contorno', icone: 'stamp', on: { click: () => aprovar('contrato') } })));
  }
  /**
   * Apagar um contato a pedido (referencias/whatsapp.md, "Apagar um contato"): primeiro a prévia do que sai (o adv conta),
   * depois a palavra APAGAR digitada. Não há desfazer; o caso, se existe, fica com uma anotação.
   */
  async function apagarContato(c, k) {
    if (!MODO_API) return fazer(`adv whatsapp apagar --contato ${c.id} --confirmar --por "<seu nome>"`);
    let pr;
    try { pr = (await api('/api/acao', { method: 'POST', headers: { 'Content-Type': 'application/json', 'X-CSRF': SESSAO?.csrf || '', 'Idempotency-Key': chaveNova() }, body: JSON.stringify({ acao: 'contato_apagar', contato: c.id, previa: true }) })).resultado; }
    catch (e) { avisar(`Não consegui ler o contato: ${e.message}`, null, null, true); return; }
    const conf = el('input', { required: true, pattern: '[Aa][Pp][Aa][Gg][Aa][Rr]', autocomplete: 'off', placeholder: 'APAGAR', 'aria-describedby': 'apagar-ajuda' });
    const n = (x, um, varios) => `${x} ${x === 1 ? um : varios}`;
    dialogo({
      titulo: `Apagar ${semFict(c.nome) || 'o contato'}?`, perigo: true, confirmar: 'Apagar de vez',
      descricao: 'Use quando a pessoa pedir para apagar os dados dela (LGPD). Não tem desfazer.',
      campos: [
        el('ul', { class: 'peq', style: 'display:grid;gap:4px;padding-left:18px;list-style:disc' },
          el('li', { text: `${n(pr.mensagens, 'mensagem', 'mensagens')} da conversa e a ficha do atendimento` }),
          el('li', { text: `${n(pr.documentos, 'documento recebido', 'documentos recebidos')} antes de existir caso` }),
          pr.envios_pendentes ? el('li', { text: `${n(pr.envios_pendentes, 'mensagem na fila', 'mensagens na fila')} de envio (não sai mais)` }) : null,
          pr.na_fila ? el('li', { text: 'a entrada na fila de atendimento' }) : null),
        pr.caso_mantido ? el('p', { class: 'peq', 'data-estado': 'pendente', text: `O caso ${k ? semFict(k.apelido) : ''} fica: a guarda do caso é obrigação do escritório. Ele ganha uma anotação do pedido.` }) : null,
        el('p', { class: 'peq suave', text: 'Depois, apague também a conversa no aplicativo do WhatsApp do escritório: o painel não mexe no celular.' }),
        campo('Para confirmar, digite APAGAR', conf),
        el('span', { id: 'apagar-ajuda', class: 'sr', text: 'Digite a palavra APAGAR para liberar o botão.' })],
      comando: () => `adv whatsapp apagar --contato ${c.id} --confirmar --por "<seu nome>"`,
      pedido: () => ({ acao: 'contato_apagar', contato: c.id, confirmacao: conf.value }),
    });
  }
  function resumo(k) {
    const partes = [`${nomeBeneficio(k.beneficio)}, fase ${k.fase}, etapa ${nomeEtapa(k.etapa).toLowerCase()}.`];
    if (k.prazo) partes.push(`Prazo: ${k.prazo.descricao}, ${quando(k.prazo.data)}${k.prazo.conferido ? '' : ' (estimativa, conferir)'}.`);
    if (k.documentos_pendentes?.length) partes.push(`Faltam: ${k.documentos_pendentes.join('; ')}.`);
    if (k.proxima_acao?.descricao) partes.push(`Próximo passo: ${k.proxima_acao.descricao}.`);
    return partes.join(' ');
  }

  /**
   * Resumo e "O que o adv conferiu" em tópicos (pedido do dono, 03/12/2026: o parágrafo era difícil de ler). Cada tópico
   * é uma linha curta; o que tem detalhe abre (details/summary, teclado e leitor de tela de graça).
   */
  // Os abertos ficam guardados (caso + tópico): a releitura de 30 s redesenha a tela e não pode fechar o que a pessoa abriu.
  const TOPICOS_ABERTOS = new Set();
  function topico(ic, titulo, detalhes, estado, chave) {
    const itens = [].concat(detalhes || []).filter(Boolean);
    const cab = [icone(ic), el('span', { slot: 'topico-titulo', text: titulo }), itens.length ? icone('chevron-down') : null];
    if (!itens.length) return el('li', { slot: 'topico', 'data-estado': estado || null }, el('div', { slot: 'topico-linha' }, ...cab));
    const det = el('details', { open: Boolean(chave && TOPICOS_ABERTOS.has(chave)) }, el('summary', {}, ...cab), el('ul', { slot: 'topico-detalhes' }, itens.map((t) => el('li', {}, t))));
    if (chave) det.addEventListener('toggle', () => { if (det.open) TOPICOS_ABERTOS.add(chave); else TOPICOS_ABERTOS.delete(chave); });
    return el('li', { slot: 'topico', 'data-estado': estado || null }, det);
  }
  const listaDeTopicos = (topicos) => el('ul', { slot: 'topicos' }, topicos.filter(Boolean));
  /** O Resumo não repete os cartões de cima (auditoria de UX, 04/12/2026): prazo, documentos e próxima ação ficam só neles. */
  function topicosDoResumo(k, semRepetir) {
    const docs = k.documentos_pendentes || [];
    return [
      topico('briefcase', `${nomeBeneficio(k.beneficio)}, fase ${k.fase}`, [
        `Benefício: ${nomeBeneficio(k.beneficio)}.`, `Fase: ${k.fase === 'judicial' ? 'judicial (processo na Justiça)' : 'administrativa (no INSS)'}.`,
        k.contrato?.situacao ? `Contrato: ${String(k.contrato.situacao).toLowerCase()}.` : null], null, `${k.id}|beneficio`),
      topico('kanban', `Etapa: ${nomeEtapa(k.etapa)}`, k.etapa === 'encerrado' ? null : [
        `Há ${k.parado_dias || 0} dia${k.parado_dias === 1 ? '' : 's'} nesta etapa${k.meta != null ? `, meta de ${k.meta} dias` : ''}.`,
        acimaDaMeta(k) ? 'Acima da meta: vale ver o que segura o caso.' : null], acimaDaMeta(k) ? 'pendente' : null, `${k.id}|etapa`),
      k.prazo && !semRepetir ? topico('hourglass', `Prazo ${quando(k.prazo.data)}: ${k.prazo.descricao}`, [
        `Data: ${curta(k.prazo.data)}.`,
        k.prazo.conferido ? 'Conferido por uma pessoa.' : 'Estimativa do adv prazo: confira feriado local e portaria de suspensão antes de contar com esta data.'],
        k.prazo.nivel === 'urgente' ? 'urgente' : !k.prazo.conferido ? 'pendente' : null, `${k.id}|prazo`) : null,
      docs.length && !semRepetir ? topico('files', docs.length > 1 ? `Faltam ${docs.length} documentos` : 'Falta 1 documento', docs.map((d) => `${d}.`), 'pendente', `${k.id}|documentos`) : null,
      semRepetir ? null : k.proxima_acao?.descricao ? topico('clock', `Próximo passo: ${k.proxima_acao.descricao}`, [
        k.proxima_acao.data ? `Quando: ${quando(k.proxima_acao.data)} (${curta(k.proxima_acao.data)}).` : null,
        k.proxima_acao.responsavel ? `Quem: ${semFict(k.proxima_acao.responsavel)}.` : null], acaoVencida(k) ? 'urgente' : null, `${k.id}|proximo`) : topico('circle-dashed', 'Sem próximo passo definido', null, 'pendente'),
    ];
  }
  /** Erro ou aviso do adv ("rótulo: a; b; c") vira tópico com o rótulo e, ao abrir, um item por parte. */
  function topicoConferencia(texto, erro, caso) {
    const t = String(texto || '');
    const i = t.indexOf(':');
    const rotulo = i > 0 && i < 60 ? t.slice(0, i) : null;
    const partes = rotulo ? t.slice(i + 1).split(/;\s*/).map((x) => x.trim()).filter(Boolean) : [];
    const titulo = rotulo ? `${rotulo.charAt(0).toUpperCase()}${rotulo.slice(1)}${partes.length > 1 ? ` (${partes.length})` : ''}` : t;
    return topico(erro ? 'triangle-exclamation-point' : 'info', titulo, partes.length ? partes : null, erro ? 'urgente' : null, `${caso}|conferiu|${rotulo || t}`);
  }

  /**
   * Aba Arquivos (pedido do dono, 03/12/2026): o que a equipe escreveu em adv/, para ler sem sair do painel. Só leitura e
   * só a lista fechada do adv (adv caso arquivos / adv caso ler): .md, .json e .txt de adv/, adv/pecas/ e adv/contratos/;
   * nunca documentos/ (originais do cliente) nem caso.json. O arquivo aberto e o texto lido ficam guardados por caso:
   * a releitura de 30 s redesenha a aba sem fechar o que a pessoa está lendo.
   */
  const ARQ_ABERTO = new Map(); // caso → { arquivo, visao }
  const ARQ_LIDO = new Map();   // `${caso}|${arquivo}|${sha}` → resposta do servidor
  const NOME_AGENTE_ARQ = (a) => nomeAgente(a);
  const quandoArq = (iso) => (iso ? new Date(iso).toLocaleString('pt-BR', { day: '2-digit', month: '2-digit', year: '2-digit', hour: '2-digit', minute: '2-digit' }) : '');
  const tamanhoArq = (b) => (b >= 1024 * 1024 ? `${(b / 1048576).toFixed(1).replace('.', ',')} MB` : b >= 1024 ? `${Math.ceil(b / 1024)} KB` : `${b} bytes`);
  const iconeArq = (a) => (a.endsWith('.json') ? 'braces' : a.endsWith('.txt') ? 'file-text' : a.startsWith('adv/pecas/') ? 'gavel' : a.startsWith('adv/contratos/') ? 'signature' : 'file-text');
  const nomeArq = (a) => a.replace(/^adv\//, '');
  function abrirArquivoDoCaso(k, arquivo) { ARQ_ABERTO.set(k.id, { arquivo, visao: 'legivel' }); ir(`casos/${encodeURIComponent(k.id)}/arquivos`); if (rota()[2] === 'arquivos') conteudo(rota()); }
  function arquivosDoCaso(k, x) {
    if (!MODO_API) return vazio('No protótipo não há arquivos.', null, 'no servidor, o que a equipe escreveu em adv/ do caso (triagem, cálculo, estratégia, pesquisa, peças, revisão…), para ler sem sair do painel.');
    const aberto = ARQ_ABERTO.get(k.id);
    if (aberto) return leitorDeArquivo(k, x, aberto);
    const grupos = x?.arquivos || [];
    if (!grupos.length) return vazio('Nenhum arquivo de trabalho ainda.', pedirALia(`O que a equipe já produziu no caso ${k.id} e o que falta?`, botao('Pedir à equipe…', { variante: 'contorno', icone: 'users', on: { click: () => pedirEquipe(k, 'caso-completo') } })),
      'o que a equipe escreve em adv/ do caso: triagem, cálculo, estratégia, pesquisa, peças, revisão. Os documentos do cliente ficam na aba Documentos.');
    return el('div', { slot: 'arquivos-caso' },
      el('p', { class: 'peq suave', text: 'O que a equipe escreveu em adv/ deste caso, pela frente que produz cada arquivo. Só leitura: para mudar, peça à equipe. Os documentos do cliente ficam na aba Documentos.' }),
      grupos.map((g) => el('section', { slot: 'arquivos-grupo', 'aria-label': g.grupo },
        el('h3', { text: g.grupo }),
        el('ul', {}, g.arquivos.map((a) => el('li', {},
          el('button', { type: 'button', slot: 'arquivo-linha', on: { click: () => abrirArquivoDoCaso(k, a.arquivo) } },
            icone(iconeArq(a.arquivo)),
            el('span', { slot: 'arquivo-nome' }, el('span', { class: 'mono', text: nomeArq(a.arquivo) }),
              el('span', { class: 'peq suave', text: [a.agentes.length ? a.agentes.map(NOME_AGENTE_ARQ).join(', ') : null, quandoArq(a.alterado_em), tamanhoArq(a.bytes)].filter(Boolean).join(' · ') })),
            a.aprovado ? selo('Aprovado', 'assinado', 'stamp') : null,
            icone('chevron-right')))))))); 
  }
  function leitorDeArquivo(k, x, aberto) {
    const meta = (x?.arquivos || []).flatMap((g) => g.arquivos).find((a) => a.arquivo === aberto.arquivo);
    const voltar = botao('Arquivos', { variante: 'fantasma', icone: 'arrow-left', on: { click: () => { ARQ_ABERTO.delete(k.id); conteudo(rota()); } } });
    if (!meta) { ARQ_ABERTO.delete(k.id); return el('div', { slot: 'arquivo-leitor' }, voltar, vazio('Este arquivo não está mais no caso.')); }
    const chave = `${k.id}|${meta.arquivo}|${meta.sha256}`;
    const lido = ARQ_LIDO.get(chave);
    if (!lido) carregar(`arquivo:${chave}`, `/api/caso/arquivo?caso=${encodeURIComponent(k.id)}&arquivo=${encodeURIComponent(meta.arquivo)}`, (r) => { ARQ_LIDO.set(chave, r); });
    const ehJson = meta.arquivo.endsWith('.json');
    const trocaVisao = ehJson && lido?.dados != null ? el('div', { slot: 'toggle-group', role: 'group', 'aria-label': 'Como mostrar' },
      [['legivel', 'Legível'], ['original', 'Original']].map(([v, t]) => el('button', { type: 'button', 'aria-pressed': String((aberto.visao || 'legivel') === v), on: { click: () => { aberto.visao = v; conteudo(rota()); } } }, t))) : null;
    const corpo = !lido ? esqueleto('Lendo o arquivo…', 8)
      : ehJson && lido.dados != null && aberto.visao !== 'original' ? el('div', { slot: 'arquivo-json' }, jsonLegivel(lido.dados, 0))
        : meta.arquivo.endsWith('.md') ? markdownLia(lido.texto) : el('pre', { slot: 'arquivo-texto' }, lido.texto);
    return el('div', { slot: 'arquivo-leitor' },
      el('div', { slot: 'arquivo-barra' }, voltar,
        el('div', { slot: 'arquivo-titulo' }, icone(iconeArq(meta.arquivo)), el('strong', { class: 'mono', text: nomeArq(meta.arquivo) }), meta.aprovado ? selo(`Aprovado · ${meta.aprovado.tipo}`, 'assinado', 'stamp') : null),
        el('div', { class: 'linha' }, trocaVisao, lido && meta.arquivo.endsWith('.md') ? botao('Imprimir', { variante: 'fantasma', icone: 'printer', on: { click: () => imprimirFolha(markdownLia(lido.texto), { timbrado: /^adv\/(pecas|contratos)\//.test(meta.arquivo), titulo: nomeArq(meta.arquivo).replace(/\.md$/, '') }) } }) : null, lido ? botao('Copiar', { variante: 'fantasma', icone: 'copy', on: { click: () => copiar(lido.texto, 'Texto copiado.') } }) : null)),
      el('p', { class: 'peq suave', slot: 'arquivo-meta', title: `Impressão digital (SHA-256): ${meta.sha256}` }, [meta.agentes.length ? `Frente ${(x.arquivos.find((g) => g.arquivos.includes(meta)) || {}).grupo} · ${meta.agentes.map(NOME_AGENTE_ARQ).join(', ')}` : null,
        `alterado ${quandoArq(meta.alterado_em)}`, tamanhoArq(meta.bytes),
        meta.aprovado ? `aprovado por ${semFict(meta.aprovado.por)}${meta.aprovado.em ? ` em ${dataBR(String(meta.aprovado.em).slice(0, 10))}` : ''}` : 'não aprovado (ou mudou depois da aprovação)'].filter(Boolean).join(' · ')),
      lido?.cortado ? el('p', { slot: 'settings-nota' }, icone('scissors'), 'O arquivo passa de 512 KB: aqui aparece só o começo. O inteiro está na pasta do caso.') : null,
      el('div', { slot: 'arquivo-conteudo' }, corpo));
  }
  /** JSON em forma legível: chave em português corrido, tabela para lista de registros, lista para lista simples. */
  const rotuloJson = (k) => { const t = String(k).replace(/_/g, ' '); return t.charAt(0).toUpperCase() + t.slice(1); };
  function valorJson(v) {
    if (v == null || v === '') return el('span', { class: 'suave', text: '—' });
    if (typeof v === 'boolean') return document.createTextNode(v ? 'Sim' : 'Não');
    if (typeof v === 'number') return document.createTextNode(Number.isInteger(v) ? v.toLocaleString('pt-BR') : v.toLocaleString('pt-BR', { maximumFractionDigits: 4 }));
    const t = String(v);
    return document.createTextNode(/^\d{4}-\d{2}-\d{2}$/.test(t) ? t.split('-').reverse().join('/') : t);
  }
  function jsonLegivel(v, nivel) {
    if (v == null || typeof v !== 'object') return el('span', {}, valorJson(v));
    if (nivel > 5) return el('code', { text: JSON.stringify(v).slice(0, 300) });
    if (Array.isArray(v)) {
      if (!v.length) return el('span', { class: 'suave', text: 'nenhum' });
      const registros = v.every((x) => x && typeof x === 'object' && !Array.isArray(x));
      if (registros) {
        const cols = [...new Set(v.flatMap((x) => Object.keys(x)))].slice(0, 10);
        const simples = cols.every((c) => v.every((x) => x[c] == null || typeof x[c] !== 'object'));
        if (simples) return el('div', { slot: 'record-table-frame' }, el('table', { slot: 'record-table' },
          el('thead', {}, el('tr', {}, cols.map((c) => el('th', { scope: 'col', text: rotuloJson(c) })))),
          el('tbody', {}, v.slice(0, 300).map((x) => el('tr', {}, cols.map((c) => el('td', {}, valorJson(x[c]))))))),
          v.length > 300 ? el('p', { class: 'peq suave', text: `Mostrando 300 de ${v.length}. Use Original para ver tudo.` }) : null);
        return el('ol', { slot: 'json-lista' }, v.slice(0, 100).map((x) => el('li', {}, jsonLegivel(x, nivel + 1))));
      }
      return el('ul', { slot: 'json-lista' }, v.slice(0, 300).map((x) => el('li', {}, jsonLegivel(x, nivel + 1))));
    }
    return el('dl', { slot: 'json-campos' }, Object.entries(v).flatMap(([c, x]) => {
      const composto = x && typeof x === 'object' && (Array.isArray(x) ? x.length : Object.keys(x).length);
      return [el('dt', { text: rotuloJson(c) }), el('dd', {}, composto && nivel >= 1 ? el('details', {}, el('summary', { text: Array.isArray(x) ? `${x.length} ${x.length === 1 ? 'item' : 'itens'}` : `${Object.keys(x).length} campos` }), jsonLegivel(x, nivel + 1)) : jsonLegivel(x, nivel + 1))];
    }));
  }

