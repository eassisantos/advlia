  // ---------- Lia, a assistente do painel (referencias/lia.md) ----------
  // Padrão do assistente do LíderHub (conhecendomike/referencia-ui/15-assistente-mike.md): doca à direita em qualquer
  // tela, alça de largura, Ctrl+I / ⌘+I e Esc, tela cheia em #/lia, início com o dia e sugestões da tela, raciocínio em
  // passos, propostas que a pessoa confirma (a confirmação é a ação comum do painel) e que expiram, histórico com busca.
  // A doca fica fora da casca (o redesenho do painel não apaga a conversa nem o que está sendo escrito).
  const LIA = { no: null, vista: 'inicio', conversa: null, timer: null, recentes: null, lista: null, busca: '', mencoes: new Map(), cheia: false, abertos: new Set(),
    anexos: [], gravacao: null, transcrevendo: false, ditado: null, passosAbertos: new Set(), perguntasFechadas: new Set(), rolarFim: false };
  const raizDoc = document.documentElement;
  const liaAberta = () => raizDoc.hasAttribute('data-lia-aberta');
  const liaLargura = () => { try { const v = Number(localStorage.getItem('adv-lia-largura')); return v >= LIA_MIN && v <= LIA_MAX ? v : LIA_PADRAO; } catch { return LIA_PADRAO; } };
  const podeFalarLia = () => MODO_API && EXECUTOR?.ligado && SESSAO?.papel === 'advogada';
  const motivoLia = () => (!MODO_API ? 'No protótipo a Lia não responde. No servidor ligado com --executor, a advogada conversa com ela aqui.'
    : !EXECUTOR?.ligado ? 'A Lia está desligada: o painel foi ligado sem a equipe de IA. Quem cuida do computador do escritório liga de novo com ela.'
      : SESSAO?.papel !== 'advogada' ? 'Só a advogada conversa com a Lia (cada resposta gasta).' : '');
  /** Avatar da Lia (CSS, sem imagem): parado ou pensando; para de animar com "reduzir movimento". */
  const liaPensando = () => Boolean(LIA.conversa?.turnos?.some((t) => ['na_fila', 'rodando'].includes(t.estado)));
  const avatarLia = (t = 18, estado = 'parado') => el('span', { slot: 'lia-avatar', 'data-estado': estado, 'aria-hidden': 'true', style: `--t:${t}px` }, el('span', { text: 'L' }));
  function botaoLia() {
    const p = liaPensando();
    return el('button', { type: 'button', slot: 'lia-botao', 'aria-expanded': String(liaAberta()), 'aria-keyshortcuts': 'Meta+I Control+I', title: p ? 'Lia pensando… (Ctrl+I)' : 'Pergunte à Lia (Ctrl+I)',
      'data-desligada': motivoLia() ? '' : null, 'aria-label': motivoLia() ? `Lia desligada: ${motivoLia()}` : null,
      on: { click: () => (liaAberta() ? fecharLia() : abrirLia()) } }, avatarLia(18, p ? 'pensando' : 'parado'), el('span', { text: !MODO_API ? 'Pergunte à Lia' : !EXECUTOR?.ligado ? 'Lia desligada' : SESSAO?.papel !== 'advogada' ? 'Lia (só a advogada)' : 'Pergunte à Lia' }));
  }
  const atualizarBotaoLia = () => {
    const p = liaPensando();
    document.querySelectorAll('[data-slot="lia-botao"]').forEach((b) => {
      b.setAttribute('aria-expanded', String(liaAberta()));
      b.title = p ? 'Lia pensando… (Ctrl+I)' : 'Pergunte à Lia (Ctrl+I)';
      b.querySelector('[data-slot="lia-avatar"]')?.setAttribute('data-estado', p ? 'pensando' : 'parado');
    });
  };
  /** Com o painel do caso (diálogo modal) aberto, a doca entra nele; senão fica no corpo da página. */
  function lugarDaLia() {
    if (!LIA.no) return;
    const alvo = document.querySelector('dialog[data-slot="sheet"][open]') || document.body;
    if (LIA.no.parentElement !== alvo) alvo.append(LIA.no);
  }
  function abrirLia({ cheia = false, focar = true } = {}) {
    if (!LIA.no) montarLia();
    // Primeira vez no chat sem o Claude conectado: o convite aparece na própria Lia.
    if (podeFalarLia()) lerClaude();
    const ja = liaAberta() && LIA.cheia === cheia;
    raizDoc.setAttribute('data-lia-aberta', '');
    if (!cheia && !colunaRecolhida() && matchMedia('(min-width: 48rem) and (max-width: 1279.98px)').matches) { colunaPelaLia = true; alternarColuna(true, { gravar: false }); }
    raizDoc.style.setProperty('--lia-w', `${liaLargura()}px`);
    LIA.cheia = cheia;
    raizDoc.toggleAttribute('data-lia-cheia', cheia);
    if (cheia && LIA.vista === 'historico') LIA.vista = LIA.conversa ? 'conversa' : 'inicio';
    lugarDaLia();
    if (!ja) { desenharLia(); if (MODO_API) lerListaLia(); }
    if (MODO_API && !LIA.ditado && SESSAO?.papel === 'advogada') api('/api/lia/ditado').then((r) => { LIA.ditado = r; atualizarEnviarLia(); }).catch(() => { LIA.ditado = { pronto: false, motivo: 'Não consegui conferir o ditado.' }; });
    atualizarBotaoLia();
    if (focar) LIA.caixa.focus();
  }
  // No celular a Lia cobre a tela: ao navegar (link, sino, menu), ela fecha e a tela nova aparece (auditoria de UX, 05/12/2026).
  window.addEventListener('hashchange', () => {
    if (liaAberta() && !LIA.cheia && rota()[0] !== 'lia' && matchMedia('(max-width: 47.99rem)').matches) fecharLia({ focarBotao: false });
  });
  function fecharLia({ focarBotao = true } = {}) {
    const cheia = LIA.cheia;
    if (colunaPelaLia) { colunaPelaLia = false; alternarColuna(colunaRecolhida(), { gravar: false }); }
    raizDoc.removeAttribute('data-lia-aberta');
    raizDoc.removeAttribute('data-lia-cheia');
    LIA.cheia = false;
    fecharMencoes();
    if (LIA.gravacao) pararDitado(false);
    atualizarBotaoLia();
    if (cheia && rota()[0] === 'lia') ir((E.fundo || ['escritorio', 'hoje']).map(encodeURIComponent).join('/'));
    if (focarBotao) setTimeout(() => document.querySelector('[data-slot="lia-botao"]')?.focus(), 0);
  }
  function telaCheiaLia() {
    if (LIA.cheia) { LIA.cheia = false; raizDoc.removeAttribute('data-lia-cheia'); if (rota()[0] === 'lia') ir((E.fundo || ['escritorio', 'hoje']).map(encodeURIComponent).join('/')); desenharLia(); return; }
    ir('lia');
  }
  function novaConversaLia() {
    clearTimeout(LIA.timer);
    LIA.conversa = null; LIA.vista = 'inicio'; LIA.mencoes.clear();
    LIA.fio.scrollTop = 0;
    desenharLia();
    if (MODO_API) lerListaLia();
    LIA.caixa.focus();
  }

  function montarLia() {
    const caixa = el('textarea', { rows: 1, maxlength: 2000, placeholder: 'Como posso ajudar hoje?', 'aria-label': 'Mensagem para a Lia',
      on: {
        input: () => { caixa.style.height = 'auto'; caixa.style.height = `${Math.min(caixa.scrollHeight, 180)}px`; atualizarEnviarLia(); olharMencao(); },
        paste: (e) => { const fs = [...(e.clipboardData?.files || [])]; if (fs.length) { e.preventDefault(); anexarLia(fs); } },
        keydown: (e) => {
          const menu = LIA.menu;
          if (menu && (e.key === 'ArrowDown' || e.key === 'Tab')) { e.preventDefault(); menu.querySelector('button')?.focus(); return; }
          if (menu && e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); fecharMencoes(); return; }
          if (e.key === 'Enter' && !e.shiftKey && !e.isComposing) { e.preventDefault(); if (menu) { menu.querySelector('button')?.click(); return; } enviarLia(); }
        },
      } });
    LIA.caixa = caixa;
    caixa.addEventListener('input', () => { if (LIA.mencoes.size || !LIA.chips.hidden) desenharChipsLia(); });
    LIA.enviar = el('button', { type: 'button', slot: 'lia-enviar', disabled: true, 'aria-label': 'Enviar', title: 'Enviar (Enter)', on: { click: () => enviarLia() } }, icone('arrow-up'));
    const citar = el('button', { type: 'button', slot: 'lia-icone', 'aria-label': 'Citar um caso', title: 'Citar um caso (ou digite @)', on: { click: () => {
      const p = caixa.selectionStart ?? caixa.value.length;
      const antes = caixa.value.slice(0, p);
      caixa.value = `${antes}${antes && !/\s$/.test(antes) ? ' ' : ''}@${caixa.value.slice(p)}`;
      caixa.focus();
      caixa.selectionStart = caixa.selectionEnd = caixa.value.indexOf('@', p) + 1;
      olharMencao();
    } } }, icone('at-sign'));
    // Anexar (clipe, arrastar ou colar) e Gravar áudio (ditado, transcrito neste computador). LíderHub: três ícones à esquerda.
    LIA.arquivo = el('input', { type: 'file', multiple: true, accept: LIA_ANEXOS.aceitos, hidden: true, tabindex: '-1', 'aria-hidden': 'true',
      on: { change: (e) => { anexarLia([...e.target.files]); e.target.value = ''; } } });
    const anexar = el('button', { type: 'button', slot: 'lia-icone', 'aria-label': 'Anexar arquivo', title: `Anexar arquivo: ${LIA_ANEXOS.dica}`,
      on: { click: () => { if (!podeFalarLia()) { avisar(motivoLia()); return; } LIA.arquivo.click(); } } }, icone('paperclip'));
    LIA.microfone = el('button', { type: 'button', slot: 'lia-icone', 'data-gravar': '', 'aria-label': 'Gravar áudio', title: 'Gravar áudio: dite a pergunta (transcrita neste computador)', 'aria-pressed': 'false',
      on: { click: () => alternarDitado() } }, icone('mic'));
    LIA.tempoDitado = el('span', { slot: 'lia-ditado-tempo', 'aria-hidden': 'true', hidden: true });
    LIA.vivo = el('span', { class: 'sr-only', 'aria-live': 'polite' });
    LIA.chips = el('div', { slot: 'lia-anexos', hidden: true, 'aria-label': 'Menções e anexos desta mensagem' });
    LIA.titulo = el('h2', { slot: 'lia-titulo', id: 'lia-titulo' });
    LIA.botoes = el('div', { slot: 'lia-botoes' });
    // Sem aria-live na conversa (auditoria, 07/12/2026): ela é redesenhada enquanto a Lia pensa e o leitor de tela
    // repetia tudo; o aviso "A Lia respondeu" vai pelo LIA.vivo.
    LIA.fio = el('div', { slot: 'lia-fio' });
    LIA.lateral = el('nav', { slot: 'lia-lateral', 'aria-label': 'Conversas com a Lia' });
    LIA.composer = el('div', { slot: 'lia-composer' },
      el('div', { slot: 'lia-caixa', on: {
        dragover: (e) => { if ([...(e.dataTransfer?.types || [])].includes('Files')) { e.preventDefault(); e.currentTarget.setAttribute('data-arrastando', ''); } },
        dragleave: (e) => e.currentTarget.removeAttribute('data-arrastando'),
        drop: (e) => { e.currentTarget.removeAttribute('data-arrastando'); const fs = [...(e.dataTransfer?.files || [])]; if (fs.length) { e.preventDefault(); anexarLia(fs); } },
      } }, LIA.chips, caixa, el('div', { slot: 'lia-caixa-pe' }, anexar, LIA.microfone, citar, LIA.tempoDitado, el('span', { class: 'espaco' }), LIA.enviar), LIA.arquivo, LIA.vivo),
      LIA.motivo = el('p', { slot: 'lia-motivo', class: 'peq' }),
      el('p', { slot: 'lia-aviso', text: 'A Lia pode errar. Confira os dados importantes.' }));
    LIA.histBusca = el('input', { type: 'search', placeholder: 'Buscar conversas', 'aria-label': 'Buscar conversas', on: { input: (e) => { LIA.busca = e.target.value; clearTimeout(LIA.tBusca); LIA.tBusca = setTimeout(lerListaLia, 250); } } });
    LIA.histLista = el('div', { slot: 'lia-hist-lista' });
    LIA.hist = el('div', { slot: 'lia-historico' }, el('label', { slot: 'lia-busca' }, icone('search'), LIA.histBusca), LIA.histLista);
    const alca = el('div', { slot: 'lia-alca', role: 'separator', tabindex: '0', 'aria-orientation': 'vertical', 'aria-label': 'Largura da Lia', 'aria-valuemin': String(LIA_MIN), 'aria-valuemax': String(LIA_MAX), title: 'Arraste para mudar a largura' });
    const guardar = (w) => {
      const v = Math.round(Math.min(LIA_MAX, Math.max(LIA_MIN, w)));
      raizDoc.style.setProperty('--lia-w', `${v}px`);
      alca.setAttribute('aria-valuenow', String(v));
      try { localStorage.setItem('adv-lia-largura', String(v)); } catch { /* sem armazenamento */ }
    };
    alca.addEventListener('pointerdown', (e) => {
      e.preventDefault(); alca.setPointerCapture(e.pointerId); raizDoc.setAttribute('data-lia-arrastando', '');
      const mover = (ev) => guardar(innerWidth - ev.clientX);
      const soltar = () => { alca.removeEventListener('pointermove', mover); raizDoc.removeAttribute('data-lia-arrastando'); };
      alca.addEventListener('pointermove', mover);
      alca.addEventListener('pointerup', soltar, { once: true });
      alca.addEventListener('pointercancel', soltar, { once: true });
    });
    alca.addEventListener('keydown', (e) => { if (e.key === 'ArrowLeft' || e.key === 'ArrowRight') { e.preventDefault(); guardar(liaLargura() + (e.key === 'ArrowLeft' ? 16 : -16)); } });
    alca.setAttribute('aria-valuenow', String(liaLargura()));
    LIA.no = el('aside', { slot: 'lia', 'aria-labelledby': 'lia-titulo' }, alca,
      el('div', { slot: 'lia-cartao' },
        el('header', { slot: 'lia-cab' }, LIA.titulo,
          el('span', { slot: 'lia-beta', tabindex: '0', title: 'Em fase beta: a Lia ainda está em teste. Pode mudar e ter instabilidades, e a sua opinião (Útil / Não útil) ajuda a melhorar.' }, 'Beta'),
          el('span', { class: 'espaco' }), LIA.botoes),
        el('div', { slot: 'lia-corpo' }, LIA.lateral, LIA.principal = el('div', { slot: 'lia-principal' },
          LIA.pagina = el('div', { slot: 'lia-pagina', hidden: true }, el('p', { slot: 'lia-pagina-titulo', text: 'Lia' }), el('p', { slot: 'lia-pagina-sub', text: 'Pergunte sobre casos, prazos e o atendimento.' })),
          LIA.fio, LIA.composer))));
    // Esc fecha a Lia (com o menu do "@" aberto, fecha só o menu). Não deixa o Esc fechar o painel do caso por trás.
    LIA.no.addEventListener('keydown', (e) => {
      if (e.key !== 'Escape' || e.defaultPrevented) return;
      if (e.target.closest?.('dialog[data-slot="dialog"]')) return;
      e.preventDefault(); e.stopPropagation();
      if (LIA.menu) { fecharMencoes(); LIA.caixa.focus(); return; }
      if (LIA.gravacao) { pararDitado(false); return; }
      fecharLia();
    });
  }

  const sugestoesDaTela = () => { const r = rota(); return casoDaRota(r) ? SUGESTOES_LIA.caso : SUGESTOES_LIA[r[0] === 'lia' ? (E.fundo?.[0] || 'escritorio') : r[0]] || SUGESTOES_LIA.escritorio; };
  const telaAtualLia = () => {
    const k = casoDaRota(rota());
    const t = document.querySelector('[data-slot="header-titulo"]')?.textContent.replace(/\s+/g, ' ').trim() || '';
    return k ? `${t} › caso aberto` : t;
  };

  /**
   * Redesenha a doca. A rolagem fica onde a pessoa está (auditoria, 07/12/2026: antes, cada clique numa resposta antiga
   * levava ao fim): só desce até o fim se ela já estava perto do fim ou se `LIA.rolarFim` pede (conversa aberta ou
   * pergunta enviada agora).
   */
  function desenharLia() {
    if (!LIA.no) return;
    const c = LIA.conversa;
    const fio = LIA.fio;
    const pertoDoFim = fio.scrollHeight - fio.scrollTop - fio.clientHeight < 80;
    const topo = fio.scrollTop;
    LIA.titulo.textContent = LIA.vista === 'historico' ? 'Conversas' : c?.titulo || 'Nova conversa';
    const bt = (rotulo, ic, fn, extra = {}) => el('button', { type: 'button', slot: 'lia-icone', 'aria-label': rotulo, title: rotulo, on: { click: fn }, ...extra }, icone(ic));
    LIA.botoes.replaceChildren(...[
      bt(LIA.cheia ? 'Sair da tela cheia' : 'Abrir em tela cheia', LIA.cheia ? 'minimize-2' : 'maximize-2', telaCheiaLia, { class: 'so-largo' }),
      LIA.cheia ? null : bt('Histórico de conversas', 'rotate-ccw-clock', () => { LIA.vista = LIA.vista === 'historico' ? (LIA.conversa ? 'conversa' : 'inicio') : 'historico'; desenharLia(); if (LIA.vista === 'historico') { if (MODO_API) lerListaLia(); LIA.histBusca.focus(); } }, { 'aria-pressed': String(LIA.vista === 'historico') }),
      bt('Nova conversa', 'plus', novaConversaLia),
      bt('Fechar', 'x', fecharLia)].filter(Boolean));
    // Tela cheia: o histórico fica na coluna da esquerda; na doca, ocupa o lugar da conversa.
    // Tela cheia (referencia-ui/26): "Nova conversa" no topo da coluna e o título da página acima da conversa.
    LIA.lateral.replaceChildren(...(LIA.cheia ? [el('button', { type: 'button', slot: 'button', 'data-variante': 'contorno', 'data-largo': '', on: { click: novaConversaLia } }, icone('pencil'), 'Nova conversa'), LIA.hist] : []));
    // Na conversa nova em tela cheia o destaque "Como a Lia pode ajudar?" já diz tudo: sem o título da página.
    LIA.pagina.hidden = !LIA.cheia || !c || LIA.vista === 'historico';
    LIA.composer.hidden = LIA.vista === 'historico';
    LIA.no.toggleAttribute('data-inicio-cheia', Boolean(LIA.cheia && !c && LIA.vista !== 'historico'));
    if (LIA.composer.parentElement !== LIA.principal) LIA.principal.append(LIA.composer);
    if (LIA.vista === 'historico') LIA.fio.replaceChildren(LIA.hist);
    // O total da conversa só aparece com mais de uma resposta (com uma, repetia o gasto da própria resposta).
    else if (c) LIA.fio.replaceChildren(...c.turnos.map(turnoLia), ...(c.turnos.length > 1 ? [el('footer', { slot: 'lia-custo-conversa', title: `Esta conversa gastou ${usd(c.custo_usd || 0)}` }, el('span', { text: 'Esta conversa' }), el('span', { text: usd(c.custo_usd || 0) }))] : []));
    else LIA.fio.replaceChildren(inicioLia());
    desenharHistLia();
    const rodando = c?.turnos.some((t) => ['na_fila', 'rodando'].includes(t.estado));
    const motivo = motivoLia();
    LIA.motivo.textContent = motivo || (rodando ? 'Espere a resposta para perguntar de novo.' : '');
    LIA.motivo.hidden = !LIA.motivo.textContent;
    LIA.caixa.toggleAttribute('data-bloqueada', Boolean(motivo));
    // Auditoria de UX (05/12/2026): desligada, a Lia não finge que funciona: sem caixa de pergunta nem sugestões, com o
    // motivo no alto. Os números do dia continuam (são atalhos).
    LIA.no.toggleAttribute('data-desligada', Boolean(motivo));
    atualizarEnviarLia();
    atualizarBotaoLia();
    if (c && LIA.vista === 'conversa') fio.scrollTop = LIA.rolarFim || pertoDoFim ? fio.scrollHeight : topo;
    LIA.rolarFim = false;
  }

  function inicioLia() {
    const nome = semFict(D.usuario?.nome || '').split(/\s+/)[0] || '';
    const h = new Date().getHours();
    const saudacao = `${h < 5 || h >= 18 ? 'Boa noite' : h < 12 ? 'Bom dia' : 'Boa tarde'}${nome ? `, ${nome}` : ''}`;
    const ag = dadosAgenda();
    const urgentes = ag.prazos.filter((p) => p.nivel === 'urgente').length;
    const semana = ag.prazos.filter((p) => p.faltam >= 0 && p.faltam <= 7).length;
    // Carga dos próximos 14 dias (uma barra por dia: prazos + compromissos).
    const carga = Array.from({ length: 14 }, (_, i) => { const d = somaDias(HOJE, i); return ag.prazos.filter((p) => p.vencimento === d).length + ag.agenda.filter((e) => e.data === d).length; });
    const maior = Math.max(1, ...carga);
    const fila = D.contatos.filter((c) => c.estado === 'pessoa').length;
    const hoje = ag.agenda.filter((e) => e.data === HOJE).length;
    const ap = pendentes().length;
    const fechar = () => { if (matchMedia('(max-width: 47.99rem)').matches || LIA.cheia) fecharLia(); };
    const widget = (href, rotulo, ...filhos) => el('a', { slot: 'lia-widget', href, on: { click: fechar } }, el('span', { slot: 'lia-widget-rotulo', text: rotulo }), ...filhos);
    const recentes = (LIA.lista || []).slice(0, 3);
    const desligada = motivoLia();
    const avisoDesligada = desligada ? el('div', { slot: 'lia-desligada', role: 'status' }, icone('circle-dashed'), el('div', {}, el('strong', { text: MODO_API && !EXECUTOR?.ligado ? 'A Lia está desligada' : 'A Lia não responde aqui' }), el('p', { class: 'peq', text: desligada }))) : null;
    const enviarSugestao = (pergunta) => { if (podeFalarLia()) enviarLia(pergunta); else { LIA.caixa.value = pergunta; LIA.caixa.dispatchEvent(new Event('input')); LIA.caixa.focus(); avisar(motivoLia()); } };
    // Tela cheia (LíderHub): centrado, avatar 72, título grande com brilho, a caixa no meio (720), o aviso numa pílula e
    // três sugestões em pílulas embaixo. O dia e os recentes ficam na doca (na tela cheia, o histórico está à esquerda).
    if (LIA.cheia) {
      return el('div', { slot: 'lia-inicio', 'data-cheia': '' },
        el('div', { slot: 'lia-saudacao' }, avatarLia(72), el('h3', { slot: 'lia-titulo-brilho', text: `Como a Lia pode ajudar${nome ? `, ${nome}` : ''}?` })),
        avisoDesligada,
        desligada ? null : avisoClaude(),
        desligada ? null : LIA.composer,
        desligada ? null : el('div', { slot: 'lia-pilulas', role: 'group', 'aria-label': 'Sugestões para esta tela' }, sugestoesDaTela().slice(0, 3).map(([rotulo, ic, pergunta]) =>
          el('button', { type: 'button', slot: 'lia-pilula', title: pergunta, on: { click: () => enviarSugestao(pergunta) } }, icone(ic), el('span', { text: rotulo })))));
    }
    return el('div', { slot: 'lia-inicio' },
      el('div', { slot: 'lia-saudacao' }, avatarLia(LIA.cheia ? 72 : 44), el('h3', { text: LIA.cheia ? `Como a Lia pode ajudar${nome ? `, ${nome}` : ''}?` : saudacao })),
      avisoDesligada,
      desligada ? null : avisoClaude(),
      el('section', { slot: 'lia-hoje', 'aria-label': 'Hoje' }, el('h3', { slot: 'lia-rotulo', text: 'Hoje' }),
        widget('#/prazos/urgentes', 'Prazos', el('span', { slot: 'lia-widget-linha', 'data-estado': urgentes ? 'urgente' : null, text: urgentes ? `${plural(urgentes, 'urgente')}` : 'nenhum urgente' }),
          el('strong', { slot: 'lia-widget-numero', text: `${semana} nos próximos 7 dias` }),
          el('span', { slot: 'lia-barras', 'aria-hidden': 'true', title: 'Prazos e compromissos por dia, nos próximos 14 dias' }, carga.map((n, i) => el('span', { style: `--h:${Math.round((n / maior) * 100)}%`, 'data-zero': n ? null : true, title: `${dataBR(somaDias(HOJE, i)).slice(0, 5)}: ${n ? plural(n, 'item', 'itens') : 'nada'}` }))),
          // O período das barras (referencia-ui/26): hoje, daqui a 7 dias e o último dia.
          el('span', { slot: 'lia-barras-datas', 'aria-hidden': 'true' }, el('span', { text: 'hoje' }), el('span', { text: dataBR(somaDias(HOJE, 7)).slice(0, 5) }), el('span', { text: dataBR(somaDias(HOJE, 13)).slice(0, 5) }))),
        el('div', { slot: 'lia-widgets' },
          widget('#/aprovacoes/pendentes', 'Aprovações', el('strong', { slot: 'lia-widget-numero', text: String(ap) }), el('span', { slot: 'lia-widget-linha', text: ap ? (ehAdvogada() ? 'esperando você' : 'esperando a advogada') : 'nada esperando' })),
          widget('#/atendimento/pessoa', 'WhatsApp', el('strong', { slot: 'lia-widget-numero', text: String(fila) }), el('span', { slot: 'lia-widget-linha' }, fila ? el('span', { slot: 'lia-ponto' }) : null, fila ? 'na fila da equipe' : 'fila vazia')),
          widget('#/prazos/agenda', 'Compromissos', el('strong', { slot: 'lia-widget-numero', text: String(hoje) }), el('span', { slot: 'lia-widget-linha', text: hoje ? 'hoje' : 'nenhum hoje' })))),
      desligada ? null : el('section', { slot: 'lia-sugestoes-bloco', 'aria-label': 'Sugestões para esta tela' }, el('h3', { slot: 'lia-rotulo', text: 'Sugestões para esta tela' }),
        el('div', { slot: 'lia-sugestoes' }, sugestoesDaTela().map(([rotulo, ic, pergunta]) => el('button', { type: 'button', slot: 'lia-sugestao', title: pergunta,
          on: { click: () => enviarSugestao(pergunta) } }, icone(ic), el('span', { text: rotulo }))))),
      MODO_API ? el('section', { slot: 'lia-recentes', 'aria-label': 'Recentes' },
        el('div', { slot: 'lia-recentes-cab' }, el('h3', { slot: 'lia-rotulo', text: 'Recentes' }), LIA.cheia ? null : el('button', { type: 'button', slot: 'lia-ver-todas', on: { click: () => { LIA.vista = 'historico'; desenharLia(); LIA.histBusca.focus(); } } }, 'Ver todas')),
        recentes.length ? recentes.map((c) => el('button', { type: 'button', slot: 'lia-recente', on: { click: () => abrirConversaLia(c.id) } }, el('span', { text: c.titulo }), el('span', { class: 'suave', text: horaLia(c.ultima_em) })))
          : el('p', { class: 'peq suave', text: LIA.lista ? 'Nenhuma conversa ainda.' : 'Lendo…' })) : null);
  }
