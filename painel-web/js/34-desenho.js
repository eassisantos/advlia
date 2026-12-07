  // ---------- desenho ----------
  /** Foca uma linha da Lista de casos e a deixa à vista, abaixo do cabeçalho fixo e acima da barra de ações. */
  function focarLinha(tr) {
    tr.focus({ preventScroll: true });
    const q = tr.closest('[data-slot="record-table-frame"]');
    if (!q || q.scrollHeight <= q.clientHeight) { tr.scrollIntoView({ block: 'nearest' }); return; }
    const qr = q.getBoundingClientRect(); const r = tr.getBoundingClientRect();
    const topo = qr.top + (q.querySelector('thead')?.getBoundingClientRect().height || 0);
    const base = qr.bottom - (document.querySelector('[data-slot="bulk-actions-bar"]') ? 72 : 0);
    if (r.top < topo) q.scrollTop -= topo - r.top; else if (r.bottom > base) q.scrollTop += r.bottom - base;
  }
  function desenhar(focar) {
    let r = rota();
    // #/lia: a Lia em tela cheia sobre a última tela (a de trás continua desenhada).
    const cheia = r[0] === 'lia';
    if (cheia) r = E.fundo && E.fundo[0] !== 'lia' ? E.fundo : ['escritorio', 'hoje'];
    // Saiu da tela cheia por um link (trilho, busca, sino): a Lia fecha e a tela nova aparece inteira (auditoria visual, 07/12/2026).
    else if (LIA.cheia) fecharLia({ focarBotao: false });
    const k = casoDaRota(r);
    if (!k) E.fundo = r;
    const mainAntes = document.getElementById('conteudo');
    const quadro = mainAntes?.querySelector('[data-slot="record-table-frame"]:has(> table[data-lista-casos])');
    E.rolagemLista = quadro ? { tela: mainAntes.dataset.tela, pos: [quadro.scrollLeft, quadro.scrollTop] } : null;
    casca(k ? fundo() : r);
    conteudo(r);
    if (cheia) abrirLia({ cheia: true, focar: !LIA.cheia });
    else if (liaAberta()) { lugarDaLia(); if (LIA.vista === 'inicio' && !LIA.conversa) desenharLia(); }
    // A gaveta do caso fechou: o foco volta à linha do último caso visto (LíderHub: Esc devolve o foco à linha).
    if (k) E.voltarAoCaso = k.id;
    else if (E.voltarAoCaso) {
      const tr = document.querySelector(`table[data-lista-casos] tr[data-id="${CSS.escape(E.voltarAoCaso)}"]`);
      E.voltarAoCaso = null;
      if (tr) { focarLinha(tr); return; }
    }
    if (focar && !k && !cheia) document.getElementById('conteudo')?.focus({ preventScroll: true });
  }
  let rotaAtual = location.hash;
  window.addEventListener('hashchange', () => {
    // Item 24: sair de Alertas e sons com alteração não salva pergunta antes (LíderHub: "Descartar alterações?"). Metas e
    // limites também (auditoria de 05/12/2026: o rascunho ficava guardado sem aviso).
    const guarda = [
      { em: '#/config/alertas', mudou: () => E.rascunhoAlertas && D && JSON.stringify(E.rascunhoAlertas) !== JSON.stringify(lerAlertas()), texto: 'Os sons que você mudou em Alertas e sons ainda não foram salvos.', descartar: () => { E.rascunhoAlertas = null; } },
      { em: '#/config/metas', mudou: () => E.rascunhoMetas && E.metasMudadas > 0, texto: () => `${E.metasMudadas} etapa${E.metasMudadas > 1 ? 's' : ''} de Metas e limites com mudança não salva.`, descartar: () => { E.rascunhoMetas = null; E.metasMudadas = 0; } },
    ].find((g) => rotaAtual.startsWith(g.em) && !location.hash.startsWith(g.em) && g.mudou());
    if (guarda) {
      const destino = location.hash;
      history.replaceState(null, '', rotaAtual);
      // Item 306: a pergunta já está aberta (segunda tentativa de sair): não abre outra por cima, só guarda o destino novo.
      const aberta = document.querySelector('dialog[open][data-guarda-saida]');
      if (aberta) { aberta.dataset.destino = destino; return; }
      const d = el('dialog', { slot: 'dialog', role: 'alertdialog', 'data-guarda-saida': '', 'data-destino': destino, 'aria-labelledby': 'dlg-t' }, el('form', { method: 'dialog' },
        el('div', { slot: 'dialog-corpo' }, el('h2', { id: 'dlg-t', text: 'Descartar alterações?' }), el('p', { class: 'suave', text: typeof guarda.texto === 'function' ? guarda.texto() : guarda.texto })),
        el('div', { slot: 'dialog-pe' }, el('button', { slot: 'button', 'data-variante': 'contorno', type: 'submit', value: 'ficar' }, 'Continuar editando'), el('button', { slot: 'button', 'data-variante': 'perigo', type: 'submit', value: 'descartar' }, 'Descartar'))));
      d.addEventListener('close', () => { const v = d.returnValue; d.remove(); if (v === 'descartar') { guarda.descartar(); location.hash = d.dataset.destino || destino; } });
      document.body.append(d); abrirPergunta(d, 'ficar');
      return;
    }
    if (E.editorModelo?.folha && rotaAtual.startsWith('#/documentos/modelos/editar/')) descarregarFolha(E.editorModelo);
    // Editor de modelo com texto não salvo: pergunta antes ("Sair sem salvar?", foco em Ficar; LíderHub doc 21).
    if (E.editorModelo && rotaAtual.startsWith('#/documentos/modelos/editar/') && !location.hash.startsWith(`#/documentos/modelos/editar/${E.editorModelo.id}`) && E.editorModelo.texto !== null && E.editorModelo.texto !== E.editorModelo.original) {
      const destino = location.hash;
      history.replaceState(null, '', rotaAtual);
      sairDoEditorModelo(() => { location.hash = destino; });
      return;
    }
    // Sair da campanha com alteração não salva pergunta (o LíderHub sai direto e perde: falha que não copiamos).
    const edAberto = E.mkt?.ed;
    const naCampanha = (h) => edAberto && h.split('?')[0] === `#/marketing/anuncios/${encodeURIComponent(edAberto.id)}`;
    if (naCampanha(rotaAtual) && !naCampanha(location.hash) && sujoEd(edAberto)) {
      const destino = location.hash;
      history.replaceState(null, '', rotaAtual);
      const d = el('dialog', { slot: 'dialog', 'data-estreito': true, 'data-saida': true, role: 'alertdialog', 'aria-labelledby': 'dlg-t' }, el('form', { method: 'dialog' },
        el('div', { slot: 'dialog-corpo' }, el('span', { slot: 'dialogo-icone' }, icone('file-pen-line')), el('h2', { id: 'dlg-t', text: 'Salvar as alterações?' }), el('p', { class: 'suave', text: 'O que você mudou neste passo ainda não foi salvo.' })),
        el('div', { slot: 'dialog-pe', 'data-empilhado': true },
          el('button', { slot: 'button', 'data-variante': 'primario', type: 'submit', value: 'salvar' }, 'Salvar e sair'),
          el('button', { slot: 'button', 'data-variante': 'contorno', type: 'submit', value: 'sair' }, 'Sair sem salvar'),
          el('button', { slot: 'button', 'data-variante': 'fantasma', type: 'submit', value: 'ficar' }, 'Continuar editando'))));
      d.addEventListener('close', async () => {
        const v = d.returnValue; d.remove();
        if (v === 'salvar' && !(await salvarEd(edAberto))) return;
        if (v === 'sair') edAberto.m = camposEd(edAberto.c);
        if (v === 'salvar' || v === 'sair') location.hash = destino;
      });
      document.body.append(d); abrirPergunta(d, 'ficar');
      return;
    }
    rotaAtual = location.hash;
    fecharDialogosAoMudarDeTela();
    lerDaUrl();
    E.confirmando = null; document.querySelector('[data-slot="filter-popover"],[data-slot="menu-popover"]')?.remove(); if (D) desenhar(true);
  });
  let largo = matchMedia('(max-width: 47.99rem)').matches;
  matchMedia('(max-width: 47.99rem)').addEventListener('change', (e) => { if (e.matches !== largo) { largo = e.matches; desenhar(); } });

