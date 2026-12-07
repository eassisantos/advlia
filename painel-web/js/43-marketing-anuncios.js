  // ---------- Marketing › Anúncios (decisão do dono, 02/12/2026: o painel é o frontend do criador de campanhas) ----------
  const MK = () => (E.mkt ||= { lista: null, opcoes: null, ed: null, todas: null });
  const qMkt = () => new URLSearchParams(location.hash.split('?')[1] || '');
  const servicoMkt = (id) => MK().opcoes?.servicos.find((s) => s.id === id);
  const nomeDoTema = (m) => (m.servico === 'outro' ? (m.servico_outro || 'o seu direito') : servicoMkt(m.servico)?.nome || m.servico);
  const tituloPadraoMkt = (m) => `Dúvidas sobre ${nomeDoTema(m)}?`.slice(0, 40);
  const mensagemPadraoMkt = (m, codigo) => `Olá! Quero saber sobre ${m.servico === 'outro' ? (m.servico_outro || 'um serviço') : nomeDoTema(m)} (${codigo.slice(0, 7)})`.slice(0, 160);
  const nomePadraoMkt = (m) => `[CONVERSAS] [${nomeDoTema(m).toUpperCase().replace(/-/g, ' ').replace(/[^A-Z0-9À-Ú/ ]/g, '').slice(0, 40)}] [BRASIL]`;
  function dadosMkt() {
    const m = MK();
    if (!MODO_API) {
      if (!m.todas) { m.todas = structuredClone(D.marketing?.campanhas || []); m.opcoes = D.marketing?.opcoes || null; }
      m.lista = m.todas.map(resumoMkt);
      return m;
    }
    if (!m.lista && !m.lendo) carregarMkt();
    return m;
  }
  async function carregarMkt() {
    const m = MK();
    m.lendo = true;
    try { const r = await api('/api/marketing'); m.lista = r.campanhas; m.opcoes = r.opcoes; } catch (e) { m.lista ||= []; avisar(`Não consegui ler as campanhas: ${e.message}`, null, null, true); } finally { m.lendo = false; }
    if (rota()[0] === 'marketing') conteudo(rota());
  }
  function trocarCampanha(ed, c) { ed.c = c; ed.m = camposEd(c); ed.sel = Math.min(ed.sel, c.anuncios.length - 1); MK().lista = MODO_API ? null : MK().lista; if (!MODO_API) { const i = MK().todas.findIndex((x) => x.id === c.id); if (i >= 0) MK().todas[i] = c; else MK().todas.unshift(c); } }

  async function abrirCampanha(id) {
    const m = MK();
    if (!MODO_API) { const c = (m.todas || []).find((x) => x.id === id); m.ed = c ? novoEd(structuredClone(c)) : null; return; }
    m.ed = { id, lendo: true };
    try { m.ed = novoEd(await api(`/api/marketing/campanha?id=${encodeURIComponent(id)}`)); } catch (e) { m.ed = null; avisar(`Não consegui abrir a campanha: ${e.message}`, null, null, true); ir('marketing/anuncios'); return; }
    if (rota()[0] === 'marketing') conteudo(rota());
  }
  /** Ação do marketing pelo /api/acao (uma chave por clique). Devolve a campanha gravada (o adv devolve a campanha inteira). */
  async function acaoMkt(pedido) {
    E.gravando = true;
    try {
      const r = await api('/api/acao', { method: 'POST', headers: { 'Content-Type': 'application/json', 'X-CSRF': SESSAO?.csrf || '', 'Idempotency-Key': chaveNova() }, body: JSON.stringify(pedido) });
      MK().lista = null;
      return r;
    } catch (e) {
      avisar(/conex|fetch/i.test(e.message) ? 'Sem conexão com o servidor. Confira a internet e tente de novo.' : `Não gravou: ${e.message}`, null, null, true);
      throw e;
    } finally { E.gravando = false; }
  }
  /** Salva o que mudou no passo. No protótipo, aplica aqui mesmo e mostra o comando. */
  async function salvarEd(ed = MK().ed) {
    const mud = mudancasEd(ed);
    if (!Object.keys(mud).length) return true;
    if (!MODO_API) {
      avisar('Protótipo: nada foi gravado. Na fase 2, isto roda:', `adv marketing editar ${ed.id} --versao ${ed.c.versao} --mudancas '${JSON.stringify(mud)}'`);
      trocarCampanha(ed, { ...ed.c, ...structuredClone(ed.m), anuncios: ed.c.anuncios.map((a) => ({ ...a, texto: ed.m.anuncios.find((x) => x.codigo === a.codigo)?.texto ?? a.texto })), versao: ed.c.versao + 1, atualizada_em: new Date().toISOString() });
      return true;
    }
    try { const r = await acaoMkt({ acao: 'marketing_editar', campanha: ed.id, versao: ed.c.versao, mudancas: mud }); trocarCampanha(ed, r.resultado); return true; } catch { return false; }
  }
  const irPasso = (id, n) => { location.hash = `#/marketing/anuncios/${encodeURIComponent(id)}?passo=${n}`; };
  function redesenharEd(focoId) { conteudo(rota()); if (focoId) document.getElementById(focoId)?.focus({ preventScroll: true }); }

  // ----- lista -----
  function telaAnuncios() {
    const m = dadosMkt();
    const doTipo = (c, k) => (k === 'todas' ? c.estado !== 'descartada' : k === 'rascunhos' ? c.estado === 'rascunho' : k === 'pacote' ? c.estado === 'pacote' : c.estado === 'descartada');
    // LíderHub (referencia-ui/23): aba vazia não se escolhe; pela URL, cai em Todas.
    const contagem = (k) => (m.lista || []).filter((c) => doTipo(c, k)).length;
    const pedida = SITUACOES_MKT.some(([k]) => k === qMkt().get('situacao')) ? qMkt().get('situacao') : 'todas';
    const sit = m.lista && pedida !== 'todas' && !contagem(pedida) ? 'todas' : pedida;
    const novo = botao('Nova campanha', { variante: 'primario', icone: 'plus', escrita: true, on: { click: antesDeCriar } });
    const topo = el('div', { slot: 'toolbar' }, el('h1', { text: 'Anúncios' }), el('span', { class: 'peq suave', text: 'Campanhas do escritório no Facebook e no Instagram, com a conversa no WhatsApp.' }), el('span', { class: 'espaco' }), novo);
    if (!m.lista) return [topo, esqueleto('Lendo as campanhas…')];
    const q = (E.buscaMkt || '').toLowerCase();
    let lista = m.lista.filter((c) => doTipo(c, sit) && (!q || c.nome.toLowerCase().includes(q) || c.id.includes(q)));
    const ord = E.ordemMkt;
    if (ord) { const f = { nome: (c) => c.nome.toLowerCase(), verba: (c) => c.verba_dia_centavos, atualizada: (c) => c.atualizada_em }[ord.col]; lista = [...lista].sort((a, b) => (f(a) < f(b) ? -1 : f(a) > f(b) ? 1 : 0) * (ord.dir === 'desc' ? -1 : 1)); }
    const abas = el('nav', { slot: 'saved-views-tabs', 'aria-label': 'Situação das campanhas' }, SITUACOES_MKT.map(([k, nome, ic]) => { const n = contagem(k); const vaz = k !== 'todas' && !n;
      return el('button', { type: 'button', slot: 'saved-view', 'aria-pressed': String(k === sit), 'aria-disabled': vaz ? 'true' : null, title: vaz ? `Nenhuma campanha em ${nome}` : null,
        on: { click: () => { if (!vaz) location.hash = `#/marketing/anuncios${k === 'todas' ? '' : `?situacao=${k}`}`; } } }, icone(ic), nome, el('span', { class: 'suave', text: ` ${n}` })); }));
    const busca = el('label', { slot: 'conversation-busca', style: 'margin:0;min-width:220px' }, icone('search'), el('input', { type: 'search', placeholder: 'Buscar campanha', 'aria-label': 'Buscar campanha pelo nome', value: E.buscaMkt || '',
      on: { input: (e) => { E.buscaMkt = e.target.value; const p = e.target.selectionStart; conteudo(rota()); const n = document.querySelector('input[aria-label="Buscar campanha pelo nome"]'); n?.focus(); n?.setSelectionRange(p, p); } } }));
    const cab = (id, nome) => { const ativo = ord?.col === id; return el('th', { scope: 'col', 'aria-sort': ativo ? (ord.dir === 'desc' ? 'descending' : 'ascending') : null },
      el('button', { type: 'button', slot: 'ordenar', title: `Ordenar por ${nome}`, on: { click: () => { E.ordemMkt = ativo && ord.dir === 'asc' ? { col: id, dir: 'desc' } : ativo ? null : { col: id, dir: id === 'nome' ? 'asc' : 'desc' }; conteudo(rota()); } } },
        nome, icone(ativo ? (ord.dir === 'desc' ? 'chevron-down' : 'chevron-up') : 'chevrons-up-down'))); };
    // LíderHub (referencia-ui/23): o chip diz só o estado; o que falta vai sob o nome, e nada disputa a célula.
    const chip = (c) => (c.estado === 'descartada' ? selo('Descartada', null, 'trash') : c.pacote?.atual ? selo('Pacote gerado', 'assinado', 'package')
      : c.pacote ? selo('Pacote desatualizado', 'pendente', 'package') : selo('Rascunho', null, 'file-pen-line'));
    const falta = (c) => (c.estado === 'descartada' || c.pacote?.atual ? null : c.pendencias ? el('span', { 'data-estado': 'pendente', text: comFalta(c.primeira_pendencia) })
      : el('span', { 'data-estado': 'assinado', text: c.pacote ? 'Pronto para gerar o pacote de novo' : 'Pronto para o pacote' }));
    const tabela = lista.length ? el('div', { slot: 'record-table-frame' }, el('table', { slot: 'record-table', 'data-cartoes': '' },
      el('thead', {}, el('tr', {}, cab('nome', 'Campanha'), el('th', { scope: 'col', text: 'Situação' }), el('th', { scope: 'col', text: 'Anúncios' }), cab('verba', 'Verba por dia'), cab('atualizada', 'Atualizada'), el('th', { scope: 'col' }, el('span', { class: 'sr', text: 'Ações' })))),
      el('tbody', {}, lista.map((c) => { const abrir = () => ir(`marketing/anuncios/${encodeURIComponent(c.id)}`);
        return el('tr', { tabindex: '0', on: { click: (e) => { if (!e.target.closest('button,a')) abrir(); }, keydown: (e) => { if (e.key === 'Enter' && e.target === e.currentTarget) abrir(); } } },
          el('td', {}, el('strong', { text: c.nome }), el('div', { slot: 'ads-row-detail', class: 'peq suave' }, ...[falta(c), `${c.servico_nome} · criada${c.criada_por ? ` por ${semFict(c.criada_por)}` : ''} em ${dataBR(c.criada_em)}`].filter(Boolean).flatMap((x, i) => (i ? [' · ', x] : [x])))),
          el('td', {}, chip(c)), el('td', { text: `${c.com_midia}/${c.anuncios} com mídia` }), el('td', { text: reaisC(c.verba_dia_centavos) }),
          el('td', { text: `${dataBR(c.atualizada_em)}${c.atualizada_por ? ` · ${semFict(c.atualizada_por)}` : ''}` }),
          el('td', { slot: 'abrir-celula' }, botao(`Mais ações de ${c.nome}`, { variante: 'fantasma', soIcone: true, icone: 'ellipsis', on: { click: (e) => menuCampanha(e.currentTarget, c) } })));
      })))) : null;
    const semNada = !m.lista.length;
    return [topo, abas, el('div', { slot: 'toolbar', 'data-secundaria': true }, busca),
      tabela || (semNada ? vazio('Nenhuma campanha ainda.', botao('Nova campanha', { variante: 'contorno', icone: 'plus', escrita: true, on: { click: antesDeCriar } }),
        'cada campanha do escritório, com a situação (o que falta ou pacote gerado), quantos anúncios têm imagem ou vídeo, a verba por dia e quem mexeu por último. A campanha só vai ao Meta pela conta de publicação, com o pacote.')
        : vazio(q ? 'Nenhuma campanha com esse nome.' : 'Nenhuma campanha nesta aba.', el('button', { type: 'button', slot: 'button', 'data-variante': 'contorno', on: { click: () => { E.buscaMkt = ''; location.hash = '#/marketing/anuncios'; conteudo(rota()); } } }, 'Ver todas'),
          q ? 'as abas e a busca valem para a lista inteira.' : null))];
  }
  function menuCampanha(ancora, c) {
    popoverEm(ancora, 'menu', `Ações de ${c.nome}`, (_r, fechar) => [
      itemMenu('pencil', 'Abrir', 'Continua de onde parou', `#/marketing/anuncios/${encodeURIComponent(c.id)}`, fechar),
      itemMenu('copy', 'Copiar ID', c.id, () => copiar(c.id, 'ID da campanha copiado.'), fechar),
      c.estado === 'descartada'
        ? itemMenu('rotate-ccw', 'Restaurar', 'Volta para os rascunhos', () => descartarMkt(c, true), fechar)
        : itemMenu('trash', 'Descartar', 'Sai da lista; nada foi criado no Meta', () => descartarMkt(c, false), fechar),
    ], 240);
  }
  /** LíderHub: "Antes de criar a campanha" (512 px): a lista do que vai ser preciso, sem bloquear. */
  function antesDeCriar() {
    const itens = [
      ['image', 'Imagem ou vídeo de cada anúncio', 'JPG ou PNG até 10 MB, MP4 ou MOV até 20 MB.'],
      ['message-circle', 'O número do WhatsApp que recebe as conversas', 'Você escreve no passo 4.'],
      ['stamp', 'A conferência da publicidade pela advogada', 'Código de Ética da OAB e Provimento 205/2021: o anúncio informa, não oferece o serviço.'],
      ['package', 'Quem publica é a conta de publicação', 'O painel gera o pacote; a conta de publicação (fora do painel) sobe ao Meta, pausado.'],
    ];
    const d = el('dialog', { slot: 'dialog', 'aria-labelledby': 'dlg-t' }, el('form', { method: 'dialog' },
      el('div', { slot: 'dialog-corpo' }, el('h2', { id: 'dlg-t', text: 'Antes de criar a campanha' }), el('p', { class: 'suave', text: 'Dá para montar agora. O pacote só sai com tudo certo.' }),
        el('ul', { slot: 'ads-create-checklist' }, itens.map(([ic, t, dica]) => el('li', {}, icone(ic), el('div', {}, el('strong', { text: t }), el('div', { class: 'peq suave', text: dica })))))),
      el('div', { slot: 'dialog-pe' }, el('button', { slot: 'button', 'data-variante': 'contorno', type: 'submit', value: 'fechar' }, 'Fechar'), el('button', { slot: 'button', 'data-variante': 'primario', type: 'submit', value: 'ok' }, 'Continuar'))));
    d.addEventListener('close', async () => {
      const v = d.returnValue; d.remove();
      if (v !== 'ok') return;
      const servico = MK().opcoes?.servicos[0]?.id || 'bpc_loas';
      if (!MODO_API) {
        avisar('Protótipo: nada foi gravado. Na fase 2, isto roda:', `adv marketing nova --servico ${servico} --por "${D.usuario.nome}"`);
        const base = structuredClone(MK().todas.find((c) => c.estado === 'rascunho') || MK().todas[0]);
        const id = `${HOJE}-${servicoMkt(servico).codigo.toLowerCase()}-${MK().todas.filter((c) => c.id.startsWith(HOJE)).length + 1}`;
        MK().todas.unshift({ ...base, id, versao: 1, estado: 'rascunho', pacote: null, pacote_atual: false, criada_em: new Date().toISOString(), atualizada_em: new Date().toISOString(), criada_por: D.usuario.nome, atualizada_por: D.usuario.nome });
        ir(`marketing/anuncios/${id}?passo=1`);
        return;
      }
      try { const r = await acaoMkt({ acao: 'marketing_nova', servico }); MK().ed = novoEd(r.resultado); avisar('Rascunho criado. Ele fica na lista de Anúncios.'); ir(`marketing/anuncios/${encodeURIComponent(r.resultado.id)}?passo=1`); } catch { /* aviso já mostrado */ }
    });
    document.body.append(d); d.showModal();
  }
  /** LíderHub: "Descartar o rascunho?" (alerta 448 px). Aqui dá para restaurar depois (aba Descartadas). */
  function descartarMkt(c, restaurar) {
    const executar = async () => {
      const versao = MK().ed?.id === c.id ? MK().ed.c.versao : (MODO_API ? (await api(`/api/marketing/campanha?id=${encodeURIComponent(c.id)}`)).versao : c.versao ?? MK().todas.find((x) => x.id === c.id)?.versao);
      if (!MODO_API) {
        avisar('Protótipo: nada foi gravado. Na fase 2, isto roda:', `adv marketing descartar ${c.id} --versao ${versao}${restaurar ? ' --restaurar' : ''}`);
        const x = MK().todas.find((y) => y.id === c.id); if (x) { x.estado = restaurar ? 'rascunho' : 'descartada'; x.versao += 1; }
        if (MK().ed?.id === c.id) MK().ed = null;
        if (restaurar) conteudo(rota()); else ir('marketing/anuncios');
        return;
      }
      try { const r = await acaoMkt({ acao: 'marketing_descartar', campanha: c.id, versao, restaurar: restaurar || undefined }); avisar(r.mensagem); if (MK().ed?.id === c.id) MK().ed = null; if (rota()[2]) ir('marketing/anuncios'); else conteudo(rota()); } catch { /* aviso já mostrado */ }
    };
    if (restaurar) return executar();
    const d = el('dialog', { slot: 'dialog', 'data-estreito': true, role: 'alertdialog', 'aria-labelledby': 'dlg-t' }, el('form', { method: 'dialog' },
      el('div', { slot: 'dialog-corpo' }, el('h2', { id: 'dlg-t', text: 'Descartar o rascunho?' }), el('p', { class: 'suave', text: 'A campanha sai da lista e não gera mais pacote. Nada foi criado no Meta. Dá para restaurar pela aba Descartadas.' })),
      el('div', { slot: 'dialog-pe' }, el('button', { slot: 'button', 'data-variante': 'contorno', type: 'submit', value: 'nao' }, 'Cancelar'), el('button', { slot: 'button', 'data-variante': 'perigo', type: 'submit', value: 'ok' }, 'Descartar'))));
    d.addEventListener('close', () => { const v = d.returnValue; d.remove(); if (v === 'ok') executar(); });
    document.body.append(d); abrirPergunta(d, 'nao');
  }

  // ----- editor (assistente em 6 passos) -----
  function telaCampanha(id) {
    const m = dadosMkt();
    if (!m.ed || m.ed.id !== id) { abrirCampanha(id); if (MODO_API || !MK().ed) return [esqueleto('Abrindo a campanha…')]; }
    const ed = MK().ed;
    if (ed.lendo || !m.opcoes) return [esqueleto('Abrindo a campanha…')];
    const passo = Math.min(6, Math.max(1, Number(qMkt().get('passo')) || 1));
    const c = ed.c;
    const descartada = c.estado === 'descartada';
    const fechar = () => ir('marketing/anuncios');
    const topo = el('header', { slot: 'plan-topo' },
      botao('Voltar para os anúncios', { variante: 'fantasma', soIcone: true, icone: 'chevron-left', on: { click: fechar } }),
      el('span', { slot: 'plan-topo-icone' }, icone('target')), el('strong', { slot: 'plan-topo-nome', text: ed.m.nome || 'Campanha sem nome', title: c.id }),
      el('div', { slot: 'plan-progresso', role: 'progressbar', 'aria-label': `Passo ${passo} de 6`, 'aria-valuemin': '1', 'aria-valuemax': '6', 'aria-valuenow': String(passo) }, el('i', { style: `width:${(passo / 6) * 100}%` })),
      el('span', { class: 'peq suave', text: `Passo ${passo} de 6` }),
      el('span', { class: 'espaco' }),
      el('span', { slot: 'nao-salvo', hidden: !sujoEd(ed) }, icone('pencil'), 'Alterações não salvas'),
      botao(ed.semPrevia ? 'Ver prévia' : 'Esconder prévia', { variante: 'fantasma', icone: ed.semPrevia ? 'eye' : 'eye-off', on: { click: () => { ed.semPrevia = !ed.semPrevia; redesenharEd(); } } }),
      botao('Mais ações', { variante: 'fantasma', soIcone: true, icone: 'ellipsis', on: { click: (e) => popoverEm(e.currentTarget, 'menu', 'Mais ações', (_r, f) => [
        itemMenu('copy', 'Copiar ID', c.id, () => copiar(c.id, 'ID da campanha copiado.'), f),
        descartada ? null : itemMenu('trash', 'Descartar', 'Sai da lista; nada foi criado no Meta', () => descartarMkt(c, false), f)], 240) } }),
      botao('Fechar', { variante: 'fantasma', icone: 'x', on: { click: fechar } }));
    const passoEl = el('section', { slot: 'plan-step', 'aria-labelledby': 'plan-h1' }, el('h1', { id: 'plan-h1', text: PASSOS_MKT[passo - 1][0] }), el('p', { class: 'suave', text: PASSOS_MKT[passo - 1][1] }),
      descartada ? el('div', { slot: 'callout', 'data-estado': 'pendente' }, icone('trash'), el('div', {}, el('strong', { text: 'Campanha descartada.' }), el('div', { class: 'peq', text: 'Ela não gera pacote. Restaure para voltar a editar.' })), botao('Restaurar', { variante: 'contorno', icone: 'rotate-ccw', escrita: true, on: { click: () => descartarMkt(c, true) } }))
        : [passo1, passo2, passo3, passo4, passo5, passo6][passo - 1](ed));
    passoEl.inert = descartada;
    const corpo = el('div', { slot: 'plan-corpo', 'data-sem-previa': ed.semPrevia || null }, passoEl, ed.semPrevia ? null : previaMkt(ed));
    const continuar = async () => {
      const erro = errosDoPasso(ed, passo);
      if (erro) { ed.erros = erro; redesenharEd(); document.querySelector('[data-slot="plan-step"] [aria-invalid="true"]')?.focus(); return; }
      ed.erros = {};
      if (await salvarEd(ed)) irPasso(ed.id, passo + 1); else redesenharEd();
    };
    const falta = passo === 6 ? motivoPacote(ed) : '';
    const estavaSujo = sujoEd(ed);
    const pe = el('footer', { slot: 'plan-step-footer' },
      passo > 1 ? botao('Voltar', { variante: 'contorno', on: { click: () => irPasso(ed.id, passo - 1) } }) : el('span'),
      el('span', { class: 'espaco' }),
      passo === 6 && !descartada ? botao('Descartar', { variante: 'perigo', icone: 'trash', escrita: true, on: { click: () => descartarMkt(c, false) } }) : null,
      passo === 6 && falta && !sujoEd(ed) ? el('span', { slot: 'pendencia', 'aria-live': 'polite', text: falta }) : null,
      passo < 6 ? botao('Continuar', { variante: 'primario', escrita: !descartada, disabled: descartada, on: { click: continuar } })
        // LíderHub (07/12/2026): com mudança por salvar, o botão principal da revisão vira [Salvar] em vez de ficar desligado.
        : sujoEd(ed) && !descartada ? botao('Salvar', { variante: 'primario', icone: 'check', escrita: true, on: { click: async () => { if (ed.mudandoNome && !ed.m.nome.trim()) { ed.erros = { nome: 'Escreva o nome da campanha.' }; return redesenharEd('nome-camp'); } ed.erros = {}; if (await salvarEd(ed)) ed.mudandoNome = false; redesenharEd(); } } })
        : (() => { const b = botao(c.pacote ? 'Gerar o pacote de novo' : 'Gerar pacote', { variante: 'primario', icone: 'package', escrita: true, advogada: true, disabled: Boolean(falta) || descartada, on: { click: () => gerarPacoteMkt(ed) } });
          // LíderHub (referencia-ui/23): o botão desligado aponta o quadro que explica, em vez de repetir a pendência.
          if (falta && !b.title) b.title = c.pendencias.length || ed.conferidos.size < (MK().opcoes.conferencia_oab || []).length ? 'Resolva o que falta em “Pronto para gerar o pacote?” e na conferência da advogada.' : falta;
          return b; })());
    // O selo "Alterações não salvas" acompanha a digitação (LíderHub, item 125).
    return el('div', { slot: 'plan-editor', role: 'region', 'aria-label': `Campanha ${ed.m.nome}`, on: { input: () => { const sujo = sujoEd(ed); topo.querySelector('[data-slot="nao-salvo"]').hidden = !sujo;
      // Na revisão, a primeira mudança troca o rodapé na hora ([Salvar] no lugar de [Gerar pacote]); o cursor volta ao fim do campo.
      if (passo === 6 && sujo !== estavaSujo) { const id = document.activeElement?.id; redesenharEd(id); const n = id && document.getElementById(id); if (n?.setSelectionRange) n.setSelectionRange(n.value.length, n.value.length); } } } }, topo, corpo, pe);
  }
  /** Erros que seguram o [Continuar] (o LíderHub não grava com erro no passo). */
  function errosDoPasso(ed, passo) {
    const m = ed.m; const L = MK().opcoes.limites; const e = {};
    if (passo === 1 && m.servico === 'outro' && !m.servico_outro.trim()) e.servico_outro = 'Escreva qual é o serviço.';
    if (passo === 3) {
      m.anuncios.forEach((a) => { if (!a.texto.trim()) e[`texto:${a.codigo}`] = 'Escreva o texto do anúncio.'; else if (a.texto.length > L.texto) e[`texto:${a.codigo}`] = `O texto do anúncio tem no máximo ${L.texto.toLocaleString('pt-BR')} caracteres.`; });
      if (!m.titulo.trim()) e.titulo = 'Escreva o título do anúncio.'; else if (m.titulo.length > L.titulo) e.titulo = `O título tem no máximo ${L.titulo} caracteres.`;
      const k = Object.keys(e).find((x) => x.startsWith('texto:')); if (k) ed.sel = m.anuncios.findIndex((a) => `texto:${a.codigo}` === k);
    }
    if (passo === 4) {
      if (!m.whatsapp.mensagem.trim()) e.mensagem = 'Escreva a mensagem pronta.'; else if (m.whatsapp.mensagem.length > L.mensagem) e.mensagem = `A mensagem pronta tem no máximo ${L.mensagem} caracteres.`;
      if (m.whatsapp.numero && !/^[+0-9 ()-]{8,40}$/.test(m.whatsapp.numero)) e.numero = 'Use só dígitos, espaço, +, ( ) e -.';
    }
    if (passo === 5) { if (m.verba_dia_centavos < L.verba_min_centavos) e.verba = 'A verba mínima é de R$ 1,00 por dia.'; else if (m.verba_dia_centavos > L.verba_max_centavos) e.verba = 'Acima de R$ 1.000,00 por dia, converse com a equipe antes.'; }
    return Object.keys(e).length ? e : null;
  }
  const erroCampo = (ed, k) => (ed.erros?.[k] ? el('p', { slot: 'erro-campo', id: `erro-${k.replace(/[^a-z0-9]/gi, '-')}`, role: 'alert', text: ed.erros[k] }) : null);
  function contadorMkt(n, max, recomendado) {
    return el('span', { slot: 'contador', 'data-estado': n > max ? 'urgente' : recomendado && n > recomendado ? 'pendente' : null, title: recomendado && n > recomendado && n <= max ? `Acima de ${recomendado}, o celular pode cortar.` : null }, `${n.toLocaleString('pt-BR')}/${max.toLocaleString('pt-BR')}`);
  }
  /** Grupo de cartões-rádio (LíderHub: role=radio num radiogroup; setas movem). */
  function cartoesRadio(rotulo, opcoes, valor, escolher, { colunas = 2, id = 'r' } = {}) {
    const g = el('div', { role: 'radiogroup', 'aria-label': rotulo, slot: 'plan-cards', style: `--colunas:${colunas}` },
      opcoes.map((o, i) => el('button', { type: 'button', role: 'radio', id: `${id}-${o.id}`, 'aria-checked': String(o.id === valor), tabindex: o.id === valor || (!opcoes.some((x) => x.id === valor) && i === 0) ? '0' : '-1', 'aria-disabled': o.desligado ? 'true' : null, title: o.title || null, slot: 'plan-card',
        on: { click: () => escolher(o), keydown: (e) => { const d = { ArrowDown: 1, ArrowRight: 1, ArrowUp: -1, ArrowLeft: -1 }[e.key]; if (!d) return; e.preventDefault(); const n = opcoes[(i + d + opcoes.length) % opcoes.length]; escolher(n, true); } } },
        o.icone ? el('span', { slot: 'plan-card-icone' }, icone(o.icone)) : null, el('span', {}, el('strong', { text: o.nome }), o.apoio ? el('span', { class: 'peq suave', text: o.apoio }) : null))));
    return g;
  }
  function passo1(ed) {
    const m = ed.m;
    const escolher = (s) => {
      if (s.id === m.servico) return;
      const antes = servicoMkt(m.servico); const depois = servicoMkt(s.id);
      // O padrão acompanha o tema; o que a pessoa escreveu fica (LíderHub: trocar o serviço troca o título).
      if (m.titulo === tituloPadraoMkt(m)) { m.servico = s.id; m.titulo = tituloPadraoMkt(m); } else m.servico = s.id;
      m.anuncios.forEach((a) => { if (!a.texto || a.texto === antes?.texto) a.texto = depois.texto || a.texto; });
      if (antes && JSON.stringify(m.publico) === JSON.stringify({ onde: 'brasil', ...antes.publico })) m.publico = { onde: 'brasil', ...depois.publico };
      const msgAntiga = mensagemPadraoMkt({ ...m, servico: antes?.id || m.servico }, m.anuncios[0].codigo);
      if (m.whatsapp.mensagem === msgAntiga) m.whatsapp.mensagem = mensagemPadraoMkt(m, m.anuncios[0].codigo);
      redesenharEd(`srv-${s.id}`);
    };
    const outro = m.servico === 'outro' ? el('label', { slot: 'plan-campo' }, 'Qual serviço?',
      el('input', { slot: 'input', value: m.servico_outro, maxlength: '60', placeholder: 'Ex.: Revisão da vida toda', ...ariaErro(ed, 'servico_outro'), on: { input: (e) => { m.servico_outro = e.target.value; if (m.titulo.startsWith('Dúvidas sobre')) m.titulo = tituloPadraoMkt(m); atualizarPrevia(ed); } } }), erroCampo(ed, 'servico_outro')) : null;
    return [cartoesRadio('Tema', MK().opcoes.servicos.map((s) => ({ id: s.id, nome: s.nome, apoio: s.apoio, icone: ICONES_TEMAS.includes(s.icone) ? s.icone : 'target', title: s.apoio })), m.servico, (s, foco) => { escolher(s); if (foco) document.getElementById(`srv-${s.id}`)?.focus(); }, { id: 'srv' }), outro,
      el('p', { slot: 'plan-nota', class: 'peq suave' }, icone('shield-check'), 'O texto que vem com o tema explica o direito, sem oferecer o serviço: o Provimento 205/2021 da OAB só permite impulsionar em rede social o que não seja oferta de serviço jurídico.')];
  }
  function passo2(ed) {
    const p = ed.m.publico; const padrao = servicoMkt(ed.m.servico)?.publico;
    const aviso = ed.cidades ? el('div', { slot: 'callout' }, icone('map-pin'), el('div', {}, el('strong', { text: 'Cidades e estados pedem a conta do Meta' }), el('div', { class: 'peq', text: 'A lista de cidades vem do Meta, e só a conta de publicação acessa. Por enquanto, o anúncio vai para o Brasil inteiro.' }))) : null;
    const faixas = [[18, 65, 'Todas'], [18, 35, '18 a 35'], [25, 45, '25 a 45'], [35, 55, '35 a 55'], [65, 65, '65 ou mais']];
    const faixaAtual = faixas.find(([a, b]) => a === p.idade_min && b === p.idade_max);
    const outra = ed.idadeOutra || !faixaAtual;
    const numero = (k, rot) => el('input', { slot: 'input', type: 'number', min: '18', max: '65', value: String(p[k]), 'aria-label': rot, style: 'width:72px',
      on: { change: (e) => { let v = Math.round(Number(e.target.value) || 18); v = Math.min(65, Math.max(18, v)); p[k] = v; if (p.idade_min > p.idade_max) { if (k === 'idade_min') p.idade_max = p.idade_min; else p.idade_min = p.idade_max; } redesenharEd(e.target.id); } } });
    const foge = padrao && (p.sexo !== padrao.sexo || p.idade_min !== padrao.idade_min || p.idade_max !== padrao.idade_max);
    return [
      el('h2', { slot: 'plan-subtitulo', text: 'Onde o anúncio aparece?' }),
      cartoesRadio('Onde', [{ id: 'brasil', nome: 'Brasil inteiro', apoio: 'Para quem atende de qualquer lugar', icone: 'globe' }, { id: 'cidades', nome: 'Cidades ou estados', apoio: 'Pede a conta do Meta (na conta de publicação)', icone: 'map-pin', desligado: true }],
        'brasil', (o) => { if (o.id === 'cidades') { ed.cidades = true; redesenharEd('onde-cidades'); } else { ed.cidades = false; redesenharEd('onde-brasil'); } }, { id: 'onde' }), aviso,
      el('h2', { slot: 'plan-subtitulo', text: 'Quem vê o anúncio?' }),
      el('div', { slot: 'plan-linha' }, el('span', { slot: 'plan-rotulo', text: 'Para quem' }), el('div', { role: 'radiogroup', 'aria-label': 'Para quem', slot: 'segmentos' },
        [['todos', 'Todos', 'users'], ['mulheres', 'Mulheres', null], ['homens', 'Homens', null]].map(([v, t, ic]) => el('button', { type: 'button', role: 'radio', id: `sexo-${v}`, 'aria-checked': String(p.sexo === v), on: { click: () => { p.sexo = v; redesenharEd(`sexo-${v}`); } } }, ic ? icone(ic) : null, t)))),
      el('div', { slot: 'plan-linha' }, el('span', { slot: 'plan-rotulo', text: 'Idade' }), el('div', { role: 'radiogroup', 'aria-label': 'Idade', slot: 'segmentos' },
        faixas.map(([a, b, t]) => el('button', { type: 'button', role: 'radio', id: `idade-${a}-${b}`, 'aria-checked': String(!outra && faixaAtual?.[2] === t), on: { click: () => { p.idade_min = a; p.idade_max = b; ed.idadeOutra = false; redesenharEd(`idade-${a}-${b}`); } } }, t)),
        el('button', { type: 'button', role: 'radio', id: 'idade-outra', 'aria-checked': String(Boolean(outra)), on: { click: () => { ed.idadeOutra = true; redesenharEd('idade-min'); } } }, 'Outra'))),
      outra ? el('div', { slot: 'plan-linha' }, el('span', { slot: 'plan-rotulo' }), el('span', { class: 'linha' }, 'Entre ', Object.assign(numero('idade_min', 'Idade mínima'), { id: 'idade-min' }), ' e ', Object.assign(numero('idade_max', 'Idade máxima'), { id: 'idade-max' }), ' anos')) : null,
      el('p', { class: 'peq suave', text: `Resumo: Brasil inteiro, ${p.sexo === 'todos' ? 'todas as pessoas' : p.sexo}, ${p.idade_max === 65 && p.idade_min === 65 ? '65 anos ou mais' : `${p.idade_min} a ${p.idade_max}${p.idade_max === 65 ? ' ou mais' : ''} anos`}.` }),
      foge ? el('button', { type: 'button', slot: 'link', on: { click: () => { ed.m.publico = { onde: 'brasil', ...padrao }; ed.idadeOutra = false; redesenharEd(); } } }, icone('rotate-ccw'), `Usar o público padrão de ${nomeDoTema(ed.m)}`) : null,
    ];
  }
  /** Envio da mídia de um anúncio: o arquivo vai inteiro ao servidor, que confere de novo (tipo pelo conteúdo, tamanho, versão). */
  async function enviarMidia(ed, indice, arquivo) {
    const L = MK().opcoes.limites;
    const tipo = { 'image/jpeg': 'imagem', 'image/png': 'imagem', 'video/mp4': 'video', 'video/quicktime': 'video' }[arquivo.type];
    ed.erros = {};
    if (!tipo) { ed.erros.midia = 'Use imagem JPG ou PNG, ou vídeo MP4 ou MOV.'; return redesenharEd(); }
    const max = tipo === 'video' ? L.video_bytes : L.imagem_bytes;
    if (arquivo.size > max) { ed.erros.midia = `${tipo === 'video' ? 'O vídeo' : 'A imagem'} tem no máximo ${max / 1024 / 1024} MB.`; return redesenharEd(); }
    const a = ed.c.anuncios[indice];
    if (!MODO_API) { avisar('Protótipo: nada foi gravado. Na fase 2, isto roda:', `adv marketing midia ${ed.id} --versao ${ed.c.versao} --anuncio ${a.codigo} --arquivo "${arquivo.name}"`); return; }
    if (!(await salvarEd(ed))) return redesenharEd();
    const codigo = ed.c.anuncios[indice].codigo;
    ed.enviando = indice; redesenharEd();
    try {
      const r = await fetch(`/api/marketing/midia?campanha=${encodeURIComponent(ed.id)}&anuncio=${encodeURIComponent(codigo)}&versao=${ed.c.versao}`, { method: 'POST', credentials: 'same-origin', headers: { 'Content-Type': arquivo.type, 'X-CSRF': SESSAO?.csrf || '' }, body: arquivo });
      const j = await r.json().catch(() => ({}));
      if (!r.ok) ed.erros.midia = j.message || 'Não consegui gravar a mídia.';
      else { trocarCampanha(ed, j.resultado); avisar('Mídia gravada no anúncio.'); }
    } catch { ed.erros.midia = 'Sem conexão com o servidor. Confira a internet e tente de novo.'; }
    ed.enviando = null; redesenharEd();
  }
  async function mudarAnunciosMkt(ed, { adicionar, remover, depois }) {
    if (!MODO_API) {
      avisar('Protótipo: nada foi gravado. Na fase 2, isto roda:', `adv marketing anuncio ${ed.id} --versao ${ed.c.versao} ${adicionar ? '--adicionar' : `--remover ${remover}`}`);
      const c = structuredClone(ed.c);
      if (adicionar) c.anuncios.push({ codigo: `ADS.${String(c.anuncios.length + 1).padStart(3, '0')}.IMG.${servicoMkt(c.servico).codigo}`, texto: ed.m.anuncios[0]?.texto || '', midia: null });
      else c.anuncios = c.anuncios.filter((a) => a.codigo !== remover);
      c.versao += 1; trocarCampanha(ed, c); ed.sel = adicionar ? c.anuncios.length - 1 : 0; redesenharEd(); return;
    }
    if (!(await salvarEd(ed))) return redesenharEd();
    try { const r = await acaoMkt({ acao: 'marketing_anuncio', campanha: ed.id, versao: ed.c.versao, ...(remover ? { remover } : {}) }); trocarCampanha(ed, r.resultado); ed.sel = adicionar ? r.resultado.anuncios.length - 1 : 0; avisar(r.mensagem); redesenharEd(); if (depois) depois(); } catch { redesenharEd(); }
  }
  function tirarAnuncio(ed, a) {
    const n = nAnuncio(a.codigo);
    const d = el('dialog', { slot: 'dialog', 'data-estreito': true, role: 'alertdialog', 'aria-labelledby': 'dlg-t' }, el('form', { method: 'dialog' },
      el('div', { slot: 'dialog-corpo' }, el('h2', { id: 'dlg-t', text: `Tirar o anúncio ${n}?` }), el('p', { class: 'suave', text: `O texto e ${a.midia ? 'a mídia' : 'o que mais tiver'} deste anúncio saem da campanha. Os outros anúncios são renumerados.` })),
      el('div', { slot: 'dialog-pe' }, el('button', { slot: 'button', 'data-variante': 'contorno', type: 'submit', value: 'nao' }, 'Cancelar'), el('button', { slot: 'button', 'data-variante': 'perigo', type: 'submit', value: 'ok' }, 'Tirar o anúncio'))));
    d.addEventListener('close', () => { const v = d.returnValue; d.remove(); if (v === 'ok') mudarAnunciosMkt(ed, { remover: a.codigo }); });
    document.body.append(d); abrirPergunta(d, 'nao');
  }
  async function tirarMidiaMkt(ed, a) {
    if (!MODO_API) { avisar('Protótipo: nada foi gravado. Na fase 2, isto roda:', `adv marketing midia ${ed.id} --versao ${ed.c.versao} --anuncio ${a.codigo} --tirar`); return; }
    if (!(await salvarEd(ed))) return redesenharEd();
    try { const r = await acaoMkt({ acao: 'marketing_midia_tirar', campanha: ed.id, versao: ed.c.versao, anuncio: a.codigo }); trocarCampanha(ed, r.resultado); avisar(r.mensagem); } catch { /* aviso já mostrado */ }
    redesenharEd();
  }
  function escolherArquivo(cb) { const i = el('input', { type: 'file', accept: ACEITA_MIDIA, hidden: true, on: { change: () => { if (i.files[0]) cb(i.files[0]); i.remove(); } } }); document.body.append(i); i.click(); setTimeout(() => i.remove(), 60_000); }
  function miniaturaMidia(ed, a, tamanho) {
    if (!a?.midia) return null;
    if (!MODO_API) return el('span', { slot: 'midia-ficticia', style: `--t:${tamanho}px`, title: a.midia.arquivo }, icone(a.midia.tipo === 'video' ? 'video' : 'image'), tamanho < 60 ? null : el('span', { class: 'peq', text: 'imagem fictícia' }));
    return a.midia.tipo === 'video' ? el('video', { src: urlMidia(ed.id, a), muted: true, playsInline: true, preload: 'metadata', 'aria-label': `Vídeo do anúncio ${nAnuncio(a.codigo)}` })
      : el('img', { src: urlMidia(ed.id, a), alt: `Imagem do anúncio ${nAnuncio(a.codigo)}` });
  }
  /** Termos que pedem atenção (Provimento 205/2021): o mesmo teste do adv, para avisar enquanto a pessoa escreve. */
  function alertasAoVivo(texto) {
    const tira = (t) => String(t || '').toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '');
    let t = tira(texto); const achados = [];
    for (const x of MK().opcoes.termos_da_lei || []) t = t.split(tira(x)).join(' ');
    for (const g of MK().opcoes.alertas_oab || []) for (const termo of g.termos || []) {
      const x = tira(termo).replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
      if (new RegExp(`(^|[^a-z0-9])${x}($|[^a-z0-9])`).test(t) && !achados.some((a) => a.termo === termo)) achados.push({ ...g, termo });
    }
    return achados;
  }
  const listaAlertas = (achados) => (achados.length ? el('ul', { slot: 'alertas-oab', role: 'status' }, achados.map((a) => el('li', {}, icone('triangle-exclamation-point'), el('span', {}, el('strong', { text: `“${a.termo}”` }), `${a.onde ? ` no ${a.onde}` : ''}: ${a.motivo} (Provimento 205/2021, ${a.regra}).${a.como ? ` ${a.como}` : ''}`)))) : null);
