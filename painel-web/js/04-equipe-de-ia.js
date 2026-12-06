  // ---------- Equipe de IA (pedido do dono, 04/12/2026: a experiência da página de agentes do LíderHub) ----------
  // Lista e tela de cada especialista: casca com trilho de tópicos (o estado vai no próprio item), Testar/Mapa,
  // Respostas, Modelos e mensagens, Integrações, Ativação, Execuções e feedback e Avançado (Geral, Processos,
  // Conhecimento, Propriedades). A ficha vem dos arquivos do PLUGIN (/api/equipe): o painel só mostra; as instruções
  // mudam pelo Claude Code, com os testes do plugin.
  const semPrefixo = (a) => String(a || '').replace(/^adv:/, '');
  const EQUIPE = () => (MODO_API ? E.equipe : window.ADV?.equipe) || null;
  // Servidor iniciado antes desta tela (o app.js novo vem do disco, a rota não): explica em vez de repetir "Não encontrado".
  const carregarFichas = () => {
    if (!MODO_API || E.equipe !== undefined || emLeitura.has('equipe')) return;
    emLeitura.add('equipe');
    api('/api/equipe').then((r) => { E.equipe = r; E.equipeErro = ''; }).catch((e) => { E.equipe = null; E.equipeErro = e.message; })
      .finally(() => { emLeitura.delete('equipe'); redesenharNoLugar('conteudo'); });
  };
  const semEquipe = () => (E.equipeErro
    ? vazio('Não consegui ler a equipe.', botao('Tentar de novo', { icone: 'rotate-ccw', on: { click: () => { E.equipe = undefined; E.equipeErro = ''; conteudo(rota()); } } }),
      /404|n[ãa]o encontrad/i.test(E.equipeErro) ? 'o servidor do painel foi iniciado antes desta tela existir: reinicie o painel (pare e rode de novo o mesmo comando) e recarregue a página.' : E.equipeErro)
    : esqueleto('Lendo a equipe…', 6));
  const carregarExecucoes = () => { if (MODO_API && E.execTodas === undefined) carregar('execucoes:todas', '/api/execucoes/todas', (r) => { E.execTodas = r.execucoes; if (r.executor) EXECUTOR = r.executor; }); };
  const fichaDe = (id) => EQUIPE()?.fichas.find((f) => f.id === id) || null;
  const NOME_MODELO = { haiku: 'Haiku (rápido)', sonnet: 'Sonnet (padrão)', opus: 'Opus (julgamento jurídico)' };
  const NOME_ESFORCO = { low: 'baixo', medium: 'médio', high: 'alto' };
  const FERRAMENTAS = [
    [['Read', 'Glob', 'Grep'], 'file-search', 'Lê arquivos', 'a pasta do caso e as referências do plugin'],
    [['Write', 'Edit'], 'file-pen-line', 'Grava arquivos', 'só na pasta do caso (adv/…)'],
    [['Bash'], 'square-terminal', 'Roda o adv', 'comandos do plugin: cálculo, prazos, consultas'],
    [['WebSearch', 'WebFetch'], 'globe', 'Pesquisa na web', 'fontes oficiais, com link e data'],
  ];
  function dadosEspecialista(id) {
    const execs = (E.execTodas || []).filter((x) => semPrefixo(x.agente) === id);
    const pedidos = (D.pedidos || []).filter((p) => semPrefixo(p.agente) === id);
    const ia = (D.producao?.ia?.por_agente || []).find((a) => semPrefixo(a.agente) === id) || null;
    const correcoes = (D.producao?.retrabalho?.por_agente || []).find((a) => semPrefixo(a.agente) === id) || null;
    const rodando = execs.some((x) => ['na_fila', 'rodando'].includes(x.estado));
    const problema = execs.filter((x) => ['erro', 'interrompida'].includes(x.estado));
    const ultima = execs.map((x) => x.criada_em).filter(Boolean).sort().pop() || '';
    const situacao = rodando ? ['Rodando', 'rodando'] : pedidos.length ? ['Com pedido', 'pedido'] : ['Disponível', 'livre'];
    return { execs, pedidos, ia, correcoes, problema, ultima, situacao };
  }
  const quandoFoi = (iso) => (iso ? new Date(iso).toLocaleString('pt-BR', { day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' }) : '—');
  const avatarAgente = (f, g) => el('span', { slot: 'agent-avatar', 'data-cor': f?.cor || null, 'data-tamanho': g ? 'g' : null, 'aria-hidden': 'true' }, icone('bot'));
  const pilulaAgente = ([t, e]) => el('span', { slot: 'agent-pill', 'data-situacao': e, text: t });
  const pilulaVersao = () => el('span', { slot: 'agent-version-pill' }, el('i', { 'aria-hidden': 'true' }), `v${EQUIPE()?.versao || '—'}`);
  const DICA_VERSAO = 'A versão do plugin ADV instalada no computador do escritório. Todos os especialistas mudam juntos, quando o plugin é atualizado; quem atende é sempre a versão instalada.';
  /** Estado de cada tópico em uma linha (como no LíderHub): o resumo vai no item do trilho; o grave pinta a linha. */
  function topicosDoEspecialista(f, a) {
    const metodos = f.ativacao.metodos.length;
    const auto = f.ativacao.automacao_etapas;
    const corr = a.correcoes?.correcoes || 0;
    return [
      { grupo: 'Configurar', id: 'testar', ic: 'message-square', t: 'Testar', linha: !MODO_API ? 'só no servidor' : EXECUTOR?.ligado ? 'Converse com ele num caso' : 'Executor desligado' },
      { grupo: 'Configurar', id: 'respostas', ic: 'audio-lines', t: 'Respostas', linha: `${(f.modelo || '—').replace(/^./, (x) => x.toUpperCase())} · esforço ${NOME_ESFORCO[f.esforco] || f.esforco || '—'}` },
      { grupo: 'Configurar', id: 'modelos', ic: 'message-square-text', t: 'Modelos e mensagens', linha: f.modelos.length ? `${f.modelos.length} modelo${f.modelos.length > 1 ? 's' : ''} do plugin` : 'Nenhum modelo', ok: f.modelos.length > 0 },
      { grupo: 'Configurar', id: 'integracoes', ic: 'plug', t: 'Integrações', linha: FERRAMENTAS.filter(([ks]) => ks.some((k) => f.ferramentas.includes(k))).map(([, , t]) => t.split(' ')[0]).join(' · ') || 'Nenhuma' },
      { grupo: 'Acompanhar', id: 'ativacao', ic: 'circle-play', t: 'Ativação', linha: metodos || auto.length ? [metodos ? `${metodos} método${metodos > 1 ? 's' : ''}` : '', auto.length ? `${auto.length} etapa${auto.length > 1 ? 's' : ''} automática${auto.length > 1 ? 's' : ''}` : ''].filter(Boolean).join(' · ') : 'Nenhum método chama', estado: metodos || auto.length ? null : 'urgente' },
      { grupo: 'Acompanhar', id: 'execucoes', ic: 'rotate-ccw', t: 'Execuções e feedback', linha: a.problema.length ? `${a.problema.length} com problema` : a.execs.length || corr || a.pedidos.length ? [a.execs.length ? `${a.execs.length} execuç${a.execs.length > 1 ? 'ões' : 'ão'}` : '', a.pedidos.length ? `${a.pedidos.length} pedido${a.pedidos.length > 1 ? 's' : ''}` : '', corr ? `${corr} correç${corr > 1 ? 'ões' : 'ão'}` : ''].filter(Boolean).join(' · ') : 'Nada por tratar', estado: a.problema.length ? 'pendente' : null },
    ];
  }
  function menuDoEspecialista(ancora, f) {
    popoverEm(ancora, 'agente', `Ações de ${nomeAgente(f.id)}`, (_, fechar) => [
      itemMenu('pencil', 'Abrir', 'a ficha do especialista', `#/equipe/especialistas/${f.id}`, fechar),
      itemMenu('rotate-ccw', 'Ver execuções', 'o que ele rodou e o que o revisor corrigiu', `#/equipe/especialistas/${f.id}/execucoes`, fechar),
      itemMenu('sparkles', 'Pedir em um caso', 'o pedido fica na fila do caso', () => pedirNoCaso(f.id), fechar),
    ], 260);
  }
  function pedirNoCaso(id) {
    const l = ativos();
    if (!l.length) return avisar('Não há caso ativo.');
    const sel = el('select', { slot: 'select', 'aria-label': 'Caso', style: 'width:100%;max-width:none' }, l.map((k) => el('option', { value: k.id, text: semFict(k.apelido) })));
    const d = el('dialog', { slot: 'dialog', 'data-estreito': true, 'aria-labelledby': 'pc-t' }, el('form', { method: 'dialog' },
      el('div', { slot: 'dialog-corpo' }, el('div', { slot: 'dialog-cabeca' }, el('h2', { id: 'pc-t', text: `Pedir em um caso · ${nomeAgente(id)}` })), el('p', { class: 'suave', text: 'Em qual caso? O pedido fica na fila dele até alguém rodar.' }), campo('Caso', sel)),
      el('div', { slot: 'dialog-pe' }, el('button', { slot: 'button', 'data-variante': 'contorno', type: 'submit', value: 'cancelar' }, 'Cancelar'), el('button', { slot: 'button', 'data-variante': 'primario', type: 'submit', value: 'ok' }, 'Continuar'))));
    d.addEventListener('close', () => { d.remove(); if (d.returnValue === 'ok') { const k = caso(sel.value); if (k) pedirEquipe(k, undefined, id, { modo: 'agente' }); } });
    document.body.append(d); d.showModal();
  }
  /** Texto do plugin (referência ou modelo) em leitura, no diálogo largo. */
  function lerTextoDoPlugin(titulo, carregarTexto) {
    const corpo = el('div', { slot: 'agent-texto' }, esqueleto('Lendo…', 6));
    const d = el('dialog', { slot: 'dialog', 'data-largo': true, 'aria-labelledby': 'tp-t' }, el('form', { method: 'dialog' },
      el('div', { slot: 'dialog-corpo' }, el('div', { slot: 'dialog-cabeca' }, el('h2', { id: 'tp-t', text: titulo }), selo('Só leitura', null, 'eye')), corpo),
      el('div', { slot: 'dialog-pe' }, el('span', { class: 'peq suave', text: 'Muda pelo Claude Code, com os testes do plugin.' }), el('button', { slot: 'button', 'data-variante': 'contorno', type: 'submit' }, 'Fechar'))));
    d.addEventListener('close', () => d.remove());
    document.body.append(d); d.showModal();
    Promise.resolve(carregarTexto()).then((t) => corpo.replaceChildren(t == null ? el('p', { class: 'suave', text: 'A demonstração estática não traz este texto: abra no servidor do painel.' }) : markdownLia(t)))
      .catch((err) => corpo.replaceChildren(el('p', { text: `Não consegui ler: ${err.message}` })));
  }
  const tamanhoTexto = (n) => (n >= 1000 ? `${(n / 1000).toLocaleString('pt-BR', { maximumFractionDigits: 1 })} mil caracteres` : `${n} caracteres`);

  // --- lista ---
  /** Descrição do agente sem os comandos do terminal ("(adv rural)", "; adv bpc)"): a tela é para quem decide, não para quem roda. */
  const semComandos = (t) => String(t || '').replace(/\s*\((?:adv|via adv) [^)]*\)/g, '').replace(/;\s*adv [^)]*\)/g, ')').replace(/\bo adv\b/g, 'o sistema').replace(/\s{2,}/g, ' ');
  function telaEspecialistas() {
    carregarFichas(); carregarExecucoes();
    if (!EQUIPE()) return semEquipe();
    const todos = AGENTES_EQUIPE.map(([id, nome]) => ({ id, nome, f: fichaDe(id), ...dadosEspecialista(id) })).filter((a) => a.f);
    const comAtividade = todos.filter((a) => a.execs.length || a.pedidos.length || a.ia);
    const comPedido = todos.filter((a) => a.pedidos.length);
    const filtro = E.filtroAgentes || 'todos';
    const busca = (E.buscaAgentes || '').trim().toLowerCase();
    const vis = (filtro === 'atividade' ? comAtividade : filtro === 'pedido' ? comPedido : todos)
      .filter((a) => !busca || `${a.nome} ${a.f.descricao} ${a.f.frente?.nome || ''}`.toLowerCase().includes(busca));
    const alternar = el('div', { slot: 'toggle-group', role: 'group', 'aria-label': 'Quais especialistas' }, [['todos', 'Todos', todos.length], ['atividade', 'Com atividade', comAtividade.length], ['pedido', 'Com pedido', comPedido.length]].map(([v, t, n]) =>
      el('button', { type: 'button', 'aria-pressed': String(filtro === v), on: { click: () => { E.filtroAgentes = v; conteudo(rota()); } } }, t, ' ', el('span', { slot: 'agent-view-tab-count', text: String(n) }))));
    const caixa = el('input', { slot: 'input', type: 'search', placeholder: 'Buscar especialista', 'aria-label': 'Buscar especialista', value: E.buscaAgentes || '' });
    caixa.addEventListener('input', () => { E.buscaAgentes = caixa.value; const pos = caixa.selectionStart; conteudo(rota()); const n = document.querySelector('[data-slot="agents-busca"] input'); if (n) { n.focus(); n.setSelectionRange(pos, pos); } });
    const colSit = new Set(vis.map((a) => a.situacao)).size > 1;
    const colUlt = vis.some((a) => a.ultima);
    return [el('div', { slot: 'agents-cabeca' },
      el('div', {}, el('h1', { text: 'Especialistas' }), el('p', { class: 'suave', text: 'A equipe de IA do ADV: cada especialista cuida de uma frente do caso e entrega para a advogada decidir.' })),
      botao('Pedir em um caso', { variante: 'primario', icone: 'sparkles', on: { click: () => pedirNoCaso('triagem') } })),
    el('div', { slot: 'agents-linha2' }, el('h2', { text: 'Sua equipe' }), comDica(pilulaVersao(), DICA_VERSAO), el('span', { class: 'espaco' }), el('label', { slot: 'agents-busca' }, icone('search'), caixa), alternar),
    vis.length ? el('div', { slot: 'record-table-frame' }, el('table', { slot: 'record-table', 'data-cartoes': true, 'data-agentes': true },
      // Auditoria de UX (05/12/2026): a versão é a mesma para todos (vai uma vez, no título); Situação e Última execução
      // só aparecem quando dizem algo (alguém fora do "Disponível", alguém que já rodou).
      el('thead', {}, el('tr', {}, el('th', { text: 'Especialista' }), el('th', { text: 'Frente' }), el('th', { text: 'Processos' }), el('th', { text: 'Modelo' }),
        colSit ? el('th', { text: 'Situação' }) : null, colUlt ? el('th', { text: 'Última execução' }) : null, el('th', { scope: 'col' }, el('span', { class: 'sr', text: 'Ações' })))),
      el('tbody', {}, vis.map((a) => el('tr', {},
        el('td', {}, el('a', { slot: 'agent-nome', href: `#/equipe/especialistas/${a.id}` }, avatarAgente(a.f), el('span', {}, el('strong', { text: a.nome }), el('span', { class: 'peq suave', text: semComandos(a.f.descricao) })))),
        el('td', { text: a.f.frente?.nome || '—' }), el('td', { text: String(a.f.processos.length) }), el('td', { text: (a.f.modelo || '—').replace(/^./, (x) => x.toUpperCase()) }),
        colSit ? el('td', {}, pilulaAgente(a.situacao)) : null, colUlt ? el('td', { text: quandoFoi(a.ultima) }) : null,
        el('td', {}, el('button', { type: 'button', slot: 'button', 'data-variante': 'fantasma', 'data-icone': true, 'aria-label': `Ações de ${a.nome}`, title: 'Ações', on: { click: (e) => menuDoEspecialista(e.currentTarget, a.f) } }, icone('ellipsis')))))))) : vazio(busca ? 'Nenhum especialista com esse nome.' : 'Nenhum especialista nesta visão.')];
  }

  // --- tela de um especialista ---
  function telaEspecialista(id, topico, aba) {
    carregarFichas(); carregarExecucoes();
    if (!EQUIPE()) return semEquipe();
    const f = fichaDe(id);
    if (!f) return telaEspecialistas();
    const a = dadosEspecialista(id);
    const nome = nomeAgente(id);
    const topicos = topicosDoEspecialista(f, a);
    const atual = topico === 'avancado' || topicos.some((t) => t.id === topico) ? topico : 'testar';
    const base = `#/equipe/especialistas/${id}`;
    const linkTopico = (t) => el('a', { slot: 'agent-topic-row', href: `${base}/${t.id}`, 'aria-current': atual === t.id ? 'page' : null, 'data-estado': t.estado || null, title: `${t.t}: ${t.linha}` },
      icone(t.ic), el('span', {}, el('strong', { text: t.t }), el('span', { slot: 'agent-topic-linha', 'data-ok': t.ok || null }, t.ok ? icone('circle-check') : t.estado ? icone('info') : null, t.linha)));
    const trilho = el('nav', { slot: 'agent-topic-rail', 'aria-label': `Tópicos de ${nome}` },
      ['Configurar', 'Acompanhar'].map((g) => [el('h2', { text: g }), topicos.filter((t) => t.grupo === g).map(linkTopico)]),
      el('span', { class: 'espaco' }),
      el('a', { slot: 'agent-topic-row', 'data-rodape': true, href: `${base}/avancado`, 'aria-current': atual === 'avancado' ? 'page' : null, title: 'Avançado' }, icone('waypoints'), el('span', {}, el('strong', { text: 'Avançado' }))),
      botaoRecolherTopicos());
    const versao = el('button', { type: 'button', slot: 'agent-version-status', 'aria-label': `v${EQUIPE().versao} no ar. Sobre a versão`, title: 'Sobre a versão', on: { click: (e) => popoverEm(e.currentTarget, 'versao', 'Versão', () => [
      el('div', { slot: 'agent-versao-item', 'data-atual': true }, el('strong', { text: `Versão ${EQUIPE().versao}` }), el('span', { class: 'peq suave', text: 'No ar · a instalada neste computador' })),
      el('p', { class: 'peq suave', style: 'margin:8px 12px', text: DICA_VERSAO }),
      el('p', { class: 'peq suave', style: 'margin:0 12px 10px', text: 'Mudar as instruções: pelo Claude Code, com os testes do plugin. O painel só mostra.' })], 320) } }, icone('rotate-ccw'), el('span', { text: `v${EQUIPE().versao}` }));
    const topo = el('div', { slot: 'studio-top-bar' },
      el('a', { slot: 'button', 'data-variante': 'fantasma', href: '#/equipe/especialistas' }, icone('arrow-left'), 'Voltar'),
      el('span', { slot: 'agent-topo-nome' }, avatarAgente(f), el('h1', { text: nome }), pilulaAgente(a.situacao)),
      el('span', { class: 'espaco' }), versao,
      botao('Pedir ao especialista', { variante: 'primario', icone: 'sparkles', on: { click: () => pedirNoCaso(id) } }));
    // No celular o trilho vira faixa rolável: o tópico aberto fica à vista.
    requestAnimationFrame(() => { const r = trilho.querySelector('[aria-current="page"]'); if (r && trilho.scrollWidth > trilho.clientWidth) trilho.scrollLeft = r.offsetLeft - 8; });
    const corpo = atual === 'avancado' ? avancadoDoEspecialista(f, aba, base) : ({ testar: testarEspecialista, respostas: respostasDoEspecialista, modelos: modelosDoEspecialista, integracoes: integracoesDoEspecialista, ativacao: ativacaoDoEspecialista, execucoes: execucoesDoEspecialista }[atual])(f, a, aba, base);
    return [topo, el('div', { slot: 'agent-shell', 'data-topicos-recolhidos': topicosRecolhidos() || null }, trilho, el('div', { slot: 'agent-corpo' }, corpo), painelAtencao(f, a, topicos, base))];
  }
  /** Coluna da direita: o que pede atenção (como o "Vamos terminar este agente" do LíderHub) e perguntas à Lia. */
  function painelAtencao(f, a, topicos, base) {
    const itens = [
      ...topicos.filter((t) => t.estado).map((t) => [t.estado, `${t.t}: ${t.linha}`, `${base}/${t.id}`]),
      ...(a.pedidos.length ? [['pendente', `${a.pedidos.length} pedido${a.pedidos.length > 1 ? 's' : ''} na fila`, `${base}/execucoes/pedidos`]] : []),
      ...(a.correcoes?.correcoes ? [['pendente', `O revisor corrigiu ${a.correcoes.correcoes} vez${a.correcoes.correcoes > 1 ? 'es' : ''}`, `${base}/execucoes/feedback`]] : []),
    ];
    const nome = nomeAgente(f.id);
    return el('aside', { slot: 'agent-assistente', 'aria-label': 'Atenção e perguntas' },
      el('div', { slot: 'agent-assistente-cab' }, el('strong', { text: 'Lia' }), el('span', { class: 'peq suave', text: `Sobre o especialista ${nome}` })),
      el('div', { slot: 'agent-assistente-corpo' },
        el('h3', { text: itens.length ? 'O que pede atenção' : 'Tudo em ordem' }),
        itens.length ? itens.map(([est, t, href]) => el('a', { slot: 'agent-tarefa', 'data-estado': est, href }, icone(est === 'urgente' ? 'circle-exclamation-point' : 'info'), el('span', { text: t }), icone('arrow-right'))) : el('p', { class: 'peq suave', text: 'Nenhum pedido parado, nenhuma execução com problema.' }),
        el('h3', { text: 'Pergunte à Lia' }),
        [`Especialista ${nome}: o que faz e quando a equipe o chama?`, `Em quais casos o especialista ${nome} está trabalhando agora?`, `O que o revisor mais corrige no trabalho do especialista ${nome}?`].map((q) =>
          el('button', { type: 'button', slot: 'agent-sugestao', on: { click: () => { abrirLia(); setTimeout(() => { if (!LIA.caixa) return; LIA.caixa.value = q; LIA.caixa.dispatchEvent(new Event('input')); LIA.caixa.focus(); }, 60); } } }, icone('sparkles'), q))));
  }
  /** Trilho de tópicos recolhível (como o menu da seção): só os ícones, o nome e o estado na dica. */
  const topicosRecolhidos = () => { try { return localStorage.getItem('adv-topicos-recolhidos') === '1'; } catch { return false; } };
  const botaoRecolherTopicos = () => {
    const v = topicosRecolhidos();
    return el('button', { type: 'button', slot: 'section-recolher', 'aria-expanded': String(!v), 'aria-label': v ? 'Abrir tópicos' : 'Recolher tópicos', title: v ? 'Abrir os tópicos' : 'Recolher os tópicos',
      on: { click: (e) => {
        const nv = !topicosRecolhidos();
        try { localStorage.setItem('adv-topicos-recolhidos', nv ? '1' : '0'); } catch { /* vale até recarregar */ }
        e.currentTarget.closest('[data-slot="agent-shell"]')?.toggleAttribute('data-topicos-recolhidos', nv);
        e.currentTarget.replaceWith(botaoRecolherTopicos());
      } } }, icone(v ? 'panel-left-open' : 'panel-left-close'), el('span', { text: 'Recolher tópicos' }));
  };
  const cabecaTopico = (titulo, sub, extra) => el('div', { slot: 'agent-topico-cab' }, el('div', {}, el('h2', { class: 'linha' }, titulo, extra || null), sub ? el('p', { class: 'suave', text: sub }) : null));

  // Testar (com a visão Mapa, como no LíderHub)
  function testarEspecialista(f) {
    const visao = E.espVisao === 'mapa' ? 'mapa' : 'testar';
    const barra = el('div', { slot: 'agent-workbench-center-bar' }, el('span', { class: 'espaco' }), el('div', { slot: 'toggle-group', role: 'group', 'aria-label': 'O que mostrar' },
      [['testar', 'Testar'], ['mapa', 'Mapa']].map(([v, t]) => el('button', { type: 'button', 'aria-pressed': String(visao === v), on: { click: () => { E.espVisao = v; conteudo(rota()); } } }, t))));
    if (visao === 'mapa') return [barra, mapaDoEspecialista(f)];
    const l = ativos();
    if (!l.length) return [barra, vazio('Não há caso ativo para testar.', null, 'o especialista sempre trabalha sobre um caso: ele lê a pasta do caso e responde.')];
    E.espCaso = l.some((k) => k.id === E.espCaso) ? E.espCaso : l[0].id;
    const sel = el('select', { slot: 'select', 'aria-label': 'Caso do teste', on: { change: () => { E.espCaso = sel.value; conteudo(rota()); } } }, l.map((k) => el('option', { value: k.id, text: semFict(k.apelido), selected: k.id === E.espCaso })));
    const k = caso(E.espCaso);
    return [barra, el('section', { slot: 'agent-test-panel' },
      el('div', { slot: 'agent-test-start' }, avatarAgente(f, true), el('h2', { text: `Conversar com ${nomeAgente(f.id)}` }),
        el('p', { class: 'suave', text: 'Ele lê o caso escolhido e responde. Não grava nada no caso; o que precisar virar trabalho vai para a fila com "Pôr na fila".' }),
        el('label', { slot: 'agent-test-caso' }, el('span', { class: 'peq suave', text: 'Caso' }), sel)),
      conversaEspecialista(k, null, f.id))];
  }
  function mapaDoEspecialista(f) {
    const no = (tipo, ic, titulo, n, linhas, mais) => el('div', { slot: 'agent-map-node', 'data-tipo': tipo },
      el('div', { slot: 'agent-map-node-cab' }, icone(ic), el('span', { text: titulo }), n != null ? el('span', { slot: 'agent-view-tab-count', text: String(n) }) : null),
      el('ul', {}, linhas.slice(0, 6).map((t) => el('li', { text: t }))), linhas.length > 6 ? el('span', { class: 'peq suave', text: `e mais ${linhas.length - 6}${mais ? ` ${mais}` : ''}` }) : null);
    const primeira = f.instrucoes.replace(/[*`#]/g, '').split('\n').find((x) => x.trim()) || '';
    return el('div', { slot: 'agent-map' },
      el('div', { slot: 'agent-map-col' }, el('span', { slot: 'agent-map-rotulo', text: 'Quem chama' }),
        no('ativacao', 'circle-play', 'Métodos', f.ativacao.metodos.length, f.ativacao.metodos.map((m) => `/adv:${m.id}`), 'métodos'),
        f.ativacao.automacao_etapas.length ? no('ativacao', 'bot', 'Automações', null, f.ativacao.automacao_etapas.map((e) => `etapa ${nomeEtapa(e)}`)) : null),
      el('div', { slot: 'agent-map-col' }, el('span', { slot: 'agent-map-rotulo', text: 'O especialista' }),
        el('div', { slot: 'agent-map-node', 'data-tipo': 'agente' }, el('div', { slot: 'agent-map-node-cab' }, avatarAgente(f), el('strong', { text: nomeAgente(f.id) })),
          el('p', { class: 'peq', text: f.descricao }), el('p', { class: 'peq suave', text: primeira.slice(0, 180) }),
          el('p', { class: 'peq suave', text: `${f.processos.length} processos · ${f.conhecimento.length} referências · ${f.modelo}` })),
        no('regras', 'shield-check', 'Regras da equipe', null, ['protocolo-adv: fonte, comando e conferência em cada número', 'nada sai do escritório sem a advogada']),
        no('dados', 'file-search', 'Lê', f.le.length, f.le, 'arquivos')),
      el('div', { slot: 'agent-map-col' }, el('span', { slot: 'agent-map-rotulo', text: 'Processos' }),
        f.processos.map((p) => el('a', { slot: 'agent-map-node', 'data-tipo': 'processo', href: `#/equipe/especialistas/${f.id}/avancado/processos/${encodeURIComponent(p.nome)}` },
          el('div', { slot: 'agent-map-node-cab' }, icone('list-checks'), el('span', { text: 'Processo' }), p.etapas ? el('span', { class: 'peq suave', text: `${p.etapas} etapas` }) : null),
          el('strong', { text: p.nome }), el('p', { class: 'peq suave', text: p.texto.replace(/[*`#]/g, '').slice(0, 110) })))),
      el('div', { slot: 'agent-map-col' }, el('span', { slot: 'agent-map-rotulo', text: 'Entrega' }),
        no('acoes', 'file-pen-line', 'Grava', f.grava.length, f.grava, 'arquivos'),
        f.frente ? no('acoes', 'users', `Frente ${f.frente.nome}`, null, [`etapas: ${f.frente.etapas.map(nomeEtapa).join(', ')}`, ...(f.frente.colegas.length ? [`com: ${f.frente.colegas.map(nomeAgente).join(', ')}`] : [])]) : null,
        no('acoes', 'stamp', 'Depois', null, ['o revisor confere (quando é peça ou parecer)', 'a advogada decide nos portões'])),
      el('p', { slot: 'agent-map-legenda', class: 'peq suave', text: 'Da esquerda para a direita: quem chama → o especialista e o que ele lê → os processos que segue → o que ele grava. Clique num processo para ler as etapas.' }));
  }
  function respostasDoEspecialista(f) {
    const grupo = (rotulo, opcoes, atual) => el('div', { slot: 'toggle-group', role: 'group', 'aria-label': rotulo, 'data-leitura': true },
      opcoes.map(([v, t]) => el('button', { type: 'button', 'aria-pressed': String(atual === v), disabled: atual !== v, text: t })));
    return [cabecaTopico('Respostas', 'Qual modelo de IA ele usa, quanto pensa antes de responder e o tamanho da entrega.'),
      el('section', { slot: 'agent-card' }, el('h3', { class: 'linha' }, icone('cpu'), 'Modelo'), el('p', { class: 'peq suave', text: 'Haiku para mensagens simples, Sonnet para o trabalho do dia e Opus onde há julgamento jurídico (estratégia, pesquisa, peça e revisão).' }),
        grupo('Modelo', [['haiku', 'Haiku'], ['sonnet', 'Sonnet'], ['opus', 'Opus']], f.modelo), el('p', { class: 'peq', text: NOME_MODELO[f.modelo] || f.modelo })),
      el('section', { slot: 'agent-card' }, el('h3', { class: 'linha' }, icone('gauge'), 'Esforço'), el('p', { class: 'peq suave', text: 'Quanto ele raciocina antes de responder. Mais esforço, mais tempo e mais custo.' }),
        grupo('Esforço', [['low', 'Baixo'], ['medium', 'Médio'], ['high', 'Alto']], f.esforco)),
      el('section', { slot: 'agent-card' }, el('h3', { class: 'linha' }, icone('file-text'), 'Tamanho da entrega'), el('p', { text: f.tamanho_maximo || 'Sem limite escrito nas instruções.' })),
      el('p', { slot: 'agent-aviso', class: 'peq' }, icone('info'), ' Só leitura. O roteamento entre modelos está em referencias/roteamento.md; mudar pede o Claude Code e os testes do plugin.')];
  }
  function modelosDoEspecialista(f, _a, aba) {
    if (!f.modelos.length) return [cabecaTopico('Modelos e mensagens', 'Os modelos do plugin que ele preenche: mensagens ao cliente, documentos e peças.'), vazio('Este especialista não usa modelo pronto.', null, 'os modelos de mensagem, documento e peça que o especialista cita nas instruções.')];
    const atual = f.modelos.find((m) => m.caminho === decodeURIComponent(aba || '')) || f.modelos[0];
    const texto = EQUIPE().modelos_texto?.[atual.caminho] || '';
    const GRUPO = { mensagens: 'Mensagem', documentos: 'Documento', pecas: 'Peça' };
    return [cabecaTopico('Modelos e mensagens', 'Os modelos do plugin que ele preenche: mensagens ao cliente, documentos e peças.', el('span', { slot: 'agent-topic-status', 'data-ok': true }, icone('circle-check'), 'Tudo do plugin')),
      el('div', { slot: 'agent-dupla' },
        el('div', { slot: 'agent-dupla-lista' }, el('h3', { class: 'linha' }, 'Usados', el('span', { slot: 'agent-view-tab-count', text: String(f.modelos.length) })),
          f.modelos.map((m) => el('a', { slot: 'agent-quick-message-item', href: `#/equipe/especialistas/${f.id}/modelos/${encodeURIComponent(m.caminho)}`, 'aria-current': m === atual ? 'true' : null, title: `modelos/${m.caminho}` },
            el('strong', { text: `${nomeModelo(`x/${m.arquivo.replace(/\.md$/, '')}`)}${m.area ? ` (${m.area === 'bpc' ? 'BPC' : m.area})` : ''}` }), el('span', { class: 'peq suave', text: m.area ? `${GRUPO[m.grupo]} · ${m.area === 'bpc' ? 'BPC' : m.area.replace(/^./, (x) => x.toUpperCase())}` : GRUPO[m.grupo] || m.grupo })))),
        el('div', { slot: 'agent-dupla-detalhe' },
          atual.grupo === 'mensagens' ? el('div', { slot: 'agent-whats' }, el('span', { slot: 'agent-whats-dia', text: 'Prévia' }), el('div', { slot: 'agent-whats-balao' }, markdownLia(texto))) : el('div', { slot: 'agent-texto' }, markdownLia(texto)),
          el('p', { class: 'peq suave', text: 'Os [campos] e lacunas são preenchidos com os dados do caso; o texto sai só depois de alguém conferir.' })))];
  }
  function integracoesDoEspecialista(f) {
    const usadas = FERRAMENTAS.filter(([ks]) => ks.some((k) => f.ferramentas.includes(k)));
    return [cabecaTopico('Integrações', 'O que ele consegue fazer no computador do escritório.'),
      usadas.length ? el('div', { slot: 'agent-lista-cartoes' }, usadas.map(([ks, ic, t, d]) => el('div', { slot: 'agent-card', 'data-linha': true }, el('span', { slot: 'agent-card-icone' }, icone(ic)),
        el('div', {}, el('strong', { text: t }), el('p', { class: 'peq suave', text: d }), el('code', { class: 'peq', text: ks.filter((k) => f.ferramentas.includes(k)).join(', ') })), selo('Ligada', 'assinado', 'circle-check')))) : vazio('Nenhuma integração.'),
      f.skills.length ? el('section', { slot: 'agent-card' }, el('h3', { text: 'Habilidades carregadas' }), el('p', { class: 'peq suave', text: f.skills.join(', ') })) : null,
      el('a', { slot: 'button', 'data-variante': 'contorno', href: '#/config/integracoes', style: 'justify-self:start' }, icone('arrow-up-right'), 'Ver integrações do escritório')];
  }
  function ativacaoDoEspecialista(f) {
    const at = f.ativacao;
    const ativo = at.metodos.length || at.automacao_etapas.length;
    return [cabecaTopico('Ativação', 'Quem passa trabalho para este especialista.', ativo ? null : el('span', { slot: 'agent-topic-status', 'data-estado': 'urgente' }, icone('circle-exclamation-point'), 'Nenhum método chama')),
      el('section', { slot: 'agent-card', 'data-estado': ativo ? null : 'urgente' }, el('div', { class: 'linha', style: 'justify-content:space-between;gap:12px' },
        el('div', {}, el('strong', { class: 'linha' }, el('i', { slot: 'agent-ponto', 'data-ok': ativo ? true : null }), ativo ? 'Atende pelos métodos da equipe' : 'Só é chamado avulso'),
          el('p', { class: 'peq suave', text: ativo ? 'O coordenador chama este especialista quando segue um dos métodos abaixo; com as automações ligadas, ele também entra sozinho nas etapas indicadas.' : 'Nenhum método da equipe o chama: ele só trabalha quando alguém pede direto, num caso.' })),
        botao('Pedir em um caso', { variante: 'primario', icone: 'sparkles', on: { click: () => pedirNoCaso(f.id) } }))),
      el('section', { slot: 'agent-secao' }, el('h3', { class: 'linha' }, 'Métodos', el('span', { slot: 'agent-view-tab-count', text: String(at.metodos.length) })),
        at.metodos.length ? el('ul', { slot: 'agent-linhas' }, at.metodos.map((m) => el('li', {}, icone('workflow'), el('div', {}, el('strong', { text: m.titulo }), el('span', { class: 'peq suave', text: m.descricao || `/adv:${m.id}` })), el('code', { class: 'peq', text: `/adv:${m.id}` })))) : el('p', { class: 'peq suave', text: 'Nenhum método passa trabalho para ele.' })),
      el('section', { slot: 'agent-secao' }, el('h3', { class: 'linha' }, 'Automações', el('span', { slot: 'agent-view-tab-count', text: String(at.automacao_etapas.length) })),
        at.automacao_etapas.length ? el('p', { class: 'peq', text: `Com as automações ligadas, entra sozinho quando o caso chega em: ${at.automacao_etapas.map(nomeEtapa).join(', ')}.` }) : el('p', { class: 'peq suave', text: 'As automações não o chamam sozinhas.' }),
        el('a', { href: '#/equipe/automacoes', class: 'peq' }, 'Ver as automações')),
      el('section', { slot: 'agent-secao' }, el('h3', { class: 'linha' }, 'Especialistas que passam para ele', el('span', { slot: 'agent-view-tab-count', text: String(at.agentes.length) })),
        at.agentes.length ? el('p', { class: 'peq', text: at.agentes.map(nomeAgente).join(', ') }) : el('p', { class: 'peq suave', text: 'Nenhum outro especialista passa trabalho direto para ele: quem distribui é o coordenador.' }))];
  }
  function execucoesDoEspecialista(f, a, aba, base) {
    const atual = ['execucoes', 'feedback', 'pedidos'].includes(aba) ? aba : 'execucoes';
    const corr = a.correcoes?.correcoes || 0;
    const abas = el('div', { slot: 'agent-abas', role: 'tablist' }, [['execucoes', 'Execuções', a.execs.length], ['pedidos', 'Pedidos', a.pedidos.length], ['feedback', 'Feedback do revisor', corr]].map(([v, t, n]) =>
      el('a', { role: 'tab', href: `${base}/execucoes/${v}`, 'aria-selected': String(atual === v) }, t, el('span', { slot: 'agent-view-tab-count', text: String(n) }))));
    const linkCaso = (cid) => { const k = cid ? caso(cid) : null; return k ? el('a', { href: `#/casos/${encodeURIComponent(k.id)}` }, ...fict(k.apelido)) : el('span', { class: 'suave', text: '—' }); };
    let corpo;
    if (atual === 'execucoes') corpo = !MODO_API ? vazio('A demonstração estática não roda a equipe.', null, 'cada vez que ele rodou: em qual caso, quem pediu, o estado e o passo a passo.') : E.execTodas === undefined ? esqueleto('Lendo as execuções…', 4)
      : a.execs.length ? el('ul', { slot: 'agent-linhas' }, a.execs.map((x) => el('li', {}, seloExec(x, true), el('div', {}, linkCaso(x.caso), el('span', { class: 'peq suave', text: `${semFict(x.por || '')} · ${quandoFoi(x.criada_em)}${x.custo_usd != null ? ` · ${usd(x.custo_usd)}` : ''}` })),
        botao('Passo a passo', { variante: 'fantasma', compacto: true, icone: 'list', on: { click: () => andamento(x.id) } }))))
        : vazio('Nenhuma execução ainda.', botao('Pedir em um caso', { variante: 'contorno', icone: 'sparkles', on: { click: () => pedirNoCaso(f.id) } }), 'cada vez que ele rodou: em qual caso, quem pediu, o estado e o passo a passo.');
    else if (atual === 'pedidos') corpo = a.pedidos.length ? el('ul', { slot: 'agent-linhas' }, a.pedidos.map((p) => el('li', {}, icone('clipboard-list'), el('div', {}, linkCaso(p.caso), el('span', { class: 'peq', text: p.texto || 'sem descrição' }),
      el('span', { class: 'peq suave', text: `pedido por ${semFict(p.por || '')} · ${quandoFoi(p.em)}` }))))) : vazio('Nenhum pedido na fila para ele.');
    else corpo = corr ? el('div', { slot: 'agent-card' }, el('strong', { text: `${corr} correç${corr > 1 ? 'ões' : 'ão'} pedidas pelo revisor no período` }),
      el('p', { class: 'peq suave', text: 'Cada revisão reprovada aponta quem deve refazer. Veja os critérios em Gestão › Produção.' }), el('a', { href: '#/escritorio/producao', class: 'peq' }, 'Abrir a Produção'))
      : vazio('Nenhum feedback do revisor.', null, 'quantas vezes o revisor pediu para este especialista refazer.');
    return [cabecaTopico('Execuções e feedback', null), abas, corpo];
  }
  function avancadoDoEspecialista(f, aba, base) {
    const [abaAtual, item] = String(aba || 'geral').split('/');
    const atual = ['geral', 'processos', 'conhecimento', 'propriedades'].includes(abaAtual) ? abaAtual : 'geral';
    const abas = el('div', { slot: 'agent-abas', role: 'tablist' }, [['geral', 'Geral'], ['processos', 'Processos'], ['conhecimento', 'Conhecimento'], ['propriedades', 'Propriedades']].map(([v, t]) =>
      el('a', { role: 'tab', href: `${base}/avancado/${v}`, 'aria-selected': String(atual === v) }, t)));
    const secao = (titulo, explica, conteudo, extra) => el('section', { slot: 'agent-secao' }, el('div', { slot: 'compact-section-heading' }, comDica(el('h3', { text: titulo }), explica), extra || null), conteudo);
    let corpo;
    if (atual === 'geral') corpo = [
      secao('Instruções gerais', 'Quem o especialista é, o que lê, o que grava e como trabalha. Vale em todo processo.', el('div', { slot: 'agent-texto' }, markdownLia(f.instrucoes || '—'))),
      secao('Regras da equipe', 'O que todo especialista do ADV cumpre sempre (protocolo-adv): fonte, comando e conferência em cada número, e nada sai sem a advogada.',
        el('details', { slot: 'agent-detalhes' }, el('summary', { text: `Ver as regras (${tamanhoTexto(EQUIPE().protocolo.length)})` }), el('div', { slot: 'agent-texto' }, markdownLia(EQUIPE().protocolo)))),
      secao('Lê e grava', 'Os arquivos da pasta do caso que ele lê antes de começar e os que entrega.', el('dl', { slot: 'agent-dados' },
        el('dt', { text: 'Lê' }), el('dd', {}, f.le.length ? f.le.map((x) => el('code', { text: x })) : '—'),
        el('dt', { text: 'Grava' }), el('dd', {}, f.grava.length ? f.grava.map((x) => el('code', { text: x })) : '—'),
        el('dt', { text: 'Tamanho' }), el('dd', { text: f.tamanho_maximo || '—' })))];
    else if (atual === 'processos') {
      const p = f.processos.find((x) => x.nome === decodeURIComponent(item || '')) || f.processos[0];
      corpo = f.processos.length ? el('div', { slot: 'agent-dupla' },
        el('div', { slot: 'agent-dupla-lista' }, el('h3', { class: 'linha' }, comDica(el('span', { text: 'Processos' }), 'Como ele conduz cada parte do trabalho, em etapas.'), el('span', { slot: 'agent-view-tab-count', text: String(f.processos.length) })),
          f.processos.map((x, i) => el('a', { slot: 'ai-process-item', href: `${base}/avancado/processos/${encodeURIComponent(x.nome)}`, 'aria-current': x === p ? 'true' : null },
            el('span', { slot: 'ai-process-num', text: String(i + 1) }), el('span', {}, el('strong', { text: x.nome }), el('span', { class: 'peq suave', text: x.etapas ? `${x.etapas} etapas` : 'texto corrido' }))))),
        el('article', { slot: 'agent-dupla-detalhe' }, el('h3', { text: p.nome }), el('div', { slot: 'agent-texto' }, markdownLia(p.texto || '—')))) : vazio('Sem processos separados: tudo está nas instruções gerais.');
    } else if (atual === 'conhecimento') {
      const total = f.conhecimento.reduce((t, r) => t + r.caracteres, 0);
      const abrir = (r) => lerTextoDoPlugin(r.titulo, () => (MODO_API ? api(`/api/equipe/referencia?arquivo=${encodeURIComponent(r.arquivo)}`).then((x) => x.texto) : null));
      corpo = [el('div', { slot: 'agent-topico-cab' }, el('h3', { class: 'linha' }, comDica(el('span', { text: 'Base de conhecimento' }), 'As referências do plugin que ele consulta: regras do INSS, cálculos, prazos e modelos de raciocínio. Ele lê só as que as instruções citam.'))),
        el('div', { slot: 'agent-medidor' }, el('span', { slot: 'agent-medidor-anel', style: `--p:${Math.min(100, Math.round((total / 60000) * 100))}` }),
          el('div', {}, el('strong', { text: `${tamanhoTexto(total)} em ${f.conhecimento.length} referência${f.conhecimento.length === 1 ? '' : 's'}` }), el('p', { class: 'peq suave', text: 'Ele abre a referência quando a etapa pede; não lê tudo antes de cada resposta.' }))),
        f.conhecimento.length ? el('ul', { slot: 'agent-linhas' }, f.conhecimento.map((r) => el('li', {}, icone('book-open-text'),
          el('div', {}, el('button', { type: 'button', slot: 'agent-link', on: { click: () => abrir(r) } }, r.titulo),
            el('span', { class: 'peq suave', text: `Referência · ${tamanhoTexto(r.caracteres)} · atualizada em ${dataBR(r.alterado_em)}` })),
          botao('Ler', { variante: 'fantasma', compacto: true, icone: 'eye', on: { click: () => abrir(r) } })))) : vazio('Nenhuma referência citada.')];
    } else corpo = [el('div', { slot: 'agent-topico-cab' }, el('h3', { class: 'linha' }, 'Propriedades', el('span', { slot: 'agent-topic-status', 'data-ok': true }, icone('circle-check'), 'Tudo do plugin')),
      el('p', { class: 'peq suave', text: 'O que ele usa do escritório e do funil.' })),
      [['Frente e etapas do funil', 'kanban', f.frente ? [[`Frente ${f.frente.nome}`, f.frente.etapas.map(nomeEtapa).join(', ')]] : []],
        ['Entregas da frente', 'file-pen-line', (f.frente?.entregas || []).map((x) => [x, 'arquivo do caso'])],
        ['Trabalha junto com', 'users', (f.frente?.colegas || []).map((c) => [nomeAgente(c), 'mesma frente'])],
        ['Ferramentas', 'wrench', f.ferramentas.map((x) => [x, ''])]].map(([t, ic, linhas]) => el('section', { slot: 'agent-secao' },
        el('h3', { slot: 'agent-grupo-cab', class: 'linha' }, icone(ic), `${t} (${linhas.length})`),
        linhas.length ? el('ul', { slot: 'agent-linhas' }, linhas.map(([a1, b1]) => el('li', {}, el('strong', { text: a1 }), b1 ? el('span', { class: 'peq suave', text: b1 }) : null))) : el('p', { class: 'peq suave', text: 'Nenhum.' })))];
    return [cabecaTopico('Avançado', null), abas, corpo];
  }

  function telaDa(r) {
    let tela;
    if (r[0] === 'escritorio' && (!r[1] || r[1] === 'hoje')) tela = telaHoje();
    else if (r[0] === 'escritorio' && r[1] === 'funil') {
      // Sub-item da coluna (#/escritorio/funil/v/<id>): aplica a visualização uma vez, ao chegar.
      if (r[2] === 'v' && r[3] && E._visaoAplicada !== r[3]) { const v = lerVisoes().find((x) => x.id === r[3]); if (v) { E.visaoSalva = v.id; E.filtros = copiaFiltros(v.filtros || {}); if (v.visao) E.visao = v.visao; } E._visaoAplicada = r[3]; }
      if (r[2] !== 'v') E._visaoAplicada = null;
      tela = telaFunil({});
    }
    else if (r[0] === 'documentos' && r[1] === 'modelos' && r[2] === 'editar' && r[3] && r[4]) tela = telaEditorModelo(`${r[3]}/${r[4]}`);
    else if (r[0] === 'documentos' && r[1] === 'modelos') tela = telaModelos();
    else if (r[0] === 'documentos' && r[1] === 'contratos' && r[2] === 'novo') tela = telaNovoContrato();
    else if (r[0] === 'documentos' && r[1] === 'contratos') tela = telaContratos();
    else if (r[0] === 'documentos' && r[1] === 'faltando') tela = telaDocsFaltando();
    else if (r[0] === 'documentos' && r[1] === 'todos') tela = telaDocsTodos();
    else if (r[0] === 'documentos') tela = telaDocsOrganizar();
    else if (r[0] === 'casos' && r[1] === 'arquivados') tela = telaArquivados();
    else if (r[0] === 'escritorio' && r[1] === 'ia') tela = telaUsoIA();
    else if (r[0] === 'atendimento' && r[1] === 'contatos') tela = telaContatos();
    else if (r[0] === 'atendimento' && r[1] === 'mensagens') tela = telaMensagens();
    else if (r[0] === 'atendimento' && r[1] === 'agendadas') tela = telaAgendadas();
    else if (r[0] === 'casos' && r[1] && !SUBPAGINAS_CASOS.includes(r[1])) tela = telaCasoNaoEncontrado(r[1]);
    else if (r[0] === 'casos') tela = telaFunil(filtroCasos(r));
    else if (r[0] === 'notificacoes') tela = telaNotificacoes();
    else if (r[0] === 'escritorio' && r[1] === 'primeiros-passos') tela = telaPrimeirosPassos();
    else if (r[0] === 'escritorio' && r[1] === 'como-funciona') tela = telaComoFunciona();
    else if (r[0] === 'atendimento' && r[1] === 'relatorio') tela = telaRelatorioAtendimento();
    else if (r[0] === 'atendimento') tela = telaAtendimento(r[1], r[2]);
    else if (r[0] === 'aprovacoes' && r[1] === 'registro') tela = telaRegistro();
    else if (r[0] === 'prazos' && r[1] === 'intimacoes') tela = telaIntimacoes();
    else if (r[0] === 'prazos') tela = telaAgenda(r[1] || 'agenda');
    else if (r[0] === 'equipe') tela = r[1] === 'execucoes' ? telaConfigExecucoes() : r[1] === 'automacoes' ? telaConfigAutomacoes() : r[2] ? telaEspecialista(r[2], r[3], r.slice(4).join('/')) : telaEspecialistas();
    else if (r[0] === 'operacoes') tela = { rotinas: telaConfigRotinas, lixeira: telaConfigLixeira }[r[1]]?.() || telaOperacoes();
    else if (r[0] === 'config' && TELAS_CONFIG[r[1] || 'escritorio']) tela = TELAS_CONFIG[r[1] || 'escritorio']();
    else if (r[0] === 'escritorio' && r[1] === 'producao') tela = telaProducao();
    else if (r[0] === 'aprovacoes') tela = telaAprovacoes(r[2]);
    else if (r[0] === 'marketing' && r[2]) tela = telaCampanha(r[2]);
    else if (r[0] === 'marketing') tela = telaAnuncios();
    else tela = telaNaoEncontrada();
    return tela;
  }
