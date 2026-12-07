  // ---------- filtros na URL (item 119; LíderHub: ?situacao=drafts) ----------
  function lerDaUrl() {
    const i = location.hash.indexOf('?');
    if (i < 0) return;
    const q = new URLSearchParams(location.hash.slice(i + 1));
    if (['kanban', 'lista', 'relatorio'].includes(q.get('v'))) E.visao = q.get('v');
    for (const [p, ch] of Object.entries(URL_ESTADO)) E[ch] = q.has(p) ? decFiltros(q.get(p)) : {};
    // Item 232: a Agenda guarda na URL a visão, o período, de quem e o item aberto (voltar e compartilhar o recorte).
    if (location.hash.startsWith('#/prazos/agenda')) {
      E.agendaVisao = ['semana', 'mes'].includes(q.get('visao')) ? q.get('visao') : 'lista';
      E.agendaRef = /^\d{4}-\d{2}-\d{2}$/.test(q.get('de') || '') ? q.get('de') : null;
      E.pessoaAgenda = q.has('quem') ? (q.get('quem') === 'todos' ? '' : q.get('quem')) : undefined;
      E.agendaItem = q.get('item') || null;
    }
  }
  function gravarNaUrl(r) {
    const q = new URLSearchParams();
    const funil = (r[0] === 'escritorio' && r[1] === 'funil') || r[0] === 'casos';
    if (funil) { if (E.visao !== 'kanban') q.set('v', E.visao); if (codFiltros(E.filtros)) q.set('f', codFiltros(E.filtros)); }
    if (r[0] === 'prazos' && r[1] === 'intimacoes' && codFiltros(E.filtrosInt)) q.set('fi', codFiltros(E.filtrosInt));
    if (r[0] === 'aprovacoes' && codFiltros(E.filtrosAprov)) q.set('fa', codFiltros(E.filtrosAprov));
    if (r[0] === 'prazos' && r[1] === 'agenda') {
      if (E.agendaVisao && E.agendaVisao !== 'lista') q.set('visao', E.agendaVisao);
      if (E.agendaVisao && E.agendaVisao !== 'lista' && E.agendaRef && E.agendaRef !== HOJE) q.set('de', E.agendaRef);
      if (E.pessoaAgenda !== undefined && E.pessoaAgenda !== pessoaPadraoAgenda()) q.set('quem', E.pessoaAgenda || 'todos');
      if (E.agendaItem) q.set('item', E.agendaItem);
    }
    if (r[0] === 'marketing') { const antes = qMkt(); for (const k of ['passo', 'situacao']) if (antes.get(k)) q.set(k, antes.get(k)); }
    // 0.143.0: parâmetros que a própria tela lê (aba de Ajustes, período do Uso de IA, contrato aberto, vista) ficam.
    { const antes = new URLSearchParams(location.hash.split('?')[1] || ''); for (const k of ['aba', 'periodo', 'id', 'vista', 'ver']) if (antes.get(k) && !q.has(k)) q.set(k, antes.get(k)); }
    const base = location.hash.split('?')[0] || '#/';
    const novo = q.toString() ? `${base}?${q}` : base;
    if (novo !== (location.hash || '#/')) { history.replaceState(null, '', novo); rotaAtual = location.hash; }
  }
  function filtroCasos(r) {
    if (r[1] === 'beneficio') return { titulo: nomeBeneficio(r[2]), fixo: (c) => c.beneficio === r[2], visao: 'lista' };
    if (r[1] === 'urgentes') return { titulo: 'Casos urgentes', fixo: (c) => estadoCaso(c) === 'urgente', visao: 'lista' };
    if (r[1] === 'parados') return { titulo: 'Acima da meta da etapa', fixo: acimaDaMeta, visao: 'lista' };
    if (r[1] === 'sem-acao') return { titulo: 'Sem próxima ação', fixo: (c) => c.etapa !== 'encerrado' && !c.proxima_acao?.descricao, visao: 'lista' };
    if (r[1] === 'aguarda') return { titulo: aguardandoQuem(), fixo: (c) => atencao(c)?.ordem === 2, visao: 'lista' };
    if (r[1] === 'encerrados') return { titulo: 'Encerrados', fixo: (c) => c.etapa === 'encerrado', visao: 'lista' };
    return { titulo: 'Casos ativos', fixo: (c) => c.etapa !== 'encerrado', visao: 'lista' };
  }
  /**
   * Caso que não está no painel (link de aviso antigo, caso arquivado ou excluído). Auditoria de 05/12/2026: antes caía
   * na lista de casos ativos sem dizer nada.
   */
  function telaCasoNaoEncontrado(id) {
    const arquivado = (D.arquivados || []).find((a) => a.id === id);
    return [
      el('div', { slot: 'toolbar' }, el('h1', { text: arquivado ? 'Caso arquivado' : 'Caso não encontrado' })),
      arquivado
        ? vazio(`${semFict(arquivado.apelido)} está arquivado: saiu do funil e fica na lista de arquivados.`, el('a', { slot: 'button', 'data-variante': 'contorno', href: '#/casos/arquivados' }, icone('archive'), 'Ver os arquivados'))
        : vazio(`Não há caso ${id} no painel. Ele pode ter sido excluído (veja a Lixeira) ou o link é antigo.`, el('a', { slot: 'button', 'data-variante': 'contorno', href: '#/casos/todos' }, icone('list'), 'Ver os casos ativos')),
    ];
  }

  /** Esqueleto de carregamento (LíderHub: skeleton): linhas cinzas que pulsam enquanto o adv lê. */
  const esqueleto = (rotulo = 'Lendo…', linhas = 4) => el('div', { slot: 'skeleton', role: 'status', 'aria-label': rotulo }, Array.from({ length: linhas }, (_, i) => el('i', { style: `width:${[92, 76, 88, 60, 82][i % 5]}%` })), el('span', { class: 'sr', text: rotulo }));
  function ajustarColunas(raiz, tela) {
    const tabelas = [...raiz.querySelectorAll('table[data-slot="record-table"]:not([data-lista-casos]):not([data-ajustavel])')]
      .filter((t) => !t.closest('[data-slot="arquivo-conteudo"], [data-slot="lia-md"]'));
    tabelas.forEach((t, i) => {
      const ths = [...(t.tHead?.rows[0]?.cells || [])];
      if (ths.length < 3) return;
      t.dataset.ajustavel = '';
      // O quadro em volta recebe a moldura (estilo.css) e, quando a tabela passa da largura, rola arrastando com o mouse.
      const quadro = t.parentElement?.dataset.slot === 'record-table-frame' ? t.parentElement : null;
      if (quadro && !quadro._rolagem) { quadro._rolagem = true; quadro.tabIndex = 0; quadro.setAttribute('aria-label', quadro.getAttribute('aria-label') || 'Tabela rolável'); arrastarParaRolar(quadro); marcarRolagem(quadro); }
      const nomes = ths.map((th) => th.textContent.trim());
      const chave = `adv-colunas-tabela:${D.usuario?.login || 'demo'}:${tela}:${i}:${nomes.join('|')}`;
      const ler = () => { try { const l = JSON.parse(localStorage.getItem(chave)); return Array.isArray(l) && l.length === ths.length ? l : null; } catch { return null; } };
      const aplicar = (l) => {
        if (!l) { delete t.dataset.largurasFixas; t.style.removeProperty('--largura-tabela'); for (const th of ths) th.style.removeProperty('width'); return; }
        ths.forEach((th, j) => { th.style.width = `${l[j]}px`; });
        t.style.setProperty('--largura-tabela', `${l.reduce((a, b) => a + b, 0)}px`);
        t.dataset.largurasFixas = '';
        quadro?.dispatchEvent(new Event('scroll')); // a tabela mudou de largura: remede se há colunas escondidas
      };
      aplicar(ler());
      ths.forEach((th, j) => {
        if (!nomes[j] || th.querySelector('input')) return; // seleção e coluna de menu sem nome ficam como estão
        const alca = el('span', { slot: 'record-table-resize-handle', role: 'separator', 'aria-orientation': 'vertical', 'aria-label': `Redimensionar coluna ${nomes[j]}`,
          'aria-valuemin': String(LARGURA_MIN), 'aria-valuemax': String(LARGURA_MAX), 'aria-valuenow': String(ler()?.[j] || Math.round(th.getBoundingClientRect().width) || 160), tabindex: '0', title: 'Arraste para ajustar a largura. Clique duas vezes para voltar ao automático.' });
        alca.addEventListener('focus', () => alca.setAttribute('aria-valuenow', String(Math.round(th.getBoundingClientRect().width) || 160)));
        const medidas = () => ler() || ths.map((h) => Math.round(h.getBoundingClientRect().width));
        const limitar = (w) => Math.max(LARGURA_MIN, Math.min(LARGURA_MAX, Math.round(w)));
        const guardar = (l) => { try { localStorage.setItem(chave, JSON.stringify(l)); } catch { /* só nesta aba */ } aplicar(l); alca.setAttribute('aria-valuenow', String(l[j])); };
        alca.addEventListener('click', (e) => e.stopPropagation());
        alca.addEventListener('pointerdown', (e) => {
          e.preventDefault(); e.stopPropagation(); alca.setPointerCapture(e.pointerId);
          const l = medidas(); const x0 = e.clientX; const w0 = l[j];
          t.dataset.redimensionando = '';
          const mover = (ev) => { l[j] = limitar(w0 + ev.clientX - x0); aplicar(l); };
          const soltar = () => { alca.removeEventListener('pointermove', mover); alca.removeEventListener('pointerup', soltar); alca.removeEventListener('pointercancel', soltar); delete t.dataset.redimensionando; guardar(l); };
          alca.addEventListener('pointermove', mover); alca.addEventListener('pointerup', soltar); alca.addEventListener('pointercancel', soltar);
        });
        alca.addEventListener('keydown', (e) => {
          if (e.key !== 'ArrowLeft' && e.key !== 'ArrowRight') return;
          e.preventDefault(); const l = medidas(); l[j] = limitar(l[j] + (e.key === 'ArrowRight' ? 16 : -16)); guardar(l);
        });
        alca.addEventListener('dblclick', (e) => {
          e.stopPropagation();
          try { localStorage.removeItem(chave); } catch { /* nada */ }
          aplicar(null); avisar('As colunas desta tabela voltaram à largura automática.');
        });
        alca.addEventListener('focus', () => alca.setAttribute('aria-valuenow', String(Math.round(th.getBoundingClientRect().width))));
        th.append(alca);
      });
    });
  }
  function rotularCartoes(raiz = document) {
    for (const t of raiz.querySelectorAll('table[data-cartoes]')) {
      const nomes = [...t.querySelectorAll('thead th')].map((th) => th.textContent.trim());
      for (const tr of t.querySelectorAll('tbody tr')) [...tr.children].forEach((td, i) => {
        if (!nomes[i] || td.dataset.rotulo) return;
        td.dataset.rotulo = nomes[i];
        if (['—', '–', ''].includes(td.textContent.trim()) && !td.querySelector('input, button, select')) td.dataset.semValor = '';
        // A primeira coluna de texto (Caso, Contato, Nome…) vira o título do cartão, sem rótulo ao lado (auditoria de 03/12/2026).
        if (nomes.findIndex(Boolean) === i) td.dataset.titulo = '';
        // vários pedaços (hora · texto) viram um bloco só, para o rótulo ficar ao lado de tudo
        if (td.childNodes.length > 1) td.replaceChildren(el('span', { slot: 'celula-valor' }, ...td.childNodes));
      });
    }
  }
  /**
   * Item 190 (LíderHub: vazio com "Criar com o assistente — Recomendado" e "Criar manualmente"): a Lia vem primeiro,
   * com a pergunta já escrita na caixa (a pessoa confere e envia); a ação manual fica ao lado.
   */
  function pedirALia(pergunta, manual) {
    const bt = botao('Pedir à Lia', { variante: 'primario', icone: 'sparkles', on: { click: () => { abrirLia(); setTimeout(() => { if (!LIA.caixa) return; LIA.caixa.value = pergunta; LIA.caixa.dispatchEvent(new Event('input')); LIA.caixa.focus(); }, 50); } } });
    return el('div', { slot: 'acao-recomendada' }, el('span', { class: 'linha', style: 'gap:6px' }, bt, selo('Recomendado', 'novo', 'sparkles')), manual || null);
  }
  /**
   * Lista vazia com a forma (item 276, como no LíderHub): o cabeçalho fica, três linhas esmaecidas mostram como os
   * itens vão aparecer e o texto diz de onde eles vêm. As linhas são só desenho (`aria-hidden`).
   */
  function vazioComPrevia(colunas, texto, acao, explica) {
    const fantasma = () => el('tr', { 'data-fantasma': '', 'aria-hidden': 'true' }, colunas.map((_, i) => el('td', {}, el('span', { slot: 'fantasma-barra', style: `width:${[70, 45, 85, 55, 35, 60][i % 6]}%` }))));
    return el('div', { slot: 'vazio-previa' },
      el('div', { slot: 'record-table-frame' }, el('table', { slot: 'record-table' },
        el('thead', {}, el('tr', {}, colunas.map((t) => el('th', { scope: 'col' }, t || el('span', { class: 'sr', text: 'Ações' }))))),
        el('tbody', {}, fantasma(), fantasma(), fantasma()))),
      vazio(texto, acao, explica));
  }
  function vazio(texto, acao, explica) {
    return el('div', { slot: 'empty-state' },
      el('span', { slot: 'empty-icone', 'aria-hidden': 'true' }, icone('inbox')),
      el('p', { text: texto }), explica ? el('p', { slot: 'empty-explica' }, el('strong', { text: 'O que aparece aqui: ' }), explica) : null, acao || null);
  }
  /**
   * Endereço que o painel não conhece (favorito, aviso ou link antigo): diz que não existe e leva ao Hoje.
   * Auditoria de 05/12/2026: antes mostrava o texto do protótipo ("Esta tela entra na fase 1…").
   */
  function telaNaoEncontrada() {
    const endereco = location.hash.split('?')[0] || '#/';
    return [
      el('div', { slot: 'toolbar' }, el('h1', { text: 'Página não encontrada' })),
      vazio(`O endereço ${endereco} não existe no painel. Pode ser de um favorito ou de um aviso antigo.`, el('a', { slot: 'button', 'data-variante': 'contorno', href: '#/escritorio/hoje' }, icone('sun'), 'Ir para o Hoje')),
    ];
  }

