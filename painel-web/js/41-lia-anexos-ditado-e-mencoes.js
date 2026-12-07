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
