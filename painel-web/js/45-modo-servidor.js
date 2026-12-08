  // ---------- modo servidor: ler, atualizar, sair ----------
  async function api(caminho, opcoes = {}) {
    const r = await fetch(caminho, { credentials: 'same-origin', headers: { Accept: 'application/json', ...(opcoes.headers || {}) }, method: opcoes.method || 'GET', body: opcoes.body });
    if (r.status === 401) { location.href = '/entrar'; throw new Error('sessão encerrada'); }
    if (r.status === 204) return null;
    const j = await r.json().catch(() => ({}));
    if (!r.ok) throw Object.assign(new Error(j.message || `erro ${r.status}`), { code: j.code });
    return j;
  }
  /** Busca uma parte (conversa, ficha) uma vez e redesenha o conteúdo quando chega. */
  const emLeitura = new Set();
  /** `tudo`: redesenha também a casca (o trilho e a coluna contam com o que chegou, como os primeiros passos). */
  function carregar(chave, caminho, guardar, { tudo = false } = {}) {
    if (emLeitura.has(chave)) return;
    emLeitura.add(chave);
    api(caminho).then((r) => { guardar(r); redesenharNoLugar(tudo ? 'tudo' : 'conteudo'); }).catch((e) => avisar(`Não consegui ler: ${e.message}`)).finally(() => emLeitura.delete(chave));
  }
  function caminhoDe(no) {
    const p = [];
    for (let n = no; n && n !== document.body && n !== document.documentElement; n = n.parentElement) p.push(trecho(n));
    return p.reverse().join('>');
  }
  function guardarVista() {
    const raizes = [document.getElementById('conteudo'), ...document.querySelectorAll('dialog[data-slot="sheet"]')].filter(Boolean);
    const rolagens = new Map(); const abertos = new Map();
    for (const r of raizes) {
      for (const n of [r, ...r.querySelectorAll('*')]) {
        if (n.scrollTop > 0 || n.scrollLeft > 0) rolagens.set(caminhoDe(n), [n.scrollTop, n.scrollLeft, n.scrollTop > 0 && n.scrollTop + n.clientHeight >= n.scrollHeight - 2]);
        if (n.tagName === 'DETAILS') abertos.set(caminhoDe(n), n.open);
      }
    }
    const janela = [window.scrollX, window.scrollY];
    const finais = new Set([...rolagens.keys(), ...abertos.keys()].map((c) => c.slice(c.lastIndexOf('>') + 1)));
    return () => {
      const aplicar = () => {
        for (const r of [document.getElementById('conteudo'), ...document.querySelectorAll('dialog[data-slot="sheet"]')].filter(Boolean)) {
          for (const n of [r, ...r.querySelectorAll('*')]) {
            if (!finais.has(trecho(n))) continue;
            const c = caminhoDe(n);
            const ro = rolagens.get(c); if (ro) { n.scrollTop = ro[2] ? n.scrollHeight : ro[0]; n.scrollLeft = ro[1]; } // quem estava no fim (conversa) fica no fim e vê o que chegou
            if (n.tagName === 'DETAILS' && abertos.has(c) && n.open !== abertos.get(c)) n.open = abertos.get(c);
          }
        }
        if (janela[0] || janela[1]) window.scrollTo(janela[0], janela[1]);
      };
      aplicar();
      requestAnimationFrame(aplicar); // depois dos ajustes que o próprio desenho agenda (ex.: conversa no fim)
    };
  }
  /** Redesenha mantendo a vista e o foco. */
  function redesenharNoLugar(so) {
    const restaurar = guardarVista();
    const foco = document.activeElement;
    if (so === 'conteudo') conteudo(rota()); else desenhar();
    restaurar();
    if (foco?.id && document.getElementById(foco.id)) document.getElementById(foco.id).focus({ preventScroll: true });
  }
  /** Relê em segundo plano uma parte já mostrada; só redesenha se ela mudou. */
  function revalidar(chave, caminho, atual, guardar) {
    if (emLeitura.has(chave)) return;
    emLeitura.add(chave);
    api(caminho).then((r) => {
      if (JSON.stringify(atual()) === JSON.stringify(guardar(r, true))) return;
      guardar(r);
      redesenharNoLugar('conteudo');
    }).catch(() => { /* fica o que já estava na tela; a próxima releitura tenta de novo */ }).finally(() => emLeitura.delete(chave));
  }
  /**
   * Relê o painel. Sem `forcar` (a releitura de 30 s e a volta à aba), não redesenha com diálogo aberto ou alguém
   * digitando (não rouba o foco) e não redesenha nada se o escritório não mudou: a tela só se mexe quando há novidade.
   * Mudou: o que já estava lido do caso e da conversa abertos continua na tela (sem "Lendo…") e é relido por trás.
   */
  /** O caso, as execuções e a conversa abertos são relidos por trás; a tela só muda se o que chegou for diferente. */
  function revalidarAbertos() {
    const rt = rota();
    const id = rt[0] === 'casos' ? rt[1] : null;
    const aberta = rt[0] === 'atendimento' ? rt[2] : (E.gavetaWA?.id || null);
    if (id && caso(id)?.detalhe) revalidar(`caso:${id}`, `/api/caso?id=${encodeURIComponent(id)}`, () => caso(id)?.detalhe, (x, so) => { if (!so) { const k = caso(id); if (k) k.detalhe = x; } return x; });
    if (id && Array.isArray(caso(id)?.execucoes)) revalidar(`execucoes:${id}`, `/api/execucoes?caso=${encodeURIComponent(id)}`, () => caso(id)?.execucoes, (x, so) => { if (!so) { const k = caso(id); if (k) k.execucoes = x.execucoes; } return x.execucoes; });
    if (aberta && contato(aberta)?.mensagens) revalidar(`conversa:${aberta}`, urlConversa(aberta), () => contato(aberta)?.mensagens, (x, so) => { if (!so) { const c = contato(aberta); if (c) c.mensagens = x.mensagens; } return x.mensagens; });
  }
  let ASSINATURA = null;
  async function atualizar(forcar) {
    if (!forcar && (document.querySelector('dialog[open]:not([data-slot="sheet"])') || ['INPUT', 'TEXTAREA', 'SELECT'].includes(document.activeElement?.tagName) || document.activeElement?.isContentEditable)) return;
    const falhaAntes = E.falhaLeitura;
    let mudou = true;
    E.lendo = true;
    try {
      const r = await api(`/api/painel?${[forcar ? 'fresco=1' : '', parametroMascara()].filter(Boolean).join('&')}`);
      // `atualizado_em` muda a cada leitura: fica fora da comparação (senão toda releitura seria "novidade").
      const assinatura = JSON.stringify([{ ...r.dados, atualizado_em: null }, r.nomes, r.versao, r.versao_arquivos, r.executor, r.sessao?.nome, r.sessao?.papel]);
      mudou = assinatura !== ASSINATURA;
      SESSAO = r.sessao;
      if (mudou) {
        ASSINATURA = assinatura;
        const anterior = D;
        D = r.dados; N = r.nomes; HOJE = D.hoje; VERSAO = r.versao || ''; VERSAO_ARQUIVOS = r.versao_arquivos || VERSAO; EXECUTOR = r.executor || null;
        const rt = rota();
        const casoAberto = rt[0] === 'casos' ? rt[1] : null;
        // A conversa aberta (tela de atendimento ou gaveta) é relida; as outras, só quando forem abertas de novo.
        const aberta = rt[0] === 'atendimento' ? rt[2] : (E.gavetaWA?.id || null);
        if (anterior && !forcar) {
          const k0 = casoAberto && anterior.casos.find((x) => x.id === casoAberto); const k = casoAberto && caso(casoAberto);
          if (k0 && k) { if (k0.detalhe) k.detalhe = k0.detalhe; if (k0.execucoes !== undefined) k.execucoes = k0.execucoes; }
          const c0 = aberta && (anterior.contatos || []).find((x) => x.id === aberta); const c = aberta && contato(aberta);
          if (c0?.mensagens && c) c.mensagens = c0.mensagens;
        }
        if (aberta && !contato(aberta)?.mensagens) carregar(`conversa:${aberta}`, urlConversa(aberta), (x) => { const c = contato(aberta); if (c) c.mensagens = x.mensagens; });
        conferirAlertas();
      } else {
        D.atualizado_em = r.dados.atualizado_em;
        const cab = document.querySelector('[data-slot="header-data"]');
        if (cab && D.atualizado_em) { E.falhaLeitura = null; cab.replaceWith(dataDoCabecalho()); }
      }
      revalidarAbertos();
      // Agora, Uso de IA, Execuções e a ficha do especialista: a lista de execuções vem de outra rota e não muda com o
      // painel; relê junto (carregarExecucoes só busca se tiver mais de 20 s).
      if (E.execTodas !== undefined && /^#\/(operacoes|escritorio\/ia|equipe|config\/execucoes)/.test(location.hash)) carregarExecucoes();
      if (!E.recolhidos) E.recolhidos = new Set(N.BLOCOS.filter((b) => b.recolhido).map((b) => b.id));
      E.falhaLeitura = null;
    } catch (e) {
      if (!D) { raiz.replaceChildren(el('p', { class: 'carregando', text: `Não consegui ler o escritório: ${e.message}` })); return; }
      E.falhaLeitura = e.message;
      mudou = false;
      if (forcar || falhaAntes !== e.message) avisar(`Não consegui atualizar: ${e.message}`);
    } finally { E.lendo = false; }
    if (!forcar && !mudou && falhaAntes === E.falhaLeitura) return;
    redesenharNoLugar();
  }
  async function sair() {
    try { await api('/sair', { method: 'POST', headers: { 'X-CSRF': SESSAO?.csrf || '' } }); } catch { /* segue para a tela de entrar */ }
    location.href = '/entrar';
  }

  let toqueFora = null;
  document.addEventListener('pointerdown', (e) => { toqueFora = janelaModal(e.target) && foraDaJanela(e.target, e) ? e.target : null; }, true);
  document.addEventListener('click', (e) => {
    const d = e.target;
    const valeu = d === toqueFora && janelaModal(d) && foraDaJanela(d, e);
    toqueFora = null;
    if (!valeu) return;
    if (d.dispatchEvent(new Event('cancel', { cancelable: true }))) d.close();
  });

  lerDaUrl();
  if (MODO_API) {
    atualizar(true);
    // Conversas relê a cada 10 s (quem assumiu o quê muda rápido com várias pessoas); o resto, a cada 30 s.
    let ultimaLeitura = Date.now();
    setInterval(() => {
      if (document.visibilityState !== 'visible') return;
      const conversas = location.hash.startsWith('#/atendimento');
      if (!conversas && Date.now() - ultimaLeitura < 29_000) return;
      ultimaLeitura = Date.now(); atualizar(false);
    }, 10_000);
    document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible') atualizar(false); });
    // Online agora: a cada 30 s, também com a aba em segundo plano (senão a pessoa sumia da lista dos outros).
    lerOnline();
    setInterval(lerOnline, 30_000);
  } else {
    E.recolhidos = new Set(N.BLOCOS.filter((b) => b.recolhido).map((b) => b.id));
    desenhar();
  }
})();
