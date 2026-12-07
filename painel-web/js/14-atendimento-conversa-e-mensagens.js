  function conversa(c) {
    const situacao = c.estado === 'ia' ? selo('Com a assistente', null, 'bot') : c.estado === 'equipe' ? selo(comQuem(c), donoDe(c) ? 'pendente' : null, 'user-check') : selo(c.urgente ? 'Urgente: esperando uma pessoa' : 'Esperando uma pessoa', c.urgente ? 'urgente' : 'pendente', 'hand');
    const acoes = donoDe(c) ? [botaoTomar(c)]
      : c.estado === 'equipe'
      ? [botao('Devolver à assistente', { escrita: true, icone: 'undo-2', on: { click: whats(c, 'devolver') } }),
        botao('Resolver', { escrita: true, icone: 'circle-check', on: { click: () => resolverConversa(c) } })]
      // Sem ninguém na conversa, o único "Assumir" fica no lugar de escrever (compositor), não repetido aqui.
      : [];
    const cab = el('header', { slot: 'conversation-thread-header' },
      el('a', { slot: 'voltar', class: '', href: `#/atendimento/${E.filtroWA}`, 'aria-label': 'Voltar à lista', 'data-variante': 'fantasma', 'data-icone': true, style: 'min-height:var(--alvo);width:var(--alvo);align-items:center;justify-content:center' }, icone('chevron-left')),
      el('button', { slot: 'button', type: 'button', 'data-variante': 'fantasma', 'data-icone': true, 'data-alternar-lista-wa': true,
        'aria-label': E.listaWAOculta ? 'Mostrar lista de conversas' : 'Ocultar lista de conversas',
        title: E.listaWAOculta ? 'Mostrar conversas' : 'Ocultar conversas',
        'aria-pressed': String(Boolean(E.listaWAOculta)),
        on: { click: () => { E.listaWAOculta = !E.listaWAOculta; try { E.listaWAOculta ? localStorage.setItem('adv-inbox-lista-oculta', '1') : localStorage.removeItem('adv-inbox-lista-oculta'); } catch {} conteudo(rota()); } } },
        icone(E.listaWAOculta ? 'panel-left-open' : 'panel-left-close')),
      avatar(c.nome), el('h2', {}, ...fict(c.nome)), selo(N.FASES_WA[c.fase] || c.fase), situacao,
      el('span', { class: 'espaco' }),
      (() => {
        const k = c.caso ? caso(c.caso) : null;
        if (!k) return null;
        const portao = Boolean(N.PORTOES[k.etapa]);
        const apCaso = k.aprovacao ? pendentes().find((a) => a.id === k.aprovacao) : null;
        return [
          el('a', { slot: 'button', 'data-variante': 'contorno', 'data-compacto': true, href: `#/casos/${encodeURIComponent(k.id)}`, title: `Abrir caso: ${semFict(k.apelido)}` }, icone('folder-open'), el('span', { class: 'rotulo-largo' }, semFict(k.apelido))),
          k.etapa !== 'encerrado' ? el('button', { slot: 'button', type: 'button', 'data-variante': 'contorno', 'data-compacto': true, 'data-estado': portao ? 'pendente' : null,
            title: apCaso ? `Aguarda decisão no portão: ${nomeEtapa(k.etapa)}` : `Etapa atual do caso: ${nomeEtapa(k.etapa)} (clique para mover)`,
            on: { click: () => (apCaso ? ir(`aprovacoes/pendentes/${encodeURIComponent(apCaso.id)}`) : moverCaso(k)) } },
            icone(portao ? 'stamp' : 'kanban'), el('span', { class: 'rotulo-largo' }, `${nomeEtapa(k.etapa)}${portao ? ' · portão' : ''}`)) : null,
        ];
      })(),
      el('button', { slot: 'button', type: 'button', 'data-variante': 'fantasma', 'data-icone': true, 'aria-label': 'Buscar nesta conversa', title: 'Buscar nesta conversa', 'aria-pressed': String(Boolean(E.buscaNaConversa)), on: { click: () => { E.buscaNaConversa = E.buscaNaConversa ? null : { q: '' }; conteudo(rota()); setTimeout(() => document.querySelector('[data-slot="busca-conversa"] input')?.focus()); } } }, icone('search')),
      ...acoes,
      el('button', { slot: 'button', type: 'button', 'data-variante': 'fantasma', 'data-icone': true, 'aria-label': 'Detalhes do atendimento', title: 'Detalhes do atendimento (eventos e ficha)', 'aria-haspopup': 'dialog', on: { click: (e) => abrirGavetaWA(c.id, 'eventos', e.currentTarget) } }, icone('ticket')),
      el('button', { slot: 'button', type: 'button', 'data-variante': 'fantasma', 'data-icone': true, 'data-botao-painel': true, 'aria-label': 'Resumo do caso', title: 'Resumo do caso',
        'aria-pressed': String(window.innerWidth <= 1280 ? E.painelAberto : !E.painelWAOculto),
        on: { click: () => {
          if (window.innerWidth <= 1280) { E.painelAberto = !E.painelAberto; }
          else { E.painelWAOculto = !E.painelWAOculto; try { E.painelWAOculto ? localStorage.setItem('adv-inbox-painel-oculto', '1') : localStorage.removeItem('adv-inbox-painel-oculto'); } catch {} }
          conteudo(rota());
        } } }, icone('panel-right')));
    // Celular (item 289): o cabeçalho fica numa linha (voltar, avatar, nome, fase); a situação, o caso, a etapa, a busca,
    // as ações e os painéis vão para o [⋯], que aciona os mesmos botões.
    const doMenu = [situacao, ...cab.querySelectorAll(':scope > [data-slot="button"]:not([data-alternar-lista-wa])')].filter(Boolean);
    doMenu.forEach((x) => x.setAttribute('data-menu-celular', ''));
    cab.append(el('button', { slot: 'button', type: 'button', class: 'so-celular', 'data-variante': 'fantasma', 'data-icone': true, 'aria-label': 'Mais ações da conversa', title: 'Mais ações', 'aria-haspopup': 'menu',
      on: { click: (e) => popoverEm(e.currentTarget, 'conversa-celular', 'Mais ações da conversa', (_r, fechar) => [
        el('div', { slot: 'menu-cabecalho' }, situacao.cloneNode(true)),
        ...doMenu.filter((x) => x !== situacao && x.matches('a, button')).map((x) => {
          const rot = x.getAttribute('aria-label') || x.title || x.textContent.trim();
          const ic = x.querySelector('.ic, svg')?.cloneNode(true);
          return el('button', { type: 'button', slot: 'menu-item', disabled: x.disabled || null, 'aria-pressed': x.getAttribute('aria-pressed'), on: { click: () => { fechar(); x.click(); } } }, ic, rot.replace(/^Abrir caso: /, 'Abrir o caso: '));
        }),
      ], 260) } }, icone('ellipsis')));
    if (!c.mensagens) carregar(`conversa:${c.id}`, urlConversa(c.id), (r) => { c.mensagens = r.mensagens; });
    const msgs = el('div', { slot: 'conversation-thread-messages', role: 'log', 'aria-label': 'Mensagens', 'aria-busy': c.mensagens ? null : 'true' },
      c.mensagens ? (c.mensagens.length || c.notas?.length ? comNotas(c.mensagens, c.notas).map((m, i, l) => mensagem(m, c, posicaoNoGrupo(l, i))) : el('div', { slot: 'message-log', text: 'Sem mensagens registradas.' })) : esqueleto('Lendo a conversa…', 5));
    const comp = compositor(c);
    // Busca dentro da conversa (item 51): destaca os trechos e vai de um a outro.
    let barraBusca = null;
    if (E.buscaNaConversa) {
      const info = el('span', { class: 'peq suave' });
      let atual = -1;
      const destacar = (q) => {
        for (const mk of msgs.querySelectorAll('mark[data-slot="achado"]')) mk.replaceWith(document.createTextNode(mk.textContent));
        msgs.normalize();
        if (q.length < 2) { info.textContent = ''; return []; }
        const achados = [];
        const andar = document.createTreeWalker(msgs, NodeFilter.SHOW_TEXT);
        const nos = []; while (andar.nextNode()) nos.push(andar.currentNode);
        for (const n of nos) {
          const t = n.textContent; const low = t.toLowerCase(); let i = low.indexOf(q); if (i < 0) continue;
          const frag = document.createDocumentFragment(); let pos = 0;
          while (i >= 0) { frag.append(t.slice(pos, i)); const mk = el('mark', { slot: 'achado', text: t.slice(i, i + q.length) }); frag.append(mk); achados.push(mk); pos = i + q.length; i = low.indexOf(q, pos); }
          frag.append(t.slice(pos)); n.replaceWith(frag);
        }
        info.textContent = achados.length ? `${achados.length} achado${achados.length > 1 ? 's' : ''}` : 'nada';
        return achados;
      };
      let achados = [];
      const ir2 = (d) => { if (!achados.length) return; achados[atual]?.removeAttribute('data-atual'); atual = (atual + d + achados.length) % achados.length; achados[atual].dataset.atual = ''; achados[atual].scrollIntoView({ block: 'center' }); info.textContent = `${atual + 1} de ${achados.length}`; };
      const inp = el('input', { type: 'search', placeholder: 'Buscar nas mensagens', 'aria-label': 'Buscar nas mensagens desta conversa', value: E.buscaNaConversa.q,
        on: { input: (e) => { E.buscaNaConversa.q = e.target.value; achados = destacar(e.target.value.trim().toLowerCase()); atual = -1; ir2(1); }, keydown: (e) => { if (e.key === 'Enter') { e.preventDefault(); ir2(e.shiftKey ? -1 : 1); } if (e.key === 'Escape') { E.buscaNaConversa = null; conteudo(rota()); } } } });
      barraBusca = el('div', { slot: 'busca-conversa' }, el('label', { slot: 'conversation-busca', style: 'margin:0;flex:1' }, icone('search'), inp), info,
        botao('Anterior', { variante: 'fantasma', soIcone: true, icone: 'chevron-up', on: { click: () => ir2(-1) } }), botao('Próximo', { variante: 'fantasma', soIcone: true, icone: 'chevron-down', on: { click: () => ir2(1) } }),
        botao('Fechar a busca', { variante: 'fantasma', soIcone: true, icone: 'x', on: { click: () => { E.buscaNaConversa = null; conteudo(rota()); } } }));
      if (E.buscaNaConversa.q) requestAnimationFrame(() => { achados = destacar(E.buscaNaConversa.q.trim().toLowerCase()); ir2(1); });
    }
    const sombra = E.sombraWA ? el('div', { slot: 'aviso-sombra', role: 'status' }, icone('eye-off'), el('span', { text: 'Modo sombra: você está vendo sem marcar como lida.' }),
      el('button', { type: 'button', slot: 'link', on: { click: () => { E.sombraWA = false; marcarLida(c); conteudo(rota()); } } }, 'Desligar e marcar como lida')) : null;
    // Item 245: a conversa abre na última mensagem; quem rolou para cima continua onde estava quando a tela relê (30 s),
    // e [Ir para a última] diz quantas chegaram desde então.
    const total = c.mensagens?.length || 0;
    const antes = E.rolagemWA?.contato === c.id ? E.rolagemWA : null;
    const ir = el('button', { type: 'button', slot: 'ir-para-ultima', hidden: true, on: { click: () => { msgs.scrollTo({ top: msgs.scrollHeight, behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' }); } } },
      icone('arrow-down'), el('span', { text: 'Ir para a última' }));
    const atualizarIr = () => {
      const dist = msgs.scrollHeight - msgs.clientHeight - msgs.scrollTop;
      const longe = dist > 160;
      const vistas = longe ? (E.rolagemWA?.contato === c.id ? E.rolagemWA.vistas : total) : total;
      E.rolagemWA = { contato: c.id, dist: longe ? dist : 0, vistas };
      const novas = Math.max(0, total - vistas);
      ir.hidden = !longe;
      ir.lastChild.textContent = novas ? `${novas} nova${novas > 1 ? 's' : ''}` : 'Ir para a última';
      ir.setAttribute('aria-label', novas ? `Ir para a última mensagem (${novas} nova${novas > 1 ? 's' : ''})` : 'Ir para a última mensagem');
    };
    msgs.addEventListener('scroll', atualizarIr, { passive: true });
    const corpo = el('div', { slot: 'conversation-thread-corpo' }, msgs, ir);
    const t = el('section', { slot: 'conversation-thread', 'aria-label': `Conversa com ${semFict(c.nome)}` }, cab, sombra, barraBusca, corpo, comp);
    requestAnimationFrame(() => {
      if (antes?.dist && total) { msgs.scrollTop = msgs.scrollHeight - msgs.clientHeight - antes.dist; E.rolagemWA = { ...antes }; } else { msgs.scrollTop = msgs.scrollHeight; E.rolagemWA = { contato: c.id, dist: 0, vistas: total }; }
      atualizarIr();
    });
    return t;
  }
  const whats = (c, sub) => () => fazer(`adv whatsapp ${sub} --contato ${c.id} --por "${D.usuario.nome}"`, { acao: 'whatsapp', sub, contato: c.id }).catch(() => {});
  const assumir = (c) => whats(c, 'assumir');
  /**
   * Dono da conversa (05/12/2026): assumida por outra pessoa, só ela responde, devolve e resolve; a advogada pode tomar.
   * Devolve o nome de quem está com a conversa quando não é você (vazio se é sua, se ninguém assumiu ou se é antiga).
   */
  const donoDe = (c) => (c.estado === 'equipe' && c.com_dono && semFict(c.com) !== semFict(D.usuario?.nome || '') ? c.com : '');
  function tomarConversa(c) {
    dialogo({ titulo: 'Tomar a conversa?', perigo: false, campos: [], confirmar: 'Tomar a conversa',
      descricao: `Está com ${semFict(c.com)}${desdeDe(c) ? ` desde ${desdeDe(c)}` : ''}. Depois de tomar, só você responde, devolve ou resolve; ${semFict(c.com)} vê que passou para você. Avise ${semFict(c.com)} antes, se der.`,
      comando: () => `adv whatsapp assumir --contato ${c.id} --por "${D.usuario?.nome || ''}" --forcar`,
      pedido: () => ({ acao: 'whatsapp', sub: 'assumir', contato: c.id, forcar: true }) });
  }
  const botaoTomar = (c) => (SESSAO?.papel === 'advogada' ? botao('Tomar a conversa', { escrita: true, variante: 'contorno', icone: 'hand', on: { click: () => tomarConversa(c) } }) : null);
  /**
   * Resolver (tira da fila). Com a avaliação ligada no escritório e a janela de 24 h aberta, quem resolve escolhe pedir a
   * nota de 1 a 5 (item 96). Sem isso, resolve direto, como antes.
   */
  /**
   * Resolver (item 137; LíderHub: "Selecionar motivo do atendimento"): o motivo de fechamento da lista fechada do adv,
   * ou nenhum; e, se der, pedir a avaliação.
   */
  function resolverConversa(c) {
    const aberta = c.janela_ate && new Date(c.janela_ate) > new Date();
    const podeAvaliar = D.atendimento?.avaliacao && aberta && !c.parou && !c.avaliacao_pendente;
    const motivo = el('select', { slot: 'select', 'aria-describedby': 'motivo-ajuda' }, el('option', { value: '', text: 'Sem motivo' }),
      Object.entries(N.CATEGORIAS_FECHAMENTO || {}).map(([cat, nome]) => el('optgroup', { label: nome },
        Object.entries(N.MOTIVOS_FECHAMENTO || {}).filter(([, m]) => m.categoria === cat).map(([k, m]) => el('option', { value: k, text: m.nome })))));
    const marca = podeAvaliar ? el('input', { type: 'checkbox', checked: true }) : null;
    dialogo({
      titulo: `Resolver a conversa de ${semFict(c.nome)}`,
      descricao: 'Tira da fila e registra quando, quem e o motivo; a conversa segue com quem está.',
      campos: [el('label', {}, 'Motivo do fechamento', motivo, el('span', { id: 'motivo-ajuda', class: 'peq suave', style: 'font-weight:400', text: 'Aparece no relatório (aba Motivos). Se a pessoa escrever de novo em 24 h, conta como "voltou".' })),
        marca ? el('label', { slot: 'checkbox-rotulo' }, marca, 'Pedir a avaliação do atendimento (nota de 1 a 5)') : null].filter(Boolean),
      confirmar: 'Resolver',
      comando: () => `adv whatsapp resolver --contato ${c.id}${motivo.value ? ` --motivo ${motivo.value}` : ''}${marca?.checked ? ` && adv whatsapp avaliar --contato ${c.id} --por "${D.usuario?.nome || ''}"` : ''}`,
      pedido: () => ({ acao: 'whatsapp', sub: 'resolver', contato: c.id, ...(motivo.value ? { motivo: motivo.value } : {}), avaliar: Boolean(marca?.checked) }),
    });
  }
  /** Item 244: dia e hora completos na dica da hora ("seg., 07/12/2026, 14:32"). */
  const horaCompleta = (m) => (m.em ? new Date(m.em).toLocaleString('pt-BR', { weekday: 'short', day: '2-digit', month: '2-digit', year: 'numeric', hour: '2-digit', minute: '2-digit' }) : '');
  /** Item 246: [Útil] [Não útil] numa resposta da assistente. Só a equipe vê; a marca serve para rever roteiros e critérios. */
  function utilidadeDa(m, c) {
    if (m.tipo !== 'assistente' || m.equipe || !m.id || !c) return null;
    const atual = (c.utilidade || []).find((u) => u.mensagem === m.id)?.nota || '';
    const marcar = (nota) => () => {
      const nova = atual === nota ? '' : nota;
      fazer(`adv whatsapp utilidade --contato ${c.id} --mensagem ${m.id} --nota "${nova}" --por "${D.usuario?.nome || ''}"`, { acao: 'whatsapp_utilidade', contato: c.id, mensagem: m.id, nota: nova })
        .then(() => { c.utilidade = [...(c.utilidade || []).filter((u) => u.mensagem !== m.id), ...(nova ? [{ mensagem: m.id, nota: nova, por: D.usuario?.nome || '' }] : [])]; conteudo(rota()); }).catch(() => {});
    };
    return el('div', { slot: 'message-utilidade', role: 'group', 'aria-label': 'Esta resposta da assistente ajudou? Só a equipe vê.', 'data-marcada': atual || null },
      el('button', { type: 'button', 'aria-pressed': String(atual === 'util'), title: 'Útil: a resposta ajudou (só a equipe vê; serve para rever os roteiros)', on: { click: marcar('util') } }, icone('thumbs-up'), el('span', { class: 'sr', text: 'Útil' })),
      el('button', { type: 'button', 'aria-pressed': String(atual === 'nao_util'), title: 'Não útil: a resposta não ajudou (só a equipe vê; serve para rever os roteiros)', on: { click: marcar('nao_util') } }, icone('thumbs-down'), el('span', { class: 'sr', text: 'Não útil' })));
  }
  function mensagem(m, c, pos = 'so') {
    if (m.tipo === 'dia') return el('div', { slot: 'message-day-divider', text: m.texto });
    if (m.tipo === 'sistema') return el('div', { slot: 'message-log' }, icone('info'), el('span', { text: `${m.texto} · ${m.hora}` }));
    const saida = m.tipo !== 'cliente';
    const origem = { cliente: 'smartphone', assistente: 'bot', equipe: 'user', nota: 'sticky-note' }[m.tipo];
    const origemDica = {
      cliente: 'Recebida do cliente pelo WhatsApp',
      assistente: 'Respondida automaticamente pela assistente (IA)',
      equipe: 'Enviada pela equipe pelo painel',
      nota: 'Nota interna (visível só para a equipe)',
    }[m.tipo] || '';
    const docSensivel = m.documento && E.lgpdBorrar;
    const conteudoMsg = m.documento
      ? el('div', { slot: 'message-document', 'data-borrado': docSensivel || null, title: docSensivel ? 'Privacidade ativa (LGPD): abra o caso para revelar se precisar' : null }, icone(m.documento.tipo === 'PDF' ? 'file-text' : 'image'), el('span', { text: m.documento.nome }), el('small', { class: 'suave', text: m.documento.tipo }))
      : m.audio ? el('div', { slot: 'message-audio' }, icone('play'), el('i', { 'aria-hidden': 'true' }), el('span', { class: 'peq suave', text: m.audio }), el('span', { class: 'sr', text: 'Áudio sem transcrição' }))
        : textoDaMensagem(m.texto, c?.id);
    const meta = el('div', { slot: 'message-meta' }, el('span', { class: 'sr', text: { cliente: 'Cliente', assistente: 'Assistente', equipe: 'Equipe', nota: 'Nota interna' }[m.tipo] }),
      el('span', { class: 'linha', title: origemDica }, icone(origem)), el('time', { datetime: m.em || null, title: horaCompleta(m) || null, text: m.hora }),
      saida && m.tipo !== 'nota' && 'lida' in m ? el('span', { 'data-lida': m.lida || null, class: 'linha', title: m.lida ? 'Lida no WhatsApp' : 'Entregue ao WhatsApp' }, icone(m.lida ? 'check-check' : 'check'), el('span', { class: 'sr', text: m.lida ? 'lida' : 'entregue' })) : null);
    const autor = m.tipo === 'nota' ? `Nota interna · ${semFict(m.autor)} (só a equipe vê)${m.mencoes?.length ? ` · para ${m.mencoes.map(semFict).join(', ')}` : ''}` : m.tipo === 'equipe' ? semFict(m.autor) : (m.autor || null);
    // Itens 239, 240 e 243: o autor só no primeiro balão do grupo; o avatar só no último (os outros guardam o lugar).
    const primeiro = pos === 'so' || pos === 'inicio';
    const ultimo = pos === 'so' || pos === 'fim';
    const ia = m.tipo === 'assistente' && !m.equipe;
    const av = avatar(m.tipo === 'cliente' ? c?.nome || '' : ia ? 'IA' : m.autor || '', { p: true, ia, titulo: m.tipo === 'cliente' ? semFict(c?.nome || 'Cliente') : ia ? 'Assistente (IA)' : semFict(m.autor) });
    if (!ultimo) av.dataset.oculto = '';
    return el('div', { slot: 'message-row', 'data-lado': saida ? 'saida' : 'entrada', 'data-nota': m.tipo === 'nota' || null, 'data-grupo': pos },
      av,
      el('div', { slot: 'message-bubble' }, autor && primeiro ? el('span', { slot: 'message-autor', text: autor }) : null, conteudoMsg, meta, utilidadeDa(m, c),
        m.texto && !m.documento && !m.audio ? el('button', { type: 'button', slot: 'message-menu', 'aria-label': 'Ações da mensagem', title: 'Ações da mensagem', 'aria-haspopup': 'menu', on: { click: (e) => menuMensagem(e.currentTarget, m) } }, icone('ellipsis')) : null));
  }
  /** Menu da mensagem (LíderHub: message-menu): copiar o texto e anotar no caso (ação "anotar", que já existe). */
  function menuMensagem(ancora, m) {
    const c = contato(rota()[2]);
    const k = c?.caso ? caso(c.caso) : null;
    popoverEm(ancora, 'mensagem', 'Ações da mensagem', (r, fechar) => [
      el('button', { type: 'button', slot: 'menu-item', on: { click: () => { fechar(); copiar(m.texto, 'Texto copiado.'); } } }, icone('copy'), 'Copiar o texto'),
      m.id ? el('button', { type: 'button', slot: 'menu-item', title: 'Para achar esta mensagem no registro da conversa (conversa.jsonl)', on: { click: () => { fechar(); copiar(m.id, 'ID da mensagem copiado.'); } } }, icone('hash'), 'Copiar ID') : null,
      k ? el('button', { type: 'button', slot: 'menu-item', on: { click: () => { fechar(); anotar([k], `Mensagem de ${m.hora}: "${m.texto.slice(0, 400)}"`); } } }, icone('sticky-note'), 'Anotar no caso') : el('div', { slot: 'menu-item', class: 'suave', 'aria-disabled': 'true' }, icone('folder-open'), 'Sem caso para anotar'),
    ], 220);
  }
  /** Troca {{…}} pelo que o painel sabe do contato e do caso; o que não sabe vira [campo] para a pessoa completar. */
  function resolverVariaveis(texto, c) {
    const k = c?.caso ? caso(c.caso) : null;
    const ag = k?.agenda || null;
    const mapa = {
      'cliente.nome': c ? semFict(c.nome).split(' ')[0] : '', 'caso.beneficio': k ? nomeBeneficio(k.beneficio) : '',
      'agenda.tipo': ag?.tipo || '', 'agenda.data': ag?.data ? dataBR(ag.data) : '', 'agenda.hora': '', 'agenda.local': '',
      'escritorio.advogada': semFict(D.config?.advogado || ''), 'escritorio.horario': D.atendimento?.horario?.texto || '',
    };
    return String(texto || '').replace(/\{\{\s*([^}]+?)\s*\}\}/g, (m, v) => mapa[v] || `[${v}]`);
  }
  /** Balão do WhatsApp (prévia no celular, item 47): só textContent; *negrito* vira <b>. */
  function bolhaWhatsApp(texto) {
    const corpo = el('div', { slot: 'celular-bolha' });
    // Markdown dos modelos (**negrito**) vira o negrito do WhatsApp (*negrito*).
    for (const linha of String(texto || '').replace(/\*\*([^*\n]+)\*\*/g, '*$1*').split('\n')) {
      const p = el('div', {});
      for (const pedaco of linha.split(/(\*[^*\n]+\*|\[lacuna[^\]]*\]|\[[a-z_.]+\])/)) {
        if (/^\*[^*]+\*$/.test(pedaco)) p.append(el('b', { text: pedaco.slice(1, -1) }));
        else if (/^\[(lacuna[^\]]*|[a-z_.]+)\]$/.test(pedaco)) p.append(el('mark', { slot: 'lacuna', title: 'Falta completar antes de enviar', text: pedaco }));
        else p.append(document.createTextNode(pedaco));
      }
      corpo.append(p.childNodes.length ? p : el('div', {}, '\u00a0'));
    }
    return el('div', { slot: 'celular-tela' }, el('div', { slot: 'celular-topo' }, icone('chevron-left'), el('span', { text: 'WhatsApp' })), corpo, el('div', { slot: 'celular-hora', text: new Date().toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' }) }));
  }
  /** "/" no compositor (item 48): lista as mensagens do escritório e troca o "/termo" pelo texto preenchido. */
  function atalhoBarra(ta, c, depois) {
    document.querySelector('[data-slot="barra-mensagens"]')?.remove();
    const antes = ta.value.slice(0, ta.selectionStart);
    const m = /(^|\s)\/([\w-]*)$/.exec(antes);
    if (!m || !(D.mensagens || []).length) return;
    const termo = m[2].toLowerCase();
    const lista = (D.mensagens || []).filter((x) => x.nome.includes(termo) || x.quando.toLowerCase().includes(termo)).slice(0, 8);
    const inserir = (x) => {
      const ini = ta.selectionStart - m[2].length - 1;
      ta.setRangeText(resolverVariaveis(x.texto, c), ini, ta.selectionStart, 'end');
      document.querySelector('[data-slot="barra-mensagens"]')?.remove(); ta.focus(); depois();
    };
    const caixa = el('div', { slot: 'barra-mensagens', role: 'listbox', 'aria-label': 'Mensagens do escritório' },
      el('div', { slot: 'busca-grupo', text: lista.length ? `Mensagens do escritório · /${termo}` : 'Nenhuma mensagem com esse nome' }),
      lista.map((x) => el('button', { type: 'button', slot: 'busca-item', role: 'option', on: { click: () => inserir(x), keydown: (e) => {
        const l = [...caixa.querySelectorAll('button')]; const i = l.indexOf(e.currentTarget);
        if (e.key === 'ArrowDown' && l[i + 1]) { e.preventDefault(); l[i + 1].focus(); } if (e.key === 'ArrowUp') { e.preventDefault(); (l[i - 1] || ta).focus(); } if (e.key === 'Escape') { caixa.remove(); ta.focus(); }
      } } }, icone('message-square-text'), el('span', { text: `/${x.nome}` }), el('span', { class: 'peq suave', text: x.quando.slice(0, 60) }))));
    ta.addEventListener('keydown', function primeira(e) { if (e.key === 'ArrowDown' && caixa.isConnected) { e.preventDefault(); caixa.querySelector('button')?.focus(); } ta.removeEventListener('keydown', primeira); });
    ta.parentElement.insertBefore(caixa, ta);
  }
  /** Barra de sugestões ao digitar um gatilho no texto ('$' campos, '@' pessoas); a mesma caixa do '/'. */
  function sugestoesNoTexto(ta, re, titulo, itens, inserir) {
    const antes = ta.value.slice(0, ta.selectionStart);
    const m = re.exec(antes);
    if (!m) return;
    const lista = itens(m[2].toLowerCase()).slice(0, 8);
    const caixa = el('div', { slot: 'barra-mensagens', role: 'listbox', 'aria-label': titulo },
      el('div', { slot: 'busca-grupo', text: lista.length ? titulo : 'Nada com esse nome' }),
      lista.map((x) => el('button', { type: 'button', slot: 'busca-item', role: 'option', on: { click: () => { ta.setRangeText(inserir(x), ta.selectionStart - m[2].length - 1, ta.selectionStart, 'end'); caixa.remove(); ta.focus(); ta.dispatchEvent(new Event('input')); }, keydown: (e) => {
        const l = [...caixa.querySelectorAll('button')]; const i = l.indexOf(e.currentTarget);
        if (e.key === 'ArrowDown' && l[i + 1]) { e.preventDefault(); l[i + 1].focus(); } if (e.key === 'ArrowUp') { e.preventDefault(); (l[i - 1] || ta).focus(); } if (e.key === 'Escape') { caixa.remove(); ta.focus(); }
      } } }, icone(x.ic), el('span', { text: x.rotulo }), el('span', { class: 'peq suave', text: x.desc || '' }))));
    ta.addEventListener('keydown', function primeira(e) { if (e.key === 'ArrowDown' && caixa.isConnected) { e.preventDefault(); caixa.querySelector('button')?.focus(); } ta.removeEventListener('keydown', primeira); });
    ta.parentElement.insertBefore(caixa, ta);
  }
  /** Item 161: '$' abre os campos ({{cliente.nome}}…), que o painel preenche com o contato. */
  const atalhoCampo = (ta) => sugestoesNoTexto(ta, /(^|\s)\$([\w.]*)$/, 'Campos · o painel preenche com o contato',
    (t) => VARIAVEIS.filter(([v, d]) => v.includes(t) || d.includes(t)).map(([v, d]) => ({ ic: 'braces', rotulo: `{{${v}}}`, desc: d, v })), (x) => `{{${x.v}}}`);
  /** Pessoas que dá para citar numa nota: a equipe do escritório e quem está logado. */
  const pessoasDaEquipe = () => [...new Set([...(D.equipe || []), D.usuario?.nome].filter(Boolean))];
  const atalhoMencao = (ta) => sugestoesNoTexto(ta, /(^|\s)@([\p{L}\w-]*)$/u, 'Chamar alguém da equipe',
    (t) => pessoasDaEquipe().filter((p) => semFict(p).toLowerCase().includes(t)).map((p) => ({ ic: 'at-sign', rotulo: semFict(p), desc: 'vê em Menções', p })), (x) => `@${semFict(x.p)} `);
  function escolherEmoji(ancora, ta, depois) {
    popoverEm(ancora, 'emoji', 'Emoji', (r, fechar) => [
      el('div', { slot: 'menu-cabecalho' }, el('strong', { text: 'Emoji' })),
      el('div', { slot: 'emoji-grade', role: 'group', 'aria-label': 'Emojis' }, EMOJIS.map((x) => el('button', { type: 'button', 'aria-label': `Inserir ${x}`, text: x, on: { click: () => { fechar(); ta.focus(); ta.setRangeText(x, ta.selectionStart, ta.selectionEnd, 'end'); depois(); } } }))),
    ], 236);
  }
  /**
   * Escolher mensagem (item 124; LíderHub: "Escolher mensagem rápida", 896 px): busca por atalho ou nome, grupos, lista
   * e a prévia já preenchida com o contato; [Usar esta] põe o texto na caixa de resposta. Nada é enviado daqui.
   */
  function escolherMensagem(c, ta, depois) {
    const l = D.mensagens || [];
    if (!l.length) { avisar(MODO_API ? 'Nenhuma mensagem em modelos/mensagens do plugin.' : 'A demonstração estática não traz as mensagens. Veja no servidor.'); return; }
    let grupo = ''; let escolhida = l[0];
    const busca = el('input', { type: 'search', placeholder: 'Buscar por atalho ou nome', 'aria-label': 'Buscar mensagem' });
    const lista = el('div', { slot: 'escolher-lista', role: 'listbox', 'aria-label': 'Mensagens do escritório' });
    const previa = el('div', { slot: 'escolher-previa', 'aria-live': 'polite' });
    const grupos = el('div', { slot: 'toggle-group', role: 'group', 'aria-label': 'Grupo' });
    const usar = el('button', { slot: 'button', 'data-variante': 'primario', type: 'submit', value: 'ok' }, icone('check'), 'Usar esta');
    const d = el('dialog', { slot: 'dialog', 'data-largo': true, 'aria-labelledby': 'dlg-t' });
    const desenharL = (focar) => {
      const q = busca.value.trim().toLowerCase();
      const vis = l.filter((m) => (!grupo || grupoMsg(m) === grupo) && (!q || `${m.nome} ${nomeMsg(m)} ${m.quando}`.toLowerCase().includes(q)));
      if (!vis.includes(escolhida)) escolhida = vis[0] || null;
      lista.replaceChildren(...(vis.length ? vis.map((m) => el('button', { type: 'button', role: 'option', slot: 'escolher-item', 'aria-selected': String(m === escolhida),
        on: { click: () => { escolhida = m; desenharL(true); }, dblclick: () => { escolhida = m; d.close('ok'); } } }, icone('message-square-text'), el('span', {}, el('code', { text: `/${m.nome}` }), el('span', { class: 'peq suave', text: m.quando || nomeMsg(m) }))))
        : [el('p', { class: 'peq suave', style: 'padding:8px', text: 'Nenhuma mensagem com esse nome.' })]));
      previa.replaceChildren(...(escolhida ? [el('strong', { text: nomeMsg(escolhida) }), el('div', { slot: 'celular' }, bolhaWhatsApp(resolverVariaveis(escolhida.texto, c))),
        el('p', { class: 'peq suave', text: 'Preenchida com o contato. O que estiver entre [colchetes] falta completar antes de enviar.' })] : [el('p', { class: 'suave', text: 'Escolha uma mensagem.' })]));
      usar.disabled = !escolhida;
      if (focar) lista.querySelector('[aria-selected="true"]')?.focus();
    };
    lista.addEventListener('keydown', (e) => {
      const bs = [...lista.querySelectorAll('button')]; const i = bs.indexOf(document.activeElement);
      if (e.key === 'ArrowDown' && bs[i + 1]) { e.preventDefault(); bs[i + 1].click(); }
      if (e.key === 'ArrowUp') { e.preventDefault(); if (i > 0) bs[i - 1].click(); else busca.focus(); }
    });
    for (const [v, t] of GRUPOS_MSG) grupos.append(el('button', { type: 'button', 'aria-pressed': String(v === grupo), 'data-v': v, on: { click: () => { grupo = v; for (const b of grupos.children) b.setAttribute('aria-pressed', String(b.dataset.v === v)); desenharL(); } } }, t));
    busca.addEventListener('input', () => desenharL());
    busca.addEventListener('keydown', (e) => { if (e.key === 'ArrowDown') { e.preventDefault(); lista.querySelector('button')?.focus(); } });
    d.append(el('form', { method: 'dialog' },
      el('div', { slot: 'dialog-corpo' }, el('h2', { id: 'dlg-t', text: 'Escolher mensagem' }), el('p', { class: 'peq suave', text: `Para a resposta a ${semFict(c.nome)}. Nada é enviado: o texto vai para a caixa de resposta.` }),
        el('div', { slot: 'escolher-filtros' }, el('label', { slot: 'conversation-busca', style: 'margin:0;flex:1' }, icone('search'), busca), grupos),
        el('div', { slot: 'escolher-corpo' }, lista, previa)),
      el('div', { slot: 'dialog-pe' }, el('button', { slot: 'button', 'data-variante': 'fantasma', type: 'button', style: 'margin-right:auto', on: { click: () => { d.close(); ir('atendimento/mensagens'); } } }, icone('list'), 'Ver todas'),
        el('button', { slot: 'button', 'data-variante': 'contorno', type: 'submit', value: 'cancelar' }, 'Cancelar'), usar)));
    d.addEventListener('close', () => {
      const vol = d._volta; d.remove();
      if (d.returnValue === 'ok' && escolhida) { ta.focus(); ta.setRangeText(resolverVariaveis(escolhida.texto, c), ta.selectionStart, ta.selectionEnd, 'end'); depois(); } else vol?.focus?.();
    });
    d._volta = document.activeElement;
    document.body.append(d); d.showModal(); desenharL(); busca.focus();
  }
