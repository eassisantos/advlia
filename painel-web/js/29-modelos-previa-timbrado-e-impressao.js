  /** Botões da barra que mostram o estado do cursor (negrito, itálico, estilo do parágrafo). */
  function marcarBarra(ed) {
    if (!ed?.folha?.isConnected) return;
    for (const [rot, cmd] of [['Negrito', 'bold'], ['Itálico', 'italic'], ['Lista', 'insertUnorderedList'], ['Lista numerada', 'insertOrderedList']]) {
      const b = ed.folha.closest('[data-slot="editor-modelo-escrita"]')?.querySelector(`[data-cmd="${rot}"]`);
      if (b) b.setAttribute('aria-pressed', String(document.queryCommandState(cmd)));
    }
    let n = getSelection().anchorNode; n = n?.nodeType === 3 ? n.parentElement : n;
    const bloco = n?.closest?.('h1, h2, h3, h4, blockquote, p, li, td, th');
    if (ed.estilo) ed.estilo.value = bloco?.closest('blockquote') ? 'blockquote' : ['H1', 'H2', 'H3'].includes(bloco?.tagName) ? bloco.tagName.toLowerCase() : 'p';
  }
  /** Painel ao lado: Estrutura (títulos e trechos condicionais), Campos (por origem) e Pendências (lacunas e precedentes). */
  function atualizarPreviaModelo(ed) {
    if (!ed.previa?.isConnected) return;
    const md = String(ed.texto);
    const conhecidos = new Set((D.campos_modelo || []).flatMap((g) => g.campos));
    const ocorr = {}; for (const x of md.matchAll(/\{\{\s*([^{}]+?)\s*\}\}/g)) ocorr[x[1]] = (ocorr[x[1]] || 0) + 1;
    const campos = Object.keys(ocorr);
    const desconhecidos = campos.filter((c) => conhecidos.size && !conhecidos.has(c) && !c.endsWith('.*') && !/^[#/]/.test(c));
    const lacunas = [...md.matchAll(/(?<!\[)\[(?:lacuna|hipótese|conferir)[^\]]*\]/g)].map((x) => x[0]);
    const precedentes = [...md.matchAll(/\[\[pesquisa:\s*([^\]]*)\]\]/g)].map((x) => x[1]);
    const palavras = (md.replace(/<!--[\s\S]*?-->|\{\{[^}]*\}\}|[#>*`|-]/g, ' ').match(/[\p{L}\d]+/gu) || []).length;
    if (ed.rodape) ed.rodape.textContent = `${palavras} palavras · ${campos.length} ${campos.length === 1 ? 'campo' : 'campos'} · ${lacunas.length} ${lacunas.length === 1 ? 'lacuna' : 'lacunas'}`;
    // Ir até a ficha (ou o título) na folha; no modo Markdown, seleciona no texto.
    const irAte = (achar, textoMd) => {
      if (ed.folha?.isConnected) {
        const alvos = achar(); if (!alvos.length) return;
        ed.giro = ((ed.giro ?? -1) + 1) % alvos.length; const a = alvos[ed.giro];
        a.scrollIntoView({ block: 'center', behavior: 'smooth' }); a.setAttribute('data-piscando', ''); setTimeout(() => a.removeAttribute('data-piscando'), 1200);
        if (a.dataset.ficha) { const r = document.createRange(); r.selectNode(a); const s = getSelection(); s.removeAllRanges(); s.addRange(r); ed.faixa = r.cloneRange(); }
      } else if (ed.area) { const i = ed.area.value.indexOf(textoMd); if (i >= 0) { ed.area.focus(); ed.area.setSelectionRange(i, i + textoMd.length); } }
    };
    const fichas = (tipo, v) => () => [...ed.folha.querySelectorAll(`[data-ficha="${tipo}"]`)].filter((f) => v === undefined || f.dataset.v === v);
    const aba = ed.aba || 'estrutura';
    const abas = el('div', { slot: 'tabs', role: 'tablist', 'aria-label': 'Painel do modelo' }, [['estrutura', 'Estrutura'], ['campos', `Campos · ${campos.length}`], ['pendencias', `Pendências · ${lacunas.length + precedentes.length}`]].map(([v, t]) =>
      el('button', { type: 'button', role: 'tab', 'aria-selected': String(aba === v), on: { click: () => { ed.aba = v; atualizarPreviaModelo(ed); } } }, t)));
    let conteudoAba;
    if (aba === 'campos') {
      const grupos = {}; for (const c of campos) (grupos[c.split('.')[0]] ||= []).push(c);
      conteudoAba = [
        desconhecidos.length ? el('p', { class: 'peq', 'data-estado': 'urgente', text: `O adv não conhece: ${desconhecidos.join(', ')}. Vão virar [lacuna] na peça.` }) : null,
        campos.length ? Object.entries(grupos).map(([g, cs]) => el('section', {}, el('h3', { class: 'peq suave', text: GRUPO_CAMPO[g] ? `Do ${GRUPO_CAMPO[g]}` : 'Outros' }),
          el('ul', { slot: 'lista-linhas' }, cs.map((c) => el('li', {}, el('button', { type: 'button', slot: 'previa-item', title: origemCampo(c), on: { click: () => irAte(fichas('campo', c), `{{${c}}}`) } },
            icone(desconhecidos.includes(c) ? 'triangle-exclamation-point' : 'braces'), el('span', {}, el('span', { text: nomeCampo(c) }), el('code', { class: 'peq suave', text: c })), el('span', { class: 'peq suave', text: ocorr[c] > 1 ? `${ocorr[c]}×` : '' })))))))
          : el('p', { class: 'peq suave', text: 'Nenhum campo ainda. Use [+ Campo] ou digite {{ na folha.' })];
    } else if (aba === 'pendencias') {
      conteudoAba = [el('p', { class: 'peq suave', text: 'Lacunas: o que a advogada completa em cada peça. Precedentes: o pesquisador confere e cita com o link oficial.' }),
        lacunas.length ? el('section', {}, el('h3', { class: 'peq suave', text: `Lacunas · ${lacunas.length}` }), el('ul', { slot: 'lista-linhas' }, lacunas.map((l, i) => el('li', {}, el('button', { type: 'button', slot: 'previa-item', on: { click: () => { ed.giro = i - 1; irAte(fichas('lacuna'), l); } } }, icone('square-dashed'), el('span', { text: rotuloLacuna(l) })))))) : null,
        precedentes.length ? el('section', {}, el('h3', { class: 'peq suave', text: `Precedentes · ${precedentes.length}` }), el('ul', { slot: 'lista-linhas' }, precedentes.map((p) => el('li', {}, el('button', { type: 'button', slot: 'previa-item', on: { click: () => irAte(fichas('pesquisa', p), `[[pesquisa: ${p}`) } }, icone('book-open-text'), el('span', { text: p })))))) : null,
        lacunas.length + precedentes.length ? null : el('p', { class: 'peq suave', text: 'Nenhuma lacuna nem precedente.' })];
    } else {
      // Estrutura: os títulos e os trechos condicionais, na ordem, com recuo; clicar leva até lá.
      const itens = [];
      const doc = FolhaMd.analisar(md);
      let k = 0;
      const andar = (bs, fundo) => bs.forEach((b) => {
        if (b.tipo === 'titulo') { const i = k++; itens.push(el('li', { 'data-nivel': Math.min(b.nivel + fundo, 5) }, el('button', { type: 'button', slot: 'previa-item', on: { click: () => irAte(() => [ed.folha.querySelectorAll('h1, h2, h3, h4')[i]].filter(Boolean), b.bruto?.[0] || '') } },
          icone(b.nivel <= 1 ? 'heading-1' : b.nivel === 2 ? 'heading-2' : 'heading-3'), el('span', { text: FolhaMd.textoCanonico(b.texto).replace(/[*`]/g, '').replace(/\{\{\s*([^}]+?)\s*\}\}/g, (_, c) => nomeCampo(c)) || '(sem título)' })))); }
        if (b.tipo === 'assinatura' || b.tipo === 'quebra') {
          const ass = b.tipo === 'assinatura'; const i = itens.filter((x) => x.dataset.tipo === b.tipo).length;
          itens.push(el('li', { 'data-nivel': Math.min(2 + fundo, 5), 'data-tipo': b.tipo }, el('button', { type: 'button', slot: 'previa-item', on: { click: () => irAte(() => [ed.folha.querySelectorAll(ass ? '[data-assinatura]' : '[data-quebra]')[i]].filter(Boolean), b.bruto?.[0] || '') } },
            icone(ass ? 'pen-line' : 'separator-horizontal'), el('span', { text: ass ? `Assinatura: ${b.rotulo}` : 'Quebra de página' }))));
        }
        if (b.tipo === 'condicional') {
          const c = b.condicao;
          itens.push(el('li', { 'data-nivel': Math.min(2 + fundo, 5), 'data-condicional': '' }, el('button', { type: 'button', slot: 'previa-item', on: { click: () => irAte(() => [...ed.folha.querySelectorAll('section[data-condicional]')].filter((s) => s.dataset.condicao === c), b.abre || '') } }, icone('git-branch'), el('span', { text: `Só se: ${c}` }))));
          andar(b.filhos || [], fundo + 1);
        }
      });
      andar(doc.blocos, 0);
      conteudoAba = itens.length ? el('ol', { slot: 'estrutura-modelo' }, itens) : el('p', { class: 'peq suave', text: 'Sem títulos ainda. Use o estilo Título ou Cláusula na barra.' });
    }
    // 06/12/2026 (LíderHub, medido): cada aba do painel diz para que serve, no topo, antes da lista.
    const AJUDA_ABA = { estrutura: 'Títulos e trechos condicionais, na ordem do texto. Clique para ir até o trecho.', campos: 'Os dados que entram no texto. O caso e o escritório preenchem; clique para ver cada um na folha.' };
    ed.previa.replaceChildren(abas, el('div', { slot: 'previa-aba' }, AJUDA_ABA[aba] ? el('p', { class: 'peq suave', text: AJUDA_ABA[aba] }) : null, conteudoAba));
  }
  function timbradoAtual(refazer) {
    const vazio_ = { ativo: false, margens: { ...MARGENS_TIMBRADO }, posicao: 'fundo', tamanho: 'm', carregado: !MODO_API };
    if (!MODO_API) return vazio_;
    if (E.timbrado && !refazer) return E.timbrado;
    if (!E.timbradoLendo) {
      E.timbradoLendo = true;
      api('/api/timbrado').then((r) => { E.timbrado = { ...r, carregado: true }; }).catch(() => { E.timbrado = { ...vazio_, carregado: true, erro: true }; })
        .finally(() => { E.timbradoLendo = false; aplicarTimbradoNaFolha(E.editorModelo); });
    }
    return E.timbrado || vazio_;
  }
  /**
   * Fundo (ou faixa de cabeçalho/rodapé) e margens na folha do editor, sem redesenhar (o cursor fica onde estava). Tudo em
   * proporção da largura do papel (padding em % e a faixa em cqw): a folha encolhe e o timbrado acompanha.
   */
  function aplicarTimbradoNaFolha(ed) {
    if (!ed?.papel?.isConnected) return;
    const t = timbradoAtual();
    const usar = t.ativo && comTimbrado(ed.id) && !E.semTimbradoNaFolha;
    const pos = posicaoTimbrado(t);
    const pc = (mm) => `${((mm / 210) * 100).toFixed(3)}%`;
    const m = { ...MARGENS_TIMBRADO, ...(t.margens || {}) };
    if (usar) ed.papel.dataset.timbrado = pos; else delete ed.papel.dataset.timbrado;
    ed.papel.style.backgroundImage = usar && pos === 'fundo' ? `url("${urlTimbrado(t)}")` : '';
    ed.papel.querySelector('[data-slot="timbrado-faixa"]')?.remove();
    if (usar && pos !== 'fundo') {
      const img = el('img', { src: urlTimbrado(t), alt: '' }); img.style.maxWidth = `${larguraTimbrado(t)}%`;
      const faixa = el('div', { slot: 'timbrado-faixa', 'data-lado': pos, 'aria-hidden': 'true' }, img);
      faixa.style.height = `${(((pos === 'cabecalho' ? m.topo : m.base) / 210) * 100).toFixed(3)}cqw`;
      ed.papel.append(faixa);
    }
    ed.folha.style.padding = usar ? `${pc(m.topo)} ${pc(m.direita)} ${pc(m.base)} ${pc(m.esquerda)}` : '';
    ed.folha.style.minHeight = usar ? 'auto' : '';
    if (ed.botaoTimbrado) ed.botaoTimbrado.setAttribute('aria-pressed', String(usar));
  }
  function dialogoTimbrado(ed) {
    const pode = ehAdvogada() && MODO_API;
    const d = el('dialog', { slot: 'dialog', 'aria-labelledby': 'dlg-timbrado' });
    const corpo = el('div', { slot: 'dialog-corpo' });
    const pe = el('div', { slot: 'dialog-pe' });
    // O que está na tela e ainda não foi salvo: margens, posição e tamanho.
    let cfg = null;
    const desenhar = () => {
      const t = timbradoAtual();
      if (!cfg) cfg = { ...MARGENS_TIMBRADO, ...(t.margens || {}), posicao: posicaoTimbrado(t), tamanho: t.tamanho in TAMANHOS_TIMBRADO ? t.tamanho : 'm' };
      const area = el('div', { slot: 'timbrado-area' },
        el('span', { 'data-alca': 'topo', title: 'Arraste para mudar onde o texto começa' }, 'O texto começa aqui'),
        el('span', { 'data-alca': 'base', title: 'Arraste para mudar onde o texto termina' }, 'O texto termina aqui'));
      const entradas = {};
      const pos = () => {
        area.style.top = `${(cfg.topo / 297) * 100}%`; area.style.bottom = `${(cfg.base / 297) * 100}%`;
        area.style.left = `${(cfg.esquerda / 210) * 100}%`; area.style.right = `${(cfg.direita / 210) * 100}%`;
        for (const [k, i] of Object.entries(entradas)) if (document.activeElement !== i) i.value = String(cfg[k]);
        if (faixa) faixa.style.height = `${(((cfg.posicao === 'cabecalho' ? cfg.topo : cfg.base) / 297) * 100)}%`;
      };
      const img = t.ativo ? el('img', { src: urlTimbrado(t), alt: 'Papel timbrado do escritório' }) : null;
      const faixa = img && cfg.posicao !== 'fundo' ? el('div', { slot: 'timbrado-faixa', 'data-lado': cfg.posicao }, img) : null;
      if (faixa) img.style.maxWidth = `${TAMANHOS_TIMBRADO[cfg.tamanho][0]}%`;
      const previa = el('div', { slot: 'timbrado-previa', 'data-posicao': cfg.posicao }, faixa || img || el('span', { class: 'peq suave', text: t.carregado ? 'Sem papel timbrado' : 'Lendo…' }), area);
      // Arrastar as linhas "começa aqui" e "termina aqui" (LíderHub: no timbrado de fundo, a margem se ajusta pela arte).
      for (const alca of area.querySelectorAll('[data-alca]')) {
        if (!pode) continue;
        alca.addEventListener('pointerdown', (e) => {
          e.preventDefault(); alca.setPointerCapture(e.pointerId);
          const k = alca.dataset.alca;
          const mover = (ev) => {
            const r = previa.getBoundingClientRect(); const y = Math.min(Math.max(ev.clientY - r.top, 0), r.height);
            const mm = Math.round(((k === 'topo' ? y : r.height - y) / r.height) * 297);
            cfg[k] = Math.min(MARGEM_TIMBRADO_MAX[k], Math.max(5, mm)); pos();
          };
          const soltar = () => { alca.removeEventListener('pointermove', mover); alca.removeEventListener('pointerup', soltar); alca.removeEventListener('pointercancel', soltar); };
          alca.addEventListener('pointermove', mover); alca.addEventListener('pointerup', soltar); alca.addEventListener('pointercancel', soltar);
        });
      }
      for (const k of ['topo', 'base', 'esquerda', 'direita']) {
        const i = el('input', { type: 'number', min: '5', value: String(cfg[k]), name: k, title: DICA_MARGEM[k], disabled: !pode || null });
        i.max = String(MARGEM_TIMBRADO_MAX[k]); i.step = '1';
        i.addEventListener('input', () => { const v = Number(i.value); if (Number.isFinite(v)) { cfg[k] = Math.min(MARGEM_TIMBRADO_MAX[k], Math.max(5, v)); pos(); } });
        entradas[k] = i;
      }
      pos();
      const posicoes = el('div', { slot: 'timbrado-posicoes', role: 'radiogroup', 'aria-label': 'Onde a imagem fica' }, POSICOES_TIMBRADO.map(([v, rot, ic, dica]) =>
        el('button', { type: 'button', role: 'radio', 'aria-checked': String(cfg.posicao === v), disabled: !pode || null, on: { click: () => { cfg.posicao = v; desenhar(); } } },
          icone(ic), el('span', {}, el('strong', { text: rot }), el('span', { class: 'peq suave', text: dica })))));
      const tamanhos = cfg.posicao === 'fundo' ? null : el('div', { slot: 'toggle-group', role: 'group', 'aria-label': 'Tamanho da imagem' }, Object.entries(TAMANHOS_TIMBRADO).map(([v, [, rot]]) =>
        el('button', { type: 'button', 'aria-pressed': String(cfg.tamanho === v), disabled: !pode || null, on: { click: () => { cfg.tamanho = v; desenhar(); } } }, rot)));
      const arquivo = el('input', { type: 'file', hidden: true, 'aria-label': 'Imagem do papel timbrado' });
      arquivo.accept = 'image/png,image/jpeg';
      arquivo.addEventListener('change', async () => {
        const f = arquivo.files?.[0]; if (!f) return;
        if (!['image/png', 'image/jpeg'].includes(f.type)) { avisar('Use uma imagem PNG ou JPG. Se o timbrado está em PDF ou Word, exporte a página (ou a logo) como imagem.', null, null, true); return; }
        if (f.size > 5 * 1024 * 1024) { avisar('Imagem grande demais: até 5 MB.', null, null, true); return; }
        try {
          const r = await api(`/api/timbrado?nome=${encodeURIComponent(f.name.slice(0, 120))}`, { method: 'POST', headers: { 'Content-Type': f.type, 'X-CSRF': SESSAO?.csrf || '' }, body: f });
          E.timbrado = { ...r.resultado, carregado: true }; avisar(r.resultado?.aviso || r.mensagem); desenhar(); aplicarTimbradoNaFolha(ed);
        } catch (e) { avisar(`Não gravou: ${e.message}`, null, null, true); }
      });
      const salvar = async () => {
        try { const r = await postarAcao({ acao: 'timbrado_margens', ...cfg }); E.timbrado = { ...r.resultado, carregado: true }; cfg = null; avisar(r.mensagem); desenhar(); aplicarTimbradoNaFolha(ed); }
        catch (e) { avisar(`Não gravou: ${e.message}`, null, null, true); }
      };
      const tirar = async () => {
        try { const r = await postarAcao({ acao: 'timbrado_remover' }); E.timbrado = { ...r.resultado, carregado: true }; avisar(r.mensagem); desenhar(); aplicarTimbradoNaFolha(ed); }
        catch (e) { avisar(`Não tirou: ${e.message}`, null, null, true); }
      };
      const mostrar = el('input', { type: 'checkbox', checked: !E.semTimbradoNaFolha, on: { change: (e) => { E.semTimbradoNaFolha = !e.target.checked; aplicarTimbradoNaFolha(ed); } } });
      corpo.replaceChildren(
        el('h2', { id: 'dlg-timbrado', text: 'Papel timbrado' }),
        el('p', { class: 'suave', text: 'A imagem do escritório (PNG ou JPG, até 5 MB) entra em todas as páginas das peças e dos documentos: na folha do editor e no Imprimir / salvar PDF. O texto do modelo não muda; o ZapSign recebe só o texto.' }),
        el('div', { slot: 'timbrado-corpo' }, previa,
          el('div', { slot: 'timbrado-lado' },
            el('h3', { class: 'peq suave', text: 'Onde a imagem fica?' }), posicoes,
            tamanhos ? el('h3', { class: 'peq suave', text: 'Tamanho' }) : null, tamanhos,
            el('h3', { class: 'peq suave', text: 'Onde o texto começa e termina (mm)' }),
            el('div', { slot: 'timbrado-margens' }, ['topo', 'base', 'esquerda', 'direita'].map((k) =>
              el('label', { slot: 'timbrado-margem' }, el('span', { class: 'peq', text: ROTULO_MARGEM[k] }), el('span', { class: 'linha', style: 'gap:4px' }, entradas[k], el('span', { class: 'peq suave', text: 'mm' }))))),
            pode ? el('p', { class: 'peq suave', text: 'Ou arraste as linhas tracejadas na folha ao lado.' }) : null,
            el('label', { class: 'peq', style: 'display:flex;align-items:center;gap:6px;margin-top:4px' }, mostrar, 'Mostrar o timbrado na folha do editor'),
            t.ativo && t.largura ? el('p', { class: 'peq suave', text: `${t.nome || t.arquivo} · ${t.largura} × ${t.altura} px` }) : null,
            pode ? null : el('p', { class: 'peq suave', text: MODO_API ? 'Só a advogada troca o papel timbrado.' : 'No protótipo não se grava o timbrado. No servidor: adv peca timbrado --definir <imagem>.' }))),
        arquivo);
      pe.replaceChildren(
        pode && t.ativo ? botao('Tirar o timbrado', { variante: 'fantasma', icone: 'trash', on: { click: tirar } }) : null,
        el('span', { class: 'espaco' }),
        pode ? botao(t.ativo ? 'Trocar imagem…' : 'Enviar imagem…', { variante: 'contorno', icone: 'upload', on: { click: () => arquivo.click() } }) : null,
        pode ? botao('Salvar', { variante: 'primario', icone: 'check', on: { click: salvar } }) : null,
        el('button', { slot: 'button', 'data-variante': pode ? 'contorno' : 'primario', type: 'submit', value: 'fechar' }, 'Fechar'));
    };
    d.append(el('form', { method: 'dialog' }, corpo, pe));
    d.addEventListener('close', () => d.remove());
    document.body.append(d);
    desenhar();
    if (MODO_API && !E.timbrado?.carregado) { const t0 = setInterval(() => { if (E.timbrado?.carregado || !d.isConnected) { clearInterval(t0); if (d.isConnected) { cfg = null; desenhar(); } } }, 200); }
    d.showModal();
  }
  /**
   * Imprimir / salvar PDF numa folha A4: o conteúdo com as margens do timbrado e a imagem em cada página (no fundo, fixa;
   * no cabeçalho ou no rodapé, dentro do cabeçalho e do pé da tabela, que o navegador repete). Usa a impressão do
   * navegador ("Salvar como PDF"); nada sai do computador.
   */
  function imprimirFolha(conteudoNo, { timbrado = true, titulo = '' } = {}) {
    const t = timbradoAtual();
    const usar = timbrado && t.ativo;
    const pos = posicaoTimbrado(t);
    const m = { ...MARGENS_TIMBRADO, ...(t.margens || {}) };
    const caixa = el('div', { slot: 'impressao' });
    if (usar && pos === 'fundo') caixa.append(el('img', { slot: 'impressao-fundo', alt: '', src: urlTimbrado(t) }));
    const faixa = (mm) => { const img = el('img', { alt: '', src: urlTimbrado(t) }); img.style.maxWidth = `${larguraTimbrado(t)}%`; img.style.maxHeight = `${Math.max(4, mm - 6)}mm`; return img; };
    const celula = el('td', {}, conteudoNo); celula.style.padding = `0 ${m.direita}mm 0 ${m.esquerda}mm`;
    const topo = el('td', { 'data-faixa': usar && pos === 'cabecalho' ? '' : null }, usar && pos === 'cabecalho' ? faixa(m.topo) : null); topo.style.height = `${m.topo}mm`;
    const pe = el('td', { 'data-faixa': usar && pos === 'rodape' ? '' : null }, usar && pos === 'rodape' ? faixa(m.base) : null); pe.style.height = `${m.base}mm`;
    caixa.append(el('table', {}, el('thead', {}, el('tr', {}, topo)), el('tbody', {}, el('tr', {}, celula)), el('tfoot', {}, el('tr', {}, pe))));
    document.body.append(caixa);
    document.body.dataset.imprimindo = 'folha';
    const tituloAntes = document.title;
    if (titulo) document.title = titulo;
    const fim = () => { caixa.remove(); if (document.body.dataset.imprimindo === 'folha') delete document.body.dataset.imprimindo; document.title = tituloAntes; removeEventListener('afterprint', fim); };
    addEventListener('afterprint', fim);
    const imgs = [...caixa.querySelectorAll('img')].filter((i) => !i.complete);
    if (imgs.length) { let falta = imgs.length; const pronto = () => { if (--falta === 0) print(); }; imgs.forEach((i) => { i.addEventListener('load', pronto, { once: true }); i.addEventListener('error', pronto, { once: true }); }); } else print();
  }
  function sairDoEditorModelo(seguir) {
    const ed = E.editorModelo;
    descarregarFolha(ed);
    if (!ed || ed.texto === null || ed.texto === ed.original) { E.editorModelo = null; seguir(); return; }
    const d = el('dialog', { slot: 'dialog', 'data-estreito': true, role: 'alertdialog', 'aria-labelledby': 'dlg-t' }, el('form', { method: 'dialog' },
      el('div', { slot: 'dialog-corpo' }, el('h2', { id: 'dlg-t', text: 'Sair sem salvar?' }), el('p', { class: 'suave', text: 'O que você mudou neste modelo se perde.' })),
      el('div', { slot: 'dialog-pe' }, el('button', { slot: 'button', 'data-variante': 'contorno', type: 'submit', value: 'ficar', autofocus: true }, 'Ficar'), el('button', { slot: 'button', 'data-variante': 'perigo', type: 'submit', value: 'sair' }, 'Sair'))));
    d.addEventListener('close', () => { const v = d.returnValue; d.remove(); if (v === 'sair') { E.editorModelo = null; seguir(); } });
    document.body.append(d); abrirPergunta(d, 'ficar');
  }
  async function salvarModeloTela(ed) {
    if (!MODO_API) { avisar('Protótipo: nada foi gravado. No servidor, isto roda:', `adv peca modelo salvar --modelo ${ed.id} (o texto pela entrada padrão)`); return; }
    try {
      const r = await api('/api/modelo/salvar', { method: 'POST', headers: { 'Content-Type': 'application/json', 'X-CSRF': SESSAO?.csrf || '' }, body: JSON.stringify({ modelo: ed.id, texto: ed.texto }) });
      ed.original = ed.texto; ed.origem = r.resultado?.origem || ed.origem;
      estadoDoEditor(ed);
      avisar(`${r.mensagem}${r.resultado?.desconhecidos?.length ? ` Atenção: o adv não conhece ${r.resultado.desconhecidos.join(', ')}; na peça, vira [lacuna].` : ''}`);
      await atualizar(true);
    } catch (e) { avisar(`Não salvou: ${e.message}`, null, null, true); }
  }
  /**
   * Prévia do modelo (item 43; LíderHub 05/12: gaveta lateral, "N campos · Usado N vezes" no cabeçalho, folha com os
   * campos marcados e, no pé, [Editar] e [Usar num caso →]).
   */
  async function verModeloDialogo(m, titulo) {
    const d0 = detalheModelo(m);
    const linha = el('p', { class: 'peq suave', text: `${nomeGrupoModelo(d0.grupo)} · ${d0.usos ? `Usado ${d0.usos} ${d0.usos === 1 ? 'vez' : 'vezes'}` : 'Ainda não usado'}` });
    const corpo = el('div', { slot: 'previa-modelo-corpo' }, esqueleto('Lendo o modelo…', 8));
    const d = el('dialog', { slot: 'sheet', 'data-estreito': true, 'data-entrando': true, 'aria-labelledby': 'previa-t' });
    d.append(el('header', { slot: 'sheet-cabecalho' }, el('div', { slot: 'sheet-titulo' }, el('h2', { id: 'previa-t', tabindex: '-1', text: titulo }), linha),
      el('button', { slot: 'button', type: 'button', 'data-variante': 'fantasma', 'data-icone': true, 'aria-label': 'Fechar', title: 'Fechar', on: { click: () => d.close() } }, icone('x'))),
    corpo,
    el('footer', { slot: 'sheet-rodape' },
      ehAdvogada() && !d0.arquivado ? el('button', { slot: 'button', 'data-variante': 'contorno', type: 'button', on: { click: () => { d.close(); ir(`documentos/modelos/editar/${m}`); } } }, icone('pencil'), 'Editar') : null,
      d0.arquivado ? null : el('button', { slot: 'button', 'data-variante': 'primario', type: 'button', on: { click: () => { d.close(); usarModelo(m); } } }, 'Usar num caso', icone('arrow-right'))));
    d.addEventListener('close', () => { const v = d._volta; d.remove(); v?.isConnected && v.focus(); });
    d._volta = document.activeElement;
    document.body.append(d); d.showModal(); d.querySelector('h2').focus();
    if (!MODO_API) { corpo.replaceChildren(vazio('A demonstração estática não lê o texto dos modelos. Veja no servidor.')); return; }
    try {
      const r = await api(`/api/modelo?nome=${encodeURIComponent(m)}`);
      linha.textContent = `${nomeGrupoModelo(d0.grupo)} · ${r.campos.length} ${r.campos.length === 1 ? 'campo' : 'campos'} · ${d0.usos ? `Usado ${d0.usos} ${d0.usos === 1 ? 'vez' : 'vezes'}` : 'Ainda não usado'}`;
      corpo.replaceChildren(el('div', { slot: 'folha-papel' }, textoComLacunas(r.texto)),
        el('details', { slot: 'previa-campos' }, el('summary', {}, `Campos que o adv preenche com o caso · ${r.campos.length}`), camposDoModelo(r.campos, () => d.close())),
        el('p', { class: 'peq suave', text: 'O que faltar no caso vira [lacuna] para a advogada completar.' }));
    } catch (e) { corpo.replaceChildren(vazio(`Não consegui ler: ${e.message}`)); }
  }
  const NC = () => (E.novoContrato ||= { passo: 1, judicial: false, caso: '', data: HOJE, busca: '', gerado: null });
