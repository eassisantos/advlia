  // ---------- T3: caso ----------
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
        metaDoCaso(k, ct)),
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
    // Item 220: cada contagem diz o que conta (a soma das partes, na dica).
    const dicaN = {
      documentos: x ? `${x.documentos.faltam.length} faltando + ${x.documentos.a_organizar.length} a organizar` : `${k.documentos_pendentes?.length || 0} faltando + ${plural(k.documento_novo || 0, 'novo')}`,
      prazos: x ? `${plural(x.prazos.filter((p) => !p.cumprido).length, 'prazo aberto', 'prazos abertos')} + ${plural(x.agenda.filter((e) => !e.realizado).length, 'compromisso')} por vir` : 'prazo e compromisso abertos',
      contrato: 'pacote do contrato esperando a aprovação da advogada',
      linha: x ? `${plural(x.historico.length, 'mudança')} de etapa + ${plural(x.anotacoes.length, 'anotação', 'anotações')}` : '',
    };
    const abaBotao = ([a, t]) => el('button', { type: 'button', role: 'tab', 'aria-selected': String(a === aba), id: `aba-${a}`, 'aria-controls': 'painel-aba', title: n[a] ? `${t}: ${dicaN[a]}` : null, on: { click: () => ir(`casos/${encodeURIComponent(k.id)}/${a}`) } }, t, n[a] ? el('span', {}, ' ', contagem(n[a], a === 'contrato' ? 'pendente' : null), el('span', { class: 'sr', text: ` (${dicaN[a]})` })) : null);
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
    // Item 211: Esc num campo, na nota ou num seletor aberto fecha só aquilo (o editor marca o evento); o segundo Esc fecha a ficha.
    d.addEventListener('keydown', (e) => { if (e.key === 'Escape' && (e.defaultPrevented || e.target.closest?.('[data-edicao-na-linha], [data-slot="menu-popover"]'))) { e.preventDefault(); d._escInterno = true; } }, true);
    d.addEventListener('cancel', (e) => { e.preventDefault(); if (d._escInterno) { d._escInterno = false; return; } fechar(); });
    d._foco = titulo;
    return d;
  }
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
  function fecharPedido(k, p, estado) {
    fazer(`adv caso pedido --caso casos/${k.id || k} --id ${p.id} --${estado === 'feito' ? 'feito' : 'cancelar'} --por "${D.usuario?.nome || ''}"`, { acao: 'pedido_fechar', caso: k.id || k, id: p.id, estado })
      .then(() => { if (k.detalhe) k.detalhe = null; }).catch(() => {});
  }
  const comDica = (no, texto) => el('span', { class: 'com-dica' }, no, dica(texto));
  const seloExec0 = (x, explicar = false) => { const [t, e, i] = EST_EXEC[x.estado] || [x.estado, null, null]; return explicar && DICA_EXEC[x.estado] ? comDica(selo(t, e, i), DICA_EXEC[x.estado]) : selo(t, e, i); };
  // Lote C: a execução automática leva o selo "Automática" ao lado do estado.
  const seloExec = (x, explicar = false) => (x.automatico ? el('span', { class: 'linha', style: 'gap:6px' }, seloExec0(x, explicar), comDica(selo('Automática', null, 'bot'), 'Rodou sozinha, pelas automações (Gestão › Automações). Conta no teto de gasto do dia.')) : seloExec0(x, explicar));
  // Item 170: o que roda no modelo maior (opus) gasta mais por pedido.
  const SELO_CREDITOS = () => comDica(selo('Usa mais créditos', 'pendente', 'coins'), 'Roda no modelo maior (opus), o de julgamento jurídico: custa mais por pedido. O limite de gasto por pedido vale do mesmo jeito.');
  const usaOpus = (agente) => EXECUTOR?.modelos?.[String(agente || '').replace(/^adv:/, '')] === 'opus';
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
        resumo.replaceChildren(...(r.erro ? [el('p', { 'data-estado': 'urgente', text: r.erro })] : []), ...(r.estado === 'concluida' && r.resumo ? [el('div', { slot: 'exec-final' }, el('strong', { text: 'Resumo da equipe' }), markdownLia(r.resumo))] : []));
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
          el('div', { class: 'peq suave', text: `${semFict(x.por)} · ${dt(x.criada_em)}${x.custo_usd != null ? ` · ${usd(x.custo_usd)}` : ''}${x.caminho ? ` · ${nomeCaminho(x.caminho)}` : ''}${x.erro ? ` · ${x.erro}` : ''}` })),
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
