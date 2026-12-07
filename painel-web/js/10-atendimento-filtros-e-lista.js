  // ---------- T2: atendimento ----------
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
