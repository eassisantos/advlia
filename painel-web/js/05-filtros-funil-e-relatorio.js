  // ---------- filtros na URL (item 119; LíderHub: ?situacao=drafts) ----------
  /** Visão e filtros vão para a URL (#/…?v=lista&f=etapa:triagem): recarregar e voltar no navegador mantêm. */
  const URL_ESTADO = { f: 'filtros', fi: 'filtrosInt', fa: 'filtrosAprov' };
  const codFiltros = (f) => Object.entries(f || {}).filter(([, v]) => v?.length).map(([k, v]) => `${k}:${v.map((x) => x || '~').join(',')}`).join(';');
  const decFiltros = (s) => Object.fromEntries((s || '').split(';').filter(Boolean).map((p) => { const i = p.indexOf(':'); return [p.slice(0, i), p.slice(i + 1).split(',').filter(Boolean).map((x) => (x === '~' ? '' : x))]; }).filter(([k, v]) => k && v.length));
  function lerDaUrl() {
    const i = location.hash.indexOf('?');
    if (i < 0) return;
    const q = new URLSearchParams(location.hash.slice(i + 1));
    if (['kanban', 'lista', 'relatorio'].includes(q.get('v'))) E.visao = q.get('v');
    for (const [p, ch] of Object.entries(URL_ESTADO)) E[ch] = q.has(p) ? decFiltros(q.get(p)) : {};
  }
  function gravarNaUrl(r) {
    const q = new URLSearchParams();
    const funil = (r[0] === 'escritorio' && r[1] === 'funil') || r[0] === 'casos';
    if (funil) { if (E.visao !== 'kanban') q.set('v', E.visao); if (codFiltros(E.filtros)) q.set('f', codFiltros(E.filtros)); }
    if (r[0] === 'prazos' && r[1] === 'intimacoes' && codFiltros(E.filtrosInt)) q.set('fi', codFiltros(E.filtrosInt));
    if (r[0] === 'aprovacoes' && codFiltros(E.filtrosAprov)) q.set('fa', codFiltros(E.filtrosAprov));
    if (r[0] === 'marketing') { const antes = qMkt(); for (const k of ['passo', 'situacao']) if (antes.get(k)) q.set(k, antes.get(k)); }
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
  /** Subpáginas de #/casos/…; o que não está aqui é id de caso (os existentes abrem a gaveta antes de chegar à tela). */
  const SUBPAGINAS_CASOS = ['todos', 'beneficio', 'urgentes', 'parados', 'sem-acao', 'aguarda', 'encerrados', 'arquivados'];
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
  /** Estado vazio. `explica` (item 118; LíderHub: "O que aparece aqui") diz o que vai aparecer e de onde vem. */
  /** Tabela que vira cartões no celular: cada célula leva o nome da coluna (data-rotulo), lido do cabeçalho. */
  /**
   * Colunas ajustáveis em todas as tabelas do painel (LíderHub: alça de 8 px em cada cabeçalho; referencia-ui/22). A Lista de
   * casos tem as suas (tabelaCasos). Arrastar a borda do cabeçalho, ou focar a alça e usar ← →, muda a largura; clique duplo
   * volta ao automático. No primeiro ajuste as larguras de todas as colunas ficam fixas (a tabela passa a rolar para o lado
   * se precisar). Guardado no navegador, por pessoa, tela e conjunto de colunas (mudou a coluna, começa do automático).
   */
  const LARGURA_MIN = 70; const LARGURA_MAX = 600;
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

  // ---------- T1: funil ----------
  function casosFiltrados(fixo) {
    const b = E.busca.trim().toLowerCase();
    return D.casos.filter((c) => (!fixo || fixo(c))
      && CAMPOS_FILTRO.every((f) => !E.filtros[f.id]?.length || E.filtros[f.id].some((v) => f.casa(c, v)))
      && (E.visao === 'relatorio' || noPeriodoFunil(c))
      && (!b || `${c.apelido} ${nomeBeneficio(c.beneficio)} ${c.id}`.toLowerCase().includes(b)));
  }
  function telaFunil(f) {
    // A subpágina (Todos, benefício, urgentes…) abre na visão dela até a pessoa escolher outra ali (antes, o Kanban não
    // trocava nada nas subpáginas).
    const chaveVisao = location.hash.split('?')[0];
    const visao = f.visao && E.visaoDe !== chaveVisao ? f.visao : E.visao;
    const lista = casosFiltrados(f.fixo);
    // No celular (auditoria de UX, 05/12/2026), a barra fica numa linha só, com rolagem lateral e ícones (ocupava 165 px).
    const barra = el('div', { slot: 'toolbar', 'data-uma-linha': '' },
      // Auditoria de 05/12/2026: o título contava os encerrados (20) e o menu só os ativos (16). Agora conta como o menu;
      // os encerrados têm o bloco próprio no Kanban e vão na dica do número.
      (() => { const enc = lista.filter((c) => c.etapa === 'encerrado').length; const misto = enc && enc < lista.length;
        const n = contagem(misto ? lista.length - enc : lista.length);
        if (misto) { n.title = `${lista.length - enc} ativos; mais ${enc} encerrado${enc > 1 ? 's' : ''} no bloco Encerrado`; n.setAttribute('aria-label', n.title); }
        return el('h1', {}, f.titulo || 'Funil dos casos', ' ', n); })(),
      sobreTela('funil'),
      el('div', { slot: 'toggle-group', role: 'group', 'aria-label': 'Visão' },
        [['kanban', 'Kanban', 'square-kanban'], ['lista', 'Lista', 'list'], ['relatorio', 'Relatório', 'chart-column']].map(([v, t, ic]) =>
          el('button', { type: 'button', 'aria-pressed': String(visao === v), 'aria-label': t, title: t, on: { click: () => { E.visao = v; E.visaoDe = chaveVisao; conteudo(rota()); } } }, icone(ic), el('span', { class: 'rotulo-largo' }, t)))),
      barraDeFiltros(),
      visao !== 'relatorio' ? (() => {
        const p = PF();
        const rot = p.periodo === 'tudo' ? 'Todo o período' : p.periodo === 'personalizado' ? (([de, ate]) => `${dataBR(de).slice(0, 5)} a ${dataBR(ate).slice(0, 5)}`)(intervaloDoPeriodo('personalizado', p.de, p.ate)) : (ATALHOS_PERIODO.find(([v]) => v === p.periodo) || [0, ''])[1];
        const b = botao(rot, { variante: p.periodo === 'tudo' ? 'fantasma' : 'contorno', icone: 'calendar', compacto: true, on: { click: (e) => abrirPeriodo(e.currentTarget, 'funil') } });
        b.setAttribute('aria-haspopup', 'dialog'); b.setAttribute('aria-label', `Período por ${p.base}: ${rot}`);
        return b;
      })() : null,
      el('span', { class: 'espaco' }),
      visao === 'kanban' ? botao(E.recolhidos?.size >= N.BLOCOS.length ? 'Expandir todos' : 'Recolher todos', { variante: 'fantasma', compacto: true, icone: E.recolhidos?.size >= N.BLOCOS.length ? 'chevron-down' : 'chevron-right', on: { click: () => { E.recolhidos = E.recolhidos?.size >= N.BLOCOS.length ? new Set() : new Set(N.BLOCOS.map((b) => b.id)); conteudo(rota()); } } }) : null,
      visao === 'lista' ? botao('Exportar', { variante: 'fantasma', soIcone: true, icone: 'download', on: { click: () => exportarCsv(lista, 'casos') } }) : null,
      visao === 'lista' ? botao('Colunas', { variante: 'fantasma', soIcone: true, icone: 'table', on: { click: (e) => abrirColunas(e.currentTarget) } }) : null,
      lerVisoes().length ? null : botao('Salvar visão', { variante: 'fantasma', soIcone: true, icone: 'bookmark-plus', on: { click: novaVisao } }),
      botao('Novo caso', { variante: 'primario', icone: 'plus', compacto: true, on: { click: () => novoCaso() } }));
    const corpo = !lista.length
      ? vazio('Nenhum caso com esses filtros.', botao('Limpar filtros', { on: { click: () => { Object.assign(E, { filtros: {}, busca: '' }); desenhar(); } } }), 'os casos da pasta casos/ do escritório, pelos filtros acima, pela busca do topo e pelo período. Caso novo entra pelo comando adv caso novo.')
      : visao === 'lista' ? tabelaCasos(lista) : visao === 'relatorio' ? relatorio(lista) : kanban(lista);
    // As abas de visões salvas só ocupam uma faixa quando existe alguma (senão, "Salvar visão" fica na barra).
    return [barra, lerVisoes().length ? abasDeVisoes() : null, corpo, barraEmMassa()];
  }

  // ---------- filtros em 2 níveis e visões salvas (padrão do LíderHub: popover de filtro e abas de visualizações) ----------
  /** Cada campo: rótulo, ícone, opções [valor, texto] e se o caso casa com um valor. Dentro do campo é OU; entre campos, E. */
  const CAMPOS_FILTRO = [
    { id: 'beneficio', nome: 'Benefício', icone: 'briefcase', opcoes: () => Object.entries(N.BENEFICIOS), casa: (c, v) => c.beneficio === v },
    { id: 'etapa', nome: 'Etapa', icone: 'kanban', opcoes: () => Object.entries(N.ETAPAS), casa: (c, v) => c.etapa === v },
    { id: 'responsavel', nome: 'Responsável', icone: 'user', opcoes: () => [...D.equipe.map((p) => [p, semFict(p)]), ['', 'Sem responsável']],
      casa: (c, v) => (v ? c.responsavel === v || c.proxima_acao?.responsavel === v : !c.responsavel) },
    { id: 'fase', nome: 'Fase', icone: 'gavel', opcoes: () => [['administrativa', 'Administrativa'], ['judicial', 'Judicial']], casa: (c, v) => (c.fase === 'judicial' ? 'judicial' : 'administrativa') === v },
    { id: 'situacao', nome: 'Situação', icone: 'circle-dashed', opcoes: () => [['urgente', 'Urgente'], ['aguarda', aguardaQuem()], ['novo', 'Documento novo'], ['acima', 'Acima da meta da etapa'], ['sem-acao', 'Sem próxima ação']],
      casa: (c, v) => ({ urgente: () => estadoCaso(c) === 'urgente', aguarda: () => Boolean(c.aprovacao && pendentes().some((a) => a.id === c.aprovacao)), novo: () => Boolean(c.documento_novo), acima: () => acimaDaMeta(c), 'sem-acao': () => c.etapa !== 'encerrado' && !c.proxima_acao?.descricao })[v]?.() },
  ];
  const textoDoValor = (f, v) => (f.opcoes().find(([x]) => x === v) || [v, v])[1];
  /**
   * Item 183 (LíderHub: condição em frase de chips — dado ▾ · operador pelo tipo ▾ · ×, "E mais uma regra"). O operador
   * vem do tipo do campo: lista ("é", "é um de"), tempo ("há", "nos últimos") ou o que o campo disser em `operador`.
   */
  const operadorDoFiltro = (f, v) => (f.operador ? f.operador(v) : v.length > 1 ? 'é um de' : 'é');
  const valorDoFiltro = (f, v) => (v.length > 2 ? `${textoDoValor(f, v[0])} e mais ${v.length - 1}` : v.map((x) => textoDoValor(f, x)).join(' ou '));
  /** A frase inteira em texto (para o leitor de tela, o diálogo de salvar e a lista de filtros salvos). */
  const fraseDosFiltros = (CAMPOS, filtros) => CAMPOS.filter((f) => filtros?.[f.id]?.length).map((f) => `${f.nome} ${operadorDoFiltro(f, filtros[f.id])} ${valorDoFiltro(f, filtros[f.id]).toLowerCase()}`).join(' e ');
  /** Botão "Filtrar" e a frase de chips (clicar no valor reabre o campo; o x tira a regra). */
  function barraDeFiltros(CAMPOS = CAMPOS_FILTRO, chave = 'filtros', rotulo = 'Filtrar casos', { semBotao = false } = {}) {
    E[chave] ||= {};
    const ativos = CAMPOS.filter((f) => E[chave][f.id]?.length);
    if (semBotao && !ativos.length) return null;
    const filtrar = semBotao ? null : botao(ativos.length ? `Filtrar (${ativos.length})` : 'Filtrar', { icone: 'funnel', on: { click: (e) => abrirFiltro(e.currentTarget, undefined, CAMPOS, chave, rotulo) } });
    filtrar?.setAttribute('aria-haspopup', 'dialog');
    const faltam = CAMPOS.filter((f) => !E[chave][f.id]?.length);
    return el('div', { slot: 'filter-bar', role: 'group', 'aria-label': ativos.length ? `Filtros: ${fraseDosFiltros(CAMPOS, E[chave])}` : rotulo }, filtrar,
      ativos.map((f, i) => {
        const v = E[chave][f.id];
        return [i ? el('span', { slot: 'filter-e', 'aria-hidden': 'true', text: 'e' }) : null, el('span', { slot: 'filter-chip', 'data-frase': '' },
          el('span', { slot: 'filter-campo' }, icone(f.icone), f.nome),
          el('span', { slot: 'filter-operador', text: operadorDoFiltro(f, v) }),
          el('button', { type: 'button', slot: 'filter-valor', 'aria-haspopup': 'dialog', 'aria-label': `${f.nome} ${operadorDoFiltro(f, v)} ${valorDoFiltro(f, v)}. Trocar`, title: v.map((x) => textoDoValor(f, x)).join(', '), on: { click: (e) => abrirFiltro(e.currentTarget.parentElement, f.id, CAMPOS, chave, rotulo) } }, valorDoFiltro(f, v), icone('chevron-down')),
          el('button', { type: 'button', 'aria-label': `Tirar a regra ${f.nome}`, title: `Tirar a regra ${f.nome}`, on: { click: () => { delete E[chave][f.id]; conteudo(rota()); } } }, icone('x')))];
      }),
      ativos.length && faltam.length ? el('button', { type: 'button', slot: 'filter-mais', 'aria-haspopup': 'dialog', on: { click: (e) => abrirFiltro(e.currentTarget, undefined, CAMPOS, chave, rotulo) } }, icone('plus'), 'E mais uma regra') : null,
      ativos.length > 1 ? botao('Limpar', { variante: 'fantasma', on: { click: () => { E[chave] = {}; conteudo(rota()); } } }) : null);
  }
  /** Filtros de Intimações e Aprovações (item 111): o mesmo popover multisseleção do Funil. */
  const CAMPOS_INT = [{ id: 'situacao', nome: 'Situação', icone: 'circle-dashed', opcoes: () => [['sem-caso', 'Intimação sem caso'], ['sem-conferencia', 'Prazo sem conferência'], ['urgente', 'Vence em até 3 dias']] }];
  const CAMPOS_APROV = [{ id: 'tipo', nome: 'Tipo', icone: 'stamp', opcoes: () => [['portao', 'Portões'], ['contrato', 'Contratos'], ['proposta', 'Propostas']], casa: (a, v) => a.tipo === v }];
  /** Popover de filtro (240 px): nível 1 lista os campos com busca; nível 2, [← Voltar], busca e valores com marca múltipla. */
  function abrirFiltro(ancora, campoInicial, CAMPOS = CAMPOS_FILTRO, chave = 'filtros', rotulo = 'Filtrar casos') {
    E[chave] ||= {};
    document.querySelector('[data-slot="filter-popover"]')?.remove();
    const pop = el('div', { slot: 'filter-popover', popover: 'auto', role: 'dialog', 'aria-label': rotulo });
    let campo = campoInicial || null;
    const desenharPop = (focarBusca) => {
      const f = CAMPOS.find((x) => x.id === campo);
      const busca = el('input', { type: 'search', slot: 'filter-busca', placeholder: f ? `Buscar em ${f.nome.toLowerCase()}…` : 'Buscar filtro…', 'aria-label': f ? `Buscar em ${f.nome}` : 'Buscar filtro' });
      const lista = el('div', { slot: 'filter-opcoes', role: 'listbox', 'aria-multiselectable': f ? 'true' : null, 'aria-label': f ? f.nome : 'Campos' });
      const preencher = () => {
        const q = busca.value.trim().toLowerCase();
        if (!f) {
          lista.replaceChildren(...CAMPOS.filter((x) => x.nome.toLowerCase().includes(q)).map((x) =>
            el('button', { type: 'button', role: 'option', slot: 'filter-opcao', 'aria-selected': 'false', on: { click: () => { campo = x.id; desenharPop(true); } } },
              icone(x.icone), el('span', { text: x.nome }), E[chave][x.id]?.length ? contagem(E[chave][x.id].length) : icone('chevron-right'))));
          return;
        }
        const marcados = E[chave][f.id] || [];
        lista.replaceChildren(...f.opcoes().filter(([, t]) => t.toLowerCase().includes(q)).map(([v, t]) => {
          const sim = marcados.includes(v);
          return el('button', { type: 'button', role: 'option', slot: 'filter-opcao', 'aria-selected': String(sim), on: { click: () => {
            const atual = new Set(E[chave][f.id] || []);
            sim ? atual.delete(v) : atual.add(v);
            if (atual.size) E[chave][f.id] = [...atual]; else delete E[chave][f.id];
            conteudo(rota()); preencher();
            lista.querySelector(`[data-valor="${CSS.escape(v)}"]`)?.focus();
          } }, 'data-valor': v }, el('span', { slot: 'filter-marca', 'aria-hidden': 'true' }, sim ? icone('check') : null), el('span', { text: t }));
        }));
        if (!lista.children.length) lista.append(el('p', { class: 'peq suave', style: 'padding:6px 8px', text: 'Nada com esse nome.' }));
      };
      busca.addEventListener('input', preencher);
      busca.addEventListener('keydown', (e) => { if (e.key === 'ArrowDown') { e.preventDefault(); lista.querySelector('button')?.focus(); } });
      lista.addEventListener('keydown', (e) => {
        const bs = [...lista.querySelectorAll('button')]; const i = bs.indexOf(document.activeElement);
        if (e.key === 'ArrowDown' && i < bs.length - 1) { e.preventDefault(); bs[i + 1].focus(); }
        if (e.key === 'ArrowUp') { e.preventDefault(); (i > 0 ? bs[i - 1] : busca).focus(); }
      });
      preencher();
      pop.replaceChildren(...[
        f ? el('button', { type: 'button', slot: 'filter-voltar', on: { click: () => { campo = null; desenharPop(true); } } }, icone('arrow-left'), f.nome)
          : el('div', { slot: 'filter-voltar', 'data-titulo': true, text: 'Filtrar por' }),
        busca, lista,
        f && E[chave][f.id]?.length ? el('button', { type: 'button', slot: 'filter-limpar', on: { click: () => { delete E[chave][f.id]; conteudo(rota()); desenharPop(true); } } }, `Limpar ${f.nome.toLowerCase()}`) : null].filter(Boolean));
      if (focarBusca) busca.focus();
    };
    (ancora.closest('dialog') || document.body).append(pop);
    desenharPop(false);
    const r = ancora.getBoundingClientRect();
    pop.style.top = `${Math.round(r.bottom + 4)}px`;
    pop.style.left = `${Math.round(Math.max(8, Math.min(r.left, innerWidth - 248)))}px`;
    pop.addEventListener('toggle', (e) => { if (e.newState === 'closed') { pop.remove(); document.querySelector('[data-slot="filter-bar"] button')?.focus(); } });
    pop.showPopover();
    pop.querySelector('input').focus();
  }

  /** Visões salvas: filtros + Kanban/Lista/Relatório, guardadas só neste navegador, por usuário (o servidor não grava isto). */
  const ICONES_VISAO = ['list', 'stamp', 'hourglass', 'clock', 'triangle-exclamation-point', 'briefcase', 'gavel', 'users', 'files', 'calendar'];
  const NOMES_ICONE = { list: 'Lista', stamp: 'Carimbo', hourglass: 'Ampulheta', clock: 'Relógio', 'triangle-exclamation-point': 'Alerta', briefcase: 'Pasta', gavel: 'Martelo', users: 'Pessoas', files: 'Documentos', calendar: 'Calendário' };
  const chaveVisoes = () => `adv-visoes:${D.usuario?.login || semFict(D.usuario?.nome) || 'demo'}`;
  function lerVisoes() { try { const v = JSON.parse(localStorage.getItem(chaveVisoes()) || '[]'); return Array.isArray(v) ? v : []; } catch { return []; } }
  function gravarVisoes(v) { try { localStorage.setItem(chaveVisoes(), JSON.stringify(v)); return true; } catch { avisar('Este navegador não deixou guardar a visualização.'); return false; } }
  const copiaFiltros = (f) => Object.fromEntries(Object.entries(f).filter(([, v]) => v?.length).map(([k, v]) => [k, [...v]]));
  const mesmosFiltros = (a, b) => JSON.stringify(Object.entries(copiaFiltros(a)).sort()) === JSON.stringify(Object.entries(copiaFiltros(b)).sort());
  /** Move a visão salva `id` para a posição `para` (na coluna e nas abas, que seguem a mesma ordem). */
  function moverVisao(id, para) {
    const l = lerVisoes();
    const de = l.findIndex((v) => v.id === id);
    if (de < 0 || para < 0 || para >= l.length || de === para) return false;
    const [v] = l.splice(de, 1);
    l.splice(para, 0, v);
    if (!gravarVisoes(l)) return false;
    desenhar();
    document.querySelector(`[data-slot="section-grip"][data-visao="${id}"]`)?.focus();
    return true;
  }
  /** Item de visão salva na coluna com a alça (20×20) para reordenar: arrastar, ou focar a alça e usar ↑ ↓. */
  function alcaVisao(a, i) {
    const caixa = el('div', { slot: 'section-sub', 'data-visao': i.visao });
    const alca = el('button', { type: 'button', slot: 'section-grip', 'data-visao': i.visao, draggable: 'true', 'aria-label': `Reordenar ${i.nome}`, title: 'Arraste, ou use as setas ↑ ↓',
      on: {
        keydown: (e) => {
          if (e.key !== 'ArrowUp' && e.key !== 'ArrowDown') return;
          e.preventDefault();
          const pos = lerVisoes().findIndex((v) => v.id === i.visao);
          if (moverVisao(i.visao, pos + (e.key === 'ArrowUp' ? -1 : 1))) avisar(`"${i.nome}" na posição ${pos + (e.key === 'ArrowUp' ? 0 : 2)}.`);
        },
        dragstart: (e) => { e.dataTransfer.setData('text/x-adv-visao', i.visao); e.dataTransfer.effectAllowed = 'move'; caixa.dataset.arrastando = ''; },
        dragend: () => delete caixa.dataset.arrastando,
      } }, icone('grip-vertical'));
    caixa.addEventListener('dragover', (e) => { if (e.dataTransfer.types.includes('text/x-adv-visao')) { e.preventDefault(); caixa.dataset.alvo = ''; } });
    caixa.addEventListener('dragleave', () => delete caixa.dataset.alvo);
    caixa.addEventListener('drop', (e) => {
      e.preventDefault(); delete caixa.dataset.alvo;
      const id = e.dataTransfer.getData('text/x-adv-visao');
      if (id && id !== i.visao) moverVisao(id, lerVisoes().findIndex((v) => v.id === i.visao));
    });
    caixa.append(a, alca);
    return caixa;
  }
  function aplicarVisao(v) {
    E.visaoSalva = v ? v.id : null;
    E.filtros = v ? copiaFiltros(v.filtros || {}) : {};
    if (v?.visao) E.visao = v.visao;
    conteudo(rota());
  }
  function abasDeVisoes() {
    const visoes = lerVisoes();
    const ativa = visoes.find((v) => v.id === E.visaoSalva) || null;
    const mudou = ativa && (!mesmosFiltros(ativa.filtros || {}, E.filtros) || ativa.visao !== E.visao);
    const aba = (v, nome, ic) => el('button', { type: 'button', slot: 'saved-view', 'aria-pressed': String((v?.id || null) === (ativa?.id || null)),
      title: v ? 'Só você vê, neste navegador. Botão direito: mais opções.' : 'Todos os casos, sem filtro salvo',
      on: { click: () => aplicarVisao(v), contextmenu: v ? (e) => { e.preventDefault(); menuVisao(e.currentTarget, v); } : null } }, icone(ic), nome,
      // Quantos filtros a visão guarda (LíderHub: "10 filtros ativos").
      v && Object.values(v.filtros || {}).filter((x) => x?.length).length ? el('span', { class: 'peq suave', 'aria-label': `${Object.values(v.filtros).filter((x) => x?.length).length} filtros`, text: ` · ${Object.values(v.filtros).filter((x) => x?.length).length} filtro${Object.values(v.filtros).filter((x) => x?.length).length > 1 ? 's' : ''}` }) : null);
    return el('nav', { slot: 'saved-views-tabs', 'aria-label': 'Visualizações salvas' },
      botao('Nova visualização', { variante: 'fantasma', soIcone: true, icone: 'plus', on: { click: novaVisao } }),
      aba(null, 'Todos', 'layout-dashboard'),
      visoes.map((v) => aba(v, v.nome, ICONES_VISAO.includes(v.icone) ? v.icone : 'list')),
      mudou ? botao('Atualizar visualização', { variante: 'fantasma', icone: 'check', on: { click: () => { gravarVisoes(visoes.map((v) => (v.id === ativa.id ? { ...v, filtros: copiaFiltros(E.filtros), visao: E.visao } : v))); avisar(`Visualização "${ativa.nome}" atualizada neste navegador.`); conteudo(rota()); } } }) : null,
      ativa ? botao(`Excluir a visualização ${ativa.nome}`, { variante: 'fantasma', soIcone: true, icone: 'x', on: { click: () => { gravarVisoes(visoes.filter((v) => v.id !== ativa.id)); avisar(`Visualização "${ativa.nome}" excluída deste navegador.`, null, ['Desfazer', () => { gravarVisoes(visoes); E.visaoSalva = ativa.id; desenhar(); }]); aplicarVisao(null); desenhar(); } } }) : null);
  }
  /** Menu da visualização (LíderHub: botão direito na aba): renomear, trocar o ícone, excluir. */
  function menuVisao(ancora, v) {
    popoverEm(ancora, 'visao', `Visualização ${v.nome}`, (redesenhar, fechar) => {
      const nome = el('input', { value: v.nome, maxlength: '40', 'aria-label': 'Nome da visualização' });
      const salvar = (mud) => { gravarVisoes(lerVisoes().map((x) => (x.id === v.id ? { ...x, ...mud } : x))); Object.assign(v, mud); conteudo(rota()); };
      return [
        el('div', { slot: 'menu-cabecalho', 'data-titulo': true }, el('strong', { text: 'Visualização' }), el('span', { class: 'peq suave', text: 'só você vê' })),
        el('label', { slot: 'menu-item', style: 'display:grid;gap:4px;padding:6px 8px' }, el('span', { class: 'peq suave', text: 'Nome' }), nome),
        el('button', { type: 'button', slot: 'menu-item', on: { click: () => { const n = nome.value.trim(); if (n) { salvar({ nome: n.slice(0, 40) }); avisar('Visualização renomeada.'); } fechar(); } } }, icone('check'), 'Salvar o nome'),
        el('div', { slot: 'icon-picker', style: 'padding:4px 8px' }, ICONES_VISAO.map((ic) => el('button', { type: 'button', role: 'radio', 'aria-checked': String(v.icone === ic), 'aria-label': NOMES_ICONE[ic], title: NOMES_ICONE[ic], on: { click: () => { salvar({ icone: ic }); redesenhar(); } } }, icone(ic)))),
        el('div', { slot: 'menu-separador' }),
        el('button', { type: 'button', slot: 'menu-item', on: { click: () => { const l = lerVisoes(); const nova = { ...v, id: `v${Date.now().toString(36)}`, nome: `${v.nome} (cópia)`.slice(0, 40), filtros: copiaFiltros(v.filtros || {}) }; l.splice(l.findIndex((x) => x.id === v.id) + 1, 0, nova); if (gravarVisoes(l)) { fechar(); aplicarVisao(nova); avisar('Visualização duplicada.'); } } } }, icone('copy'), 'Duplicar'),
        ...[[-1, 'arrow-left', 'Mover para a esquerda'], [1, 'arrow-right', 'Mover para a direita']].map(([d, ic, t]) => {
          const l = lerVisoes(); const k = l.findIndex((x) => x.id === v.id); const ok = k + d >= 0 && k + d < l.length;
          return el('button', { type: 'button', slot: 'menu-item', disabled: !ok, on: { click: () => { const m = lerVisoes(); [m[k], m[k + d]] = [m[k + d], m[k]]; gravarVisoes(m); fechar(); conteudo(rota()); } } }, icone(ic), t);
        }),
        el('div', { slot: 'menu-separador' }),
        el('button', { type: 'button', slot: 'menu-item', on: { click: () => { const antes = lerVisoes(); gravarVisoes(antes.filter((x) => x.id !== v.id)); if (E.visaoSalva === v.id) aplicarVisao(null); else conteudo(rota()); avisar(`Visualização "${v.nome}" excluída deste navegador.`, null, ['Desfazer', () => { gravarVisoes(antes); desenhar(); }]); fechar(); desenhar(); } } }, icone('x'), 'Excluir'),
      ];
    }, 272);
  }
  /** Diálogo "Salvar visualização" (448 px): nome e ícone; guarda os filtros e a visão de agora. */
  function novaVisao() {
    const d = el('dialog', { slot: 'dialog', 'aria-labelledby': 'dlg-t' });
    const nome = el('input', { name: 'nome', required: true, maxlength: '40', placeholder: 'Minha visualização', autocomplete: 'off' });
    let escolhido = ICONES_VISAO[0];
    const icones = el('div', { slot: 'icon-picker', role: 'radiogroup', 'aria-label': 'Ícone' }, ICONES_VISAO.map((ic, i) =>
      el('button', { type: 'button', role: 'radio', 'aria-checked': String(i === 0), 'aria-label': NOMES_ICONE[ic], title: NOMES_ICONE[ic], tabindex: i === 0 ? '0' : '-1', on: { click: (e) => {
        escolhido = ic; for (const b of icones.children) { const sim = b === e.currentTarget; b.setAttribute('aria-checked', String(sim)); b.tabIndex = sim ? 0 : -1; }
      }, keydown: (e) => {
        const bs = [...icones.children]; const i2 = bs.indexOf(e.currentTarget);
        const prox = e.key === 'ArrowRight' || e.key === 'ArrowDown' ? bs[(i2 + 1) % bs.length] : e.key === 'ArrowLeft' || e.key === 'ArrowUp' ? bs[(i2 - 1 + bs.length) % bs.length] : null;
        if (prox) { e.preventDefault(); prox.click(); prox.focus(); }
      } } }, icone(ic))));
    const resumo = CAMPOS_FILTRO.filter((f) => E.filtros[f.id]?.length).map((f) => `${f.nome}: ${E.filtros[f.id].map((v) => textoDoValor(f, v)).join(', ')}`);
    const form = el('form', { method: 'dialog' },
      el('div', { slot: 'dialog-corpo' }, el('h2', { id: 'dlg-t', text: 'Salvar visualização' }),
        el('p', { class: 'suave', text: `Guarda a visão (${{ kanban: 'Kanban', lista: 'Lista', relatorio: 'Relatório' }[E.visao]}) e ${resumo.length ? `os filtros: ${resumo.join('; ')}` : 'nenhum filtro'}.` }),
        campo('Nome', nome),
        el('div', { style: 'display:grid;gap:6px' }, el('span', { style: 'font-weight:500', text: 'Ícone' }), icones),
        el('p', { class: 'peq suave', text: 'Só você vê, e só neste navegador.' })),
      el('div', { slot: 'dialog-pe' },
        el('button', { slot: 'button', 'data-variante': 'contorno', type: 'button', on: { click: () => d.close() } }, 'Cancelar'),
        el('button', { slot: 'button', 'data-variante': 'primario', type: 'submit', value: 'ok' }, 'Salvar visualização')));
    d.append(form);
    d.addEventListener('close', () => {
      if (d.returnValue === 'ok' && nome.value.trim()) {
        const v = { id: chaveNova().slice(0, 12), nome: nome.value.trim().slice(0, 40), icone: escolhido, visao: E.visao, filtros: copiaFiltros(E.filtros) };
        if (gravarVisoes([...lerVisoes(), v])) { E.visaoSalva = v.id; avisar(`Visualização "${v.nome}" salva neste navegador.`); }
      }
      const volta = d._volta; d.remove(); conteudo(rota()); volta?.isConnected && volta.focus();
    });
    d._volta = document.activeElement;
    document.body.append(d);
    d.showModal();
    nome.focus();
  }
  function kanban(lista) {
    // Item 194 (LíderHub: a visão recorta as etapas): com o filtro de etapa, só as colunas escolhidas aparecem.
    const recorte = E.filtros.etapa?.length ? E.filtros.etapa : null;
    return el('div', { slot: 'kanban-board' }, N.BLOCOS.filter((b) => !recorte || b.etapas.some((e) => recorte.includes(e))).map((b) => {
      const doBloco = lista.filter((c) => b.etapas.includes(c.etapa));
      const recolhido = E.recolhidos.has(b.id);
      const alternar = () => { recolhido ? E.recolhidos.delete(b.id) : E.recolhidos.add(b.id); conteudo(rota()); };
      return el('section', { slot: 'kanban-bloco', 'aria-label': `${b.nome}: ${doBloco.length} casos` },
        el('div', { slot: 'kanban-bloco-cabecalho' }, el('button', { type: 'button', 'aria-expanded': String(!recolhido), on: { click: alternar } }, icone(recolhido ? 'chevron-right' : 'chevron-down'), b.nome), contagem(doBloco.length)),
        recolhido
          ? el('div', { slot: 'kanban-column', 'data-recolhida': true, role: 'button', tabindex: '0', on: { click: alternar, keydown: (e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); alternar(); } } } }, contagem(doBloco.length), ' ', el('span', { class: 'vertical', text: b.nome }), el('span', { class: 'sr', text: ' — Abrir' }))
          : el('div', { slot: 'kanban-bloco-colunas' }, b.etapas.filter((et) => !recorte || recorte.includes(et)).map((et) => coluna(et, doBloco.filter((c) => c.etapa === et)))));
    }));
  }
  function coluna(etapa, casos) {
    const portao = N.PORTOES[etapa];
    if (!casos.length) {
      return el('div', { slot: 'kanban-column', 'data-vazia': true, 'data-portao': portao ? true : null, 'data-etapa': etapa, title: `${nomeEtapa(etapa)}: nenhum caso`, on: alvoDeArraste(etapa) },
        contagem(0), portao ? icone('stamp') : null, el('span', { class: 'vertical', text: nomeEtapa(etapa) }));
    }
    return el('section', { slot: 'kanban-column', 'data-portao': portao ? true : null, 'data-etapa': etapa, 'aria-label': `${nomeEtapa(etapa)}: ${casos.length} casos`, on: alvoDeArraste(etapa) },
      el('header', { slot: 'kanban-column-cabecalho' }, el('h2', { text: nomeEtapa(etapa) }), contagem(casos.length),
        etapa !== 'encerrado' ? el('button', { type: 'button', slot: 'coluna-menu', 'aria-label': `Novo caso em ${nomeEtapa(etapa)}`, title: `Novo caso em ${nomeEtapa(etapa)}`, on: { click: () => novoCaso(etapa) } }, icone('plus')) : null,
        el('button', { type: 'button', slot: 'coluna-menu', 'aria-label': `Ações da etapa ${nomeEtapa(etapa)}`, title: 'Ações da etapa', 'aria-haspopup': 'menu', on: { click: (e) => menuEtapa(e.currentTarget, etapa) } }, icone('ellipsis'))),
      portao ? el('div', { slot: 'kanban-column-portao' }, seloCurto(portao.nome, `${portao.nome}: ${portao.o_que}`, null, 'stamp'), dica(`${portao.nome}: ${portao.o_que}. O caso só segue depois da decisão, que fica em Aprovações.`)) : null,
      el('div', { slot: 'kanban-column-lista' }, casos.map(cartao)),
      rodapeColuna(casos));
  }
  /** Menu `…` da etapa (LíderHub: Ações da etapa). */
  function menuEtapa(ancora, etapa) {
    popoverEm(ancora, 'etapa', `Ações da etapa ${nomeEtapa(etapa)}`, (r, fechar) => [
      el('div', { slot: 'menu-cabecalho', 'data-titulo': true }, el('strong', { text: nomeEtapa(etapa) }), N.PORTOES[etapa] ? selo(N.PORTOES[etapa].nome, 'pendente', 'stamp') : null),
      itemMenu('list', 'Ver os casos na Lista', 'Filtra a Lista por esta etapa', () => { E.filtros = { etapa: [etapa] }; E.visao = 'lista'; E.visaoSalva = null; conteudo(rota()); }, fechar),
      itemMenu('gauge', 'Meta e limite da etapa', 'Quantos dias o caso pode ficar aqui', '#/config/metas', fechar),
      itemMenu('plus', 'Novo caso nesta etapa', MODO_API ? 'Cria o caso já nesta etapa' : 'Monta o comando adv caso novo', () => novoCaso(etapa), fechar),
      el('div', { slot: 'menu-separador' }),
      el('button', { type: 'button', slot: 'menu-item', on: { click: () => { fechar(); copiar(nomeEtapa(etapa)); } } }, icone('copy'), 'Copiar o nome'),
    ], 288);
  }
  /** Rodapé da coluna com um agregado à escolha (como o Soma/Média/Contagem do LíderHub): vale para todas as colunas. */
  const AGREGADOS = [['contagem', 'Contagem'], ['media', 'Média de dias'], ['acima', 'Acima da meta'], ['honorarios', 'Honorários estimados']];
  const reaisCurto = (v) => (v >= 1000 ? `R$ ${(v / 1000).toLocaleString('pt-BR', { maximumFractionDigits: 1 })} mil` : v.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL', maximumFractionDigits: 0 }));
  function rodapeColuna(casos) {
    const media = Math.round(casos.reduce((t, c) => t + (c.parado_dias || 0), 0) / casos.length);
    const acima = casos.filter(acimaDaMeta).length;
    const comH = casos.filter((c) => c.honorarios?.valor);
    const soma = comH.reduce((t, c) => t + c.honorarios.valor, 0);
    const valor = E.agregado === 'media' ? `${emDias(media)} na etapa` : E.agregado === 'acima' ? `${acima} acima da meta`
      : E.agregado === 'honorarios' ? (comH.length ? `${reaisCurto(soma)}${comH.length < casos.length ? ` (${comH.length}/${casos.length})` : ''}` : 'sem estimativa') : `${casos.length} caso${casos.length > 1 ? 's' : ''}`;
    return el('footer', { slot: 'kanban-column-pe' },
      el('select', { slot: 'select', 'data-tamanho': 'p', 'aria-label': 'Agregado do rodapé das colunas', on: { change: (e) => { E.agregado = e.target.value; conteudo(rota()); } } },
        AGREGADOS.map(([v, t]) => el('option', { value: v, text: t, selected: E.agregado === v }))),
      el('strong', { 'data-estado': E.agregado === 'acima' && acima ? 'pendente' : null, text: valor }));
  }
  /** Régua do card: um segmento por etapa (feito, atual, futuro), como a régua de progresso do card do LíderHub. */
  function reguaDoCaso(c) {
    const etapas = Object.keys(N.ETAPAS);
    const pos = etapas.indexOf(c.etapa);
    return el('div', { slot: 'case-card-regua', title: `Etapa ${pos + 1} de ${etapas.length}: ${nomeEtapa(c.etapa)}`, 'aria-hidden': 'true' },
      etapas.map((e, i) => el('i', { 'data-passo': i < pos ? 'feito' : i === pos ? 'atual' : 'futuro', 'data-portao': N.PORTOES[e] ? true : null })));
  }
  /**
   * Prontidão (item 116; LíderHub: "Falta a imagem ou o vídeo" / "Pronto para enviar"): a primeira coisa que falta para o
   * caso seguir, pelo que o adv já diz no caso (documentos_pendentes e a aprovação que espera a advogada), ou
   * "Pronto para protocolar" na etapa Protocolo sem nada faltando. Não inventa: sem pendência registrada, não mostra nada.
   */
  function prontidao(c, comAprovacao) {
    if (c.etapa === 'encerrado') return null;
    if (comAprovacao && c.aprovacao && pendentes().some((a) => a.id === c.aprovacao)) return { texto: 'Falta: decisão da advogada', curto: 'Falta decisão', estado: 'pendente', titulo: 'Falta: decisão da advogada' };
    if (c.espera_arquivo) return { texto: `Falta: preparar ${nomeEtapa(c.espera_arquivo.etapa).toLowerCase()} para a advogada`, curto: 'Falta preparar', estado: 'pendente', titulo: `O arquivo da etapa (${c.espera_arquivo.arquivo}) ainda não existe: sem ele não há o que a advogada aprovar.` };
    const docs = c.documentos_pendentes || [];
    if (docs.length) return { texto: `Falta: ${docs[0]}${docs.length > 1 ? ` +${docs.length - 1}` : ''}`, curto: `Falta ${docs.length} documento${docs.length > 1 ? 's' : ''}`, estado: 'pendente', titulo: `Falta: ${docs.join('; ')}` };
    if (c.etapa === 'protocolo' && !(c.aprovacao && pendentes().some((a) => a.id === c.aprovacao))) return { texto: 'Pronto para protocolar', curto: 'Pode protocolar', estado: 'assinado', titulo: 'Pronto para protocolar' };
    return null;
  }
  const chipProntidao = (c, comAprovacao, curto) => { const p = prontidao(c, comAprovacao); if (p && curto && p.curto) p.texto = p.curto; return p ? el('span', { slot: 'prontidao', 'data-estado': p.estado, title: p.titulo || p.texto }, icone(p.estado === 'assinado' ? 'circle-check' : 'circle-dashed'), el('span', { text: p.texto })) : null; };
  function marcar(c, sim) { sim ? E.marcados.add(c.id) : E.marcados.delete(c.id); conteudo(rota()); }
  function cartao(c) {
    const est = estadoCaso(c);
    const pa = c.proxima_acao || {};
    const acaoEst = !pa.descricao ? 'pendente' : acaoVencida(c) ? 'urgente' : (diasAte(pa.data) === 0 ? 'pendente' : null);
    // Um selo só no cartão (redesenho de 03/12/2026): o mais grave, como na Lista; o resto está no caso aberto.
    const selos = [atencao(c)?.ordem === 6 ? null : seloAtencao(c)].filter(Boolean); // "sem próxima ação" já aparece na linha da ação
    const parado = acimaDaMeta(c);
    const arrastavel = c.etapa !== 'encerrado' && (!MODO_API || !E.gravando);
    return el('article', { slot: 'case-card', 'data-estado': est, 'data-marcado': E.marcados.has(c.id) || null, draggable: arrastavel ? 'true' : null, title: arrastavel ? 'Arraste para outra etapa' : null,
      on: arrastavel ? {
        dragstart: (e) => { arrastando = c; e.dataTransfer.effectAllowed = 'move'; e.dataTransfer.setData('text/plain', c.id); e.currentTarget.dataset.arrastando = 'true'; document.querySelector('[data-slot="kanban-board"]')?.setAttribute('data-arrastando', 'true'); },
        dragend: (e) => { delete e.currentTarget.dataset.arrastando; document.querySelector('[data-slot="kanban-board"]')?.removeAttribute('data-arrastando'); document.querySelectorAll('[data-alvo]').forEach((x) => delete x.dataset.alvo); setTimeout(() => { arrastando = null; }, 0); },
      } : null },
      el('input', { type: 'checkbox', checked: E.marcados.has(c.id), 'aria-label': `Marcar ${semFict(c.apelido)}`, on: { change: (e) => marcar(c, e.target.checked), click: (e) => e.stopPropagation() } }),
      el('div', { slot: 'case-card-titulo' }, el('a', { href: `#/casos/${encodeURIComponent(c.id)}` }, ...fict(c.apelido))),
      el('div', { slot: 'case-card-botoes' },
        c.contato ? el('a', { href: `#/atendimento/todas/${encodeURIComponent(c.contato)}`, 'aria-label': `Abrir a conversa de ${semFict(c.apelido)}`, title: 'Abrir a conversa' }, icone('message-circle')) : null,
        el('button', { type: 'button', 'aria-label': `Mais ações de ${semFict(c.apelido)}`, title: 'Mais ações', 'aria-haspopup': 'menu', on: { click: (e) => { e.stopPropagation(); popoverEm(e.currentTarget, 'card', 'Mais ações', (r, fechar) => [
          itemMenu('folder-open', 'Abrir o caso', 'Resumo, documentos, prazos e linha do tempo', `#/casos/${encodeURIComponent(c.id)}`, fechar),
          itemMenu('calendar', 'Remarcar ação', 'Muda a data da próxima ação; fica no histórico', () => remarcar([c]), fechar),
          itemMenu('sticky-note', 'Nova anotação', 'Vai para a linha do tempo, com o seu nome', () => anotar([c]), fechar),
          c.etapa !== 'encerrado' ? itemMenu('move-right', 'Mover para…', 'Confere antes o portão e o que falta', () => moverCaso(c), fechar) : null,
          c.etapa !== 'encerrado' ? itemMenu('scale', 'Registrar desfecho e encerrar', 'Grava resultado e encerra o caso', () => registrarDesfechoModal(c), fechar) : null,
          el('div', { slot: 'menu-separador' }),
          el('button', { type: 'button', slot: 'menu-item', on: { click: () => { fechar(); copiar(c.id); } } }, icone('copy'), 'Copiar o ID do caso'),
        ], 288); } } }, icone('ellipsis'))),
      el('div', { class: 'peq suave', text: `${nomeBeneficio(c.beneficio)} · ${c.fase}` }),
      c.etapa === 'encerrado' ? null : el('div', { slot: 'case-card-acao', 'data-estado': acaoEst, title: pa.descricao ? `${pa.descricao} · ${quando(pa.data)}` : null }, icone(acaoVencida(c) ? 'triangle-exclamation-point' : 'clock'),
        el('span', { slot: 'case-card-acao-texto', text: pa.descricao || 'Sem próxima ação' }),
        pa.descricao && pa.data ? el('span', { slot: 'case-card-acao-data', text: quando(pa.data) }) : null),
      selos.length ? el('div', { slot: 'case-card-selos' }, selos) : null,
      // Cartão enxuto (redesenho de 03/12/2026): a coluna já diz a etapa; prontidão e régua ficam no caso aberto.
      c.etapa === 'encerrado' ? null : el('div', { slot: 'case-card-pe' },
        c.parado_dias ? el('span', { class: 'linha', 'data-estado': parado ? 'pendente' : null, title: c.meta != null ? `meta da etapa: ${c.meta} dias` : null }, icone('hourglass'), `${c.parado_dias} dia${c.parado_dias > 1 ? 's' : ''} na etapa${parado ? ' (acima da meta)' : ''}`) : el('span', { text: 'entrou hoje na etapa' }),
        c.responsavel ? avatar(c.responsavel, { p: true }) : el('span', { slot: 'avatar', 'data-tamanho': 'p', title: 'Sem responsável' }, '–')));
  }
  /** Colunas da Lista (LíderHub: [Colunas visíveis] com Restaurar padrão). "Caso" não sai. */
  const COLUNAS_LISTA = [
    { id: 'atencao', nome: 'Atenção', td: (c) => el('td', {}, seloAtencao(c) || selo('Em dia', 'assinado', 'circle-check')) },
    { id: 'beneficio', nome: 'Benefício', padrao: false, td: (c) => el('td', { text: nomeBeneficio(c.beneficio) }) },
    // O carimbo marca etapa com portão (decisão da advogada): o nome do portão vai na dica e no leitor de tela.
    { id: 'etapa', nome: 'Etapa', td: (c) => {
      const portao = N.PORTOES[c.etapa];
      const valor = el('span', { class: 'linha', title: portao ? `Etapa com decisão da advogada: ${portao.nome}` : null }, nomeEtapa(c.etapa), portao ? icone('stamp') : null, portao ? el('span', { class: 'sr', text: `(decisão da advogada: ${portao.nome})` }) : null);
      return el('td', {}, c.etapa === 'encerrado' ? valor : celulaEditavel(`Mudar a etapa de ${semFict(c.apelido)} (hoje: ${nomeEtapa(c.etapa)})`, valor, (b) => editarEtapaNaCelula(c, b)));
    } },
    { id: 'fase', nome: 'Fase', padrao: false, td: (c) => el('td', { text: c.fase === 'judicial' ? 'Judicial' : 'Administrativa' }) },
    { id: 'acao', nome: 'Próxima ação', td: (c) => {
      const pa = c.proxima_acao;
      const valor = pa?.descricao
        ? el('span', { slot: 'acao-celula' }, el('span', { slot: 'acao-data', 'data-estado': acaoVencida(c) ? 'urgente' : null, text: quando(pa.data) }), el('span', { slot: 'acao-texto', text: pa.descricao }))
        : el('span', { class: 'suave', text: c.etapa === 'encerrado' ? '—' : 'Definir ação' });
      return el('td', { title: pa?.descricao || null }, c.etapa === 'encerrado' ? valor : celulaEditavel(`Editar a próxima ação de ${semFict(c.apelido)}${pa?.descricao ? `: ${pa.descricao}, ${quando(pa.data)}` : ''}`, valor, (b) => editarAcaoNaCelula(c, b)));
    } },
    { id: 'prontidao', nome: 'Prontidão', padrao: false, td: (c) => el('td', {}, chipProntidao(c, true, true) || el('span', { class: 'suave', text: '—' })) },
    { id: 'prazo', nome: 'Prazo', td: (c) => el('td', { title: c.prazo ? `${c.prazo.descricao}${c.prazo.conferido ? '' : ' (estimado: confira)'}` : null }, c.prazo ? el('span', { 'data-estado': c.prazo.nivel === 'urgente' ? 'urgente' : null, text: `${quando(c.prazo.data)}${c.prazo.conferido ? '' : ' ~'}` }) : el('span', { class: 'suave', text: '—' })) },
    { id: 'dias', nome: 'Dias / meta', padrao: false, td: (c) => el('td', { class: acimaDaMeta(c) ? '' : 'suave', style: acimaDaMeta(c) ? 'color:var(--pendente-ink);font-weight:600' : null, text: `${emDias(c.parado_dias)}${c.meta != null ? ` / ${c.meta}` : ''}` }) },
    { id: 'responsavel', nome: 'Responsável', td: (c) => {
      const valor = c.responsavel ? el('span', { class: 'linha' }, avatar(c.responsavel, { p: true }), semFict(c.responsavel).split(' ')[0]) : el('span', { class: 'suave', text: '—' });
      return el('td', { title: semFict(c.responsavel) || 'Sem responsável' }, c.etapa === 'encerrado' ? valor : celulaEditavel(`Mudar o responsável por ${semFict(c.apelido)} (hoje: ${semFict(c.responsavel) || 'ninguém'})`, valor, (b) => editarResponsavelNaCelula(c, b)));
    } },
    { id: 'contrato', nome: 'Contrato', padrao: false, td: (c) => el('td', {}, c.assinatura === 'assinado' ? selo('Assinado', 'assinado', 'signature') : '—') },
    { id: 'criado', nome: 'Criado em', padrao: false, td: (c) => el('td', { class: 'suave', text: c.criado_em ? dataBR(c.criado_em) : '—' }) },
    { id: 'jornada', nome: 'Jornada', padrao: false, td: (c) => el('td', { style: 'min-width:120px' }, reguaDoCaso(c)) },
    { id: 'desfecho', nome: 'Desfecho', padrao: false, td: (c) => el('td', {}, c.desfecho ? selo(N.DESFECHOS?.[c.desfecho.resultado]?.nome || c.desfecho.resultado, { favoravel: 'assinado', desfavoravel: 'urgente', parcial: 'novo' }[tipoDesfecho(c)] || null) : '—') },
  ];
  /** Chave de ordenação de cada coluna (item 4) e o texto de cada célula no CSV (item 5). */
  const ORDEM_COLUNA = {
    caso: (c) => semFict(c.apelido).toLowerCase(), atencao: (c) => ordemDeUrgencia(c), beneficio: (c) => nomeBeneficio(c.beneficio), etapa: (c) => Object.keys(N.ETAPAS).indexOf(c.etapa),
    fase: (c) => c.fase, acao: (c) => c.proxima_acao?.data || '9999', prontidao: (c) => prontidao(c, true)?.texto || '~', prazo: (c) => c.prazo?.data || '9999', dias: (c) => c.parado_dias || 0,
    responsavel: (c) => semFict(c.responsavel || '~'), contrato: (c) => (c.assinatura === 'assinado' ? 0 : 1), criado: (c) => c.criado_em || '', desfecho: (c) => c.desfecho?.resultado || '~', jornada: (c) => Object.keys(N.ETAPAS).indexOf(c.etapa),
  };
  const CSV_COLUNA = {
    caso: (c) => semFict(c.apelido), atencao: (c) => atencao(c)?.texto || '', beneficio: (c) => nomeBeneficio(c.beneficio), etapa: (c) => nomeEtapa(c.etapa), fase: (c) => (c.fase === 'judicial' ? 'Judicial' : 'Administrativa'),
    acao: (c) => (c.proxima_acao?.descricao ? `${c.proxima_acao.descricao} (${c.proxima_acao.data})` : ''), prazo: (c) => (c.prazo ? `${c.prazo.descricao} (${c.prazo.data})` : ''),
    dias: (c) => `${c.parado_dias}${c.meta != null ? `/${c.meta}` : ''}`, responsavel: (c) => semFict(c.responsavel), contrato: (c) => (c.assinatura === 'assinado' ? 'assinado' : ''),
    criado: (c) => c.criado_em || '', prontidao: (c) => prontidao(c, true)?.texto || '', desfecho: (c) => N.DESFECHOS?.[c.desfecho?.resultado]?.nome || '', jornada: (c) => `${Object.keys(N.ETAPAS).indexOf(c.etapa) + 1}/${Object.keys(N.ETAPAS).length}`,
  };
  /** CSV genérico (item 56): cabeçalho e linhas de texto; separador ;, UTF-8 com BOM. */
  function baixarCsv(nome, cab, linhas) {
    const esc = (v) => `"${String(v ?? '').replace(/"/g, '""')}"`;
    const csv = '\ufeff' + [cab.map(esc).join(';'), ...linhas.map((l) => l.map(esc).join(';'))].join('\r\n');
    const a = el('a', { href: URL.createObjectURL(new Blob([csv], { type: 'text/csv;charset=utf-8' })), download: `${nome}-${HOJE}.csv` });
    document.body.append(a); a.click(); setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 500);
    avisar(`Planilha baixada (${nome}-${HOJE}.csv).`);
  }
  /** Exporta a lista como CSV (separador ;, UTF-8 com BOM para o Excel). Só o que está na tela: apelido, sem dado do cliente. */
  function exportarCsv(lista, nome) {
    const cols = ['caso', ...colunasVisiveis()];
    const cab = ['Caso', ...colunasVisiveis().map((id) => COLUNAS_LISTA.find((k) => k.id === id).nome)];
    const esc = (v) => `"${String(v ?? '').replace(/"/g, '""')}"`;
    const csv = '\ufeff' + [cab.map(esc).join(';'), ...lista.map((c) => cols.map((k) => esc(CSV_COLUNA[k](c))).join(';'))].join('\r\n');
    const a = el('a', { href: URL.createObjectURL(new Blob([csv], { type: 'text/csv;charset=utf-8' })), download: `${nome}-${HOJE}.csv` });
    document.body.append(a); a.click(); setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 500);
    avisar(`Planilha com ${lista.length} caso${lista.length === 1 ? '' : 's'} baixada (${nome}-${HOJE}.csv).`);
  }
  const larguras = () => { try { return JSON.parse(localStorage.getItem(`adv-larguras:${D.usuario?.login || 'demo'}`) || '{}'); } catch { return {}; } };
  const colunasPadrao = () => COLUNAS_LISTA.filter((k) => k.padrao !== false).map((k) => k.id);
  function colunasVisiveis() {
    try { const v = JSON.parse(localStorage.getItem(`adv-colunas:${D.usuario?.login || 'demo'}`) || 'null'); if (Array.isArray(v)) return v.filter((id) => COLUNAS_LISTA.some((k) => k.id === id)); } catch { /* padrão */ }
    return colunasPadrao();
  }
  /** Densidade da Lista: compacta (padrão) ou confortável. Guardada neste navegador, por pessoa. */
  const densidadeLista = () => { try { return localStorage.getItem(`adv-densidade:${D.usuario?.login || 'demo'}`) === 'confortavel' ? 'confortavel' : 'compacta'; } catch { return 'compacta'; } };
  const gravarDensidade = (v) => { try { localStorage.setItem(`adv-densidade:${D.usuario?.login || 'demo'}`, v); } catch { /* só nesta aba */ } };
  function abrirColunas(ancora) {
    popoverEm(ancora, 'colunas', 'Colunas visíveis', (redesenhar) => {
      const vis = colunasVisiveis();
      const salvar = (l) => { try { localStorage.setItem(`adv-colunas:${D.usuario?.login || 'demo'}`, JSON.stringify(l)); } catch { /* só nesta aba */ } conteudo(rota()); redesenhar(); };
      return [el('div', { slot: 'menu-cabecalho', 'data-titulo': true }, el('strong', { text: 'Colunas visíveis' })),
        // Densidade logo no topo (antes ficava no fim da lista e só aparecia rolando o menu).
        el('div', { slot: 'menu-grupo', style: 'padding:2px 6px 8px' }, el('div', { class: 'peq suave', text: 'Densidade da lista' }),
          el('div', { slot: 'toggle-group', role: 'group', 'aria-label': 'Densidade da lista', style: 'margin-top:4px' }, [['compacta', 'Compacta'], ['confortavel', 'Confortável']].map(([v, n]) =>
            el('button', { type: 'button', 'aria-pressed': String(densidadeLista() === v), on: { click: () => { gravarDensidade(v); conteudo(rota()); redesenhar(); } } }, n)))),
        el('div', { slot: 'menu-item', 'aria-disabled': 'true', class: 'suave' }, icone('lock'), 'Caso (sempre)'),
        COLUNAS_LISTA.map((k) => el('label', { slot: 'menu-item' }, el('input', { type: 'checkbox', checked: vis.includes(k.id), on: { change: (e) => salvar(e.target.checked ? COLUNAS_LISTA.map((x) => x.id).filter((id) => id === k.id || vis.includes(id)) : vis.filter((id) => id !== k.id)) } }), k.nome)),
        el('div', { slot: 'menu-separador' }),
        el('button', { type: 'button', slot: 'menu-item', on: { click: () => { try { localStorage.removeItem(`adv-colunas:${D.usuario?.login || 'demo'}`); } catch { /* nada */ } conteudo(rota()); redesenhar(); } } }, icone('rotate-ccw'), 'Restaurar padrão')];
    }, 240);
  }
  /** Arrastar com o mouse para rolar de lado (não há barra visível). Toque e trackpad já rolam sozinhos. */
  function arrastarParaRolar(quadro) {
    let inicio = null; let arrastou = false;
    quadro.addEventListener('pointerdown', (e) => {
      arrastou = false;
      if (e.pointerType !== 'mouse' || e.button !== 0 || quadro.scrollWidth <= quadro.clientWidth || e.target.closest('button, a, input, label, [role="separator"]')) return;
      inicio = { x: e.clientX, rolagem: quadro.scrollLeft };
    });
    quadro.addEventListener('pointermove', (e) => {
      if (!inicio) return;
      if (!(e.buttons & 1)) { inicio = null; return; }
      const andou = e.clientX - inicio.x;
      if (!arrastou && Math.abs(andou) < 6) return;
      if (!arrastou) { arrastou = true; quadro.setPointerCapture(e.pointerId); quadro.toggleAttribute('data-arrastando', true); }
      quadro.scrollLeft = inicio.rolagem - andou;
    });
    const soltar = () => { inicio = null; quadro.removeAttribute('data-arrastando'); };
    quadro.addEventListener('pointerup', soltar);
    quadro.addEventListener('pointercancel', soltar);
    // Quem arrastou não quis abrir o caso.
    quadro.addEventListener('click', (e) => { if (arrastou) { e.stopPropagation(); e.preventDefault(); arrastou = false; } }, true);
  }
  /* ---------- Edição na célula da Lista: o próprio valor é o botão; grava pelas mesmas ações da ficha ---------- */
  const celulaEditavel = (rotulo, valor, abrir) => {
    const valorTexto = typeof valor === 'string' ? valor : (valor?.textContent || '').trim();
    return el('button', { type: 'button', slot: 'celula-editar', 'aria-haspopup': 'dialog', 'aria-label': valorTexto ? `${valorTexto} — ${rotulo}` : rotulo, title: rotulo, disabled: MODO_API && E.gravando, on: { click: (e) => { e.stopPropagation(); abrir(e.currentTarget); } } }, valor, icone('pencil'));
  };
  const itemDeCelula = (texto, atual, escolher) => el('button', { type: 'button', slot: 'menu-item', 'aria-current': atual ? 'true' : null, on: { click: escolher } }, el('span', { text: texto }), atual ? icone('check') : null);
  function editarAcaoNaCelula(c, ancora) {
    popoverEm(ancora, 'celula', `Próxima ação de ${semFict(c.apelido)}`, (_, fechar) => {
      const atual = c.proxima_acao || {};
      const desc = el('input', { required: true, maxlength: 200, value: atual.descricao || '', placeholder: 'O que precisa ser feito', 'aria-label': 'O que fazer' });
      const data = el('input', { type: 'date', required: true, min: HOJE, value: atual.data && atual.data >= HOJE ? atual.data : '', 'aria-label': 'Quando' });
      const form = el('form', { slot: 'celula-form', on: { submit: (e) => {
        e.preventDefault();
        const d = desc.value.trim();
        if (!d) { desc.focus(); return; }
        fechar();
        fazer(`adv caso proxima --caso casos/${c.id} --descricao "${d}" --data ${data.value}`, { acao: 'remarcar', casos: [c.id], data: data.value, descricao: d }).catch(() => {});
      } } }, desc, data, el('button', { slot: 'button', type: 'submit', 'data-variante': 'primario' }, 'Salvar'));
      setTimeout(() => desc.focus(), 0);
      return form;
    }, 300);
  }
  function editarEtapaNaCelula(c, ancora) {
    popoverEm(ancora, 'celula', `Etapa de ${semFict(c.apelido)}`, (_, fechar) => Object.keys(N.ETAPAS).filter((e) => e !== 'encerrado').map((e) => itemDeCelula(nomeEtapa(e), e === c.etapa, () => { fechar(); moverCaso(c, e); })), 220);
  }
  function editarResponsavelNaCelula(c, ancora) {
    popoverEm(ancora, 'celula', `Responsável por ${semFict(c.apelido)}`, (_, fechar) => [...pessoasDaEquipe(), ''].map((p) => itemDeCelula(p ? semFict(p) : 'Sem responsável', (c.responsavel || '') === p, () => {
      fechar();
      if ((c.responsavel || '') !== p) fazer(`adv caso responsavel --caso casos/${c.id} --nome "${p}"`, { acao: 'caso_responsavel', caso: c.id, nome: p }).catch(() => {});
    })), 220);
  }
  function tabelaCasos(lista) {
    const cols = colunasVisiveis().map((id) => COLUNAS_LISTA.find((k) => k.id === id));
    const ord = E.ordemLista || null;
    if (!ord) lista = [...lista].sort((a, b) => ordemDeUrgencia(a).localeCompare(ordemDeUrgencia(b)));
    if (ord && ORDEM_COLUNA[ord.col]) {
      const f = ORDEM_COLUNA[ord.col];
      lista = [...lista].sort((a, b) => { const x = f(a); const y = f(b); return (x < y ? -1 : x > y ? 1 : 0) * (ord.dir === 'desc' ? -1 : 1); });
    }
    const W = larguras();
    // Com uma coluna redimensionada a tabela passa a largura fixa: as outras precisam de largura própria, senão espremem.
    const PADRAO = { caso: 240, atencao: 165, beneficio: 180, etapa: 150, fase: 130, acao: 400, prontidao: 165, prazo: 110, dias: 120, responsavel: 150, contrato: 120, criado: 120, jornada: 140, desfecho: 140 };
    const fixas = Object.keys(W).length > 0;
    // A Próxima ação tem largura padrão mesmo sem coluna redimensionada (04/12/2026: 280 → 400, para a frase caber).
    const largura = (id) => W[id] || (fixas ? PADRAO[id] || 140 : id === 'acao' ? PADRAO.acao : null);
    // A última coluna reserva 44 px à direita para o Abrir, que flutua por cima: a reserva soma à largura escolhida,
    // senão o conteúdo dela (o selo do contrato, por exemplo) fica cortado debaixo dos botões.
    const ultima = cols.length ? cols.at(-1).id : 'caso';
    const reserva = (id) => (id === ultima ? 44 : 0);
    const total = fixas ? ['caso', ...cols.map((k) => k.id)].reduce((s, id) => s + largura(id) + reserva(id), 40) : 0; // 40: a seleção (o Abrir flutua, largura 0)
    const cabecalho = (id, nome) => {
      const ativo = ord?.col === id;
      const th = el('th', { scope: 'col', 'aria-sort': ativo ? (ord.dir === 'desc' ? 'descending' : 'ascending') : null, style: largura(id) ? `width:${largura(id) + reserva(id)}px${fixas ? '' : `;min-width:${largura(id) + reserva(id)}px`}` : null },
        el('button', { type: 'button', slot: 'ordenar', title: `Ordenar por ${nome}`, on: { click: () => { E.ordemLista = ativo && ord.dir === 'asc' ? { col: id, dir: 'desc' } : ativo && ord.dir === 'desc' ? null : { col: id, dir: 'asc' }; conteudo(rota()); } } },
          nome, icone(ativo ? (ord.dir === 'desc' ? 'chevron-down' : 'chevron-up') : 'chevrons-up-down')));
      // Alça para redimensionar (item 3): arrasta e guarda a largura no navegador.
      // Limites e largura atual anunciados ao leitor de tela (LíderHub: aria-valuenow/min/max na alça; referencia-ui/22).
      const alca = el('span', { slot: 'record-table-resize-handle', role: 'separator', 'aria-orientation': 'vertical', 'aria-label': `Redimensionar coluna ${nome}`, 'aria-valuemin': '70', 'aria-valuemax': '600', 'aria-valuenow': String(largura(id) || 160), tabindex: '0',
        on: { focus: () => alca.setAttribute('aria-valuenow', String(Math.round(th.getBoundingClientRect().width) - reserva(id))) } });
      const guardar = (w) => { const l = larguras(); l[id] = Math.max(70, Math.min(600, Math.round(w - reserva(id)))); try { localStorage.setItem(`adv-larguras:${D.usuario?.login || 'demo'}`, JSON.stringify(l)); } catch { /* só nesta aba */ } th.style.width = `${l[id] + reserva(id)}px`; alca.setAttribute('aria-valuenow', String(l[id])); };
      alca.addEventListener('pointerdown', (e) => {
        e.preventDefault(); alca.setPointerCapture(e.pointerId);
        const x0 = e.clientX; const w0 = th.getBoundingClientRect().width;
        const mover = (ev) => { th.style.width = `${Math.max(70 + reserva(id), w0 + ev.clientX - x0)}px`; };
        const soltar = (ev) => { alca.removeEventListener('pointermove', mover); alca.removeEventListener('pointerup', soltar); guardar(w0 + ev.clientX - x0); };
        alca.addEventListener('pointermove', mover); alca.addEventListener('pointerup', soltar);
      });
      alca.addEventListener('keydown', (e) => { if (e.key === 'ArrowLeft' || e.key === 'ArrowRight') { e.preventDefault(); guardar(th.getBoundingClientRect().width + (e.key === 'ArrowRight' ? 16 : -16)); } });
      th.append(alca);
      return th;
    };
    E.sequenciaCasos = lista.map((c) => c.id); // a gaveta do caso anda nesta ordem (anterior e próximo)
    // Teclado (LíderHub, referencia-ui/22): ↑ ↓ andam entre as linhas, Home e End vão à primeira e à última, Enter abre.
    const andarNaLista = (e) => {
      const tr = e.currentTarget;
      const alvo = { ArrowDown: tr.nextElementSibling, ArrowUp: tr.previousElementSibling, Home: tr.parentElement.firstElementChild, End: tr.parentElement.lastElementChild }[e.key];
      if (!alvo) return;
      e.preventDefault();
      focarLinha(alvo);
    };
    const linhas = lista.map((c) => el('tr', { 'data-estado': estadoCaso(c), 'data-id': c.id, tabindex: '0', on: { click: (e) => { if (e.target.type !== 'checkbox') ir(`casos/${encodeURIComponent(c.id)}`); }, keydown: (e) => { if (e.target !== e.currentTarget) return; if (e.key === 'Enter') ir(`casos/${encodeURIComponent(c.id)}`); else andarNaLista(e); } } },
      // A célula inteira marca (auditoria de UX, 04/12/2026): a caixa sozinha tem 16 px.
      el('td', { on: { click: (e) => { if (e.target !== e.currentTarget) return; e.stopPropagation(); e.currentTarget.firstChild.click(); } } }, el('input', { type: 'checkbox', checked: E.marcados.has(c.id), 'aria-label': `Marcar ${semFict(c.apelido)}`, on: { change: (e) => marcar(c, e.target.checked) } })),
      // LíderHub (referencia-ui/23): o que falta vai na linha de apoio, sob o nome, quando a coluna Prontidão não está à mostra.
      (() => {
        const comBen = !cols.some((k) => k.id === 'beneficio');
        const p = cols.some((k) => k.id === 'prontidao') ? null : prontidao(c, true);
        // A pendência vem primeiro: se a linha não cabe, a reticência corta o benefício, não o que falta.
        const apoio = [p ? el('span', { slot: 'caso-pendencia', 'data-estado': p.estado, title: p.titulo || p.texto, text: p.curto || p.texto }) : null, comBen ? nomeBeneficio(c.beneficio) : null].filter(Boolean);
        return el('td', { title: [semFict(c.apelido), nomeBeneficio(c.beneficio), p?.titulo || p?.texto].filter(Boolean).join(' · ') }, el('strong', { slot: 'caso-nome' }, ...fict(c.apelido)),
          apoio.length ? el('span', { slot: 'caso-beneficio' }, ...apoio.flatMap((x, i) => (i ? [' · ', x] : [x]))) : null);
      })(),
      cols.map((k) => k.td(c)),
      // Ações na linha (aparecem ao passar o mouse ou com o foco na linha): o mais usado sem abrir o caso.
      el('td', { slot: 'abrir-celula' }, el('span', { slot: 'acoes-linha' },
        c.etapa !== 'encerrado' ? el('button', { type: 'button', title: 'Remarcar ação', 'aria-label': `Remarcar a ação de ${semFict(c.apelido)}`, disabled: MODO_API && E.gravando, on: { click: (e) => { e.stopPropagation(); remarcar([c]); } } }, icone('calendar')) : null,
        el('button', { type: 'button', title: 'Nova anotação', 'aria-label': `Anotar em ${semFict(c.apelido)}`, on: { click: (e) => { e.stopPropagation(); anotar([c]); } } }, icone('sticky-note')),
        c.contato ? el('a', { href: `#/atendimento/todas/${encodeURIComponent(c.contato)}`, title: 'Abrir a conversa', 'aria-label': `Abrir a conversa de ${semFict(c.apelido)}`, on: { click: (e) => e.stopPropagation() } }, icone('message-circle')) : null,
        el('a', { href: `#/casos/${encodeURIComponent(c.id)}`, 'aria-label': `Abrir ${semFict(c.apelido)}`, title: 'Abrir', tabindex: '-1' }, icone('maximize-2'))))));
    const todos = lista.length && lista.every((c) => E.marcados.has(c.id));
    const quadro = el('div', { slot: 'record-table-frame' },
      el('table', { slot: 'record-table', 'data-cartoes': '', 'data-lista-casos': '', 'data-compacta': true, 'data-confortavel': densidadeLista() === 'confortavel' ? true : null, 'data-larguras': fixas ? true : null, style: fixas ? `min-width:${total}px` : null },
        el('thead', {}, el('tr', {}, el('th', { scope: 'col', style: fixas ? 'width:40px' : null }, el('input', { type: 'checkbox', checked: Boolean(todos), 'aria-label': 'Marcar todos da lista', on: { change: (e) => { for (const c of lista) e.target.checked ? E.marcados.add(c.id) : E.marcados.delete(c.id); conteudo(rota()); } } })),
          cabecalho('caso', 'Caso'), cols.map((k) => cabecalho(k.id, k.nome)), el('th', { scope: 'col', slot: 'abrir-celula' }, el('span', { class: 'sr', text: 'Abrir' })))),
        el('tbody', {}, linhas)));
    arrastarParaRolar(quadro);
    marcarRolagem(quadro); // sem barra visível: o degradê na borda direita mostra que há mais colunas
    return quadro;
  }


  // ---------- Relatório (padrão do LíderHub: abas Visão geral · Equipe · Perda, cartões com dica e minigráfico, funil clicável) ----------
  const ABAS_RELATORIO = [['geral', 'Visão geral'], ['equipe', 'Equipe'], ['desfechos', 'Desfechos']];
  const ATALHOS_PERIODO = [['hoje', 'Hoje'], ['semana', 'Esta semana'], ['7', 'Últimos 7 dias'], ['30', 'Últimos 30 dias'], ['90', 'Últimos 90 dias'], ['mes', 'Este mês'], ['personalizado', 'Personalizado']];
  /** Período do Funil (Kanban e Lista): o mesmo popover do Relatório, com estado próprio e "Todo o período" por padrão. */
  const PF = () => ({ periodo: E.periodoFunil || 'tudo', base: E.baseFunil || 'entrada', de: E.deFunil || '', ate: E.ateFunil || '' });
  function noPeriodoFunil(c) {
    const p = PF();
    if (p.periodo === 'tudo') return true;
    const [de, ate] = intervaloDoPeriodo(p.periodo, p.de, p.ate);
    const d = p.base === 'encerramento' ? c.encerrado_em : c.criado_em;
    return Boolean(d) && d >= de && d <= ate;
  }
  const somaDias = (iso, n) => new Date(Date.parse(`${iso}T12:00:00Z`) + n * 86_400_000).toISOString().slice(0, 10);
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
  const pct = (a, b) => (b ? `${Math.round((a / b) * 100)}%` : '—');
  const reais = (v) => v.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' });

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
  /**
   * Cartão de número: ícone, rótulo com dica, número grande, linha de apoio e minigráfico opcional. Sem número (null ou
   * "—"), o cartão diz por quê (item 130; LíderHub: "— sem registro", "nenhuma avaliação no período"): `semDado`.
   */
  const semNumero = (v) => v == null || v === '—';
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
        el('label', {}, 'De', el('input', { slot: 'input', type: 'date', value: de, max: HOJE, on: { change: (e) => { E[K.de] = e.target.value; conteudo(rota()); } } })),
        el('label', {}, 'Até', el('input', { slot: 'input', type: 'date', value: ate, max: HOJE, on: { change: (e) => { E[K.ate] = e.target.value; conteudo(rota()); } } })),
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
      desenhoDoFunil(etapas, chegou, pulou, media, coorte.length));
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
          return el('span', { slot: 'report-funnel-passagem', 'data-pulou': pulou[i] ? '' : null, style: `left:${i * L}px`, 'aria-hidden': 'true', title: pulou[i] ? `${pulou[i]} caso(s) pularam ${nomeEtapa(e)}` : `De ${nomeEtapa(etapas[i - 1])} para ${nomeEtapa(e)}` },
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
  const CORES_PESSOA = ['var(--primaria)', 'var(--assinado-ink)', 'var(--novo-ink)', 'var(--pendente-ink)', 'var(--urgente-ink)', '#7c6fd6', '#2f9e9e', '#b0743a'];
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

