  // ---------- Detalhe do atendimento (item 136; LíderHub: gaveta 880 com Eventos · Mensagens, ficha e as saídas no pé) ----------
  /** Abre a gaveta do atendimento por cima da tela atual (fica aberta enquanto a tela de trás se atualiza). */
  /* Item 1 (gavetas, 0.124.0): em telas até 1024 px os dados ficam depois das abas, recolhidos por padrão, com um botão. */
  function colapsavelNaGaveta(folha) {
    const aside = folha?.querySelector('[data-slot="sheet-campos"]');
    if (!aside || aside.querySelector(':scope > [data-slot="sheet-campos-alternar"]')) return;
    const b = el('button', { type: 'button', slot: 'sheet-campos-alternar', 'aria-expanded': 'false' }, el('span', {}, aside.getAttribute('aria-label') || 'Dados'), icone('chevron-down'));
    b.addEventListener('click', () => {
      const recolhido = aside.hasAttribute('data-recolhido');
      aside.toggleAttribute('data-recolhido', !recolhido);
      b.setAttribute('aria-expanded', String(recolhido));
      b.lastElementChild.replaceWith(icone(recolhido ? 'chevron-up' : 'chevron-down'));
    });
    aside.toggleAttribute('data-recolhido', true);
    aside.prepend(b);
  }
  function abrirGavetaWA(id, aba = 'eventos', origem = null) { E.gavetaWA = { id, aba }; E._origemGaveta = origem; conteudo(rota()); }
  function fecharGavetaWA() {
    E.gavetaWA = null;
    document.querySelector('dialog[data-gaveta]')?.remove();
    const o = E._origemGaveta; E._origemGaveta = null;
    (o?.isConnected ? o : document.getElementById('conteudo'))?.focus({ preventScroll: true });
  }
  function mostrarGavetaWA(rolagem) {
    const g = E.gavetaWA;
    const c = g && contato(g.id);
    if (!c) { E.gavetaWA = null; return; }
    const folha = gavetaAtendimento(c, g.aba);
    if (rolagem == null) folha.dataset.entrando = '';
    document.body.append(folha);
    colapsavelNaGaveta(folha);
    folha.showModal();
    if (rolagem != null) folha.querySelector('[data-slot="sheet-principal"]').scrollTop = rolagem;
    else folha._foco.focus({ preventScroll: true });
  }
  function gavetaAtendimento(c, aba) {
    if (!['eventos', 'atendimentos', 'arquivos', 'mensagens'].includes(aba)) aba = 'eventos';
    if ((aba === 'mensagens' || aba === 'arquivos') && !c.mensagens && MODO_API) carregar(`conversa:${c.id}`, urlConversa(c.id), (r) => { c.mensagens = r.mensagens; });
    const arquivos = (c.mensagens || []).filter((m) => m.documento);
    const ev = (relWA().eventos || {})[c.id] || [];
    const ult = (c.resolucoes || []).at(-1);
    const nota = (c.avaliacoes || []).at(-1);
    const titulo = el('h2', { id: 'gaveta-t', tabindex: '-1' }, ...fict(c.nome));
    const situacao = c.estado === 'ia' ? selo('Com a assistente', null, 'bot') : c.estado === 'equipe' ? selo(comQuem(c), donoDe(c) ? 'pendente' : null, 'user-check') : selo(c.urgente ? 'Urgente: esperando uma pessoa' : 'Esperando uma pessoa', c.urgente ? 'urgente' : 'pendente', 'hand');
    const cab = el('header', { slot: 'sheet-cabecalho' },
      avatar(c.nome, { g: true }),
      el('div', { slot: 'sheet-titulo' },
        el('div', { style: 'display:flex;gap:6px;flex-wrap:wrap' }, selo('WhatsApp', null, 'message-circle'), selo(N.FASES_WA[c.fase] || c.fase, null, 'milestone'), situacao,
          ult && c.estado !== 'pessoa' ? selo(`Resolvida · ${nomeFechamento(ult.motivo).toLowerCase()}`, ult.motivo ? 'assinado' : null, 'circle-check') : null),
        titulo,
        el('div', { class: 'peq suave', text: [c.criado_em ? `desde ${dataBR(c.criado_em.slice(0, 10))}` : '', c.ultima ? `última mensagem ${c.ultima}` : '', c.caso ? `caso ${c.caso}` : 'sem caso'].filter(Boolean).join(' · ') })),
      botao('Fechar', { variante: 'fantasma', soIcone: true, icone: 'x', on: { click: fecharGavetaWA } }));
    const trocar = (a) => () => { E.gavetaWA = { ...E.gavetaWA, aba: a }; conteudo(rota()); };
    const abas = el('div', { slot: 'tabs', role: 'tablist', 'aria-label': 'Partes do atendimento' },
      [['eventos', 'Log', ev.length], ['atendimentos', 'Atendimentos', (c.resolucoes || []).length], ['arquivos', 'Arquivos', c.mensagens ? arquivos.length : null], ['mensagens', 'Mensagens', c.mensagens ? c.mensagens.filter((m) => m.tipo !== 'dia' && m.tipo !== 'sistema').length : null]].map(([a, t, n]) =>
        el('button', { type: 'button', role: 'tab', 'aria-selected': String(a === aba), id: `gav-${a}`, 'aria-controls': 'gav-painel', on: { click: trocar(a) } }, t, n ? el('span', {}, ' ', contagem(n)) : null)));
    let corpo;
    if (aba === 'eventos') {
      corpo = ev.length ? el('ol', { slot: 'timeline', 'aria-label': 'Eventos do atendimento' }, [...ev].reverse().map((x) => {
        const [ic, est] = TIPOS_EVENTO[x.tipo] || ['circle-dot', null];
        const detalhe = x.tipo === 'passou' ? `${N.MOTIVOS[x.motivo] || x.motivo || ''}${x.urgente ? ' · urgente' : ''}`
          : x.tipo === 'resolvida' ? `${nomeFechamento(x.motivo)}${x.por ? ` · por ${semFict(x.por)}` : ''}`
            : x.tipo === 'resposta' && x.por ? `por ${semFict(x.por)}` : '';
        return el('li', { slot: 'timeline-item', 'data-estado': x.urgente ? 'urgente' : est },
          el('span', { class: 'peq suave', text: quandoCurtoWA(x.em) }), el('b', { 'aria-hidden': 'true' }),
          el('div', {}, el('div', { class: 'linha' }, icone(ic), el('strong', { text: x.texto })), x.tipo === 'avaliacao' && x.nota ? estrelas(x.nota) : null, detalhe ? el('div', { class: 'peq suave', text: detalhe }) : null));
      })) : el('div', { style: 'padding:16px' }, vazio(MODO_API ? 'Sem eventos registrados para este contato.' : 'A demonstração estática traz eventos só de alguns contatos.'));
    } else if (aba === 'atendimentos') {
      // Item 159 (LíderHub: aba Atendimentos da gaveta): cada vez que alguém resolveu, com a nota e o tempo desde a passagem.
      const res = [...(c.resolucoes || [])].reverse();
      const notas = (c.avaliacoes || []).map((a) => Number(a.nota)).filter((n) => n >= 1);
      const csat = notas.length ? Math.round((100 * notas.filter((n) => n >= 4).length) / notas.length) : null;
      const inicioDe = (r) => [...ev].filter((x) => (x.tipo === 'passou' || x.tipo === 'assumida') && x.em && x.em < r.em).map((x) => x.em).sort().at(-1);
      const duracoes = res.map((r) => { const i = inicioDe(r); return i ? Date.parse(r.em) - Date.parse(i) : null; }).filter((x) => x != null && x >= 0);
      const mediana = duracoes.length ? [...duracoes].sort((a, b) => a - b)[Math.floor(duracoes.length / 2)] : null;
      const tempo = (ms) => (ms < 3_600_000 ? `${Math.max(1, Math.round(ms / 60_000))} min` : ms < DIA_MS ? `${Math.round(ms / 3_600_000)} h` : `${emDias(Math.round(ms / DIA_MS))}`);
      corpo = el('div', { style: 'padding:12px 16px;display:grid;gap:12px' },
        el('div', { slot: 'resumo-atendimentos' },
          el('span', {}, el('strong', { text: String(res.length) }), ` atendimento${res.length === 1 ? '' : 's'} resolvido${res.length === 1 ? '' : 's'}`),
          el('span', {}, 'CSAT ', el('strong', { text: csat == null ? '—' : `${csat}%` }), dica(`Parte das notas que foram 4 ou 5. Base: ${notas.length} avaliaç${notas.length === 1 ? 'ão' : 'ões'} deste contato; com poucas notas, o número diz pouco.`)),
          el('span', {}, 'Tempo ', el('strong', { text: mediana == null ? '—' : tempo(mediana) }), dica('A mediana entre a passagem para uma pessoa e o resolver. Sem passagem registrada antes, o atendimento fica de fora da conta.'))),
        res.length ? el('ol', { slot: 'timeline', 'aria-label': 'Atendimentos resolvidos' }, res.map((r) => {
          const i = inicioDe(r);
          const av = (c.avaliacoes || []).find((a) => a.em && a.em >= r.em);
          return el('li', { slot: 'timeline-item', 'data-estado': r.motivo ? 'assinado' : null },
            el('span', { class: 'peq suave', text: quandoCurtoWA(r.em) }), el('b', { 'aria-hidden': 'true' }),
            el('div', {}, el('div', { class: 'linha' }, icone('circle-check'), el('strong', { text: nomeFechamento(r.motivo) })),
              el('div', { class: 'peq suave', text: [r.por ? `por ${semFict(r.por)}` : '', i ? `levou ${tempo(Date.parse(r.em) - Date.parse(i))}` : '', r.voltou ? 'a pessoa voltou a escrever' : ''].filter(Boolean).join(' · ') }),
              av ? estrelas(av.nota) : null));
        })) : vazio('Nenhum atendimento resolvido ainda.', null, 'cada vez que alguém resolve a conversa, com o motivo, quem resolveu, quanto levou e a nota do cliente.'));
    } else if (aba === 'arquivos') {
      corpo = !c.mensagens ? (MODO_API ? esqueleto('Lendo a conversa…', 3) : el('div', { style: 'padding:16px' }, vazio('Abra a conversa para ver os arquivos.')))
        : arquivos.length ? el('ul', { slot: 'lista-arquivos-wa' }, arquivos.map((m) => el('li', {}, icone(m.documento.tipo === 'PDF' ? 'file-text' : 'image'),
          el('span', { text: m.documento.nome }), el('span', { class: 'peq suave', text: `${m.documento.tipo} · ${m.hora}` }))))
          : el('div', { style: 'padding:16px' }, vazio('Nenhum arquivo nesta conversa.', null, 'o que a pessoa mandou pelo WhatsApp. Depois de organizados, ficam em Documentos do caso, com a origem "WhatsApp".'));
      if (arquivos.length && c.caso) corpo = [corpo, el('p', { class: 'peq suave', style: 'padding:0 16px 12px' }, 'Para juntar ao caso, organize em ', el('a', { href: `#/casos/${encodeURIComponent(c.caso)}/documentos`, on: { click: () => { E.gavetaWA = null; } } }, 'Documentos do caso'), '.')];
    } else {
      corpo = el('div', { slot: 'conversation-thread-messages', role: 'log', 'aria-label': 'Mensagens', 'aria-busy': c.mensagens || !MODO_API ? null : 'true', style: 'padding:12px 16px' },
        c.mensagens ? (c.mensagens.length ? c.mensagens.map((m) => mensagem(m, c)) : el('div', { slot: 'message-log', text: 'Sem mensagens registradas.' })) : MODO_API ? esqueleto('Lendo a conversa…', 5) : el('div', { slot: 'message-log', text: 'Abra a conversa para ler as mensagens.' }));
    }
    // Item 163: cada campo diz de onde vem o dado.
    const DE_ONDE = {
      Fase: 'A fase do contato no funil do WhatsApp; a assistente muda quando avança, e a equipe pode mudar à mão.',
      Com: 'Quem responde agora: a assistente, até alguém assumir; depois, quem assumiu.',
      'Passou porque': 'O motivo que a assistente registrou ao passar para uma pessoa (lista fechada de referencias/whatsapp.md).',
      Caso: 'O caso ligado ao contato. Sem caso, nada da conversa entra numa pasta de cliente.',
      Origem: 'De onde o contato veio, quando o anúncio ou o link trazem essa informação.',
      'Início': 'Quando o contato escreveu pela primeira vez ao número do escritório.',
      'Última mensagem': 'A mais recente, do cliente ou do escritório.',
      Resolvida: 'A última vez que alguém resolveu. Resolver tira da fila; não apaga nada.',
      Motivo: 'O motivo de fechamento escolhido por quem resolveu. Sem motivo, o relatório não sabe por que fechou.',
      'Avaliação': 'A nota de 1 a 5 que a pessoa deu depois de resolvida, quando o escritório pede.',
    };
    const linha = (ic, rotulo, ...valor) => el('div', { slot: 'panel-row' }, el('dt', {}, icone(ic), rotulo, DE_ONDE[rotulo] ? dica(DE_ONDE[rotulo]) : null), el('dd', {}, ...valor));
    const suave = (t) => el('span', { class: 'suave', text: t });
    const k = c.caso ? caso(c.caso) : null;
    const campos = el('aside', { slot: 'sheet-campos', 'aria-label': 'Dados do atendimento' },
      c.estado !== 'ia' ? el('div', { slot: 'sheet-campos-acoes' }, botao('Resolver…', { escrita: true, icone: 'circle-check', on: { click: () => resolverConversa(c) } })) : null,
      el('dl', {},
        linha('milestone', 'Fase', N.FASES_WA[c.fase] || c.fase),
        linha(c.estado === 'ia' ? 'bot' : c.estado === 'equipe' ? 'user-check' : 'hand', 'Com', c.estado === 'ia' ? 'a assistente' : c.estado === 'equipe' ? el('span', { class: 'linha' }, avatar(c.com, { p: true }), semFict(c.com)) : el('span', { 'data-estado': c.urgente ? 'urgente' : 'pendente', text: 'esperando uma pessoa' })),
        c.motivo && c.estado !== 'ia' ? linha('hand', 'Passou porque', N.MOTIVOS[c.motivo] || c.motivo) : null,
        linha('folder-open', 'Caso', k ? el('a', { href: `#/casos/${encodeURIComponent(k.id)}`, on: { click: () => { E.gavetaWA = null; } } }, ...fict(k.apelido)) : suave('sem caso')),
        c.origem ? linha('megaphone', 'Origem', c.origem) : null,
        linha('calendar-plus', 'Início', c.criado_em ? quandoCurtoWA(c.criado_em) : suave('—')),
        linha('clock', 'Última mensagem', c.ultima || suave('—')),
        linha('calendar-check', 'Resolvida', ult ? `${quandoCurtoWA(ult.em)}${ult.por ? ` · ${semFict(ult.por)}` : ''}` : suave('não resolvida')),
        linha('circle-check', 'Motivo', ult ? (ult.motivo ? nomeFechamento(ult.motivo) : el('span', { 'data-estado': 'pendente', text: 'sem motivo' })) : suave('—')),
        linha('star', 'Avaliação', nota ? estrelas(nota.nota) : suave(c.avaliacao_pendente ? 'pedida, sem resposta' : 'sem avaliação'))));
    const rodape = el('footer', { slot: 'sheet-rodape' },
      el('a', { slot: 'button', 'data-variante': 'contorno', href: `#/atendimento/todas/${encodeURIComponent(c.id)}`, on: { click: () => { E.gavetaWA = null; } } }, icone('message-square'), 'Abrir conversa'),
      k ? el('a', { slot: 'button', 'data-variante': 'contorno', href: `#/casos/${encodeURIComponent(k.id)}`, on: { click: () => { E.gavetaWA = null; } } }, icone('folder-open'), 'Ver caso') : null);
    const d = el('dialog', { slot: 'sheet', 'data-gaveta': c.id, 'aria-labelledby': 'gaveta-t' },
      cab,
      el('div', { slot: 'sheet-corpo' }, el('div', { slot: 'sheet-principal' }, abas, el('div', { role: 'tabpanel', id: 'gav-painel', 'aria-labelledby': `gav-${aba}` }, corpo)), campos),
      rodape);
    d.addEventListener('cancel', (e) => { e.preventDefault(); fecharGavetaWA(); });
    d._foco = titulo;
    return d;
  }
