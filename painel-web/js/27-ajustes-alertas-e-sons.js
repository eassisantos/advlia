  const chaveAlertas = () => `adv-alertas:${D.usuario?.login || semFict(D.usuario?.nome) || 'demo'}`;
  function lerAlertas() {
    const padrao = { volume: 0.6, eventos: Object.fromEntries(EVENTOS_ALERTA.map((e) => [e.id, { som: e.som, tela: true }])) };
    try { const v = JSON.parse(localStorage.getItem(chaveAlertas()) || 'null'); if (!v) return padrao; return { volume: Number(v.volume) >= 0 ? Math.min(1, Number(v.volume)) : padrao.volume, eventos: { ...padrao.eventos, ...(v.eventos || {}) } }; } catch { return padrao; }
  }
  let audio = null;
  function tocar(som, volume) {
    const s = SONS[som];
    if (!s || !s.notas.length) return;
    try {
      audio ||= new (window.AudioContext || window.webkitAudioContext)();
      if (audio.state === 'suspended') audio.resume();
      const t0 = audio.currentTime + 0.02;
      for (const [f, ini, dur, forma] of s.notas) {
        const o = audio.createOscillator(); const g = audio.createGain();
        o.type = forma; o.frequency.value = f;
        g.gain.setValueAtTime(0.0001, t0 + ini); g.gain.exponentialRampToValueAtTime(Math.max(0.001, 0.25 * volume), t0 + ini + 0.01); g.gain.exponentialRampToValueAtTime(0.0001, t0 + ini + dur);
        o.connect(g).connect(audio.destination); o.start(t0 + ini); o.stop(t0 + ini + dur + 0.05);
      }
    } catch { /* navegador sem áudio */ }
  }
  /** Chaves de cada evento no estado atual; o que for novo entre duas leituras dispara o alerta. */
  function chavesDeEventos() {
    const k = {
      prazo: D.casos.filter((c) => c.prazo?.nivel === 'urgente').map((c) => `${c.id}|${c.prazo.data}|${c.prazo.descricao}`),
      intimacao: (D.intimacoes?.avisos || []).map((a) => `${a.em}|${a.caso || ''}|${a.texto}`),
      pessoa: D.contatos.filter((c) => c.estado === 'pessoa').map((c) => c.id),
      aprovacao: pendentes().map((a) => a.id),
      documento: D.casos.filter((c) => c.documento_novo).map((c) => `${c.id}|${c.documento_novo}`),
      pedido: (D.pedidos || []).filter((p) => p.pessoa && semFict(p.pessoa) === semFict(D.usuario?.nome)).map((p) => `${p.caso}|${p.id}`),
      automacao: D.config?.automacoes?.pausado ? [`${D.config.automacoes.pausado.dia}|${D.config.automacoes.pausado.motivo}`] : [],
    };
    return Object.fromEntries(Object.entries(k).map(([id, l]) => [id, new Set(l)]));
  }
  let chavesAnteriores = null;
  /** Depois de cada leitura: compara com a anterior e, se os alertas estão ligados, toca o som do evento mais importante. */
  function conferirAlertas() {
    const agora = chavesDeEventos();
    const antes = chavesAnteriores;
    chavesAnteriores = agora;
    if (!antes) return;
    const cfg = lerAlertas();
    const eventos = EVENTOS_ALERTA.filter((ev) => !(ev.soAdvogada && SESSAO && SESSAO.papel !== 'advogada'));
    const chegaram = eventos.flatMap((ev) => [...agora[ev.id]].filter((x) => !antes[ev.id].has(x)).map((x) => [ev, x]));
    if (!chegaram.length) return;
    const ref = (ev, x) => ({ prazo: { caso: x.split('|')[0] }, intimacao: { caso: x.split('|')[1] || null }, pessoa: { contato: x }, aprovacao: { aprovacao: x }, documento: { caso: x.split('|')[0] }, pedido: { caso: x.split('|')[0], pedido: x.split('|')[1] }, automacao: { motivo: x.split('|').slice(1).join('|') } })[ev.id];
    const emAgora = new Date().toISOString();
    gravarNotif([...chegaram.map(([ev, x]) => ({ id: chaveNova().slice(0, 10), tipo: ev.id, em: emAgora, lida: false, ...ref(ev, x) })), ...lerNotif()]);
    desenharSino();
    if (!E.alertas) return;
    const novos = eventos.map((ev) => [ev, chegaram.filter(([e]) => e === ev).length]).filter(([, n]) => n);
    const [primeiro] = novos;
    tocar(cfg.eventos[primeiro[0].id]?.som ?? primeiro[0].som, cfg.volume);
    const naTela = novos.filter(([ev]) => cfg.eventos[ev.id]?.tela !== false);
    if (naTela.length) avisar(`Novo: ${naTela.map(([ev, n]) => `${ev.nome.toLowerCase()}${n > 1 ? ` (${n})` : ''}`).join(', ')}.`);
  }
  /**
   * Item 311 (0.143.0; LíderHub: aviso do navegador ao sair com mudança não salva): Alertas, Metas e um painel de ajuste
   * aberto com mudança avisam ao fechar a aba ou recarregar, como Modelos e Marketing.
   */
  const ajusteSujo = () => (rota()[0] === 'config' && ((E.rascunhoAlertas && JSON.stringify(E.rascunhoAlertas) !== JSON.stringify(lerAlertas())) || E.metasMudadas > 0))
    || [...document.querySelectorAll('dialog[open][data-slot="painel-ajuste"]')].some((d) => dialogoMudou(d));
  window.addEventListener('beforeunload', (e) => { if (ajusteSujo()) e.preventDefault(); });
  function telaConfigAlertas() {
    const salvo = lerAlertas();
    const rascunho = E.rascunhoAlertas || JSON.parse(JSON.stringify(salvo));
    E.rascunhoAlertas = rascunho;
    const atualizarR = () => conteudo(rota());
    const pe = el('footer', { slot: 'settings-pe' });
    const desenharPe = () => {
      const mudou = JSON.stringify(rascunho) !== JSON.stringify(salvo);
      pe.toggleAttribute('data-mudou', mudou);
      pe.replaceChildren(
        el('span', { class: 'peq suave', text: mudou ? 'Há alterações não salvas (volume e sons).' : 'Volume e sons salvos neste navegador.' }),
        botao('Restaurar padrão', { variante: 'fantasma', on: { click: () => { E.rascunhoAlertas = { volume: 0.6, eventos: Object.fromEntries(EVENTOS_ALERTA.map((e) => [e.id, { som: e.som, tela: true }])) }; atualizarR(); } } }),
        botao('Cancelar', { disabled: !mudou, on: { click: () => { E.rascunhoAlertas = null; atualizarR(); } } }),
        botao('Salvar alterações', { variante: 'primario', disabled: !mudou, on: { click: () => {
          try { localStorage.setItem(chaveAlertas(), JSON.stringify(rascunho)); E.rascunhoAlertas = null; avisar('Alertas e sons salvos neste navegador.'); } catch { avisar('Este navegador não deixou guardar.'); }
          atualizarR();
        } } }));
    };
    desenharPe();
    const volPct = el('span', { class: 'peq suave', text: `${Math.round(rascunho.volume * 100)}%` });
    const seletorSom = (rotulo, valor, on) => el('select', { slot: 'select', 'data-tamanho': 'm', 'aria-label': rotulo, on: { change: (e) => { on(e.target.value); atualizarR(); } } },
      Object.entries(SONS).map(([v, s]) => el('option', { value: v, text: s.nome, selected: valor === v })));
    const testar = (rotulo, som) => botao(`Testar: ${rotulo}`, { variante: 'contorno', soIcone: true, icone: 'play', disabled: !som, on: { click: () => tocar(som, rascunho.volume) } });
    const eventos = EVENTOS_ALERTA.filter((ev) => !(ev.soAdvogada && SESSAO && SESSAO.papel !== 'advogada'));
    return paginaAjuste('Alertas e sons', 'Valem para você, neste navegador. O painel avisa quando, ao reler o escritório (a cada 30 s), aparece algo novo.',
      el('div', { slot: 'settings-aviso', 'data-estado': E.alertas ? 'assinado' : 'pendente' }, icone(E.alertas ? 'bell-ring' : 'bell-off'),
        el('div', {}, el('strong', { text: E.alertas ? 'Alertas ligados só nesta aba.' : 'Alertas desligados nesta aba.' }),
          el('div', { class: 'peq', text: E.alertas ? 'Com esta aba aberta, o painel toca o som e mostra o aviso. Se recarregar a página, volta desligado.' : 'O navegador só deixa tocar som depois de um clique: ligue no sino do canto (ou aqui) sempre que abrir o painel.' })),
        botao(E.alertas ? 'Desligar' : 'Ligar alertas', { variante: E.alertas ? 'contorno' : 'primario', icone: E.alertas ? 'bell-off' : 'bell-ring', on: { click: () => { E.alertas = !E.alertas; if (E.alertas) tocar('bip', 0.01); desenhar(); } } })),
      secaoAjuste('Geral', 'Volume de todos os sons.',
        el('div', { slot: 'settings-row' }, el('div', { slot: 'settings-row-rotulo' }, icone('volume-2'), 'Volume'),
          el('div', { slot: 'settings-row-valor' }, el('input', { type: 'range', min: '0', max: '100', step: '5', value: String(Math.round(rascunho.volume * 100)), 'aria-label': 'Volume', on: { input: (e) => { rascunho.volume = Number(e.target.value) / 100; volPct.textContent = `${Math.round(rascunho.volume * 100)}%`; desenharPe(); } } }),
            volPct), el('span'))),
      secaoAjuste('Por evento', 'Escolha o som de cada evento e se aparece o aviso na tela. Quando vários chegam juntos, toca o som do primeiro da lista.',
        el('div', { slot: 'settings-eventos' }, eventos.map((ev) => {
          const r = rascunho.eventos[ev.id];
          return el('div', { slot: 'settings-evento' },
            el('span', { slot: 'report-stat-icone' }, icone(ev.icone)),
            el('div', {}, el('strong', { text: ev.nome }), el('div', { class: 'peq suave', text: ev.descricao })),
            el('div', { slot: 'settings-evento-controles' },
              seletorSom(`Som: ${ev.nome}`, r.som, (v) => { r.som = v; }), testar(ev.nome, r.som),
              el('label', { slot: 'checkbox-rotulo', class: 'peq' }, el('input', { type: 'checkbox', checked: r.tela !== false, on: { change: (e) => { r.tela = e.target.checked; atualizarR(); } } }), 'Aviso na tela')));
        }))),
      pe);
  }
