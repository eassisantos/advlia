  // ---------- Marketing › Anúncios (decisão do dono, 02/12/2026: o painel é o frontend do criador de campanhas) ----------
  // Layout e comportamento do LíderHub (referencia-ui/12-gravacao-marketing.md): lista com abas e o assistente em 6 passos
  // com a prévia ao vivo. Grava pelo `adv marketing`: cada [Continuar] salva o passo, com a versão que a tela mostrou.
  // Nada publica: o fim é o pacote que a conta de publicação (fora do painel) sobe ao Meta, pausado. Diferente do LíderHub (falhas que não
  // copiamos): sair com alteração não salva pergunta; tirar um anúncio pede confirmação; a verba não estoura.
  const PASSOS_MKT = [
    ['O que você quer anunciar?', 'Escolha o tema. O público e o texto vêm com ele.'],
    ['Onde e para quem é o anúncio?', 'Já vem no padrão do tema. Mude só se precisar.'],
    ['Qual imagem e texto vão no anúncio?', 'A imagem ou o vídeo, o texto e o título de cada anúncio.'],
    ['Para qual WhatsApp vão as conversas?', 'O número que recebe as conversas e como elas começam.'],
    ['Quanto investir por dia?', 'Você pausa quando quiser. A verba sai da conta de anúncios no Meta.'],
    ['Tudo certo para gerar o pacote?', 'Nada vai para o Meta daqui: o pacote vai para a conta de publicação, que publica pausado.'],
  ];
  const SITUACOES_MKT = [['todas', 'Todas', 'layout-dashboard'], ['rascunhos', 'Rascunhos', 'file-pen-line'], ['pacote', 'Com pacote', 'package'], ['descartadas', 'Descartadas', 'trash']];
  /** Ícones dos temas (vêm do adv marketing opcoes; listados aqui para entrarem no sprite). */
  const ICONES_TEMAS = ['accessibility', 'baby', 'hourglass', 'stethoscope', 'bandage', 'users', 'file-search', 'plus'];
  const MK = () => (E.mkt ||= { lista: null, opcoes: null, ed: null, todas: null });
  const reaisC = (c) => (c / 100).toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' });
  const nAnuncio = (codigo) => Number(String(codigo).slice(4, 7));
  const qMkt = () => new URLSearchParams(location.hash.split('?')[1] || '');
  const urlMidia = (id, a) => `/api/marketing/midia?campanha=${encodeURIComponent(id)}&arquivo=${encodeURIComponent(a.midia.arquivo)}&v=${a.midia.sha256.slice(0, 8)}`;
  const servicoMkt = (id) => MK().opcoes?.servicos.find((s) => s.id === id);
  const nomeDoTema = (m) => (m.servico === 'outro' ? (m.servico_outro || 'o seu direito') : servicoMkt(m.servico)?.nome || m.servico);
  const tituloPadraoMkt = (m) => `Dúvidas sobre ${nomeDoTema(m)}?`.slice(0, 40);
  const mensagemPadraoMkt = (m, codigo) => `Olá! Quero saber sobre ${m.servico === 'outro' ? (m.servico_outro || 'um serviço') : nomeDoTema(m)} (${codigo.slice(0, 7)})`.slice(0, 160);
  const nomePadraoMkt = (m) => `[CONVERSAS] [${nomeDoTema(m).toUpperCase().replace(/-/g, ' ').replace(/[^A-Z0-9À-Ú/ ]/g, '').slice(0, 40)}] [BRASIL]`;
  const resumoMkt = (c) => ({ id: c.id, nome: c.nome, servico: c.servico, servico_nome: c.servico_nome, estado: c.estado, anuncios: c.anuncios.length, com_midia: c.anuncios.filter((a) => a.midia).length,
    verba_dia_centavos: c.verba_dia_centavos, criada_em: c.criada_em, criada_por: c.criada_por, atualizada_em: c.atualizada_em, atualizada_por: c.atualizada_por,
    pendencias: c.pendencias.length, primeira_pendencia: c.pendencias[0]?.texto || '', pacote: c.pacote ? { em: c.pacote.em, hash: c.pacote.hash, atual: c.pacote_atual } : null });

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
  const camposEd = (c) => ({ servico: c.servico, servico_outro: c.servico_outro || '', publico: { ...c.publico }, titulo: c.titulo, anuncios: c.anuncios.map((a) => ({ codigo: a.codigo, texto: a.texto })), whatsapp: { ...c.whatsapp }, verba_dia_centavos: c.verba_dia_centavos, nome: c.nome });
  const novoEd = (c) => ({ id: c.id, c, m: camposEd(c), sel: 0, previa: 'feed', erros: {}, conferidos: new Set() });
  /** Só o que mudou desde o último salvo (o LíderHub manda `changes`). Textos de anúncio: só os que mudaram. */
  function mudancasEd(ed) {
    const a = camposEd(ed.c); const b = ed.m; const out = {};
    for (const k of Object.keys(b)) {
      if (k === 'anuncios') { const mud = b.anuncios.filter((x) => a.anuncios.find((y) => y.codigo === x.codigo)?.texto !== x.texto); if (mud.length) out.anuncios = mud; }
      else if (JSON.stringify(a[k]) !== JSON.stringify(b[k])) out[k] = b[k];
    }
    return out;
  }
  const sujoEd = (ed) => Boolean(ed?.c) && Object.keys(mudancasEd(ed)).length > 0;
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
    const pe = el('footer', { slot: 'plan-step-footer' },
      passo > 1 ? botao('Voltar', { variante: 'contorno', on: { click: () => irPasso(ed.id, passo - 1) } }) : el('span'),
      el('span', { class: 'espaco' }),
      passo === 6 && !descartada ? botao('Descartar', { variante: 'perigo', icone: 'trash', escrita: true, on: { click: () => descartarMkt(c, false) } }) : null,
      passo === 6 && falta ? el('span', { slot: 'pendencia', 'aria-live': 'polite', text: falta }) : null,
      passo < 6 ? botao('Continuar', { variante: 'primario', escrita: !descartada, disabled: descartada, on: { click: continuar } })
        : (() => { const b = botao(c.pacote ? 'Gerar o pacote de novo' : 'Gerar pacote', { variante: 'primario', icone: 'package', escrita: true, advogada: true, disabled: Boolean(falta) || descartada, on: { click: () => gerarPacoteMkt(ed) } });
          // LíderHub (referencia-ui/23): o botão desligado aponta o quadro que explica, em vez de repetir a pendência.
          if (falta && !b.title) b.title = c.pendencias.length || ed.conferidos.size < (MK().opcoes.conferencia_oab || []).length ? 'Resolva o que falta em “Pronto para gerar o pacote?” e na conferência da advogada.' : falta;
          return b; })());
    // O selo "Alterações não salvas" acompanha a digitação (LíderHub, item 125).
    return el('div', { slot: 'plan-editor', role: 'region', 'aria-label': `Campanha ${ed.m.nome}`, on: { input: () => { topo.querySelector('[data-slot="nao-salvo"]').hidden = !sujoEd(ed); } } }, topo, corpo, pe);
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
  const ariaErro = (ed, k) => (ed.erros?.[k] ? { 'aria-invalid': 'true', 'aria-describedby': `erro-${k.replace(/[^a-z0-9]/gi, '-')}` } : {});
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
  const ACEITA_MIDIA = 'image/jpeg,image/png,video/mp4,video/quicktime';
  function escolherArquivo(cb) { const i = el('input', { type: 'file', accept: ACEITA_MIDIA, hidden: true, on: { change: () => { if (i.files[0]) cb(i.files[0]); i.remove(); } } }); document.body.append(i); i.click(); setTimeout(() => i.remove(), 60_000); }
  function miniaturaMidia(ed, a, tamanho) {
    if (!a?.midia) return null;
    if (!MODO_API) return el('span', { slot: 'midia-ficticia', style: `--t:${tamanho}px`, title: a.midia.arquivo }, icone(a.midia.tipo === 'video' ? 'video' : 'image'), el('span', { class: 'peq', text: 'imagem fictícia' }));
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
  const listaAlertas = (achados) => (achados.length ? el('ul', { slot: 'alertas-oab', role: 'status' }, achados.map((a) => el('li', {}, icone('triangle-exclamation-point'), el('span', {}, el('strong', { text: `“${a.termo}”` }), `${a.onde ? ` no ${a.onde}` : ''}: ${a.motivo} (Provimento 205/2021, ${a.regra}).`)))) : null);
  // ---------- Equipe do EMA na campanha (lote 2) ----------
  // A advogada chama um agente do EMA (executor do painel, `--agent ema:<nome>`); ele entrega em equipe/ da campanha e
  // a pessoa escolhe o que usar. Nada da equipe entra na campanha sozinho: [Usar este texto] só põe nos campos, e o
  // [Continuar] salva com a versão, como qualquer edição. Os blocos se atualizam no lugar (sem tirar o foco de quem digita).
  const FIM_EXECUCAO = ['concluida', 'erro', 'cancelada', 'interrompida'];
  const ICONE_TAREFA = { texto: 'pencil', peca: 'image', auditoria: 'shield-check' };
  function equipeMkt(ed) {
    if (!MODO_API) return (ed.equipe ||= structuredClone(D.marketing?.equipe?.[ed.id] || { execucoes: [], entregas: { texto: null, pecas: [], auditoria: null } }));
    if (!ed.equipe && !ed.lendoEquipe) carregarEquipe(ed);
    return ed.equipe || null;
  }
  async function carregarEquipe(ed) {
    ed.lendoEquipe = true;
    try { const r = await api(`/api/marketing/equipe?campanha=${encodeURIComponent(ed.id)}`); ed.equipe = r; if (r.executor) EXECUTOR = r.executor; }
    catch (e) { ed.equipe = { execucoes: [], entregas: null, erro: e.message }; } finally { ed.lendoEquipe = false; }
    atualizarEquipe(ed);
    clearTimeout(ed.timerEquipe);
    if ((ed.equipe.execucoes || []).some((x) => !FIM_EXECUCAO.includes(x.estado))) ed.timerEquipe = setTimeout(() => { if (MK().ed === ed) carregarEquipe(ed); }, 4000);
  }
  /** Bloco que se redesenha sozinho quando a equipe muda (fica registrado enquanto estiver na tela). */
  function blocoEquipe(ed, desenhar) {
    const caixa = el('div', { slot: 'equipe' }, desenhar());
    (ed.blocos ||= []).push({ caixa, desenhar });
    return caixa;
  }
  function atualizarEquipe(ed) {
    ed.blocos = (ed.blocos || []).filter((b) => b.caixa.isConnected);
    for (const b of ed.blocos) b.caixa.replaceChildren(...[b.desenhar()].flat().filter(Boolean));
  }
  const ultimaDaTarefa = (ed, tarefa, anuncio = '') => (ed.equipe?.execucoes || []).find((x) => x.tarefa === tarefa && (x.anuncio || '') === anuncio);
  function botaoEquipe(ed, tarefa, anuncio = '') {
    const t = (MK().opcoes.tarefas_equipe || []).find((x) => x.id === tarefa);
    const x = ultimaDaTarefa(ed, tarefa, anuncio);
    const rodando = x && !FIM_EXECUCAO.includes(x.estado);
    const motivo = !MODO_API ? '' : !EXECUTOR?.ligado ? 'A equipe de IA está desligada: o painel foi ligado sem ela. Quem cuida do computador do escritório liga de novo com a equipe de IA.'
      : SESSAO?.papel !== 'advogada' ? 'Só a advogada chama a equipe do EMA.' : rodando ? 'A equipe já está fazendo isto.' : '';
    return botao(rodando ? 'A equipe está trabalhando…' : t.nome, { variante: 'contorno', icone: rodando ? 'rotate-ccw' : ICONE_TAREFA[tarefa], advogada: true, motivo, disabled: Boolean(motivo),
      on: { click: () => pedirAoEma(ed, tarefa, anuncio) } });
  }
  /** Situação do último pedido desta tarefa (rodando, erro, concluído com o custo). */
  function situacaoEquipe(ed, tarefa, anuncio = '') {
    const x = ultimaDaTarefa(ed, tarefa, anuncio);
    if (!x) return null;
    if (!FIM_EXECUCAO.includes(x.estado)) return el('p', { class: 'peq suave', role: 'status' }, icone('rotate-ccw'), x.estado === 'na_fila' ? ' Na fila do executor.' : ` Rodando desde ${String(x.inicio || x.criada_em).slice(11, 16)}. A tela atualiza sozinha.`);
    if (x.estado === 'concluida') return el('p', { class: 'peq suave', text: `Última vez: ${dataBR(x.criada_em)}, por ${semFict(x.por)}${x.custo_usd != null ? ` · US$ ${x.custo_usd.toFixed(2)}` : ''}.` });
    return el('p', { class: 'peq', 'data-estado': 'urgente', text: x.estado === 'erro' ? `Não terminou: ${x.erro || 'erro no Claude CLI.'}` : `Pedido ${x.estado === 'cancelada' ? 'cancelado' : 'interrompido'}.` });
  }
  async function pedirAoEma(ed, tarefa, anuncio = '') {
    const t = (MK().opcoes.tarefas_equipe || []).find((x) => x.id === tarefa);
    if (!MODO_API) {
      avisar('Protótipo: nada roda. No servidor ligado com --executor, a advogada chama a equipe e isto acontece no computador do escritório:',
        `claude -p "$(adv marketing equipe ${ed.id} --pedido ${tarefa}${anuncio ? ` --anuncio ${anuncio}` : ''})" --agent ema:${t.agente} --permission-mode dontAsk --max-budget-usd 5`);
      return;
    }
    if (sujoEd(ed) && !(await salvarEd(ed))) return;
    try {
      const r = await api('/api/marketing/equipe', { method: 'POST', headers: { 'Content-Type': 'application/json', 'X-CSRF': SESSAO?.csrf || '' }, body: JSON.stringify({ campanha: ed.id, tarefa, anuncio }) });
      (ed.equipe ||= { execucoes: [], entregas: null }).execucoes.unshift(r.execucao);
      avisar(`${t.nome}: pedido feito. A equipe grava em equipe/ da campanha; nada entra na campanha sem você escolher.`);
      carregarEquipe(ed);
    } catch (e) { avisar(`Não chamou a equipe: ${e.message}`, null, null, true); }
  }
  const antiga = (x) => (x && !x.atual ? el('p', { class: 'peq', 'data-estado': 'pendente' }, icone('clock'), ' Feito antes da última mudança da campanha.') : null);
  /** Passo 3: opções de texto da equipe para o anúncio aberto, com [Usar este texto]. */
  function sugestoesTexto(ed, i) {
    const eq = equipeMkt(ed);
    const a = ed.c.anuncios[i];
    const tx = eq?.entregas?.texto;
    const opcoes = (tx?.opcoes || []).filter((o) => !o.anuncio || o.anuncio === a.codigo);
    const usar = (o) => {
      ed.m.anuncios[i].texto = o.texto; if (o.titulo) ed.m.titulo = o.titulo;
      redesenharEd(`texto-${i}`);
      avisar(`Texto da equipe posto no anúncio ${nAnuncio(a.codigo)}. Confira e clique em Continuar para salvar.`);
    };
    return [
      el('div', { slot: 'equipe-cab' }, icone('users'), el('strong', { text: 'Sugestões da equipe' }), el('span', { class: 'espaco' }), botaoEquipe(ed, 'texto')),
      eq ? situacaoEquipe(ed, 'texto') : el('p', { class: 'peq suave', text: 'Lendo o que a equipe entregou…' }),
      tx?.erro ? el('p', { class: 'peq', 'data-estado': 'urgente', text: `A entrega da equipe não abriu (${tx.erro}).` }) : null,
      opcoes.length ? antiga(tx) : null,
      opcoes.length ? el('ul', { slot: 'equipe-opcoes' }, opcoes.map((o) => el('li', {},
        o.titulo ? el('strong', { text: o.titulo }) : null, el('p', { slot: 'equipe-texto', text: o.texto }),
        o.hipotese ? el('span', { class: 'peq suave', text: o.hipotese }) : null,
        o.fora_do_limite ? el('span', { class: 'peq', 'data-estado': 'pendente', text: 'Passa do limite do Meta: corte antes de salvar.' }) : null,
        listaAlertas(o.alertas || []),
        botao('Usar este texto', { variante: 'contorno', icone: 'check', on: { click: () => usar(o) } }))))
        : eq && !tx ? el('p', { class: 'peq suave', text: 'O copywriter do EMA escreve opções de texto e título para cada anúncio, já na regra da publicidade da advocacia. Você escolhe o que usar.' }) : null,
    ];
  }
  /** Passo 3: a peça do anúncio (especificação e prompt) pelo diretor de arte do EMA. */
  function pecaDaEquipe(ed, a) {
    const eq = equipeMkt(ed);
    const p = (eq?.entregas?.pecas || []).find((x) => x.anuncio === a.codigo);
    return [
      el('div', { slot: 'equipe-cab' }, icone('image'), el('strong', { text: 'Peça da equipe' }), el('span', { class: 'espaco' }), botaoEquipe(ed, 'peca', a.codigo)),
      eq ? situacaoEquipe(ed, 'peca', a.codigo) : null,
      p?.erro ? el('p', { class: 'peq', 'data-estado': 'urgente', text: `A peça não abriu (${p.erro}).` }) : null,
      p && !p.erro ? [antiga(p),
        p.conceito ? el('p', { class: 'peq', text: p.conceito }) : null,
        p.texto_na_arte ? el('p', { class: 'peq' }, el('span', { class: 'suave', text: 'Texto na arte: ' }), el('strong', { text: p.texto_na_arte })) : null,
        p.faltam.length ? el('div', { class: 'peq' }, el('span', { class: 'suave', text: 'Falta: ' }), p.faltam.join('; ')) : null,
        p.cuidados.length ? el('div', { class: 'peq' }, el('span', { class: 'suave', text: 'Cuidados: ' }), p.cuidados.join('; ')) : null,
        p.prompt ? el('div', { slot: 'equipe-prompt' }, el('code', { text: p.prompt }), botao('Copiar o prompt', { variante: 'fantasma', icone: 'copy', on: { click: () => copiar(p.prompt, 'Prompt da peça copiado.') } })) : null,
        geradorMkt(ed, a, p)]
        : eq && !p ? el('p', { class: 'peq suave', text: 'O diretor de arte do EMA descreve a imagem (conceito, texto na arte, cuidados) e escreve o prompt para um gerador de imagem.' }) : null,
    ].flat();
  }
  /** Gerar a imagem do anúncio por IA (lote 3, pago): botão, situação e a nota do gasto. */
  function geradorMkt(ed, a, p) {
    const G = MK().opcoes.geracao;
    if (!G || !p.prompt || a.midia?.tipo === 'video') return null;
    const usdG = (v) => `US$ ${Number(v).toFixed(2).replace('.', ',')}`;
    if (ed.gerando === a.codigo) return el('p', { class: 'peq', role: 'status' }, icone('rotate-ccw'), ' Gerando a imagem… costuma levar menos de 1 minuto.');
    return el('div', { slot: 'equipe-gerar' },
      botao(`Gerar a imagem (${usdG(G.preco_usd)})`, { variante: 'primario', icone: 'sparkles', escrita: true, advogada: true, disabled: Boolean(ed.gerando), on: { click: () => gerarImagemMkt(ed, a) } }),
      el('span', { class: 'peq suave', text: `Pago: ${G.modelo} (${G.provedor}), 1 imagem 4:5. Só a advogada, com confirmação; teto de ${usdG(G.teto_mes_usd)} por mês. Ou gere fora e envie a imagem.` }));
  }
  async function gerarImagemMkt(ed, a) {
    const usdG = (v) => `US$ ${Number(v).toFixed(2).replace('.', ',')}`;
    if (!MODO_API) { avisar('Protótipo: nada é gerado nem cobrado. No servidor, a advogada vê o preço, confirma e isto roda:', `adv marketing gerar ${ed.id} --anuncio ${a.codigo} --versao ${ed.c.versao} --confirmar`); return; }
    if (sujoEd(ed) && !(await salvarEd(ed))) return;
    let est;
    try { est = await api(`/api/marketing/geracao?campanha=${encodeURIComponent(ed.id)}&anuncio=${encodeURIComponent(a.codigo)}`); }
    catch (e) { avisar(`Não consegui ver o preço: ${e.message}`, null, null, true); return; }
    if (!est.pode) { avisar(est.motivo, null, null, true); return; }
    const d = el('dialog', { slot: 'dialog', 'data-estreito': true, role: 'alertdialog', 'aria-labelledby': 'dlg-g' }, el('form', { method: 'dialog' },
      el('div', { slot: 'dialog-corpo' }, el('h2', { id: 'dlg-g', text: 'Gerar a imagem por IA?' }),
        el('p', { text: `1 imagem 4:5 pelo ${est.modelo} (${est.provedor}): ${usdG(est.preco_usd)}. A cobrança vale mesmo que a imagem não seja usada.` }),
        el('p', { class: 'peq suave', text: `Gasto do mês com geração: ${usdG(est.gasto_mes_usd)} de ${usdG(est.teto_mes_usd)}.` }),
        a.midia ? el('p', { class: 'peq', 'data-estado': 'pendente', text: `A imagem atual do anúncio ${nAnuncio(a.codigo)} será trocada pela gerada (a gerada também fica guardada na pasta da campanha).` }) : null,
        est.peca_atual ? null : el('p', { class: 'peq', 'data-estado': 'pendente', text: 'A peça da equipe é de antes da última mudança da campanha.' }),
        el('details', {}, el('summary', { text: 'Ver o prompt' }), el('pre', { slot: 'equipe-relatorio', text: est.prompt }))),
      el('div', { slot: 'dialog-pe' },
        el('button', { slot: 'button', 'data-variante': 'contorno', type: 'submit', value: 'nao' }, 'Cancelar'),
        el('button', { slot: 'button', 'data-variante': 'primario', type: 'submit', value: 'sim' }, `Gerar (${usdG(est.preco_usd)})`))));
    d.addEventListener('close', async () => {
      const v = d.returnValue; d.remove();
      if (v !== 'sim') return;
      ed.gerando = a.codigo; atualizarEquipe(ed);
      try { const r = await acaoMkt({ acao: 'marketing_gerar', campanha: ed.id, versao: ed.c.versao, anuncio: a.codigo, confirmar: true }); trocarCampanha(ed, r.resultado); avisar(r.mensagem); }
      catch { /* aviso já mostrado */ } finally { ed.gerando = null; redesenharEd(); }
    });
    document.body.append(d); abrirPergunta(d, 'nao');
  }
  /** Passo 6: a auditoria do EMA (políticas do Meta e publicidade da OAB). Informa; quem confere é a advogada. */
  function auditoriaDaEquipe(ed) {
    const eq = equipeMkt(ed);
    const au = eq?.entregas?.auditoria;
    const veredito = au?.veredito;
    const seloVeredito = !veredito ? null : veredito === 'APROVADO' ? selo('Aprovado', 'assinado', 'circle-check') : selo('Reprovado', 'urgente', 'triangle-exclamation-point');
    return [
      el('div', { slot: 'equipe-cab' }, icone('shield-check'), el('strong', { text: 'Auditoria da equipe' }),
        seloVeredito,
        el('span', { class: 'espaco' }), botaoEquipe(ed, 'auditoria')),
      el('p', { class: 'peq suave', text: 'O auditor do EMA lê o texto, o título, a conversa e as peças pelas políticas do Meta e pela publicidade da OAB. Ele informa; a conferência continua da advogada.' }),
      eq ? situacaoEquipe(ed, 'auditoria') : null,
      au?.erro ? el('p', { class: 'peq', 'data-estado': 'urgente', text: `A auditoria não abriu (${au.erro}).` }) : null,
      au && !au.erro ? [antiga(au), el('details', {}, el('summary', { text: veredito ? 'Ver o relatório' : 'Ver o relatório (sem veredito na última linha)' }), el('pre', { slot: 'equipe-relatorio', text: au.texto }))] : null,
    ].flat();
  }
  function passo3(ed) {
    const m = ed.m; const L = MK().opcoes.limites;
    const i = Math.min(ed.sel, ed.c.anuncios.length - 1);
    const a = ed.c.anuncios[i]; const am = m.anuncios[i]; const n = nAnuncio(a.codigo); const varios = ed.c.anuncios.length > 1;
    const chips = el('div', { slot: 'plan-anuncios', role: 'radiogroup', 'aria-label': 'Anúncios' },
      ed.c.anuncios.map((x, k) => el('button', { type: 'button', role: 'radio', id: `anuncio-${k}`, 'aria-checked': String(k === i), title: x.codigo, slot: 'plan-anuncio-chip',
        on: { click: () => { ed.sel = k; redesenharEd(`anuncio-${k}`); } } }, x.midia ? miniaturaMidia(ed, x, 28) : el('span', { slot: 'chip-sem-midia' }, icone('image')), `Anúncio ${nAnuncio(x.codigo)}`)),
      ed.c.anuncios.length < L.anuncios ? el('button', { type: 'button', slot: 'plan-anuncio-novo', on: { click: () => (MODO_API ? escolherArquivo((f) => mudarAnunciosMkt(ed, { adicionar: true, depois: () => enviarMidia(MK().ed, MK().ed.c.anuncios.length - 1, f) })) : mudarAnunciosMkt(ed, { adicionar: true })) } }, icone('plus'), 'Adicionar anúncio') : null);
    const enviando = ed.enviando === i;
    const caixa = a.midia
      ? el('div', { slot: 'midia-box', 'data-com': true }, miniaturaMidia(ed, a, 167), a.midia.origem === 'gerada' ? selo('Gerada por IA', 'novo', 'sparkles') : null,
        el('div', { slot: 'midia-acoes' }, botao('Trocar', { variante: 'contorno', escrita: true, on: { click: () => escolherArquivo((f) => enviarMidia(ed, i, f)) } }),
          botao(`Tirar a mídia do anúncio ${n}`, { variante: 'contorno', soIcone: true, icone: 'x', escrita: true, on: { click: () => tirarMidiaMkt(ed, a) } })))
      : el('label', { slot: 'midia-box', 'data-enviando': enviando || null, on: { dragover: (e) => { e.preventDefault(); e.currentTarget.dataset.arrastando = ''; }, dragleave: (e) => { delete e.currentTarget.dataset.arrastando; }, drop: (e) => { e.preventDefault(); const f = e.dataTransfer.files[0]; if (f) enviarMidia(ed, i, f); } } },
        el('input', { type: 'file', accept: ACEITA_MIDIA, class: 'sr', disabled: enviando || (MODO_API && E.gravando), on: { change: (e) => { if (e.target.files[0]) enviarMidia(ed, i, e.target.files[0]); } } }),
        el('span', { slot: 'midia-box-icone' }, icone(enviando ? 'rotate-ccw' : 'upload')), el('strong', { text: enviando ? 'Enviando…' : 'Enviar imagem ou vídeo' }), el('span', { class: 'peq suave', text: 'ou arraste aqui' }),
        el('span', { slot: 'midia-box-selos' }, selo(`Imagem até ${L.imagem_bytes / 1048576} MB`), selo(`Vídeo até ${L.video_bytes / 1048576} MB`)));
    const contTexto = el('span', { slot: 'contador-vivo' }, contadorMkt(am.texto.length, L.texto));
    const contTitulo = el('span', { slot: 'contador-vivo' }, contadorMkt(m.titulo.length, L.titulo, L.titulo_recomendado));
    const alertas = el('div', { slot: 'alertas-vivo' }, listaAlertas(alertasAoVivo(`${am.texto}\n${m.titulo}`)));
    const viver = () => { alertas.replaceChildren(...[listaAlertas(alertasAoVivo(`${am.texto}\n${m.titulo}`))].filter(Boolean)); atualizarPrevia(ed); };
    return [
      chips, varios ? el('p', { class: 'peq suave', text: 'Cada anúncio tem imagem e texto próprios. O Meta mostra mais o que trouxer mais conversas.' }) : null,
      el('div', { slot: 'plan-creatives-step' },
        el('div', {}, el('div', { slot: 'plan-rotulo', text: varios ? `Imagem ou vídeo do anúncio ${n}` : 'Qual imagem ou vídeo?' }), caixa, erroCampo(ed, 'midia')),
        el('div', { slot: 'plan-campos' },
          el('div', { slot: 'plan-rotulo', text: varios ? `O que o anúncio ${n} diz?` : 'O que o anúncio diz?' }),
          // LíderHub (referencia-ui/23): o contador fica dentro do campo, no canto de baixo à direita.
          el('label', { slot: 'plan-campo' }, el('span', { slot: 'plan-campo-cab' }, 'Texto principal'),
            el('span', { slot: 'campo-contado' }, el('textarea', { slot: 'textarea', rows: '7', id: `texto-${i}`, ...ariaErro(ed, `texto:${am.codigo}`), on: { input: (e) => { am.texto = e.target.value; contTexto.replaceChildren(contadorMkt(am.texto.length, L.texto)); viver(); } } }, am.texto), contTexto),
            erroCampo(ed, `texto:${am.codigo}`)),
          el('label', { slot: 'plan-campo' }, el('span', { slot: 'plan-campo-cab' }, 'Título do anúncio'),
            el('span', { slot: 'campo-contado', 'data-linha': '' }, el('input', { slot: 'input', value: m.titulo, id: 'titulo', ...ariaErro(ed, 'titulo'), on: { input: (e) => { m.titulo = e.target.value; contTitulo.replaceChildren(contadorMkt(m.titulo.length, L.titulo, L.titulo_recomendado)); viver(); } } }), contTitulo),
            el('span', { class: 'peq suave', text: `Aparece em negrito, embaixo da imagem. Vale para todos os anúncios. Até ${L.titulo_recomendado} caracteres cabe inteiro no celular.` }), erroCampo(ed, 'titulo')),
          alertas,
          varios ? el('button', { type: 'button', slot: 'link', 'data-perigo': true, on: { click: () => tirarAnuncio(ed, a) } }, icone('trash'), `Tirar o anúncio ${n}`) : null)),
      blocoEquipe(ed, () => sugestoesTexto(ed, i)),
      blocoEquipe(ed, () => pecaDaEquipe(ed, a)),
    ];
  }
  function passo4(ed) {
    const w = ed.m.whatsapp; const L = MK().opcoes.limites;
    const cont = el('span', { slot: 'contador-vivo' }, contadorMkt(w.mensagem.length, L.mensagem));
    const contSaud = el('span', { slot: 'contador-vivo' }, contadorMkt((w.saudacao || '').length, L.saudacao));
    return [
      el('label', { slot: 'plan-campo' }, 'Número do WhatsApp',
        el('input', { slot: 'input', type: 'tel', value: w.numero, placeholder: '+55 11 90000-0000', maxlength: '40', autocomplete: 'off', ...ariaErro(ed, 'numero'), on: { input: (e) => { w.numero = e.target.value; } } }),
        el('span', { class: 'peq suave', text: 'O número que recebe as conversas. A conta de publicação confere se ele é o conectado ao Meta antes de publicar.' }), erroCampo(ed, 'numero')),
      el('div', { slot: 'plan-chat-preview' },
        el('p', { class: 'peq suave', text: 'A conversa começa assim. Escreva nos balões para mudar.' }),
        el('div', { slot: 'chat-lado', 'data-lado': 'pessoa' }, el('span', { class: 'peq suave', text: 'A pessoa manda (já vem escrito)' }),
          el('textarea', { slot: 'balao', rows: '2', 'aria-label': 'Mensagem pronta', ...ariaErro(ed, 'mensagem'), on: { input: (e) => { w.mensagem = e.target.value; cont.replaceChildren(contadorMkt(w.mensagem.length, L.mensagem)); atualizarPrevia(ed); }, keydown: (e) => { if (e.key === 'Enter') { e.preventDefault(); e.target.blur(); } } } }, w.mensagem),
          cont, erroCampo(ed, 'mensagem')),
        el('div', { slot: 'chat-lado', 'data-lado': 'escritorio' }, el('span', { class: 'peq suave', text: 'O escritório responde na hora' }),
          el('textarea', { slot: 'balao', rows: '3', maxlength: String(L.saudacao), 'aria-label': 'Resposta automática do escritório', on: { input: (e) => { w.saudacao = e.target.value; contSaud.replaceChildren(contadorMkt(w.saudacao.length, L.saudacao)); atualizarPrevia(ed); } } }, w.saudacao), contSaud)),
      el('p', { slot: 'plan-nota', class: 'peq suave' }, icone('info'), 'O código no fim da mensagem (ADS.001) diz de qual anúncio a conversa veio: o atendimento mostra a origem.'),
    ];
  }
  function passo5(ed) {
    const m = ed.m; const prontas = MK().opcoes.verbas_prontas;
    const outro = ed.verbaOutra || !prontas.includes(m.verba_dia_centavos);
    const campo = outro ? el('label', { slot: 'plan-campo', style: 'max-width:280px' }, 'Quanto por dia?',
      el('span', { slot: 'campo-reais' }, 'R$', el('input', { slot: 'input', id: 'verba-outra', inputMode: 'numeric', value: (m.verba_dia_centavos / 100).toLocaleString('pt-BR', { minimumFractionDigits: 2 }), ...ariaErro(ed, 'verba'),
        on: { input: (e) => { const d = e.target.value.replace(/\D/g, '').slice(0, 9); m.verba_dia_centavos = Number(d || 0); e.target.value = (m.verba_dia_centavos / 100).toLocaleString('pt-BR', { minimumFractionDigits: 2 }); mes.textContent = `${reaisC(m.verba_dia_centavos * 30)} por mês`; } } })),
      erroCampo(ed, 'verba')) : null;
    const mes = el('span', { class: 'peq suave', text: `${reaisC(m.verba_dia_centavos * 30)} por mês` });
    return [
      cartoesRadio('Verba por dia', [...prontas.map((v) => ({ id: String(v), nome: reaisC(v), apoio: `${reaisC(v * 30)} por mês` })), { id: 'outro', nome: 'Outro valor', apoio: 'Você digita' }],
        outro ? 'outro' : String(m.verba_dia_centavos), (o) => { if (o.id === 'outro') { ed.verbaOutra = true; redesenharEd('verba-outra'); } else { ed.verbaOutra = false; m.verba_dia_centavos = Number(o.id); redesenharEd(`verba-${o.id}`); } }, { colunas: 4, id: 'verba' }),
      campo, outro ? mes : null,
      // LíderHub (referencia-ui/23): o número grande, o mesmo número em outra escala e de onde ele vem.
      el('div', { slot: 'plan-budget-outlook' }, el('span', { slot: 'outlook-icone' }, icone('banknote')),
        el('div', {}, el('span', { class: 'peq suave', text: 'O que esperar' }),
          el('strong', { slot: 'outlook-numero', text: `cerca de ${reaisC(m.verba_dia_centavos * 30)} em 30 dias` }),
          el('p', { class: 'peq', text: `${reaisC(m.verba_dia_centavos)} por dia · ${reaisC(m.verba_dia_centavos * 7)} por semana. Você pausa quando quiser, no Gerenciador do Meta.` }),
          el('p', { class: 'peq suave', text: 'Conta simples: a verba por dia vezes 30. É o teto planejado, não o gasto garantido. Quantas conversas vêm, o painel ainda não estima: não há campanhas do escritório medidas. Depois que a campanha rodar, a equipe lê os resultados.' }))),
    ];
  }
  function motivoPacote(ed) {
    const c = ed.c;
    if (sujoEd(ed)) return 'Salve as alterações antes de gerar o pacote.';
    if (c.pendencias.length) return `${comFalta(c.pendencias[0].texto)}.`;
    if (c.pacote_atual) return 'O pacote já está em dia com a campanha.';
    if (MODO_API && SESSAO?.papel !== 'advogada') return 'Só a advogada confere a publicidade e gera o pacote.';
    if (ed.conferidos.size < (MK().opcoes.conferencia_oab || []).length) return 'Falta: conferir a publicidade (OAB).';
    return '';
  }
  async function gerarPacoteMkt(ed) {
    if (!MODO_API) { avisar('Protótipo: nada foi gravado. Na fase 2, isto roda:', `adv marketing pacote ${ed.id} --versao ${ed.c.versao} --conferi --por "${D.usuario.nome}"`); return; }
    try { const r = await acaoMkt({ acao: 'marketing_pacote', campanha: ed.id, versao: ed.c.versao, conferi: true }); trocarCampanha(ed, r.resultado); ed.conferidos.clear(); avisar(r.mensagem); } catch { /* aviso já mostrado */ }
    redesenharEd();
  }
  function passo6(ed) {
    const c = ed.c; const m = ed.m;
    const pend = (p) => c.pendencias.filter((x) => x.passo === p);
    const p = c.publico;
    const quem = `Brasil inteiro, ${p.sexo === 'todos' ? 'todas as pessoas' : p.sexo}, ${p.idade_min === 65 ? '65 anos ou mais' : `${p.idade_min} a ${p.idade_max}${p.idade_max === 65 ? ' ou mais' : ''} anos`}.`;
    const linha = (passo, ic, rotulo, valor) => { const pp = pend(passo); return el('div', { slot: 'plan-review-linha', 'data-estado': pp.length ? 'pendente' : null },
      el('span', { slot: 'plan-review-situacao', 'aria-label': pp.length ? 'Pendente' : 'Em dia' }, icone(pp.length ? 'triangle-exclamation-point' : 'circle-check')),
      el('span', { slot: 'plan-review-rotulo' }, icone(ic), rotulo), el('span', { slot: 'plan-review-valor' }, el('span', { text: valor }), pp.length ? el('span', { class: 'peq', text: pp.map((x) => x.texto).join(' ') }) : null),
      botao('Mudar', { variante: 'fantasma', on: { click: () => irPasso(ed.id, passo) } })); };
    const resumo = el('div', { slot: 'plan-review' },
      linha(1, 'target', 'Tema', c.servico_nome),
      linha(2, 'users', 'Quem vê', quem),
      linha(3, 'image', 'Anúncios', `${c.anuncios.length} anúncio${c.anuncios.length > 1 ? 's' : ''} · título “${c.titulo}”`),
      linha(4, 'message-circle', 'WhatsApp', c.whatsapp.numero || 'Falta o número'),
      linha(5, 'banknote', 'Verba', `${reaisC(c.verba_dia_centavos)} por dia (${reaisC(c.verba_dia_centavos * 30)} em 30 dias)`));
    const emDia = [quem, 'Textos e título dentro dos limites do Meta.', c.alertas.length ? null : 'Texto sem os termos que a OAB costuma recusar.', c.anuncios.every((a) => a.midia) ? 'Todos os anúncios com imagem ou vídeo.' : null].filter(Boolean);
    const prontidao = el('div', { slot: 'plan-readiness' },
      el('div', { slot: 'plan-readiness-cab' }, el('strong', { text: 'Pronto para gerar o pacote?' }), c.pendencias.length ? selo(`${c.pendencias.length} pendente${c.pendencias.length > 1 ? 's' : ''}`, 'pendente') : selo('Tudo em dia', 'assinado', 'circle-check')),
      sujoEd(ed) ? el('p', { class: 'peq', text: 'Salve as alterações antes de gerar o pacote.' }) : null,
      c.pendencias.length ? el('ul', {}, c.pendencias.map((x) => el('li', {}, icone('circle-dashed'), el('span', { text: x.texto }), botao(`Ir ao passo ${x.passo}`, { variante: 'contorno', on: { click: () => irPasso(ed.id, x.passo) } })))) : null,
      el('details', {}, el('summary', { text: `${emDia.length} ite${emDia.length > 1 ? 'ns' : 'm'} em dia` }), el('ul', {}, emDia.map((t) => el('li', {}, icone('circle-check'), t)))));
    const alertas = c.alertas.length ? el('div', { slot: 'callout', 'data-estado': 'pendente' }, icone('triangle-exclamation-point'), el('div', {}, el('strong', { text: 'Confira estes trechos (publicidade da advocacia)' }),
      el('div', { class: 'peq', text: 'Não impede o pacote: é um alerta. A advogada decide se o trecho fica.' }), listaAlertas(c.alertas))) : null;
    const advogada = !MODO_API || SESSAO?.papel === 'advogada';
    const conferencia = el('fieldset', { slot: 'conferencia-oab', disabled: !advogada || c.pacote_atual || null },
      el('legend', {}, el('strong', { text: 'Conferência da advogada' }), el('span', { class: 'peq suave', text: ' · Código de Ética da OAB, art. 39 a 47, e Provimento 205/2021' })),
      (MK().opcoes.conferencia_oab || []).map((t, k) => el('label', { slot: 'checkbox' }, el('input', { type: 'checkbox', checked: ed.conferidos.has(k), on: { change: (e) => { e.target.checked ? ed.conferidos.add(k) : ed.conferidos.delete(k); redesenharEd(`conf-${k}`); } }, id: `conf-${k}` }), el('span', { text: t }))),
      advogada ? null : el('p', { class: 'peq suave', text: 'Só a advogada confere a publicidade e gera o pacote.' }));
    const nome = ed.mudandoNome
      ? el('div', { slot: 'plan-campo' }, el('label', { for: 'nome-camp', text: 'Nome da campanha' }),
        el('input', { slot: 'input', id: 'nome-camp', value: m.nome, maxlength: '120', on: { input: (e) => { m.nome = e.target.value; } } }),
        el('div', { class: 'linha' }, el('button', { type: 'button', slot: 'link', on: { click: () => { m.nome = nomePadraoMkt(m); redesenharEd('nome-camp'); } } }, `Usar o padrão: ${nomePadraoMkt(m)}`), el('span', { class: 'espaco' }),
          botao('Cancelar', { variante: 'fantasma', on: { click: () => { m.nome = c.nome; ed.mudandoNome = false; redesenharEd(); } } }),
          botao('Salvar o nome', { variante: 'contorno', escrita: true, on: { click: async () => { if (!m.nome.trim()) { ed.erros = { nome: 'Escreva o nome da campanha.' }; return redesenharEd('nome-camp'); } ed.erros = {}; if (await salvarEd(ed)) ed.mudandoNome = false; redesenharEd(); } } })),
        erroCampo(ed, 'nome'))
      : el('p', { slot: 'plan-nome' }, el('span', { class: 'suave', text: 'Nome da campanha: ' }), el('strong', { text: c.nome }), ' ', el('button', { type: 'button', slot: 'link', on: { click: () => { ed.mudandoNome = true; redesenharEd('nome-camp'); } } }, icone('pencil'), 'Mudar o nome'));
    const pacote = c.pacote ? el('div', { slot: 'callout', 'data-estado': c.pacote_atual ? 'assinado' : 'pendente' }, icone('package'), el('div', {},
      el('strong', { text: c.pacote_atual ? 'Pacote gerado e em dia' : 'A campanha mudou depois do pacote' }),
      el('div', { class: 'peq', text: `Gerado em ${dataBR(c.pacote.em)} às ${c.pacote.em.slice(11, 16)}${c.pacote.por ? ` por ${semFict(c.pacote.por)}` : ''}. ${c.pacote_atual ? 'A conta de publicação publica, pausado: veja PUBLICAR.md na pasta da campanha.' : 'Gere de novo para a conta de publicação publicar a versão atual.'}` }),
      el('div', { class: 'peq mono', title: c.pacote.hash }, `SHA-256 ${curtoHash(c.pacote.hash)} `, el('button', { type: 'button', slot: 'link', on: { click: () => copiar(c.pacote.hash, 'Hash do pacote copiado.') } }, 'Copiar')))) : null;
    return [resumo, prontidao, alertas, blocoEquipe(ed, () => auditoriaDaEquipe(ed)), conferencia, nome, pacote];
  }
  /** Prévia ao vivo (LíderHub: coluna de 384 px, cartão de 336, Feed e WhatsApp). */
  function previaMkt(ed) {
    const col = el('aside', { slot: 'plan-preview-column', 'aria-label': 'Prévia do anúncio' });
    col._ed = ed;
    desenharPrevia(col, ed);
    return col;
  }
  function atualizarPrevia(ed) { const col = document.querySelector('[data-slot="plan-preview-column"]'); if (col) desenharPrevia(col, ed); }
  function desenharPrevia(col, ed) {
    const i = Math.min(ed.sel, ed.c.anuncios.length - 1);
    const a = ed.c.anuncios[i]; const am = ed.m.anuncios[i]; const m = ed.m;
    const toggle = el('div', { role: 'radiogroup', 'aria-label': 'Onde ver', slot: 'segmentos', 'data-tamanho': 'p' },
      [['feed', 'Feed'], ['whats', 'WhatsApp']].map(([v, t]) => el('button', { type: 'button', role: 'radio', 'aria-checked': String(ed.previa === v), on: { click: () => { ed.previa = v; desenharPrevia(col, ed); } } }, t)));
    const texto = am.texto || '';
    const corte = texto.length > 125 ? [texto.slice(0, 125).replace(/\s+\S*$/, ''), '… ', el('span', { class: 'suave', text: 'Ver mais' })] : [texto];
    const feed = el('div', { slot: 'previa-feed' },
      el('div', { slot: 'previa-feed-cab' }, el('span', { slot: 'avatar', 'data-tamanho': 'p' }, 'ADV'), el('div', {}, el('strong', { text: 'Página do escritório' }), el('div', { class: 'peq suave' }, 'Patrocinado · ', icone('globe')))),
      el('p', { slot: 'previa-feed-texto', class: texto ? null : 'suave' }, ...(texto ? corte : ['O texto do anúncio aparece aqui.'])),
      el('div', { slot: 'previa-feed-midia' }, a.midia ? miniaturaMidia(ed, a, 336) : el('span', { class: 'peq suave' }, icone('image'), 'Sem imagem ou vídeo ainda')),
      el('div', { slot: 'previa-feed-rodape' }, el('div', {}, el('div', { class: 'peq suave', text: 'WHATSAPP' }), el('strong', { text: m.titulo || 'Título do anúncio' })), el('span', { slot: 'previa-feed-botao' }, 'Enviar mensagem')),
      el('div', { slot: 'previa-feed-acoes', class: 'peq suave' }, el('span', {}, icone('thumbs-up'), 'Curtir'), el('span', {}, icone('message-circle'), 'Comentar'), el('span', {}, icone('share'), 'Compartilhar')));
    const whats = el('div', { slot: 'previa-whats' },
      el('div', { slot: 'previa-whats-cab' }, el('span', { slot: 'avatar', 'data-tamanho': 'p' }, 'ADV'), el('strong', { text: 'Escritório' })),
      el('div', { slot: 'previa-whats-fio' },
        el('div', { slot: 'previa-balao', 'data-lado': 'pessoa' }, m.whatsapp.mensagem || 'Mensagem pronta'),
        m.whatsapp.saudacao ? el('div', { slot: 'previa-balao', 'data-lado': 'escritorio' }, m.whatsapp.saudacao) : null),
      el('p', { class: 'peq suave', text: 'Já vem escrita; a pessoa só toca em enviar.' }));
    col.replaceChildren(el('div', { slot: 'previa-cab' }, el('strong', { text: 'Prévia' }), el('span', { class: 'mono peq suave', title: 'número · formato · tema', text: a.codigo }), el('span', { class: 'espaco' }), toggle),
      ed.previa === 'whats' ? whats : feed);
  }
  window.addEventListener('beforeunload', (e) => { if (rota()[0] === 'marketing' && sujoEd(MK().ed)) e.preventDefault(); });

