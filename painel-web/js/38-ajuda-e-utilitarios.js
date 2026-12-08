  // ---------- Ajuda (item 21: o [Docs] do LíderHub vira uma explicação curta de cada tela e a referência do adv) ----------
  function botaoAjuda(r) {
    const a = AJUDA[r[0]];
    return el('button', { type: 'button', slot: 'button', 'data-variante': 'fantasma', 'data-icone': true, 'aria-label': 'Ajuda', title: 'Ajuda', 'aria-haspopup': 'dialog', on: { click: (e) => popoverEm(e.currentTarget, 'ajuda', 'Ajuda', (_r, fechar) => [
      el('div', { slot: 'menu-cabecalho', 'data-titulo': true }, el('strong', { text: a ? 'Esta tela' : 'Ajuda' })),
      a ? el('p', { class: 'peq', style: 'padding:4px 8px', text: a[0] }) : null,
      a ? el('p', { class: 'peq suave', style: 'padding:0 8px 6px' }, 'No plugin: ', el('code', { text: a[1] })) : null,
      el('div', { slot: 'menu-separador' }),
      ...itensDeAjuda(fechar),
    ], 300) } }, icone('circle-question-mark'));
  }

  /**
   * Grupo Ajuda (itens 258, 263, 285 e 286, 0.142.0): o mesmo no menu [?], no menu da conta e na Início › Hoje.
   * `comLia`: põe "Pergunte à Lia" no começo (na Início).
   */
  function itensDeAjuda(fechar, { comLia = false } = {}) {
    const vai = (href, ic, t) => el('a', { slot: 'menu-item', href, on: { click: fechar } }, icone(ic), t);
    const faz = (ic, t, fn) => el('button', { type: 'button', slot: 'menu-item', on: { click: (e) => { fechar?.(); fn(e); } } }, icone(ic), t);
    return [
      comLia ? faz('sparkles', 'Pergunte à Lia', () => abrirLia()) : null,
      vai('#/escritorio/como-funciona', 'workflow', 'Como funciona'),
      vai('#/escritorio/como-funciona?ver=glossario', 'book-open', 'Glossário'),
      faz('keyboard', 'Atalhos de teclado', () => abrirAtalhos()),
      faz('compass', 'Fazer o tour', () => abrirTour()),
      vai('#/escritorio/primeiros-passos', 'milestone', 'Primeiros passos'),
      faz('bug', 'Relatar um problema', () => relatarProblema()),
    ].filter(Boolean);
  }

  // ---------- Relatar um problema (item 285): diagnóstico copiado, nada sai do computador ----------
  // Guarda só a mensagem e o lugar dos últimos erros do painel (nunca o conteúdo da tela nem dado de caso).
  const ERROS_DO_PAINEL = [];
  const guardarErro = (msg, onde) => { ERROS_DO_PAINEL.push(`${new Date().toISOString().slice(11, 19)} ${String(msg).slice(0, 160)}${onde ? ` (${onde})` : ''}`); if (ERROS_DO_PAINEL.length > 10) ERROS_DO_PAINEL.shift(); };
  addEventListener('error', (e) => guardarErro(e.message, e.filename ? `${e.filename.split('/').pop()}:${e.lineno}` : ''));
  addEventListener('unhandledrejection', (e) => guardarErro(e.reason?.message || e.reason || 'promessa recusada'));
  /** A tela sem o que identifica caso ou contato: só a seção e a subpágina conhecida. */
  function telaSemDado() {
    const r = rota();
    const sec = secoes().find((x) => x.id === r[0]);
    const sub = sec?.grupos.some((g) => g.itens.some((i) => i.id === r[1])) ? r[1] : r[1] ? '(item)' : '';
    return ['#', r[0], sub, r.length > 2 ? '…' : ''].filter(Boolean).join('/').replace('#/', '#/');
  }
  function diagnostico() {
    return [
      'Diagnóstico do painel do ADV (sem dado de cliente nem conteúdo de caso)',
      `Versão: ${VERSAO || (MODO_API ? 'desconhecida' : 'protótipo')}`,
      `Modo: ${MODO_API ? 'servidor' : 'protótipo'}${MODO_API ? ` · papel ${SESSAO?.papel || '—'}` : ''}`,
      `Tela: ${telaSemDado()}`,
      `Janela: ${innerWidth} × ${innerHeight} · escala ${devicePixelRatio} · tema ${document.documentElement.dataset.tema || 'sistema'}`,
      `Navegador: ${navigator.userAgent}`,
      `Quando: ${new Date().toISOString()}`,
      `Erros do painel: ${ERROS_DO_PAINEL.length ? '' : 'nenhum'}`,
      ...ERROS_DO_PAINEL.map((x) => `  ${x}`),
    ].join('\n');
  }
  function relatarProblema() {
    const texto = diagnostico();
    const d = el('dialog', { slot: 'dialog', 'aria-labelledby': 'dlg-t' }, el('form', { method: 'dialog' },
      el('div', { slot: 'dialog-corpo' }, el('h2', { id: 'dlg-t', text: 'Relatar um problema' }),
        el('p', { class: 'peq suave', text: 'Copie o diagnóstico e mande a quem cuida do painel, junto com o que você fazia. Nada sai do computador por aqui; o texto não leva nome, caso nem conversa.' }),
        el('pre', { slot: 'diagnostico', tabindex: '0', text: texto })),
      el('div', { slot: 'dialog-pe' },
        el('button', { slot: 'button', 'data-variante': 'contorno', type: 'submit' }, 'Fechar'),
        el('button', { slot: 'button', 'data-variante': 'primario', type: 'button', on: { click: () => copiar(texto, 'Diagnóstico copiado.') } }, icone('copy'), 'Copiar o diagnóstico'))));
    d.addEventListener('close', () => d.remove());
    document.body.append(d); d.showModal();
  }

  // ---------- Tour do painel (itens 259 a 263): 5 paradas no trilho, só no navegador, sem abrir nada ----------
  const TOUR = [
    ['atendimento', 'Conversas', 'Quem escreve no WhatsApp do escritório aparece aqui. A assistente atende e passa para uma pessoa quando precisa; o número no ícone é quem espera alguém da equipe.'],
    ['casos', 'Casos', 'Cada cliente vira um caso, que anda pelas etapas do funil até o fim. No Kanban você vê onde cada um está e o que falta.'],
    ['prazos', 'Prazos', 'Prazos dos processos, a agenda do escritório e as intimações do DJEN que a vigia leu. O vermelho vence logo.'],
    ['aprovacoes', 'Aprovações', 'Nada sai sem a advogada: peças, contratos e propostas esperam aqui a decisão, com o texto que foi lido.'],
    ['lia', 'Lia', 'A Lia é a assistente do painel: pergunte sobre um caso, um prazo ou como fazer algo. Atalho: Ctrl + I.'],
  ];
  const CHAVE_TOUR = 'adv-tour-visto';
  const tourVisto = () => { try { return Boolean(localStorage.getItem(CHAVE_TOUR)); } catch { return true; } };
  function alvoDoTour(id) {
    if (id === 'lia') return document.querySelector('[data-slot="lia-botao"]');
    return [...document.querySelectorAll('[data-slot="app-rail"] [data-slot="rail-item"]')].find((a) => a.getAttribute('href')?.startsWith(`#/${id}`) && a.offsetParent)
      || document.querySelector(`[data-slot="app-rail"] [data-secao="${id}"]`);
  }
  function abrirTour() {
    document.querySelector('[data-slot="tour"]')?.remove();
    const volta = document.activeElement instanceof HTMLElement ? document.activeElement : null;
    const hashAntes = location.hash;
    let i = 0;
    const holofote = el('div', { slot: 'tour-holofote', 'aria-hidden': 'true' });
    const texto = el('p', { 'aria-live': 'polite' });
    const titulo = el('h2', { id: 'tour-t' });
    const passo = el('span', { class: 'peq suave' });
    const bAnt = el('button', { type: 'button', slot: 'button', 'data-variante': 'contorno', 'data-tamanho': 'm', on: { click: () => mostrar(i - 1) } }, 'Voltar');
    const bProx = el('button', { type: 'button', slot: 'button', 'data-variante': 'primario', 'data-tamanho': 'm', on: { click: () => (i < TOUR.length - 1 ? mostrar(i + 1) : fechar()) } });
    const cartao = el('div', { slot: 'tour-cartao', role: 'dialog', 'aria-modal': 'true', 'aria-labelledby': 'tour-t' },
      el('div', { class: 'linha', style: 'justify-content:space-between' }, passo, el('button', { type: 'button', slot: 'button', 'data-variante': 'fantasma', 'data-icone': true, 'aria-label': 'Sair do tour', title: 'Sair do tour', on: { click: () => fechar() } }, icone('x'))),
      titulo, texto,
      el('div', { class: 'linha', style: 'justify-content:flex-end;gap:8px' }, bAnt, bProx));
    const raiz = el('div', { slot: 'tour' }, holofote, cartao);
    function mostrar(n) {
      i = Math.max(0, Math.min(TOUR.length - 1, n));
      const [id, t, d] = TOUR[i];
      titulo.textContent = t; texto.textContent = d; passo.textContent = `${i + 1} de ${TOUR.length}`;
      bAnt.disabled = i === 0; bProx.textContent = i === TOUR.length - 1 ? 'Concluir' : 'Próximo';
      const alvo = alvoDoTour(id);
      const r = alvo?.getBoundingClientRect();
      if (r && r.width) {
        Object.assign(holofote.style, { display: '', left: `${r.left - 4}px`, top: `${r.top - 4}px`, width: `${r.width + 8}px`, height: `${r.height + 8}px` });
        const larg = Math.min(352, innerWidth - 16);
        const esq = r.right + 12 + larg < innerWidth ? r.right + 12 : Math.max(8, Math.min(innerWidth - larg - 8, r.left));
        const emCima = r.right + 12 + larg >= innerWidth && r.top > innerHeight / 2;
        Object.assign(cartao.style, { left: `${esq}px`, width: `${larg}px`, top: emCima ? 'auto' : `${Math.max(8, Math.min(innerHeight - 220, r.right + 12 + larg < innerWidth ? r.top : r.bottom + 12))}px`, bottom: emCima ? `${innerHeight - r.top + 12}px` : 'auto' });
      } else {
        holofote.style.display = 'none';
        Object.assign(cartao.style, { left: '50%', top: '30%', bottom: 'auto', width: `${Math.min(352, innerWidth - 16)}px`, transform: 'translateX(-50%)' });
      }
      if (r && r.width) cartao.style.transform = '';
      bProx.focus();
    }
    function fechar() {
      raiz.remove();
      removeEventListener('keydown', tecla, true);
      try { localStorage.setItem(CHAVE_TOUR, new Date().toISOString()); } catch { /* sem armazenamento */ }
      document.querySelector('[data-slot="tour-convite"]')?.remove();
      // Volta para a tela e o botão de onde saiu (item 262): o tour não navega, mas a pessoa pode ter clicado num link.
      if (location.hash !== hashAntes) location.hash = hashAntes;
      (volta?.isConnected ? volta : document.querySelector('[data-slot="header-acoes"] [aria-label="Ajuda"]'))?.focus();
    }
    // Foco preso no cartão (item 260); Esc sai; setas andam.
    function tecla(e) {
      if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); fechar(); return; }
      if (e.key === 'ArrowRight' && !e.target.closest('input,textarea')) { e.preventDefault(); if (i < TOUR.length - 1) mostrar(i + 1); return; }
      if (e.key === 'ArrowLeft' && !e.target.closest('input,textarea')) { e.preventDefault(); mostrar(i - 1); return; }
      if (e.key !== 'Tab') return;
      const f = [...cartao.querySelectorAll('button:not([disabled])')];
      const k = f.indexOf(document.activeElement);
      if (k < 0 || (e.shiftKey && k === 0) || (!e.shiftKey && k === f.length - 1)) { e.preventDefault(); (e.shiftKey ? f.at(-1) : f[0]).focus(); }
    }
    addEventListener('keydown', tecla, true);
    document.body.append(raiz);
    mostrar(0);
  }
  /** Convite discreto na primeira entrada da pessoa (item 263): nunca abre o tour sozinho. */
  function conviteTour() {
    if (tourVisto()) return null;
    const c = el('div', { slot: 'tour-convite', role: 'status' }, icone('compass'),
      el('span', { text: 'Primeira vez por aqui? Um tour de 5 passos mostra onde fica cada coisa.' }),
      el('button', { type: 'button', slot: 'button', 'data-variante': 'primario', 'data-tamanho': 'm', on: { click: () => abrirTour() } }, 'Fazer o tour'),
      el('button', { type: 'button', slot: 'button', 'data-variante': 'fantasma', 'data-tamanho': 'm', on: { click: () => { try { localStorage.setItem(CHAVE_TOUR, 'dispensado'); } catch { /* */ } c.remove(); } } }, 'Agora não'));
    return c;
  }

  // ---------- Avisos do painel (item 32: chip com popover, como "Você está offline") ----------
  function avisosDoPainel() {
    const l = [];
    if (E.falhaLeitura) l.push({ t: 'O painel não conseguiu reler o escritório', d: E.falhaLeitura, acao: ['Tentar de novo', () => atualizar(true)] });
    const im = D.intimacoes;
    if (im && im.ultima_leitura && (Date.now() - Date.parse(im.ultima_leitura)) / 86_400_000 > 2) l.push({ t: 'A vigia do DJEN não roda há mais de 2 dias', d: `Última leitura: ${dataBR(im.ultima_leitura)}. Intimações novas podem estar fora do painel. Rode adv vigia no terminal.`, href: '#/prazos/intimacoes', rotulo: 'Ver as intimações' });
    const c = D.config;
    if (c?.backup && c.ultimo_backup && (Date.now() - Date.parse(c.ultimo_backup)) / 86_400_000 > 7) l.push({ t: 'Backup com mais de 7 dias', d: `Último: ${dataBR(c.ultimo_backup)}. Rode adv backup.`, href: '#/config/escritorio', rotulo: 'Ver o escritório' });
    const semAcao = ativos().filter((x) => !x.proxima_acao?.descricao).length;
    // Auditoria de UX (04/12/2026): um aviso que nunca sai deixa de ser visto. Este pode ser dispensado e volta quando o
    // número de casos sem próxima ação passa do que estava ao dispensar (guardado só neste navegador).
    const dispensado = Number(localStorage.getItem('adv-aviso-sem-acao') ?? -1);
    if (dispensado > semAcao) localStorage.setItem('adv-aviso-sem-acao', String(semAcao));
    if (semAcao && semAcao > dispensado) l.push({ t: `${semAcao} caso${semAcao > 1 ? 's' : ''} sem próxima ação`, d: 'Caso sem próxima ação some da rotina de todo mundo. Defina o que fazer e quando.', href: '#/casos/sem-acao', rotulo: 'Ver os casos', dispensar: () => localStorage.setItem('adv-aviso-sem-acao', String(semAcao)) });
    if (!E.alertas && lerNotif().some((n) => !n.lida && n.tipo === 'prazo')) l.push({ t: 'Sons desligados com prazo urgente não lido', d: 'Ligue os sons no trilho para ser avisada na hora.', acao: ['Ligar sons', () => { E.alertas = true; tocar('bip', 0.01); desenhar(); }] });
    return l;
  }
  /** Um aviso do painel, com a ação que resolve (vai no sino). */
  function itemAviso(a, fechar) {
    return el('div', { slot: 'notif-item', style: 'grid-template-columns:24px 1fr' }, el('span', { slot: 'report-stat-icone', style: 'color:var(--pendente-ink)' }, icone('triangle-exclamation-point')),
      el('div', {}, el('div', { style: 'font-weight:600', text: a.t }), el('div', { class: 'peq suave', text: a.d }),
        el('div', { class: 'linha', style: 'margin-top:6px;gap:6px' },
          a.acao ? el('button', { type: 'button', slot: 'button', 'data-variante': 'contorno', on: { click: () => { fechar(); a.acao[1](); } } }, a.acao[0]) : a.href ? el('a', { slot: 'button', 'data-variante': 'contorno', href: a.href, on: { click: fechar } }, a.rotulo || 'Ver', icone('arrow-right')) : null,
          a.dispensar ? el('button', { type: 'button', slot: 'button', 'data-variante': 'fantasma', title: 'Volta se aparecer mais um caso sem próxima ação', on: { click: () => { a.dispensar(); fechar(); desenhar(); } } }, 'Dispensar') : null)));
  }


  // ---------- Listas numa linha só (04/12/2026): a célula cortada com … mostra o texto inteiro na dica ----------
  document.addEventListener('mouseover', (e) => {
    const td = e.target.closest?.('[data-slot="record-table"] td');
    if (!td || td.hasAttribute('title') || td.dataset.dica) return;
    const cortada = [td, ...td.querySelectorAll('*')].some((x) => x.scrollWidth > x.clientWidth + 1 && getComputedStyle(x).textOverflow === 'ellipsis');
    if (!cortada) return;
    const copia = td.cloneNode(true);
    copia.querySelectorAll('div.peq, [data-slot="caso-beneficio"]').forEach((d) => d.prepend(' · ')); // o detalhe que segue na mesma linha
    copia.querySelectorAll('.sr').forEach((d) => d.remove());
    const texto = copia.textContent.replace(/\s+/g, ' ').trim();
    if (texto) { td.title = texto; td.dataset.dica = '1'; }
  });

  // ---------- Cartão da pessoa ao passar o mouse no avatar (item 33: LíderHub hover-card) ----------
  let cartaoPessoa = null;
  document.addEventListener('mouseover', (e) => {
    const a = e.target.closest?.('[data-pessoa]');
    if (!a) { cartaoPessoa?.remove(); cartaoPessoa = null; return; }
    if (cartaoPessoa?.dataset.para === a.dataset.pessoa) return;
    cartaoPessoa?.remove();
    const nome = a.dataset.pessoa;
    const meus = ativos().filter((c) => c.responsavel === nome);
    const u = (D.usuarios || []).find((x) => semFict(x.nome) === semFict(nome));
    const r = a.getBoundingClientRect();
    cartaoPessoa = el('div', { slot: 'hover-card', 'data-para': nome, role: 'tooltip', style: `left:${Math.round(Math.min(r.left, innerWidth - 260))}px;top:${Math.round(r.bottom + 6 > innerHeight - 120 ? r.top - 110 : r.bottom + 6)}px` },
      el('div', { class: 'linha' }, avatar(nome), el('div', {}, el('strong', {}, ...fict(nome)), el('div', { class: 'peq suave', text: u ? (u.papel === 'advogada' ? 'Advogada' : 'Equipe') : 'Equipe' }))),
      el('div', { class: 'peq', text: `${meus.length} caso${meus.length === 1 ? '' : 's'} em andamento · ${((u) => `${u} urgente${u === 1 ? '' : 's'}`)(meus.filter((c) => estadoCaso(c) === 'urgente').length)} · ${meus.filter(acimaDaMeta).length} acima da meta` }));
    document.body.append(cartaoPessoa);
  });

  // ---------- Busca agrupada (item 90) ----------
  function itensBusca(q, aoEscolher, aoSeta) {
    const casos = D.casos.filter((c) => `${semFict(c.apelido)} ${c.id}`.toLowerCase().includes(q)).slice(0, 5);
    const contatos = D.contatos.filter((c) => semFict(c.nome).toLowerCase().includes(q)).slice(0, 5);
    const modelos = (D.modelos || []).filter((m) => !detalheModelo(m).arquivado && m.includes(q.replace(/\s+/g, '-'))).slice(0, 4);
    const grupo = (titulo, itens) => (itens.length ? [el('div', { slot: 'busca-grupo', text: titulo }), ...itens] : []);
    const item = (href, ic, t, sub) => el('a', { href, slot: 'busca-item', on: { click: () => aoEscolher?.(), keydown: (e) => aoSeta?.(e) } }, icone(ic), el('span', { text: t }), sub ? el('span', { class: 'peq suave', text: sub }) : null);
    const nada = !casos.length && !contatos.length && !modelos.length;
    return [
      ...grupo('Casos', casos.map((c) => item(`#/casos/${encodeURIComponent(c.id)}`, 'folder-open', semFict(c.apelido), `${nomeBeneficio(c.beneficio)} · ${nomeEtapa(c.etapa)}`))),
      ...grupo('Contatos', contatos.map((c) => item(`#/atendimento/todas/${encodeURIComponent(c.id)}`, 'message-circle', semFict(c.nome), N.FASES_WA[c.fase] || c.fase))),
      ...grupo('Modelos', modelos.map((m) => item('#/documentos/modelos', 'file-text', m, ''))),
      nada ? el('p', { class: 'peq suave', style: 'padding:8px 10px', text: 'Nada com esse nome.' }) : el('p', { class: 'peq suave', style: 'padding:6px 10px', text: 'Enter: filtrar o Funil pelo texto.' }),
    ];
  }
  function resultadosBusca(input) {
    document.querySelector('[data-slot="busca-resultados"]')?.remove();
    const q = input.value.trim().toLowerCase();
    if (q.length < 2) return;
    const caixa = el('div', { slot: 'busca-resultados', role: 'region', 'aria-live': 'polite', 'aria-label': 'Resultados da busca' },
      ...itensBusca(q,
        () => { E.busca = ''; input.value = ''; document.querySelector('[data-slot="busca-resultados"]')?.remove(); },
        (e) => {
          const l = [...document.querySelectorAll('[data-slot="busca-item"]')]; const i = l.indexOf(e.currentTarget);
          if (e.key === 'ArrowDown' && l[i + 1]) { e.preventDefault(); l[i + 1].focus(); } if (e.key === 'ArrowUp') { e.preventDefault(); (l[i - 1] || input).focus(); } if (e.key === 'Escape') input.focus();
        }));
    input.closest('[data-slot="header-busca"]').append(caixa);
  }
  function abrirBuscaCelular() {
    const d = el('dialog', { slot: 'dialog', 'aria-labelledby': 'dlg-t' });
    const volta = document.activeElement;
    const lista = el('div', { slot: 'busca-celular-lista', role: 'region', 'aria-live': 'polite', 'aria-label': 'Resultados da busca' });
    const atualizarLista = () => {
      const q = inp.value.trim().toLowerCase();
      if (q.length < 2) { lista.replaceChildren(el('p', { class: 'peq suave', text: 'Digite ao menos 2 letras para buscar casos, contatos ou modelos.' })); return; }
      lista.replaceChildren(...itensBusca(q, () => { E.busca = ''; d.close(); }));
    };
    const inp = el('input', { type: 'search', placeholder: 'Buscar caso, contato ou modelo', 'aria-label': 'Buscar caso, contato ou modelo', value: E.busca,
      on: {
        input: () => { E.busca = inp.value; atualizarLista(); },
        keydown: (ev) => { if (ev.key === 'Enter') { ev.preventDefault(); d.close(); ir('escritorio/funil'); } },
      } });
    atualizarLista();
    d.append(el('form', { method: 'dialog' },
      el('div', { slot: 'dialog-corpo' },
        el('h2', { id: 'dlg-t', text: 'Buscar' }),
        inp, lista),
      el('div', { slot: 'dialog-pe' }, el('button', { slot: 'button', 'data-variante': 'contorno', type: 'button', on: { click: () => d.close() } }, 'Fechar'))));
    d.addEventListener('close', () => { d.remove(); volta?.focus?.(); });
    document.body.append(d);
    d.showModal();
    inp.focus();
  }

  // ---------- Atalhos de teclado (item 70) e setas nas tabelas (item 92) ----------
  let prefixoG = 0;
  document.addEventListener('keydown', (e) => {
    const alvo = e.target;
    if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
      if (alvo?.matches?.('tr[tabindex]')) { const prox = e.key === 'ArrowDown' ? alvo.nextElementSibling : alvo.previousElementSibling; if (prox?.matches('tr[tabindex]')) { e.preventDefault(); prox.focus(); } }
      return;
    }
    // Ctrl+I / ⌘+I abre a Lia (LíderHub); com ela aberta, leva à caixa ou fecha se o foco já está nela.
    if ((e.ctrlKey || e.metaKey) && !e.altKey && !e.shiftKey && e.key.toLowerCase() === 'i' && D && !document.querySelector('dialog[open][data-slot="dialog"]')) {
      e.preventDefault();
      if (!liaAberta()) abrirLia(); else if (LIA.no.contains(document.activeElement)) fecharLia(); else { lugarDaLia(); LIA.caixa.focus(); }
      return;
    }
    if ((e.ctrlKey || e.metaKey) && !e.altKey && !e.shiftKey && e.key.toLowerCase() === 'k' && D && !document.querySelector('dialog[open]:not([data-slot="sheet"])')) {
      e.preventDefault();
      const b = document.querySelector('[data-slot="header-busca"] input');
      if (b && b.offsetParent) { b.focus(); b.select(); } else abrirBuscaCelular();
      return;
    }
    if (e.ctrlKey || e.metaKey || e.altKey || alvo?.closest?.('input,textarea,select,[contenteditable]') || document.querySelector('dialog[open]:not([data-slot="sheet"])') || !D) return;
    // Item 158: Esc nas Conversas sai da seleção ou volta à lista (gaveta, diálogo e menu aberto fecham primeiro).
    if (e.key === 'Escape' && rota()[0] === 'atendimento' && !document.querySelector('dialog[open], :popover-open')) {
      if (E.selWA) { e.preventDefault(); E.selWA = null; conteudo(rota()); return; }
      if (rota()[2] && contato(rota()[2])) { e.preventDefault(); ir(`atendimento/${E.filtroWA || 'todas'}`); return; }
    }
    if (prefixoG && Date.now() - prefixoG < 1200 && DESTINOS_G[e.key]) { e.preventDefault(); prefixoG = 0; ir(DESTINOS_G[e.key]); return; }
    prefixoG = 0;
    if (e.key === 'g') { prefixoG = Date.now(); return; }
    if (e.key === '[' && innerWidth >= 768 && document.querySelector('[data-slot="section-column"]')?.offsetParent) { e.preventDefault(); alternarColuna(); return; }
    if (e.key === '/') { const c = document.querySelector('[data-slot="conversation-search-trigger"] input'); if (c && c.offsetParent) { e.preventDefault(); c.focus(); return; } const b = document.querySelector('[data-slot="header-busca"] input'); if (b && b.offsetParent) { e.preventDefault(); b.focus(); } return; }
    if (e.key === '?') { e.preventDefault(); abrirAtalhos(); }
  });
  function abrirAtalhos() {
    const d = el('dialog', { slot: 'dialog', 'aria-labelledby': 'dlg-t' }, el('form', { method: 'dialog' },
      el('div', { slot: 'dialog-corpo' }, el('h2', { id: 'dlg-t', text: 'Atalhos de teclado' }),
        el('dl', { slot: 'atalhos' }, ATALHOS.flatMap(([k, t]) => [el('dt', {}, ...k.split(' ').map((x) => el('kbd', { text: x }))), el('dd', { text: t })]))),
      el('div', { slot: 'dialog-pe' }, el('button', { slot: 'button', 'data-variante': 'primario', type: 'submit' }, 'Fechar'))));
    d.addEventListener('close', () => d.remove());
    document.body.append(d); d.showModal();
  }

