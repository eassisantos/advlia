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
        desligada ? null : LIA.composer,
        desligada ? null : el('div', { slot: 'lia-pilulas', role: 'group', 'aria-label': 'Sugestões para esta tela' }, sugestoesDaTela().slice(0, 3).map(([rotulo, ic, pergunta]) =>
          el('button', { type: 'button', slot: 'lia-pilula', title: pergunta, on: { click: () => enviarSugestao(pergunta) } }, icone(ic), el('span', { text: rotulo })))));
    }
    return el('div', { slot: 'lia-inicio' },
      el('div', { slot: 'lia-saudacao' }, avatarLia(LIA.cheia ? 72 : 44), el('h3', { text: LIA.cheia ? `Como a Lia pode ajudar${nome ? `, ${nome}` : ''}?` : saudacao })),
      avisoDesligada,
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
  /** Markdown simples e seguro (sem HTML): parágrafos, títulos, listas, código, **negrito** e `código`. */
  function markdownLia(txt) {
    // Links (auditoria, 07/12/2026): a Lia cita a fonte; [texto](https://…) e endereço solto viram link (só http/https,
    // em outra aba, sem passar o painel como origem).
    const link = (texto, href) => el('a', { href, target: '_blank', rel: 'noopener noreferrer', text: texto });
    const inline = (s) => String(s).split(/(\*\*[^*]+\*\*|`[^`]+`|\[[^\]\n]+\]\(https?:\/\/[^\s)]+\)|https?:\/\/[^\s<>()]+[^\s<>().,;:!?'"])/g).filter(Boolean).map((p) => {
      const md = p.match(/^\[([^\]\n]+)\]\((https?:\/\/[^\s)]+)\)$/);
      if (md) return link(md[1], md[2]);
      if (/^https?:\/\/\S+$/.test(p)) return link(p, p);
      return p.startsWith('**') && p.endsWith('**') && p.length > 4 ? el('strong', { text: p.slice(2, -2) })
        : p.startsWith('`') && p.endsWith('`') && p.length > 2 ? el('code', { text: p.slice(1, -1) }) : document.createTextNode(p);
    });
    const blocos = [];
    const linhas = String(txt || '').replace(/\r/g, '').split('\n');
    for (let i = 0; i < linhas.length; i++) {
      const l = linhas[i];
      if (/^```/.test(l)) { const cod = []; for (i++; i < linhas.length && !/^```/.test(linhas[i]); i++) cod.push(linhas[i]); blocos.push(el('pre', {}, el('code', { text: cod.join('\n') }))); continue; }
      if (!l.trim()) continue;
      // Quebra de página e lugar da assinatura dos modelos (folha-md.js): na tela, uma linha; no Imprimir, página nova.
      if (/^\s*<!--\s*QUEBRA DE PÁGINA\s*-->\s*$/i.test(l)) { blocos.push(el('div', { 'data-quebra': '', 'aria-label': 'Quebra de página' })); continue; }
      const ass = l.match(/^ {0,3}_{8,}[ \t]+(\S.*?)[ \t]*$/);
      if (ass) { blocos.push(el('div', { 'data-assinatura': '' }, el('span', { 'data-assinatura-linha': '', 'aria-hidden': 'true' }), el('span', { 'data-assinatura-rotulo': '', text: ass[1] }))); continue; }
      // Tabela (| a | b |, com a linha |---| embaixo do cabeçalho): cálculo, estratégia e pesquisa usam muito.
      if (/^\s*\|.*\|\s*$/.test(l) && /^\s*\|?\s*:?-{3,}/.test(linhas[i + 1] || '')) {
        const celulas = (x) => x.trim().replace(/^\||\|$/g, '').split('|').map((c) => c.trim());
        const cab = celulas(l); const corpo = [];
        for (i += 2; i < linhas.length && /^\s*\|.*\|\s*$/.test(linhas[i]); i++) corpo.push(celulas(linhas[i]));
        i--;
        blocos.push(el('div', { slot: 'record-table-frame' }, el('table', { slot: 'record-table' },
          el('thead', {}, el('tr', {}, cab.map((c) => el('th', { scope: 'col' }, ...inline(c))))),
          el('tbody', {}, corpo.map((r) => el('tr', {}, cab.map((_, j) => el('td', {}, ...inline(r[j] ?? '')))))))));
        continue;
      }
      if (/^\s*>/.test(l)) {
        const cit = [];
        for (; i < linhas.length && /^\s*>/.test(linhas[i]); i++) cit.push(linhas[i].replace(/^\s*>\s?/, ''));
        i--;
        blocos.push(el('blockquote', {}, cit.join('\n').split(/\n\s*\n/).map((x) => el('p', {}, ...inline(x)))));
        continue;
      }
      const t = l.match(/^(#{1,4})\s+(.*)$/);
      if (t) { blocos.push(el('p', { slot: 'lia-md-titulo' }, ...inline(t[2]))); continue; }
      if (/^\s*([-*•]|\d+[.)])\s+/.test(l)) {
        const ordenada = /^\s*\d/.test(l);
        const itens = [];
        for (; i < linhas.length && /^\s*([-*•]|\d+[.)])\s+/.test(linhas[i]); i++) itens.push(el('li', {}, ...inline(linhas[i].replace(/^\s*([-*•]|\d+[.)])\s+/, ''))));
        i--;
        blocos.push(el(ordenada ? 'ol' : 'ul', {}, itens));
        continue;
      }
      const par = [l];
      for (; i + 1 < linhas.length && linhas[i + 1].trim() && !/^(```|#{1,4}\s|\s*([-*•]|\d+[.)])\s+|\s*>|\s*\||\s*<!--\s*QUEBRA| {0,3}_{8,}[ \t]+\S)/i.test(linhas[i + 1]); i++) par.push(linhas[i + 1]);
      blocos.push(el('p', {}, ...inline(par.join('\n'))));
    }
    return el('div', { slot: 'lia-md' }, blocos);
  }

  function turnoLia(t) {
    const rodando = ['na_fila', 'rodando'].includes(t.estado);
    const resp = el('div', { slot: 'lia-resposta' });
    if (rodando) {
      resp.append(el('div', { slot: 'lia-pensando', role: 'status' }, avatarLia(18, 'pensando'),
        el('span', { text: t.estado === 'na_fila' ? 'Na fila…' : `Pensando…${t.consultas ? ` · ${plural(t.consultas, 'consulta')}` : ''}` })));
    } else {
      resp.append(raciocinioLia(t), t.resposta ? markdownLia(t.resposta) : el('p', { 'data-estado': 'urgente', text: t.erro || 'Sem resposta.' }));
      (t.perguntas || []).forEach((q, i) => resp.append(perguntaLia(q, `${t.execucao}:${i}`)));
      for (const p of t.propostas || []) resp.append(propostaLia(t, p));
      if (t.propostas_invalidas) resp.append(el('p', { class: 'peq suave', text: `${plural(t.propostas_invalidas, 'proposta')} fora do que o painel aceita ${t.propostas_invalidas === 1 ? 'ficou' : 'ficaram'} de fora.` }));
      resp.append(acoesRespostaLia(t));
    }
    return el('div', { slot: 'lia-turno' }, el('div', { slot: 'lia-pergunta' },
      (t.anexos || []).length ? el('ul', { slot: 'lia-anexos-enviados', 'aria-label': 'Anexos' }, t.anexos.map((a) => el('li', { slot: 'lia-anexo', title: `${a.nome} · ${tamanhoLia(a.bytes)}` }, icone(iconeAnexo(a.tipo)), el('span', { text: a.nome })))) : null,
      el('p', { text: t.pergunta })), resp);
  }
  /** Pergunta da Lia em cartão (LíderHub: "Perguntas do Mike", chip do assunto, recolhível); a pessoa responde no chat. */
  function perguntaLia(q, chave) {
    // Fechado ou aberto continua igual quando a conversa é redesenhada (auditoria, 07/12/2026).
    return el('details', { slot: 'lia-perguntas', open: !LIA.perguntasFechadas.has(chave), on: { toggle: (e) => { if (e.currentTarget.open) LIA.perguntasFechadas.delete(chave); else LIA.perguntasFechadas.add(chave); } } },
      el('summary', {}, el('span', { slot: 'lia-pergunta-assunto', text: q.assunto }), el('span', { slot: 'lia-pergunta-texto', text: q.pergunta }), icone('chevron-down')),
      q.opcoes.length ? el('div', { slot: 'lia-pergunta-opcoes' }, q.opcoes.map((o) => el('button', { type: 'button', slot: 'lia-pilula', title: 'Responder com isto (dá para mudar antes de enviar)',
        on: { click: () => { const c = LIA.caixa; c.value = c.value.trim() ? `${c.value.trim()} ${o}` : o; c.dispatchEvent(new Event('input')); c.focus(); } } }, o))) : null);
  }
  function raciocinioLia(t) {
    const aberto = LIA.abertos.has(t.execucao);
    const gatilho = el('button', { type: 'button', slot: 'lia-pensou', 'aria-expanded': String(aberto), on: { click: () => { if (aberto) LIA.abertos.delete(t.execucao); else LIA.abertos.add(t.execucao); desenharLia(); } } },
      avatarLia(18), el('span', { text: `Pensou por ${segLia(t.duracao_ms)} · ${plural(t.consultas || 0, 'consulta')}` }), icone('chevron-down'));
    if (!aberto) return el('div', { slot: 'lia-raciocinio' }, gatilho);
    const passos = [...(t.pensamento || []).map((p) => el('li', { slot: 'lia-passo', 'data-tipo': 'pensamento' }, markdownLia(p))),
      ...(t.passos || []).map((p, i) => { const k = `${t.execucao}:${i}`; return el('li', { slot: 'lia-passo', 'data-tipo': 'ferramenta' }, el('details', { open: LIA.passosAbertos.has(k), on: { toggle: (e) => { if (e.currentTarget.open) LIA.passosAbertos.add(k); else LIA.passosAbertos.delete(k); } } }, el('summary', { text: p.texto }), el('code', { text: p.detalhe || 'Sem parâmetros' }))); })];
    return el('div', { slot: 'lia-raciocinio' }, gatilho, el('ol', { slot: 'lia-passos', 'aria-label': 'Passos da Lia' }, passos.length ? passos : [el('li', { slot: 'lia-passo', text: 'Respondeu sem consultar nada.' })]));
  }
  function acoesRespostaLia(t) {
    const marca = async (valor) => {
      try {
        const r = await api('/api/lia/avaliar', { method: 'POST', headers: { 'Content-Type': 'application/json', 'X-CSRF': SESSAO?.csrf || '' }, body: JSON.stringify({ conversa: LIA.conversa.id, execucao: t.execucao, valor: t.avaliacao === valor ? null : valor }) });
        LIA.conversa = r.conversa; desenharLia();
      } catch (e) { avisar(`Não registrou: ${e.message}`, null, null, true); }
    };
    const bt = (rotulo, ic, fn, pressed) => el('button', { type: 'button', slot: 'lia-icone', 'aria-label': rotulo, title: rotulo, 'aria-pressed': pressed == null ? null : String(pressed), on: { click: fn } }, icone(ic));
    return el('div', { slot: 'lia-acoes' },
      t.resposta ? bt('Copiar em Markdown', 'copy', () => copiar(t.resposta, 'Resposta copiada (Markdown).')) : null,
      MODO_API ? bt('Útil', 'thumbs-up', () => marca('util'), t.avaliacao === 'util') : null,
      MODO_API ? bt('Não útil', 'thumbs-down', () => marca('nao_util'), t.avaliacao === 'nao_util') : null,
      t.custo_usd != null ? el('span', { slot: 'lia-custo', title: `Esta resposta gastou ${usd(t.custo_usd)}` }, `Gasto ${usd(t.custo_usd)}`) : null);
  }
  const anexoDaConversaLia = (id) => LIA.conversa?.turnos.flatMap((t) => t.anexos || []).find((a) => a.id === id);
  function propostaLia(t, p) {
    const k = caso(p.caso);
    const nomeK = k ? semFict(k.apelido) : p.caso;
    const frase = p.acao === 'juntar' ? `“${anexoDaConversaLia(p.anexo)?.nome || p.anexo}” vai para documentos/00-recebidos de ${nomeK} (o Organizador documental classifica depois).`
      : p.acao === 'anotar' ? `Em ${nomeK}: “${p.texto}”`
      : p.acao === 'remarcar' ? `Próxima ação de ${nomeK} para ${dataBR(p.data)}${p.descricao ? `: ${p.descricao}` : ''}`
        : `${p.agente ? `Especialista: ${NOMES_ESPECIALISTA[p.agente] || p.agente}` : `Método: ${NOMES_METODO[p.metodo] || p.metodo}`} no caso ${nomeK}${p.texto ? ` — ${p.texto}` : ''}`;
    const vencida = p.situacao === 'expirada' || (p.situacao === 'aberta' && p.expira_em && Date.parse(p.expira_em) <= Date.now());
    const semCaso = p.situacao === 'aberta' && !vencida && MODO_API && !k;
    const pe = semCaso ? el('p', { slot: 'lia-proposta-fim', 'data-estado': 'urgente' }, icone('triangle-exclamation-point'), `O caso ${p.caso} não está no painel. Peça de novo à Lia citando o caso com @.`)
      : p.situacao === 'confirmada' ? el('p', { slot: 'lia-proposta-fim', 'data-estado': 'assinado' }, icone('circle-check'), 'Feito por você.')
      : p.situacao === 'descartada' ? el('p', { slot: 'lia-proposta-fim', class: 'suave' }, icone('circle-x'), 'Descartada.')
        : vencida ? el('p', { slot: 'lia-proposta-fim', class: 'suave' }, icone('clock'), 'Expirou. Peça de novo à Lia se ainda quiser.')
          : el('div', { slot: 'lia-proposta-botoes' },
            el('button', { slot: 'button', type: 'button', 'data-variante': 'primario', on: { click: (e) => confirmarPropostaLia(t, p, e.currentTarget) } }, icone('check'), 'Confirmar'),
            el('button', { slot: 'button', type: 'button', 'data-variante': 'contorno', on: { click: () => marcarPropostaLia(t, p, 'descartada') } }, 'Descartar'),
            el('span', { class: 'peq suave', text: `vale até ${new Date(p.expira_em).toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' })}` }));
    if (p.situacao === 'aberta' && !vencida && p.expira_em) { clearTimeout(LIA.tExpira); LIA.tExpira = setTimeout(() => { if (LIA.conversa) desenharLia(); }, Math.max(1000, Date.parse(p.expira_em) - Date.now() + 500)); }
    return el('div', { slot: 'lia-proposta', 'data-situacao': semCaso ? 'invalida' : vencida ? 'expirada' : p.situacao },
      el('strong', { slot: 'lia-proposta-titulo', text: NOMES_ACAO_LIA[p.acao] || p.acao }), el('p', { text: frase }), pe);
  }
  /**
   * Confirmar é feito pelo servidor (auditoria, 07/12/2026): ele confere o prazo, faz a ação montada da resposta guardada
   * da Lia e marca a proposta, uma vez só. Antes, a tela fazia a ação e depois marcava; se o prazo vencesse no meio, a
   * ação ficava feita com o cartão dizendo "Expirou", e duas abas gravavam duas vezes.
   */
  async function confirmarPropostaLia(t, p, bt) {
    if (p.expira_em && Date.parse(p.expira_em) <= Date.now()) { desenharLia(); return; }
    bt.disabled = true;
    try {
      const r = await api('/api/lia/proposta/confirmar', { method: 'POST', headers: { 'Content-Type': 'application/json', 'X-CSRF': SESSAO?.csrf || '' }, body: JSON.stringify({ conversa: LIA.conversa.id, execucao: t.execucao, indice: p.indice }) });
      avisar(r.mensagem || 'Feito.');
      LIA.conversa = r.conversa;
      desenharLia();
      await atualizar(true);
    } catch (e) { avisar(`Não fez: ${e.message}`, null, null, true); await abrirConversaLia(LIA.conversa.id); }
  }
  async function marcarPropostaLia(t, p, situacao) {
    try {
      const r = await api('/api/lia/proposta', { method: 'POST', headers: { 'Content-Type': 'application/json', 'X-CSRF': SESSAO?.csrf || '' }, body: JSON.stringify({ conversa: LIA.conversa.id, execucao: t.execucao, indice: p.indice, situacao }) });
      LIA.conversa = r.conversa;
    } catch (e) { avisar(e.message, null, null, true); await abrirConversaLia(LIA.conversa.id); return; }
    desenharLia();
  }

  function desenharHistLia() {
    if (!MODO_API) { LIA.histLista.replaceChildren(el('p', { class: 'peq suave', text: 'No protótipo não há conversas guardadas.' })); return; }
    const l = LIA.lista;
    if (!l) { LIA.histLista.replaceChildren(el('p', { class: 'peq suave', text: 'Lendo…' })); return; }
    if (!l.length) { LIA.histLista.replaceChildren(el('p', { class: 'peq suave', text: LIA.busca ? 'Nenhuma conversa com esse texto.' : 'Nenhuma conversa ainda.' })); return; }
    const grupos = [];
    for (const c of l) { const g = grupoLia(c.ultima_em); (grupos.find((x) => x.nome === g) || grupos[grupos.push({ nome: g, l: [] }) - 1]).l.push(c); }
    LIA.histLista.replaceChildren(...grupos.map((g) => el('section', { 'aria-label': g.nome }, el('h4', { slot: 'lia-hist-grupo', text: g.nome }),
      g.l.map((c) => el('div', { slot: 'lia-hist-item', 'aria-current': LIA.conversa?.id === c.id ? 'true' : null },
        el('button', { type: 'button', on: { click: () => abrirConversaLia(c.id) } }, el('span', { slot: 'lia-hist-titulo', text: c.titulo }),
          el('span', { class: 'suave', text: [c.custo_usd ? usd(c.custo_usd) : '', horaLia(c.ultima_em)].filter(Boolean).join(' · ') })),
        el('button', { type: 'button', slot: 'lia-apagar', 'aria-label': `Apagar: ${c.titulo}`, title: 'Apagar', on: { click: () => apagarConversaLia(c) } }, icone('trash')))))));
  }
  async function lerListaLia() {
    if (!MODO_API) return;
    try {
      const r = await api(`/api/lia/conversas?busca=${encodeURIComponent(LIA.busca || '')}`);
      if (r.executor) EXECUTOR = r.executor;
      LIA.lista = r.conversas;
    } catch { LIA.lista = LIA.lista || []; }
    if (LIA.vista === 'inicio' && !LIA.conversa) desenharLia(); else desenharHistLia();
  }
  async function abrirConversaLia(id) {
    clearTimeout(LIA.timer);
    try {
      const antes = LIA.conversa;
      const nova = await api(`/api/lia/conversa?id=${encodeURIComponent(id)}`);
      const mesma = antes?.id === nova.id && LIA.vista === 'conversa';
      // Enquanto a Lia pensa, a tela relê a cada 1,5 s: só redesenha se algo mudou (texto selecionado e passos abertos
      // ficam como estão) e avisa o leitor de tela uma vez, quando a resposta chega.
      const igual = mesma && JSON.stringify(antes) === JSON.stringify(nova);
      const pensava = mesma && antes.turnos.some((t) => ['na_fila', 'rodando'].includes(t.estado));
      LIA.conversa = nova;
      if (!mesma) LIA.rolarFim = true;
      LIA.vista = 'conversa';
      if (!igual) desenharLia();
      const ultimo = nova.turnos.at(-1);
      if (pensava && ultimo && !['na_fila', 'rodando'].includes(ultimo.estado)) LIA.vivo.textContent = ultimo.resposta ? 'A Lia respondeu.' : `A Lia não respondeu: ${ultimo.erro || 'sem resposta'}.`;
      if (LIA.conversa.turnos.some((t) => ['na_fila', 'rodando'].includes(t.estado))) LIA.timer = setTimeout(() => abrirConversaLia(id), 1500);
      else if (LIA.conversa.turnos.at(-1)?.estado && LIA.lista) lerListaLia();
    } catch (e) { avisar(`Não consegui ler a conversa: ${e.message}`, null, null, true); }
  }
  function apagarConversaLia(c) {
    const d = el('dialog', { slot: 'dialog', role: 'alertdialog', 'aria-labelledby': 'lia-apagar-t' }, el('form', { method: 'dialog' },
      el('div', { slot: 'dialog-corpo' }, el('h2', { id: 'lia-apagar-t', text: 'Apagar a conversa?' }), el('p', { class: 'suave', text: `“${c.titulo}” e as respostas dela saem do painel. Não dá para desfazer.` })),
      el('div', { slot: 'dialog-pe' }, el('button', { slot: 'button', 'data-variante': 'contorno', type: 'submit', value: 'nao' }, 'Cancelar'), el('button', { slot: 'button', 'data-variante': 'perigo', type: 'submit', value: 'sim' }, 'Apagar'))));
    d.addEventListener('close', async () => {
      d.remove();
      if (d.returnValue !== 'sim') return;
      try {
        await api('/api/lia/apagar', { method: 'POST', headers: { 'Content-Type': 'application/json', 'X-CSRF': SESSAO?.csrf || '' }, body: JSON.stringify({ conversa: c.id }) });
        if (LIA.conversa?.id === c.id) { LIA.conversa = null; if (LIA.vista === 'conversa') LIA.vista = 'inicio'; }
        avisar('Conversa apagada.');
        await lerListaLia();
        desenharLia();
      } catch (e) { avisar(`Não apagou: ${e.message}`, null, null, true); }
    });
    (LIA.no.closest('dialog') || document.body).append(d);
    abrirPergunta(d, 'nao');
  }
  async function enviarLia(texto) {
    const msg = String(texto ?? LIA.caixa.value).trim();
    const anexos = texto == null ? LIA.anexos.filter((a) => a.id) : [];
    if (!msg && !anexos.length) return;
    if (!podeFalarLia()) { avisar(motivoLia()); return; }
    if (LIA.anexos.some((a) => a.estado === 'enviando')) { avisar('Espere os anexos terminarem de subir.'); return; }
    const k = casoDaRota(rota());
    const citados = [...LIA.mencoes].filter(([rotulo]) => msg.includes(`@${rotulo}`)).map(([, id]) => id);
    const mencoes = citados.filter((id) => !ID_CONTATO_LIA.test(id));
    const contatos = citados.filter((id) => ID_CONTATO_LIA.test(id));
    LIA.enviar.disabled = true;
    try {
      const r = await api('/api/lia/perguntar', { method: 'POST', headers: { 'Content-Type': 'application/json', 'X-CSRF': SESSAO?.csrf || '' },
        body: JSON.stringify({ mensagem: msg, tela: telaAtualLia(), ...(k ? { caso: k.id } : {}), mencoes, contatos, anexos: anexos.map((a) => a.id), ...(LIA.conversa ? { conversa: LIA.conversa.id } : {}) }) });
      if (texto == null) { LIA.caixa.value = ''; LIA.caixa.style.height = ''; LIA.anexos = []; desenharChipsLia(); }
      LIA.conversa = r.conversa; LIA.vista = 'conversa'; LIA.rolarFim = true;
      desenharLia();
      abrirConversaLia(r.conversa.id);
    } catch (e) { avisar(`Não enviou: ${e.message}`, null, null, true); desenharLia(); }
  }

  // ---------- Lia: anexos e ditado (referencias/lia.md) ----------
  /** [Enviar] ligado com texto ou anexo pronto, sem resposta rodando, sem anexo subindo e sem gravar (LíderHub: desligado vazio). */
  function atualizarEnviarLia() {
    if (!LIA.no) return;
    const rodando = LIA.conversa?.turnos.some((t) => ['na_fila', 'rodando'].includes(t.estado));
    const tem = LIA.caixa.value.trim() || LIA.anexos.some((a) => a.id);
    LIA.enviar.disabled = !tem || rodando || Boolean(motivoLia()) || LIA.anexos.some((a) => a.estado === 'enviando') || Boolean(LIA.gravacao) || LIA.transcrevendo;
    const semDitado = MODO_API && SESSAO?.papel === 'advogada' && LIA.ditado && !LIA.ditado.pronto;
    LIA.microfone.toggleAttribute('data-indisponivel', Boolean(semDitado));
    LIA.microfone.toggleAttribute('aria-description', false);
    if (semDitado) LIA.microfone.setAttribute('aria-description', `Indisponível: ${LIA.ditado.motivo}`);
    LIA.microfone.title = LIA.gravacao ? 'Parar e transcrever (Esc cancela)' : LIA.transcrevendo ? 'Transcrevendo…' : semDitado ? `Ditado indisponível: ${LIA.ditado.motivo}` : 'Gravar áudio: dite a pergunta (transcrita neste computador)';
  }
  /** Fichas dos anexos acima da caixa: ícone do tipo, nome, tamanho, subindo ou com erro, e [x] para tirar. */
  function desenharChipsLia() {
    // Item 184 (LíderHub: menções coloridas pelo tipo, com valor trocável no chip): cada @ citado vira um chip (caso ou
    // contato), que tira a menção do texto (x) ou troca por outra (clique no nome).
    const texto = LIA.caixa?.value || '';
    const citadas = [...LIA.mencoes].filter(([r]) => texto.includes(`@${r}`));
    LIA.chips.hidden = !LIA.anexos.length && !citadas.length;
    const tirar = (r, trocar) => {
      const c = LIA.caixa; const i = c.value.indexOf(`@${r}`);
      if (i < 0) return;
      c.value = `${c.value.slice(0, i)}${trocar ? '@' : ''}${c.value.slice(i + r.length + 1).replace(/^ /, trocar ? '' : ' ').replace(/^ /, '')}`;
      LIA.mencoes.delete(r);
      c.focus(); c.selectionStart = c.selectionEnd = i + (trocar ? 1 : 0);
      c.dispatchEvent(new Event('input'));
      if (trocar) olharMencao();
    };
    const chipsMencao = citadas.map(([r, id]) => { const contato = (D.contatos || []).some((x) => x.id === id); return el('div', { slot: 'lia-chip-mencao', 'data-tipo': contato ? 'contato' : 'caso' },
      el('button', { type: 'button', title: 'Trocar por outro', 'aria-label': `${contato ? 'Contato' : 'Caso'} ${r.replace(/-/g, ' ')}. Trocar`, on: { click: () => tirar(r, true) } }, icone(contato ? 'message-circle' : 'briefcase'), el('span', { text: r.replace(/-/g, ' ') })),
      el('button', { type: 'button', 'aria-label': `Tirar a menção ${r.replace(/-/g, ' ')}`, title: 'Tirar', on: { click: () => tirar(r, false) } }, icone('x'))); });
    LIA.chips.replaceChildren(...chipsMencao, ...LIA.anexos.map((a) => el('div', { slot: 'lia-anexo', 'data-estado': a.estado, title: a.erro || `${a.nome} · ${tamanhoLia(a.bytes)}` },
      icone(a.estado === 'enviando' ? 'loader-circle' : a.estado === 'erro' ? 'triangle-exclamation-point' : iconeAnexo(a.tipo)),
      el('span', { slot: 'lia-anexo-nome', text: a.nome }), el('span', { class: 'suave', text: a.estado === 'erro' ? 'não subiu' : tamanhoLia(a.bytes) }),
      el('button', { type: 'button', 'aria-label': `Tirar ${a.nome}`, title: 'Tirar', on: { click: () => { LIA.anexos = LIA.anexos.filter((x) => x !== a); desenharChipsLia(); LIA.caixa.focus(); } } }, icone('x')))));
    atualizarEnviarLia();
  }
  /** Sobe os arquivos escolhidos (cada um vira um anexo solto da pessoa no servidor, até a pergunta sair). */
  async function anexarLia(arquivos) {
    if (!podeFalarLia()) { avisar(motivoLia()); return; }
    const vagas = LIA_ANEXOS.max - LIA.anexos.length;
    if (arquivos.length > vagas) avisar(`Até ${LIA_ANEXOS.max} anexos por mensagem${vagas > 0 ? `: entraram só ${vagas}` : ''}.`, null, null, true);
    for (const f of arquivos.slice(0, Math.max(0, vagas))) {
      const a = { nome: f.name || 'anexo', bytes: f.size, tipo: '', estado: 'enviando' };
      if (f.size > LIA_ANEXOS.limite(a.nome)) { avisar(`${a.nome}: grande demais. ${LIA_ANEXOS.dica}`, null, null, true); continue; }
      if (LIA.anexos.reduce((t, x) => t + x.bytes, 0) + f.size > LIA_ANEXOS.total) { avisar('Os anexos passam de 15 MB nesta mensagem.', null, null, true); break; }
      LIA.anexos.push(a);
      desenharChipsLia();
      try {
        const r = await api(`/api/lia/anexo?nome=${encodeURIComponent(a.nome)}`, { method: 'POST', headers: { 'Content-Type': f.type || 'application/octet-stream', 'X-CSRF': SESSAO?.csrf || '' }, body: f });
        Object.assign(a, r.anexo, { estado: 'pronto' });
        LIA.vivo.textContent = `Anexado: ${a.nome}`;
      } catch (e) { Object.assign(a, { estado: 'erro', erro: e.message }); avisar(`${a.nome}: ${e.message}`, null, null, true); }
      desenharChipsLia();
    }
  }
  /** WAV PCM 16 bits mono, 16 kHz (o que o whisper.cpp lê), a partir das amostras do microfone. */
  function wavLia(pedacos, taxa) {
    const total = pedacos.reduce((t, p) => t + p.length, 0);
    const entrada = new Float32Array(total);
    let o = 0;
    for (const p of pedacos) { entrada.set(p, o); o += p.length; }
    const passo = taxa / 16000;
    const n = Math.floor(total / passo);
    const buf = new ArrayBuffer(44 + n * 2);
    const v = new DataView(buf);
    const txt = (i, t) => { for (let k = 0; k < t.length; k++) v.setUint8(i + k, t.charCodeAt(k)); };
    txt(0, 'RIFF'); v.setUint32(4, 36 + n * 2, true); txt(8, 'WAVE'); txt(12, 'fmt '); v.setUint32(16, 16, true); v.setUint16(20, 1, true); v.setUint16(22, 1, true);
    v.setUint32(24, 16000, true); v.setUint32(28, 32000, true); v.setUint16(32, 2, true); v.setUint16(34, 16, true); txt(36, 'data'); v.setUint32(40, n * 2, true);
    for (let i = 0; i < n; i++) {
      const ini = Math.floor(i * passo);
      const fim = Math.min(total, Math.floor((i + 1) * passo));
      let soma = 0;
      for (let k = ini; k < fim; k++) soma += entrada[k];
      const x = Math.max(-1, Math.min(1, soma / Math.max(1, fim - ini)));
      v.setInt16(44 + i * 2, x < 0 ? x * 0x8000 : x * 0x7fff, true);
    }
    return new Blob([buf], { type: 'audio/wav' });
  }
  /** Gravar áudio: liga o microfone; clicar de novo para e transcreve; Esc cancela. Até 2 min. */
  async function alternarDitado() {
    if (LIA.gravacao) { pararDitado(true); return; }
    if (LIA.transcrevendo) return;
    if (!podeFalarLia()) { avisar(motivoLia()); return; }
    if (LIA.ditado && !LIA.ditado.pronto) { avisar(`Ditado indisponível: ${LIA.ditado.motivo}`, 'adv ditar --verificar', null, true); return; }
    if (!navigator.mediaDevices?.getUserMedia) { avisar('Este navegador não grava áudio aqui (precisa de https ou do endereço local).', null, null, true); return; }
    let stream;
    try { stream = await navigator.mediaDevices.getUserMedia({ audio: { channelCount: 1, echoCancellation: true, noiseSuppression: true } }); }
    catch { avisar('Sem acesso ao microfone. Libere o microfone para este endereço no navegador.', null, null, true); return; }
    const ctx = new AudioContext();
    const fonte = ctx.createMediaStreamSource(stream);
    const proc = ctx.createScriptProcessor(4096, 1, 1);
    const pedacos = [];
    proc.onaudioprocess = (e) => pedacos.push(new Float32Array(e.inputBuffer.getChannelData(0)));
    fonte.connect(proc); proc.connect(ctx.destination);
    const inicio = Date.now();
    const tique = () => {
      const s = Math.floor((Date.now() - inicio) / 1000);
      LIA.tempoDitado.textContent = `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
      if (s >= LIA_DITADO_MAX_S) pararDitado(true);
    };
    LIA.gravacao = { stream, ctx, proc, fonte, pedacos, taxa: ctx.sampleRate, timer: setInterval(tique, 250) };
    tique();
    LIA.tempoDitado.hidden = false;
    LIA.microfone.setAttribute('aria-pressed', 'true');
    LIA.microfone.setAttribute('aria-label', 'Parar e transcrever');
    LIA.microfone.replaceChildren(icone('square'));
    LIA.vivo.textContent = 'Gravando. Clique de novo para parar; Esc cancela.';
    atualizarEnviarLia();
  }
  /** Para o microfone; com `transcrever`, manda o WAV ao servidor (adv ditar) e põe o texto na caixa para conferir. */
  async function pararDitado(transcrever) {
    const g = LIA.gravacao;
    if (!g) return;
    LIA.gravacao = null;
    clearInterval(g.timer);
    try { g.proc.disconnect(); g.fonte.disconnect(); } catch { /* já desligado */ }
    g.stream.getTracks().forEach((t) => t.stop());
    g.ctx.close().catch(() => {});
    LIA.tempoDitado.hidden = true;
    LIA.microfone.setAttribute('aria-pressed', 'false');
    LIA.microfone.setAttribute('aria-label', 'Gravar áudio');
    LIA.microfone.replaceChildren(icone('mic'));
    const segundos = g.pedacos.reduce((t, p) => t + p.length, 0) / g.taxa;
    if (!transcrever || segundos < 1) { LIA.vivo.textContent = transcrever ? 'Gravação curta demais: nada transcrito.' : 'Gravação cancelada.'; atualizarEnviarLia(); return; }
    LIA.transcrevendo = true;
    LIA.microfone.replaceChildren(icone('loader-circle'));
    LIA.microfone.setAttribute('aria-busy', 'true');
    LIA.vivo.textContent = 'Transcrevendo…';
    atualizarEnviarLia();
    try {
      const r = await api('/api/lia/ditado', { method: 'POST', headers: { 'Content-Type': 'audio/wav', 'X-CSRF': SESSAO?.csrf || '' }, body: wavLia(g.pedacos, g.taxa) });
      const t = String(r.texto || '').trim();
      if (!t) { avisar('Não entendi a fala. Tente de novo, mais perto do microfone.'); return; }
      const c = LIA.caixa;
      const p = c.selectionStart ?? c.value.length;
      const antes = c.value.slice(0, p);
      c.value = `${antes}${antes && !/\s$/.test(antes) ? ' ' : ''}${t}${c.value.slice(p)}`;
      c.dispatchEvent(new Event('input'));
      c.focus();
      LIA.vivo.textContent = `Ditado: ${t}`;
    } catch (e) { avisar(`Não transcreveu: ${e.message}`, null, null, true); }
    finally {
      LIA.transcrevendo = false;
      LIA.microfone.removeAttribute('aria-busy');
      LIA.microfone.replaceChildren(icone('mic'));
      atualizarEnviarLia();
    }
  }

  // "@" cita um caso ou um contato do WhatsApp (LíderHub: "@" abre um menu agrupado, um grupo por integração; aqui, Casos
  // e Contatos). O rótulo vai no texto; o id vai à parte (só ids, conferidos no servidor).
  function olharMencao() {
    const c = LIA.caixa;
    const m = c.value.slice(0, c.selectionStart ?? c.value.length).match(/(?:^|\s)@([^\s@]*)$/);
    if (!m) { fecharMencoes(); return; }
    const q = m[1].toLocaleLowerCase('pt-BR');
    const casa = (t, id) => !q || semFict(t).toLocaleLowerCase('pt-BR').replace(/\s+/g, '-').includes(q) || id.includes(q);
    const casos = ativos().filter((k) => casa(k.apelido, k.id)).slice(0, 5);
    const contatos = (D.contatos || []).filter((x) => x.nome && casa(x.nome, x.id)).slice(0, 4);
    // Rótulo único (auditoria, 07/12/2026): dois casos com o mesmo apelido ganham o começo do id, senão a segunda
    // menção tomava o lugar da primeira.
    const base = (t) => semFict(t).trim().replace(/\s+/g, '-');
    const rotulo = (t, id, todos) => (todos.filter((x) => base(x) === base(t)).length > 1 ? `${base(t)}-${id.slice(0, 8)}` : base(t));
    const nomesCasos = ativos().map((k) => k.apelido);
    const nomesContatos = (D.contatos || []).map((x) => x.nome || '');
    fecharMencoes();
    const escolher = (rotulo, id) => {
      const fim = c.selectionStart ?? c.value.length;
      const ini = c.value.slice(0, fim).lastIndexOf('@');
      c.value = `${c.value.slice(0, ini)}@${rotulo} ${c.value.slice(fim).replace(/^\s+/, '')}`;
      LIA.mencoes.set(rotulo, id);
      fecharMencoes();
      c.focus(); c.selectionStart = c.selectionEnd = ini + rotulo.length + 2;
      c.dispatchEvent(new Event('input'));
    };
    const opcao = (rotulo, id, ic, nome, apoio) => el('button', { type: 'button', slot: 'lia-mencao', role: 'option', on: {
      click: () => escolher(rotulo, id),
      keydown: (e) => {
        const todas = [...menu.querySelectorAll('[data-slot="lia-mencao"]')];
        const i = todas.indexOf(e.currentTarget);
        if (e.key === 'ArrowDown') { e.preventDefault(); todas[i + 1]?.focus(); }
        if (e.key === 'ArrowUp') { e.preventDefault(); (todas[i - 1] || c).focus(); }
      },
    } }, icone(ic), el('span', { text: nome }), el('span', { class: 'peq suave', text: apoio }));
    const grupo = (titulo, itens) => (itens.length ? el('div', { role: 'group', 'aria-label': titulo }, el('div', { slot: 'lia-mencoes-cab', text: titulo }), itens) : null);
    const menu = el('div', { slot: 'lia-mencoes', role: 'dialog', 'aria-label': 'Citar um caso ou um contato' },
      grupo('Casos', casos.map((k) => opcao(rotulo(k.apelido, k.id, nomesCasos), k.id, 'briefcase', semFict(k.apelido), nomeBeneficio(k.beneficio)))),
      grupo('Contatos do WhatsApp', contatos.map((x) => opcao(rotulo(x.nome, x.id, nomesContatos), x.id, 'message-circle', semFict(x.nome), N.FASES_WA?.[x.fase] || ''))),
      casos.length || contatos.length ? null : el('p', { class: 'peq suave', style: 'margin:4px 8px', text: 'Nenhum caso nem contato com esse nome.' }));
    // Enter escolhe a primeira: ela aparece marcada (auditoria, 07/12/2026).
    menu.querySelector('[data-slot="lia-mencao"]')?.setAttribute('data-ativo', '');
    LIA.menu = menu;
    LIA.composer.prepend(menu);
  }
  function fecharMencoes() { LIA.menu?.remove(); LIA.menu = null; }

  // O painel do caso é um diálogo modal: a doca entra nele ao abrir e volta ao corpo ao fechar.
  new MutationObserver(() => { if (liaAberta()) lugarDaLia(); }).observe(document.body, { childList: true });
