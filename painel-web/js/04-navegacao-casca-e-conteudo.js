  // ---------- navegação ----------
  // Rotinas, Execuções e Lixeira saíram de Ajustes para Operações (03/12/2026): o endereço antigo (favorito, aviso) troca de lugar.
  // Documentos, Modelos e Contratos saíram de Casos para a seção Documentos (03/12/2026): o mesmo vale para eles.
  const rota = () => {
    if (/^#\/config\/(rotinas|execucoes|lixeira|automacoes)\b/.test(location.hash)) history.replaceState(null, '', location.hash.replace('#/config/', '#/operacoes/'));
    // Equipe de IA (decisão do dono, 04/12/2026): especialistas, execuções e automações saíram de Gestão.
    if (/^#\/operacoes\/(especialistas|execucoes|automacoes)\b/.test(location.hash)) history.replaceState(null, '', location.hash.replace('#/operacoes/', '#/equipe/'));
    // A seção se chama Início no trilho (item 257): #/inicio leva à Início › Hoje, como #/escritorio.
    if (/^#\/inicio(?=$|[/?])/.test(location.hash)) history.replaceState(null, '', location.hash.replace(/^#\/inicio/, '#/escritorio'));
    const v = /^#\/casos\/(documentos|contratos|modelos)(?=$|[/?])/.exec(location.hash);
    if (v) history.replaceState(null, '', location.hash.replace(`#/casos/${v[1]}`, v[1] === 'documentos' ? '#/documentos/faltando' : `#/documentos/${v[1]}`));
    return rota0();
  };
  const rota0 = () => (location.hash.replace(/^#\/?/, '').split('?')[0] || 'escritorio/hoje').split('/').map((p) => { try { return decodeURIComponent(p); } catch { return ''; } });
  const ir = (r) => { location.hash = '#/' + r; };

  function secoes() {
    const urg = ativos().filter((c) => estadoCaso(c) === 'urgente').length;
    const naFila = D.contatos.filter((c) => c.estado === 'pessoa');
    const ag = dadosAgenda();
    const prazosUrg = ag.prazos.filter((p) => p.nivel === 'urgente').length;
    const semConf = ag.prazos.filter((p) => !p.conferido).length;
    const pendAgenda = ag.agenda.filter((e) => e.a_confirmar || avisoDevido(e)).length;
    return [
      { id: 'escritorio', nome: 'Início', icone: 'layout-dashboard', semColuna: !passosPendentes().length, grupos: [{ itens: [
        { id: 'hoje', nome: 'Hoje', icone: 'sun' },
        { id: 'como-funciona', nome: 'Como funciona', icone: 'workflow' },
        ...(passosPendentes().length ? [{ id: 'primeiros-passos', nome: 'Primeiros passos', icone: 'milestone', n: passosPendentes().length, estado: 'novo', linha: linhaPassos() }] : []),
      ] }] },
      { id: 'atendimento', nome: 'Conversas', curto: 'Conversas', /* 04/12/2026: um nome só (o cabeçalho dizia Atendimento; o trilho e a página, Conversas) */ icone: 'message-circle', n: naFila.length, estado: naFila.some((c) => c.urgente) ? 'urgente' : (naFila.length ? 'pendente' : null), grupos: [{ itens: [
        { id: 'todas', nome: 'Caixa de conversas', icone: 'inbox' },
        { id: 'contatos', nome: 'Contatos', icone: 'users' },
        { id: 'mensagens', nome: 'Mensagens prontas', icone: 'message-square-text' },
        { id: 'agendadas', nome: 'Agendadas', icone: 'calendar-clock' },
      ] }] },
      { id: 'casos', nome: 'Casos', icone: 'folder-open', grupos: [
        { itens: [{ id: 'todos', nome: 'Casos ativos', icone: 'list', n: ativos().length },
        { id: 'funil', nome: 'Funil dos casos', icone: 'square-kanban', n: ativos().length, rota: 'escritorio/funil' },
        ...lerVisoes().map((v) => ({ id: `funil/v/${v.id}`, rota: `escritorio/funil/v/${v.id}`, nome: v.nome, icone: ICONES_VISAO.includes(v.icone) ? v.icone : 'list', sub: true, visao: v.id })),
        ] },
        { nome: 'Pedem atenção', itens: [
          { id: 'aguarda', nome: aguardandoQuem(), icone: 'stamp', n: ativos().filter((c) => atencao(c)?.ordem === 2).length || null, estado: ativos().some((c) => atencao(c)?.ordem === 2) ? 'pendente' : null },
          { id: 'urgentes', nome: 'Urgentes', icone: 'triangle-exclamation-point', n: urg, estado: urg ? 'urgente' : null },
          { id: 'parados', nome: 'Acima da meta da etapa', icone: 'hourglass', n: ativos().filter(acimaDaMeta).length || null },
          { id: 'sem-acao', nome: 'Sem próxima ação', icone: 'circle-dashed', n: ativos().filter((c) => !c.proxima_acao?.descricao).length || null },
        ] },
        { nome: 'Fora do funil', itens: [
          { id: 'encerrados', nome: 'Encerrados', icone: 'circle-check', n: D.casos.filter((c) => c.etapa === 'encerrado').length || null },
          { id: 'arquivados', nome: 'Arquivados', icone: 'archive', n: (D.arquivados || []).length || null },
        ] },
      ] },
      // Documentos (decisão do dono, 03/12/2026): seção própria, logo depois de Casos. O número é o que chegou e falta
      // organizar; Modelos de peças e Contratos vieram de Casos.
      { id: 'documentos', nome: 'Documentos', icone: 'files', n: docsAOrganizar() || null, estado: docsAOrganizar() ? 'novo' : null, grupos: [
        { itens: [
          { id: 'organizar', nome: 'A organizar', icone: 'inbox', n: docsAOrganizar() || null, estado: docsAOrganizar() ? 'novo' : null, linha: docsAOrganizar() ? `${ativos().filter((c) => c.documento_novo).length} caso(s)` : 'nada chegou' },
          { id: 'faltando', nome: 'Faltando', icone: 'file-exclamation-point', n: ativos().filter((c) => c.documentos_pendentes?.length).length || null, linha: 'o que pedir ao cliente' },
          { id: 'todos', nome: 'Todos os documentos', icone: 'search' },
        ] },
        { nome: 'Peças e contratos', itens: [
          { id: 'modelos', nome: 'Modelos de peças', icone: 'file-text' },
          { id: 'contratos', nome: 'Contratos', icone: 'signature' },
        ] },
      ] },
      { id: 'prazos', nome: 'Prazos', icone: 'calendar-clock', n: prazosUrg, estado: prazosUrg ? 'urgente' : null, grupos: [{ itens: [
        { id: 'agenda', nome: 'Agenda (14 dias)', icone: 'calendar', n: pendAgenda || null, estado: pendAgenda ? 'pendente' : null, linha: pendAgenda ? `${pendAgenda} a confirmar ou avisar` : `${ag.agenda.length} compromisso${ag.agenda.length === 1 ? '' : 's'}, em dia` },
        { id: 'sem-conferencia', nome: 'Sem conferência', icone: 'circle-question-mark', n: semConf || null, estado: semConf ? 'pendente' : null, linha: semConf ? 'confira feriado e portaria' : 'tudo conferido' },
        { id: 'intimacoes', nome: 'Intimações (DJEN)', icone: 'scale', n: intimacoesPendentes() || null, estado: intimacoesPendentes() ? 'urgente' : null, linha: linhaIntimacoes() },
      ] }] },
      { id: 'aprovacoes', nome: 'Aprovações', icone: 'stamp', n: pendentes().length, estado: pendentes().length ? 'pendente' : null, grupos: [{ itens: [
        { id: 'pendentes', nome: 'Pendentes', icone: 'file-pen-line', n: pendentes().length, estado: pendentes().length ? 'pendente' : null, linha: pendentes().length ? (ehAdvogada() ? 'esperando a sua decisão' : 'esperando a advogada') : (ehAdvogada() ? 'nada esperando você' : 'nada esperando a advogada') },
        { id: 'registro', nome: 'Registro', icone: 'scroll-text', n: E.aprovados.size || null },
      ] }] },
      // Marketing (decisão do dono, 02/12/2026): campanhas de anúncio do escritório; o pacote vai para a conta claude publicar.
      { id: 'marketing', nome: 'Marketing', icone: 'megaphone', grupos: [{ itens: [
        { id: 'anuncios', nome: 'Anúncios', icone: 'target', n: E.mkt?.lista?.filter((c) => c.estado === 'rascunho').length || null, linha: 'Facebook e Instagram, conversa no WhatsApp' },
      ] }] },
      // Gestão (decisão do dono, 04/12/2026; era Operações): os números e a central do escritório. O que está no ar, as rotinas com "Rodar agora",
      // o que a equipe de IA rodou e a lixeira (saíram de Ajustes › Acompanhar). Só a advogada roda; a equipe vê.
      // Equipe de IA (decisão do dono, 04/12/2026; como a seção Agentes do LíderHub): quem trabalha e o que rodou.
      { id: 'equipe', nome: 'Equipe de IA', curto: 'Equipe', icone: 'bot', grupos: [{ itens: [
        { id: 'especialistas', nome: 'Especialistas', icone: 'users' },
        { id: 'execucoes', nome: 'Execuções', icone: 'list-checks' },
        { id: 'automacoes', nome: 'Automações', icone: 'repeat' },
      ] }] },
      // No celular, Gestão sai da barra de baixo e fica no menu da conta.
      { id: 'operacoes', nome: 'Gestão', soLargo: true, icone: 'activity', n: problemasDeOperacao().length || null, estado: problemasDeOperacao().some((p) => p.estado === 'urgente') ? 'urgente' : problemasDeOperacao().length ? 'pendente' : null, grupos: [{ nome: 'Operação', itens: [
        { id: 'agora', nome: 'Agora', icone: 'activity', n: problemasDeOperacao().length || null, estado: problemasDeOperacao().length ? 'pendente' : null, linha: problemasDeOperacao()[0]?.t || 'tudo em ordem' },
        { id: 'rotinas', nome: 'Rotinas', icone: 'timer' },
        { id: 'lixeira', nome: 'Lixeira', icone: 'trash' },
      ] }, { nome: 'Números', itens: [
        { id: 'producao', nome: 'Produção', icone: 'gauge', rota: 'escritorio/producao' },
        { id: 'relatorio', nome: 'Atendimento', icone: 'chart-column', rota: 'atendimento/relatorio' },
        { id: 'ia', nome: 'Uso de IA', icone: 'cpu', rota: 'escritorio/ia' },
      ] }] },
      { id: 'config', nome: 'Ajustes', curto: 'Ajustes', /* 04/12/2026: um nome só (era Configurações no submenu) */ icone: 'settings', soLargo: true, grupos: [
        // Item 188 (LíderHub: trilho com rótulos de grupo e o avançado à parte): configurar, acompanhar e, embaixo, o técnico.
        { nome: 'Minha conta', itens: [{ id: 'conta', nome: 'Minha conta', icone: 'user' }, { id: 'alertas', nome: 'Alertas e sons', icone: 'volume-2' }] },
        { nome: 'Escritório', itens: [{ id: 'escritorio', nome: 'Escritório', icone: 'briefcase' }, { id: 'pessoas', nome: 'Pessoas e papéis', icone: 'users', ...pendenciaAjuste('pessoas') }, { id: 'metas', nome: 'Metas e limites', icone: 'gauge' }] },
        // Item 354 (LíderHub: selo de pendência na navegação das configurações): o que precisa de atenção em cada página.
        { nome: 'Atendimento', itens: [{ id: 'atendimento', nome: 'Atendimento (WhatsApp)', icone: 'message-square-text', ...pendenciaAjuste('atendimento') }, { id: 'lia', nome: 'Lia do painel', icone: 'sparkles' }] },
        { nome: 'Técnico', itens: [{ id: 'integracoes', nome: 'Integrações e chaves', icone: 'blocks', ...pendenciaAjuste('integracoes') }, { id: 'mcp', nome: 'MCP', icone: 'plug' }, { id: 'sobre', nome: 'Sobre o painel', icone: 'info' }] },
      ] },
    ];
  }

  /**
   * Item 354: selo das páginas de Ajustes com algo a resolver. Integrações: chaves que faltam nos serviços em uso (só
   * depois de ler /api/chaves). Atendimento: o servidor do escritório fora do ar. Pessoas: primeiro acesso pendente.
   */
  function pendenciaAjuste(id) {
    if (id === 'integracoes' && MODO_API && E.chaves === undefined && !E.chavesPedidas && SESSAO?.papel === 'advogada' && rota()[0] === 'config') { E.chavesPedidas = true; carregar('chaves', '/api/chaves', (r) => { E.chaves = r; }, { tudo: true }); }
    if (id === 'integracoes' && MODO_API && E.chaves) {
      const n = (E.chaves.apis || []).filter((a) => a.situacao === 'em uso' && a.variaveis.some((v) => !v.preenchida && !['GOOGLE_AGENDA_ID', 'ZAPSIGN_WEBHOOK_SEGREDO', 'ZAPSIGN_AMBIENTE'].includes(v.nome))).length;
      return n ? { n, estado: 'pendente' } : {};
    }
    if (id === 'atendimento') { const sv = D?.config?.servidor; return sv && sv.ligado_alguma_vez && !sv.no_ar ? { n: 1, estado: 'urgente' } : {}; }
    if (id === 'pessoas') { const n = (D?.usuarios || []).filter((u) => u.primeiro_acesso && !u.desativada_em).length; return n ? { n, estado: 'pendente' } : {}; }
    return {};
  }

  // ---------- casca ----------
  function estadoDaLeitura() {
    if (!D.atualizado_em) return { texto: '', estado: null, dica: '' };
    const velho = Date.now() - new Date(D.atualizado_em).getTime() > 120_000;
    if (E.falhaLeitura) return { texto: `sem atualizar desde ${hhmm(D.atualizado_em)}`, estado: 'pendente', dica: `A última leitura falhou (${E.falhaLeitura}). Os dados são de ${hhmm(D.atualizado_em)}; clique em Atualizar agora.` };
    if (velho && MODO_API) return { texto: `dados de ${hhmm(D.atualizado_em)}`, estado: 'pendente', dica: 'O painel relê a cada 30 segundos, e a última leitura já passou de 2 minutos. Clique em Atualizar agora.' };
    return { texto: `atualizado ${hhmm(D.atualizado_em)}`, estado: null, dica: `Dados lidos às ${hhmm(D.atualizado_em)}. O painel relê sozinho a cada 30 segundos.` };
  }
  function dataDoCabecalho() {
    const l = estadoDaLeitura();
    return el('span', { slot: 'header-data', class: 'suave peq', title: l.dica || null },
      `${SEMANA[new Date(`${HOJE}T12:00:00Z`).getUTCDay()]}, ${curta(HOJE)}`,
      l.texto ? el('span', { slot: 'header-leitura', 'data-estado': l.estado, text: ` · ${l.texto}` }) : null);
  }
  // Sem redesenhar: a hora e o estado mudam no lugar (a releitura sem novidade não redesenha a tela).
  setInterval(() => { const x = document.querySelector('[data-slot="header-data"]'); if (x && D) x.replaceWith(dataDoCabecalho()); }, 30_000);
  const lerUltimaRotaSecao = (id) => { try { return sessionStorage.getItem(`adv-trilho:${id}`) || ''; } catch { return ''; } };
  const guardarRotaSecao = (id, rotaStr) => { try { if (id && rotaStr) sessionStorage.setItem(`adv-trilho:${id}`, rotaStr); } catch { /* sem armazenamento */ } };
  const lerGruposRecolhidos = () => { try { const l = JSON.parse(localStorage.getItem('adv-grupos-menu') || '[]'); return new Set(Array.isArray(l) ? l : []); } catch { return new Set(); } };
  const gravarGruposRecolhidos = (conj) => { try { localStorage.setItem('adv-grupos-menu', JSON.stringify([...conj])); } catch { /* sem armazenamento */ } };
  function alternarGrupoMenu(chave, grupoEl, btnEl) {
    const conj = lerGruposRecolhidos();
    const recolher = !conj.has(chave);
    if (recolher) conj.add(chave); else conj.delete(chave);
    gravarGruposRecolhidos(conj);
    grupoEl?.toggleAttribute('data-recolhido', recolher);
    btnEl?.setAttribute('aria-expanded', String(!recolher));
    const ic = btnEl?.querySelector('.ic');
    if (ic) ic.replaceWith(icone(recolher ? 'chevron-right' : 'chevron-down'));
  }
  const FIXAS_CELULAR = ['escritorio', 'atendimento', 'casos', 'prazos', 'aprovacoes'];
  function casca(r) {
    const S = secoes();
    // Gestão (04/12/2026): o item diz onde mora (`rota`); os endereços antigos continuam valendo.
    const endereco = r.join('/');
    const rotaDe = (sc, i) => i.rota || `${sc.id}/${i.id}`;
    const [achada, achado] = S.flatMap((sc) => sc.grupos.flatMap((g) => g.itens).map((i) => [sc, i]))
      .filter(([sc, i]) => endereco === rotaDe(sc, i) || endereco.startsWith(`${rotaDe(sc, i)}/`))
      .sort((x, y) => rotaDe(...y).length - rotaDe(...x).length)[0] || [];
    // Notificações (item 295) não é de nenhuma seção: título próprio, sem a coluna nem as abas da Início.
    const sec = achada || S.find((s) => s.id === r[0]) || (r[0] === 'notificacoes' ? { id: 'notificacoes', nome: 'Notificações', icone: 'bell', grupos: [], semColuna: true } : S[0]);
    // Uma conversa aberta (atendimento/<escopo>/<contato>) continua sendo a caixa.
    const item = achado || (sec.id === 'atendimento' ? sec.grupos[0].itens[0] : undefined);
    const rolTrilho = document.querySelector('[data-slot="app-rail"]')?.scrollTop || 0;
    const rolColuna = E.secAnterior === sec.id ? (document.querySelector('[data-slot="section-column"]')?.scrollTop || 0) : 0;
    E.secAnterior = sec.id;
    if (!casoDaRota(r) && r[0] !== 'lia') guardarRotaSecao(sec.id, r.map(encodeURIComponent).join('/'));
    const destinoTrilho = (s) => {
      if (s.id === sec.id) return `#/${s.id}`;
      const salva = lerUltimaRotaSecao(s.id);
      if (salva && (salva === s.id || salva.startsWith(`${s.id}/`) || s.grupos.some((g) => g.itens.some((i) => { const rt = rotaDe(s, i); return salva === rt || salva.startsWith(`${rt}/`); })))) return `#/${salva}`;
      return `#/${s.id}`;
    };

    const trilho = el('nav', { slot: 'app-rail', 'aria-label': 'Seções' },
      el('div', { slot: 'rail-marca', title: 'Marca provisória (a identidade virá do EDM)' }, 'ADV'),
      // Celular (item 287): 5 seções fixas na barra de baixo e [Mais] com o resto (antes 8 rolavam e cortavam os nomes).
      S.map((s) => el('a', { slot: 'rail-item', href: destinoTrilho(s), title: s.nome, 'aria-current': s.id === sec.id && rota()[0] !== 'lia' ? 'page' : null, 'data-so-largo': s.soLargo || null, 'data-no-mais': FIXAS_CELULAR.includes(s.id) ? null : '' },
        icone(s.icone), s.curto || s.nome,
        s.curto && s.curto !== s.nome ? el('span', { class: 'sr', text: ` (${s.nome})` }) : null,
        s.n ? [el('span', { class: 'sr', text: ', ' }), contagem(s.n, s.estado)] : null)),
      (() => {
        const resto = S.filter((s) => !FIXAS_CELULAR.includes(s.id));
        const n = resto.reduce((t, s) => t + (s.n || 0), 0);
        return el('button', { type: 'button', slot: 'rail-item', 'data-mais': '', 'aria-haspopup': 'menu', 'aria-current': resto.some((s) => s.id === sec.id) ? 'page' : null, title: 'Mais seções',
          on: { click: (e) => popoverEm(e.currentTarget, 'mais', 'Mais seções', (_r, fechar) => resto.map((s) => el('a', { slot: 'menu-item', href: destinoTrilho(s), 'aria-current': s.id === sec.id ? 'page' : null, on: { click: fechar } }, icone(s.icone), s.nome, s.n ? contagem(s.n, s.estado) : null)), 240) } },
          icone('ellipsis'), 'Mais', n ? [el('span', { class: 'sr', text: ', ' }), contagem(n, resto.some((s) => s.estado === 'urgente') ? 'urgente' : resto.find((s) => s.n)?.estado)] : null);
      })(),
      el('div', { slot: 'rail-footer' },
        el('button', { type: 'button', slot: 'conta-botao', 'data-status': presencaEscolhida(), 'aria-haspopup': 'menu', 'aria-label': `Sua conta: ${semFict(D.usuario.nome)}, ${(STATUS_CONTA.find(([k]) => k === presencaEscolhida()) || [, 'Disponível'])[1].toLowerCase()}`, title: `${semFict(D.usuario.nome)} · ${D.usuario.papel}`, on: { click: (e) => abrirConta(e.currentTarget) } }, avatar(D.usuario.nome, { titulo: '' }))));

    // A seção da trilha leva ao começo dela (auditoria do cabeçalho, 04/12/2026: antes era só texto).
    // A caixa é o começo de Conversas: sem trilha (com ela o cabeçalho passava da tela em 768 px).
    const noTitulo = sec.id === 'atendimento' && item?.id === 'todas' ? undefined : item;
    const naTrilha = noTitulo || (r[0] === 'casos' && r[1]);
    const titulo = el('div', { slot: 'header-titulo' }, naTrilha ? el('a', { 'data-trilha': '', href: `#/${sec.id}`, title: `Voltar ao começo de ${sec.nome}` }, sec.nome) : el('span', {}, sec.nome), noTitulo || r[0] === 'casos' && r[1] && !noTitulo ? el('span', { class: 'suave', 'data-trilha': '' }, ' › ') : null,
      noTitulo ? el('span', {}, noTitulo.nome) : (r[0] === 'casos' && caso(r[1]) ? el('span', {}, ...fict(caso(r[1]).apelido)) : null));
    const busca = el('input', { type: 'search', placeholder: 'Buscar caso pelo apelido', 'aria-label': 'Buscar caso pelo apelido', 'aria-keyshortcuts': '/', value: E.busca,
      on: {
        // Busca do cabeçalho (item 90): mostra resultados agrupados enquanto digita; Enter filtra o Funil.
        input: (ev) => { E.busca = ev.target.value; resultadosBusca(ev.target); },
        keydown: (ev) => {
          if (ev.key === 'Enter') { document.querySelector('[data-slot="busca-resultados"]')?.remove(); if (!(r[0] === 'escritorio' && r[1] === 'funil') && !(r[0] === 'casos' && !caso(r[1]))) ir('escritorio/funil'); else conteudo(rota()); }
          if (ev.key === 'Escape') { document.querySelector('[data-slot="busca-resultados"]')?.remove(); ev.target.blur(); }
          if (ev.key === 'ArrowDown') { const a = document.querySelector('[data-slot="busca-resultados"] a'); if (a) { ev.preventDefault(); a.focus(); } }
        },
        blur: () => setTimeout(() => { if (!document.activeElement?.closest('[data-slot="busca-resultados"]')) document.querySelector('[data-slot="busca-resultados"]')?.remove(); }, 150),
      } });
    // Auditoria de UX (05/12/2026): avisos num lugar só, o sino. Primeiros passos e avisos do painel entram nele.
    const cab = el('header', { slot: 'app-header' }, titulo,
      el('div', { slot: 'header-busca' }, icone('search'), busca, el('kbd', { slot: 'atalho', 'aria-hidden': 'true', title: 'Atalho: / ou Ctrl+K' }, '/')),
      el('div', { slot: 'header-acoes' },
        (() => { const b = botao('Buscar caso, contato ou modelo', { variante: 'fantasma', soIcone: true, icone: 'search', on: { click: abrirBuscaCelular } }); b.classList.add('so-celular'); return b; })(),
        botaoLia(),
        dataDoCabecalho(),
        MODO_API ? (() => { const b = botao(E.lendo ? 'Lendo…' : 'Atualizar agora', { variante: 'fantasma', soIcone: true, icone: 'refresh-cw', disabled: E.lendo, on: { click: () => atualizar(true) } }); b.classList.add('so-largo'); return b; })() : null,
        pendentes().length ? el('a', { slot: 'button', class: 'so-celular', 'data-variante': 'contorno', href: '#/aprovacoes/pendentes', 'aria-label': `${pendentes().length} aprovações pendentes` }, icone('stamp'), el('span', { class: 'sr' }, 'Aprovações'), contagem(pendentes().length, 'pendente')) : null,
        botaoAjuda(r),
        botaoNotificacoes(),
        botaoOnline(),
        // No celular (auditoria de 03/12/2026): um botão só, o da conta, no lugar de Tema, Configurações e Sair (o menu tem os três).
        el('button', { slot: 'button', type: 'button', 'data-variante': 'fantasma', 'data-icone': true, class: 'so-celular', 'aria-label': `${iniciais(D.usuario.nome)} — Conta, tema e sair`, title: 'Conta', 'aria-haspopup': 'menu', on: { click: (e) => abrirConta(e.currentTarget) } }, avatar(D.usuario.nome, { p: true, titulo: '' }))));

    const recolhidosG = lerGruposRecolhidos();
    const coluna = el('nav', { slot: 'section-column', 'aria-label': sec.nome }, el('div', { slot: 'section-titulo', text: sec.nome }),
      sec.grupos.filter((g) => g.itens.length).map((g) => {
        const chaveG = g.nome ? `${sec.id}:${g.nome}` : '';
        const temAtivo = g.itens.some((i) => item?.id === i.id);
        const recolhido = Boolean(chaveG && !temAtivo && recolhidosG.has(chaveG));
        return el('div', { slot: 'section-grupo', 'data-recolhido': recolhido || null },
          g.nome ? el('button', { type: 'button', slot: 'section-grupo-nome', 'aria-expanded': String(!recolhido),
            on: { click: (ev) => { const bt = ev.currentTarget; alternarGrupoMenu(chaveG, bt.closest('[data-slot="section-grupo"]'), bt); } } },
            el('span', { text: g.nome }), icone(recolhido ? 'chevron-right' : 'chevron-down')) : null,
          g.itens.map((i) => {
            const a = el('a', { slot: 'section-item', href: `#/${rotaDe(sec, i)}`, 'aria-current': item?.id === i.id ? 'page' : null, 'data-fase-futura': i.fase ? true : null, 'data-sub': i.sub || null, 'data-nome': i.nome, 'data-sem-icone': i.icone ? null : true, title: colunaRecolhida() ? i.nome : null },
              i.icone ? icone(i.icone) : null, i.icone ? null : el('span', { slot: 'section-item-letra', 'aria-hidden': 'true', text: i.nome.slice(0, 1).toUpperCase() }), i.linha ? el('span', { slot: 'section-item-texto' }, el('span', { text: i.nome }), el('span', { slot: 'section-item-linha', text: i.linha })) : el('span', { slot: 'section-item-nome', text: i.nome }), i.n ? contagem(i.n, i.estado) : (i.fase ? el('span', { slot: 'contagem', title: `Entra na fase ${i.fase}` }, `F${i.fase}`) : null));
            // Visão salva na coluna (item 129; LíderHub: alça grip-vertical "Reordenar <nome>"): arrastar ou setas.
            return i.visao ? alcaVisao(a, i) : a;
          }));
      }), botaoRecolherColuna());
    const abas = el('nav', { slot: 'tabs-secao', 'aria-label': `${sec.nome} (atalhos)` },
      sec.grupos.flatMap((g) => g.itens).map((i) => el('a', { href: `#/${rotaDe(sec, i)}`, 'aria-current': item?.id === i.id ? 'page' : null }, i.nome, i.n ? contagem(i.n, i.estado) : null)));
    const frame = el('div', { slot: 'app-frame', 'data-sem-coluna': sec.semColuna || null, 'data-coluna-recolhida': colunaRecolhida() || null, 'data-conversa': sec.id === 'atendimento' && item?.id === 'todas' && r[2] ? true : null, 'data-tem-abas': sec.grupos.length && !sec.semColuna && r[0] !== 'casos' ? true : null },
      trilho, cab, coluna, sec.grupos.length && !sec.semColuna ? abas : null, el('main', { slot: 'conteudo', id: 'conteudo', tabindex: '-1' }));
    // Auditoria de UX (04/12/2026): quem usa o teclado pula o trilho e a coluna (aparece só com o foco).
    const pular = el('a', { slot: 'pular-conteudo', href: '#conteudo', on: { click: (e) => { e.preventDefault(); document.getElementById('conteudo')?.focus(); } } }, 'Pular para o conteúdo');
    raiz.replaceChildren(pular, frame);
    frame.querySelector('[data-slot="app-rail"]').scrollTop = rolTrilho;
    if (rolColuna) frame.querySelector('[data-slot="section-column"]').scrollTop = rolColuna;
    const rolarAtivo = (barra, sel) => {
      const ativo = barra?.querySelector(sel);
      if (!ativo || barra.scrollWidth <= barra.clientWidth) return;
      const alvo = ativo.offsetLeft - (barra.clientWidth - ativo.offsetWidth) / 2;
      barra.scrollLeft = Math.max(0, Math.min(barra.scrollWidth - barra.clientWidth, alvo));
    };
    const barraBaixo = frame.querySelector('[data-slot="app-rail"]');
    const abasTopo = frame.querySelector('[data-slot="tabs-secao"]');
    marcarRolagem(abasTopo);
    marcarRolagem(barraBaixo);
    requestAnimationFrame(() => {
      rolarAtivo(abasTopo, 'a[aria-current="page"]');
      rolarAtivo(barraBaixo, '[data-slot="rail-item"][aria-current="page"]');
    });
  }
  function trocarTema(escolha) {
    const novo = typeof escolha === 'string' ? escolha : document.documentElement.dataset.tema === 'escuro' ? 'claro' : 'escuro';
    try { if (novo === 'sistema') localStorage.removeItem('adv-tema'); else localStorage.setItem('adv-tema', novo); } catch { /* sem armazenamento: só nesta aba */ }
    document.documentElement.dataset.tema = novo === 'sistema' ? (matchMedia('(prefers-color-scheme: dark)').matches ? 'escuro' : 'claro') : novo;
    desenhar();
  }
  const temaEscolhido = () => { try { return localStorage.getItem('adv-tema') || 'sistema'; } catch { return 'sistema'; } };
  /** Popover genérico ancorado num botão (fecha com Esc ou clique fora; devolve o foco ao botão). */
  function popoverEm(ancora, slot, rotulo, montar, largura = 320) {
    document.querySelector('[data-slot="filter-popover"],[data-slot="menu-popover"]')?.remove();
    const pop = el('div', { slot: 'menu-popover', popover: 'auto', role: 'dialog', 'aria-label': rotulo, 'data-tipo': slot, style: `width:${largura}px` });
    const redesenhar = () => pop.replaceChildren(...[montar(redesenhar, () => pop.hidePopover())].flat(Infinity).filter(Boolean));
    // Dentro da folha do caso (diálogo modal), o menu precisa nascer nela: no corpo da página ficava sem clique.
    (ancora.closest('dialog') || document.body).append(pop);
    redesenhar();
    const r = ancora.getBoundingClientRect();
    const esquerda = r.left + largura > innerWidth - 8 ? r.right - largura : r.left;
    pop.style.left = `${Math.round(Math.max(8, esquerda))}px`;
    if (r.top > innerHeight / 2) pop.style.bottom = `${Math.round(innerHeight - r.top + 4)}px`; else pop.style.top = `${Math.round(r.bottom + 4)}px`;
    pop.addEventListener('toggle', (e) => {
      if (e.newState !== 'closed') return;
      pop.remove();
      // Se a casca foi redesenhada (ex.: troca de tema), devolve o foco ao botão equivalente.
      const alvo = ancora.isConnected ? ancora : slot === 'conta' ? document.querySelector('[data-slot="conta-botao"]') : document.querySelector('[data-slot="header-acoes"] [aria-label^="Notificações"]');
      alvo?.focus();
    });
    pop.showPopover();
    // Cabe na tela: o menu alto (ações da conversa, ~480 px) aberto da metade de baixo saía pelo topo, e da de cima pelo
    // pé (auditoria de 06/12/2026). Limita a altura à janela e empurra para dentro, sem trocar o lado escolhido.
    const margem = 8;
    pop.style.maxHeight = `${innerHeight - 2 * margem}px`;
    const caixa = pop.getBoundingClientRect();
    if (caixa.top < margem || caixa.bottom > innerHeight - margem) {
      pop.style.bottom = 'auto';
      pop.style.top = `${Math.round(Math.min(Math.max(margem, caixa.top), innerHeight - margem - caixa.height))}px`;
    }
    pop.querySelector('button, a')?.focus();
  }
  const chavePresenca = () => `adv-presenca:${D.usuario?.login || semFict(D.usuario?.nome) || 'demo'}`;
  function presencaEscolhida() { try { const v = localStorage.getItem(chavePresenca()); return STATUS_CONTA.some(([k]) => k === v) ? v : 'disponivel'; } catch { return 'disponivel'; } }
  function gravarPresenca(v) {
    try { localStorage.setItem(chavePresenca(), v); } catch { /* sem armazenamento: vale só nesta aba */ }
    document.querySelectorAll('[data-slot="conta-botao"]').forEach((b) => b.setAttribute('data-status', v));
    lerOnline();
  }

  // ---------- Online agora (pedido do dono, 07/12/2026; padrão do LíderHub) ----------
  // Avatares de quem está no painel no canto superior direito, depois do sino; ao passar o mouse ou clicar, "Online
  // agora" com cada pessoa, o ponto do status e "· você". O avatar da barra lateral continua sendo só a própria conta.
  // O servidor guarda na memória quem fez pedido há pouco (servidor/presenca.mjs); a tela pergunta a cada 30 s.
  let ONLINE = null;
  const NOME_STATUS = Object.fromEntries(STATUS_CONTA.map(([k, n]) => [k, n]));
  const listaOnline = () => ONLINE || (MODO_API ? [] : [{ nome: D.usuario.nome, papel: D.usuario.papel, status: presencaEscolhida(), voce: true }, ...(D.online_exemplo || [])]);
  async function lerOnline() {
    if (!MODO_API) { trocarBotaoOnline(); return; }
    try {
      const r = await api(`/api/online?status=${encodeURIComponent(presencaEscolhida())}`);
      const antes = JSON.stringify(ONLINE);
      ONLINE = r.online || [];
      if (JSON.stringify(ONLINE) !== antes) trocarBotaoOnline();
    } catch { /* sem rede: fica a última lista */ }
  }
  function trocarBotaoOnline() {
    const velho = document.querySelector('[data-slot="online-botao"]');
    const novo = botaoOnline();
    if (velho && novo) velho.replaceWith(novo); else if (velho) velho.remove();
    else if (novo) document.querySelector('[data-slot="header-acoes"] [aria-label^="Notificações"]')?.after(novo);
    const pop = document.querySelector('[data-slot="menu-popover"][data-tipo="online"]');
    if (pop) pop.replaceChildren(...conteudoOnline());
  }
  function botaoOnline() {
    const l = listaOnline();
    if (!l.length) return null;
    const vistos = l.slice(0, 3);
    let tFechar = null;
    const aberto = () => document.querySelector('[data-slot="menu-popover"][data-tipo="online"]');
    const b = el('button', { type: 'button', slot: 'online-botao', class: 'so-largo', 'aria-haspopup': 'dialog', 'aria-label': `${plural(l.length, 'pessoa')} online`, on: {
      click: (e) => { if (aberto()) aberto().hidePopover(); else abrirOnline(e.currentTarget); },
      // Como no LíderHub, passar o mouse abre; sair dele (e do quadro) fecha.
      mouseenter: (e) => { clearTimeout(tFechar); if (matchMedia('(hover: hover)').matches && !aberto()) abrirOnline(e.currentTarget, { focar: false }); },
      mouseleave: () => { tFechar = setTimeout(() => { const p = aberto(); if (p && !p.matches(':hover')) p.hidePopover(); }, 250); },
    } }, vistos.map((p) => avatar(p.nome, { p: true, titulo: '' })), l.length > 3 ? el('span', { slot: 'online-mais', text: `+${l.length - 3}` }) : null);
    return b;
  }
  function conteudoOnline() {
    const l = listaOnline();
    const ativas = l.filter((p) => p.status !== 'offline').length;
    return [
      el('div', { slot: 'online-cab' }, el('span', { text: 'Online agora' }), el('span', { slot: 'online-total', title: `${plural(ativas, 'pessoa')} disponível ou em pausa` }, el('i', { 'aria-hidden': 'true' }), String(ativas))),
      el('ul', { slot: 'online-lista' }, l.map((p) => el('li', { slot: 'online-item' },
        el('span', { slot: 'online-avatar', 'data-status': p.status }, avatar(p.nome, { titulo: '' })),
        el('span', { slot: 'online-texto' },
          el('span', { slot: 'online-nome' }, semFict(p.nome), p.voce ? el('span', { class: 'suave', text: ' · você' }) : null),
          el('span', { class: 'peq suave', text: `${p.papel === 'advogada' ? 'Advogada' : 'Equipe'} · ${NOME_STATUS[p.status] || 'Disponível'}` }))))),
    ];
  }
  function abrirOnline(ancora, { focar = true } = {}) {
    popoverEm(ancora, 'online', 'Online agora', () => conteudoOnline(), 280);
    const pop = document.querySelector('[data-slot="menu-popover"][data-tipo="online"]');
    if (!pop) return;
    pop.addEventListener('mouseleave', () => setTimeout(() => { if (!pop.matches(':hover') && !ancora.matches(':hover')) pop.hidePopover(); }, 250));
  }

  /** Menu da conta (LíderHub: caixa de 213 px, status, Configurações, Tema em 3 botões e Sair). */
  function abrirConta(ancora) {
    popoverEm(ancora, 'conta', 'Conta', (redesenhar, fechar) => {
      const t = temaEscolhido();
      const p = presencaEscolhida();
      return [
        el('div', { slot: 'menu-cabecalho' }, avatar(D.usuario.nome, { titulo: '' }), el('div', {}, el('strong', {}, ...fict(D.usuario.nome)), el('div', { class: 'peq suave', text: D.usuario.papel === 'advogada' ? 'Advogada' : 'Equipe' }))),
        el('div', { slot: 'menu-grupo', role: 'group', 'aria-label': 'Status' }, STATUS_CONTA.map(([v, n, ic]) =>
          el('button', { type: 'button', slot: 'menu-item', role: 'menuitemradio', 'aria-checked': String(p === v), on: { click: () => { gravarPresenca(v); redesenhar(); } } }, icone(ic), n, p === v ? icone('check') : null))),
        el('div', { slot: 'menu-separador' }),
        el('a', { slot: 'menu-item', href: '#/config/conta', on: { click: fechar } }, icone('user'), 'Minha conta'),
        el('a', { slot: 'menu-item', href: '#/config/alertas', on: { click: fechar } }, icone('volume-2'), 'Alertas e sons'),
        el('a', { slot: 'menu-item', href: '#/operacoes', on: { click: fechar } }, icone('activity'), 'Gestão'),
        el('a', { slot: 'menu-item', href: '#/config/escritorio', on: { click: fechar } }, icone('settings'), 'Ajustes'),
        el('div', { slot: 'menu-separador' }),
        el('div', { slot: 'menu-grupo', role: 'group', 'aria-label': 'Ajuda' }, el('div', { slot: 'menu-rotulo', 'aria-hidden': 'true', text: 'Ajuda' }), ...itensDeAjuda(fechar)),
        el('div', { slot: 'menu-separador' }),
        el('div', { slot: 'toggle-group', role: 'group', 'aria-label': 'Tema' }, [['escuro', 'Escuro', 'moon'], ['claro', 'Claro', 'sun'], ['sistema', 'Sistema', 'monitor']].map(([v, n, ic]) =>
          el('button', { type: 'button', 'aria-pressed': String(t === v), 'aria-label': n, title: n, on: { click: () => { trocarTema(v); redesenhar(); } } }, icone(ic)))),
        MODO_API ? el('div', { slot: 'menu-separador' }) : null,
        MODO_API ? el('button', { type: 'button', slot: 'menu-item', on: { click: sair } }, icone('log-out'), 'Sair') : null,
      ];
    }, 213);
  }

  // ---------- Notificações (LíderHub: sino com popover de 380, grupos por dia, marcar como lida) ----------
  // Guardam só o tipo, a referência (caso, contato ou aprovação) e a hora; o texto sai do escritório na hora de mostrar.
  const chaveNotif = () => `adv-notificacoes:${D.usuario?.login || semFict(D.usuario?.nome) || 'demo'}`;
  function lerNotif() { try { const v = JSON.parse(localStorage.getItem(chaveNotif()) || '[]'); return Array.isArray(v) ? v : []; } catch { return []; } }
  function gravarNotif(l) { try { localStorage.setItem(chaveNotif(), JSON.stringify(l.slice(0, 60))); } catch { /* sem armazenamento */ } }
  function textoNotif(n) {
    const k = n.caso ? caso(n.caso) : null;
    if (n.tipo === 'prazo') return [`Prazo urgente${k?.prazo ? `: ${k.prazo.descricao}` : ''}`, k ? semFict(k.apelido) : '', n.caso ? `#/casos/${encodeURIComponent(n.caso)}/prazos` : '#/prazos/urgentes'];
    if (n.tipo === 'intimacao') return ['Intimação nova da vigia', k ? semFict(k.apelido) : 'sem caso ligado', '#/prazos/intimacoes'];
    if (n.tipo === 'pessoa') { const c = contato(n.contato); if (c?.motivo === 'preparar_contrato') return ['Preparar contrato', semFict(c.nome) || '', `#/atendimento/pessoa/${encodeURIComponent(n.contato)}`]; return ['Conversa precisa de pessoa', c ? semFict(c.nome) : '', n.contato ? `#/atendimento/pessoa/${encodeURIComponent(n.contato)}` : '#/atendimento/pessoa']; }
    if (n.tipo === 'aprovacao') { const a = aprovacao(n.aprovacao); return [`Aprovação esperando você${a ? `: ${a.titulo}` : ''}`, a ? semFict(a.quem) : '', n.aprovacao ? `#/aprovacoes/pendentes/${encodeURIComponent(n.aprovacao)}` : '#/aprovacoes/pendentes']; }
    if (n.tipo === 'pedido') { const p = (D.pedidos || []).find((x) => x.id === n.pedido); return [`Pedido para você${p?.texto ? `: ${p.texto}` : ''}`, k ? semFict(k.apelido) : '', n.caso ? `#/casos/${encodeURIComponent(n.caso)}/equipe` : '#/escritorio/hoje']; }
    if (n.tipo === 'automacao') return ['Automação pausada', n.motivo || 'teto de gasto atingido', '#/equipe/automacoes'];
    return ['Documento novo', k ? semFict(k.apelido) : '', n.caso ? `#/casos/${encodeURIComponent(n.caso)}/documentos` : '#/escritorio/hoje'];
  }
  /** Grupos por dia (Hoje, Ontem, dia da semana), os mesmos no sino e na página (item 268). */
  function gruposNotif(l) {
    const grupos = [];
    for (const n of l) {
      const d = n.em.slice(0, 10);
      const nome = d === HOJE ? 'Hoje' : d === somaDias(HOJE, -1) ? 'Ontem' : `${SEMANA[new Date(`${d}T12:00:00Z`).getUTCDay()]}, ${curta(d)}`;
      (grupos.find((g) => g.nome === nome) || grupos[grupos.push({ nome, l: [] }) - 1]).l.push(n);
    }
    return grupos;
  }
  /**
   * Uma notificação (itens 269 e 270): o tempo relativo à direita, com a data e a hora completas na dica, e o
   * `aria-label` com a frase inteira e se está lida.
   */
  function itemNotif(n, marcar, fechar) {
    const [t, sub, href] = textoNotif(n);
    const frase = [t, sub, haQuantoTempo(n.em), n.lida ? 'lida' : 'não lida'].filter(Boolean).join(', ');
    return el('div', { slot: 'notif-item', 'data-lida': n.lida || null },
      el('span', { slot: 'report-stat-icone' }, icone(ICONE_NOTIF[n.tipo] || 'bell')),
      el('a', { href, 'aria-label': frase, on: { click: () => { marcar((x) => x.id === n.id); fechar?.(); } } }, el('div', { text: t }), sub ? el('div', { class: 'peq suave', text: sub }) : null),
      el('time', { slot: 'notif-quando', datetime: n.em, title: dataHoraCompleta(n.em), text: haQuantoTempo(n.em) }),
      n.lida ? el('span', { slot: 'notif-acao-vazia' }) : el('button', { type: 'button', 'aria-label': `Marcar como lida: ${t}`, title: 'Marcar como lida', on: { click: () => marcar((x) => x.id === n.id) } }, icone('check')));
  }
  function botaoNotificacoes() {
    const nl = lerNotif().filter((x) => !x.lida).length;
    const av = avisosDoPainel().length;
    const n = nl + av;
    const rot = ['Notificações e avisos', nl ? `${nl} não lida${nl > 1 ? 's' : ''}` : '', av ? `${av} aviso${av > 1 ? 's' : ''}` : ''].filter(Boolean).join(', ');
    const b = el('button', { type: 'button', slot: 'button', 'data-variante': 'fantasma', 'data-icone': true, 'aria-haspopup': 'dialog', 'aria-label': rot, title: 'Notificações e avisos', on: { click: (e) => abrirNotificacoes(e.currentTarget) } },
      icone('bell'), n ? el('span', { slot: 'contagem', 'data-estado': 'urgente', class: 'sino-contagem', 'aria-hidden': 'true', text: String(n > 9 ? '9+' : n) }) : null);
    return b;
  }
  function abrirNotificacoes(ancora) {
    popoverEm(ancora, 'notificacoes', 'Notificações', (redesenhar, fechar) => {
      const l = lerNotif();
      const grupos = gruposNotif(l);
      const marcar = (fn) => { gravarNotif(lerNotif().map((x) => (fn(x) ? { ...x, lida: true } : x))); redesenhar(); desenharSino(); };
      return [
        ...secaoAvisosNoSino(fechar),
        el('div', { slot: 'menu-cabecalho', 'data-titulo': true }, el('strong', { text: 'Notificações' }),
          l.some((x) => !x.lida) ? el('button', { type: 'button', slot: 'menu-acao', on: { click: () => marcar(() => true) } }, icone('check-check'), 'Marcar todas como lidas') : null),
        l.length ? el('div', { slot: 'notif-lista' }, grupos.map((g) => el('section', { 'aria-label': g.nome }, el('h3', { slot: 'notif-grupo', text: g.nome }),
          g.l.map((n) => itemNotif(n, marcar, fechar)))))
          : el('p', { class: 'peq suave', style: 'padding:16px 12px', text: 'Nada por aqui. O painel anota cada evento novo que aparece ao reler o escritório (a cada 30 s), mesmo com os sons desligados.' }),
        el('div', { slot: 'menu-separador' }),
        el('a', { slot: 'menu-item', href: '#/notificacoes', on: { click: fechar } }, icone('list'), 'Ver todas as notificações'),
        el('a', { slot: 'menu-item', href: '#/config/alertas', on: { click: fechar } }, icone('settings'), 'Alertas e sons'),
      ];
    }, 380);
  }
  function desenharSino() { const velho = document.querySelector('[data-slot="header-acoes"] [aria-label^="Notificações"]'); if (velho) velho.replaceWith(botaoNotificacoes()); }
  /** Avisos do painel (o que precisa de atenção agora) e o próximo dos primeiros passos, no topo do sino. */
  function secaoAvisosNoSino(fechar) {
    const l = avisosDoPainel(); const pend = passosPendentes();
    if (!l.length && !pend.length) return [];
    return [
      l.length ? el('div', { slot: 'menu-cabecalho', 'data-titulo': true }, el('strong', { text: 'Precisa de atenção' })) : null,
      ...l.map((a) => itemAviso(a, fechar)),
      pend.length ? el('a', { slot: 'menu-item', href: '#/escritorio/primeiros-passos', on: { click: fechar } }, icone('milestone'),
        `Primeiros passos: ${linhaPassos()} · próximo: ${pend[0].nome}`) : null,
      el('div', { slot: 'menu-separador' }),
    ].filter(Boolean);
  }

  // ---------- conteúdo ----------
  /** O caso da rota (casos/<id>), ou nada. */
  const casoDaRota = (r) => (r[0] === 'casos' && r[1] ? caso(r[1]) : null);
  /** A tela que fica atrás do caso aberto: a última rota que não era caso (padrão: o funil). */
  const fundo = () => E.fundo || ['escritorio', 'funil'];
  /** #/lia é a Lia em tela cheia, não uma tela: por trás fica a última que a pessoa viu (padrão: o Hoje). */
  const semLia = (r) => (r[0] !== 'lia' ? r : E.fundo && E.fundo[0] !== 'lia' ? E.fundo : ['escritorio', 'hoje']);
  /**
   * Faixas que rolam de lado (item 293): sem barra de rolagem à vista; o esmaecido na borda (data-rola-*) diz que tem
   * mais. A régua das etapas, as abas da ficha e do Marketing, as visões salvas e as abas dos especialistas.
   */
  const FAIXAS_LATERAIS = '[data-slot="stage-ruler"], [data-slot="tabs"], [data-slot="saved-views-tabs"], [data-slot="agent-abas"], [data-slot="agent-topic-rail"], [data-slot="sheet-selos"], [data-slot="toolbar"] > [data-slot="filter-pills"], [data-slot="toolbar-extra"], [data-slot="inbox-scopes"]';
  const marcarFaixas = (raiz) => raiz.querySelectorAll(FAIXAS_LATERAIS).forEach((f) => { if (!f._faixa) { f._faixa = true; marcarRolagem(f); } });
  function conteudo(r) {
    r = semLia(r); // quem redesenha com rota() (releitura, filtros) não passa pelo desenhar()
    const main = document.getElementById('conteudo');
    const k = casoDaRota(r);
    const anterior = document.querySelector('dialog[data-slot="sheet"]');
    const rolagem = k && anterior?.dataset.caso === k.id ? anterior.querySelector('[data-slot="sheet-principal"]')?.scrollTop : null;
    // Gaveta do atendimento (item 136): continua aberta, na mesma rolagem, quando a tela de trás se atualiza.
    if (k) E.gavetaWA = null;
    const rolagemWA = !k && E.gavetaWA && anterior?.dataset.gaveta === E.gavetaWA.id ? anterior.querySelector('[data-slot="sheet-principal"]')?.scrollTop : null;
    const aviso = anterior?.querySelector('[data-slot="toast"]');
    if (anterior) { anterior._trocando = true; anterior.remove(); }
    if (aviso && !k) document.body.append(aviso);
    // Ajustes: a releitura (a cada 30 s ou depois de salvar) mantém a página onde a pessoa estava, sem voltar ao topo.
    const ajusteAntes = main.querySelector('[data-slot="settings-page"]');
    const rolagemAjuste = ajusteAntes && main.dataset.rota === r.join('/') ? ajusteAntes.scrollTop : 0;
    // Lista de casos: marcar um caso, abrir ou fechar a gaveta e a releitura redesenham a tela de trás; a rolagem do quadro
    // (para baixo e para o lado) fica onde estava, em vez de voltar ao começo.
    const tela = (k ? fundo() : r).join('/');
    const quadroAntes = main.dataset.tela === tela ? main.querySelector('[data-slot="record-table-frame"]:has(> table[data-lista-casos])') : null;
    const guardada = E.rolagemLista?.tela === tela ? E.rolagemLista.pos : null; // a casca refez o #conteudo (abrir ou fechar a gaveta)
    E.rolagemLista = null;
    const rolagemLista = quadroAntes ? [quadroAntes.scrollLeft, quadroAntes.scrollTop] : guardada;
    E.sequenciaCasos = null;
    main.replaceChildren(...[].concat(telaDa(k ? fundo() : r)).filter(Boolean));
    main.dataset.rota = r.join('/');
    main.dataset.tela = tela;
    if (rolagemAjuste) { const pag = main.querySelector('[data-slot="settings-page"]'); if (pag) pag.scrollTop = rolagemAjuste; }
    if (rolagemLista) { const q = main.querySelector('[data-slot="record-table-frame"]:has(> table[data-lista-casos])'); if (q) [q.scrollLeft, q.scrollTop] = rolagemLista; }
    rotularCartoes(main);
    marcarFaixas(main);
    ajustarColunas(main, tela);
    main.inert = Boolean(k);
    if (!k) gravarNaUrl(r);
    document.querySelector('[data-slot="app-frame"]').toggleAttribute('data-com-marcados', E.marcados.size > 0);
    if (!k) { mostrarGavetaWA(rolagemWA); return; }
    const folha = telaCaso(k, r[2] || 'resumo');
    if (rolagem == null) folha.dataset.entrando = '';
    document.body.append(folha);
    ajustarColunas(folha, `caso:${r[2] || 'resumo'}`);
    marcarFaixas(folha);
    colapsavelNaGaveta(folha);
    folha.showModal();
    if (aviso) folha.append(aviso);
    if (rolagem != null) folha.querySelector('[data-slot="sheet-principal"]').scrollTop = rolagem;
    else folha._foco.focus({ preventScroll: true });
  }
