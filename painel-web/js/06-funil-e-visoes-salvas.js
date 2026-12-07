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
      // Celular (item 288): título, visões e [+] na primeira linha; filtros, período e o resto numa faixa abaixo, que rola.
      el('div', { slot: 'toolbar-extra' },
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
      lerVisoes().length ? null : botao('Salvar visão', { variante: 'fantasma', soIcone: true, icone: 'bookmark-plus', on: { click: novaVisao } })),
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

  const chaveVisoes = () => `adv-visoes:${D.usuario?.login || semFict(D.usuario?.nome) || 'demo'}`;
  function lerVisoes() { try { const v = JSON.parse(localStorage.getItem(chaveVisoes()) || '[]'); return Array.isArray(v) ? v : []; } catch { return []; } }
  function gravarVisoes(v) { try { localStorage.setItem(chaveVisoes(), JSON.stringify(v)); return true; } catch { avisar('Este navegador não deixou guardar a visualização.'); return false; } }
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
