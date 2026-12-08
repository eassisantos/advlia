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
      // "N · X%" (item 282): a parte dos casos ativos que está nesta etapa.
      el('header', { slot: 'kanban-column-cabecalho' }, el('h2', { text: nomeEtapa(etapa) }),
        el('span', { slot: 'kanban-coluna-conta', title: `${casos.length} de ${ativos().length} casos ativos` }, contagem(casos.length), etapa !== 'encerrado' && ativos().length ? el('span', { class: 'peq suave', text: pct(casos.length, ativos().length) }) : null),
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
      // Cartão de altura igual (item 280): cada linha numa linha só, truncada, com o texto inteiro na dica.
      el('div', { slot: 'case-card-meta', class: 'peq suave', title: `${nomeBeneficio(c.beneficio)} · ${c.fase}`, text: `${nomeBeneficio(c.beneficio)} · ${c.fase}` }),
      c.etapa === 'encerrado' ? null : el('div', { slot: 'case-card-acao', 'data-estado': acaoEst, title: pa.descricao ? `${pa.descricao} · ${quando(pa.data)}` : null }, icone(acaoVencida(c) ? 'triangle-exclamation-point' : 'clock'),
        el('span', { slot: 'case-card-acao-texto', text: pa.descricao || 'Sem próxima ação' }),
        pa.descricao && pa.data ? el('span', { slot: 'case-card-acao-data', text: quando(pa.data) }) : null),
      el('div', { slot: 'case-card-selos' }, selos),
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
        ? el('span', { slot: 'acao-celula' }, el('span', { slot: 'acao-data', 'data-estado': acaoVencida(c) ? 'urgente' : null, text: quando(pa.data) }), pa.tipo ? el('span', { class: 'linha', title: (N.TIPOS_ACAO || {})[pa.tipo] }, icone(ICONE_TIPO_ACAO[pa.tipo] || 'list-todo')) : null, el('span', { slot: 'acao-texto', text: pa.descricao }))
        : el('span', { class: 'suave', text: c.etapa === 'encerrado' ? '—' : 'Definir ação' });
      return el('td', { title: pa?.descricao || null }, c.etapa === 'encerrado' ? valor : celulaEditavel(`Editar a próxima ação de ${semFict(c.apelido)}${pa?.descricao ? `: ${pa.descricao}, ${quando(pa.data)}` : ''}`, valor, (b) => editarAcaoNaCelula(c, b)));
    } },
    { id: 'prontidao', nome: 'Prontidão', padrao: false, td: (c) => el('td', {}, chipProntidao(c, true, true) || el('span', { class: 'suave', text: '—' })) },
    { id: 'prazo', nome: 'Prazo', td: (c) => el('td', { title: c.prazo ? `${c.prazo.descricao}${c.prazo.conferido ? '' : ' (estimado: confira)'}` : null }, c.prazo ? el('span', { 'data-estado': c.prazo.nivel === 'urgente' ? 'urgente' : null, text: `${quandoPrazo(c.prazo.data)}${c.prazo.conferido ? '' : ' (estimado)'}` }) : el('span', { class: 'suave', text: '—' })) },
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
          cabecalho('caso', 'Caso'), cols.map((k) => cabecalho(k.id, k.nome)), el('th', { scope: 'col', slot: 'abrir-celula' }, el('span', { class: 'sr', text: 'Abrir' }),
            // Seta das colunas escondidas (auditoria visual, 07/12/2026): o degradê sozinho parecia texto cortado ("amanh").
            el('button', { type: 'button', slot: 'rolar-colunas', 'aria-label': 'Rolar as colunas', title: 'Rolar as colunas', on: { click: (e) => { const q = e.currentTarget.closest('[data-slot="record-table-frame"]'); const fim = !q.hasAttribute('data-rola-dir'); q.scrollTo({ left: fim ? 0 : q.scrollLeft + q.clientWidth * 0.6, behavior: 'smooth' }); } } }, icone('chevron-right'))))),
        el('tbody', {}, linhas)));
    arrastarParaRolar(quadro);
    marcarRolagem(quadro); // sem barra visível: o degradê na borda direita mostra que há mais colunas
    return quadro;
  }


