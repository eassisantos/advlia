  // ---------- T3: caso ----------
  const ABAS_CASO = [['resumo', 'Resumo'], ['documentos', 'Documentos'], ['prazos', 'Prazos e agenda'], ['contrato', 'Contrato'], ['decisoes', 'Decisões'], ['equipe', 'Equipe'], ['arquivos', 'Arquivos'], ['linha', 'Linha do tempo']];
  /**
   * Caso aberto em painel lateral (880 px, como o card aberto do LíderHub): a tela de onde veio fica visível e inerte atrás.
   * À esquerda as abas; à direita a coluna de campos (rótulo com ícone + valor). Esc ou [x] voltam para a tela de trás.
   */
  /**
   * Anterior e próximo na gaveta do caso (LíderHub: olhar vários seguidos sem voltar à lista). Anda na ordem da Lista
   * que está por trás, com os filtros e a ordenação dela; abre na mesma aba. Teclas J (próximo) e K (anterior).
   */
  function navegarNaGaveta(k, aba) {
    const seq = E.sequenciaCasos || [];
    const i = seq.indexOf(k.id);
    if (i < 0 || seq.length < 2) return null;
    const ir2 = (d) => { const id = seq[i + d]; if (id) ir(`casos/${encodeURIComponent(id)}/${aba}`); };
    return el('div', { slot: 'gaveta-navegar', role: 'group', 'aria-label': 'Outros casos da lista' },
      botao('Caso anterior (K)', { variante: 'fantasma', soIcone: true, icone: 'chevron-up', disabled: i === 0, on: { click: () => ir2(-1) } }),
      el('span', { class: 'peq suave', 'aria-live': 'polite', text: `${i + 1} de ${seq.length}` }),
      botao('Próximo caso (J)', { variante: 'fantasma', soIcone: true, icone: 'chevron-down', disabled: i === seq.length - 1, on: { click: () => ir2(1) } }));
  }
  document.addEventListener('keydown', (e) => {
    if (e.altKey || e.ctrlKey || e.metaKey || !['j', 'k'].includes(e.key.toLowerCase())) return;
    if (e.target.closest?.('input, textarea, select, [contenteditable="true"]') || document.querySelector('[data-slot="menu-popover"]:popover-open')) return;
    const folha = document.querySelector('dialog[data-slot="sheet"][data-caso]');
    const b = folha?.querySelector(`[data-slot="gaveta-navegar"] button[aria-label^="${e.key.toLowerCase() === 'j' ? 'Próximo' : 'Caso anterior'}"]`);
    if (b && !b.disabled) { e.preventDefault(); b.click(); }
  });
  function telaCaso(k, aba) {
    if (!ABAS_CASO.some(([a]) => a === aba)) aba = 'resumo';
    const etapas = Object.keys(N.ETAPAS);
    const pos = etapas.indexOf(k.etapa);
    const ct = D.contatos.find((c) => c.caso === k.id);
    const fechar = () => ir((fundo()).map(encodeURIComponent).join('/'));
    const titulo = el('h2', { id: 'folha-t', tabindex: '-1' }, ...fict(k.apelido));
    const cab = el('header', { slot: 'sheet-cabecalho' },
      avatar(k.apelido, { g: true }),
      el('div', { slot: 'sheet-titulo' },
        el('div', { slot: 'sheet-selos', style: 'display:flex;gap:6px;flex-wrap:wrap' },
          selo(nomeEtapa(k.etapa), N.PORTOES[k.etapa] ? 'pendente' : null, N.PORTOES[k.etapa] ? 'stamp' : 'kanban'),
          estadoCaso(k) === 'urgente' ? selo('Urgente', 'urgente', 'triangle-exclamation-point') : null,
          k.assinatura === 'assinado' ? selo('Contrato assinado', 'assinado', 'signature') : null,
          k.assumido ? comDica(selo(`Com ${semFict(k.assumido.por) || 'a advogada'}`, 'pendente', 'hand'), 'A advogada assumiu esta etapa no portão: a automação não mexe nela até a próxima decisão.') : null,
          k.desfecho ? selo(N.DESFECHOS?.[k.desfecho.resultado]?.nome || k.desfecho.resultado, { favoravel: 'assinado', desfavoravel: 'urgente', parcial: 'novo' }[tipoDesfecho(k)] || null, 'scale') : null),
        titulo,
        el('div', { class: 'peq suave', text: `${nomeBeneficio(k.beneficio)} · ${k.fase === 'judicial' ? 'judicial' : 'administrativa'} · ${k.id}` })),
      navegarNaGaveta(k, aba),
      botaoAmpliar(),
      botao('Fechar', { variante: 'fantasma', soIcone: true, icone: 'x', on: { click: fechar } }));
    const regua = el('ol', { slot: 'stage-ruler', tabindex: '0', 'aria-label': `Etapa ${pos + 1} de ${etapas.length}: ${nomeEtapa(k.etapa)}` }, etapas.map((e, i) =>
      el('li', { slot: 'stage-step', title: nomeEtapa(e), 'data-passo': i < pos ? 'feito' : i === pos ? 'atual' : 'futuro', 'aria-current': i === pos ? 'step' : null },
        el('i', { 'aria-hidden': 'true' }), el('span', {}, N.PORTOES[e] ? icone('stamp') : null, nomeEtapa(e), N.PORTOES[e] ? el('span', { class: 'sr', text: ` (${N.PORTOES[e].nome})` }) : null))));
    // A etapa atual sempre à vista (auditoria de UX, 05/12/2026): no celular, a régua rola até ela.
    requestAnimationFrame(() => { const a = regua.querySelector('[aria-current]'); if (a && regua.scrollWidth > regua.clientWidth) regua.scrollLeft = a.offsetLeft - (regua.clientWidth - a.offsetWidth) / 2; });
    // Contadores nas abas (LíderHub: "Histórico N"): o que pede atenção em cada parte.
    const x = k.detalhe;
    const n = {
      documentos: (x ? x.documentos.faltam.length + x.documentos.a_organizar.length : (k.documentos_pendentes?.length || 0) + (k.documento_novo || 0)) || null,
      prazos: (x ? x.prazos.filter((p) => !p.cumprido).length + x.agenda.filter((e) => !e.realizado).length : Number(Boolean(k.prazo)) + Number(Boolean(k.agenda))) || null,
      contrato: pendentes().some((a) => a.caso === k.id && a.tipo === 'contrato') ? 1 : null,
      linha: x ? (x.historico.length + x.anotacoes.length) || null : null,
    };
    const abaBotao = ([a, t]) => el('button', { type: 'button', role: 'tab', 'aria-selected': String(a === aba), id: `aba-${a}`, 'aria-controls': 'painel-aba', on: { click: () => ir(`casos/${encodeURIComponent(k.id)}/${a}`) } }, t, n[a] ? el('span', {}, ' ', contagem(n[a], a === 'contrato' ? 'pendente' : null)) : null);
    // 05/12/2026 (pedido do dono): todas as abas numa faixa só, com rolagem horizontal, no lugar do menu "Mais".
    // A aba aberta é centralizada; a sombra de cada lado aparece só quando há aba escondida daquele lado; a roda do
    // mouse rola a faixa para o lado; as setas do teclado andam entre as abas.
    const abas = el('div', { slot: 'tabs', role: 'tablist', 'aria-label': 'Partes do caso', 'data-rola': '' }, ABAS_CASO.map(abaBotao));
    const sombras = () => { abas.toggleAttribute('data-mais-esq', abas.scrollLeft > 2); abas.toggleAttribute('data-mais-dir', abas.scrollLeft + abas.clientWidth < abas.scrollWidth - 2); };
    abas.addEventListener('scroll', sombras, { passive: true });
    abas.addEventListener('wheel', (e) => { if (Math.abs(e.deltaY) > Math.abs(e.deltaX) && abas.scrollWidth > abas.clientWidth) { e.preventDefault(); abas.scrollLeft += e.deltaY; } }, { passive: false });
    abas.addEventListener('keydown', (e) => {
      if (!['ArrowLeft', 'ArrowRight', 'Home', 'End'].includes(e.key)) return;
      const bs = [...abas.querySelectorAll('[role="tab"]')]; const i0 = bs.indexOf(document.activeElement); if (i0 < 0) return;
      const i1 = e.key === 'Home' ? 0 : e.key === 'End' ? bs.length - 1 : (i0 + (e.key === 'ArrowRight' ? 1 : -1) + bs.length) % bs.length;
      e.preventDefault(); bs[i1].focus(); bs[i1].scrollIntoView({ block: 'nearest', inline: 'nearest' });
    });
    requestAnimationFrame(() => { const a = abas.querySelector('[aria-selected="true"]'); if (a && abas.scrollWidth > abas.clientWidth) abas.scrollLeft = a.offsetLeft - (abas.clientWidth - a.offsetWidth) / 2; sombras(); });
    if (MODO_API && !k.detalhe) carregar(`caso:${k.id}`, `/api/caso?id=${encodeURIComponent(k.id)}`, (r) => { k.detalhe = r; });
    const corpo = aba !== 'resumo' && MODO_API && !k.detalhe ? el('div', { style: 'padding:16px' }, esqueleto('Lendo o caso…', 6))
      : MODO_API && aba !== 'resumo' ? { documentos: documentosReais, prazos: prazosReais, contrato: contratoDoCaso, decisoes: decisoesReais, equipe: equipeDoCaso, arquivos: arquivosDoCaso, linha: linhaReal }[aba](k, k.detalhe)
        : { resumo: casoResumo, documentos: casoDocumentos, prazos: casoPrazos, contrato: (x) => contratoDoCaso(x, null), decisoes: casoDecisoes, equipe: (x) => equipeDoCaso(x, null), arquivos: (x) => arquivosDoCaso(x, null), linha: casoLinha }[aba](k);
    const d = el('dialog', { slot: 'sheet', 'aria-labelledby': 'folha-t', 'data-caso': k.id },
      cab, regua,
      el('div', { slot: 'sheet-corpo' },
        el('div', { slot: 'sheet-principal' }, abas, el('div', { role: 'tabpanel', id: 'painel-aba', 'aria-labelledby': `aba-${aba}` }, corpo)),
        aba === 'contrato' ? camposDoContrato(k) : camposDoCaso(k, ct, aba)));
    d.addEventListener('cancel', (e) => { e.preventDefault(); fechar(); });
    d._foco = titulo;
    return d;
  }
  /**
   * Métodos da equipe (atalhos /adv:<método>): o teste `painel-web-servidor` confere que cada um existe em metodos/.
   * O painel não chama os agentes: "Pedir à equipe…" monta o pedido para colar no Claude Code (item 101, opção A).
   */
  const METODOS_EQUIPE = [
    ['caso-completo', 'Caso completo (a equipe segue as etapas)'], ['primeiro-contato', 'Primeiro contato'], ['triagem', 'Triagem'],
    ['contratacao', 'Contratação'], ['analisar-documentos', 'Analisar documentos'], ['planejamento', 'Planejamento e cálculo'],
    ['bpc', 'BPC/LOAS'], ['rural', 'Rural'], ['maternidade', 'Salário-maternidade'], ['peca', 'Peça (pesquisa e redação)'],
    ['revisar', 'Revisar a peça'], ['verificar', 'Verificar o caso'], ['acompanhar', 'Acompanhar o processo'],
    ['pagamento-e-encerramento', 'Pagamento e encerramento'], ['pos-caso', 'Pós-caso'],
  ];
  const NOMES_AGENTE = { 'pesquisador-jurisprudencia': 'Pesquisador de jurisprudência', contratacao: 'Contratação', 'especialista-tempo-especial-rural': 'Especialista em tempo especial e rural',
    'especialista-incapacidade-bpc': 'Especialista em incapacidade e BPC', 'especialista-salario-maternidade': 'Especialista em salário-maternidade', 'organizador-documental': 'Organizador documental', 'analista-documental': 'Analista documental' };
  const nomeAgente = (a) => NOMES_AGENTE[a] || a.replace(/-/g, ' ').replace(/^./, (x) => x.toUpperCase());
  /**
   * Especialistas que se chamam sozinhos (= AGENTES_DA_EQUIPE de lib/escritorio/equipe.mjs, na ordem das frentes; teste
   * `equipe`). Quem pede escolhe: a equipe, por um método, ou um especialista por vez (decisão do dono, 02/12/2026).
   */
  const AGENTES_EQUIPE = [
    ['atendimento', 'Atendimento', 'primeiro contato, urgência e documentos a pedir'], ['triagem', 'Triagem', 'benefícios a investigar, prazos e riscos'],
    ['estrategista', 'Estrategista', 'viabilidade e estratégia'], ['contratacao', 'Contratação', 'proposta, contrato, procurações e termo LGPD'],
    ['organizador-documental', 'Organizador documental', 'organiza os documentos recebidos e diz o que falta'],
    ['analista-documental', 'Analista documental', 'lê CNIS, CTPS, PPP e grava os vínculos'],
    ['especialista-tempo-especial-rural', 'Especialista em tempo especial e rural', 'tempo especial e prova rural'],
    ['especialista-incapacidade-bpc', 'Especialista em incapacidade e BPC', 'qualidade, carência, DII e BPC'],
    ['especialista-salario-maternidade', 'Especialista em salário-maternidade', 'período, qualidade e valor'],
    ['calculista', 'Calculista', 'regras da EC 103, data provável e RMI'], ['financeiro', 'Financeiro', 'atrasados, RPV, honorários e repasse'],
    ['pesquisador-jurisprudencia', 'Pesquisador de jurisprudência', 'teses com link oficial'], ['redator', 'Redator', 'peças e parecer ao cliente'],
    ['revisor', 'Revisor', 'revisão independente com veredito'], ['relacionamento', 'Relacionamento', 'mensagens de andamento ao cliente'],
  ];
  /**
   * Pedir à equipe (item 101 B): o pedido fica no caso até rodar ([Rodar agora] com o executor ligado, ou colado no
   * Claude Code). Quem pede escolhe a equipe inteira (um método, coordenado) ou um especialista só.
   */
  function pedirEquipe(k, metodoPadrao, agentePadrao, { modo: modoInicial = 'equipe', texto: textoInicial = '' } = {}) {
    let modo = modoInicial;
    const selMetodo = el('select', { slot: 'select', style: 'width:100%;max-width:none' }, METODOS_EQUIPE.map(([m, t]) => el('option', { value: m, text: `${t} · /adv:${m}`, selected: m === metodoPadrao })));
    const selAgente = el('select', { slot: 'select', style: 'width:100%;max-width:none' }, AGENTES_EQUIPE.map(([a, t, o]) => el('option', { value: a, text: `${t}: ${o}`, selected: a === agentePadrao })));
    const texto = el('textarea', { rows: 3, maxlength: 400, placeholder: 'O que precisa ser feito (ex.: refazer o cálculo com a DER de hoje)' });
    texto.value = String(textoInicial).slice(0, 400);
    const extra = () => (texto.value.trim() ? ` — ${texto.value.trim().replace(/\s+/g, ' ')}` : '');
    const montar = () => (modo === 'equipe' ? `/adv:${selMetodo.value} caso ${k.id}${extra()}` : `ADV, chame só o especialista adv:${selAgente.value} no caso ${k.id}${extra()}`);
    const cmd = el('code', { slot: 'comando-montado', text: montar() });
    const campoMetodo = campo('Método', selMetodo);
    const campoAgente = campo('Especialista', selAgente);
    const ajuda = el('p', { class: 'peq suave' });
    const grupo = el('div', { slot: 'toggle-group', role: 'group', 'aria-label': 'Quem faz' });
    const desenhar = () => {
      grupo.replaceChildren(...[['equipe', 'A equipe', 'users'], ['agente', 'Um especialista', 'user']].map(([v, t, ic]) =>
        el('button', { type: 'button', 'aria-pressed': String(modo === v), on: { click: () => { modo = v; desenhar(); } } }, icone(ic), t)));
      campoMetodo.hidden = modo !== 'equipe'; campoAgente.hidden = modo === 'equipe';
      ajuda.textContent = modo === 'equipe' ? 'O coordenador segue o método e chama os especialistas que ele indica, com revisão. Sugerido: o da etapa.'
        : 'Só esse especialista trabalha, sem chamar os outros. Mais rápido e mais barato; a revisão fica para quando você pedir.';
      cmd.textContent = montar();
    };
    selMetodo.addEventListener('change', desenhar); selAgente.addEventListener('change', desenhar); texto.addEventListener('input', () => { cmd.textContent = montar(); });
    desenhar();
    dialogo({
      titulo: 'Pedir à equipe',
      descricao: `${EXECUTOR?.ligado ? 'O pedido fica na fila do caso; na aba Equipe, a advogada manda rodar agora (Claude CLI no computador do escritório) ou alguém cola no Claude Code.' : 'O pedido fica na fila do caso, e alguém cola no Claude Code para rodar.'}`,
      campos: [fichasDeCasos([k]), el('div', { style: 'display:grid;gap:6px' }, el('span', { style: 'font-weight:500', text: 'Quem faz' }), grupo, ajuda), campoMetodo, campoAgente, campo('Pedido (opcional)', texto),
        el('div', { style: 'display:grid;gap:6px' }, el('span', { style: 'font-weight:500', text: 'Ou cole agora no Claude Code' }),
          el('div', { style: 'display:flex;gap:6px;align-items:center' }, cmd, botao('Copiar', { icone: 'copy', on: { click: () => copiar(montar(), 'Pedido copiado.') } })))],
      confirmar: 'Pôr na fila',
      comando: () => `adv caso pedir --caso casos/${k.id} ${modo === 'equipe' ? `--metodo ${selMetodo.value}` : `--agente ${selAgente.value}`}${texto.value.trim() ? ` --texto "${texto.value.trim()}"` : ''} --por "${D.usuario?.nome || ''}"`,
      pedido: () => ({ acao: 'pedido', caso: k.id, ...(modo === 'equipe' ? { metodo: selMetodo.value } : { agente: selAgente.value }), texto: texto.value.trim() }),
    });
  }
  const NOMES_METODO = Object.fromEntries(METODOS_EQUIPE);
  const NOMES_ESPECIALISTA = Object.fromEntries(AGENTES_EQUIPE.map(([a, t]) => [a, t]));
  /** Nome do pedido (ou da execução): o método da equipe ou "Especialista: <nome>". */
  // Lote C: pedido para uma pessoa (devolução no portão) não vai para a IA; os da automação e da devolução levam a origem.
  const ORIGEM_PEDIDO = { automacao: 'automação', devolucao: 'devolvido no portão' };
  const nomePedido = (p) => `${p.pessoa ? `Para ${semFict(p.pessoa)}` : p.agente ? `Especialista: ${NOMES_ESPECIALISTA[p.agente] || p.agente}` : NOMES_METODO[p.metodo] || p.metodo}${ORIGEM_PEDIDO[p.origem] ? ` (${ORIGEM_PEDIDO[p.origem]})` : ''}`;
  const PEDIDO_CANCELADO = 'cancelado';
  const PEDIDO_FEITO = 'feito';
  function fecharPedido(k, p, estado) {
    fazer(`adv caso pedido --caso casos/${k.id || k} --id ${p.id} --${estado === 'feito' ? 'feito' : 'cancelar'} --por "${D.usuario?.nome || ''}"`, { acao: 'pedido_fechar', caso: k.id || k, id: p.id, estado })
      .then(() => { if (k.detalhe) k.detalhe = null; }).catch(() => {});
  }
  /**
   * Executor da equipe (decisão do dono, 02/12/2026): o servidor roda o pedido da fila com o Claude CLI (`claude -p`) e o
   * plugin ADV, um por vez, com ferramentas mínimas e limite de gasto e tempo. Só a advogada manda rodar e cancela. A tela
   * mostra o andamento (o que a equipe lê, chama e grava), relendo a cada 1,5 s enquanto roda.
   */
  const EST_EXEC = { na_fila: ['Na fila', 'pendente', 'clock'], rodando: ['Rodando', 'novo', 'loader-circle'], concluida: ['Concluída', 'assinado', 'circle-check'],
    erro: ['Parou com erro', 'urgente', 'circle-x'], cancelada: ['Cancelada', null, 'circle-x'], interrompida: ['Interrompida', 'pendente', 'circle-dashed'] };
  // Item 169: cada selo de estado diz o que o termo quer dizer.
  const DICA_EXEC = { na_fila: 'Esperando a vez: a equipe de IA roda um pedido por vez.', rodando: 'A equipe está trabalhando agora; o passo a passo mostra o que ela lê e faz.',
    concluida: 'Terminou dentro dos limites de gasto e de tempo. O que ela gravou está na pasta do caso.', erro: 'Parou antes de terminar (limite de gasto, de tempo ou falha). O pedido continua aberto.',
    cancelada: 'Alguém parou a execução. O pedido continua aberto.', interrompida: 'O servidor do painel foi desligado no meio. O pedido continua aberto para rodar de novo.' };
  const comDica = (no, texto) => el('span', { class: 'com-dica' }, no, dica(texto));
  const seloExec0 = (x, explicar = false) => { const [t, e, i] = EST_EXEC[x.estado] || [x.estado, null, null]; return explicar && DICA_EXEC[x.estado] ? comDica(selo(t, e, i), DICA_EXEC[x.estado]) : selo(t, e, i); };
  // Lote C: a execução automática leva o selo "Automática" ao lado do estado.
  const seloExec = (x, explicar = false) => (x.automatico ? el('span', { class: 'linha', style: 'gap:6px' }, seloExec0(x, explicar), comDica(selo('Automática', null, 'bot'), 'Rodou sozinha, pelas automações (Gestão › Automações). Conta no teto de gasto do dia.')) : seloExec0(x, explicar));
  const DICA_HASH = 'Impressão digital (SHA-256) do que a advogada leu ao aprovar. Se o arquivo mudar depois, o número muda e a aprovação não vale para a versão nova.';
  // Item 170: o que roda no modelo maior (opus) gasta mais por pedido.
  const SELO_CREDITOS = () => comDica(selo('Usa mais créditos', 'pendente', 'coins'), 'Roda no modelo maior (opus), o de julgamento jurídico: custa mais por pedido. O limite de gasto por pedido vale do mesmo jeito.');
  const usaOpus = (agente) => EXECUTOR?.modelos?.[String(agente || '').replace(/^adv:/, '')] === 'opus';
  const usd = (v) => (v == null ? '' : `US$ ${Number(v).toFixed(2).replace('.', ',')}`);
  function botaoRodar(k, p) {
    if (p.pessoa) return null;   // pedido para uma pessoa: ela faz e fecha
    if (!MODO_API) return botao('Rodar agora', { icone: 'play', on: { click: () => avisar('Protótipo: nada roda. No servidor ligado com --executor, a advogada manda rodar e isto acontece no computador do escritório:', `claude -p "ADV, pedido do painel web … ${p.agente ? `só o especialista adv:${p.agente}` : `método ${p.metodo}`} no caso casos/${k.id}" --plugin-dir <plugin> --permission-mode dontAsk --max-budget-usd 5`) } });
    const motivo = !EXECUTOR?.ligado ? 'A equipe de IA está desligada: o painel foi ligado sem ela. Quem cuida do computador do escritório liga de novo com a equipe de IA.' : SESSAO?.papel !== 'advogada' ? 'Só a advogada manda a equipe rodar.' : '';
    const ocupada = (k.execucoes || []).some((x) => x.pedido === p.id && ['na_fila', 'rodando'].includes(x.estado));
    return el('button', { slot: 'button', type: 'button', 'data-variante': 'primario', disabled: Boolean(motivo) || ocupada, title: motivo || (ocupada ? 'Já está rodando' : `Roda agora, até ${usd(EXECUTOR.orcamento_usd)} e ${EXECUTOR.tempo_maximo_min} min`),
      on: { click: () => rodarPedido(k, p) } }, icone('play'), ocupada ? 'Rodando…' : 'Rodar agora');
  }
  /** Botão de rodar com o selo de custo quando o especialista do pedido roda em opus (item 170). */
  const botaoRodarComCusto = (k, p) => (usaOpus(p.agente) ? el('span', { class: 'linha', style: 'gap:6px' }, botaoRodar(k, p), SELO_CREDITOS()) : botaoRodar(k, p));
  function rodarPedido(k, p) {
    const nota = el('p', { class: 'suave', text: `Roda no computador do escritório com o Claude CLI e o plugin ADV, um pedido por vez. Limites: ${usd(EXECUTOR.orcamento_usd)} e ${EXECUTOR.tempo_maximo_min} minutos. A equipe lê o escritório, grava só na pasta do caso e usa o adv; não protocola, não envia mensagem e não aprova portão.` });
    const d = el('dialog', { slot: 'dialog', 'aria-labelledby': 'rodar-t' },
      el('div', { slot: 'dialog-corpo' }, el('h2', { id: 'rodar-t', text: `Rodar: ${nomePedido(p)}` }), fichasDeCasos([k]), p.texto ? el('p', { text: p.texto }) : null, nota),
      el('div', { slot: 'dialog-pe' },
        el('button', { slot: 'button', type: 'button', 'data-variante': 'contorno', on: { click: () => d.close() } }, 'Cancelar'),
        el('button', { slot: 'button', type: 'button', 'data-variante': 'primario', on: { click: async (e) => {
          e.currentTarget.disabled = true;
          try {
            const r = await api('/api/executar', { method: 'POST', headers: { 'Content-Type': 'application/json', 'X-CSRF': SESSAO?.csrf || '' }, body: JSON.stringify({ caso: k.id, pedido: p.id }) });
            d.close();
            k.execucoes = [r.execucao, ...(k.execucoes || [])];
            andamento(r.execucao.id);
          } catch (err) { d.close(); avisar(`Não rodou: ${err.message}`, null, null, true); }
        } } }, icone('play'), 'Rodar agora')));
    d.addEventListener('close', () => d.remove());
    document.body.append(d); d.showModal();
  }
  /** Andamento de uma execução: estado, custo e a lista do que a equipe fez; relê enquanto roda. */
  function andamento(id) {
    let x = null;
    const lista = el('ol', { slot: 'exec-log', 'aria-live': 'polite' });
    const topo = el('div', { slot: 'exec-topo' });
    // Item 180 (LíderHub: passo a passo em grupos com título-resumo): Recebeu · Leu · Fez · Terminou, com "N falhou".
    const grupos = el('ol', { slot: 'exec-grupos', 'aria-label': 'Resumo do passo a passo' });
    const todos = [];
    const LEITURA = ['Read', 'Grep', 'Glob', 'WebFetch', 'WebSearch'];
    const resumirGrupos = (r) => {
      const f = todos.filter((e) => e.tipo === 'ferramenta');
      const leu = f.filter((e) => LEITURA.includes(e.nome)).length; const fez = f.length - leu; const falhou = todos.filter((e) => e.tipo === 'recusa').length;
      const fim = todos.find((e) => e.tipo === 'fim');
      const passo = (ic, t, sub, feito, est) => el('li', { 'data-feito': feito ? '' : null, 'data-estado': est || null }, icone(ic), el('div', {}, el('strong', { text: t }), el('div', { class: 'peq suave', text: sub })));
      grupos.replaceChildren(
        passo('inbox', 'Recebeu', todos.some((e) => e.tipo === 'inicio') ? 'o pedido e as regras da execução' : 'esperando a vez', todos.some((e) => e.tipo === 'inicio')),
        passo('search', 'Leu', leu ? `${leu} leitura${leu > 1 ? 's' : ''} (caso, referências, documentos)` : 'nada ainda', leu > 0),
        passo('pencil', 'Fez', fez || falhou ? `${fez} ação${fez === 1 ? '' : 'ões'} (gravar, adv, especialistas)${falhou ? ` · ${falhou} falhou` : ''}` : 'nada ainda', fez > 0, falhou ? 'pendente' : null),
        passo(fim ? (fim.ok ? 'circle-check' : 'circle-x') : 'circle-dashed', 'Terminou', fim ? `${fim.ok ? 'concluída' : 'parou'}${fim.turnos ? ` em ${fim.turnos} passos` : ''}${fim.custo_usd ? ` · ${usd(fim.custo_usd)}` : ''}` : (r && ['na_fila', 'rodando'].includes(r.estado) ? 'ainda não' : EST_EXEC[r?.estado]?.[0] || '—'), Boolean(fim), fim && !fim.ok ? 'urgente' : null));
    };
    const resumo = el('div', { slot: 'exec-resumo' });
    const btCancelar = el('button', { slot: 'button', type: 'button', 'data-variante': 'perigo', hidden: true, on: { click: async () => {
      btCancelar.disabled = true;
      try { await api('/api/executar/cancelar', { method: 'POST', headers: { 'Content-Type': 'application/json', 'X-CSRF': SESSAO?.csrf || '' }, body: JSON.stringify({ id }) }); } catch (err) { avisar(`Não cancelou: ${err.message}`, null, null, true); }
    } } }, 'Parar');
    const d = el('dialog', { slot: 'dialog', 'data-largo': true, 'aria-labelledby': 'exec-t' },
      el('div', { slot: 'dialog-corpo' }, el('h2', { id: 'exec-t', text: 'Andamento da equipe' }), topo, grupos, resumo,
        el('details', { slot: 'exec-detalhe', open: true }, el('summary', { class: 'peq' }, 'Cada passo, na ordem'), lista)),
      el('div', { slot: 'dialog-pe' }, btCancelar, el('button', { slot: 'button', type: 'button', 'data-variante': 'contorno', on: { click: () => d.close() } }, 'Fechar')));
    const linha = (ev) => {
      const hora = new Date(ev.em).toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit', second: '2-digit' });
      const [ic, txt] = ev.tipo === 'inicio' ? ['play', `Começou${ev.modelo ? ` (${ev.modelo})` : ''}`]
        : ev.tipo === 'ferramenta' ? [ev.nome === 'Agent' || ev.nome === 'Task' ? 'users' : ev.nome === 'Bash' ? 'square-terminal' : ['Write', 'Edit'].includes(ev.nome) ? 'pencil' : 'search', `${ev.nome}${ev.resumo ? `: ${ev.resumo}` : ''}`]
          : ev.tipo === 'recusa' ? ['circle-x', `Recusado: ${ev.texto}`]
            : ev.tipo === 'fim' ? [ev.ok ? 'circle-check' : 'circle-x', `Terminou${ev.turnos ? ` em ${ev.turnos} passos` : ''}${ev.custo_usd ? ` · ${usd(ev.custo_usd)}` : ''}`]
              : ['message-square-text', ev.texto];
      return el('li', { 'data-tipo': ev.tipo, 'data-sub': ev.sub || null }, el('span', { class: 'mono suave', text: hora }), icone(ic), el('span', { text: txt }));
    };
    let timer = null;
    let terminou = null;
    const ler = async () => {
      try {
        const r = await api(`/api/execucao?id=${encodeURIComponent(id)}&desde=${x ? x.total : 0}`);
        lista.append(...r.eventos.map(linha));
        todos.push(...r.eventos); resumirGrupos(r);
        x = { ...r, total: (x ? x.total : 0) + r.eventos.length };
        topo.replaceChildren(seloExec(r, true), el('span', { class: 'peq suave', text: `${nomePedido(r)} · ${semFict(caso(r.caso)?.apelido || r.caso)} · pedido por ${semFict(r.por)}${r.custo_usd != null ? ` · ${usd(r.custo_usd)}` : ''}` }));
        resumo.replaceChildren(...(r.erro ? [el('p', { 'data-estado': 'urgente', text: r.erro })] : []), ...(r.estado === 'concluida' && r.resumo ? [el('div', { slot: 'exec-final' }, el('strong', { text: 'Resumo da equipe' }), el('p', { text: r.resumo }))] : []));
        btCancelar.hidden = !(['na_fila', 'rodando'].includes(r.estado) && SESSAO?.papel === 'advogada');
        lista.lastElementChild?.scrollIntoView({ block: 'nearest' });
        if (['na_fila', 'rodando'].includes(r.estado) && d.open) timer = setTimeout(ler, 1500);
        else terminou = r.caso;
      } catch (err) { lista.append(el('li', { 'data-tipo': 'recusa' }, icone('circle-x'), el('span', { text: `Não consegui ler o andamento: ${err.message}` }))); }
    };
    // Ao fechar: relê o caso e o painel (no meio, o redesenho cobriria o diálogo).
    d.addEventListener('close', () => {
      clearTimeout(timer); d.remove();
      const k = caso(x?.caso || terminou || '');
      if (k) { k.execucoes = undefined; k.detalhe = null; }
      atualizar(true);
    });
    document.body.append(d); d.showModal();
    ler();
  }
  /** Execuções deste caso (as 20 últimas), com o estado e o atalho para o andamento. */
  function blocoExecucoes(k) {
    if (!MODO_API) return null;
    if (k.execucoes === undefined) { carregar(`execucoes:${k.id}`, `/api/execucoes?caso=${encodeURIComponent(k.id)}`, (r) => { k.execucoes = r.execucoes; }); return null; }
    if (!k.execucoes.length) return null;
    const dt = (iso) => new Date(iso).toLocaleString('pt-BR', { day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' });
    return el('section', { slot: 'equipe-pedidos', 'aria-label': 'Execuções da equipe' }, el('h3', { text: 'Execuções da equipe' }),
      el('ul', {}, k.execucoes.map((x) => el('li', {}, seloExec(x, true),
        el('div', {}, el('strong', { text: nomePedido(x) }),
          el('div', { class: 'peq suave', text: `${semFict(x.por)} · ${dt(x.criada_em)}${x.custo_usd != null ? ` · ${usd(x.custo_usd)}` : ''}${x.erro ? ` · ${x.erro}` : ''}` })),
        botao('Ver andamento', { variante: 'fantasma', icone: 'list', on: { click: () => andamento(x.id) } })))));
  }
  /** Aba Equipe do caso: por frente, quem trabalha, o que já entregou e quando, as chamadas e o veredito da revisão. */
  function equipeDoCaso(k, x) {
    const eq = x?.equipe;
    const topo = el('div', { slot: 'equipe-topo' },
      el('div', {}, el('strong', { text: 'Equipe do ADV neste caso' }), el('div', { class: 'peq suave', text: EXECUTOR?.ligado ? 'Quem trabalha em cada frente e o que já entregou. Um pedido na fila roda aqui com [Rodar agora] (só a advogada), pelo Claude CLI do escritório.' : 'Quem trabalha em cada frente e o que já entregou. Os agentes rodam no Claude Code; o painel mostra e monta o pedido.' })),
      botao('Pedir à equipe…', { variante: 'primario', icone: 'sparkles', on: { click: () => pedirEquipe(k, eq?.metodo || 'caso-completo', eq?.frentes?.find((f) => f.situacao === 'agora')?.agentes[0]) } }));
    if (!eq) return el('div', { slot: 'equipe' }, topo, vazio(MODO_API ? 'Sem dados da equipe para este caso.' : 'No protótipo a aba mostra só o pedido; no servidor vêm as entregas e as chamadas do caso.'));
    const dt = (iso) => (iso ? new Date(iso).toLocaleDateString('pt-BR', { day: '2-digit', month: '2-digit' }) : '');
    const rev = eq.revisao?.veredito ? el('div', { slot: 'equipe-revisao', 'data-estado': eq.revisao.veredito === 'APROVADO' ? 'assinado' : 'urgente' }, icone(eq.revisao.veredito === 'APROVADO' ? 'circle-check' : 'circle-x'),
      el('div', {}, el('strong', { text: `Revisor: ${eq.revisao.veredito}` }),
        Object.keys(eq.revisao.correcoes_por_agente).length ? el('div', { class: 'peq', text: `Correções: ${Object.entries(eq.revisao.correcoes_por_agente).map(([a, n]) => `${a === 'nao_informado' ? 'sem agente' : nomeAgente(a)} ${n}`).join(' · ')}` }) : null)) : null;
    const SIT = { agora: ['Agora', 'pendente'], passou: ['Feita', 'assinado'], adiante: ['Adiante', null] };
    const frentes = eq.frentes.map((f) => {
      const feitas = f.entregas.filter((e) => e.existe).length;
      const [rot, est] = f.situacao === 'passou' && !feitas ? ['Sem entrega', 'pendente'] : SIT[f.situacao] || ['', null];
      return el('section', { slot: 'equipe-frente', 'data-situacao': f.situacao, 'aria-label': f.frente },
        el('header', {}, el('h3', { text: f.frente }), selo(rot, est), el('span', { class: 'peq suave', text: f.etapas.map(nomeEtapa).join(' · ') })),
        el('div', { class: 'peq', text: f.agentes.map(nomeAgente).join(', ') }),
        el('ul', { slot: 'equipe-entregas' }, f.entregas.map((e) => el('li', { 'data-existe': e.existe || null, title: e.existe && e.alterado_em ? `alterado em ${new Date(e.alterado_em).toLocaleString('pt-BR')}` : 'ainda não existe' },
          icone(e.existe ? 'circle-check' : 'circle-dashed'), e.existe && /\.(md|json|txt)$/.test(e.arquivo) && MODO_API
            ? el('button', { type: 'button', slot: 'link-arquivo', class: 'mono', title: 'Ler na aba Arquivos', on: { click: () => abrirArquivoDoCaso(k, e.arquivo) } }, e.arquivo.replace(/^adv\//, ''))
            : el('span', { class: 'mono', text: e.arquivo.replace(/^adv\//, '') }), e.itens != null ? el('span', { class: 'suave', text: ` (${e.itens})` }) : null, e.existe ? el('span', { class: 'suave', text: ` · ${dt(e.alterado_em)}` }) : null))),
        el('div', { class: 'peq suave', text: f.chamadas ? `${f.chamadas} chamada${f.chamadas > 1 ? 's' : ''} · última: ${nomeAgente(f.ultima.agente)} (${f.ultima.modelo}) em ${dt(f.ultima.em)}` : 'nenhuma chamada registrada' }));
    });
    const peds = eq.pedidos || [];
    const ESTP = { aberto: ['Na fila', 'pendente'], feito: ['Feito', 'assinado'], cancelado: ['Cancelado', null] };
    const blocoPedidos = peds.length ? el('section', { slot: 'equipe-pedidos', 'aria-label': 'Pedidos à equipe' }, el('h3', { text: 'Pedidos à equipe' }),
      el('ul', {}, peds.map((p) => el('li', {}, selo(...ESTP[p.estado] || [p.estado, null]),
        el('div', {}, el('strong', { text: nomePedido(p) }), p.texto ? el('div', { class: 'peq', text: p.texto }) : null,
          el('div', { class: 'peq suave', text: `${semFict(p.por)} · ${dt(p.em)}${p.estado !== 'aberto' && p.fechado_em ? ` · ${p.estado} em ${dt(p.fechado_em)}${p.fechado_por ? ` por ${semFict(p.fechado_por)}` : ''}` : ''}` })),
        p.estado === 'aberto' ? el('div', { class: 'linha' }, p.pessoa ? botao('Feito', { escrita: true, icone: 'check', on: { click: () => fecharPedido(k, p, PEDIDO_FEITO) } }) : botaoRodarComCusto(k, p), botao('Cancelar', { variante: 'fantasma', escrita: true, on: { click: () => fecharPedido(k, p, PEDIDO_CANCELADO) } })) : el('span'))))) : null;
    return el('div', { slot: 'equipe' }, topo, conversaEspecialista(k, eq), rev, blocoPedidos, blocoExecucoes(k), el('div', { slot: 'equipe-frentes' }, frentes));
  }
  /**
   * Conversa com um especialista (pedido do dono, 02/12/2026), no padrão do painel do assistente do LíderHub: escolher o
   * especialista, [Nova conversa], [Histórico], resposta com [Copiar] e "Pensou por … · N consultas" recolhível, e a
   * confirmação antes de mudar algo: o especialista só consulta; o que precisar ser feito volta como "Proposta de pedido",
   * e a advogada põe na fila. O bloco guarda o próprio estado (o redesenho do caso não apaga o que está sendo escrito).
   */
  const CHATS = new Map();
  function conversaEspecialista(k, eq, agenteFixo = '') {
    // Guardado por caso (o painel relido troca os objetos dos casos; a conversa e o texto digitado continuam).
    // Da Equipe de IA vem com o especialista escolhido: guardado à parte, com ele já selecionado.
    const chave = agenteFixo ? `${k.id}|${agenteFixo}` : k.id;
    if (CHATS.has(chave)) return CHATS.get(chave);
    const st = { conversa: null, agente: agenteFixo || eq?.frentes?.find((f) => f.situacao === 'agora')?.agentes[0] || 'triagem', timer: null, historico: null };
    const no = el('section', { slot: 'esp-chat', 'aria-label': 'Conversar com um especialista' });
    CHATS.set(chave, no);
    const podeFalar = MODO_API && EXECUTOR?.ligado && SESSAO?.papel === 'advogada';
    const motivo = !MODO_API ? 'No protótipo nada roda. No servidor ligado com --executor, a advogada conversa com o especialista aqui.'
      : !EXECUTOR?.ligado ? 'A equipe de IA está desligada: o painel foi ligado sem ela. Quem cuida do computador do escritório liga de novo com a equipe de IA.'
        : SESSAO?.papel !== 'advogada' ? 'Só a advogada conversa com a equipe (gasta). Você vê o histórico.' : '';
    const seg = (ms) => (ms == null ? '' : ms < 60000 ? `${(ms / 1000).toFixed(1).replace('.', ',')} s` : `${Math.round(ms / 60000)} min`);
    const proposta = (txt) => (String(txt).match(/Proposta de pedido:\s*(.+)$/im) || [])[1]?.trim() || '';
    const caixa = el('textarea', { rows: 2, maxlength: 2000, placeholder: `Pergunte ao especialista sobre ${agenteFixo ? `o caso de ${semFict(k.apelido)}` : 'este caso'} (Enter envia, Shift+Enter quebra a linha)`, 'aria-label': `Pergunta ao especialista sobre o caso de ${semFict(k.apelido)}`, disabled: !podeFalar,
      on: { keydown: (e) => { if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); enviar(); } } } });
    const btEnviar = el('button', { slot: 'button', type: 'button', 'data-variante': 'primario', disabled: !podeFalar, title: motivo || 'Enviar', on: { click: () => enviar() } }, icone('send'), 'Enviar');
    const seletor = el('select', { slot: 'select', 'aria-label': 'Especialista', on: { change: (e) => { st.agente = e.target.value; } } },
      AGENTES_EQUIPE.map(([a, t, o]) => el('option', { value: a, text: `${t}: ${o}`, selected: a === st.agente })));
    const fio = el('div', { slot: 'esp-fio', 'aria-live': 'polite' });
    const cab = el('header', { slot: 'esp-cab' });
    const turno = (t) => {
      const rodando = ['na_fila', 'rodando'].includes(t.estado);
      const prop = t.resposta ? proposta(t.resposta) : '';
      return el('div', { slot: 'esp-turno' },
        el('div', { slot: 'esp-pergunta' }, el('p', { text: t.pergunta })),
        el('div', { slot: 'esp-resposta', 'data-estado': t.estado },
          rodando ? el('p', { class: 'suave' }, icone('loader-circle'), t.estado === 'na_fila' ? ' Na fila…' : ` Pensando… ${t.consultas ? `${t.consultas} consulta${t.consultas > 1 ? 's' : ''}` : ''}`)
            : t.resposta ? el('div', { slot: 'esp-texto', text: prop ? t.resposta.replace(/\n*\s*Proposta de pedido:[\s\S]*$/i, '').trim() : t.resposta })
              : el('p', { 'data-estado': 'urgente', text: t.erro || 'Sem resposta.' }),
          !rodando ? el('div', { slot: 'esp-rodape' },
            el('button', { type: 'button', slot: 'esp-pensou', 'aria-expanded': 'false', on: { click: (e) => detalhes(e.currentTarget, t.execucao) } }, icone('chevron-right'),
              `Pensou por ${seg(t.duracao_ms) || '—'} · ${t.consultas} consulta${t.consultas === 1 ? '' : 's'}${t.custo_usd != null ? ` · ${usd(t.custo_usd)}` : ''}`),
            el('span', { class: 'espaco' }),
            t.resposta ? botao('Copiar', { variante: 'fantasma', icone: 'copy', on: { click: () => copiar(t.resposta, 'Resposta copiada (Markdown).') } }) : null) : null,
          prop ? el('div', { slot: 'esp-proposta' }, el('div', {}, el('strong', { text: 'Proposta de pedido' }), el('p', { text: prop })),
            botao('Pôr na fila…', { variante: 'primario', icone: 'list-plus', on: { click: () => pedirEquipe(k, eq?.metodo || 'caso-completo', st.conversa?.agente, { modo: 'agente', texto: prop }) } })) : null));
    };
    async function detalhes(bt, id) {
      const aberto = bt.getAttribute('aria-expanded') === 'true';
      bt.setAttribute('aria-expanded', String(!aberto));
      const velho = bt.parentElement.querySelector('[data-slot="esp-passos"]');
      if (velho) velho.remove();
      if (aberto) return;
      try {
        const r = await api(`/api/execucao?id=${encodeURIComponent(id)}`);
        const passos = r.eventos.filter((e) => e.tipo === 'ferramenta' || e.tipo === 'recusa').map((e) => el('li', { 'data-tipo': e.tipo }, e.tipo === 'recusa' ? `Recusado: ${e.texto}` : `${e.nome}${e.resumo ? `: ${e.resumo}` : ''}`));
        bt.parentElement.append(el('ol', { slot: 'esp-passos' }, passos.length ? passos : [el('li', { text: 'Respondeu sem consultar nada.' })]));
      } catch (err) { avisar(`Não consegui ler: ${err.message}`, null, null, true); }
    }
    function desenhar() {
      const c = st.conversa;
      // replaceChildren (nativo) escreveria "null" na tela; el() é quem ignora null.
      cab.replaceChildren(...[
        el('div', {}, el('h3', { text: agenteFixo ? (c ? 'Conversa' : 'Pergunte sobre o caso') : 'Conversar com um especialista' }),
          el('div', { class: 'peq suave', text: c ? `${NOMES_ESPECIALISTA[c.agente] || c.agente} · ${c.turnos.length} pergunta${c.turnos.length === 1 ? '' : 's'}` : agenteFixo ? 'A resposta aparece aqui.' : 'Ele lê o caso e responde; não grava nada. O que precisar ser feito volta como proposta de pedido.' })),
        el('span', { class: 'espaco' }),
        c ? botao('Nova conversa', { variante: 'fantasma', icone: 'plus', on: { click: () => { pararLeitura(); st.conversa = null; desenhar(); } } }) : null,
        MODO_API ? botao('Histórico', { variante: 'fantasma', icone: 'list', on: { click: (e) => historico(e.currentTarget) } }) : null].filter(Boolean));
      fio.replaceChildren(...(c ? c.turnos.map(turno) : agenteFixo ? [] : [el('label', { slot: 'esp-escolha' }, el('span', { text: 'Especialista' }), seletor)]));
      const rodando = c?.turnos.some((t) => ['na_fila', 'rodando'].includes(t.estado));
      caixa.disabled = !podeFalar || rodando; btEnviar.disabled = !podeFalar || rodando;
      fio.lastElementChild?.scrollIntoView?.({ block: 'nearest' });
    }
    const pararLeitura = () => { clearTimeout(st.timer); st.timer = null; };
    async function ler(id) {
      pararLeitura();
      try {
        st.conversa = await api(`/api/especialista/conversa?id=${encodeURIComponent(id)}`);
        desenhar();
        if (st.conversa.turnos.some((t) => ['na_fila', 'rodando'].includes(t.estado)) && no.isConnected) st.timer = setTimeout(() => ler(id), 1500);
      } catch (err) { avisar(`Não consegui ler a conversa: ${err.message}`, null, null, true); }
    }
    async function enviar() {
      const msg = caixa.value.trim();
      if (!msg || !podeFalar) return;
      caixa.disabled = true; btEnviar.disabled = true;
      try {
        const r = await api('/api/especialista/perguntar', { method: 'POST', headers: { 'Content-Type': 'application/json', 'X-CSRF': SESSAO?.csrf || '' },
          body: JSON.stringify(st.conversa ? { conversa: st.conversa.id, mensagem: msg } : { caso: k.id, agente: st.agente, mensagem: msg }) });
        caixa.value = '';
        st.conversa = r.conversa; desenhar(); ler(r.conversa.id);
      } catch (err) { avisar(`Não enviou: ${err.message}`, null, null, true); caixa.disabled = false; btEnviar.disabled = false; }
    }
    async function historico(bt) {
      document.querySelector('[data-slot="esp-historico"]')?.remove();
      const pop = el('div', { slot: 'esp-historico', popover: 'auto', role: 'dialog', 'aria-label': 'Conversas deste caso' });
      // Dentro do painel do caso: fora dele (diálogo modal) a lista não receberia clique.
      (no.closest('dialog') || document.body).append(pop);
      try {
        const r = await api(`/api/especialista/conversas?caso=${encodeURIComponent(k.id)}`);
        const dt = (iso) => new Date(iso).toLocaleString('pt-BR', { day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' });
        pop.replaceChildren(el('strong', { text: 'Conversas deste caso' }), r.conversas.length ? el('ul', {}, r.conversas.map((c) => el('li', {},
          el('button', { type: 'button', on: { click: () => { pop.hidePopover(); ler(c.id); } } },
            el('strong', { text: NOMES_ESPECIALISTA[c.agente] || c.agente }), el('span', { class: 'peq', text: c.primeira }),
            el('span', { class: 'peq suave', text: `${semFict(c.por)} · ${dt(c.criada_em)} · ${c.perguntas} pergunta${c.perguntas === 1 ? '' : 's'}` }))))) : el('p', { class: 'peq suave', text: 'Nenhuma conversa ainda.' }));
      } catch (err) { pop.replaceChildren(el('p', { text: `Não consegui ler: ${err.message}` })); }
      const r = bt.getBoundingClientRect();
      Object.assign(pop.style, { position: 'fixed', top: `${r.bottom + 4}px`, left: `${Math.max(8, r.right - 360)}px`, margin: 0 });
      pop.showPopover();
    }
    no.append(cab, fio, el('div', { slot: 'esp-composer' }, caixa, btEnviar), ...(motivo ? [el('p', { class: 'peq suave', text: motivo })] : []));
    desenhar();
    return no;
  }
  /** Coluna de campos do caso aberto (296 px): ações no topo e uma linha por campo, rótulo com ícone à esquerda. */
  /** Na gaveta, o valor vira o mesmo botão da célula da Lista (caso encerrado não muda). */
  const editavelNaFolha = (k, rotulo, valor, abrir) => (k.etapa === 'encerrado' ? valor : celulaEditavel(rotulo, valor, abrir));
  function camposDoCaso(k, ct, aba) {
    const pa = k.proxima_acao || {};
    const linha = (ic, rotulo, ...valor) => el('div', { slot: 'panel-row', 'data-campo-caso': rotulo }, el('dt', {}, icone(ic), rotulo), el('dd', {}, ...valor));
    return el('aside', { slot: 'sheet-campos', 'aria-label': 'Dados do caso', 'data-aba': aba },
      el('div', { slot: 'sheet-campos-acoes' },
        ct ? el('a', { slot: 'button', 'data-variante': 'contorno', href: `#/atendimento/todas/${ct.id}` }, icone('message-circle'), 'Abrir conversa') : null,
        botao('Nova anotação', { escrita: true, icone: 'sticky-note', on: { click: () => anotar([k]) } }),
        // 04/12/2026 (auditoria de UX): sem o Remarcar ação daqui; ele fica no cartão Próxima ação e a linha abaixo é editável.
        botao('Editar dados', { escrita: true, icone: 'pencil', on: { click: (e) => popoverEm(e.currentTarget, 'dados', 'Editar dados do caso', (r, fechar) => [
          itemMenu('user', 'Dados do cliente', 'Qualificação, contato e consentimento', () => editarDados(k, 'cliente'), fechar),
          itemMenu('briefcase', 'Dados do benefício', 'NB, espécie, DER, DIB e datas', () => editarDados(k, 'beneficio'), fechar),
          SESSAO?.papel === 'advogada' || !MODO_API ? itemMenu('signature', 'Dados do contrato', 'Modelo, honorários e assinatura', () => editarDados(k, 'contrato'), fechar) : null,
          SESSAO?.papel === 'advogada' || !MODO_API ? el('div', { slot: 'menu-separador' }) : null,
          SESSAO?.papel === 'advogada' || !MODO_API ? itemMenu('archive', 'Arquivar caso…', 'Sai do funil; dá para desarquivar', () => arquivarCaso(k), fechar) : null,
          SESSAO?.papel === 'advogada' || !MODO_API ? itemMenu('trash', 'Excluir caso…', 'Vai para a lixeira (restaura depois)', () => excluirCaso(k), fechar) : null,
        ], 300) } }),
        botao('Mais ações', { variante: 'fantasma', icone: 'ellipsis', on: { click: (e) => popoverEm(e.currentTarget, 'mais-caso', 'Mais ações do caso', (r, fechar) => [
          itemMenu('copy', 'Copiar resumo', 'Texto curto do caso', () => copiar(`${semFict(k.apelido)} (${k.id})\n${resumo(k)}`, 'Resumo copiado.'), fechar),
          itemMenu('printer', 'Imprimir', 'A folha do caso', () => { document.body.dataset.imprimindo = 'caso'; window.print(); setTimeout(() => delete document.body.dataset.imprimindo, 500); }, fechar),
        ], 260) } })),
      el('dl', {},
        linha('briefcase', 'Benefício', nomeBeneficio(k.beneficio)),
        linha(k.fase === 'judicial' ? 'gavel' : 'landmark', 'Fase', k.fase === 'judicial' ? 'Judicial' : 'Administrativa'),
        linha('kanban', 'Etapa', editavelNaFolha(k, `Mudar a etapa (hoje: ${nomeEtapa(k.etapa)})`, el('span', {}, nomeEtapa(k.etapa), N.PORTOES[k.etapa] ? el('span', { class: 'peq suave', text: `\u00a0· ${N.PORTOES[k.etapa].nome}` }) : null), (b) => editarEtapaNaCelula(k, b))),
        linha('user', 'Responsável', editavelNaFolha(k, `Mudar o responsável (hoje: ${semFict(k.responsavel) || 'ninguém'})`, k.responsavel ? el('span', { class: 'linha' }, avatar(k.responsavel, { p: true }), semFict(k.responsavel)) : el('span', { class: 'suave', text: 'Sem responsável' }), (b) => editarResponsavelNaCelula(k, b))),
        k.etapa === 'encerrado' ? null : linha('clock', 'Próxima ação', editavelNaFolha(k, 'Editar a próxima ação', pa.descricao ? el('span', { 'data-estado': acaoVencida(k) ? 'urgente' : null, text: `${pa.descricao} · ${quando(pa.data)}` }) : el('span', { 'data-estado': 'pendente', text: 'Sem próxima ação' }), (b) => editarAcaoNaCelula(k, b))),
        linha('hourglass', 'Prazo', k.prazo ? el('span', { 'data-estado': k.prazo.nivel === 'urgente' ? 'urgente' : null, text: `${quando(k.prazo.data)}${k.prazo.conferido ? '' : ' (estimado)'}` }) : el('span', { class: 'suave', text: '—' })),
        k.etapa === 'encerrado' ? null : linha('calendar-clock', 'Na etapa', el('span', { 'data-estado': acimaDaMeta(k) ? 'pendente' : null, text: `${emDias(k.parado_dias || 0)}${k.meta != null ? ` · meta ${emDias(k.meta)}` : ''}` })),
        k.agenda ? linha('calendar', 'Compromisso', `${k.agenda.tipo} ${quando(k.agenda.data)}`) : null,
        linha('signature', 'Contrato', k.assinatura === 'assinado' ? 'Assinado' : k.assinatura ? String(k.assinatura) : el('span', { class: 'suave', text: '—' })),
        // Honorários estimados (item 44): do cálculo de atrasados gravado no caso; sem cálculo, diz como fazer.
        linha('scale', 'Honorários', k.honorarios ? el('span', { title: `Atrasados corrigidos: ${reais(k.honorarios.corrigido || 0)} · ${k.honorarios.requisicao}`, text: `${reais(k.honorarios.valor)} (${k.honorarios.percentual ?? '?'}%)` }) : el('span', { class: 'suave', title: 'adv atrasados --caso … --gravar', text: 'sem estimativa' })),
        k.documento_novo ? linha('file-plus', 'Documentos', el('span', { 'data-estado': 'novo', text: `${k.documento_novo} novo${k.documento_novo > 1 ? 's' : ''}` })) : null,
      ),
      // Item 193 (LíderHub: seções FUNIL · DATAS · MOTIVO DA PERDA com título em caixa alta; rodapé com o estado).
      el('h3', { slot: 'sheet-secao-titulo', text: 'Datas' }),
      el('dl', {},
        linha('calendar-days', 'Criado', k.criado_em ? dataBR(k.criado_em) : el('span', { class: 'suave', text: '—' })),
        k.etapa !== 'encerrado' ? linha('calendar-clock', 'Na etapa desde', k.parado_dias != null ? dataBR(somaDias(HOJE, -(k.parado_dias || 0))) : '—') : null,
        k.contrato?.assinado_em ? linha('signature', 'Assinado', dataBR(k.contrato.assinado_em)) : null,
        k.encerrado_em ? linha('circle-check', 'Encerrado', dataBR(k.encerrado_em)) : null),
      k.desfecho ? [el('h3', { slot: 'sheet-secao-titulo', text: 'Desfecho' }),
        el('div', { slot: 'sheet-desfecho' },
          selo(N.DESFECHOS?.[k.desfecho.resultado]?.nome || k.desfecho.resultado, { favoravel: 'assinado', desfavoravel: 'urgente', parcial: 'novo' }[tipoDesfecho(k)] || null, 'scale'),
          k.desfecho.nota ? el('blockquote', { text: `“${k.desfecho.nota}”` }) : el('p', { class: 'peq suave', text: 'Sem a nota que explica o desfecho (adv caso desfecho --nota).' }),
          el('p', { class: 'peq suave', text: [k.desfecho.em ? dataBR(k.desfecho.em) : '', k.desfecho.por ? semFict(k.desfecho.por) : '', Number.isFinite(k.desfecho.valor) ? `${reais(k.desfecho.valor)} recuperados` : ''].filter(Boolean).join(' · ') }))] : null,
      el('footer', { slot: 'sheet-pe-estado' },
        el('span', { class: 'peq suave', text: k.etapa === 'encerrado' ? `Caso encerrado${k.encerrado_em ? ` em ${dataBR(k.encerrado_em)}` : ''}.` : `Em andamento: ${nomeEtapa(k.etapa)}${acimaDaMeta(k) ? ', acima da meta da etapa' : ''}.` }),
        k.etapa === 'encerrado' ? botao('Reabrir caso', { escrita: true, icone: 'rotate-ccw', on: { click: () => moverCaso(k) } }) : botao('Registrar desfecho e encerrar…', { escrita: true, icone: 'scale', on: { click: () => registrarDesfechoModal(k) } })),
      // Detalhes (LíderHub: ID com copiar e criada em, no pé dos painéis laterais).
      el('section', { slot: 'sheet-detalhes', 'aria-label': 'Detalhes' }, el('h3', { class: 'peq suave', text: 'Detalhes' }),
        el('div', { class: 'peq linha' }, el('span', { class: 'suave', text: 'ID' }), el('code', { text: k.id }), el('button', { type: 'button', slot: 'copiar-pequeno', 'aria-label': `Copiar o ID ${k.id}`, title: 'Copiar o ID', on: { click: () => copiar(k.id) } }, icone('copy'))),
        el('div', { class: 'peq linha' }, el('span', { class: 'suave', text: 'Pasta' }), el('code', { text: `casos/${k.id}` }), el('button', { type: 'button', slot: 'copiar-pequeno', 'aria-label': 'Copiar a pasta', title: 'Copiar a pasta', on: { click: () => copiar(`casos/${k.id}`) } }, icone('copy')))));
  }
  const cartaoCaso = (titulo, ic, estado, ...filhos) => el('section', { slot: 'card', 'data-estado': estado || null }, el('div', { slot: 'card-titulo' }, icone(ic), el('h2', { text: titulo })), ...filhos);
  /** Resumo do caso (06/12/2026): "Próxima ação" e "Prazo" viram um card só quando não há decisão pendente; o card do Resumo
   *  pode ser recolhido e lembra a escolha da pessoa enquanto a gaveta estiver aberta. */
  function casoResumo(k) {
    const pa = k.proxima_acao || {};
    const ap = pendentes().find((a) => a.id === k.aprovacao);
    const encerrado = k.etapa === 'encerrado';
    const av = (k.avisos || []).filter((t) => !/^próxima ação atrasada/i.test(t));
    const conferenciaErro = k.erros?.length ? [cartaoCaso('Conferência automática', 'shield', 'urgente',
      listaDeTopicos([...(k.erros || []).map((t) => topicoConferencia(t, true, k.id)), ...av.map((t) => topicoConferencia(t, false, k.id))]))] : [];
    const conferenciaAviso = (!k.erros?.length && av.length) ? [cartaoCaso('Conferência automática', 'shield', null,
      listaDeTopicos(av.map((t) => topicoConferencia(t, false, k.id))))] : [];
    const prazoBloco = k.prazo ? [
      el('p', {}, el('strong', { text: `${quando(k.prazo.data)} (${curta(k.prazo.data)})` }), ` · ${k.prazo.descricao}`),
      el('p', { class: 'peq suave', text: k.prazo.conferido ? 'Conferido por uma pessoa.' : 'Estimativa: confira feriado local e portaria de suspensão antes de contar com esta data.' })] : [];
    const prazoCard = k.prazo ? cartaoCaso('Prazo', 'hourglass', k.prazo.nivel === 'urgente' ? 'urgente' : null, ...prazoBloco) : null;
    const documentosCard = k.documentos_pendentes?.length || k.documento_novo ? cartaoCaso('Documentos', 'files', k.documento_novo ? 'novo' : null,
      k.documento_novo ? el('p', { style: 'color:var(--novo-ink);font-weight:500', text: `${k.documento_novo} documento${k.documento_novo > 1 ? 's' : ''} novo${k.documento_novo > 1 ? 's' : ''} para organizar.` }) : null,
      k.documentos_pendentes?.length ? el('ul', { slot: 'lista-linhas' }, k.documentos_pendentes.map((d) => el('li', {}, icone('circle-dashed'), el('div', { text: `Falta: ${d}` })))) : null,
      el('a', { slot: 'button', 'data-variante': 'contorno', href: `#/casos/${encodeURIComponent(k.id)}/documentos`, style: 'justify-self:start' }, 'Ver documentos')) : null;
    let principal;
    if (encerrado) principal = cartaoCaso('Caso encerrado', 'circle-check', null, el('p', { class: 'suave', text: 'Sem ações pendentes.' }));
    else if (ap) principal = cartaoCaso(`${aguardaQuem()}: ${ap.titulo}`, 'stamp', acaoVencida(k) ? 'urgente' : 'pendente',
      el('p', { text: ap.portao ? `${N.PORTOES[k.etapa]?.nome || 'Portão'}: ${N.PORTOES[k.etapa]?.o_que || ''}.` : ehAdvogada() ? 'Precisa da sua aprovação antes de seguir.' : 'Precisa da aprovação da advogada antes de seguir.' }),
      pa.descricao ? el('p', { class: 'peq', style: acaoVencida(k) ? 'color:var(--urgente-ink)' : null, text: `Próxima ação: ${pa.descricao} · ${quando(pa.data)} · ${semFict(pa.responsavel) || 'sem responsável'}` }) : null,
      el('div', { class: 'linha', style: 'gap:8px' }, el('a', { slot: 'button', 'data-variante': 'primario', href: `#/aprovacoes/pendentes/${ap.id}` }, icone('file-pen-line'), ehAdvogada() ? 'Ver e decidir' : 'Ver'),
        botao('Remarcar ação', { escrita: true, variante: 'fantasma', icone: 'calendar', on: { click: () => remarcar([k]) } })));
    else {
      // Próxima ação e prazo num card só: a mesma pergunta ("o que vence e quando?"), com o prazo embaixo.
      const estado = (acaoVencida(k) || k.prazo?.nivel === 'urgente') ? 'urgente' : (!pa.descricao ? 'pendente' : null);
      principal = cartaoCaso(k.prazo ? 'Próxima ação e prazo' : 'Próxima ação', 'clock', estado,
        el('p', { text: pa.descricao || 'Nenhuma próxima ação definida.' }),
        pa.descricao ? el('p', { class: 'peq', style: acaoVencida(k) ? 'color:var(--urgente-ink);font-weight:600' : null, text: `${quando(pa.data)} · ${semFict(pa.responsavel) || 'sem responsável'}` }) : null,
        k.espera_arquivo ? el('p', { class: 'peq', style: 'color:var(--pendente-ink)', text: `Antes da advogada decidir, falta preparar o arquivo da etapa (${nomeEtapa(k.espera_arquivo.etapa).toLowerCase()}).` }) : null,
        el('div', {}, botao('Remarcar ação', { escrita: true, icone: 'calendar', on: { click: () => remarcar([k]) } })),
        k.prazo ? el('div', { slot: 'card-bloco' }, el('span', { class: 'peq suave', text: 'Prazo' }), ...prazoBloco) : null);
    }
    // Com decisão pendente ou caso encerrado, o prazo segue num card próprio; sem isso ele já está dentro de "Próxima ação e prazo".
    const prazoSeparado = (ap || encerrado) ? prazoCard : null;
    return el('div', { slot: 'case-grid' }, principal, ...conferenciaErro, prazoSeparado, documentosCard, ...conferenciaAviso, resumoRecolhivel(k));
  }

  /** Card do Resumo recolhível (nativo, com teclado). Fica aberto por padrão; a escolha da pessoa vale até trocar de caso. */
  function resumoRecolhivel(k) {
    E.resumoFechado ??= new Set();
    const d = el('details', { slot: 'card-recolhivel', open: !E.resumoFechado.has(k.id) },
      el('summary', { slot: 'card-titulo' }, icone('file-text'), el('h2', { text: 'Resumo' }), icone('chevron-down')),
      el('div', { slot: 'card-corpo' }, listaDeTopicos(topicosDoResumo(k, true))));
    d.addEventListener('toggle', () => { if (d.open) E.resumoFechado.delete(k.id); else E.resumoFechado.add(k.id); });
    return d;
  }

  // Abas com o que o adv devolveu (modo servidor).
  // Com hora, o dia é o local (antes: o dia em UTC com a hora local, e à noite aparecia o dia seguinte).
  const dataBR = (iso) => (!iso ? '' : iso.length > 10 ? new Date(iso).toLocaleDateString('pt-BR') : iso.split('-').reverse().join('/'));
  /** De onde veio cada arquivo (item 196): o texto do painel de detalhe. */
  const ORIGEM_DOC = { whatsapp: ['message-circle', 'Chegou pelo WhatsApp'], painel: ['upload', 'Enviado pelo painel'], pasta: ['folder-open', 'Posto na pasta do caso'] };
  function documentosReais(k, x) {
    const d = x.documentos;
    const todos = [...d.a_organizar.map((a) => ({ ...a, novo: true, titulo: a.arquivo.split('/').pop() })), ...d.organizados.map((o) => ({ ...o, titulo: o.nome }))];
    const sel = todos.find((t) => t.arquivo === E.docSel) || null;
    const escolher = (t) => { E.docSel = t.arquivo === E.docSel ? null : t.arquivo; conteudo(rota()); };
    const item = (t, ic, sub, seloFim) => el('li', { 'data-selecionado': sel?.arquivo === t.arquivo || null },
      el('button', { type: 'button', 'aria-pressed': String(sel?.arquivo === t.arquivo), style: 'display:flex;align-items:center;gap:10px;width:100%;text-align:left',
        on: { click: () => escolher(t) } }, icone(ic), el('div', { style: 'flex:1;min-width:0' }, el('div', { text: t.titulo }), el('div', { class: 'peq suave', text: sub })), seloFim));
    const linhas = [
      ...todos.filter((t) => t.novo).map((a) => item(a, 'file-plus', a.duplicado ? 'parece duplicado' : `${(ORIGEM_DOC[a.origem] || ['', 'chegou'])[1].toLowerCase()}${a.chegou_em ? ` · ${dataBR(a.chegou_em)}` : ''} · falta organizar`, selo('Novo', 'novo', 'file-plus'))),
      ...todos.filter((t) => !t.novo).map((o) => item(o, 'file-text', [o.data ? dataBR(o.data) : '', o.titular].filter(Boolean).join(' · '), !o.legivel ? selo('Ilegível', 'urgente') : o.duplicado ? selo('Duplicado') : null)),
    ];
    // Painel de detalhe do arquivo (LíderHub: "de onde veio e se tem link"); aqui nunca há link público.
    const og = sel ? ORIGEM_DOC[sel.origem] || ['file', 'Origem não registrada'] : null;
    const ehImg = sel && /\.(png|jpe?g|webp)$/i.test(sel.arquivo || '');
    const chaveRev = sel ? `${k.id}:${sel.arquivo}` : '';
    const revelada = E.reveladosDoc.has(chaveRev);
    const imgPrevia = sel && ehImg && MODO_API ? el('div', { slot: 'doc-previa-wrap' },
      el('img', { slot: 'doc-previa-img', 'data-borrado': (E.lgpdBorrar && !revelada) || null, alt: sel.titulo,
        src: `/api/caso/documento?caso=${encodeURIComponent(k.id)}&arquivo=${encodeURIComponent(String(sel.arquivo).startsWith('documentos/') ? sel.arquivo : `documentos/${sel.arquivo}`)}` }),
      E.lgpdBorrar ? botao(revelada ? 'Ocultar imagem' : 'Revelar imagem', { variante: 'contorno', icone: revelada ? 'eye-off' : 'eye',
        on: { click: () => { if (revelada) E.reveladosDoc.delete(chaveRev); else E.reveladosDoc.add(chaveRev); conteudo(rota()); } } }) : null) : null;
    const detalhe = cartaoCaso('Detalhe do arquivo', 'info', null, sel ? el('dl', { slot: 'detalhe-doc' },
      el('dt', { text: 'Arquivo' }), el('dd', {}, el('code', { text: sel.arquivo })),
      el('dt', { text: 'De onde veio' }), el('dd', { class: 'linha' }, icone(og[0]), `${og[1]}${sel.por ? ` por ${semFict(sel.por)}` : ''}`),
      el('dt', { text: 'Chegou em' }), el('dd', { text: sel.chegou_em ? dataBR(sel.chegou_em) : '—' }),
      sel.novo ? null : [el('dt', { text: 'Organizado em' }), el('dd', { text: sel.organizado_em ? dataBR(sel.organizado_em) : '—' }),
        el('dt', { text: 'Data do documento' }), el('dd', { text: sel.data ? dataBR(sel.data) : '—' }), el('dt', { text: 'Titular' }), el('dd', { text: sel.titular || '—' })],
      el('dt', { text: 'Link' }), el('dd', { class: 'suave', text: 'Nenhum: o arquivo fica só na pasta do caso.' }))
      : el('p', { class: 'suave', text: 'Nenhum arquivo selecionado. Clique num arquivo para ver de onde veio e quando chegou.' }), imgPrevia, sel ? acoesDoDocumento(k, sel) : null);
    const faltas = [...d.faltam.map((n) => [n, 'Falta']), ...d.vencidos.map((v) => [`${v.nome} (o de ${dataBR(v.data)} venceu)`, 'Vencido']), ...d.ilegiveis.map((n) => [`${n} legível`, 'Reenviar']),
      ...(k.documentos_pendentes || []).filter((n) => !d.faltam.includes(n)).map((n) => [n, 'Pedido'])];
    const inputDoc = MODO_API ? el('input', { type: 'file', hidden: true, accept: '.pdf,.png,.jpg,.jpeg,.webp,.txt,.md,.csv', on: { change: async (e) => {
      const arq = e.target.files?.[0];
      e.target.value = '';
      if (!arq) return;
      avisar(`Enviando ${arq.name}…`);
      try {
        const res = await fetch(`/api/caso/documento?caso=${encodeURIComponent(k.id)}&nome=${encodeURIComponent(arq.name)}`, {
          method: 'POST',
          headers: { 'X-CSRF': SESSAO?.csrf || '', 'Content-Type': arq.type || 'application/octet-stream' },
          body: arq,
        });
        const j = await res.json().catch(() => ({}));
        if (!res.ok) throw new Error(j.message || `Erro ${res.status}`);
        k.detalhe = null;
        avisar(j.mensagem || 'Documento enviado.');
        await atualizar(true);
      } catch (err) {
        avisar(err.message, null, null, true);
      }
    } } }) : null;
    return el('div', { slot: 'case-grid' },
      cartaoCaso('Na pasta do caso', 'folder-open', d.a_organizar.length ? 'novo' : null,
        linhas.length ? el('ul', { slot: 'lista-linhas' }, linhas) : el('p', { class: 'suave', text: 'Nenhum documento ainda.' }),
        MODO_API ? el('div', { class: 'linha', style: 'margin-top:8px' }, inputDoc, botao('Enviar documento…', { variante: 'contorno', escrita: true, icone: 'upload', on: { click: () => inputDoc.click() } })) : null),
      linhas.length ? detalhe : null,
      cartaoCaso('Faltam', 'files', null, faltas.length ? el('ul', { slot: 'lista-linhas' }, faltas.map(([t, rot]) => el('li', {}, icone('circle-dashed'), el('div', { text: t }), selo(rot)))) : el('p', { class: 'suave', text: 'Nada pendente pela lista do benefício.' }),
        d.a_organizar.length ? botao('Organizar os novos', { escrita: true, icone: 'files', on: { click: () => fazer('adv organizar', { acao: 'organizar' }) } }) : null),
      cartaoVersoes(x));
  }
  /**
   * Peças e versões (item 181; LíderHub: seletor de versões com a "no ar" marcada): cada peça com as versões, quem e quando,
   * de qual modelo partiu e a aprovada pela advogada (o SHA-256 confere). Versão nova é um arquivo novo; nada é apagado.
   */
  function cartaoVersoes(x) {
    const l = x?.pecas || [];
    if (!l.length) return cartaoCaso('Peças e versões', 'files', null, el('p', { class: 'suave', text: 'Nenhuma peça ainda. O redator da equipe de IA cria a peça a partir de um modelo do escritório.' }),
      x?.id ? pedirALia(`Qual peça o caso ${x.id} precisa agora e de qual modelo?`, el('a', { slot: 'button', 'data-variante': 'contorno', href: '#/documentos/modelos' }, icone('file-text'), 'Ver os modelos')) : null);
    const dt = (iso) => (iso ? new Date(iso).toLocaleString('pt-BR', { day: '2-digit', month: '2-digit', year: '2-digit', hour: '2-digit', minute: '2-digit' }) : '—');
    return cartaoCaso('Peças e versões', 'files', null, el('ul', { slot: 'lista-versoes' }, l.map((p) => {
      const ap = p.versoes.find((v) => v.aprovada);
      const atual = p.versoes[0];
      return el('li', {}, el('details', { open: p.versoes.length > 1 && atual !== ap ? true : null },
        el('summary', {}, icone(p.tipo === 'contratacao' ? 'signature' : 'file-text'), el('strong', { text: p.peca.replace(/-/g, ' ') }),
          el('span', { class: 'peq suave', text: `${p.versoes.length} versã${p.versoes.length === 1 ? 'o' : 'ões'}` }),
          ap ? comDica(selo(ap === atual ? `Aprovada · v${ap.numero}` : `Aprovada é a v${ap.numero}`, ap === atual ? 'assinado' : 'pendente', 'stamp'), `${DICA_HASH} Aprovada por ${semFict(ap.aprovada.por)} (${ap.aprovada.tipo}).`)
            : selo('Sem aprovação', null, 'circle-dashed')),
        el('ol', { reversed: true }, p.versoes.map((v) => el('li', { 'data-aprovada': v.aprovada ? '' : null },
          el('strong', { text: `v${v.numero}` }), v === atual ? selo('a mais nova', 'novo') : null, v.aprovada ? selo('aprovada', 'assinado', 'stamp') : null,
          el('span', { class: 'peq suave', text: [`gravada ${dt(v.alterado_em)}`, v.modelo ? `do modelo ${v.modelo}` : '', v.aprovada ? `aprovada por ${semFict(v.aprovada.por)}` : ''].filter(Boolean).join(' · ') }),
          el('code', { class: 'peq suave', title: `Impressão digital (SHA-256): ${v.sha256}`, text: v.arquivo.split('/').pop() }))))));
    })));
  }
  /**
   * Editar e excluir itens do caso (Lote B; referencias/caso.md, "Editar, excluir e a lixeira"): a tela manda a posição e a
   * impressão do item que mostrou; se mudou depois, o adv recusa. Excluir vai para a lixeira (restaura em Gestão › Lixeira).
   */
  const NOME_ITEM = { anotacoes: 'anotação', prazos: 'prazo', agenda: 'compromisso' };
  function excluirItemTela(k, ref) {
    const motivo = el('input', { maxlength: '300', placeholder: 'Opcional' });
    dialogo({ titulo: `Excluir ${NOME_ITEM[ref.lista]}?`, descricao: 'Vai para a lixeira: dá para restaurar em Gestão › Lixeira. Fica no histórico do caso.', confirmar: 'Mandar para a lixeira',
      campos: [campo('Motivo', motivo)],
      comando: () => `adv caso excluir-item --caso casos/${k.id} --lista ${ref.lista} --indice ${ref.indice} --chave ${ref.chave} --por "<seu nome>"`,
      pedido: () => ({ acao: 'item_excluir', caso: k.id, ...ref, ...(motivo.value.trim() ? { motivo: motivo.value.trim() } : {}) }) });
  }
  /** `campos`: [[campo, rótulo, valor, tipo ('text'|'date'|'time'|'textarea'|'select'), opções]]. Só vai o que mudou. */
  function editarItemTela(k, ref, campos, aviso = '') {
    const entradas = campos.map(([c, rot, v, tipo, opcoes]) => {
      const inp = tipo === 'select' ? el('select', { 'data-item': c }, opcoes.map(([o, t]) => el('option', { value: o, text: t, selected: o === v })))
        : tipo === 'textarea' ? el('textarea', { 'data-item': c, rows: 4, maxlength: 500 }, String(v ?? ''))
          : el('input', { 'data-item': c, type: tipo || 'text', value: String(v ?? ''), maxlength: 300 });
      inp._inicial = inp.value;
      return campo(rot, inp);
    });
    dialogo({ titulo: `Editar ${NOME_ITEM[ref.lista]}`, descricao: 'Só o que você mudar é gravado; a mudança fica no histórico do caso (quem, quando, de e para).', confirmar: 'Gravar',
      campos: [aviso ? el('p', { class: 'peq', 'data-estado': 'pendente', text: aviso }) : null, ...entradas].filter(Boolean),
      comando: () => `adv caso editar --caso casos/${k.id} --lista ${ref.lista} --indice ${ref.indice} --chave ${ref.chave} --campos '{…}' --por "<seu nome>"`,
      pedido: () => {
        const mud = {};
        for (const inp of document.querySelectorAll('dialog [data-item]')) if (inp.value !== inp._inicial) mud[inp.dataset.item] = inp.value;
        if (!Object.keys(mud).length) throw new Error('Nada mudou.');
        return { acao: 'item_editar', caso: k.id, ...ref, campos: mud };
      } });
  }
  const acoesDoItem = (k, ref, editar) => (MODO_API && ref ? el('span', { class: 'linha', style: 'gap:2px' },
    botao(`Editar ${NOME_ITEM[ref.lista]}`, { variante: 'fantasma', soIcone: true, icone: 'pencil', escrita: true, on: { click: editar } }),
    botao(`Excluir ${NOME_ITEM[ref.lista]}`, { variante: 'fantasma', soIcone: true, icone: 'trash', escrita: true, on: { click: () => excluirItemTela(k, ref) } })) : null);
  const editarPrazo = (k, p) => editarItemTela(k, p.item, [['descricao', 'Descrição', p.descricao], ['vencimento', 'Fatal', p.vencimento, 'date'], ['origem', 'Origem', p.origem],
    ['justica', 'Calendário', p.justica || 'federal', 'select', [['federal', 'Justiça Federal'], ['estadual', 'Justiça Estadual']]]], 'Mudou a data ou o calendário: o prazo interno é recalculado e a conferência cai (alguém confere de novo).');
  const editarCompromisso = (k, e) => editarItemTela(k, e.item, [['tipo', 'Tipo', e.tipo_id, 'select', Object.entries(N.COMPROMISSOS || {}).map(([v, t]) => [v, t])], ['data', 'Data', e.data, 'date'], ['hora', 'Hora', e.hora, 'time'],
    ['local', 'Local', e.local], ['descricao', 'Descrição', e.descricao]], 'Mudou a data ou a hora: os avisos ao cliente (7 e 1 dia antes) voltam a valer.');
  const editarAnotacao = (k, a) => editarItemTela(k, a.item, [['texto', 'Texto', a.texto, 'textarea']]);
  /** Documento do caso (Lote B + Onda 3): abrir, baixar, renomear, mover para outro caso ou mandar para a lixeira. */
  function acoesDoDocumento(k, doc) {
    if (!MODO_API || !doc?.arquivo) return null;
    const arqRel = String(doc.arquivo).startsWith('documentos/') ? doc.arquivo : `documentos/${doc.arquivo}`;
    const nomeAtual = arqRel.split('/').pop();
    const urlDoc = `/api/caso/documento?caso=${encodeURIComponent(k.id)}&arquivo=${encodeURIComponent(arqRel)}`;
    return el('div', { class: 'linha', style: 'gap:6px;flex-wrap:wrap;margin-top:8px' },
      el('a', { slot: 'button', 'data-variante': 'contorno', href: urlDoc, target: '_blank', rel: 'noopener' }, icone('eye'), 'Abrir'),
      el('a', { slot: 'button', 'data-variante': 'contorno', href: `${urlDoc}&baixar=1`, download: nomeAtual }, icone('download'), 'Baixar'),
      botao('Renomear', { icone: 'pencil', escrita: true, on: { click: () => {
        const nome = el('input', { required: true, maxlength: '120', value: nomeAtual.replace(/\.[^.]+$/, '') });
        dialogo({ titulo: 'Renomear documento', descricao: 'A extensão fica. Fica no histórico do caso.', confirmar: 'Renomear', campos: [campo('Nome novo', nome)],
          comando: () => `adv documentos renomear --caso casos/${k.id} --arquivo "${arqRel}" --nome "${nome.value}"`,
          pedido: () => ({ acao: 'documento', op: 'renomear', caso: k.id, arquivo: arqRel, nome: nome.value.trim() }) });
      } } }),
      botao('Mover para outro caso', { icone: 'folder-open', escrita: true, on: { click: () => {
        const para = el('select', { required: true }, el('option', { value: '', text: 'Escolha o caso' }), ativos().filter((c) => c.id !== k.id).map((c) => el('option', { value: c.id, text: `${semFict(c.apelido)} · ${c.id}` })));
        dialogo({ titulo: 'Mover documento', descricao: 'Vai para documentos/00-recebidos do outro caso; o organizador classifica de novo.', confirmar: 'Mover', campos: [campo('Para o caso', para)],
          comando: () => `adv documentos mover --caso casos/${k.id} --arquivo "${arqRel}" --para ${para.value || '<caso>'}`,
          pedido: () => { if (!para.value) throw new Error('Escolha o caso.'); return { acao: 'documento', op: 'mover', caso: k.id, arquivo: arqRel, para: para.value }; } });
      } } }),
      botao('Excluir', { icone: 'trash', escrita: true, variante: 'fantasma', on: { click: () => {
        const motivo = el('input', { maxlength: '300', placeholder: 'Opcional' });
        dialogo({ titulo: `Excluir ${nomeAtual}?`, descricao: 'Vai para a lixeira: dá para restaurar em Gestão › Lixeira.', confirmar: 'Mandar para a lixeira', campos: [campo('Motivo', motivo)],
          comando: () => `adv documentos excluir --caso casos/${k.id} --arquivo "${arqRel}"`,
          pedido: () => ({ acao: 'documento', op: 'excluir', caso: k.id, arquivo: arqRel, ...(motivo.value.trim() ? { motivo: motivo.value.trim() } : {}) }) });
      } } }));
  }
  function prazosReais(k, x) {
    const prazos = x.prazos.filter((p) => !p.cumprido).sort((a, b) => a.vencimento.localeCompare(b.vencimento));
    const agenda = x.agenda.filter((e) => !e.realizado).sort((a, b) => `${a.data}${a.hora}`.localeCompare(`${b.data}${b.hora}`));
    const itens = [
      ...prazos.map((p) => el('li', {}, icone('hourglass'), el('div', {}, el('div', { text: p.descricao }), el('div', { class: 'peq suave', text: [`fatal ${dataBR(p.vencimento)}`, p.interno ? `interno ${dataBR(p.interno)}` : '', p.conferido ? 'conferido' : 'estimado, sem conferência', p.origem].filter(Boolean).join(' · ') })),
        selo(quando(p.vencimento), diasAte(p.vencimento) <= 3 ? 'urgente' : null), acoesDoItem(k, p.item, () => editarPrazo(k, p)))),
      ...agenda.map((e) => el('li', {}, icone('calendar'), el('div', {}, el('div', { text: e.tipo + (e.a_confirmar ? ' (a confirmar)' : '') }), el('div', { class: 'peq suave', text: [dataBR(e.data), e.hora, e.local].filter(Boolean).join(' · ') })), selo(quando(e.data)), acoesDoItem(k, e.item, () => editarCompromisso(k, e)))),
    ];
    if (k.proxima_acao?.descricao) itens.push(el('li', {}, icone('clock'), el('div', {}, el('div', { text: `Próxima ação: ${k.proxima_acao.descricao}` }), el('div', { class: 'peq suave', text: semFict(k.proxima_acao.responsavel) })), selo(quando(k.proxima_acao.data), acaoVencida(k) ? 'urgente' : null)));
    const cumpridos = x.prazos.filter((p) => p.cumprido).length;
    if (!itens.length) return vazio(cumpridos ? `Nenhum prazo aberto (${cumpridos} cumprido${cumpridos > 1 ? 's' : ''}).` : 'Nenhum prazo nem compromisso neste caso.', botao('Lançar prazo', { variante: 'primario', icone: 'hourglass', on: { click: () => lancarPrazo(k) } }), 'os prazos lançados no caso, os compromissos da agenda e a próxima ação, do mais próximo ao mais distante.');
    return el('div', { slot: 'case-grid' }, cartaoCaso('Prazos, compromissos e ações', 'calendar-clock', null, el('ul', { slot: 'lista-linhas' }, itens),
      el('p', { class: 'peq suave', text: `Prazo é estimativa até alguém conferir: feriado local e portaria de suspensão não entram na conta.${cumpridos ? ` ${cumpridos} prazo${cumpridos > 1 ? 's' : ''} já cumprido${cumpridos > 1 ? 's' : ''}.` : ''}` }),
      el('div', {}, botao('Lançar prazo', { icone: 'hourglass', on: { click: () => lancarPrazo(k) } }))));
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
  /**
   * Aba Contrato (LíderHub: detalhe do contrato — status, quem falta, histórico, documentos, PDFs).
   * Só mostra: aprovar é nas Aprovações (com hash); enviar e consultar o ZapSign são no terminal, com --confirmar.
   */
  const STATUS_ZAPSIGN = { pending: ['Aguardando assinatura', 'pendente', 'clock'], signed: ['Assinado', 'assinado', 'circle-check'], refused: ['Recusado', 'urgente', 'x'], expired: ['Expirado', 'urgente', 'hourglass'] };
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
      ...[...new Set(envios.map((a) => a.criado_em))].filter(Boolean).map((d) => ({ d, t: `Enviado ao ZapSign${envios.some((a) => a.sandbox) ? ' (sandbox, sem validade jurídica)' : ''}`, sub: `${envios.filter((a) => a.criado_em === d).length} documento(s)`, ic: 'send' })),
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
            el('div', { class: 'peq suave', text: [`enviado ${dataBR(a.criado_em)}`, a.assinado_em ? `assinado ${dataBR(a.assinado_em)}` : '', a.sandbox ? 'sandbox' : 'produção', a.arquivo_assinado ? 'PDF assinado na pasta' : ''].filter(Boolean).join(' · ') })), selo(t, est, ic));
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
        el('p', { class: 'peq suave', text: 'O envio faz o ZapSign mandar o link ao cliente: exige confirmação da advogada (sandbox por padrão, salvo ZAPSIGN_AMBIENTE=producao).' })));
  }
  function enviarAssinaturaModal(k) {
    const conf = el('input', { type: 'checkbox', required: true });
    const prod = el('input', { type: 'checkbox' });
    dialogo({
      titulo: 'Enviar pacote para assinatura (ZapSign)',
      descricao: 'O ZapSign enviará os links de assinatura ao cliente (WhatsApp ou e-mail) e à advogada. Requer ZAPSIGN_API_TOKEN configurado.',
      campos: [fichasDeCasos([k]),
        el('label', { class: 'linha' }, conf, 'Confirmo o envio do pacote aprovado para assinatura no ZapSign'),
        el('label', { class: 'linha peq suave' }, prod, 'Forçar ambiente de PRODUÇÃO (validade jurídica; desmarcado usa ZAPSIGN_AMBIENTE / sandbox)')],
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
    const data = el('input', { type: 'date', value: HOJE });
    dialogoComando({ titulo: 'Gerar o pacote de contratação', descricao: `${semFict(k.apelido)}: contrato, procuração do INSS, hipossuficiência e termo LGPD${k.fase === 'judicial' ? ', e a procuração judicial' : ''}.`,
      campos: [el('label', { slot: 'checkbox-rotulo' }, jud, 'Incluir a procuração judicial'), campo('Data do pacote', data)],
      montar: () => ['adv peca contratacao', `--caso casos/${k.id}`, jud.checked ? '--judicial' : '', data.value && data.value !== HOJE ? `--data ${data.value}` : ''].filter(Boolean).join(' '),
      aviso: 'Depois, o pacote aparece nas Aprovações para a advogada ler e aprovar. Lacunas ficam marcadas.',
      rodar: { rotulo: 'Gerar o pacote', icone: 'file-plus', pedido: () => ({ acao: 'contratacao_gerar', caso: k.id, ...(jud.checked ? { judicial: true } : {}), ...(data.value && data.value !== HOJE ? { data: data.value } : {}) }) } });
  }
  /** Linha do tempo com filtro por tipo (item 67) e selo por evento. */
  const TIPOS_LINHA = [['', 'Tudo'], ['etapa', 'Etapas'], ['nota', 'Anotações'], ['prazo', 'Prazos e agenda'], ['vigia', 'Intimações e movimentos'], ['edicao', 'Edições']];
  const ACAO_HISTORICO = { editar: 'Editou', campo: 'Mudou o cadastro', excluir: 'Mandou para a lixeira', restaurar: 'Restaurou', renomear: 'Renomeou', mover: 'Moveu', apagar: 'Apagou de vez' };
  const resumoValor = (v) => { const t = typeof v === 'string' ? v : JSON.stringify(v); return t.length > 80 ? `${t.slice(0, 80)}…` : t; };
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
    if (k.proxima_acao?.descricao) itens.push(el('li', {}, icone('clock'), el('div', {}, el('div', { text: `Próxima ação: ${k.proxima_acao.descricao}` }), el('div', { class: 'peq suave', text: semFict(k.proxima_acao.responsavel) })), selo(quando(k.proxima_acao.data), acaoVencida(k) ? 'urgente' : null)));
    if (!itens.length) return vazio('Nenhum prazo nem compromisso neste caso.', pedirALia(`Quais prazos, compromissos e próxima ação o caso @${semFict(k.apelido).replace(/\s+/g, '-')} deveria ter agora?`, el('div', { class: 'linha' }, botao('Lançar prazo', { variante: 'contorno', icone: 'hourglass', on: { click: () => lancarPrazo(k) } }), botao('Remarcar ação', { escrita: true, icone: 'calendar', on: { click: () => remarcar([k]) } }))), 'os prazos lançados no caso, os compromissos da agenda e a próxima ação, do mais próximo ao mais distante.');
    return el('div', { slot: 'case-grid' }, cartaoCaso('Prazos, compromissos e ações', 'calendar-clock', null, el('ul', { slot: 'lista-linhas' }, itens),
      el('p', { class: 'peq suave', text: 'Prazo é estimativa até alguém conferir: feriado local e portaria de suspensão não entram na conta.' }),
      el('div', {}, botao('Lançar prazo', { icone: 'hourglass', on: { click: () => lancarPrazo(k) } }))));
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

