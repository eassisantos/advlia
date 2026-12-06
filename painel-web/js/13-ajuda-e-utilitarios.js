  // ---------- Ajuda (item 21: o [Docs] do LíderHub vira uma explicação curta de cada tela e a referência do adv) ----------
  const AJUDA = {
    escritorio: ['O dia do escritório, o funil dos casos e a produção.', 'referencias/escritorio.md · referencias/producao.md'],
    casos: ['Todos os casos, por benefício e o que pede atenção. Clique num caso para abrir o painel lateral.', 'referencias/caso.md'],
    atendimento: ['Conversas do WhatsApp. O painel não envia mensagem ao cliente: assume, devolve, anota e sugere.', 'referencias/whatsapp.md'],
    prazos: ['Agenda de 14 dias, prazos e intimações do DJEN. Prazo é estimativa até alguém conferir.', 'referencias/prazos.md · referencias/vigia.md'],
    aprovacoes: ['O que espera a advogada. Aprovar grava o SHA-256 do que foi lido.', 'referencias/escritorio.md (portões)'],
    config: ['Configuração do escritório (só leitura) e os alertas deste navegador.', 'adv config --ajuda'],
  };
  function botaoAjuda(r) {
    const a = AJUDA[r[0]];
    if (!a) return null;
    return el('button', { type: 'button', slot: 'button', 'data-variante': 'fantasma', 'data-icone': true, 'aria-label': 'Ajuda desta tela', title: 'Ajuda desta tela', 'aria-haspopup': 'dialog', on: { click: (e) => popoverEm(e.currentTarget, 'ajuda', 'Ajuda', () => [
      el('div', { slot: 'menu-cabecalho', 'data-titulo': true }, el('strong', { text: 'Ajuda' })),
      el('p', { class: 'peq', style: 'padding:4px 8px', text: a[0] }),
      el('p', { class: 'peq suave', style: 'padding:0 8px 6px' }, 'No plugin: ', el('code', { text: a[1] })),
    ], 300) } }, icone('circle-question-mark'));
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
      el('div', { class: 'peq', text: `${meus.length} caso${meus.length === 1 ? '' : 's'} em andamento · ${meus.filter((c) => estadoCaso(c) === 'urgente').length} urgente(s) · ${meus.filter(acimaDaMeta).length} acima da meta` }));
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
  const ATALHOS = [['/ ou Ctrl K', 'Buscar'], ['?', 'Ver os atalhos'], ['[', 'Recolher ou abrir o menu da seção'], ['Esc', 'Nas conversas: volta à lista ou sai da seleção'], ['g h', 'Hoje'], ['g f', 'Funil'], ['g a', 'Agenda'], ['g c', 'Conversas'], ['g p', 'Aprovações'], ['g n', 'Notificações'], ['g j', 'Ajustes'], ['↑ ↓', 'Linha anterior e próxima nas tabelas'], ['Ctrl I', 'Pergunte à Lia'], ['Esc', 'Fechar painel, diálogo ou menu']];
  const DESTINOS_G = { h: 'escritorio/hoje', f: 'escritorio/funil', a: 'prazos/agenda', c: 'atendimento/pessoa', p: 'aprovacoes/pendentes', n: 'notificacoes', j: 'config/alertas' };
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
    if (e.key === '?') {
      e.preventDefault();
      const d = el('dialog', { slot: 'dialog', 'aria-labelledby': 'dlg-t' }, el('form', { method: 'dialog' },
        el('div', { slot: 'dialog-corpo' }, el('h2', { id: 'dlg-t', text: 'Atalhos de teclado' }),
          el('dl', { slot: 'atalhos' }, ATALHOS.flatMap(([k, t]) => [el('dt', {}, ...k.split(' ').map((x) => el('kbd', { text: x }))), el('dd', { text: t })]))),
        el('div', { slot: 'dialog-pe' }, el('button', { slot: 'button', 'data-variante': 'primario', type: 'submit' }, 'Fechar'))));
      d.addEventListener('close', () => d.remove());
      document.body.append(d); d.showModal();
    }
  });

