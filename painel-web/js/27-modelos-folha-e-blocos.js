
  /** Ficha que não se edita por dentro (campo, lacuna, precedente, início e fim de condição): entra e sai inteira. */
  function fichaFolha(tipo, v) {
    const conhecidos = new Set((D.campos_modelo || []).flatMap((g) => g.campos));
    const desconhecido = tipo === 'campo' && (D.campos_modelo || []).length && !conhecidos.has(v) && !v.endsWith('.*');
    const [ic, texto, dica] = tipo === 'campo' ? ['braces', nomeCampo(v), `${v}: ${origemCampo(v)}${desconhecido ? ' O adv não conhece este campo: vira [lacuna] na peça.' : ''}`]
      : tipo === 'lacuna' ? ['square-dashed', rotuloLacuna(v), `${v}: a advogada completa na peça.`]
        : tipo === 'pesquisa' ? ['book-open-text', v, `Precedente a conferir pelo pesquisador: [[pesquisa: ${v}]]`]
          : tipo === 'se' ? ['git-branch', `Só se: ${v}`, `Daqui até o "fim", só entra na peça se: ${v}`]
            : ['git-branch', 'fim', 'Fim do trecho condicional'];
    return el('span', { 'data-ficha': tipo, 'data-v': v, 'data-desconhecido': desconhecido || null, contentEditable: 'false', title: dica }, icone(ic), el('span', { text: texto }));
  }
  function folhaDoTexto(md) {
    return FolhaMd.analisarTexto(md).map((s) => {
      let n = s.t === 'texto' ? document.createTextNode(s.v.replace(/\n/g, ' ')) : s.t === 'codigo' ? el('code', { text: s.v }) : fichaFolha(s.t, s.v);
      if (s.i) n = el('em', {}, n);
      if (s.b) n = el('strong', {}, n);
      return n;
    });
  }
  function folhaDoBloco(b) {
    let n;
    if (b.tipo === 'titulo') n = el(`h${Math.min(4, b.nivel)}`, { 'data-nivel': b.nivel > 4 ? b.nivel : null }, folhaDoTexto(b.texto));
    else if (b.tipo === 'paragrafo') n = el('p', {}, folhaDoTexto(b.texto));
    else if (b.tipo === 'nota') n = el('blockquote', { title: 'Nota do modelo: orienta quem usa; não é texto da peça' }, b.paragrafos.map((p) => el('p', {}, folhaDoTexto(p))));
    else if (b.tipo === 'lista') {
      const ord = /\d/.test(b.itens[0]?.marcador || '');
      n = el(ord ? 'ol' : 'ul', {}, b.itens.map((it) => el('li', { 'data-recuo': it.recuo || null, 'data-antes': it.antes || null, 'data-ord': /\d/.test(it.marcador) !== ord ? (ord ? 'nao' : 'sim') : null }, folhaDoTexto(it.texto))));
    } else if (b.tipo === 'tabela') {
      n = el('table', {}, el('thead', {}, el('tr', {}, b.cabecalho.map((c) => el('th', {}, folhaDoTexto(c))))),
        el('tbody', {}, b.linhas.map((l) => el('tr', {}, b.cabecalho.map((_, i) => el('td', {}, folhaDoTexto(l[i] || '')))))));
    } else if (b.tipo === 'linha') n = el('hr', { contentEditable: 'false' });
    else if (b.tipo === 'quebra') n = blocoQuebra();
    else if (b.tipo === 'assinatura') n = blocoAssinatura(b.rotulo);
    else if (b.tipo === 'condicional') n = secaoCondicional(b.condicao, (b.filhos || []).map(folhaDoBloco));
    else n = el('pre', { 'data-tecnico': '', contentEditable: 'false', title: 'Trecho técnico: mude no modo Markdown' }, (b.bruto || []).join('\n'));
    n._bloco = b;
    return n;
  }
  /**
   * Quebra de página (LíderHub: `separator-horizontal` "Quebra de página"): no arquivo, `<!-- QUEBRA DE PÁGINA -->`; na
   * folha, uma linha tracejada; no Imprimir / salvar PDF, o que vem depois começa na página seguinte.
   */
  const blocoQuebra = () => el('div', { 'data-quebra': '', contentEditable: 'false', title: 'Quebra de página: o que vem depois começa na página seguinte' },
    el('span', { text: 'Quebra de página' }));
  function blocoAssinatura(rotulo) {
    const b = el('div', { 'data-assinatura': '', 'data-rotulo': rotulo, contentEditable: 'false', draggable: 'true', title: 'Arraste para mudar a assinatura de lugar' },
      el('span', { 'data-assinatura-dica': '', 'aria-hidden': 'true', text: 'Arraste para mover' }), el('span', { 'data-assinatura-linha': '', 'aria-hidden': 'true' }),
      el('button', { type: 'button', 'data-assinatura-rotulo': '', title: 'Mudar quem assina ou tirar', text: rotulo, on: { click: (e) => menuAssinatura(e.currentTarget, b) } }));
    return b;
  }
  function menuAssinatura(ancora, bloco) {
    const ed = E.editorModelo; if (!ed?.folha || ed.folha.contentEditable !== 'true') return;
    popoverEm(ancora, 'assinatura', 'Quem assina aqui', (r, fechar) => {
      const campo = el('input', { value: bloco.dataset.rotulo, maxlength: '80', 'aria-label': 'Quem assina', placeholder: 'ex.: CONTRATANTE' });
      const aplicar = () => { const v = campo.value.replace(/\s+/g, ' ').trim(); if (!v) return; bloco.dataset.rotulo = v; bloco.querySelector('[data-assinatura-rotulo]').textContent = v; fechar(); folhaMudou(ed); };
      campo.addEventListener('keydown', (e) => { if (e.key === 'Enter') { e.preventDefault(); aplicar(); } });
      queueMicrotask(() => { campo.focus(); campo.select(); });
      return [el('p', { class: 'peq suave', style: 'padding:4px 8px', text: 'O nome embaixo da linha. Para mudar de lugar, arraste a assinatura na folha.' }),
        el('div', { class: 'linha', style: 'gap:6px;padding:4px 8px' }, campo, botao('Aplicar', { variante: 'primario', on: { click: aplicar } })),
        el('button', { type: 'button', slot: 'menu-item', on: { click: () => { fechar(); bloco.remove(); folhaMudou(ed); } } }, icone('x'), 'Tirar a assinatura')];
    }, 320);
  }
  function secaoCondicional(condicao, filhos) {
    const s = el('section', { 'data-condicional': '', 'data-condicao': condicao });
    const cab = el('div', { 'data-se-cabeca': '', contentEditable: 'false' }, icone('git-branch'), el('span', { class: 'peq', text: 'Só entra na peça se:' }),
      el('button', { type: 'button', 'data-se-condicao': '', title: 'Mudar a condição ou tirar', text: condicao, on: { click: (e) => menuCondicao(e.currentTarget, s) } }));
    s.append(cab, ...(filhos.length ? filhos : [el('p', {}, el('br'))]));
    return s;
  }
  function menuCondicao(ancora, secao) {
    const ed = E.editorModelo; if (!ed?.folha || ed.folha.contentEditable !== 'true') return;
    popoverEm(ancora, 'condicao', 'Condição do trecho', (r, fechar) => {
      const campo = el('input', { value: secao.dataset.condicao, maxlength: '120', 'aria-label': 'Condição', placeholder: 'ex.: tempo especial' });
      const aplicar = () => { const v = campo.value.trim(); if (!v) return; secao.dataset.condicao = v; secao.querySelector('[data-se-condicao]').textContent = v; fechar(); folhaMudou(ed); };
      campo.addEventListener('keydown', (e) => { if (e.key === 'Enter') { e.preventDefault(); aplicar(); } });
      queueMicrotask(() => campo.focus());
      return [el('p', { class: 'peq suave', style: 'padding:4px 8px', text: 'O redator usa o trecho só quando o caso cumpre a condição; senão, tira.' }),
        el('div', { class: 'linha', style: 'gap:6px;padding:4px 8px' }, campo, botao('Aplicar', { variante: 'primario', on: { click: aplicar } })),
        el('button', { type: 'button', slot: 'menu-item', on: { click: () => { fechar(); secao.querySelector('[data-se-cabeca]').remove(); secao.replaceWith(...secao.childNodes); folhaMudou(ed); } } }, icone('x'), 'Tirar a condição (o texto fica)')];
    }, 320);
  }

  /** A folha mudou: passa para o Markdown (com pausa curta) e atualiza o painel ao lado e o botão Salvar. */
  function folhaMudou(ed, ja) {
    clearTimeout(ed.tFolha);
    const fazer = () => {
      if (!ed.folha?.isConnected) return;
      ed.texto = FolhaMd.serializar({ blocos: blocosDaFolha(ed.folha), finalComQuebra: ed.doc?.finalComQuebra, brancosNoFim: ed.doc?.brancosNoFim });
      estadoDoEditor(ed); atualizarPreviaModelo(ed);
    };
    if (ja) fazer(); else ed.tFolha = setTimeout(fazer, 250);
  }
  function estadoDoEditor(ed) {
    const sujo = ed.texto !== ed.original;
    if (ed.botaoSalvar && !E.gravando) ed.botaoSalvar.disabled = !sujo;
    if (ed.pendencia) ed.pendencia.textContent = ed.texto === null ? 'Lendo o modelo…' : sujo ? 'Alterações não salvas' : 'Sem alterações para salvar.';
    if (ed.pendencia) ed.pendencia.toggleAttribute('data-sujo', sujo);
  }
  /** Antes de salvar, sair ou trocar de modo: o que está na folha vai para o texto agora, sem esperar a pausa. */
  const descarregarFolha = (ed) => { if (ed?.modo !== 'markdown' && ed?.folha?.isConnected && ed.tFolha) { clearTimeout(ed.tFolha); ed.tFolha = null; folhaMudou(ed, true); } };

  /**
   * Etiquetas no cabeçalho do editor (LíderHub: "Pôr etiqueta", combobox com "Buscar ou criar etiqueta"): marcar ou
   * desmarcar grava na hora (ação modelo_etiquetas, só a advogada), sem mexer no texto em edição.
   */
  function etiquetasNoEditor(m, d0, pode) {
    const caixa = el('span', { slot: 'editor-etiquetas' });
    const desenhar = () => {
      const atuais = detalheModelo(m).etiquetas || [];
      caixa.replaceChildren(
        ...atuais.map((t) => el('span', { slot: 'chip-ajuste', text: t })),
        pode ? el('button', { type: 'button', slot: 'editor-etiquetas-botao', 'aria-haspopup': 'dialog', 'aria-label': 'Etiquetas do modelo', on: { click: (e) => abrir(e.currentTarget) } },
          icone('tag'), atuais.length ? null : el('span', { text: 'Pôr etiqueta' })) : null);
    };
    const gravar = async (lista) => {
      if (!MODO_API) { avisar('No protótipo as etiquetas não se gravam.'); return; }
      try {
        const r = await postarAcao({ acao: 'modelo_etiquetas', modelo: m, etiquetas: lista });
        const x = (D.modelos_detalhe || []).find((y) => y.id === m); if (x) x.etiquetas = lista; else (D.modelos_detalhe ||= []).push({ ...d0, etiquetas: lista });
        avisar(r.mensagem); desenhar();
      } catch (e) { avisar(`Não gravou: ${e.message}`, null, null, true); }
    };
    const abrir = (ancora) => popoverEm(ancora, 'etiquetas-modelo', 'Etiquetas do modelo', (redesenhar, fechar) => {
      const busca = el('input', { type: 'search', placeholder: 'Buscar ou criar etiqueta', maxlength: '30', 'aria-label': 'Buscar ou criar etiqueta' });
      const lista = el('div', { role: 'listbox', 'aria-multiselectable': 'true', 'aria-label': 'Etiquetas' });
      const montar = () => {
        const atuais = detalheModelo(m).etiquetas || [];
        const todas = [...new Set([...(D.modelos_detalhe || []).flatMap((x) => x.etiquetas || []), ...atuais])].sort((a, b) => a.localeCompare(b, 'pt-BR'));
        const q = busca.value.trim().replace(/,/g, '');
        const vis = todas.filter((t) => !q || t.toLowerCase().includes(q.toLowerCase()));
        const criar = q && !todas.some((t) => t.toLowerCase() === q.toLowerCase());
        lista.replaceChildren(
          ...vis.map((t) => { const sel = atuais.includes(t); return el('button', { type: 'button', slot: 'menu-item', role: 'option', 'aria-selected': String(sel),
            on: { click: async () => { await gravar(sel ? atuais.filter((x) => x !== t) : [...atuais, t]); montar(); } } }, icone(sel ? 'check' : 'tag'), t); }),
          criar ? el('button', { type: 'button', slot: 'menu-item', on: { click: async () => { if (atuais.length >= 8) { avisar('Até 8 etiquetas por modelo.'); return; } await gravar([...atuais, q]); busca.value = ''; montar(); } } }, icone('plus'), `Criar "${q}"`) : null,
          !vis.length && !criar ? el('p', { class: 'peq suave', style: 'padding:6px 8px', text: 'Nenhuma etiqueta ainda. Digite um nome para criar.' }) : null);
      };
      busca.addEventListener('input', montar);
      busca.addEventListener('keydown', (e) => { if (e.key === 'Enter') { e.preventDefault(); lista.querySelector('button')?.click(); } });
      montar(); queueMicrotask(() => busca.focus());
      return [el('div', { style: 'padding:4px 6px' }, busca), lista];
    }, 280);
    desenhar();
    return caixa;
  }
