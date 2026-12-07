  /**
   * Item 219 (LíderHub abria a URL crua do armazenamento): o documento abre num visor dentro do painel (imagem e PDF),
   * com [Baixar] e [Voltar]. Outro tipo: só baixar. Com a privacidade ligada, a imagem vem borrada até revelar.
   */
  function abrirVisor(k, doc) {
    const nome = String(doc.titulo || doc.arquivo).split('/').pop();
    const url = urlDocumento(k, doc.arquivo);
    const img = /\.(png|jpe?g|webp|gif)$/i.test(doc.arquivo || '');
    const pdf = /\.pdf$/i.test(doc.arquivo || '');
    const chave = `${k.id}:${doc.arquivo}`;
    const corpo = !MODO_API ? el('p', { class: 'suave', text: 'Protótipo: no servidor, o documento abre aqui.' })
      : img ? el('img', { slot: 'visor-img', src: url, alt: nome, 'data-borrado': (E.lgpdBorrar && !E.reveladosDoc.has(chave)) || null })
        : pdf ? el('iframe', { slot: 'visor-pdf', src: url, title: nome })
          : el('p', { class: 'suave', text: 'Sem prévia para este tipo de arquivo: baixe para abrir.' });
    const d = el('dialog', { slot: 'visor', 'aria-label': `Documento: ${nome}` },
      el('header', { slot: 'visor-topo' }, botao('Voltar', { variante: 'fantasma', icone: 'arrow-left', on: { click: () => d.close() } }), el('strong', { text: nome }), el('span', { class: 'espaco' }),
        img && E.lgpdBorrar ? botao('Revelar', { variante: 'contorno', icone: 'eye', on: { click: (e) => { E.reveladosDoc.add(chave); corpo.removeAttribute('data-borrado'); e.currentTarget.remove(); } } }) : null,
        MODO_API ? el('a', { slot: 'button', 'data-variante': 'contorno', href: urlDocumento(k, doc.arquivo, true), download: nome }, icone('download'), 'Baixar') : null),
      el('div', { slot: 'visor-corpo' }, corpo));
    d.addEventListener('close', () => d.remove());
    (document.querySelector('dialog[data-slot="sheet"][open]') || document.body).append(d);
    d.showModal();
  }
  /** Item 216: tipo do documento previdenciário, pelo nome que o organizador deu (ou o do arquivo). */
  const TIPOS_DOC = [['identidade', 'Identidade', /\b(rg|cpf|cnh|identidade|certid[aã]o|nascimento|casamento)\b/i], ['cnis', 'CNIS', /\bcnis\b/i], ['ctps', 'CTPS', /\b(ctps|carteira de trabalho)\b/i], ['ppp', 'PPP', /\b(ppp|ltcat|perfil profissiogr)/i],
    ['laudos', 'Laudos', /\b(laudo|atestado|exame|receita|relat[oó]rio m[eé]dico|prontu[aá]rio|cid)\b/i], ['comprovantes', 'Comprovantes', /\b(comprovante|resid[eê]ncia|renda|extrato|conta de|holerite|contracheque)\b/i]];
  const tipoDoc = (t) => TIPOS_DOC.find(([, , re]) => re.test(`${t.titulo || ''} ${t.nome || ''} ${String(t.arquivo || '').replace(/[_-]/g, ' ')}`))?.[0] || 'outros';
  function documentosReais(k, x) {
    const d = x.documentos;
    const todosSemFiltro = [...d.a_organizar.map((a) => ({ ...a, novo: true, titulo: a.arquivo.split('/').pop() })), ...d.organizados.map((o) => ({ ...o, titulo: o.nome }))];
    // Item 216: chips pelo tipo, com contagem, e "Falta organizar"; o total é a soma das partes (item 220).
    const filtroDoc = E.docTipo?.caso === k.id ? E.docTipo.tipo : '';
    const conta = (tp) => todosSemFiltro.filter((t) => (tp === 'novos' ? t.novo : !t.novo && tipoDoc(t) === tp)).length;
    const todos = filtroDoc ? todosSemFiltro.filter((t) => (filtroDoc === 'novos' ? t.novo : !t.novo && tipoDoc(t) === filtroDoc)) : todosSemFiltro;
    const chipDoc = (v, t, n, dicaTxt) => el('button', { type: 'button', slot: 'filter-pill', 'aria-pressed': String(filtroDoc === v), title: dicaTxt, on: { click: () => { E.docTipo = { caso: k.id, tipo: v }; conteudo(rota()); } } }, t, ' ', contagem(n, v === 'novos' && n ? 'novo' : null));
    const chips = todosSemFiltro.length ? el('div', { slot: 'filter-pills', role: 'group', 'aria-label': 'Tipo de documento' },
      chipDoc('', 'Todos', todosSemFiltro.length, `Todos os ${todosSemFiltro.length} arquivos da pasta: ${d.organizados.length} organizado${d.organizados.length === 1 ? '' : 's'} + ${d.a_organizar.length} a organizar`),
      [...TIPOS_DOC.map(([v, t]) => [v, t]), ['outros', 'Outros']].map(([v, t]) => [v, t, conta(v)]).filter(([, , n]) => n).map(([v, t, n]) => chipDoc(v, t, n, `Documentos organizados que parecem ${t.toLowerCase()} (pelo nome)`)),
      conta('novos') ? chipDoc('novos', 'Falta organizar', conta('novos'), 'Chegaram e ainda não foram classificados pelo organizador') : null,
      el('span', { class: 'espaco' }),
      el('div', { slot: 'toggle-group', role: 'group', 'aria-label': 'Ver como' }, [['lista', 'Lista', 'list'], ['grade', 'Grade', 'layout-grid']].map(([v, t, ic]) =>
        el('button', { type: 'button', 'aria-pressed': String((E.docVisao || 'lista') === v), 'aria-label': t, title: t, on: { click: () => { E.docVisao = v; conteudo(rota()); } } }, icone(ic))))) : null;
    const sel = todos.find((t) => t.arquivo === E.docSel) || null;
    const escolher = (t) => { E.docSel = t.arquivo === E.docSel ? null : t.arquivo; conteudo(rota()); };
    const item = (t, ic, sub, seloFim) => el('li', { 'data-selecionado': sel?.arquivo === t.arquivo || null },
      el('button', { type: 'button', 'aria-pressed': String(sel?.arquivo === t.arquivo), style: 'display:flex;align-items:center;gap:10px;width:100%;text-align:left',
        on: { click: () => escolher(t) } }, icone(ic), el('div', { style: 'flex:1;min-width:0' }, el('div', { text: t.titulo }), el('div', { class: 'peq suave', text: sub })), seloFim));
    // Item 217: grade de miniaturas (a imagem; PDF e outros com o ícone, sem ler o conteúdo).
    const ladrilho = (t) => {
      const ehImgT = /\.(png|jpe?g|webp|gif)$/i.test(t.arquivo || '');
      const chaveT = `${k.id}:${t.arquivo}`;
      return el('li', {}, el('button', { type: 'button', slot: 'doc-ladrilho', 'aria-pressed': String(sel?.arquivo === t.arquivo), title: t.titulo, on: { click: () => escolher(t), dblclick: () => abrirVisor(k, t) } },
        el('span', { slot: 'doc-ladrilho-previa' }, ehImgT && MODO_API ? el('img', { src: urlDocumento(k, t.arquivo), alt: '', loading: 'lazy', 'data-borrado': (E.lgpdBorrar && !E.reveladosDoc.has(chaveT)) || null }) : icone(/\.pdf$/i.test(t.arquivo || '') ? 'file-text' : 'file')),
        el('span', { slot: 'doc-ladrilho-nome', text: t.titulo }), t.novo ? selo('Novo', 'novo') : !t.legivel && t.legivel !== undefined ? selo('Ilegível', 'urgente') : null));
    };
    const linhas = [
      ...todos.filter((t) => t.novo).map((a) => item(a, 'file-plus', a.duplicado ? 'parece duplicado' : `${(ORIGEM_DOC[a.origem] || ['', 'chegou'])[1].toLowerCase()}${a.chegou_em ? ` · ${dataBR(a.chegou_em)}` : ''} · falta organizar`, selo('Novo', 'novo', 'file-plus'))),
      ...todos.filter((t) => !t.novo).map((o) => item(o, 'file-text', [o.data ? dataBR(o.data) : '', o.titular].filter(Boolean).join(' · '), !o.legivel ? selo('Ilegível', 'urgente') : o.duplicado ? selo('Duplicado') : null)),
    ];
    // Painel de detalhe do arquivo (LíderHub: "de onde veio e se tem link"); aqui nunca há link público.
    const og = sel ? ORIGEM_DOC[sel.origem] || ['file', 'Origem não registrada'] : null;
    const ehImg = sel && /\.(png|jpe?g|webp)$/i.test(sel.arquivo || '');
    const chaveRev = sel ? `${k.id}:${sel.arquivo}` : '';
    const revelada = E.reveladosDoc.has(chaveRev);
    const imgPrevia = sel && ehImg && MODO_API ? el('div', { slot: 'doc-previa-wrap' },
      el('img', { slot: 'doc-previa-img', 'data-borrado': (E.lgpdBorrar && !revelada) || null, alt: sel.titulo,
        src: `/api/caso/documento?caso=${encodeURIComponent(k.id)}&arquivo=${encodeURIComponent(String(sel.arquivo).startsWith('documentos/') ? sel.arquivo : `documentos/${sel.arquivo}`)}` }),
      E.lgpdBorrar ? botao(revelada ? 'Ocultar imagem' : 'Revelar imagem', { variante: 'contorno', icone: revelada ? 'eye-off' : 'eye',
        on: { click: () => { if (revelada) E.reveladosDoc.delete(chaveRev); else E.reveladosDoc.add(chaveRev); conteudo(rota()); } } }) : null) : null;
    const detalhe = cartaoCaso('Detalhe do arquivo', 'info', null, sel ? el('dl', { slot: 'detalhe-doc' },
      el('dt', { text: 'Arquivo' }), el('dd', {}, el('code', { text: sel.arquivo })),
      el('dt', { text: 'De onde veio' }), el('dd', { class: 'linha' }, icone(og[0]), `${og[1]}${sel.por ? ` por ${semFict(sel.por)}` : ''}`),
      el('dt', { text: 'Chegou em' }), el('dd', { text: sel.chegou_em ? dataBR(sel.chegou_em) : '—' }),
      sel.novo ? null : [el('dt', { text: 'Organizado em' }), el('dd', { text: sel.organizado_em ? dataBR(sel.organizado_em) : '—' }),
        el('dt', { text: 'Data do documento' }), el('dd', { text: sel.data ? dataBR(sel.data) : '—' }), el('dt', { text: 'Titular' }), el('dd', { text: sel.titular || '—' })],
      el('dt', { text: 'Link' }), el('dd', { class: 'suave', text: 'Nenhum: o arquivo fica só na pasta do caso.' }))
      : el('p', { class: 'suave', text: 'Nenhum arquivo selecionado. Clique num arquivo para ver de onde veio e quando chegou.' }), imgPrevia, sel ? acoesDoDocumento(k, sel) : null);
    const faltas = [...d.faltam.map((n) => [n, 'Falta']), ...d.vencidos.map((v) => [`${v.nome} (o de ${dataBR(v.data)} venceu)`, 'Vencido']), ...d.ilegiveis.map((n) => [`${n} legível`, 'Reenviar']),
      ...(k.documentos_pendentes || []).filter((n) => !d.faltam.includes(n)).map((n) => [n, 'Pedido'])];
    const inputDoc = MODO_API ? el('input', { type: 'file', hidden: true, accept: '.pdf,.png,.jpg,.jpeg,.webp,.txt,.md,.csv', on: { change: async (e) => {
      const arq = e.target.files?.[0];
      e.target.value = '';
      if (!arq) return;
      avisar(`Enviando ${arq.name}…`);
      try {
        const res = await fetch(`/api/caso/documento?caso=${encodeURIComponent(k.id)}&nome=${encodeURIComponent(arq.name)}`, {
          method: 'POST',
          headers: { 'X-CSRF': SESSAO?.csrf || '', 'Content-Type': arq.type || 'application/octet-stream' },
          body: arq,
        });
        const j = await res.json().catch(() => ({}));
        if (!res.ok) throw new Error(j.message || `Erro ${res.status}`);
        k.detalhe = null;
        avisar(j.mensagem || 'Documento enviado.');
        await atualizar(true);
      } catch (err) {
        avisar(err.message, null, null, true);
      }
    } } }) : null;
    // Item 218: o vazio diz de onde os documentos chegam e como pedir o que falta.
    const vazioDocs = el('div', { slot: 'doc-vazio' }, el('p', { text: 'Nenhum documento ainda.' }),
      el('p', { class: 'peq suave', text: 'O que o cliente manda pelo WhatsApp cai em “A organizar” (Documentos › A organizar) e, organizado, aparece aqui. Para pedir o que falta, veja a lista “Faltam” ao lado: o pedido sai pela conversa do cliente.' }),
      D.contatos.find((c) => c.caso === k.id) ? el('a', { slot: 'button', 'data-variante': 'contorno', href: `#/atendimento/todas/${encodeURIComponent(D.contatos.find((c) => c.caso === k.id).id)}` }, icone('message-circle'), 'Abrir a conversa') : null);
    return el('div', { slot: 'case-grid' },
      cartaoCaso('Na pasta do caso', 'folder-open', d.a_organizar.length ? 'novo' : null, chips,
        !todosSemFiltro.length ? vazioDocs : !todos.length ? el('p', { class: 'suave', text: 'Nenhum documento deste tipo.' })
          : (E.docVisao || 'lista') === 'grade' ? el('ul', { slot: 'doc-grade' }, todos.map(ladrilho)) : el('ul', { slot: 'lista-linhas' }, linhas),
        MODO_API ? el('div', { class: 'linha', style: 'margin-top:8px' }, inputDoc, botao('Enviar documento…', { variante: 'contorno', escrita: true, icone: 'upload', on: { click: () => inputDoc.click() } })) : null),
      linhas.length ? detalhe : null,
      cartaoCaso('Faltam', 'files', null, faltas.length ? el('ul', { slot: 'lista-linhas' }, faltas.map(([t, rot]) => el('li', {}, icone('circle-dashed'), el('div', { text: t }), selo(rot)))) : el('p', { class: 'suave', text: 'Nada pendente pela lista do benefício.' }),
        d.a_organizar.length ? botao('Organizar os novos', { escrita: true, icone: 'files', on: { click: () => fazer('adv organizar', { acao: 'organizar' }) } }) : null),
      cartaoVersoes(x));
  }
  /**
   * Peças e versões (item 181; LíderHub: seletor de versões com a "no ar" marcada): cada peça com as versões, quem e quando,
   * de qual modelo partiu e a aprovada pela advogada (o SHA-256 confere). Versão nova é um arquivo novo; nada é apagado.
   */
  function cartaoVersoes(x) {
    const l = x?.pecas || [];
    if (!l.length) return cartaoCaso('Peças e versões', 'files', null, el('p', { class: 'suave', text: 'Nenhuma peça ainda. O redator da equipe de IA cria a peça a partir de um modelo do escritório.' }),
      x?.id ? pedirALia(`Qual peça o caso ${x.id} precisa agora e de qual modelo?`, el('a', { slot: 'button', 'data-variante': 'contorno', href: '#/documentos/modelos' }, icone('file-text'), 'Ver os modelos')) : null);
    const dt = (iso) => (iso ? new Date(iso).toLocaleString('pt-BR', { day: '2-digit', month: '2-digit', year: '2-digit', hour: '2-digit', minute: '2-digit' }) : '—');
    return cartaoCaso('Peças e versões', 'files', null, el('ul', { slot: 'lista-versoes' }, l.map((p) => {
      const ap = p.versoes.find((v) => v.aprovada);
      const atual = p.versoes[0];
      return el('li', {}, el('details', { open: p.versoes.length > 1 && atual !== ap ? true : null },
        el('summary', {}, icone(p.tipo === 'contratacao' ? 'signature' : 'file-text'), el('strong', { text: p.peca.replace(/-/g, ' ') }),
          el('span', { class: 'peq suave', text: `${p.versoes.length} versã${p.versoes.length === 1 ? 'o' : 'ões'}` }),
          ap ? comDica(selo(ap === atual ? `Aprovada · v${ap.numero}` : `Aprovada é a v${ap.numero}`, ap === atual ? 'assinado' : 'pendente', 'stamp'), `${DICA_HASH} Aprovada por ${semFict(ap.aprovada.por)} (${ap.aprovada.tipo}).`)
            : selo('Sem aprovação', null, 'circle-dashed')),
        el('ol', { reversed: true }, p.versoes.map((v) => el('li', { 'data-aprovada': v.aprovada ? '' : null },
          el('strong', { text: `v${v.numero}` }), v === atual ? selo('a mais nova', 'novo') : null, v.aprovada ? selo('aprovada', 'assinado', 'stamp') : null,
          el('span', { class: 'peq suave', text: [`gravada ${dt(v.alterado_em)}`, v.modelo ? `do modelo ${v.modelo}` : '', v.aprovada ? `aprovada por ${semFict(v.aprovada.por)}` : ''].filter(Boolean).join(' · ') }),
          el('code', { class: 'peq suave', title: `Impressão digital (SHA-256): ${v.sha256}`, text: v.arquivo.split('/').pop() }))))));
    })));
  }
  function excluirItemTela(k, ref) {
    const motivo = el('input', { maxlength: '300', placeholder: 'Opcional' });
    dialogo({ titulo: `Excluir ${NOME_ITEM[ref.lista]}?`, descricao: 'Vai para a lixeira: dá para restaurar em Gestão › Lixeira. Fica no histórico do caso.', confirmar: 'Mandar para a lixeira',
      campos: [campo('Motivo', motivo)],
      comando: () => `adv caso excluir-item --caso casos/${k.id} --lista ${ref.lista} --indice ${ref.indice} --chave ${ref.chave} --por "<seu nome>"`,
      pedido: () => ({ acao: 'item_excluir', caso: k.id, ...ref, ...(motivo.value.trim() ? { motivo: motivo.value.trim() } : {}) }) });
  }
  /** `campos`: [[campo, rótulo, valor, tipo ('text'|'date'|'time'|'textarea'|'select'), opções]]. Só vai o que mudou. */
  function editarItemTela(k, ref, campos, aviso = '') {
    const entradas = campos.map(([c, rot, v, tipo, opcoes]) => {
      const inp = tipo === 'select' ? el('select', { 'data-item': c }, opcoes.map(([o, t]) => el('option', { value: o, text: t, selected: o === v })))
        : tipo === 'textarea' ? el('textarea', { 'data-item': c, rows: 4, maxlength: 500 }, String(v ?? ''))
          : el('input', { 'data-item': c, type: tipo || 'text', value: String(v ?? ''), maxlength: 300 });
      inp._inicial = inp.value;
      return campo(rot, inp);
    });
    dialogo({ titulo: `Editar ${NOME_ITEM[ref.lista]}`, descricao: 'Só o que você mudar é gravado; a mudança fica no histórico do caso (quem, quando, de e para).', confirmar: 'Gravar',
      campos: [aviso ? el('p', { class: 'peq', 'data-estado': 'pendente', text: aviso }) : null, ...entradas].filter(Boolean),
      comando: () => `adv caso editar --caso casos/${k.id} --lista ${ref.lista} --indice ${ref.indice} --chave ${ref.chave} --campos '{…}' --por "<seu nome>"`,
      pedido: () => {
        const mud = {};
        for (const inp of document.querySelectorAll('dialog [data-item]')) if (inp.value !== inp._inicial) mud[inp.dataset.item] = inp.value;
        if (!Object.keys(mud).length) throw new Error('Nada mudou.');
        return { acao: 'item_editar', caso: k.id, ...ref, campos: mud };
      } });
  }
  const acoesDoItem = (k, ref, editar) => (MODO_API && ref ? el('span', { class: 'linha', style: 'gap:2px' },
    botao(`Editar ${NOME_ITEM[ref.lista]}`, { variante: 'fantasma', soIcone: true, icone: 'pencil', escrita: true, on: { click: editar } }),
    botao(`Excluir ${NOME_ITEM[ref.lista]}`, { variante: 'fantasma', soIcone: true, icone: 'trash', escrita: true, on: { click: () => excluirItemTela(k, ref) } })) : null);
  const editarPrazo = (k, p) => editarItemTela(k, p.item, [['descricao', 'Descrição', p.descricao], ['vencimento', 'Fatal', p.vencimento, 'date'], ['origem', 'Origem', p.origem],
    ['justica', 'Calendário', p.justica || 'federal', 'select', [['federal', 'Justiça Federal'], ['estadual', 'Justiça Estadual']]]], 'Mudou a data ou o calendário: o prazo interno é recalculado e a conferência cai (alguém confere de novo).');
  const editarCompromisso = (k, e) => editarItemTela(k, e.item, [['tipo', 'Tipo', e.tipo_id, 'select', Object.entries(N.COMPROMISSOS || {}).map(([v, t]) => [v, t])], ['data', 'Data', e.data, 'date'], ['hora', 'Hora', e.hora, 'time'],
    ['local', 'Local', e.local], ['descricao', 'Descrição', e.descricao]], 'Mudou a data ou a hora: os avisos ao cliente (7 e 1 dia antes) voltam a valer.');
  const editarAnotacao = (k, a) => editarItemTela(k, a.item, [['texto', 'Texto', a.texto, 'textarea']]);
  /** Documento do caso (Lote B + Onda 3): abrir, baixar, renomear, mover para outro caso ou mandar para a lixeira. */
  function acoesDoDocumento(k, doc) {
    if (!MODO_API || !doc?.arquivo) return null;
    const arqRel = String(doc.arquivo).startsWith('documentos/') ? doc.arquivo : `documentos/${doc.arquivo}`;
    const nomeAtual = arqRel.split('/').pop();
    const urlDoc = `/api/caso/documento?caso=${encodeURIComponent(k.id)}&arquivo=${encodeURIComponent(arqRel)}`;
    return el('div', { class: 'linha', style: 'gap:6px;flex-wrap:wrap;margin-top:8px' },
      botao('Abrir', { variante: 'contorno', icone: 'eye', on: { click: () => abrirVisor(k, doc) } }),
      el('a', { slot: 'button', 'data-variante': 'contorno', href: `${urlDoc}&baixar=1`, download: nomeAtual }, icone('download'), 'Baixar'),
      botao('Renomear', { icone: 'pencil', escrita: true, on: { click: () => {
        const nome = el('input', { required: true, maxlength: '120', value: nomeAtual.replace(/\.[^.]+$/, '') });
        dialogo({ titulo: 'Renomear documento', descricao: 'A extensão fica. Fica no histórico do caso.', confirmar: 'Renomear', campos: [campo('Nome novo', nome)],
          comando: () => `adv documentos renomear --caso casos/${k.id} --arquivo "${arqRel}" --nome "${nome.value}"`,
          pedido: () => ({ acao: 'documento', op: 'renomear', caso: k.id, arquivo: arqRel, nome: nome.value.trim() }) });
      } } }),
      botao('Mover para outro caso', { icone: 'folder-open', escrita: true, on: { click: () => {
        const para = el('select', { required: true }, el('option', { value: '', text: 'Escolha o caso' }), ativos().filter((c) => c.id !== k.id).map((c) => el('option', { value: c.id, text: `${semFict(c.apelido)} · ${c.id}` })));
        dialogo({ titulo: 'Mover documento', descricao: 'Vai para documentos/00-recebidos do outro caso; o organizador classifica de novo.', confirmar: 'Mover', campos: [campo('Para o caso', para)],
          comando: () => `adv documentos mover --caso casos/${k.id} --arquivo "${arqRel}" --para ${para.value || '<caso>'}`,
          pedido: () => { if (!para.value) throw new Error('Escolha o caso.'); return { acao: 'documento', op: 'mover', caso: k.id, arquivo: arqRel, para: para.value }; } });
      } } }),
      botao('Excluir', { icone: 'trash', escrita: true, variante: 'fantasma', on: { click: () => {
        const motivo = el('input', { maxlength: '300', placeholder: 'Opcional' });
        dialogo({ titulo: `Excluir ${nomeAtual}?`, descricao: 'Vai para a lixeira: dá para restaurar em Gestão › Lixeira.', confirmar: 'Mandar para a lixeira', campos: [campo('Motivo', motivo)],
          comando: () => `adv documentos excluir --caso casos/${k.id} --arquivo "${arqRel}"`,
          pedido: () => ({ acao: 'documento', op: 'excluir', caso: k.id, arquivo: arqRel, ...(motivo.value.trim() ? { motivo: motivo.value.trim() } : {}) }) });
      } } }));
  }
  /**
   * Item 212 (LíderHub: compositor da aba Atividades): no topo de Prazos e agenda, escrever e escolher o que é — anotação,
   * próxima ação (com tipo e data) ou compromisso (tipo, data e hora). Prazo processual continua pelo diálogo, com a
   * conferência. Esc limpa só o compositor (item 211).
   */
  function compositorDoCaso(k) {
    if (k.etapa === 'encerrado') return null;
    const st = E.compCaso?.caso === k.id ? E.compCaso : (E.compCaso = { caso: k.id, tipo: 'anotacao', tipoAcao: '', tipoAg: 'atendimento', data: somaDias(HOJE, 1), hora: '' });
    const texto = el('textarea', { slot: 'compositor-caso-texto', rows: 2, maxlength: 500, 'data-edicao-na-linha': '', 'aria-label': 'O que registrar no caso',
      placeholder: st.tipo === 'anotacao' ? 'Anote o que aconteceu (vai para a linha do tempo)' : st.tipo === 'acao' ? 'Próxima ação: verbo e objeto, ex.: Ligar para a cliente' : 'Detalhe do compromisso (opcional), ex.: levar laudos' });
    texto.value = st.texto || '';
    texto.addEventListener('input', () => { st.texto = texto.value; atualizarPe(); });
    const dia = el('input', { type: 'date', 'aria-label': 'Data', value: st.data, min: HOJE, on: { change: (e) => { st.data = e.target.value; atualizarPe(); } } });
    const hora = el('input', { type: 'time', 'aria-label': 'Hora (vazia = dia inteiro)', value: st.hora, on: { change: (e) => { st.hora = e.target.value; } } });
    const tipos = el('div', { slot: 'toggle-group', role: 'radiogroup', 'aria-label': 'O que é' }, [['anotacao', 'Anotação', 'sticky-note'], ['acao', 'Próxima ação', 'clock'], ['compromisso', 'Compromisso', 'calendar']].map(([v, t, ic]) =>
      el('button', { type: 'button', role: 'radio', 'aria-checked': String(st.tipo === v), on: { click: () => { st.tipo = v; conteudo(rota()); } } }, icone(ic), t)));
    const extra = st.tipo === 'acao'
      ? [el('select', { slot: 'select', 'data-tamanho': 'p', 'aria-label': 'Tipo da ação', on: { change: (e) => { st.tipoAcao = e.target.value; } } }, [['', 'Tipo (opcional)'], ...Object.entries(N.TIPOS_ACAO || {})].map(([v, t]) => el('option', { value: v, text: t, selected: st.tipoAcao === v }))), dia]
      : st.tipo === 'compromisso'
        ? [el('select', { slot: 'select', 'data-tamanho': 'p', 'aria-label': 'Tipo de compromisso', on: { change: (e) => { st.tipoAg = e.target.value; } } }, Object.entries(N.COMPROMISSOS || {}).map(([v, t]) => el('option', { value: v, text: t, selected: st.tipoAg === v }))), dia, hora]
        : [];
    const enviar = botao(st.tipo === 'anotacao' ? 'Anotar' : st.tipo === 'acao' ? 'Marcar a ação' : 'Agendar', { variante: 'primario', escrita: true, icone: 'check', on: { click: () => {
      const t = texto.value.trim();
      const limpar = () => { E.compCaso = null; k.detalhe = null; };
      if (st.tipo === 'anotacao') { if (!t) { texto.focus(); return; } fazer(`adv caso anotar --caso casos/${k.id} --texto "…"`, { acao: 'anotar', casos: [k.id], texto: t }).then(limpar).catch(() => {}); return; }
      if (!st.data) { dia.focus(); return; }
      if (st.tipo === 'acao') { if (!t) { texto.focus(); return; } fazer(`adv caso proxima --caso casos/${k.id} --descricao "${t}" --data ${st.data}${st.tipoAcao ? ` --tipo ${st.tipoAcao}` : ''}`, { acao: 'remarcar', casos: [k.id], data: st.data, descricao: t, ...(st.tipoAcao ? { tipo: st.tipoAcao } : {}) }).then(limpar).catch(() => {}); return; }
      fazer(`adv agenda add --caso casos/${k.id} --tipo ${st.tipoAg} --data ${st.data}${st.hora ? ` --hora ${st.hora}` : ''}`, { acao: 'agenda_novo', caso: k.id, tipo: st.tipoAg, data: st.data, ...(st.hora ? { hora: st.hora } : {}), ...(t ? { descricao: t } : {}) }).then(limpar).catch(() => {});
    } } });
    const pe = el('span', { class: 'peq suave' });
    function atualizarPe() { pe.textContent = st.tipo === 'anotacao' ? `${texto.value.length}/500 · fica na linha do tempo com o seu nome` : st.data ? `para ${dataRelativa(st.data)} (${dataBR(st.data)})` : 'escolha a data'; }
    atualizarPe();
    texto.addEventListener('keydown', (e) => { if (e.key === 'Escape' && texto.value) { e.preventDefault(); texto.value = ''; st.texto = ''; atualizarPe(); } if (e.key === 'Enter' && (e.ctrlKey || e.metaKey)) { e.preventDefault(); enviar.click(); } });
    return el('section', { slot: 'compositor-caso', 'aria-label': 'Registrar no caso' }, tipos, texto,
      el('div', { slot: 'compositor-caso-pe' }, ...extra, pe, el('span', { class: 'espaco' }),
        botao('Lançar prazo…', { variante: 'fantasma', icone: 'hourglass', on: { click: () => lancarPrazo(k) } }), enviar));
  }
