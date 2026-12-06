  function telaEditorModelo(m) {
    const ed = E.editorModelo?.id === m ? E.editorModelo : (E.editorModelo = { id: m, texto: null, original: null, erro: '', modo: E.modoEditorModelo || 'folha', aba: 'estrutura' });
    // Sem `!ed.erro`, a falha redesenhava a tela e pedia de novo, em laço (auditoria de 05/12/2026: 212 pedidos em segundos).
    if (ed.texto === null && !ed.lendo && !ed.erro) {
      ed.lendo = true;
      (MODO_API ? api(`/api/modelo?nome=${encodeURIComponent(m)}`) : Promise.resolve({ texto: '> Modelo de demonstração: o texto real vem do servidor.\n\n# PETIÇÃO DE DEMONSTRAÇÃO\n\n**{{cliente.nome}}**, CPF {{cliente.cpf}}, residente em [lacuna: endereço], vem requerer.\n\n## 1. Dos fatos\n\nRequerimento em {{der}}. [[pesquisa: Tema 350/STF]]\n\n<!-- SE: tutela de urgência -->\n## 2. Da tutela\n\nProbabilidade do direito e perigo de dano.\n<!-- FIM SE -->\n', origem: 'plugin' }))
        .then((r) => { ed.texto = r.texto; ed.original = r.texto; ed.origem = r.origem; }).catch((e) => { ed.erro = e.message; }).finally(() => { ed.lendo = false; conteudo(rota()); });
    }
    if (!telaEditorModelo.guardas) {
      telaEditorModelo.guardas = true;
      addEventListener('beforeunload', (e) => { const x = E.editorModelo; descarregarFolha(x); if (x && x.texto !== null && x.texto !== x.original) e.preventDefault(); });
      document.addEventListener('selectionchange', () => { const x = E.editorModelo; const s = getSelection(); if (x?.folha?.isConnected && s.rangeCount && x.folha.contains(s.anchorNode)) { x.faixa = s.getRangeAt(0).cloneRange(); marcarBarra(x); } });
    }
    const pode = ehAdvogada();
    const d0 = detalheModelo(m);
    const voltar = () => { descarregarFolha(ed); sairDoEditorModelo(() => ir('documentos/modelos')); };
    const topo = el('div', { slot: 'toolbar' },
      botao('Voltar para os modelos', { variante: 'fantasma', soIcone: true, icone: 'arrow-left', on: { click: voltar } }),
      el('h1', { text: nomeModelo(m) }), el('span', { class: 'peq suave', text: m }),
      ORIGEM_MODELO[ed.origem || d0.origem] ? selo(...ORIGEM_MODELO[ed.origem || d0.origem]) : selo('Original do plugin', null, 'package'),
      etiquetasNoEditor(m, d0, pode),
      el('span', { class: 'espaco' }),
      pode ? (ed.pendencia = el('span', { slot: 'pendencia', 'aria-live': 'polite' })) : el('span', { class: 'peq suave', text: 'Só a advogada edita os modelos.' }),
      botao('Cancelar', { variante: 'contorno', on: { click: voltar } }),
      pode ? (ed.botaoSalvar = botao('Salvar modelo', { variante: 'primario', icone: 'check', escrita: true, on: { click: () => salvarModeloTela(ed) } })) : null);
    if (ed.erro) return [topo, vazio(`Não consegui ler o modelo: ${ed.erro}`, botao('Tentar de novo', { icone: 'rotate-ccw', on: { click: () => { ed.erro = ''; conteudo(rota()); } } }))];
    if (ed.texto === null) return [topo, esqueleto('Lendo o modelo…', 10)];
    queueMicrotask(() => estadoDoEditor(ed));

    // ---- o que a barra faz ----
    const naFolha = () => ed.modo !== 'markdown';
    const devolverFaixa = () => {
      if (!naFolha()) return;
      ed.folha.focus({ preventScroll: true });
      const s = getSelection();
      if (ed.faixa && ed.folha.contains(ed.faixa.startContainer)) { s.removeAllRanges(); s.addRange(ed.faixa); }
    };
    const comando = (nome, valor) => () => { devolverFaixa(); document.execCommand(nome, false, valor); folhaMudou(ed); marcarBarra(ed); };
    const inserirNaFolha = (no) => {
      devolverFaixa();
      const s = getSelection();
      let r = s.rangeCount && ed.folha.contains(s.anchorNode) ? s.getRangeAt(0) : null;
      if (!r) { r = document.createRange(); r.selectNodeContents(ed.folha.lastElementChild || ed.folha); r.collapse(false); }
      r.deleteContents(); r.insertNode(no);
      const depois = document.createTextNode(no.nextSibling?.nodeType === 3 && /^[\s.,;:)]/.test(no.nextSibling.nodeValue) ? '' : ' ');
      no.after(depois);
      r = document.createRange(); r.setStart(depois, depois.length); r.collapse(true); s.removeAllRanges(); s.addRange(r);
      folhaMudou(ed);
    };
    /** Bloco inteiro (quebra, assinatura) depois do bloco do cursor; o cursor vai para o parágrafo seguinte. */
    const blocoDoCursor = () => {
      const s = getSelection(); let n = s.rangeCount && ed.folha.contains(s.anchorNode) ? s.anchorNode : null;
      while (n && n.parentElement && n.parentElement !== ed.folha && !('condicional' in (n.parentElement.dataset || {}))) n = n.parentElement;
      return n?.parentElement && n.nodeType === 1 && !('seCabeca' in n.dataset) ? n : null;
    };
    const inserirBloco = (no, md) => {
      if (!naFolha()) { inserirMd(`\n\n${md}\n\n`); return; }
      devolverFaixa();
      const ref = blocoDoCursor();
      if (ref) ref.after(no); else ed.folha.append(no);
      let prox = no.nextElementSibling;
      if (!prox || !['P', 'H1', 'H2', 'H3', 'H4'].includes(prox.tagName)) { prox = el('p', {}, el('br')); no.after(prox); }
      const r = document.createRange(); r.selectNodeContents(prox); r.collapse(true); const s = getSelection(); s.removeAllRanges(); s.addRange(r); ed.faixa = r.cloneRange();
      folhaMudou(ed);
    };
    const inserirAssinatura = (rotulo) => inserirBloco(blocoAssinatura(rotulo), `______________________________ ${rotulo}`);
    const inserirMd = (t) => { const a = ed.area; a.setRangeText(t, a.selectionStart, a.selectionEnd, 'end'); a.focus(); a.dispatchEvent(new Event('input')); };
    const inserirFicha = (tipo, v, md) => (naFolha() ? inserirNaFolha(fichaFolha(tipo, v)) : inserirMd(md));
    const abrirCampos = (ancora) => popoverEm(ancora, 'campos-modelo', 'Inserir campo', (r, fechar) => {
      const busca = el('input', { type: 'search', placeholder: 'Buscar campo', 'aria-label': 'Buscar campo' });
      const outro = el('input', { placeholder: 'Outro: processo.numero', maxlength: '60', 'aria-label': 'Outro campo' });
      const lista = el('div', { slot: 'campos-lista' });
      const por = (c) => { fechar(); inserirFicha('campo', c, `{{${c}}}`); };
      const desenhar = () => {
        const q = busca.value.trim().toLowerCase();
        const gs = (D.campos_modelo || []).map((g) => ({ ...g, campos: g.campos.filter((c) => !q || `${c} ${nomeCampo(c)}`.toLowerCase().includes(q)) })).filter((g) => g.campos.length);
        lista.replaceChildren(...(gs.length ? gs.map((g) => el('details', { slot: 'menu-grupo', open: q || gs.length === 1 || null }, el('summary', { text: `${g.nome} (${g.campos.length})` }),
          g.campos.map((c) => el('button', { type: 'button', slot: 'menu-item', title: origemCampo(c), on: { click: () => por(c) } }, el('span', { text: nomeCampo(c) }), el('code', { class: 'peq suave', text: c })))))
          : [el('p', { class: 'peq suave', style: 'padding:6px 8px', text: q ? 'Nenhum campo com esse nome. Use "Outro" abaixo.' : 'A lista de campos vem do servidor.' })]));
      };
      busca.addEventListener('input', desenhar);
      busca.addEventListener('keydown', (e) => { if (e.key === 'Enter') { e.preventDefault(); lista.querySelector('[data-slot="menu-item"]')?.click(); } });
      desenhar(); queueMicrotask(() => busca.focus());
      const usarOutro = () => { const v = outro.value.trim().replace(/[{}\s]/g, ''); if (v) por(v); };
      outro.addEventListener('keydown', (e) => { if (e.key === 'Enter') { e.preventDefault(); usarOutro(); } });
      return [el('p', { class: 'peq suave', style: 'padding:4px 8px', text: 'Entra onde está o cursor. O adv preenche com o caso; o que faltar vira [lacuna].' }),
        el('div', { style: 'padding:0 8px 6px' }, busca), lista,
        el('div', { class: 'linha', style: 'gap:6px;padding:6px 8px' }, outro, botao('Inserir', { on: { click: usarOutro } })),
        // Assinatura (LíderHub: "Assinatura" no [+ Campo], uma por pessoa que assina): entra depois do parágrafo do cursor.
        el('div', { slot: 'campos-assinatura' }, el('h3', { class: 'peq suave', text: 'Assinatura' }),
          el('div', { class: 'linha', style: 'gap:4px;flex-wrap:wrap' }, ASSINANTES.map((a) => el('button', { type: 'button', slot: 'chip-ajuste', title: `Lugar da assinatura: ${a}`, on: { click: () => { fechar(); inserirAssinatura(a); } } }, icone('pen-line'), a))))];
    }, 360);
    const pedirTexto = (ancora, titulo, dica, exemplo, feito) => popoverEm(ancora, 'texto-ficha', titulo, (r, fechar) => {
      const campo = el('input', { placeholder: exemplo, maxlength: '160', 'aria-label': titulo });
      const ok = () => { const v = campo.value.trim().replace(/[[\]]/g, ''); fechar(); feito(v); };
      campo.addEventListener('keydown', (e) => { if (e.key === 'Enter') { e.preventDefault(); ok(); } });
      queueMicrotask(() => campo.focus());
      return [el('p', { class: 'peq suave', style: 'padding:4px 8px', text: dica }), el('div', { class: 'linha', style: 'gap:6px;padding:4px 8px 8px' }, campo, botao('Inserir', { variante: 'primario', on: { click: ok } }))];
    }, 340);
    const lacuna = (e) => pedirTexto(e.currentTarget, 'Lacuna', 'O que a advogada completa na peça (pode ficar vazio).', 'ex.: subseção judiciária', (v) => { const md = v ? `[lacuna: ${v}]` : '[lacuna]'; inserirFicha('lacuna', md, md); });
    const precedente = (e) => pedirTexto(e.currentTarget, 'Precedente', 'O pesquisador confere e cita com o link oficial; sem fonte, sai da peça.', 'ex.: Tema 995/STJ — reafirmação da DER', (v) => { if (v) inserirFicha('pesquisa', v, `[[pesquisa: ${v}]]`); });
    const condicao = (e) => pedirTexto(e.currentTarget, 'Só entra se…', 'O trecho marcado (ou o parágrafo do cursor) só entra na peça quando o caso cumpre a condição.', 'ex.: tutela de urgência', (v) => {
      if (!v) return;
      if (!naFolha()) { const a = ed.area; const sel = a.value.slice(a.selectionStart, a.selectionEnd) || 'texto'; a.setRangeText(`<!-- SE: ${v} -->\n${sel}\n<!-- FIM SE -->`, a.selectionStart, a.selectionEnd, 'end'); a.focus(); a.dispatchEvent(new Event('input')); return; }
      devolverFaixa();
      const s = getSelection(); const r = s.rangeCount ? s.getRangeAt(0) : null;
      const topoDe = (n) => { while (n && n.parentElement && n.parentElement !== ed.folha && !('condicional' in (n.parentElement.dataset || {}))) n = n.parentElement; return n?.parentElement ? n : null; };
      const a = r && topoDe(r.startContainer); const b = r && topoDe(r.endContainer);
      if (!a || a.parentElement !== b?.parentElement) { avisar('Ponha o cursor no parágrafo (ou marque os parágrafos de um mesmo trecho).'); return; }
      const blocos = []; for (let n = a; n; n = n.nextElementSibling) { blocos.push(n); if (n === b) break; }
      const secao = secaoCondicional(v, []); secao.lastChild.remove();
      a.before(secao); secao.append(...blocos); folhaMudou(ed);
    });

    // ---- barra ----
    // Dica própria embaixo do botão (LíderHub: `tooltip-trigger`), no lugar do title do navegador, que demora e não aparece no foco.
    const fer = (rotulo, ic, fn, atalho) => el('button', { type: 'button', slot: 'tooltip-trigger', 'aria-label': rotulo, 'data-dica': atalho ? `${rotulo} · ${atalho}` : rotulo, disabled: !pode || null, 'data-cmd': rotulo,
      on: { mousedown: (e) => e.preventDefault(), click: fn } }, icone(ic));
    const estilo = el('select', { slot: 'select', 'data-tamanho': 'm', 'aria-label': 'Estilo do parágrafo', disabled: !pode || null, on: { change: (e) => { const v = e.target.value; comando('formatBlock', `<${v}>`)(); } } },
      [['p', 'Texto'], ['h1', 'Título'], ['h2', 'Cláusula'], ['h3', 'Subcláusula'], ['blockquote', 'Nota do modelo']].map(([v, t]) => el('option', { value: v, text: t })));
    ed.estilo = estilo;
    const modo = el('div', { slot: 'toggle-group', role: 'group', 'aria-label': 'Modo de edição' }, [['folha', 'Folha', 'file-text'], ['markdown', 'Markdown', 'code']].map(([v, t, ic]) =>
      el('button', { type: 'button', 'aria-pressed': String(ed.modo === v), title: v === 'folha' ? 'Escrever no papel, como a peça sai' : 'O texto cru do arquivo (Markdown)', on: { click: () => { if (ed.modo === v) return; descarregarFolha(ed); ed.modo = v; E.modoEditorModelo = v; conteudo(rota()); } } }, icone(ic), t)));
    const soFolha = (x) => (naFolha() ? x : null);
    const barra = el('div', { slot: 'editor-modelo-barra', role: 'toolbar', 'aria-label': 'Formatação' },
      soFolha(fer('Desfazer', 'undo-2', comando('undo'), 'Ctrl+Z')), soFolha(fer('Refazer', 'redo-2', comando('redo'), 'Ctrl+Y')), soFolha(el('span', { slot: 'barra-divisor' })),
      naFolha() ? estilo : [fer('Título', 'heading-1', () => linhaMd('# ')), fer('Cláusula', 'heading-2', () => linhaMd('## ')), fer('Subcláusula', 'heading-3', () => linhaMd('### '))],
      fer('Negrito', 'bold', naFolha() ? comando('bold') : () => envolverMd('**'), 'Ctrl+B'), fer('Itálico', 'italic', naFolha() ? comando('italic') : () => envolverMd('*'), 'Ctrl+I'),
      fer('Lista', 'list', naFolha() ? comando('insertUnorderedList') : () => linhaMd('- ')), fer('Lista numerada', 'list-ordered', naFolha() ? comando('insertOrderedList') : () => linhaMd('1. ')),
      fer('Quebra de página', 'separator-horizontal', () => inserirBloco(blocoQuebra(), '<!-- QUEBRA DE PÁGINA -->')),
      el('span', { slot: 'barra-divisor' }),
      fer('Lacuna (a advogada completa)', 'square-dashed', lacuna), fer('Precedente a conferir', 'book-open-text', precedente), fer('Só entra se… (trecho condicional)', 'git-branch', condicao),
      ed.botaoCampo = botao('Campo', { variante: 'primario', icone: 'plus', compacto: true, disabled: !pode, on: { mousedown: (e) => e.preventDefault(), click: (e) => abrirCampos(e.currentTarget) } }),
      el('span', { class: 'espaco' }),
      comTimbrado(m) ? (ed.botaoTimbrado = el('button', { type: 'button', slot: 'tooltip-trigger', 'aria-label': 'Papel timbrado', 'data-dica': 'Papel timbrado', 'aria-pressed': 'false',
        on: { mousedown: (e) => e.preventDefault(), click: () => dialogoTimbrado(ed) } }, icone('file-image'))) : null,
      el('button', { type: 'button', slot: 'tooltip-trigger', 'aria-label': 'Imprimir / salvar PDF', 'data-dica': 'Imprimir / salvar PDF',
        on: { mousedown: (e) => e.preventDefault(), click: () => { descarregarFolha(ed); imprimirFolha(naFolha() ? folhaParaImprimir(ed) : markdownLia(ed.texto), { timbrado: comTimbrado(m), titulo: nomeModelo(m) }); } } }, icone('printer')),
      fer('Localizar e substituir', 'replace', () => abrirLocalizar(), 'Ctrl+F'), modo);
    // No modo Markdown, a barra age no texto cru (como antes).
    const envolverMd = (marca) => { const a = ed.area; const i = a.selectionStart; const f = a.selectionEnd; a.setRangeText(`${marca}${a.value.slice(i, f) || 'texto'}${marca}`, i, f, 'select'); a.focus(); a.dispatchEvent(new Event('input')); };
    const linhaMd = (prefixo) => { const a = ed.area; const i = a.value.lastIndexOf('\n', a.selectionStart - 1) + 1; a.setRangeText(prefixo, i, i, 'end'); a.focus(); a.dispatchEvent(new Event('input')); };

    // ---- localizar e substituir ----
    const achar = el('input', { type: 'search', placeholder: 'Localizar', 'aria-label': 'Localizar' });
    const trocar = el('input', { placeholder: 'Substituir por', 'aria-label': 'Substituir por', disabled: !pode || null });
    const conta = el('span', { class: 'peq suave', 'aria-live': 'polite' });
    const localizar = el('div', { slot: 'editor-localizar', hidden: !ed.localizando || null }, icone('search'), achar, conta,
      botao('Anterior', { variante: 'fantasma', soIcone: true, icone: 'chevron-up', on: { click: () => irPara(-1) } }), botao('Próximo', { variante: 'fantasma', soIcone: true, icone: 'chevron-down', on: { click: () => irPara(1) } }),
      trocar, botao('Substituir', { variante: 'contorno', icone: 'replace', compacto: true, disabled: !pode, on: { click: () => substituir(false) } }), botao('Substituir tudo', { variante: 'contorno', icone: 'replace-all', compacto: true, disabled: !pode, on: { click: () => substituir(true) } }),
      botao('Fechar a busca', { variante: 'fantasma', soIcone: true, icone: 'x', on: { click: () => { ed.localizando = false; localizar.hidden = true; } } }));
    const ocorrencias = () => {
      const q = achar.value; if (!q) return [];
      if (!naFolha()) { const out = []; const t = ed.area.value.toLowerCase(); let i = t.indexOf(q.toLowerCase()); while (i >= 0) { out.push({ i, f: i + q.length }); i = t.indexOf(q.toLowerCase(), i + q.length); } return out; }
      const out = []; const w = document.createTreeWalker(ed.folha, NodeFilter.SHOW_TEXT, { acceptNode: (n) => (n.parentElement.closest('[data-ficha], [data-tecnico], [data-se-cabeca]') ? NodeFilter.FILTER_REJECT : NodeFilter.FILTER_ACCEPT) });
      for (let n = w.nextNode(); n; n = w.nextNode()) { const t = n.nodeValue.toLowerCase(); let i = t.indexOf(q.toLowerCase()); while (i >= 0) { out.push({ n, i, f: i + q.length }); i = t.indexOf(q.toLowerCase(), i + q.length); } }
      return out;
    };
    let atual = -1;
    const mostrar = (o) => {
      if (!naFolha()) { ed.area.focus(); ed.area.setSelectionRange(o.i, o.f); return; }
      const r = document.createRange(); r.setStart(o.n, o.i); r.setEnd(o.n, o.f);
      const s = getSelection(); s.removeAllRanges(); s.addRange(r); ed.faixa = r.cloneRange();
      o.n.parentElement.scrollIntoView({ block: 'center', behavior: 'smooth' });
    };
    const irPara = (passo) => { const l = ocorrencias(); if (!l.length) { conta.textContent = achar.value ? 'Nada encontrado' : ''; return; } atual = (atual + passo + l.length) % l.length; conta.textContent = `${atual + 1} de ${l.length}`; mostrar(l[atual]); };
    const substituir = (tudo) => {
      const l = ocorrencias(); if (!l.length) return;
      if (!naFolha()) {
        const a = ed.area; const q = achar.value;
        a.value = tudo ? a.value.split(new RegExp(q.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'gi')).join(trocar.value) : a.value.slice(0, l[Math.max(0, atual)].i) + trocar.value + a.value.slice(l[Math.max(0, atual)].f);
        a.dispatchEvent(new Event('input'));
      } else {
        for (const o of (tudo ? l.reverse() : [l[Math.max(0, atual)]])) o.n.nodeValue = o.n.nodeValue.slice(0, o.i) + trocar.value + o.n.nodeValue.slice(o.f);
        folhaMudou(ed);
      }
      avisar(tudo ? `${l.length} ${l.length === 1 ? 'troca' : 'trocas'} no texto. Os campos e as lacunas não mudam.` : 'Trocado.');
      atual = -1; irPara(1);
    };
    achar.addEventListener('input', () => { atual = -1; irPara(1); });
    achar.addEventListener('keydown', (e) => { if (e.key === 'Enter') { e.preventDefault(); irPara(e.shiftKey ? -1 : 1); } if (e.key === 'Escape') { e.preventDefault(); ed.localizando = false; localizar.hidden = true; devolverFaixa(); } });
    const abrirLocalizar = () => { ed.localizando = true; localizar.hidden = false; const s = getSelection(); if (naFolha() && s.rangeCount && !s.isCollapsed && ed.folha.contains(s.anchorNode)) achar.value = s.toString().slice(0, 80); achar.focus(); achar.select(); if (achar.value) irPara(1); };

    // ---- atalhos (valem nos dois modos) ----
    const teclas = (e) => {
      const ctrl = e.ctrlKey || e.metaKey;
      if (ctrl && e.key.toLowerCase() === 's') { e.preventDefault(); descarregarFolha(ed); if (pode && ed.texto !== ed.original) salvarModeloTela(ed); return; }
      if (ctrl && e.key.toLowerCase() === 'f') { e.preventDefault(); abrirLocalizar(); return; }
      if (ctrl && e.key.toLowerCase() === 'k' && pode) { e.preventDefault(); abrirCampos(ed.botaoCampo); }
    };

    // ---- a folha ou o texto cru ----
    let escrita;
    if (naFolha()) {
      ed.doc = FolhaMd.analisar(ed.texto);
      const folha = el('div', { slot: 'folha-editor', role: 'textbox', 'aria-multiline': 'true', 'aria-label': 'Texto do modelo', spellcheck: true, contentEditable: pode ? 'true' : 'false', lang: 'pt-BR' },
        ed.doc.blocos.length ? ed.doc.blocos.map(folhaDoBloco) : el('p', {}, el('br')));
      ed.folha = folha;
      folha.addEventListener('focus', () => { document.execCommand('defaultParagraphSeparator', false, 'p'); document.execCommand('styleWithCSS', false, false); });
      folha.addEventListener('input', () => {
        if (!folha.firstElementChild) folha.append(el('p', {}, el('br')));
        // Digitar {{ abre a lista de campos (como o [+ Campo]); as chaves digitadas saem.
        const s = getSelection(); const n = s.anchorNode;
        if (pode && n?.nodeType === 3 && s.anchorOffset >= 2 && n.nodeValue.slice(s.anchorOffset - 2, s.anchorOffset) === '{{') {
          const o = s.anchorOffset; n.nodeValue = n.nodeValue.slice(0, o - 2) + n.nodeValue.slice(o);
          const r = document.createRange(); r.setStart(n, o - 2); r.collapse(true); s.removeAllRanges(); s.addRange(r); ed.faixa = r.cloneRange();
          abrirCampos(ed.botaoCampo);
        }
        folhaMudou(ed);
      });
      // Colar só texto: formatação de fora (Word, site) não entra no modelo.
      folha.addEventListener('paste', (e) => { e.preventDefault(); const t = e.clipboardData.getData('text/plain'); if (t) document.execCommand('insertText', false, t); });
      // Arrastar a assinatura para outro lugar: a marca mostra onde ela cai (antes ou depois do bloco sob o ponteiro).
      const alvoDoArraste = (e) => {
        let n = e.target.nodeType === 1 ? e.target : e.target.parentElement;
        while (n && n.parentElement && n.parentElement !== folha && !('condicional' in (n.parentElement.dataset || {}))) n = n.parentElement;
        if (!n || n === folha || n === ed.arrastando || 'seCabeca' in (n.dataset || {})) return null;
        const r = n.getBoundingClientRect();
        return { n, lado: e.clientY < r.top + r.height / 2 ? 'antes' : 'depois' };
      };
      const limparMarca = () => folha.querySelectorAll('[data-soltar]').forEach((x) => x.removeAttribute('data-soltar'));
      folha.addEventListener('dragstart', (e) => {
        const a = e.target.closest?.('[data-assinatura]');
        if (!a || !pode) return;
        ed.arrastando = a; a.setAttribute('data-arrastando', '');
        e.dataTransfer.effectAllowed = 'move'; e.dataTransfer.setData('application/x-adv-assinatura', a.dataset.rotulo);
      });
      folha.addEventListener('dragover', (e) => {
        if (!ed.arrastando) return;
        e.preventDefault(); e.dataTransfer.dropEffect = 'move';
        const alvo = alvoDoArraste(e); limparMarca(); if (alvo) alvo.n.setAttribute('data-soltar', alvo.lado);
      });
      folha.addEventListener('dragend', () => { ed.arrastando?.removeAttribute('data-arrastando'); ed.arrastando = null; limparMarca(); });
      folha.addEventListener('drop', (e) => {
        if (ed.arrastando) {
          e.preventDefault();
          const alvo = alvoDoArraste(e); const a = ed.arrastando;
          limparMarca(); a.removeAttribute('data-arrastando'); ed.arrastando = null;
          // No lugar novo, o bloco ganha a linha em branco de praxe (a de onde saiu não vale mais).
          if (alvo) { if (a._bloco) a._bloco = { ...a._bloco, antes: undefined }; alvo.n[alvo.lado === 'antes' ? 'before' : 'after'](a); folhaMudou(ed); }
          return;
        }
        if (!e.dataTransfer.types.includes('text/plain')) e.preventDefault();
      });
      folha.addEventListener('keydown', (e) => {
        teclas(e);
        if (e.key === 'Tab' && folha.contains(getSelection().anchorNode) && getSelection().anchorNode.parentElement?.closest('li')) { e.preventDefault(); document.execCommand(e.shiftKey ? 'outdent' : 'indent'); folhaMudou(ed); }
      });
      folha.addEventListener('click', (e) => {
        const f = e.target.closest('[data-ficha]'); if (!f) return;
        const r = document.createRange(); r.selectNode(f); const s = getSelection(); s.removeAllRanges(); s.addRange(r); ed.faixa = r.cloneRange();
      });
      ed.papel = el('div', { slot: 'folha-modelo' }, folha);
      escrita = el('div', { slot: 'folha-area' }, ed.papel);
      queueMicrotask(() => aplicarTimbradoNaFolha(ed));
    } else {
      ed.folha = null;
      const area = el('textarea', { slot: 'editor-modelo-texto', 'aria-label': 'Texto do modelo (Markdown)', spellcheck: 'true', readonly: !pode || null,
        on: { input: (e) => { ed.texto = e.target.value; clearTimeout(ed.tPrevia); ed.tPrevia = setTimeout(() => atualizarPreviaModelo(ed), 250); estadoDoEditor(ed); }, keydown: teclas } });
      area.value = ed.texto; ed.area = area;
      escrita = area;
    }
    const previa = el('aside', { slot: 'editor-modelo-previa', 'aria-label': 'Estrutura, campos e pendências do modelo' });
    ed.previa = previa;
    const corpo = el('div', { slot: 'editor-modelo', 'data-modo': ed.modo }, el('div', { slot: 'editor-modelo-escrita' }, barra, localizar, escrita, el('div', { slot: 'editor-rodape', class: 'peq suave' }, ed.rodape = el('span'), el('span', { text: naFolha() ? 'Ctrl+K ou {{ insere campo · Ctrl+F localiza · Ctrl+S salva' : 'Markdown: # título, ## cláusula, **negrito**, {{campo}}' }))), previa);
    queueMicrotask(() => { atualizarPreviaModelo(ed); if (ed.localizando) abrirLocalizar(); });
    return [topo, d0.do_pacote ? el('div', { slot: 'callout', 'data-estado': 'pendente', class: 'aviso-pacote' }, icone('package'), el('div', {}, el('strong', { text: 'Este modelo faz parte do pacote de contratação' }), el('div', { class: 'peq', text: 'O pacote novo já sai com este texto; os pacotes aprovados não mudam.' }))) : null, corpo];
  }
