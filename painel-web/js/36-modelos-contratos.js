  function valorCampoContrato(c, k) {
    let val = '';
    if (c === 'hoje') val = new Date(`${HOJE}T12:00:00Z`).toLocaleDateString('pt-BR', { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'UTC' });
    else if (CAMPOS_ESCRITORIO[c]) { const v = CAMPOS_ESCRITORIO[c][0](); val = typeof v === 'string' ? v : v ? 'do escritório' : ''; }
    else if (k) {
      if (c === 'caso.beneficio_alvo') val = nomeBeneficio(k.beneficio);
      else { const [g, x] = c.split('.'); const v = k.detalhe?.dados?.[g]?.[x]; val = v ? String(v) : ''; }
    }
    if (val && E.lgpdMascarar && !E.revelarPII && CAMPOS_SENSIVEIS.has(c)) return mascararDado(val);
    return val;
  }
  /** O texto do contrato de honorários (modelo do escritório ou do plugin), lido uma vez e guardado. */
  function modeloContrato(redesenhar, k) {
    // Por caso: para a advogada, o servidor já devolve as [lacuna] de quem contrata e do cliente preenchidas, como o
    // pacote sairá (auditoria de 05/12/2026). Para a equipe, o texto do modelo.
    const chave = k?.id || '';
    E.modelosContrato ||= {};
    const m = (E.modelosContrato[chave] ||= { texto: '', lendo: false, erro: '', preenchido: false });
    if (!m.texto && !m.lendo && !m.erro && MODO_API) {
      m.lendo = true;
      api(`/api/modelo?nome=${encodeURIComponent('documentos/contrato-honorarios')}&contratado=1${chave ? `&caso=${encodeURIComponent(chave)}` : ''}`)
        .then((r) => { m.texto = String(r.texto || ''); m.preenchido = Boolean(r.preenchido); }).catch((e) => { m.erro = e.message; }).finally(() => { m.lendo = false; redesenhar(); });
    }
    return m;
  }
  /** Folha do contrato com fichas: preenchido em verde com ✓, o que falta em âmbar com o nome legível. Devolve [legenda, folha]. */
  function folhaContrato(k, redesenhar, legenda = 'Prévia: o texto se completa conforme você escolhe.') {
    if (!MODO_API) return [el('p', { class: 'peq suave', text: 'A demonstração estática não lê o texto do contrato. Veja no servidor.' })];
    const m = modeloContrato(redesenhar, k);
    if (m.erro) return [el('p', { class: 'peq suave', text: `Não consegui ler o contrato: ${m.erro}` })];
    if (!m.texto) return [esqueleto('Lendo o contrato…', 10)];
    if (k && !k.detalhe) carregar(`caso:${k.id}`, `/api/caso?id=${encodeURIComponent(k.id)}`, (r) => { k.detalhe = r; });
    const pre = el('pre', { slot: 'folha-papel' });
    let faltam = 0;
    for (const p of m.texto.split(/(\{\{[^}]+\}\})/)) {
      if (!p.startsWith('{{')) { pre.append(document.createTextNode(p.replace(/^#+\s*/gm, '').replace(/\*\*/g, ''))); continue; }
      const c = p.slice(2, -2).trim();
      const v = valorCampoContrato(c, k);
      if (!v) faltam++;
      pre.append(v ? el('mark', { slot: 'campo-folha', 'data-campo': c, 'data-preenchido': true, title: `${NOME_CAMPO_CONTRATO[c] || c}: preenchido` }, icone('check'), v)
        : el('mark', { slot: 'campo-folha', 'data-campo': c, title: `${NOME_CAMPO_CONTRATO[c] || c}: ${k ? 'falta no caso; vira [lacuna]' : 'vem do caso'}` }, NOME_CAMPO_CONTRATO[c] || c));
    }
    const lacunasTexto = (m.texto.match(/\[lacuna[^\]]*\]/g) || []).length;
    return [el('p', { slot: 'folha-legenda' }, legenda, m.preenchido ? '' : ' Os dados de quem contrata entram ao gerar.', lacunasTexto ? ` ${lacunasTexto} trecho${lacunasTexto > 1 ? 's' : ''} [lacuna] a advogada completa no pacote.` : '', k?.detalhe ? el('span', { 'data-estado': faltam ? 'pendente' : 'assinado' }, faltam ? ` ${faltam} campo${faltam > 1 ? 's' : ''} em branco viram [lacuna].` : ' Nada em branco.') : null), pre];
  }
  function previaContrato(n, k) { return folhaContrato(k, () => { if (rota()[2] === 'novo') redesenharNoLugar('conteudo'); }); }
  /** Campos do contrato (coluna da direita da aba Contrato): o que o caso já tem e o que falta; passar o mouse marca na folha. */
  function camposDoContrato(k) {
    const m = E.modelosContrato?.[k.id]?.texto || '';
    const lista = [...new Set([...m.matchAll(/\{\{\s*([^}]+?)\s*\}\}/g)].map((x) => x[1]))];
    const campos = lista.length ? lista : Object.keys(NOME_CAMPO_CONTRATO);
    const marcar = (c, sim) => document.querySelectorAll(`mark[data-slot="campo-folha"][data-campo="${CSS.escape(c)}"]`).forEach((x) => { x.toggleAttribute('data-atual', sim); if (sim) x.scrollIntoView({ block: 'nearest' }); });
    const grupo = (titulo, filtro, editar) => {
      const cs = campos.filter(filtro);
      if (!cs.length) return null;
      const faltam = cs.filter((c) => !valorCampoContrato(c, k)).length;
      return [el('h3', { slot: 'sheet-secao-titulo' }, titulo, faltam ? el('span', { 'data-estado': 'pendente', text: ` · ${faltam} em branco` }) : null),
        el('ul', { slot: 'campos-contrato' }, cs.map((c) => {
          const v = valorCampoContrato(c, k);
          return el('li', { 'data-preenchido': v ? true : null, tabindex: '0', on: { mouseenter: () => marcar(c, true), mouseleave: () => marcar(c, false), focus: () => marcar(c, true), blur: () => marcar(c, false) } },
            el('span', { slot: 'campo-contrato-rotulo', text: NOME_CAMPO_CONTRATO[c] || c }),
            v ? el('span', { slot: 'campo-contrato-valor' }, icone('check'), v) : el('span', { slot: 'campo-contrato-falta', text: k.detalhe || !MODO_API ? 'Em branco' : '…' }));
        })),
        editar];
    };
    const ehAdv = SESSAO?.papel === 'advogada' || !MODO_API;
    return el('aside', { slot: 'sheet-campos', 'aria-label': 'Campos do contrato', 'data-aba': 'contrato' },
      el('div', {}, el('h2', { slot: 'campos-contrato-titulo', text: 'Campos do contrato' }), el('p', { class: 'peq suave', text: 'O que o adv põe no contrato. Passe o mouse para ver onde entra no texto.' }),
        E.lgpdMascarar ? botao(E.revelarPII ? 'Mascarar dados' : 'Revelar dados', { variante: 'fantasma', icone: E.revelarPII ? 'eye-off' : 'eye', compacto: true, on: { click: () => { E.revelarPII = !E.revelarPII; conteudo(rota()); } } }) : null),
      grupo('Cliente', (c) => c.startsWith('cliente.'), botao('Editar dados do cliente', { variante: 'contorno', icone: 'pencil', escrita: true, compacto: true, on: { click: () => editarDados(k, 'cliente') } })),
      grupo('Contrato', (c) => c.startsWith('contrato.') || c.startsWith('caso.'), ehAdv ? botao('Editar dados do contrato', { variante: 'contorno', icone: 'pencil', escrita: true, compacto: true, on: { click: () => editarDados(k, 'contrato') } }) : null),
      grupo('Escritório e data', (c) => !/^(cliente|contrato|caso)\./.test(c), el('a', { slot: 'button', 'data-variante': 'fantasma', 'data-compacto': true, href: '#/config/escritorio' }, icone('settings'), 'Dados do escritório')));
  }
  /** Saída com algo escolhido: pergunta (foco em Ficar) e mostra o que se perde. */
  function sairDoNovoContrato(seguir) {
    const n = E.novoContrato;
    const k = n?.caso ? caso(n.caso) : null;
    if (!n || (!k && n.passo === 1 && !n.judicial) || n.gerado) { E.novoContrato = null; seguir(); return; }
    const d = el('dialog', { slot: 'dialog', 'data-estreito': true, 'data-sair': true, role: 'alertdialog', 'aria-labelledby': 'dlg-t' }, el('form', { method: 'dialog' },
      el('div', { slot: 'dialog-corpo' }, el('span', { slot: 'sair-icone', 'aria-hidden': 'true' }, icone('file-exclamation-point')), el('h2', { id: 'dlg-t', text: 'Sair sem gerar?' }),
        el('p', { class: 'suave', text: 'Nada foi gerado. O que você escolheu aqui se perde.' }),
        el('span', { slot: 'sair-pilula' }, icone('file-text'), k ? `Pacote de ${semFict(k.apelido)}` : 'Pacote de contratação')),
      el('div', { slot: 'dialog-pe' }, el('button', { slot: 'button', 'data-variante': 'contorno', type: 'submit', value: 'ficar' }, 'Ficar'), el('button', { slot: 'button', 'data-variante': 'perigo', type: 'submit', value: 'sair' }, 'Sair'))));
    d.addEventListener('close', () => { const v = d.returnValue; d.remove(); if (v === 'sair') { E.novoContrato = null; seguir(); } });
    document.body.append(d); abrirPergunta(d, 'ficar');
  }
  function telaNovoContrato() {
    const n = NC();
    const k = n.caso ? caso(n.caso) : null;
    const redesenhar = () => conteudo(rota());
    const sair = () => sairDoNovoContrato(() => ir('documentos/contratos'));
    const candidatos = D.casos.filter((c) => c.etapa !== 'encerrado' && situacaoContrato(c)[0] === 'sem');
    const topo = el('header', { slot: 'foco-topo' }, botao('Voltar para os contratos', { variante: 'contorno', soIcone: true, icone: 'arrow-left', on: { click: sair } }), el('strong', { text: 'Novo contrato' }),
      el('div', { slot: 'foco-andamento', role: 'progressbar', 'aria-label': 'Andamento', 'aria-valuemin': '1', 'aria-valuemax': '3', 'aria-valuenow': String(n.gerado ? 3 : n.passo) }, el('i', { style: `width:${n.gerado ? 100 : Math.round((n.passo / 3) * 100)}%` })),
      el('span', { class: 'espaco' }), n.gerado ? null : botao('Cancelar', { variante: 'fantasma', icone: 'x', on: { click: sair } }));
    if (n.gerado) {
      return el('section', { slot: 'foco', 'aria-label': 'Novo contrato' }, topo, el('div', { slot: 'foco-fim' }, el('span', { slot: 'foco-fim-icone' }, icone('circle-check')), el('h1', { text: 'Pacote gerado' }), el('p', { class: 'suave', text: n.gerado }),
        el('div', { class: 'linha', style: 'gap:8px;justify-content:center;flex-wrap:wrap' },
          el('a', { slot: 'button', 'data-variante': 'primario', href: '#/aprovacoes/pendentes' }, icone('stamp'), 'Ir às Aprovações'),
          k ? el('a', { slot: 'button', 'data-variante': 'contorno', href: `#/casos/${encodeURIComponent(k.id)}/contrato` }, icone('signature'), 'Ver o contrato do caso') : null,
          botao('Novo contrato', { variante: 'fantasma', icone: 'plus', on: { click: () => { E.novoContrato = null; redesenhar(); } } }))));
    }
    const opcao = ({ marcado, desligado, titulo, apoio, pilula, onde, radio }) => el('label', { slot: 'foco-opcao', 'data-marcado': marcado || null, 'data-desligado': desligado || null },
      el('input', { type: radio ? 'radio' : 'checkbox', name: radio ? 'caso-novo-contrato' : null, checked: marcado || null, disabled: desligado || null, on: { change: onde || null } }),
      el('span', { slot: 'foco-opcao-texto' }, el('strong', { text: titulo }), apoio ? el('span', { class: 'peq suave', text: apoio }) : null), pilula ? el('span', { slot: 'foco-pilula', text: pilula }) : null);
    let titulo; let sub; let corpo;
    if (n.passo === 1) {
      titulo = 'O que vai no pacote?'; sub = 'O pacote de contratação do adv. O cliente assina tudo de uma vez, pelo link, depois que a advogada aprova.';
      corpo = [el('fieldset', { slot: 'foco-opcoes' }, el('legend', { class: 'sr', text: 'Documentos do pacote' }),
        ...DOCS_PACOTE.map(([, t, a]) => opcao({ marcado: true, desligado: true, titulo: t, apoio: a, pilula: 'Sempre vai' })),
        opcao({ marcado: n.judicial, titulo: 'Procuração judicial', apoio: 'Quando o caso vai (ou pode ir) para a Justiça.', pilula: 'Opcional', onde: (e) => { n.judicial = e.target.checked; redesenhar(); } })),
      el('div', { slot: 'foco-rodape-passo' }, el('p', { class: 'peq suave', text: 'Os textos vêm de Modelos de peças: o que é do escritório vale no lugar do original do plugin.' }),
        el('a', { slot: 'button', 'data-variante': 'contorno', href: '#/documentos/modelos' }, icone('list'), 'Ver os modelos'))];
    } else if (n.passo === 2) {
      const q = n.busca.trim().toLowerCase();
      const lista = candidatos.filter((c) => !q || semFict(c.apelido).toLowerCase().includes(q));
      titulo = 'Para quem é o contrato?'; sub = `${['Contrato de honorários', 'procurações', 'declaração', 'termo LGPD'].join(', ')}${n.judicial ? ' e procuração judicial' : ''}.`;
      corpo = [el('label', { slot: 'conversation-busca', 'data-grande': true }, icone('search'), el('input', { type: 'search', placeholder: 'Buscar o caso pelo nome', 'aria-label': 'Buscar o caso pelo nome', value: n.busca,
        on: { input: (e) => { n.busca = e.target.value; const pos = e.target.selectionStart; redesenhar(); const x = document.querySelector('[aria-label="Buscar o caso pelo nome"]'); x?.focus(); x?.setSelectionRange(pos, pos); } } })),
      candidatos.length ? el('fieldset', { slot: 'foco-opcoes' }, el('legend', { class: 'sr', text: 'Caso' }),
        ...(lista.length ? lista.slice(0, 40).map((c) => opcao({ radio: true, marcado: n.caso === c.id, titulo: semFict(c.apelido), apoio: `${nomeBeneficio(c.beneficio)} · ${nomeEtapa(c.etapa)}`, pilula: c.etapa === 'contratacao' ? 'Na contratação' : null,
          onde: () => { n.caso = c.id; redesenhar(); } })) : [el('p', { class: 'peq suave', text: 'Nenhum caso com esse nome.' })]))
        : vazio('Todos os casos ativos já têm pacote.', el('a', { slot: 'button', 'data-variante': 'contorno', href: '#/documentos/contratos' }, 'Ver os contratos')),
      el('p', { class: 'peq suave', text: 'Aparecem os casos ativos ainda sem pacote. Os dados do cliente vêm do cadastro do caso; o que faltar vira [lacuna] para a advogada completar.' })];
    } else {
      titulo = 'Revisar e gerar'; sub = 'Gerar não envia nada: o pacote vai para Aprovações, a advogada lê e aprova e só então sai o link para o cliente.';
      const data = el('input', { type: 'date', 'aria-label': 'Data', value: n.data, on: { change: (e) => { n.data = e.target.value || HOJE; } } });
      corpo = [el('dl', { slot: 'foco-resumo' },
        el('dt', { text: 'Caso' }), el('dd', {}, k ? el('strong', {}, ...fict(k.apelido)) : '—', k ? el('span', { class: 'peq suave', text: ` · ${nomeBeneficio(k.beneficio)} · ${nomeEtapa(k.etapa)}` }) : null),
        el('dt', { text: 'Documentos' }), el('dd', { text: [...DOCS_PACOTE.map(([, t]) => t), ...(n.judicial ? ['Procuração judicial'] : [])].join(' · ') }),
        el('dt', { text: 'Depois' }), el('dd', { text: k?.etapa === 'contratacao' ? 'Entra em Aprovações para a advogada.' : 'Fica na pasta do caso e entra em Aprovações quando o caso chegar à Contratação.' })),
      el('label', { slot: 'foco-campo' }, 'Data do pacote', data, el('span', { class: 'peq suave', text: 'Vai no fim do contrato e das procurações.' }))];
    }
    const podeSeguir = n.passo !== 2 || Boolean(k);
    const gerar = async (b) => {
      b.disabled = true;
      try {
        const r = await fazer(['adv peca contratacao', `--caso casos/${n.caso}`, n.judicial ? '--judicial' : '', n.data !== HOJE ? `--data ${n.data}` : ''].filter(Boolean).join(' '),
          { acao: 'contratacao_gerar', caso: n.caso, ...(n.judicial ? { judicial: true } : {}), ...(n.data !== HOJE ? { data: n.data } : {}) });
        if (r) { n.gerado = r.mensagem || 'Pacote gerado.'; redesenhar(); }
      } catch { b.disabled = false; }
    };
    const pe = el('footer', { slot: 'foco-pe' }, n.passo > 1 ? botao('Voltar', { variante: 'fantasma', on: { click: () => { n.passo--; redesenhar(); } } }) : el('span'),
      n.passo < 3 ? el('span', { slot: 'pendencia', 'aria-live': 'polite', text: podeSeguir ? '' : 'Falta: o caso' }) : null,
      n.passo < 3 ? botao('Continuar', { variante: 'primario', disabled: !podeSeguir, on: { click: () => { n.passo++; redesenhar(); } } })
        : botao('Gerar o pacote', { variante: 'primario', icone: 'file-plus', escrita: true, on: { click: (e) => gerar(e.currentTarget) } }));
    return el('section', { slot: 'foco', 'aria-label': 'Novo contrato', on: { keydown: (e) => { if (e.key === 'Enter' && e.target.tagName !== 'TEXTAREA' && e.target.type !== 'search' && podeSeguir && n.passo < 3 && !e.target.closest('a,button')) { e.preventDefault(); n.passo++; redesenhar(); } } } },
      topo, el('div', { slot: 'foco-corpo' },
        el('div', { slot: 'foco-coluna' }, el('div', { slot: 'foco-passo' }, el('h1', { text: titulo }), el('p', { class: 'suave', text: sub }), ...corpo), pe),
        el('aside', { slot: 'foco-previa', 'aria-label': 'Prévia do contrato' }, previaContrato(n, k))));
  }
  // ↑ ↓ andam entre as linhas das tabelas de registros; Home e End vão à primeira e à última (LíderHub: "Use as setas…").
  document.addEventListener('keydown', (e) => {
    const tr = e.target;
    if (e.defaultPrevented || tr.tagName !== 'TR' || !tr.closest('[data-slot="record-table"]') || !tr.parentElement || tr.parentElement.tagName !== 'TBODY') return;
    const irPara = { ArrowDown: tr.nextElementSibling, ArrowUp: tr.previousElementSibling, Home: tr.parentElement.firstElementChild, End: tr.parentElement.lastElementChild }[e.key];
    if (!irPara || irPara.getAttribute('tabindex') !== '0') return;
    e.preventDefault(); focarLinha(irPara);
  });
  /** Jurídico › Contratos (item 36): o contrato de cada caso, com filtro por situação e busca. */
  function situacaoContrato(c) {
    const ct = c.contrato;
    const ap = pendentes().some((a) => a.caso === c.id && a.tipo === 'contrato');
    if (c.assinatura === 'assinado' || ct?.assinado_em) return ['assinado', 'Assinado', 'assinado'];
    if (ct?.recusados) return ['recusado', 'Recusado ou expirado', 'urgente'];
    if (ct?.envios) return ['aguardando', 'Aguardando o cliente', 'pendente'];
    if (ct?.pacote_aprovado_em) return ['aprovado', 'Aprovado, falta enviar', 'novo'];
    if (ap) return ['aprovacao', 'Aguarda a advogada', 'pendente'];
    return ['sem', 'Sem pacote', null];
  }
  /** Estado de quem assina (ZapSign: new, link-opened, signed…), em palavras. */
  const ASSINANTE = { new: ['Ainda não abriu', null], 'link-opened': ['Abriu o link', 'pendente'], signed: ['Assinou', 'assinado'], refused: ['Recusou', 'urgente'] };
  const PERIODOS_CONTRATO = [['', 'Todo o período'], ['hoje', 'Hoje'], ['7', 'Últimos 7 dias'], ['30', 'Últimos 30 dias'], ['mes', 'Este mês'], ['mes-passado', 'Mês passado']];
  /** Última data do contrato (pacote aprovado, enviado ou assinado) e o que ela foi. */
  const ultimoPassoContrato = (ct) => [['assinado', ct?.assinado_em], ['enviado', ct?.enviado_em], ['pacote aprovado', ct?.pacote_aprovado_em]].filter(([, d]) => d).sort((a, b) => String(b[1]).localeCompare(String(a[1])))[0] || null;
  function noPeriodoContrato(d, per) {
    if (!per) return true;
    if (!d) return false;
    const dia = String(d).slice(0, 10);
    if (per === 'hoje') return dia === HOJE;
    if (per === '7' || per === '30') return dia >= somaDias(HOJE, -Number(per)) && dia <= HOJE;
    const mes = HOJE.slice(0, 7);
    if (per === 'mes') return dia.startsWith(mes);
    const [a, m] = mes.split('-').map(Number);
    const ant = m === 1 ? `${a - 1}-12` : `${a}-${String(m - 1).padStart(2, '0')}`;
    return dia.startsWith(ant);
  }
  async function baixarPdfAssinado(c, b) {
    if (b) b.disabled = true;
    try {
      const r = await fetch(`/api/caso/contrato/pdf?caso=${encodeURIComponent(c.id)}`);
      if (!r.ok) { const j = await r.json().catch(() => ({})); throw new Error(j.message || 'PDF assinado não encontrado na pasta do caso.'); }
      const urlB = URL.createObjectURL(await r.blob());
      const a = el('a', { href: urlB, download: `${c.id}-contrato-assinado.pdf` });
      document.body.append(a); a.click();
      setTimeout(() => { URL.revokeObjectURL(urlB); a.remove(); }, 500);
    } catch (e) { avisar(e.message, null, null, true); } finally { if (b) b.disabled = false; }
  }
  /**
   * Itens 342 e 345 a 347 (0.143.0; LíderHub: clique no contrato abre painel de 560 na própria lista): situação, quem
   * assina (com até quando o link vale, quando o ZapSign informa), histórico, PDFs e [Abrir o caso]. O id fica na URL.
   */
  function corpoPainelContrato(c) {
    const [, t, est] = situacaoContrato(c);
    const ct = c.contrato || {};
    const det = c.detalhe?.contrato || null;
    const bloco = (titulo, ...filhos) => el('section', { slot: 'servico-bloco' }, el('h3', { text: titulo }), ...filhos);
    const quando = (d) => (d ? dataBR(String(d).slice(0, 10)) : '—');
    const eventos = [
      ct.pacote_aprovado_em ? [ct.pacote_aprovado_em, 'stamp', `Pacote aprovado${det?.pacote_aprovado_por ? ` por ${semFict(det.pacote_aprovado_por)}` : ''}`] : null,
      ...(det?.assinatura || []).map((a) => (a.criado_em ? [a.criado_em, 'send', `Enviado para assinar: ${a.documento}${a.sandbox ? ' (sandbox)' : ''}`] : null)),
      ...(det?.assinatura || []).map((a) => (a.assinado_em ? [a.assinado_em, 'signature', `Assinado: ${a.documento}`] : null)),
      ...(D.registro || []).filter((r) => r.caso === c.id && r.tipo === 'contrato').map((r) => [r.em || r.data, r.decisao === 'aprovar' || r.decisao === 'aprovado' ? 'circle-check' : 'undo-2', `${r.decisao === 'devolver' ? 'Devolvido' : 'Decisão'} da advogada${r.por ? ` (${semFict(r.por)})` : ''}${r.motivo ? `: ${r.motivo}` : ''}`]),
      ...(c.detalhe?.alteracoes || []).filter((a) => a.grupo === 'contrato').map((a) => [a.em, 'pencil', `${nomeCampo(a.campo)} mudou${a.por ? ` (${semFict(a.por)})` : ''}`]),
    ].filter(Boolean).sort((a, b) => String(b[0]).localeCompare(String(a[0])));
    return [
      el('div', { class: 'linha', style: 'gap:8px;flex-wrap:wrap' }, selo(t, est), ct.modelo ? el('span', { class: 'peq suave', text: nomeModelo(`documentos/${ct.modelo}`) }) : null, ct.envios ? selo(ct.sandbox ? 'Sandbox' : 'Produção', ct.sandbox ? null : 'assinado') : null),
      bloco('Documentos', det?.pacote_documentos?.length ? el('ul', { slot: 'servico-chaves' }, det.pacote_documentos.map((d) => el('li', {}, icone('file-text'), el('span', { text: d }))))
        : el('p', { class: 'peq suave', text: ct.documentos ? `${ct.documentos} no pacote` : MODO_API && !c.detalhe ? 'Lendo…' : 'Nenhum pacote ainda.' })),
      bloco('Quem assina', det?.assinatura?.length ? el('ul', { slot: 'servico-chaves' }, det.assinatura.map((a) => {
        const [st, se, si] = STATUS_ZAPSIGN[a.status] || [a.status || 'Enviado', 'pendente', 'clock'];
        return el('li', { style: 'flex-wrap:wrap' }, icone(si), el('span', {}, el('strong', { text: a.documento }),
          (a.signatarios || []).length ? el('span', { class: 'peq suave', text: ` · ${a.signatarios.map((x, i) => `${a.signatarios.length > 1 ? `assinante ${i + 1}: ` : ''}${(ASSINANTE[x.status] || [x.status])[0].toLowerCase()}`).join('; ')}` }) : null,
          a.prazo ? el('span', { class: 'peq suave', text: ` · link vale até ${dataBR(a.prazo)}` }) : null), selo(st, se));
      })) : el('p', { class: 'peq suave', text: ct.envios ? 'Lendo…' : 'Ainda não foi enviado para assinar.' }),
        det?.assinatura?.length && !det.assinatura.some((a) => (a.signatarios || []).length) ? el('p', { class: 'peq suave', text: 'O estado de cada assinante aparece depois de conferir no ZapSign (adv assinatura status, no computador do escritório).' }) : null),
      bloco('Histórico', eventos.length ? el('ol', { slot: 'contrato-historico' }, eventos.map(([d, ic, txt]) => el('li', {}, icone(ic), el('span', { text: txt }), el('time', { class: 'peq suave', datetime: d, text: quando(d) }))))
        : el('p', { class: 'peq suave', text: MODO_API && !c.detalhe ? 'Lendo…' : 'Nada ainda.' })),
      bloco('Arquivos', el('div', { slot: 'integracao-acoes' },
        ct.pdf_assinado && MODO_API ? el('button', { type: 'button', slot: 'button', 'data-variante': 'contorno', on: { click: (e) => baixarPdfAssinado(c, e.currentTarget) } }, icone('download'), 'PDF assinado') : null,
        el('a', { slot: 'button', 'data-variante': 'fantasma', href: `#/casos/${encodeURIComponent(c.id)}/contrato` }, icone('printer'), 'Documentos do pacote (imprimir ou salvar PDF)'))),
    ];
  }
  function painelContrato(c) {
    let d = document.querySelector(`dialog[data-contrato="${CSS.escape(c.id)}"]`);
    if (MODO_API && !c.detalhe) carregar(`caso:${c.id}`, `/api/caso?id=${encodeURIComponent(c.id)}`, (r) => { c.detalhe = r; });
    if (d) { d.querySelector('[data-slot="painel-ajuste-corpo"]').replaceChildren(...corpoPainelContrato(c).filter(Boolean)); return; }
    d = el('dialog', { slot: 'painel-ajuste', 'data-largo': '', 'data-contrato': c.id, 'aria-labelledby': 'contrato-t' });
    const fechar = () => d.close();
    d.append(el('div', { slot: 'painel-ajuste-form' },
      el('header', { slot: 'painel-ajuste-cab' }, el('div', {}, el('h2', { id: 'contrato-t' }, 'Contrato de ', ...fict(c.apelido)), el('p', { class: 'peq suave', text: nomeBeneficio(c.beneficio) })),
        el('button', { type: 'button', slot: 'lia-icone', 'aria-label': 'Fechar', title: 'Fechar', on: { click: fechar } }, icone('x'))),
      el('div', { slot: 'painel-ajuste-corpo' }, ...corpoPainelContrato(c)),
      el('footer', { slot: 'painel-ajuste-pe' }, el('span', { class: 'espaco' }), el('button', { type: 'button', slot: 'button', 'data-variante': 'contorno', on: { click: fechar } }, 'Fechar'),
        el('a', { slot: 'button', 'data-variante': 'primario', href: `#/casos/${encodeURIComponent(c.id)}/contrato` }, icone('arrow-right'), 'Abrir o caso'))));
    d.addEventListener('close', () => { d.remove(); if (new RegExp(`[?&]id=${encodeURIComponent(c.id)}\\b`).test(location.hash)) history.replaceState(null, '', location.hash.replace(/[?&]id=[^&]*/, '').replace(/\?$/, '')); });
    document.body.append(d); d.showModal();
  }
  function telaContratos() {
    const SIT = [['', 'Todas as situações'], ['aprovacao', 'Aguarda a advogada'], ['aprovado', 'Aprovado, falta enviar'], ['aguardando', 'Aguardando o cliente'], ['recusado', 'Recusado ou expirado'], ['assinado', 'Assinado'], ['sem', 'Sem pacote']];
    const f = E.sitContrato || '';
    const q = (E.buscaContrato || '').toLowerCase();
    // Item 204 (LíderHub doc 21): filtro Modelo só com os modelos em uso e ordenação só pelas datas (pacote e assinatura).
    const mSel = E.modeloContrato || '';
    const per = E.periodoContrato || '';
    const amb = E.ambienteContrato || '';
    const nomeModeloContrato = (m) => nomeModelo(`documentos/${m}`);
    const ord = E.ordemContrato || null;
    const todos = D.casos.filter((c) => c.etapa !== 'encerrado' || c.contrato || c.assinatura === 'assinado');
    const modelosUsados = [...new Set(todos.map((c) => c.contrato?.modelo).filter(Boolean))].sort();
    const dataDe = (c, col) => (col === 'pacote' ? c.contrato?.pacote_aprovado_em : col === 'ultimo' ? ultimoPassoContrato(c.contrato)?.[1] : c.contrato?.assinado_em) || '';
    const lista = todos.filter((c) => (!f || situacaoContrato(c)[0] === f) && (!mSel || c.contrato?.modelo === mSel) && (!q || semFict(c.apelido).toLowerCase().includes(q))
      && noPeriodoContrato(ultimoPassoContrato(c.contrato)?.[1], per) && (!amb || (c.contrato?.envios && (amb === 'sandbox') === Boolean(c.contrato.sandbox))))
      .sort((a, b) => (!ord ? 0 : (dataDe(a, ord.col) || (ord.dir === 'desc' ? '' : '9')).localeCompare(dataDe(b, ord.col) || (ord.dir === 'desc' ? '' : '9')) * (ord.dir === 'desc' ? -1 : 1)));
    const cab = (t, col) => { if (!col) return el('th', { scope: 'col', text: t }); const ativo = ord?.col === col;
      return el('th', { scope: 'col', 'aria-sort': ativo ? (ord.dir === 'desc' ? 'descending' : 'ascending') : null },
        el('button', { type: 'button', slot: 'ordenar', title: `Ordenar por ${t}`, on: { click: () => { E.ordemContrato = ativo && ord.dir === 'desc' ? { col, dir: 'asc' } : ativo ? null : { col, dir: 'desc' }; conteudo(rota()); } } },
          t, icone(ativo ? (ord.dir === 'desc' ? 'chevron-down' : 'chevron-up') : 'chevrons-up-down'))); };
    const n = (k) => todos.filter((c) => situacaoContrato(c)[0] === k).length;
    const comEnvio = todos.filter((c) => c.contrato?.envios);
    // O painel do contrato abre pelo endereço (`?id=`), para voltar e compartilhar o mesmo lugar.
    const idAberto = decodeURIComponent((location.hash.match(/[?&]id=([^&]+)/) || [])[1] || '');
    const aberto = idAberto && D.casos.find((c) => c.id === idAberto);
    if (aberto) setTimeout(() => painelContrato(aberto)); else setTimeout(() => document.querySelectorAll('dialog[data-contrato]').forEach((d) => d.close()));
    const abrir = (c) => { location.hash = `#/documentos/contratos?id=${encodeURIComponent(c.id)}`; };
    const sel = (rotulo, valor, opcoes, mudar) => el('select', { slot: 'select', 'data-tamanho': 'm', 'aria-label': rotulo, on: { change: (e) => { mudar(e.target.value); conteudo(rota()); } } }, opcoes.map(([v, t]) => el('option', { value: v, text: t, selected: valor === v })));
    return [el('div', { slot: 'toolbar' }, el('h1', { text: 'Contratos' }),
      // Item 349: cada situação com a contagem.
      sel('Situação', f, SIT.map(([v, t]) => [v, `${t} (${v ? n(v) : todos.length})`]), (v) => { E.sitContrato = v; }),
      // Item 343: período pela última data do contrato (pacote aprovado, enviado ou assinado).
      sel('Período', per, PERIODOS_CONTRATO, (v) => { E.periodoContrato = v; }),
      modelosUsados.length ? sel('Modelo do contrato', mSel, [['', 'Todos os modelos'], ...modelosUsados.map((m) => [m, `${nomeModeloContrato(m)} (${todos.filter((c) => c.contrato?.modelo === m).length})`])], (v) => { E.modeloContrato = v; }) : null,
      // Item 348: ambiente do envio (sandbox ou produção).
      comEnvio.length ? sel('Ambiente', amb, [['', 'Todos os ambientes'], ['producao', `Produção (${comEnvio.filter((c) => !c.contrato.sandbox).length})`], ['sandbox', `Sandbox (${comEnvio.filter((c) => c.contrato.sandbox).length})`]], (v) => { E.ambienteContrato = v; }) : null,
      botao('Exportar planilha', { variante: 'fantasma', icone: 'download', on: { click: () => baixarCsv('contratos', ['Caso', 'Benefício', 'Situação', 'Modelo', 'Documentos assinados', 'Documentos', 'Pacote aprovado', 'Enviado', 'Assinado', 'Ambiente', 'PDF assinado na pasta'], lista.map((c) => { const ct = c.contrato || {}; return [semFict(c.apelido), nomeBeneficio(c.beneficio), situacaoContrato(c)[1], ct.modelo || '', ct.assinados ?? '', ct.envios || ct.documentos || '', ct.pacote_aprovado_em || '', ct.enviado_em || '', ct.assinado_em || (c.assinatura === 'assinado' ? 'sim' : ''), ct.envios ? (ct.sandbox ? 'sandbox' : 'produção') : '', ct.pdf_assinado ? 'sim' : '']; })) } }),
      el('label', { slot: 'conversation-busca', style: 'margin:0;min-width:200px' }, icone('search'), el('input', { type: 'search', placeholder: 'Buscar caso', 'aria-label': 'Buscar contrato pelo caso', value: E.buscaContrato || '', on: { input: (e) => { E.buscaContrato = e.target.value; const pos = e.target.selectionStart; conteudo(rota()); const x = document.querySelector('[aria-label="Buscar contrato pelo caso"]'); x?.focus(); x?.setSelectionRange(pos, pos); } } })),
      el('span', { class: 'espaco' }),
      el('a', { slot: 'button', 'data-variante': 'primario', href: '#/documentos/contratos/novo' }, icone('plus'), 'Novo contrato')),
      el('p', { slot: 'tela-descricao', text: `O contrato de cada caso: o pacote, a aprovação da advogada, o envio para assinar e a assinatura. ${n('assinado')} assinados · ${n('aguardando')} aguardando · ${n('aprovacao')} com a advogada.` }),
      lista.length ? el('div', { slot: 'record-table-frame', 'data-cabe': '' }, el('table', { slot: 'record-table', 'data-cartoes': '', 'data-tabela': 'contratos' }, el('caption', { class: 'sr', text: 'Contratos. Use as setas para cima e para baixo para andar entre as linhas; Enter abre o painel do contrato.' }),
        // Item 344: Modelo em coluna própria e as três datas numa só ("Último passo"), para caber sem rolar de lado.
        el('thead', {}, el('tr', {}, [['Caso'], ['Situação'], ['Modelo'], ['Documentos'], ['Último passo', 'ultimo'], ['Ambiente'], ['']].map(([t, col]) => cab(t, col)))),
        el('tbody', {}, lista.map((c) => { const [, t, est] = situacaoContrato(c); const ct = c.contrato || {}; const up = ultimoPassoContrato(ct);
          return el('tr', { tabindex: '0', 'data-estado': est === 'urgente' ? 'urgente' : null, 'aria-current': idAberto === c.id ? 'true' : null, on: { click: (e) => { if (!e.target.closest('button, a')) abrir(c); }, keydown: (e) => { if (e.key === 'Enter') abrir(c); } } },
            el('td', { 'data-rotulo': 'Caso' }, el('strong', {}, ...fict(c.apelido)), el('div', { class: 'peq suave', text: nomeBeneficio(c.beneficio) })),
            el('td', { 'data-rotulo': 'Situação' }, selo(t, est)),
            el('td', { 'data-rotulo': 'Modelo', class: 'peq', text: ct.modelo ? nomeModeloContrato(ct.modelo) : '—' }),
            el('td', { 'data-rotulo': 'Documentos', text: ct.envios ? `${ct.assinados}/${ct.envios} assinados` : ct.documentos ? `${ct.documentos} no pacote` : '—' }),
            el('td', { 'data-rotulo': 'Último passo' }, up ? [el('span', { text: dataBR(String(up[1]).slice(0, 10)) }), el('div', { class: 'peq suave', text: up[0] })] : el('span', { class: 'suave', text: '—' })),
            el('td', { 'data-rotulo': 'Ambiente' }, ct.envios ? selo(ct.sandbox ? 'Sandbox' : 'Produção', ct.sandbox ? null : 'assinado') : el('span', { class: 'suave', text: '—' })),
            el('td', { 'data-abrir': '' }, ct.pdf_assinado && MODO_API ? el('button', { type: 'button', slot: 'button', 'data-variante': 'fantasma', 'data-icone': true, 'aria-label': `Baixar o PDF assinado de ${semFict(c.apelido)}`, title: 'Baixar o PDF assinado',
              on: { click: (ev) => { ev.stopPropagation(); baixarPdfAssinado(c, ev.currentTarget); } } }, icone('download'))
              : ct.pdf_assinado ? el('span', { class: 'linha peq', title: 'O PDF assinado está em documentos/07-contrato-e-procuracao/ do caso' }, icone('circle-check')) : null,
              el('button', { type: 'button', slot: 'button', 'data-variante': 'contorno', 'data-tamanho': 'p', on: { click: () => abrir(c) } }, 'Abrir')));
        })))) : vazio(todos.length ? 'Nenhum contrato com esse filtro.' : 'Nenhum contrato ainda.', todos.length ? botao('Limpar os filtros', { on: { click: () => { E.sitContrato = ''; E.modeloContrato = ''; E.periodoContrato = ''; E.ambienteContrato = ''; E.buscaContrato = ''; conteudo(rota()); } } }) : null)];
  }

