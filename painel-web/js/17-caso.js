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
      documentos: x ? `${x.documentos.faltam.length} faltando + ${x.documentos.a_organizar.length} a organizar` : `${k.documentos_pendentes?.length || 0} faltando + ${k.documento_novo || 0} novo(s)`,
      prazos: x ? `${x.prazos.filter((p) => !p.cumprido).length} prazo(s) aberto(s) + ${x.agenda.filter((e) => !e.realizado).length} compromisso(s) por vir` : 'prazo e compromisso abertos',
      contrato: 'pacote do contrato esperando a aprovação da advogada',
      linha: x ? `${x.historico.length} mudança(s) de etapa + ${x.anotacoes.length} anotação(ões)` : '',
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
  /**
   * Item 205 (LíderHub: linha de meta do contato): abaixo do nome, há quanto tempo o caso existe, a última movimentação e
   * de onde veio. O id continua em Detalhes.
   */
  function metaDoCaso(k, ct) {
    const x = k.detalhe;
    const datas = [x?.anotacoes?.[0]?.data, ...(x?.historico || []).map((h) => h.data), ...(x?.edicoes || []).map((h) => String(h.em || '').slice(0, 10)), k.parado_dias != null ? somaDias(HOJE, -(k.parado_dias || 0)) : ''].filter((d) => /^\d{4}-\d{2}-\d{2}/.test(d || '')).map((d) => d.slice(0, 10)).sort();
    const ultima = datas.at(-1);
    const origem = ct ? 'veio pelo WhatsApp' : x?.dados?.cliente?.origem && !/^preenchido$|^•/.test(x.dados.cliente.origem) ? `veio de ${x.dados.cliente.origem}` : '';
    const partes = [nomeBeneficio(k.beneficio), k.criado_em ? `aberto há ${emDias(Math.max(0, -diasAte(k.criado_em.slice(0, 10))))}` : '',
      ultima ? (ultima === HOJE ? 'movimentado hoje' : `última movimentação há ${emDias(-diasAte(ultima))}`) : '', origem].filter(Boolean);
    return el('div', { slot: 'sheet-meta', class: 'peq suave', title: [partes.slice(2).join(' · '), k.criado_em ? `Aberto em ${dataBR(k.criado_em)}` : '', ultima ? `Última movimentação em ${dataBR(ultima)} (anotação, etapa ou edição)` : '', `Fase ${k.fase === 'judicial' ? 'judicial' : 'administrativa'}`].filter(Boolean).join(' · ') },
      // Celular (item 294): a primeira linha basta (benefício · há N dias); o resto fica na dica e na tela larga.
      el('span', { slot: 'meta-curta', text: partes.slice(0, 2).join(' · ') }), partes.length > 2 ? el('span', { slot: 'meta-resto', text: ` · ${partes.slice(2).join(' · ')}` }) : null);
  }
  /** Item 206 (LíderHub: Destaques 2×2): quatro cartões, cada um leva à aba dele. */
  function destaquesDoCaso(k) {
    const ct = D.contatos.find((c) => c.caso === k.id);
    const pa = k.proxima_acao || {};
    const x = k.detalhe;
    const faltam = x ? x.documentos.faltam.length : k.documentos_pendentes?.length || 0;
    const novos = x ? x.documentos.a_organizar.length : k.documento_novo || 0;
    const ap = pendentes().find((a) => a.caso === k.id && a.tipo === 'contrato');
    const cartao = (href, ic, titulo, valor, sub, estado) => el('a', { slot: 'caso-destaque', href, 'data-estado': estado || null }, el('span', { slot: 'caso-destaque-titulo' }, icone(ic), titulo), el('strong', { text: valor }), el('span', { class: 'peq suave', text: sub }));
    const base = `#/casos/${encodeURIComponent(k.id)}`;
    return el('div', { slot: 'caso-destaques', role: 'list', 'aria-label': 'Destaques do caso' },
      cartao(`${base}/prazos`, ICONE_TIPO_ACAO[pa.tipo] || 'clock', 'Próxima ação e prazo', pa.descricao ? `${pa.descricao}` : 'Sem próxima ação',
        [pa.data ? quando(pa.data) : '', k.prazo ? `prazo ${quando(k.prazo.data)}${k.prazo.conferido ? '' : ' (estimado)'}` : ''].filter(Boolean).join(' · ') || 'Defina o próximo passo', acaoVencida(k) || k.prazo?.nivel === 'urgente' ? 'urgente' : !pa.descricao ? 'pendente' : null),
      cartao(ct ? `#/atendimento/todas/${encodeURIComponent(ct.id)}` : `${base}/linha`, 'message-circle', 'Última conversa do WhatsApp', ct ? ct.ultima || '—' : 'Sem conversa',
        ct ? (ct.ultima_entrada && ct.ultima_entrada > (ct.ultima_saida || '') ? 'a pessoa escreveu por último' : 'o escritório respondeu por último') : 'Nenhum contato ligado ao caso', ct && ct.ultima_entrada > (ct.ultima_saida || '') ? 'pendente' : null),
      cartao(`${base}/documentos`, 'files', 'Documentos que faltam', faltam ? `${faltam} faltando` : 'Nada faltando', novos ? `${novos} novo${novos > 1 ? 's' : ''} para organizar` : 'pela lista do benefício', faltam ? 'pendente' : novos ? 'novo' : null),
      cartao(`${base}/contrato`, 'signature', 'Contrato e assinatura', k.assinatura === 'assinado' ? 'Assinado' : ap ? 'Esperando aprovação' : k.contrato?.pacote_aprovado_em ? 'Pacote aprovado' : 'Sem contrato',
        k.contrato?.assinado_em ? `em ${dataBR(k.contrato.assinado_em)}` : ap ? 'a advogada aprova o pacote' : 'gerado na etapa de contratação', ap ? 'pendente' : k.assinatura === 'assinado' ? 'assinado' : null));
  }
  /**
   * Item 210: Nota do caso, fixa na coluna (LíderHub: a nota amarela da ficha do contato). Clique para escrever; Enter
   * grava, Shift+Enter quebra a linha, Esc desiste (só a nota; a ficha continua aberta, item 211).
   */
  function notaDoCaso(k) {
    const x = k.detalhe;
    const atual = x?.nota?.texto || '';
    if (MODO_API && !x) return null;
    const editando = E.notaCasoEditando === k.id;
    if (!editando) {
      return el('button', { type: 'button', slot: 'nota-do-caso', 'data-vazia': !atual || null, title: 'Nota fixa do caso: fica à vista aqui e qualquer pessoa reescreve. As anotações datadas vão para a linha do tempo.', on: { click: () => { E.notaCasoEditando = k.id; conteudo(rota()); } } },
        el('span', { slot: 'nota-do-caso-titulo' }, icone('sticky-note'), 'Nota do caso'),
        el('span', { slot: 'nota-do-caso-texto', text: atual || 'Escreva o que todos precisam saber deste caso (fica fixo aqui).' }),
        x?.nota?.por ? el('span', { class: 'peq suave', text: `${semFict(x.nota.por)}${x.nota.em ? ` · ${dataBR(x.nota.em.slice(0, 10))}` : ''}` }) : null);
    }
    const ta = el('textarea', { slot: 'nota-do-caso-campo', maxlength: 1000, rows: 4, 'aria-label': 'Nota do caso', 'data-edicao-na-linha': '' }, atual);
    const sair = () => { E.notaCasoEditando = null; conteudo(rota()); };
    const gravarNota = () => {
      if (ta.value.trim() === atual.trim()) { sair(); return; }
      E.notaCasoEditando = null;
      fazer(`adv caso nota --caso casos/${k.id} --texto "…" --por "${D.usuario?.nome || ''}"`, { acao: 'caso_nota', caso: k.id, texto: ta.value.trim() }).then(() => { if (k.detalhe) k.detalhe.nota = ta.value.trim() ? { texto: ta.value.trim(), por: D.usuario?.nome || '', em: new Date().toISOString() } : null; }).catch(() => {});
    };
    ta.addEventListener('keydown', (e) => {
      if (e.key === 'Escape') { e.preventDefault(); sair(); }
      if (e.key === 'Enter' && !e.shiftKey && !e.isComposing) { e.preventDefault(); gravarNota(); }
    });
    requestAnimationFrame(() => { ta.focus(); ta.setSelectionRange(ta.value.length, ta.value.length); });
    return el('div', { slot: 'nota-do-caso', 'data-editando': '' }, el('span', { slot: 'nota-do-caso-titulo' }, icone('sticky-note'), 'Nota do caso'), ta,
      el('div', { class: 'linha peq suave', style: 'justify-content:space-between' }, el('span', { text: 'Enter grava · Shift+Enter quebra a linha · Esc desiste' }),
        el('span', { class: 'linha', style: 'gap:4px' }, botao('Cancelar', { variante: 'fantasma', on: { click: sair } }), botao('Gravar', { variante: 'primario', escrita: true, on: { click: gravarNota } }))));
  }
  /**
   * Item 209: campo vazio da lista fechada mostra "Adicionar …" e edita na linha (caso_campos, pelo papel: contrato só a
   * advogada). Enter grava, Esc desiste (item 211).
   */
  function valorNaLinha(k, grupo, campo, valor) {
    const rot = NOMES_CAMPOS[grupo]?.[campo] || campo;
    const pode = grupo !== 'contrato' || SESSAO?.papel === 'advogada' || !MODO_API;
    const chave = `${k.id}:${grupo}.${campo}`;
    if (E.campoNaLinha === chave) {
      const inp = el('input', { 'data-edicao-na-linha': '', 'aria-label': rot, maxlength: 300, value: '', type: CAMPOS_DATA_TELA.includes(campo) ? 'date' : campo === 'email' ? 'email' : campo === 'telefone' ? 'tel' : 'text' });
      const sair = () => { E.campoNaLinha = null; conteudo(rota()); };
      const gravarCampo = () => {
        const v = inp.value.trim();
        if (!v) { sair(); return; }
        E.campoNaLinha = null;
        fazer(`adv caso ${grupo} --caso casos/${k.id} --${campo} "…" --por "${D.usuario?.nome || ''}"`, { acao: 'caso_campos', caso: k.id, grupo, valores: { [campo]: v } }).then(() => { k.detalhe = null; }).catch(() => {});
      };
      inp.addEventListener('keydown', (e) => { if (e.key === 'Escape') { e.preventDefault(); sair(); } if (e.key === 'Enter') { e.preventDefault(); gravarCampo(); } });
      inp.addEventListener('blur', () => setTimeout(() => { if (E.campoNaLinha === chave && !inp.value.trim()) sair(); }, 120));
      requestAnimationFrame(() => inp.focus());
      return el('span', { slot: 'campo-na-linha' }, inp, botao('Gravar', { variante: 'primario', soIcone: true, icone: 'check', escrita: true, on: { mousedown: (e) => e.preventDefault(), click: gravarCampo } }));
    }
    const vazio = valor == null || valor === '';
    if (!vazio) return String(valor);
    return pode && k.etapa !== 'encerrado'
      ? el('button', { type: 'button', slot: 'adicionar-na-linha', on: { click: () => { E.campoNaLinha = chave; conteudo(rota()); } } }, icone('plus'), `Adicionar ${minuscula(rot)}`)
      : el('span', { class: 'suave', text: '—' });
  }
  /** Item 221: telefone com copiar; só quem vê o número inteiro (a advogada). A equipe vê os 2 últimos dígitos, sem copiar. */
  function telefoneComCopiar(x) {
    const t = x?.dados?.cliente?.telefone || '';
    if (!t || !x.dados_completos || /^•|^preenchido$/.test(t)) return null;
    return el('button', { type: 'button', slot: 'copiar-pequeno', 'aria-label': 'Copiar o telefone', title: 'Copiar o telefone', on: { click: () => copiar(t, 'Telefone copiado.') } }, icone('copy'));
  }
  const editavelNaFolha = (k, rotulo, valor, abrir) => (k.etapa === 'encerrado' ? valor : celulaEditavel(rotulo, valor, abrir));
  function camposDoCaso(k, ct, aba) {
    const pa = k.proxima_acao || {};
    // Item 208: "Esconder vazios" guardado no navegador; a linha sem valor some (a dica diz isso).
    const esconder = E.esconderVazios ??= (() => { try { return localStorage.getItem('adv-caso-esconder-vazios') === '1'; } catch { return false; } })();
    const vazioNo = (v) => v == null || v === '' || (v instanceof Node && (v.dataset?.vazio != null || v.matches?.('[slot="adicionar-na-linha"], [data-slot="adicionar-na-linha"]')));
    const linha = (ic, rotulo, ...valor) => (esconder && valor.every(vazioNo) ? null : el('div', { slot: 'panel-row', 'data-campo-caso': rotulo }, el('dt', {}, icone(ic), rotulo), el('dd', {}, ...valor)));
    const nada = () => el('span', { class: 'suave', 'data-vazio': '', text: '—' });
    // Item 207: grupos recolhíveis (Caso, Datas, Pessoa, Detalhes); a escolha vale enquanto a página estiver aberta.
    E.gruposCasoFechados ??= new Set();
    const grupoCampos = (id, titulo, ...linhas) => {
      const itens = linhas.flat().filter(Boolean);
      if (!itens.length) return null;
      const g = el('details', { slot: 'sheet-grupo', open: !E.gruposCasoFechados.has(id) }, el('summary', { slot: 'sheet-secao-titulo' }, titulo, icone('chevron-down')), el('dl', {}, itens));
      g.addEventListener('toggle', () => { if (g.open) E.gruposCasoFechados.delete(id); else E.gruposCasoFechados.add(id); });
      return g;
    };
    const x = k.detalhe;
    const cli = x?.dados?.cliente || {};
    const PESSOA = [['telefone', 'phone'], ['email', 'mail'], ['cidade_uf', 'map-pin'], ['canal_preferido', 'message-circle'], ['origem', 'megaphone'], ['contato_confianca', 'users'], ['profissao', 'briefcase']];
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
      notaDoCaso(k),
      el('label', { slot: 'esconder-vazios', title: 'Esconde as linhas sem valor nesta coluna. Fica guardado neste navegador; desligue para ver e preencher os campos vazios.' },
        el('input', { type: 'checkbox', role: 'switch', checked: esconder, on: { change: (e) => { E.esconderVazios = e.target.checked; try { e.target.checked ? localStorage.setItem('adv-caso-esconder-vazios', '1') : localStorage.removeItem('adv-caso-esconder-vazios'); } catch {} conteudo(rota()); } } }),
        'Esconder vazios'),
      grupoCampos('caso', 'Caso',
        linha('briefcase', 'Benefício', nomeBeneficio(k.beneficio)),
        linha(k.fase === 'judicial' ? 'gavel' : 'landmark', 'Fase', k.fase === 'judicial' ? 'Judicial' : 'Administrativa'),
        linha('kanban', 'Etapa', editavelNaFolha(k, `Mudar a etapa (hoje: ${nomeEtapa(k.etapa)})`, el('span', {}, nomeEtapa(k.etapa), N.PORTOES[k.etapa] ? el('span', { class: 'peq suave', text: `\u00a0· ${N.PORTOES[k.etapa].nome}` }) : null), (b) => editarEtapaNaCelula(k, b))),
        linha('user', 'Responsável', editavelNaFolha(k, `Mudar o responsável (hoje: ${semFict(k.responsavel) || 'ninguém'})`, k.responsavel ? el('span', { class: 'linha' }, avatar(k.responsavel, { p: true }), semFict(k.responsavel)) : el('span', { class: 'suave', text: 'Sem responsável' }), (b) => editarResponsavelNaCelula(k, b))),
        k.etapa === 'encerrado' ? null : linha('clock', 'Próxima ação', editavelNaFolha(k, 'Editar a próxima ação', pa.descricao ? el('span', { 'data-estado': acaoVencida(k) ? 'urgente' : null, text: `${pa.descricao} · ${quando(pa.data)}` }) : el('span', { 'data-estado': 'pendente', text: 'Sem próxima ação' }), (b) => editarAcaoNaCelula(k, b))),
        linha('hourglass', 'Prazo', k.prazo ? el('span', { 'data-estado': k.prazo.nivel === 'urgente' ? 'urgente' : null, text: `${quando(k.prazo.data)}${k.prazo.conferido ? '' : ' (estimado)'}` }) : nada()),
        k.etapa === 'encerrado' ? null : linha('calendar-clock', 'Na etapa', el('span', { 'data-estado': acimaDaMeta(k) ? 'pendente' : null, text: `${emDias(k.parado_dias || 0)}${k.meta != null ? ` · meta ${emDias(k.meta)}` : ''}` })),
        k.agenda ? linha('calendar', 'Compromisso', `${k.agenda.tipo} ${quando(k.agenda.data)}`) : null,
        linha('signature', 'Contrato', k.assinatura === 'assinado' ? 'Assinado' : k.assinatura ? String(k.assinatura) : nada()),
        // Honorários estimados (item 44): do cálculo de atrasados gravado no caso; sem cálculo, diz como fazer.
        linha('scale', 'Honorários', k.honorarios ? el('span', { title: `Atrasados corrigidos: ${reais(k.honorarios.corrigido || 0)} · ${k.honorarios.requisicao}`, text: `${reais(k.honorarios.valor)} (${k.honorarios.percentual ?? '?'}%)` }) : el('span', { class: 'suave', title: 'adv atrasados --caso … --gravar', text: 'sem estimativa' })),
        k.documento_novo ? linha('file-plus', 'Documentos', el('span', { 'data-estado': 'novo', text: `${k.documento_novo} novo${k.documento_novo > 1 ? 's' : ''}` })) : null,
      ),
      // Item 193 (LíderHub: seções FUNIL · DATAS · MOTIVO DA PERDA com título em caixa alta; rodapé com o estado).
      grupoCampos('datas', 'Datas',
        linha('calendar-days', 'Criado', k.criado_em ? dataBR(k.criado_em) : nada()),
        k.etapa !== 'encerrado' ? linha('calendar-clock', 'Na etapa desde', k.parado_dias != null ? dataBR(somaDias(HOJE, -(k.parado_dias || 0))) : '—') : null,
        k.contrato?.assinado_em ? linha('signature', 'Assinado', dataBR(k.contrato.assinado_em)) : null,
        k.encerrado_em ? linha('circle-check', 'Encerrado', dataBR(k.encerrado_em)) : null),
      // Pessoa: os campos de contato do cadastro (lista fechada); a equipe vê "preenchido" ou os 2 últimos dígitos.
      x?.dados ? grupoCampos('pessoa', 'Pessoa', PESSOA.map(([c, ic]) => linha(ic, NOMES_CAMPOS.cliente[c], valorNaLinha(k, 'cliente', c, cli[c]), c === 'telefone' ? telefoneComCopiar(x) : null))) : null,
      k.desfecho ? [el('h3', { slot: 'sheet-secao-titulo', text: 'Desfecho' }),
        el('div', { slot: 'sheet-desfecho' },
          selo(N.DESFECHOS?.[k.desfecho.resultado]?.nome || k.desfecho.resultado, { favoravel: 'assinado', desfavoravel: 'urgente', parcial: 'novo' }[tipoDesfecho(k)] || null, 'scale'),
          k.desfecho.nota ? el('blockquote', { text: `“${k.desfecho.nota}”` }) : el('p', { class: 'peq suave', text: 'Sem a nota que explica o desfecho (adv caso desfecho --nota).' }),
          el('p', { class: 'peq suave', text: [k.desfecho.em ? dataBR(k.desfecho.em) : '', k.desfecho.por ? semFict(k.desfecho.por) : '', Number.isFinite(k.desfecho.valor) ? `${reais(k.desfecho.valor)} recuperados` : ''].filter(Boolean).join(' · ') }))] : null,
      el('footer', { slot: 'sheet-pe-estado' },
        el('span', { class: 'peq suave', text: k.etapa === 'encerrado' ? `Caso encerrado${k.encerrado_em ? ` em ${dataBR(k.encerrado_em)}` : ''}.` : `Em andamento: ${nomeEtapa(k.etapa)}${acimaDaMeta(k) ? ', acima da meta da etapa' : ''}.` }),
        k.etapa === 'encerrado' ? botao('Reabrir caso', { escrita: true, icone: 'rotate-ccw', on: { click: () => moverCaso(k) } }) : botao('Registrar desfecho e encerrar…', { escrita: true, icone: 'scale', on: { click: () => registrarDesfechoModal(k) } })),
      // Detalhes (LíderHub: ID com copiar e criada em, no pé dos painéis laterais).
      el('details', { slot: 'sheet-detalhes', 'aria-label': 'Detalhes', open: !E.gruposCasoFechados.has('detalhes'), on: { toggle: (e) => { if (e.currentTarget.open) E.gruposCasoFechados.delete('detalhes'); else E.gruposCasoFechados.add('detalhes'); } } }, el('summary', { slot: 'sheet-secao-titulo' }, 'Detalhes', icone('chevron-down')),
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
    return [destaquesDoCaso(k), conversasDoCaso(k), el('div', { slot: 'case-grid' }, principal, ...conferenciaErro, prazoSeparado, ...conferenciaAviso, resumoRecolhivel(k))];
  }

  /**
   * Itens 214 e 215 (LíderHub: aba Atendimentos do contato, faixa de números e filtros): as conversas do WhatsApp deste
   * caso (o contato ligado e os do mesmo telefone). Com mais de uma, filtros por fase e período.
   */
  function conversasDoCaso(k) {
    const todas = D.contatos.filter((c) => c.caso === k.id || c.casos?.includes(k.id));
    if (!todas.length) return null;
    const f = E.convCaso?.caso === k.id ? E.convCaso : { caso: k.id, fase: '', dias: 0 };
    const lista = todas.filter((c) => (!f.fase || c.fase === f.fase) && (!f.dias || (c.ultima_em && Date.parse(c.ultima_em) >= Date.now() - f.dias * DIA_MS)));
    const notas = lista.flatMap((c) => (c.avaliacoes || []).map((a) => a.nota)).filter(Number.isFinite);
    const ultResp = lista.map((c) => c.ultima_saida).filter(Boolean).sort().at(-1);
    const resolvidas = lista.reduce((n, c) => n + (c.resolucoes?.length || 0), 0);
    const numero = (v, t, dicaTxt) => el('div', { slot: 'faixa-numero', title: dicaTxt }, el('strong', { text: v }), el('span', { class: 'peq suave', text: t }));
    const mudar = (campo, v) => { E.convCaso = { ...f, [campo]: v }; conteudo(rota()); };
    const fases = [...new Set(todas.map((c) => c.fase).filter(Boolean))];
    return el('section', { slot: 'conversas-do-caso', 'aria-label': 'Conversas deste caso' },
      el('div', { slot: 'card-titulo' }, icone('message-circle'), el('h2', { text: 'Conversas deste caso' })),
      todas.length > 1 ? el('div', { slot: 'filter-pills', role: 'group', 'aria-label': 'Filtrar as conversas' },
        el('select', { slot: 'select', 'data-tamanho': 'p', 'aria-label': 'Fase do atendimento', on: { change: (e) => mudar('fase', e.target.value) } }, [['', 'Todas as fases'], ...fases.map((x) => [x, N.FASES_WA?.[x]?.nome || N.FASES_WA?.[x] || x])].map(([v, t]) => el('option', { value: v, text: t, selected: f.fase === v }))),
        el('select', { slot: 'select', 'data-tamanho': 'p', 'aria-label': 'Período', on: { change: (e) => mudar('dias', Number(e.target.value)) } }, [[0, 'Qualquer data'], [7, 'Últimos 7 dias'], [30, 'Últimos 30 dias'], [90, 'Últimos 90 dias']].map(([v, t]) => el('option', { value: String(v), text: t, selected: f.dias === v })))) : null,
      el('div', { slot: 'faixa-numeros' },
        numero(String(lista.length), lista.length === 1 ? 'conversa' : 'conversas', 'Contatos do WhatsApp ligados a este caso (o do caso e os do mesmo telefone), dentro do filtro'),
        numero(ultResp ? quandoFoi(ultResp) : '—', 'última resposta da equipe', 'Quando o escritório respondeu por último (equipe ou assistente)'),
        numero(notas.length ? (notas.reduce((a, b) => a + b, 0) / notas.length).toLocaleString('pt-BR', { maximumFractionDigits: 1 }) : '—', notas.length ? `avaliação média (${notas.length} nota${notas.length > 1 ? 's' : ''})` : 'sem avaliação', 'Média das notas de 1 a 5 que a pessoa deu ao encerrar'),
        numero(String(resolvidas), resolvidas === 1 ? 'atendimento resolvido' : 'atendimentos resolvidos', 'Quantas vezes a conversa foi resolvida (cada resolução conta uma)')),
      el('ul', { slot: 'lista-linhas' }, lista.map((c) => el('li', {}, icone('message-circle'), el('div', { style: 'flex:1;min-width:0' }, el('div', { text: semFict(c.nome) }), el('div', { class: 'peq suave', text: [N.FASES_WA?.[c.fase]?.nome || N.FASES_WA?.[c.fase] || c.fase, c.ultima].filter(Boolean).join(' · ') })),
        el('a', { slot: 'button', 'data-variante': 'fantasma', href: `#/atendimento/todas/${encodeURIComponent(c.id)}` }, 'Abrir a conversa')))));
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

  /** URL do documento no servidor (nunca o caminho do disco): o servidor confere que o arquivo é da pasta do caso. */
  const urlDocumento = (k, arquivo, baixar = false) => `/api/caso/documento?caso=${encodeURIComponent(k.id)}&arquivo=${encodeURIComponent(String(arquivo).startsWith('documentos/') ? arquivo : `documentos/${arquivo}`)}${baixar ? '&baixar=1' : ''}`;
  /**
   * Item 219 (LíderHub abria a URL crua do armazenamento): o documento abre num visor dentro do painel (imagem e PDF),
   * com [Baixar] e [Voltar]. Outro tipo: só baixar. Com a privacidade ligada, a imagem vem borrada até revelar.
   */
  function abrirVisor(k, doc) {
    const nome = String(doc.titulo || doc.arquivo).split('/').pop();
    const url = urlDocumento(k, doc.arquivo);
    const img = /\.(png|jpe?g|webp|gif)$/i.test(doc.arquivo || '');
    const pdf = /\.pdf$/i.test(doc.arquivo || '');
    const chave = `${k.id}:${doc.arquivo}`;
    const corpo = !MODO_API ? el('p', { class: 'suave', text: 'Protótipo: no servidor, o documento abre aqui.' })
      : img ? el('img', { slot: 'visor-img', src: url, alt: nome, 'data-borrado': (E.lgpdBorrar && !E.reveladosDoc.has(chave)) || null })
        : pdf ? el('iframe', { slot: 'visor-pdf', src: url, title: nome })
          : el('p', { class: 'suave', text: 'Sem prévia para este tipo de arquivo: baixe para abrir.' });
    const d = el('dialog', { slot: 'visor', 'aria-label': `Documento: ${nome}` },
      el('header', { slot: 'visor-topo' }, botao('Voltar', { variante: 'fantasma', icone: 'arrow-left', on: { click: () => d.close() } }), el('strong', { text: nome }), el('span', { class: 'espaco' }),
        img && E.lgpdBorrar ? botao('Revelar', { variante: 'contorno', icone: 'eye', on: { click: (e) => { E.reveladosDoc.add(chave); corpo.removeAttribute('data-borrado'); e.currentTarget.remove(); } } }) : null,
        MODO_API ? el('a', { slot: 'button', 'data-variante': 'contorno', href: urlDocumento(k, doc.arquivo, true), download: nome }, icone('download'), 'Baixar') : null),
      el('div', { slot: 'visor-corpo' }, corpo));
    d.addEventListener('close', () => d.remove());
    (document.querySelector('dialog[data-slot="sheet"][open]') || document.body).append(d);
    d.showModal();
  }
  /** Item 216: tipo do documento previdenciário, pelo nome que o organizador deu (ou o do arquivo). */
  const TIPOS_DOC = [['identidade', 'Identidade', /\b(rg|cpf|cnh|identidade|certid[aã]o|nascimento|casamento)\b/i], ['cnis', 'CNIS', /\bcnis\b/i], ['ctps', 'CTPS', /\b(ctps|carteira de trabalho)\b/i], ['ppp', 'PPP', /\b(ppp|ltcat|perfil profissiogr)/i],
    ['laudos', 'Laudos', /\b(laudo|atestado|exame|receita|relat[oó]rio m[eé]dico|prontu[aá]rio|cid)\b/i], ['comprovantes', 'Comprovantes', /\b(comprovante|resid[eê]ncia|renda|extrato|conta de|holerite|contracheque)\b/i]];
  const tipoDoc = (t) => TIPOS_DOC.find(([, , re]) => re.test(`${t.titulo || ''} ${t.nome || ''} ${String(t.arquivo || '').replace(/[_-]/g, ' ')}`))?.[0] || 'outros';
  function documentosReais(k, x) {
    const d = x.documentos;
    const todosSemFiltro = [...d.a_organizar.map((a) => ({ ...a, novo: true, titulo: a.arquivo.split('/').pop() })), ...d.organizados.map((o) => ({ ...o, titulo: o.nome }))];
    // Item 216: chips pelo tipo, com contagem, e "Falta organizar"; o total é a soma das partes (item 220).
    const filtroDoc = E.docTipo?.caso === k.id ? E.docTipo.tipo : '';
    const conta = (tp) => todosSemFiltro.filter((t) => (tp === 'novos' ? t.novo : !t.novo && tipoDoc(t) === tp)).length;
    const todos = filtroDoc ? todosSemFiltro.filter((t) => (filtroDoc === 'novos' ? t.novo : !t.novo && tipoDoc(t) === filtroDoc)) : todosSemFiltro;
    const chipDoc = (v, t, n, dicaTxt) => el('button', { type: 'button', slot: 'filter-pill', 'aria-pressed': String(filtroDoc === v), title: dicaTxt, on: { click: () => { E.docTipo = { caso: k.id, tipo: v }; conteudo(rota()); } } }, t, ' ', contagem(n, v === 'novos' && n ? 'novo' : null));
    const chips = todosSemFiltro.length ? el('div', { slot: 'filter-pills', role: 'group', 'aria-label': 'Tipo de documento' },
      chipDoc('', 'Todos', todosSemFiltro.length, `Todos os ${todosSemFiltro.length} arquivos da pasta: ${d.organizados.length} organizado${d.organizados.length === 1 ? '' : 's'} + ${d.a_organizar.length} a organizar`),
      [...TIPOS_DOC.map(([v, t]) => [v, t]), ['outros', 'Outros']].map(([v, t]) => [v, t, conta(v)]).filter(([, , n]) => n).map(([v, t, n]) => chipDoc(v, t, n, `Documentos organizados que parecem ${t.toLowerCase()} (pelo nome)`)),
      conta('novos') ? chipDoc('novos', 'Falta organizar', conta('novos'), 'Chegaram e ainda não foram classificados pelo organizador') : null,
      el('span', { class: 'espaco' }),
      el('div', { slot: 'toggle-group', role: 'group', 'aria-label': 'Ver como' }, [['lista', 'Lista', 'list'], ['grade', 'Grade', 'layout-grid']].map(([v, t, ic]) =>
        el('button', { type: 'button', 'aria-pressed': String((E.docVisao || 'lista') === v), 'aria-label': t, title: t, on: { click: () => { E.docVisao = v; conteudo(rota()); } } }, icone(ic))))) : null;
    const sel = todos.find((t) => t.arquivo === E.docSel) || null;
    const escolher = (t) => { E.docSel = t.arquivo === E.docSel ? null : t.arquivo; conteudo(rota()); };
    const item = (t, ic, sub, seloFim) => el('li', { 'data-selecionado': sel?.arquivo === t.arquivo || null },
      el('button', { type: 'button', 'aria-pressed': String(sel?.arquivo === t.arquivo), style: 'display:flex;align-items:center;gap:10px;width:100%;text-align:left',
        on: { click: () => escolher(t) } }, icone(ic), el('div', { style: 'flex:1;min-width:0' }, el('div', { text: t.titulo }), el('div', { class: 'peq suave', text: sub })), seloFim));
    // Item 217: grade de miniaturas (a imagem; PDF e outros com o ícone, sem ler o conteúdo).
    const ladrilho = (t) => {
      const ehImgT = /\.(png|jpe?g|webp|gif)$/i.test(t.arquivo || '');
      const chaveT = `${k.id}:${t.arquivo}`;
      return el('li', {}, el('button', { type: 'button', slot: 'doc-ladrilho', 'aria-pressed': String(sel?.arquivo === t.arquivo), title: t.titulo, on: { click: () => escolher(t), dblclick: () => abrirVisor(k, t) } },
        el('span', { slot: 'doc-ladrilho-previa' }, ehImgT && MODO_API ? el('img', { src: urlDocumento(k, t.arquivo), alt: '', loading: 'lazy', 'data-borrado': (E.lgpdBorrar && !E.reveladosDoc.has(chaveT)) || null }) : icone(/\.pdf$/i.test(t.arquivo || '') ? 'file-text' : 'file')),
        el('span', { slot: 'doc-ladrilho-nome', text: t.titulo }), t.novo ? selo('Novo', 'novo') : !t.legivel && t.legivel !== undefined ? selo('Ilegível', 'urgente') : null));
    };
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
    // Item 218: o vazio diz de onde os documentos chegam e como pedir o que falta.
    const vazioDocs = el('div', { slot: 'doc-vazio' }, el('p', { text: 'Nenhum documento ainda.' }),
      el('p', { class: 'peq suave', text: 'O que o cliente manda pelo WhatsApp cai em “A organizar” (Documentos › A organizar) e, organizado, aparece aqui. Para pedir o que falta, veja a lista “Faltam” ao lado: o pedido sai pela conversa do cliente.' }),
      D.contatos.find((c) => c.caso === k.id) ? el('a', { slot: 'button', 'data-variante': 'contorno', href: `#/atendimento/todas/${encodeURIComponent(D.contatos.find((c) => c.caso === k.id).id)}` }, icone('message-circle'), 'Abrir a conversa') : null);
    return el('div', { slot: 'case-grid' },
      cartaoCaso('Na pasta do caso', 'folder-open', d.a_organizar.length ? 'novo' : null, chips,
        !todosSemFiltro.length ? vazioDocs : !todos.length ? el('p', { class: 'suave', text: 'Nenhum documento deste tipo.' })
          : (E.docVisao || 'lista') === 'grade' ? el('ul', { slot: 'doc-grade' }, todos.map(ladrilho)) : el('ul', { slot: 'lista-linhas' }, linhas),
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
      botao('Abrir', { variante: 'contorno', icone: 'eye', on: { click: () => abrirVisor(k, doc) } }),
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
  /**
   * Item 212 (LíderHub: compositor da aba Atividades): no topo de Prazos e agenda, escrever e escolher o que é — anotação,
   * próxima ação (com tipo e data) ou compromisso (tipo, data e hora). Prazo processual continua pelo diálogo, com a
   * conferência. Esc limpa só o compositor (item 211).
   */
  function compositorDoCaso(k) {
    if (k.etapa === 'encerrado') return null;
    const st = E.compCaso?.caso === k.id ? E.compCaso : (E.compCaso = { caso: k.id, tipo: 'anotacao', tipoAcao: '', tipoAg: 'atendimento', data: somaDias(HOJE, 1), hora: '' });
    const texto = el('textarea', { slot: 'compositor-caso-texto', rows: 2, maxlength: 500, 'data-edicao-na-linha': '', 'aria-label': 'O que registrar no caso',
      placeholder: st.tipo === 'anotacao' ? 'Anote o que aconteceu (vai para a linha do tempo)' : st.tipo === 'acao' ? 'Próxima ação: verbo e objeto, ex.: Ligar para a cliente' : 'Detalhe do compromisso (opcional), ex.: levar laudos' });
    texto.value = st.texto || '';
    texto.addEventListener('input', () => { st.texto = texto.value; atualizarPe(); });
    const dia = el('input', { type: 'date', 'aria-label': 'Data', value: st.data, min: HOJE, on: { change: (e) => { st.data = e.target.value; atualizarPe(); } } });
    const hora = el('input', { type: 'time', 'aria-label': 'Hora (vazia = dia inteiro)', value: st.hora, on: { change: (e) => { st.hora = e.target.value; } } });
    const tipos = el('div', { slot: 'toggle-group', role: 'radiogroup', 'aria-label': 'O que é' }, [['anotacao', 'Anotação', 'sticky-note'], ['acao', 'Próxima ação', 'clock'], ['compromisso', 'Compromisso', 'calendar']].map(([v, t, ic]) =>
      el('button', { type: 'button', role: 'radio', 'aria-checked': String(st.tipo === v), on: { click: () => { st.tipo = v; conteudo(rota()); } } }, icone(ic), t)));
    const extra = st.tipo === 'acao'
      ? [el('select', { slot: 'select', 'data-tamanho': 'p', 'aria-label': 'Tipo da ação', on: { change: (e) => { st.tipoAcao = e.target.value; } } }, [['', 'Tipo (opcional)'], ...Object.entries(N.TIPOS_ACAO || {})].map(([v, t]) => el('option', { value: v, text: t, selected: st.tipoAcao === v }))), dia]
      : st.tipo === 'compromisso'
        ? [el('select', { slot: 'select', 'data-tamanho': 'p', 'aria-label': 'Tipo de compromisso', on: { change: (e) => { st.tipoAg = e.target.value; } } }, Object.entries(N.COMPROMISSOS || {}).map(([v, t]) => el('option', { value: v, text: t, selected: st.tipoAg === v }))), dia, hora]
        : [];
    const enviar = botao(st.tipo === 'anotacao' ? 'Anotar' : st.tipo === 'acao' ? 'Marcar a ação' : 'Agendar', { variante: 'primario', escrita: true, icone: 'check', on: { click: () => {
      const t = texto.value.trim();
      const limpar = () => { E.compCaso = null; k.detalhe = null; };
      if (st.tipo === 'anotacao') { if (!t) { texto.focus(); return; } fazer(`adv caso anotar --caso casos/${k.id} --texto "…"`, { acao: 'anotar', casos: [k.id], texto: t }).then(limpar).catch(() => {}); return; }
      if (!st.data) { dia.focus(); return; }
      if (st.tipo === 'acao') { if (!t) { texto.focus(); return; } fazer(`adv caso proxima --caso casos/${k.id} --descricao "${t}" --data ${st.data}${st.tipoAcao ? ` --tipo ${st.tipoAcao}` : ''}`, { acao: 'remarcar', casos: [k.id], data: st.data, descricao: t, ...(st.tipoAcao ? { tipo: st.tipoAcao } : {}) }).then(limpar).catch(() => {}); return; }
      fazer(`adv agenda add --caso casos/${k.id} --tipo ${st.tipoAg} --data ${st.data}${st.hora ? ` --hora ${st.hora}` : ''}`, { acao: 'agenda_novo', caso: k.id, tipo: st.tipoAg, data: st.data, ...(st.hora ? { hora: st.hora } : {}), ...(t ? { descricao: t } : {}) }).then(limpar).catch(() => {});
    } } });
    const pe = el('span', { class: 'peq suave' });
    function atualizarPe() { pe.textContent = st.tipo === 'anotacao' ? `${texto.value.length}/500 · fica na linha do tempo com o seu nome` : st.data ? `para ${dataRelativa(st.data)} (${dataBR(st.data)})` : 'escolha a data'; }
    atualizarPe();
    texto.addEventListener('keydown', (e) => { if (e.key === 'Escape' && texto.value) { e.preventDefault(); texto.value = ''; st.texto = ''; atualizarPe(); } if (e.key === 'Enter' && (e.ctrlKey || e.metaKey)) { e.preventDefault(); enviar.click(); } });
    return el('section', { slot: 'compositor-caso', 'aria-label': 'Registrar no caso' }, tipos, texto,
      el('div', { slot: 'compositor-caso-pe' }, ...extra, pe, el('span', { class: 'espaco' }),
        botao('Lançar prazo…', { variante: 'fantasma', icone: 'hourglass', on: { click: () => lancarPrazo(k) } }), enviar));
  }
  function prazosReais(k, x) {
    const prazos = x.prazos.filter((p) => !p.cumprido).sort((a, b) => a.vencimento.localeCompare(b.vencimento));
    const agenda = x.agenda.filter((e) => !e.realizado).sort((a, b) => `${a.data}${a.hora}`.localeCompare(`${b.data}${b.hora}`));
    const itens = [
      ...prazos.map((p) => el('li', {}, icone('hourglass'), el('div', {}, el('div', { text: p.descricao }), el('div', { class: 'peq suave', text: [`fatal ${dataBR(p.vencimento)}`, p.interno ? `interno ${dataBR(p.interno)}` : '', p.conferido ? 'conferido' : 'estimado, sem conferência', p.origem].filter(Boolean).join(' · ') })),
        selo(quando(p.vencimento), diasAte(p.vencimento) <= 3 ? 'urgente' : null), acoesDoItem(k, p.item, () => editarPrazo(k, p)))),
      ...agenda.map((e) => el('li', {}, icone('calendar'), el('div', {}, el('div', { text: e.tipo + (e.a_confirmar ? ' (a confirmar)' : '') }), el('div', { class: 'peq suave', text: [dataBR(e.data), e.hora, e.local].filter(Boolean).join(' · ') })), selo(quando(e.data)), acoesDoItem(k, e.item, () => editarCompromisso(k, e)))),
    ];
    if (k.proxima_acao?.descricao) itens.push(el('li', {}, icone(ICONE_TIPO_ACAO[k.proxima_acao.tipo] || 'clock'), el('div', {}, el('div', { text: `Próxima ação${k.proxima_acao.tipo ? ` (${(N.TIPOS_ACAO || {})[k.proxima_acao.tipo]})` : ''}: ${k.proxima_acao.descricao}` }), el('div', { class: 'peq suave', text: semFict(k.proxima_acao.responsavel) })), selo(quando(k.proxima_acao.data), acaoVencida(k) ? 'urgente' : null)));
    const cumpridos = x.prazos.filter((p) => p.cumprido).length;
    if (!itens.length) return [compositorDoCaso(k), vazio(cumpridos ? `Nenhum prazo aberto (${cumpridos} cumprido${cumpridos > 1 ? 's' : ''}).` : 'Nenhum prazo nem compromisso neste caso.', botao('Lançar prazo', { variante: 'primario', icone: 'hourglass', on: { click: () => lancarPrazo(k) } }), 'os prazos lançados no caso, os compromissos da agenda e a próxima ação, do mais próximo ao mais distante.')];
    return [compositorDoCaso(k), el('div', { slot: 'case-grid' }, cartaoCaso('Prazos, compromissos e ações', 'calendar-clock', null, el('ul', { slot: 'lista-linhas' }, itens),
      el('p', { class: 'peq suave', text: `Prazo é estimativa até alguém conferir: feriado local e portaria de suspensão não entram na conta.${cumpridos ? ` ${cumpridos} prazo${cumpridos > 1 ? 's' : ''} já cumprido${cumpridos > 1 ? 's' : ''}.` : ''}` })))];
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
    const data = el('input', { type: 'date', 'aria-label': 'Data', value: HOJE });
    dialogoComando({ titulo: 'Gerar o pacote de contratação', descricao: `${semFict(k.apelido)}: contrato, procuração do INSS, hipossuficiência e termo LGPD${k.fase === 'judicial' ? ', e a procuração judicial' : ''}.`,
      campos: [el('label', { slot: 'checkbox-rotulo' }, jud, 'Incluir a procuração judicial'), campo('Data do pacote', data)],
      montar: () => ['adv peca contratacao', `--caso casos/${k.id}`, jud.checked ? '--judicial' : '', data.value && data.value !== HOJE ? `--data ${data.value}` : ''].filter(Boolean).join(' '),
      aviso: 'Depois, o pacote aparece nas Aprovações para a advogada ler e aprovar. Lacunas ficam marcadas.',
      rodar: { rotulo: 'Gerar o pacote', icone: 'file-plus', pedido: () => ({ acao: 'contratacao_gerar', caso: k.id, ...(jud.checked ? { judicial: true } : {}), ...(data.value && data.value !== HOJE ? { data: data.value } : {}) }) } });
  }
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
    if (k.proxima_acao?.descricao) itens.push(el('li', {}, icone(ICONE_TIPO_ACAO[k.proxima_acao.tipo] || 'clock'), el('div', {}, el('div', { text: `Próxima ação${k.proxima_acao.tipo ? ` (${(N.TIPOS_ACAO || {})[k.proxima_acao.tipo]})` : ''}: ${k.proxima_acao.descricao}` }), el('div', { class: 'peq suave', text: semFict(k.proxima_acao.responsavel) })), selo(quando(k.proxima_acao.data), acaoVencida(k) ? 'urgente' : null)));
    if (!itens.length) return [compositorDoCaso(k), vazio('Nenhum prazo nem compromisso neste caso.', pedirALia(`Quais prazos, compromissos e próxima ação o caso @${semFict(k.apelido).replace(/\s+/g, '-')} deveria ter agora?`, el('div', { class: 'linha' }, botao('Lançar prazo', { variante: 'contorno', icone: 'hourglass', on: { click: () => lancarPrazo(k) } }), botao('Remarcar ação', { escrita: true, icone: 'calendar', on: { click: () => remarcar([k]) } }))), 'os prazos lançados no caso, os compromissos da agenda e a próxima ação, do mais próximo ao mais distante.')];
    return [compositorDoCaso(k), el('div', { slot: 'case-grid' }, cartaoCaso('Prazos, compromissos e ações', 'calendar-clock', null, el('ul', { slot: 'lista-linhas' }, itens),
      el('p', { class: 'peq suave', text: 'Prazo é estimativa até alguém conferir: feriado local e portaria de suspensão não entram na conta.' })))];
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

