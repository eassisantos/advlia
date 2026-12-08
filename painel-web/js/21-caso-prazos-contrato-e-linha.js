  function prazosReais(k, x) {
    const prazos = x.prazos.filter((p) => !p.cumprido).sort((a, b) => a.vencimento.localeCompare(b.vencimento));
    const agenda = x.agenda.filter((e) => !e.realizado).sort((a, b) => `${a.data}${a.hora}`.localeCompare(`${b.data}${b.hora}`));
    const itens = [
      ...prazos.map((p) => el('li', {}, icone('hourglass'), el('div', {}, el('div', { text: p.descricao }), el('div', { class: 'peq suave', text: [`fatal ${dataBR(p.vencimento)}`, p.interno ? `interno ${dataBR(p.interno)}` : '', p.conferido ? 'conferido' : 'estimado, sem conferência', p.origem].filter(Boolean).join(' · ') })),
        selo(quando(p.vencimento), diasAte(p.vencimento) <= 3 ? 'urgente' : null), acoesDoItem(k, p.item, () => editarPrazo(k, p)))),
      ...agenda.map((e) => el('li', {}, icone('calendar'), el('div', {}, el('div', { text: e.tipo + (e.a_confirmar ? ' (a confirmar)' : '') }), el('div', { class: 'peq suave', text: [dataBR(e.data), e.hora, e.local].filter(Boolean).join(' · ') })), selo(quando(e.data)), acoesDoItem(k, e.item, () => editarCompromisso(k, e)))),
    ];
    if (k.proxima_acao?.descricao) itens.push(el('li', {}, icone(ICONE_TIPO_ACAO[k.proxima_acao.tipo] || 'clock'), el('div', {}, el('div', { text: `Próxima ação${k.proxima_acao.tipo ? ` (${(N.TIPOS_ACAO || {})[k.proxima_acao.tipo]})` : ''}: ${k.proxima_acao.descricao}` }), el('div', { class: 'peq suave', text: semFict(k.proxima_acao.responsavel) })), selo(quando(k.proxima_acao.data), acaoVencida(k) ? 'urgente' : null)));
    const cumpridos = x.prazos.filter((p) => p.cumprido).length;
    if (!itens.length) return [compositorDoCaso(k), vazio(cumpridos ? `Nenhum prazo aberto (${cumpridos} cumprido${cumpridos > 1 ? 's' : ''}).` : 'Nenhum prazo nem compromisso neste caso.', botao('Lançar prazo', { variante: 'primario', icone: 'hourglass', on: { click: () => lancarPrazo(k) } }), 'os prazos lançados no caso, os compromissos da agenda e a próxima ação, do mais próximo ao mais distante.')];
    return [compositorDoCaso(k), el('div', { slot: 'case-grid' }, cartaoCaso('Prazos, compromissos e ações', 'calendar-clock', null, el('ul', { slot: 'lista-linhas' }, itens),
      el('p', { class: 'peq suave', text: `Prazo é estimativa até alguém conferir: feriado local e portaria de suspensão não entram na conta.${cumpridos ? ` ${cumpridos} prazo${cumpridos > 1 ? 's' : ''} já cumprido${cumpridos > 1 ? 's' : ''}.` : ''}` })))];
  }
  function decisoesReais(k, x) {
    const etapas = Object.keys(N.ETAPAS);
    const pos = etapas.indexOf(k.etapa);
    const passou = (e) => x.historico.find((h) => h.de === e);
    return el('div', { slot: 'case-grid' }, Object.entries(N.PORTOES).map(([e, p]) => {
      const i = etapas.indexOf(e);
      const agora = pos === i;
      const dv = e === 'viabilidade' ? x.decisao_viabilidade : null;
      const h = passou(e);
      const feito = dv || (pos > i && h);
      return cartaoCaso(`${p.nome}: ${nomeEtapa(e)}`, 'stamp', agora && k.aprovacao ? 'pendente' : null,
        el('p', { class: 'suave', text: `Quem decide: ${p.o_que}.` }),
        dv ? el('p', {}, selo('Decidido', 'assinado', 'check'), ` ${dv.decisao} · ${dataBR(dv.data)} · ${semFict(dv.por)}`)
          : feito ? el('p', {}, selo('Passou', 'assinado', 'check'), ` em ${dataBR(h.data)}${h.nota ? ` · ${h.nota}` : ''}`)
            : agora && k.aprovacao ? el('a', { slot: 'button', 'data-variante': 'primario', href: `#/aprovacoes/pendentes/${encodeURIComponent(k.aprovacao)}`, style: 'justify-self:start' }, icone('file-pen-line'), 'Ver')
              : agora && k.espera_arquivo ? el('p', {}, selo('Falta preparar', 'pendente', 'file-pen-line'), ` o arquivo da etapa (${k.espera_arquivo.arquivo}) ainda não existe: só depois dele vai para a advogada decidir.`)
              : el('p', { class: 'peq suave', text: pos > i ? 'Etapa pulada ou sem registro.' : 'Ainda não chegou nesta etapa.' }));
    }));
  }
  function contratoDoCaso(k, x) {
    const ct = x?.contrato || (k.assinatura === 'assinado' ? { assinado_em: 'sim' } : null) || {};
    const ap = pendentes().find((a) => a.caso === k.id && a.tipo === 'contrato');
    const envios = ct.assinatura || [];
    const faltam = envios.filter((a) => a.status !== 'signed');
    const situacao = ct.assinado_em ? ['Contrato assinado', 'assinado', 'signature']
      : envios.length ? [faltam.some((a) => a.status === 'refused') ? 'Recusado pelo cliente' : 'Aguardando o cliente assinar', faltam.some((a) => a.status === 'refused') ? 'urgente' : 'pendente', 'clock']
        : ct.pacote_aprovado_em ? ['Pacote aprovado, falta enviar', 'novo', 'stamp']
          : ap ? ['Pacote pronto, aguarda a advogada', 'pendente', 'stamp'] : ['Sem pacote de contratação', null, 'circle-dashed'];
    // No servidor, gerar e ver a prévia rodam pelo painel; enviar e atualizar (ZapSign, com chave) ficam no terminal.
    const rodaLinha = (rot, rotulo, ic, fn, opts = {}) => el('div', { slot: 'settings-row' }, el('div', { slot: 'settings-row-rotulo' }, icone(ic), rot), el('div', { slot: 'settings-row-valor', class: 'suave', text: opts.texto || 'pelo painel' }),
      el('div', { slot: 'settings-row-controle' }, botao(rotulo, { variante: opts.variante || 'contorno', icone: ic, escrita: true, advogada: Boolean(opts.advogada), on: { click: fn } })));
    const cmd = (rot, c, motivo = 'pelo terminal') => el('div', { slot: 'settings-row' }, el('div', { slot: 'settings-row-rotulo' }, icone('hash'), rot), el('div', { slot: 'settings-row-valor', class: 'suave', text: motivo }),
      el('div', { slot: 'settings-row-comando', 'data-sempre': '' }, el('code', { text: c }), el('button', { type: 'button', 'aria-label': `Copiar o comando: ${c}`, title: 'Copiar o comando', on: { click: () => copiar(c, CMD_COPIADO) } }, icone('copy'))));
    const pasta = `casos/${k.id}`;
    const hist = [
      ct.pacote_aprovado_em ? { d: ct.pacote_aprovado_em, t: `Pacote aprovado por ${semFict(ct.pacote_aprovado_por)}`, sub: ct.pacote_hash ? 'versão exata registrada' : '', ic: 'stamp' } : null,
      ...[...new Set(envios.map((a) => a.criado_em))].filter(Boolean).map((d) => ({ d, t: `Enviado ao ZapSign${envios.some((a) => a.sandbox) ? ' (modo de teste, sem validade jurídica)' : ''}`, sub: plural(envios.filter((a) => a.criado_em === d).length, 'documento'), ic: 'send' })),
      ct.assinado_em && ct.assinado_em !== 'sim' ? { d: ct.assinado_em, t: 'Assinado', sub: ct.meio_assinatura || '', ic: 'signature' } : null,
    ].filter(Boolean).sort((a, b) => b.d.localeCompare(a.d));
    const folha = el('section', { slot: 'contrato-folha', 'aria-label': 'Texto do contrato' },
      ...folhaContrato(k, () => { if (rota()[0] === 'casos' && rota()[2] === 'contrato') conteudo(rota()); },
        ct.pacote_documentos?.length ? 'O modelo de hoje com o cadastro do caso. O texto que vale é o do pacote aprovado, na pasta do caso.' : 'Como o contrato sai com o cadastro de hoje.'));
    return el('div', { slot: 'case-grid', 'data-contrato': true },
      cartaoCaso('Situação', situacao[2], situacao[1],
        el('p', {}, selo(situacao[0], situacao[1], situacao[2])),
        ap ? el('a', { slot: 'button', 'data-variante': 'primario', href: `#/aprovacoes/pendentes/${encodeURIComponent(ap.id)}`, style: 'justify-self:start' }, icone('file-pen-line'), 'Ver o pacote e decidir') : null,
        !ap && !ct.pacote_aprovado_em && !ct.assinado_em ? botao('Gerar o pacote de contratação…', { icone: 'files', on: { click: () => gerarPacote(k) } }) : null,
        ct.pacote_aprovado_em && !envios.length && !ct.assinado_em ? botao('Enviar para assinatura…', { variante: 'primario', escrita: true, advogada: true, icone: 'send', on: { click: () => enviarAssinaturaModal(k) } }) : null,
        !x && MODO_API ? el('p', { class: 'peq suave', text: 'Lendo o caso…' }) : null),
      folha,
      envios.length ? cartaoCaso('Quem falta assinar', 'users', faltam.length ? 'pendente' : null,
        el('ul', { slot: 'lista-linhas' }, envios.map((a) => {
          const [t, est, ic] = STATUS_ZAPSIGN[a.status] || [a.status || 'sem status', null, 'circle-dashed'];
          return el('li', {}, icone('file-text'), el('div', {}, el('div', { text: a.documento.replace(/\.md$/, '').replace(/-/g, ' ') }),
            el('div', { class: 'peq suave', text: [`enviado ${dataBR(a.criado_em)}`, a.assinado_em ? `assinado ${dataBR(a.assinado_em)}` : '', a.sandbox ? 'teste' : 'produção', a.arquivo_assinado ? 'PDF assinado na pasta' : ''].filter(Boolean).join(' · ') })), selo(t, est, ic));
        })),
        MODO_API ? botao('Atualizar status e baixar PDF', { variante: 'contorno', escrita: true, icone: 'refresh-cw', on: { click: () => fazer(`adv assinatura status --caso ${pasta} --baixar`, { acao: 'assinatura_status', caso: k.id }) } }) : null,
        el('p', { class: 'peq suave', text: 'Quem assina é o cliente (e a advogada, quando o modelo pede). Use "Atualizar status" para conferir a assinatura e baixar o PDF assinado.' })) : null,
      ct.pacote_documentos?.length ? cartaoCaso('Documentos do pacote', 'files', null,
        el('ul', { slot: 'lista-linhas' }, ct.pacote_documentos.map((d) => el('li', {}, icone('file-text'), el('div', { text: d.replace(/\.md$/, '').replace(/-/g, ' ') })))),
        ct.pacote_hash ? el('p', {}, comDica(el('span', { slot: 'hash', title: ct.pacote_hash, text: `Pacote: SHA-256 ${curtoHash(ct.pacote_hash)}` }), DICA_HASH)) : null) : null,
      hist.length ? cartaoCaso('Histórico', 'timeline', null, el('ol', { slot: 'timeline' }, hist.map((h) => el('li', { slot: 'timeline-item' }, el('span', { class: 'peq suave', text: dataBR(h.d) }), el('b', { 'aria-hidden': 'true' }),
        el('div', {}, el('div', { class: 'linha' }, icone(h.ic), h.t), h.sub ? el('div', { class: 'peq suave', text: h.sub }) : null))))) : null,
      cartaoCaso(MODO_API ? 'Rodar' : 'Pelo terminal', MODO_API ? 'play' : 'lock', null,
        ((linhas) => (linhas.length ? el('div', { slot: 'settings-section-content' }, linhas) : el('p', { class: 'peq suave', text: 'Nada a rodar agora: o pacote espera a decisão da advogada nas Aprovações.' })))([
          !ct.pacote_aprovado_em && !ap ? (MODO_API ? rodaLinha('Gerar o pacote', 'Gerar…', 'file-plus', () => gerarPacote(k)) : cmd('Gerar o pacote', `adv peca contratacao --caso ${pasta}`)) : null,
          ct.pacote_aprovado_em && !envios.length ? (MODO_API ? rodaLinha('Ver o que sairia', 'Ver a prévia', 'eye', () => previaAssinatura(k)) : cmd('Ver o que sairia', `adv assinatura preparar --caso ${pasta}`)) : null,
          ct.pacote_aprovado_em && !envios.length ? (MODO_API ? rodaLinha('Enviar ao ZapSign', 'Enviar…', 'send', () => enviarAssinaturaModal(k), { advogada: true, texto: 'só a advogada' }) : cmd('Enviar (advogada)', `adv assinatura enviar --caso ${pasta} --confirmar`, 'pelo terminal')) : null,
          envios.length ? (MODO_API ? rodaLinha('Atualizar o status', 'Atualizar', 'refresh-cw', () => fazer(`adv assinatura status --caso ${pasta} --baixar`, { acao: 'assinatura_status', caso: k.id })) : cmd('Atualizar o status', `adv assinatura status --caso ${pasta} --baixar`, 'pelo terminal')) : null].filter(Boolean)),
        el('p', { class: 'peq suave', text: 'O envio faz o ZapSign mandar o link ao cliente: exige confirmação da advogada. Começa no modo de teste, sem validade jurídica, até o escritório trocar para produção.' })));
  }
  function enviarAssinaturaModal(k) {
    const conf = el('input', { type: 'checkbox', required: true });
    const prod = el('input', { type: 'checkbox' });
    dialogo({
      titulo: 'Enviar pacote para assinatura (ZapSign)',
      descricao: 'O ZapSign enviará os links de assinatura ao cliente (WhatsApp ou e-mail) e à advogada. Requer ZAPSIGN_API_TOKEN configurado.',
      campos: [fichasDeCasos([k]),
        el('label', { class: 'linha' }, conf, 'Confirmo o envio do pacote aprovado para assinatura no ZapSign'),
        el('label', { class: 'linha peq suave' }, prod, 'Enviar em produção, com validade jurídica (desmarcado, segue o ambiente do escritório)')],
      confirmar: 'Enviar ao ZapSign',
      comando: () => `adv assinatura enviar --caso casos/${k.id} --confirmar${prod.checked ? ' --producao' : ''}`,
      pedido: () => ({ acao: 'assinatura_enviar', caso: k.id, confirmar: conf.checked, producao: prod.checked }),
    });
  }
  /** Prévia do que iria ao ZapSign: documentos, quantas pessoas assinam e avisos (sem nomes; nada é enviado). */
  async function previaAssinatura(k) {
    let r;
    try { r = await fazer(`adv assinatura preparar --caso casos/${k.id}`, { acao: 'assinatura_preparar', caso: k.id }); } catch { return; }
    if (!r) return;
    const x = r.resultado || {};
    const d = el('dialog', { slot: 'dialog', 'aria-labelledby': 'dlg-t' }, el('form', { method: 'dialog' },
      el('div', { slot: 'dialog-corpo' }, el('h2', { id: 'dlg-t', text: 'O que iria para assinatura' }), el('p', { class: 'suave', text: `${semFict(k.apelido)}. Nada foi enviado: o envio é da advogada, no terminal.` }),
        el('ul', { slot: 'lista-linhas' }, (x.documentos || []).map((doc) => el('li', {}, icone('file-text'), el('div', {}, el('strong', { text: doc.nome }), el('div', { class: 'peq suave', text: `${doc.assinantes} pessoa${doc.assinantes === 1 ? '' : 's'} assina${doc.assinantes === 1 ? '' : 'm'}` }))))),
        ...(x.avisos || []).map((a) => el('p', { class: 'peq linha', 'data-estado': 'pendente' }, icone('triangle-exclamation-point'), a))),
      el('div', { slot: 'dialog-pe' }, el('button', { slot: 'button', 'data-variante': 'primario', type: 'submit' }, 'Fechar'))));
    d.addEventListener('close', () => d.remove());
    document.body.append(d); d.showModal();
  }
  /** "Gerar o pacote de contratação" (item 65): no servidor gera pela ação contratacao_gerar; no protótipo, o comando. */
  function gerarPacote(k) {
    const jud = el('input', { type: 'checkbox', checked: k.fase === 'judicial' });
    const data = el('input', { type: 'date', 'aria-label': 'Data', value: HOJE });
    dialogoComando({ titulo: 'Gerar o pacote de contratação', descricao: `${semFict(k.apelido)}: contrato, procuração do INSS, hipossuficiência e termo LGPD${k.fase === 'judicial' ? ', e a procuração judicial' : ''}.`,
      campos: [el('label', { slot: 'checkbox-rotulo' }, jud, 'Incluir a procuração judicial'), campo('Data do pacote', data)],
      montar: () => ['adv peca contratacao', `--caso casos/${k.id}`, jud.checked ? '--judicial' : '', data.value && data.value !== HOJE ? `--data ${data.value}` : ''].filter(Boolean).join(' '),
      aviso: 'Depois, o pacote aparece nas Aprovações para a advogada ler e aprovar. Lacunas ficam marcadas.',
      rodar: { rotulo: 'Gerar o pacote', icone: 'file-plus', pedido: () => ({ acao: 'contratacao_gerar', caso: k.id, ...(jud.checked ? { judicial: true } : {}), ...(data.value && data.value !== HOJE ? { data: data.value } : {}) }) } });
  }
  function linhaReal(k, x) {
    const itens = [
      ...x.historico.map((h) => ({ data: h.data, tipo: 'etapa', ic: 'kanban', t: `Passou de ${nomeEtapa(h.de).toLowerCase()} para ${nomeEtapa(h.para).toLowerCase()}`, sub: h.nota })),
      ...x.anotacoes.map((a) => ({ data: a.data, tipo: ['prazo', 'agenda'].includes(a.tipo) ? 'prazo' : ['intimacao', 'movimento', 'aviso'].includes(a.tipo) ? 'vigia' : 'nota', ic: { prazo: 'hourglass', agenda: 'calendar', intimacao: 'scale', movimento: 'gavel', aviso: 'bell', documento: 'file-plus' }[a.tipo] || 'sticky-note', t: a.texto, sub: [a.tipo !== 'nota' ? a.tipo : '', semFict(a.por)].filter(Boolean).join(' · '), acoes: acoesDoItem(k, a.item, () => editarAnotacao(k, a)) })),
      // Lote B: edições, exclusões e restaurações (historico.jsonl do caso), com de e para.
      ...(x.edicoes || []).map((h) => ({ data: h.em, tipo: 'edicao', ic: { editar: 'pencil', campo: 'pencil', excluir: 'trash', restaurar: 'undo-2', renomear: 'pencil', mover: 'folder-open', apagar: 'trash' }[h.acao] || 'pencil',
        t: `${ACAO_HISTORICO[h.acao] || h.acao}: ${h.alvo}${h.campo ? ` · ${h.campo}` : ''}`, sub: [h.de !== undefined && h.para !== undefined ? `de “${resumoValor(h.de)}” para “${resumoValor(h.para)}”` : h.para !== undefined ? resumoValor(h.para) : '', h.motivo, semFict(h.por)].filter(Boolean).join(' · ') })),
      ...(x.criado_em ? [{ data: x.criado_em, tipo: 'etapa', ic: 'folder-open', t: 'Caso aberto', sub: '' }] : []),
    ].sort((a, b) => String(b.data).localeCompare(String(a.data)));
    if (!itens.length) return vazio('Sem histórico registrado.');
    const f = E.tipoLinha || '';
    const vis = itens.filter((i) => !f || i.tipo === f);
    return el('div', { style: 'padding:12px 16px;display:grid;grid-template-columns:minmax(0,1fr);gap:10px' },
      el('div', { slot: 'toggle-group', 'data-quebra': true, role: 'group', 'aria-label': 'Filtrar a linha do tempo' }, TIPOS_LINHA.map(([v, t]) => { const n = v ? itens.filter((i) => i.tipo === v).length : itens.length;
        return el('button', { type: 'button', 'aria-pressed': String(f === v), disabled: !n, on: { click: () => { E.tipoLinha = v; conteudo(rota()); } } }, t, ' ', contagem(n)); })),
      el('ol', { slot: 'timeline', 'aria-label': 'Linha do tempo' }, vis.map((i) => el('li', { slot: 'timeline-item' }, el('span', { class: 'peq suave', text: dataBR(i.data) }), el('b', { 'aria-hidden': 'true' }),
        el('div', {}, el('div', { class: 'linha' }, icone(i.ic), el('span', { text: i.t }), i.acoes || null), i.sub ? el('div', { class: 'peq suave', text: i.sub }) : null)))));
  }
  function casoDocumentos(k) {
    const base = [['Documento de identidade', 'documento', '18/11'], ['CNIS', 'documento', '20/11'], ['Comprovante de residência', 'documento', '20/11']];
    if (['contratacao', 'contato', 'triagem', 'viabilidade'].includes(k.etapa)) base.length = 1;
    if (k.assinatura === 'assinado') base.push(['Contrato de honorários (assinado)', 'contrato', '24/11']);
    const novos = Array.from({ length: k.documento_novo || 0 }, (_, i) => [i ? 'Conta de luz' : 'CNIS atualizado', 'novo', 'hoje']);
    const linhas = [...novos, ...base].map(([n, t, d]) => el('li', {}, icone(t === 'contrato' ? 'signature' : 'file-text'), el('div', {}, el('div', { text: n }), el('div', { class: 'peq suave', text: `recebido ${d}` })),
      t === 'novo' ? selo('Novo', 'novo', 'file-plus') : t === 'contrato' ? selo('Assinado', 'assinado', 'check') : null));
    const faltas = (k.documentos_pendentes || []).map((n) => el('li', {}, icone('circle-dashed'), el('div', {}, el('div', { text: n }), el('div', { class: 'peq suave', text: 'pedido ao cliente' })), selo('Falta')));
    return el('div', { slot: 'case-grid' },
      cartaoCaso('Na pasta do caso', 'folder-open', null, el('ul', { slot: 'lista-linhas' }, linhas), el('p', { class: 'peq suave', text: MODO_API ? 'Os arquivos ficam guardados só na pasta do caso (acesso protegido pela sessão).' : 'No servidor, envie, abra ou baixe cada arquivo diretamente pela pasta do caso.' })),
      cartaoCaso('Faltam', 'files', null, faltas.length ? el('ul', { slot: 'lista-linhas' }, faltas) : el('p', { class: 'suave', text: 'Nada pendente.' }),
        k.documento_novo ? botao('Organizar os novos', { escrita: true, icone: 'files', on: { click: () => fazer('adv organizar', { acao: 'organizar' }) } }) : null));
  }
  function casoPrazos(k) {
    const itens = [];
    if (k.prazo) itens.push(el('li', {}, icone('hourglass'), el('div', {}, el('div', { text: k.prazo.descricao }), el('div', { class: 'peq suave', text: `${curta(k.prazo.data)} · ${k.prazo.conferido ? 'conferido' : 'estimado, sem conferência'}` })), selo(quando(k.prazo.data), k.prazo.nivel === 'urgente' ? 'urgente' : null)));
    if (k.agenda) itens.push(el('li', {}, icone('calendar'), el('div', {}, el('div', { text: k.agenda.tipo }), el('div', { class: 'peq suave', text: curta(k.agenda.data) })), selo(quando(k.agenda.data))));
    if (k.proxima_acao?.descricao) itens.push(el('li', {}, icone(ICONE_TIPO_ACAO[k.proxima_acao.tipo] || 'clock'), el('div', {}, el('div', { text: `Próxima ação${k.proxima_acao.tipo ? ` (${(N.TIPOS_ACAO || {})[k.proxima_acao.tipo]})` : ''}: ${k.proxima_acao.descricao}` }), el('div', { class: 'peq suave', text: semFict(k.proxima_acao.responsavel) })), selo(quando(k.proxima_acao.data), acaoVencida(k) ? 'urgente' : null)));
    if (!itens.length) return [compositorDoCaso(k), vazio('Nenhum prazo nem compromisso neste caso.', pedirALia(`Quais prazos, compromissos e próxima ação o caso @${semFict(k.apelido).replace(/\s+/g, '-')} deveria ter agora?`, el('div', { class: 'linha' }, botao('Lançar prazo', { variante: 'contorno', icone: 'hourglass', on: { click: () => lancarPrazo(k) } }), botao('Remarcar ação', { escrita: true, icone: 'calendar', on: { click: () => remarcar([k]) } }))), 'os prazos lançados no caso, os compromissos da agenda e a próxima ação, do mais próximo ao mais distante.')];
    return [compositorDoCaso(k), el('div', { slot: 'case-grid' }, cartaoCaso('Prazos, compromissos e ações', 'calendar-clock', null, el('ul', { slot: 'lista-linhas' }, itens),
      el('p', { class: 'peq suave', text: 'Prazo é estimativa até alguém conferir: feriado local e portaria de suspensão não entram na conta.' })))];
  }
  function casoDecisoes(k) {
    const etapas = Object.keys(N.ETAPAS);
    const pos = etapas.indexOf(k.etapa);
    return el('div', { slot: 'case-grid' }, Object.entries(N.PORTOES).map(([e, p]) => {
      const i = etapas.indexOf(e);
      const feito = pos > i;
      const agora = pos === i;
      return cartaoCaso(`${p.nome}: ${nomeEtapa(e)}`, 'stamp', agora && k.aprovacao ? 'pendente' : null,
        el('p', { class: 'suave', text: `Quem decide: ${p.o_que}.` }),
        feito ? el('p', {}, selo('Decidido', 'assinado', 'check'), ` ${e === 'viabilidade' ? 'aceitar · ' : ''}por ${semFict(k.responsavel) || 'advogada'}`)
          : agora ? el('a', { slot: 'button', 'data-variante': 'primario', href: `#/aprovacoes/pendentes/${k.aprovacao}`, style: 'justify-self:start' }, icone('file-pen-line'), 'Ver e decidir')
            : el('p', { class: 'peq suave', text: 'Ainda não chegou nesta etapa.' }));
    }));
  }
  function casoLinha(k) {
    const etapas = Object.keys(N.ETAPAS);
    const pos = etapas.indexOf(k.etapa);
    const itens = [];
    for (let i = pos; i >= 0; i--) {
      const d = new Date(Date.parse(`${HOJE}T12:00:00Z`) - ((pos - i) * 4 + (k.parado_dias || 0)) * 86_400_000).toISOString().slice(0, 10);
      itens.push(el('li', { slot: 'timeline-item' }, el('span', { class: 'peq suave', text: curta(d) }), el('b', { 'aria-hidden': 'true' }),
        el('div', {}, el('div', { text: i === 0 ? 'Caso aberto (contato)' : `Passou para ${nomeEtapa(etapas[i]).toLowerCase()}` }), N.PORTOES[etapas[i - 1]] ? el('div', { class: 'peq suave', text: `${N.PORTOES[etapas[i - 1]].nome} decidido pela advogada` }) : null)));
    }
    return el('ol', { slot: 'timeline', 'aria-label': 'Linha do tempo' }, el('li', { slot: 'timeline-item' }, el('span', { class: 'peq suave', text: 'fase 1' }), el('b', { 'aria-hidden': 'true' }), el('div', { class: 'suave', text: 'Datas de exemplo; na fase 1 vêm do histórico do caso.json.' })), itens);
  }

