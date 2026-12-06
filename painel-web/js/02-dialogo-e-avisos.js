  // ---------- aviso flutuante e diálogo ----------
  let avisoTimer;
  /**
   * Item 203 (LíderHub doc 21): toda pergunta de descarte abre com o foco no botão que não perde nada ("Ficar",
   * "Continuar editando", "Cancelar"), então Enter nunca descarta. Vale também com o autofocus do navegador falhando.
   */
  const abrirPergunta = (d, seguro) => { d.showModal(); d.querySelector(`button[value="${seguro}"]`)?.focus(); };
  /** Aviso flutuante. `acao` = [rótulo, função] mostra um botão (ex.: Desfazer), como o aviso do LíderHub. */
  function avisar(texto, comando, acao, erro) {
    document.querySelector('[data-slot="toast"]')?.remove();
    clearTimeout(avisoTimer);
    const t = el('div', { slot: 'toast', role: erro ? 'alert' : 'status', 'data-estado': erro ? 'urgente' : null }, icone(erro ? 'triangle-exclamation-point' : 'info'), el('div', {}, el('div', { text: texto }), comando ? el('div', { class: 'mono peq', style: 'opacity:.8;margin-top:4px;overflow-wrap:anywhere', text: comando }) : null),
      acao ? el('button', { type: 'button', slot: 'toast-acao', on: { click: () => { t.remove(); acao[1](); } } }, acao[0]) : null);
    (document.querySelector('dialog[data-slot="sheet"][open]') || document.body).append(t);
    avisoTimer = setTimeout(() => t.remove(), 6500);
  }
  function chaveNova() {
    const b = new Uint8Array(16);
    crypto.getRandomValues(b);
    return [...b].map((x) => x.toString(16).padStart(2, '0')).join('');
  }
  /** Grava pelo servidor (fase 2). Uma chave por clique: o pedido repetido não grava duas vezes. Depois, relê o painel. */
  const postarAcao = (pedido) => api('/api/acao', { method: 'POST', headers: { 'Content-Type': 'application/json', 'X-CSRF': SESSAO?.csrf || '', 'Idempotency-Key': chaveNova() }, body: JSON.stringify(pedido) });
  async function gravar(pedido) {
    E.gravando = true;
    try {
      const r = await postarAcao(pedido);
      E.gravando = false;
      avisar(r.mensagem || 'Gravado no escritório. O painel já releu os dados.');
      await atualizar(true);
      return r;
    } catch (e) {
      E.gravando = false;
      avisar(`Não gravou: ${e.message}`, null, null, true);
      await atualizar(true);
      throw e;
    }
  }
  /** No servidor grava; no protótipo só mostra o comando que a fase 2 roda. */
  function fazer(comando, pedido) {
    if (MODO_API) return pedido ? gravar(pedido) : Promise.reject(new Error(NAO_NO_PAINEL));
    avisar('Protótipo: nada foi gravado. Na fase 2, isto roda:', comando);
    return Promise.resolve(null);
  }
  /**
   * Diálogo que grava. Do LíderHub (Marketing e editor de agente): o botão desligado diz embaixo a primeira pendência
   * (item 109); o selo "Alterações não salvas" aparece quando algo foi escrito (125); com `rascunho` (uma chave), sair
   * com texto oferece guardar o rascunho nesta aba, sair sem guardar ou continuar (114). O rascunho fica no
   * sessionStorage: some ao fechar a aba e nunca vai ao servidor.
   */
  function dialogo({ titulo, descricao, campos, confirmar, comando, pedido, checar, perigo, rascunho, depois }) {
    const d = el('dialog', { slot: 'dialog', 'aria-labelledby': 'dlg-t' });
    const form = el('form', { method: 'dialog' });
    const naoSalvo = el('span', { slot: 'nao-salvo', hidden: true }, icone('pencil'), 'Alterações não salvas');
    const recuperado = el('p', { slot: 'rascunho-aviso', hidden: true });
    const corpo = el('div', { slot: 'dialog-corpo' }, el('div', { slot: 'dialog-cabeca' }, el('h2', { id: 'dlg-t', text: titulo }), naoSalvo), recuperado, descricao ? el('p', { class: 'suave', text: descricao }) : null, ...campos);
    const ok = el('button', { slot: 'button', 'data-variante': perigo ? 'perigo' : 'primario', type: 'submit', value: 'ok' }, confirmar);
    const falta = el('span', { slot: 'pendencia', 'aria-live': 'polite' });
    const textos = () => [...form.querySelectorAll('textarea')];
    const inicial = () => d._inicial || [];
    const sujo = () => textos().some((t, i) => t.value.trim() && t.value !== inicial()[i]);
    const sair = () => (rascunho && sujo() ? perguntarSaida() : d.close());
    // checar(): devolve a mensagem de um erro que impede o envio. Com erro, o clique em Gravar é cancelado e a caixa fica aberta (com o texto digitado).
    if (checar) ok.addEventListener('click', (e) => { const m = checar(); d._erroEnvio = m; if (m) { e.preventDefault(); falta.textContent = m; } });
    const pe = el('div', { slot: 'dialog-pe' }, falta,
      el('button', { slot: 'button', 'data-variante': 'contorno', type: 'button', on: { click: sair } }, 'Cancelar'), ok);
    form.append(corpo, pe);
    d.append(form);
    const conferir = () => {
      const inval = form.querySelector(':invalid');
      ok.disabled = Boolean(inval) || (MODO_API && E.gravando);
      falta.textContent = inval ? `Falta: ${minuscula(rotuloDoCampo(inval))}` : (MODO_API && E.gravando ? 'Gravando…' : (d._erroEnvio || ''));
      naoSalvo.hidden = !sujo();
    };
    form.addEventListener('input', () => { d._erroEnvio = ''; conferir(); }); form.addEventListener('change', conferir); form.addEventListener('click', () => setTimeout(conferir));
    const perguntarSaida = () => {
      const q = el('dialog', { slot: 'dialog', 'data-estreito': true, role: 'alertdialog', 'aria-labelledby': 'dlg-r' }, el('form', { method: 'dialog' },
        el('div', { slot: 'dialog-corpo' }, el('h2', { id: 'dlg-r', text: 'Guardar o rascunho?' }), el('p', { class: 'suave', text: 'O texto ainda não foi gravado. Guardado, ele volta quando você abrir isto de novo nesta aba; fechar a aba apaga.' })),
        el('div', { slot: 'dialog-pe', 'data-empilhado': true },
          el('button', { slot: 'button', 'data-variante': 'primario', type: 'submit', value: 'guardar' }, icone('file-pen-line'), 'Guardar rascunho'),
          el('button', { slot: 'button', 'data-variante': 'contorno', type: 'submit', value: 'sair' }, 'Sair sem guardar'),
          el('button', { slot: 'button', 'data-variante': 'fantasma', type: 'submit', value: 'ficar' }, 'Continuar escrevendo'))));
      q.addEventListener('close', () => {
        const v = q.returnValue; q.remove();
        if (v === 'guardar') { gravarRascunho(rascunho, textos().map((t) => t.value)); d.close(); avisar('Rascunho guardado nesta aba. Ele volta quando você abrir isto de novo.'); }
        else if (v === 'sair') { apagarRascunho(rascunho); d.close(); }
        else textos()[0]?.focus();
      });
      document.body.append(q); abrirPergunta(q, 'ficar');
    };
    d.addEventListener('cancel', (e) => { if (rascunho && sujo()) { e.preventDefault(); perguntarSaida(); } });
    d.addEventListener('close', () => {
      if (d.returnValue === 'ok') {
        const guardado = textos().map((t) => t.value);
        if (rascunho) apagarRascunho(rascunho);
        let ped = null;
        try { ped = pedido ? pedido() : null; } catch (e) { avisar(e.message, null, null, true); const volta = d._volta; d.remove(); volta?.focus?.(); return; }
        fazer(comando(), ped).then((r) => { if (r && depois) depois(r); }).catch(() => { if (rascunho) gravarRascunho(rascunho, guardado); });
      }
      const volta = d._volta; d.remove(); volta?.focus?.();
    });
    d._volta = document.activeElement;
    document.body.append(d);
    d.showModal();
    d._inicial = textos().map((t) => t.value);
    const salvo = rascunho ? lerRascunho(rascunho) : null;
    if (salvo) {
      textos().forEach((t, i) => { if (salvo[i] != null) t.value = salvo[i]; t.dispatchEvent(new Event('input', { bubbles: true })); });
      recuperado.hidden = false;
      recuperado.replaceChildren(icone('rotate-ccw'), el('span', { text: 'Rascunho recuperado desta aba.' }), el('button', { type: 'button', slot: 'link', on: { click: () => { apagarRascunho(rascunho); textos().forEach((t, i) => { t.value = d._inicial[i] || ''; t.dispatchEvent(new Event('input', { bubbles: true })); }); recuperado.hidden = true; } } }, 'Descartar o rascunho'));
    }
    conferir();
  }
  /** Rótulo de um campo para a pendência: data-rotulo, o texto do <label> ou o aria-label. */
  const rotuloDoCampo = (x) => x.dataset.rotulo || x.closest('label')?.childNodes[0]?.textContent?.trim() || x.getAttribute('aria-label') || 'um campo';
  const minuscula = (t) => t.charAt(0).toLowerCase() + t.slice(1);
  /** "Falta: …" sem repetir quando o texto do adv já começa com "Falta" (antes saía "Falta: falta a imagem…"). */
  const comFalta = (t) => { const x = String(t || '').replace(/\.$/, ''); return /^falta/i.test(x) ? x.charAt(0).toUpperCase() + x.slice(1) : `Falta: ${minuscula(x)}`; };
  /** Rascunhos dos diálogos (item 114): só nesta aba (sessionStorage), por pessoa; nada vai ao servidor. */
  const chaveRascunho = (k) => `adv-rascunho:${D.usuario?.login || 'demo'}:${k}`;
  function lerRascunho(k) { try { const v = JSON.parse(sessionStorage.getItem(chaveRascunho(k)) || 'null'); return Array.isArray(v) ? v : null; } catch { return null; } }
  function gravarRascunho(k, v) { try { sessionStorage.setItem(chaveRascunho(k), JSON.stringify(v)); } catch { /* sem armazenamento: o texto se perde ao fechar */ } }
  function apagarRascunho(k) { try { sessionStorage.removeItem(chaveRascunho(k)); } catch { /* nada */ } }
  /** Item de menu em duas linhas (item 121; LíderHub: "Adicionar base", "Adicionar bloco"): título e o que acontece. */
  function itemMenu(ic, titulo, desc, alvo, fechar) {
    const texto = el('span', { slot: 'menu-item-texto' }, el('span', { text: titulo }), el('span', { class: 'peq suave', text: desc }));
    return typeof alvo === 'string'
      ? el('a', { slot: 'menu-item', 'data-duas-linhas': true, href: alvo, on: { click: fechar } }, icone(ic), texto)
      : el('button', { type: 'button', slot: 'menu-item', 'data-duas-linhas': true, on: { click: () => { fechar(); alvo(); } } }, icone(ic), texto);
  }
  const campo = (rotulo, input) => el('label', {}, rotulo, input);
  /** Os casos do diálogo, em fichas (LíderHub: "vincular" da Nova atividade). Até 4 nomes, depois "+N". */
  const fichasDeCasos = (casos) => el('div', { slot: 'dialogo-casos', 'aria-label': 'Casos' }, casos.slice(0, 4).map((c) => el('span', { slot: 'badge' }, icone('folder-open'), semFict(c.apelido))),
    casos.length > 4 ? el('span', { slot: 'badge', text: `+${casos.length - 4}` }) : null);
  /** Remarcar a próxima ação (padrão "Nova atividade": o que fazer, atalhos de data e o calendário). */
  /** Dica da ação curta: verbo e objeto ("Conferir PPP"); até 60 caracteres aparecem inteiros no cartão. O detalhe vai na anotação. */
  function contadorCurto(campoTexto) {
    const n = el('span', { slot: 'contador' });
    const atual = () => { const k = campoTexto.value.length; n.textContent = `${k} / 60`; n.dataset.estado = k > 60 ? 'pendente' : ''; };
    campoTexto.addEventListener('input', atual); atual();
    return el('div', { slot: 'ajuda-curta', class: 'peq suave' }, el('span', { text: 'Curta, verbo e objeto: "Conferir PPP", "Ligar para a cliente". Até 60 caracteres aparecem inteiros no cartão; o detalhe vai na anotação.' }), n);
  }
  function remarcar(casos) {
    const um = casos.length === 1 ? casos[0] : null;
    const data = el('input', { type: 'date', required: true, 'data-rotulo': 'A data', value: um?.proxima_acao?.data && um.proxima_acao.data >= HOJE ? um.proxima_acao.data : '', min: HOJE });
    const desc = um ? el('input', { required: !um.proxima_acao?.descricao, maxlength: 200, value: um.proxima_acao?.descricao || '', placeholder: 'O que precisa ser feito' }) : null;
    const dow = (iso) => (new Date(`${iso}T12:00:00Z`).getUTCDay() + 6) % 7;
    const atalhos = [['Hoje', HOJE], ['Amanhã', somaDias(HOJE, 1)], ['Em 3 dias', somaDias(HOJE, 3)], ['Segunda', somaDias(HOJE, 7 - dow(HOJE))], ['Em 1 semana', somaDias(HOJE, 7)]];
    const grupo = el('div', { slot: 'toggle-group', role: 'group', 'aria-label': 'Atalhos de data' });
    const marcar = () => { for (const b of grupo.children) b.setAttribute('aria-pressed', String(b.dataset.data === data.value)); };
    for (const [t, d] of atalhos) grupo.append(el('button', { type: 'button', 'data-data': d, 'aria-pressed': 'false', title: dataBR(d), on: { click: () => { data.value = d; marcar(); } } }, t));
    data.addEventListener('input', marcar);
    marcar();
    dialogo({
      titulo: um ? 'Remarcar ação' : `Remarcar ação de ${casos.length} casos`,
      descricao: um ? null : 'A descrição de cada caso continua a mesma; muda só a data. Caso sem próxima ação fica de fora.',
      campos: [fichasDeCasos(casos), desc ? campo('O que fazer', desc) : null, desc ? contadorCurto(desc) : null, el('div', { style: 'display:grid;gap:6px' }, el('span', { style: 'font-weight:500', text: 'Quando' }), grupo, data)].filter(Boolean), confirmar: 'Remarcar',
      comando: () => um ? `adv caso proxima --caso casos/${um.id} --descricao "${desc?.value || um.proxima_acao?.descricao || ''}" --data ${data.value}` : `adv caso proxima … --data ${data.value} (em ${casos.length} casos)`,
      pedido: () => ({ acao: 'remarcar', casos: casos.map((c) => c.id), data: data.value, ...(desc && desc.value.trim() && desc.value !== um.proxima_acao?.descricao ? { descricao: desc.value.trim() } : !um?.proxima_acao?.descricao && desc ? { descricao: desc.value } : {}) }),
    });
  }
  /**
   * Ligar a um caso a intimação que a vigia achou SEM CASO (auditoria de UX, 05/12/2026). O adv vincula o processo e abre o
   * prazo PROVISÓRIO, como a vigia faria; depois a intimação sai da lista de sem caso.
   */
  function ligarIntimacao(aviso) {
    const sel = el('select', { slot: 'select', required: true, style: 'width:100%' }, el('option', { value: '', text: 'Escolha o caso' }),
      ativos().slice().sort((a, b) => semFict(a.apelido).localeCompare(semFict(b.apelido), 'pt-BR')).map((k) => el('option', { value: k.id, text: `${semFict(k.apelido)} · ${nomeBeneficio(k.beneficio)}` })));
    dialogo({
      titulo: 'Ligar a intimação a um caso',
      descricao: 'O número do processo fica no caso (as próximas intimações já chegam ligadas) e abre o prazo PROVISÓRIO, para conferir na publicação.',
      campos: [el('p', { class: 'peq', text: String(aviso.texto || '').replace(/\s*Ligue a um caso ou crie o caso\.?|\s*Ligue ao caso \([^)]*\) ou crie o caso\.?/, '') }), campo('Caso', sel)],
      confirmar: 'Ligar ao caso',
      comando: () => `adv vigia ligar --intimacao ${aviso.intimacao_id} --caso casos/${sel.value || '<caso>'}`,
      pedido: () => ({ acao: 'intimacao_ligar', intimacao: aviso.intimacao_id, caso: sel.value }),
    });
  }
  function anotar(casos, inicial = '') {
    const t = el('textarea', { rows: 5, required: true, maxlength: 500, placeholder: 'O que aconteceu ou o que a equipe precisa saber', value: inicial.slice(0, 500) });
    const conta = el('span', { class: 'peq suave', style: 'justify-self:end', text: `${inicial.slice(0, 500).length}/500`, 'aria-live': 'polite' });
    t.addEventListener('input', () => { conta.textContent = `${t.value.length}/500`; });
    dialogo({
      titulo: casos.length === 1 ? 'Nova anotação' : `Nova anotação em ${casos.length} casos`,
      descricao: `Fica na linha do tempo do caso, com o seu nome (${semFict(D.usuario.nome)}) e a data de hoje.`,
      campos: [fichasDeCasos(casos), campo('Anotação', t), conta], confirmar: 'Anotar',
      comando: () => casos.length === 1 ? `adv caso anotar --caso casos/${casos[0].id} --texto "…" --por "${D.usuario.nome}"` : `adv caso anotar … (em ${casos.length} casos)`,
      pedido: () => ({ acao: 'anotar', casos: casos.map((c) => c.id), texto: t.value }),
      rascunho: `anotar:${casos.map((c) => c.id).join(',')}`,
    });
  }
  /**
   * Mover o caso de etapa (item 102): pelo arraste no Kanban ou por "Mover para…". Antes de gravar mostra o que o adv
   * diz (`caso exigencias`): o portão que bloqueia (só a advogada libera), as etapas puladas (pedem motivo) e os
   * arquivos que faltam. Voltar pede nota. Encerrar não é aqui: é pelo desfecho. Depois de mover, o aviso traz Desfazer.
   */
  /** Registrar desfecho e encerrar o caso pela interface (sem precisar ir ao terminal). */
  function registrarDesfechoModal(c) {
    const resSel = el('select', { slot: 'select', required: true },
      Object.entries(N.DESFECHOS).map(([k, v]) => el('option', { value: k, text: `${v.nome} (${v.tipo === 'favoravel' ? 'favorável' : v.tipo === 'desfavoravel' ? 'desfavorável' : v.tipo})` })));
    const emInp = el('input', { type: 'date', value: HOJE });
    const valInp = el('input', { type: 'text', inputmode: 'decimal', maxlength: '20', placeholder: 'Opcional (ex.: 45000.00)' });
    const notaInp = el('textarea', { rows: 2, maxlength: '300', placeholder: 'Resumo do resultado, RPV/precatório ou acordo' });
    dialogo({
      titulo: 'Registrar desfecho e encerrar',
      descricao: 'Registra o resultado jurídico e move o caso para Encerrado.',
      campos: [fichasDeCasos([c]), el('div', { style: 'display:grid;grid-template-columns:1fr 1fr;gap:10px' }, campo('Resultado', resSel), campo('Data', emInp)),
        campo('Valor recuperado (R$)', valInp), campo('Observação', notaInp)],
      confirmar: 'Encerrar caso',
      comando: () => `adv caso desfecho --caso casos/${c.id} --resultado ${resSel.value} --em ${emInp.value || HOJE}${valInp.value.trim() ? ` --valor ${valInp.value.trim()}` : ''} --por "${D.usuario?.nome || ''}"`,
      pedido: () => ({ acao: 'desfecho', caso: c.id, resultado: resSel.value, em: emInp.value || HOJE, valor: valInp.value.trim(), nota: notaInp.value.trim(), encerrar: true }),
    });
  }
  function moverCaso(c, paraInicial) {
    if (c.etapa === 'encerrado') { avisar('O caso está encerrado: não muda de etapa.'); return; }
    if (paraInicial === 'encerrado') { registrarDesfechoModal(c); return; }
    if (paraInicial === c.etapa) return;
    const etapas = Object.keys(N.ETAPAS).filter((e) => e !== 'encerrado');
    const sel = el('select', { slot: 'select', required: true, style: 'width:100%;max-width:none' }, etapas.map((e) => el('option', { value: e, text: `${nomeEtapa(e)}${e === c.etapa ? ' (atual)' : ''}${N.PORTOES[e] ? ' · portão' : ''}`, selected: e === (paraInicial || ''), disabled: e === c.etapa })));
    if (!paraInicial) sel.value = etapas[Math.min(etapas.indexOf(c.etapa) + 1, etapas.length - 1)];
    const nota = el('textarea', { rows: 2, maxlength: 300, placeholder: 'Por que muda (vai para o histórico do caso)' });
    const motivo = el('input', { maxlength: 300, placeholder: 'Por que estas etapas não se aplicam' });
    const caixaMotivo = campo('Motivo para pular etapas', motivo);
    const conferencia = el('div', { slot: 'mover-conferencia', 'aria-live': 'polite' });
    const ok = el('button', { slot: 'button', 'data-variante': 'primario', type: 'submit', value: 'ok' }, 'Mover');
    const falta = el('span', { slot: 'pendencia', 'aria-live': 'polite' });
    /** Fecha o diálogo e leva para onde se resolve (item 115: "Antes de criar", cada item com onde resolver). */
    const resolverEm = (rotulo, rota) => el('button', { type: 'button', slot: 'link', on: { click: () => { d.close(); ir(rota); } } }, rotulo, icone('arrow-right'));
    let estado = { bloqueio: null, puladas: [] };
    const cabMover = () => (volta() ? `Pronto para voltar a ${nomeEtapa(sel.value)}?` : `Pronto para ir a ${nomeEtapa(sel.value)}?`);
    const volta = () => etapas.indexOf(sel.value) < etapas.indexOf(c.etapa);
    const ajustar = () => {
      nota.required = volta();
      nota.placeholder = volta() ? 'Por que volta (obrigatório: vai para o histórico)' : 'Por que muda (opcional: vai para o histórico)';
      caixaMotivo.hidden = !estado.puladas.length; motivo.required = Boolean(estado.puladas.length);
      const pend = estado.bloqueio ? 'a decisão da advogada no portão' : motivo.required && !motivo.value.trim() ? 'o motivo para pular etapas' : nota.required && !nota.value.trim() ? 'a nota de por que volta' : '';
      falta.textContent = pend ? `Falta: ${pend}` : '';
      ok.disabled = Boolean(pend) || E.gravando;
      // LíderHub (referencia-ui/23): o botão desligado aponta o quadro que explica.
      ok.title = pend ? `Resolva o que falta em “${cabMover()}”.` : '';
      ok.textContent = volta() ? 'Voltar o caso' : 'Mover';
    };
    const local = () => {
      // Protótipo (sem servidor): estimativa pelos dados da tela; no servidor quem diz é o adv.
      const de = etapas.indexOf(c.etapa), para = etapas.indexOf(sel.value);
      const pend = para > de && N.PORTOES[c.etapa] && pendentes().some((a) => a.caso === c.id) ? `Não dá para sair de ${nomeEtapa(c.etapa)} sem a decisão da advogada (${N.PORTOES[c.etapa].nome}).` : null;
      const pulado = para > de ? etapas.slice(de + 1, para).find((e) => N.PORTOES[e]) : null;
      return { bloqueio: pend || (pulado ? `Pula o ${N.PORTOES[pulado].nome} (${nomeEtapa(pulado)}): o caso precisa passar por ele.` : null), puladas: para > de ? etapas.slice(de + 1, para) : [], faltam: [] };
    };
    let pedidoAtual = 0;
    const conferir = async () => {
      const n = ++pedidoAtual;
      conferencia.replaceChildren(el('p', { class: 'peq suave', text: 'Conferindo com o adv o que falta…' }));
      ok.disabled = true;
      let r;
      try { r = MODO_API ? await api(`/api/exigencias?caso=${encodeURIComponent(c.id)}&para=${encodeURIComponent(sel.value)}`) : local(); }
      catch (e) { r = { bloqueio: e.message, puladas: [], faltam: [] }; }
      if (n !== pedidoAtual) return;
      estado = r;
      const itens = [];
      const apDoCaso = pendentes().find((a) => a.caso === c.id);
      if (r.bloqueio) itens.push(el('div', { slot: 'mover-item', 'data-estado': 'urgente' }, icone('stamp'), el('div', {}, el('strong', { text: 'Portão: só a advogada libera' }), el('div', { class: 'peq', text: r.bloqueio }), apDoCaso ? resolverEm('Abrir a aprovação', `aprovacoes/pendentes/${apDoCaso.id}`) : null)));
      if (r.puladas?.length) itens.push(el('div', { slot: 'mover-item', 'data-estado': 'pendente' }, icone('skip-forward'), el('div', {}, el('strong', { text: `Pula ${r.puladas.map(nomeEtapa).join(', ')}` }), el('div', { class: 'peq', text: 'Diga o motivo abaixo: ele fica no histórico e as etapas deixam de ser cobradas.' }))));
      if (r.faltam?.length) itens.push(el('div', { slot: 'mover-item', 'data-estado': 'pendente' }, icone('file-exclamation-point'), el('div', {}, el('strong', { text: `Falta ${r.faltam.length === 1 ? 'um arquivo' : `${r.faltam.length} arquivos`} de etapas anteriores` }), el('ul', { class: 'peq' }, r.faltam.slice(0, 6).map((f) => el('li', { text: `${f.arquivo} (${nomeEtapa(f.etapa)})` }))), el('div', { class: 'peq suave', text: 'Não impede mover; a conferência do caso vai apontar.' }), resolverEm('Ver os documentos do caso', `casos/${encodeURIComponent(c.id)}/documentos`))));
      const nPend = itens.length;
      if (!itens.length) itens.push(el('div', { slot: 'mover-item', 'data-estado': 'assinado' }, icone('circle-check'), el('div', {}, el('strong', { text: volta() ? 'Pode voltar' : 'Nada impede' }), el('div', { class: 'peq', text: volta() ? 'Voltar não passa por portão. A nota é obrigatória.' : 'Os arquivos das etapas anteriores estão no caso.' }))));
      // LíderHub (referencia-ui/23, "Pronto para enviar?"): o quadro diz quantas pendências antes da lista.
      conferencia.replaceChildren(el('div', { slot: 'plan-readiness-cab' }, el('strong', { text: cabMover() }),
        nPend ? selo(`${nPend} pendente${nPend > 1 ? 's' : ''}`, r.bloqueio ? 'urgente' : 'pendente') : selo('Nada impede', 'assinado', 'circle-check')), ...itens);
      ajustar();
    };
    sel.addEventListener('change', conferir);
    nota.addEventListener('input', ajustar); motivo.addEventListener('input', ajustar);
    const d = el('dialog', { slot: 'dialog', 'aria-labelledby': 'dlg-t' });
    const form = el('form', { method: 'dialog' },
      el('div', { slot: 'dialog-corpo' }, el('h2', { id: 'dlg-t', text: 'Mover caso de etapa' }),
        fichasDeCasos([c]),
        el('p', { class: 'peq suave', text: `Agora em ${nomeEtapa(c.etapa)}. O portão (viabilidade, estratégia e revisão) só se passa depois da decisão da advogada.` }),
        campo('Para', sel), conferencia, caixaMotivo, campo('Nota', nota)),
      el('div', { slot: 'dialog-pe' }, falta, el('button', { slot: 'button', 'data-variante': 'contorno', type: 'button', on: { click: () => d.close() } }, 'Cancelar'), ok));
    d.append(form);
    d.addEventListener('close', async () => {
      const vol = d._volta; d.remove(); vol?.focus?.();
      if (d.returnValue !== 'ok') return;
      const de = c.etapa, para = sel.value;
      const cmd = `adv caso etapa ${para} --caso casos/${c.id} --por "${D.usuario?.nome || ''}"${nota.value.trim() ? ` --nota "${nota.value.trim()}"` : ''}${motivo.value.trim() ? ` --pular-motivo "${motivo.value.trim()}"` : ''}`;
      const r = await fazer(cmd, { acao: 'etapa', caso: c.id, para, nota: nota.value.trim(), pular_motivo: estado.puladas?.length ? motivo.value.trim() : '' }).catch(() => null);
      if (r && MODO_API) avisar(`${etapas.indexOf(para) < etapas.indexOf(de) ? 'Voltou' : 'Foi'} para ${nomeEtapa(para)}.`, null, ['Desfazer', () => fazer('', { acao: 'etapa', caso: c.id, para: de, nota: `Desfeito: tinha ido para ${nomeEtapa(para)} por engano` }).catch(() => {})]);
    });
    d._volta = document.activeElement;
    document.body.append(d);
    d.showModal();
    conferir();
  }
  /** Arraste no Kanban (item 102): o card leva o id; a coluna que recebe abre o "Mover caso" já com a etapa. */
  let arrastando = null;
  const alvoDeArraste = (etapa) => ({
    dragover: (e) => { if (!arrastando) return; e.preventDefault(); e.dataTransfer.dropEffect = 'move'; e.currentTarget.dataset.alvo = arrastando.etapa === etapa ? 'mesma' : 'sim'; },
    dragleave: (e) => { if (!e.currentTarget.contains(e.relatedTarget)) delete e.currentTarget.dataset.alvo; },
    drop: (e) => { e.preventDefault(); delete e.currentTarget.dataset.alvo; const c = arrastando; arrastando = null; if (c && c.etapa !== etapa) moverCaso(c, etapa); },
  });
  /**
   * Diálogo que monta um comando do adv (LíderHub: "Adicionar ao pipeline" e "Novo evento"). O painel não cria caso
   * nem compromisso: mostra o comando pronto, que atualiza a cada campo, para copiar e rodar no terminal.
   */
  /**
   * `rodar` (decisão do dono, 03/12/2026: "copiar comando" vira "rodar"): no servidor, o botão principal roda a ação da
   * lista fechada ({ rotulo, icone, pedido, aviso, mostrar(r) → nós para mostrar o resultado no diálogo, depois(r) }).
   * O comando continua à vista ("O que o painel roda"). Sem `rodar`, ou no protótipo, fica o Copiar.
   */
  function dialogoComando({ titulo, descricao, campos, montar, aviso, resumo, pendencia, rodar }) {
    const roda = Boolean(rodar && MODO_API);
    // Item 110 (LíderHub: Novo disparo com Prévia e Resumo ao lado): com `resumo`, a coluna da direita mostra o que foi
    // escolhido e o que falta; `pendencia` desliga o Copiar e diz embaixo a primeira coisa que falta (item 109).
    const d = el('dialog', { slot: 'dialog', 'data-largo': resumo ? true : null, 'aria-labelledby': 'dlg-t' });
    const cmd = el('code', { slot: 'comando-montado' });
    const lado = resumo ? el('aside', { slot: 'dialog-resumo', 'aria-label': 'Resumo' }) : null;
    const falta = el('span', { slot: 'pendencia', 'aria-live': 'polite' });
    const saida = el('div', { slot: 'dialog-resultado', 'aria-live': 'polite' });
    const copiarB = roda
      ? el('button', { slot: 'button', 'data-variante': 'primario', type: 'button', 'data-escrita': true, on: { click: async () => {
        copiarB.disabled = true; const rot = copiarB.lastChild.textContent; copiarB.lastChild.textContent = 'Rodando…';
        try {
          const r = await fazer(montar(), rodar.pedido());
          if (rodar.mostrar) saida.replaceChildren(...rodar.mostrar(r)); else d.close();
          rodar.depois?.(r);
        } catch { /* o aviso de erro já apareceu */ } finally { copiarB.lastChild.textContent = rot; if (d.open) atualizarCmd(); }
      } } }, icone(rodar.icone || 'play'), el('span', { text: rodar.rotulo }))
      : el('button', { slot: 'button', 'data-variante': 'primario', type: 'button', on: { click: () => copiar(montar(), CMD_COPIADO) } }, icone('copy'), 'Copiar comando');
    const atualizarCmd = () => {
      cmd.textContent = montar();
      const p = pendencia ? pendencia() : '';
      falta.textContent = p ? `Falta: ${p}` : '';
      copiarB.disabled = Boolean(p) || (roda && E.gravando);
      if (lado) lado.replaceChildren(el('h3', { text: 'Resumo' }), el('dl', {}, resumo().flatMap(([r, v]) => [el('dt', { text: r }), el('dd', { class: v ? null : 'suave', text: v || '—' })])),
        p ? el('p', { class: 'peq linha', 'data-estado': 'pendente' }, icone('circle-dashed'), `Falta: ${p}`) : el('p', { class: 'peq linha', 'data-estado': 'assinado' }, icone('circle-check'), roda ? 'Pronto' : 'Pronto para copiar'));
    };
    const avisoV = roda && rodar.aviso !== undefined ? rodar.aviso : aviso;
    const principal = [...campos.filter(Boolean), el('div', { style: 'display:grid;gap:6px' }, el('span', { style: 'font-weight:500', text: roda ? 'O que o painel roda' : 'Comando' }), cmd), avisoV ? el('p', { class: 'peq suave', text: avisoV }) : null, roda ? saida : null];
    const corpo = el('div', { slot: 'dialog-corpo' }, el('h2', { id: 'dlg-t', text: titulo }), descricao ? el('p', { class: 'suave', text: descricao }) : null,
      resumo ? el('div', { slot: 'dialog-com-resumo' }, el('div', { slot: 'dialog-campos' }, principal), lado) : principal);
    corpo.addEventListener('input', atualizarCmd); corpo.addEventListener('change', atualizarCmd); corpo.addEventListener('click', () => setTimeout(atualizarCmd));
    d.append(el('form', { method: 'dialog' }, corpo, el('div', { slot: 'dialog-pe' }, falta,
      el('button', { slot: 'button', 'data-variante': 'contorno', type: 'button', on: { click: () => d.close() } }, 'Fechar'), copiarB)));
    d.addEventListener('close', () => { const v = d._volta; d.remove(); v?.isConnected && v.focus(); });
    d._volta = document.activeElement;
    document.body.append(d); d.showModal(); atualizarCmd();
    d.querySelector('input, select, textarea')?.focus();
  }
  const aspas = (v) => `"${String(v || '').replace(/"/g, "'")}"`;
  /**
   * Novo caso (item 35; decisão do dono, 03/12/2026): no servidor grava pela ação caso_novo (o adv recusa caso parecido,
   * mesmo nome ou telefone, sem "criar mesmo assim"); no protótipo monta o `adv caso novo`. A equipe abre até a Triagem;
   * depois do primeiro portão, só a advogada. Com `contato`, o caso nasce ligado à conversa do WhatsApp.
   */
  function novoCaso(etapaInicial = 'contato', { contato = null } = {}) {
    if (typeof etapaInicial !== 'string') etapaInicial = 'contato';
    if (MODO_API) return novoCasoNoPainel(etapaInicial, contato);
    let ben = 'aposentadoria';
    const ap = el('input', { maxlength: '40', placeholder: 'Ex.: Maria (BPC)' });
    const nome = el('input', { maxlength: '120', placeholder: 'Nome do beneficiário (só no comando)' });
    // Item 112 (LíderHub: cartões-rádio com ícone e linha de apoio): o benefício em cartões, com quando usar.
    const cartoes = el('div', { slot: 'beneficio-cartoes', role: 'radiogroup', 'aria-label': 'Benefício' }, Object.entries(N.BENEFICIOS).map(([k, v]) => el('button', { type: 'button', role: 'radio', 'aria-checked': String(k === ben), 'data-v': k,
      on: { click: () => { ben = k; for (const b of cartoes.children) b.setAttribute('aria-checked', String(b.dataset.v === k)); } } }, icone((BEN_INFO[k] || [])[0] || 'folder-open'), el('strong', { text: v }), el('span', { class: 'peq suave', text: (BEN_INFO[k] || [])[1] || '' }))));
    const FASES = [['administrativa', 'Administrativa'], ['judicial', 'Judicial'], ['planejamento', 'Planejamento']];
    const fase = el('select', { slot: 'select' }, FASES.map(([k, v]) => el('option', { value: k, text: v })));
    const etapa = el('select', { slot: 'select' }, Object.entries(N.ETAPAS).filter(([k]) => k !== 'encerrado').map(([k, v]) => el('option', { value: k, text: v, selected: k === (typeof etapaInicial === 'string' ? etapaInicial : 'contato') })));
    // Item 126 (LíderHub: ⓘ com explicação e um exemplo concreto).
    const comDica = (t, d) => el('span', { class: 'linha' }, t, dica(d));
    dialogoComando({
      titulo: 'Novo caso', descricao: 'Entra na etapa escolhida (padrão: Contato). Só o nome e o benefício são necessários.',
      campos: [campo(comDica('Nome do beneficiário', 'Vai só para o comando que você copia: o painel não guarda. O adv monta a pasta do caso com ele. Ex.: Maria Aparecida da Silva.'), nome),
        campo(comDica('Apelido', 'Como a equipe reconhece o caso no painel e nos avisos. Ex.: "Maria (BPC)". Nada de CPF nem de nome completo: o apelido aparece na tela de todos.'), ap),
        el('div', { style: 'display:grid;gap:6px' }, el('span', { style: 'font-weight:500', text: 'Benefício' }), cartoes),
        el('div', { style: 'display:grid;grid-template-columns:1fr 1fr;gap:10px' },
          campo(comDica('Fase', 'Administrativa: pedido no INSS. Judicial: ação na Justiça. Planejamento: só calcula, ainda sem pedido. Ex.: benefício negado e cliente quer entrar com ação = Judicial.'), fase),
          campo(comDica('Etapa', 'Onde o caso entra no funil. Ex.: cliente que já chegou com o contrato assinado pode entrar em Documentos.'), etapa))],
      montar: () => ['adv caso novo', nome.value.trim() ? `--nome ${aspas(nome.value.trim())}` : '--nome "<nome>"', `--beneficio ${ben}`, fase.value !== 'administrativa' ? `--fase ${fase.value}` : '', etapa.value !== 'contato' ? `--etapa ${etapa.value}` : '', ap.value.trim() ? `--apelido ${aspas(ap.value.trim())}` : ''].filter(Boolean).join(' '),
      resumo: () => [['Beneficiário', nome.value.trim()], ['Apelido', ap.value.trim() || (nome.value.trim() ? 'o adv escolhe pelo nome' : '')], ['Benefício', nomeBeneficio(ben)], ['Fase', FASES.find(([k]) => k === fase.value)[1]], ['Etapa', nomeEtapa(etapa.value)]],
      pendencia: () => (nome.value.trim() ? '' : 'o nome do beneficiário'),
      aviso: 'O painel não cria caso: rode o comando no terminal do escritório. O nome não fica guardado no navegador.',
    });
  }
  /** Novo caso gravado pelo painel (ação caso_novo). O nome vai ao adv e fica no caso; o navegador não guarda. */
  function novoCasoNoPainel(etapaInicial, contato, opts = {}) {
    const advogada = SESSAO?.papel === 'advogada';
    const permitidas = Object.keys(N.ETAPAS).filter((k) => k !== 'encerrado' && (advogada || Object.keys(N.ETAPAS).indexOf(k) < Object.keys(N.ETAPAS).findIndex((e) => N.PORTOES[e])));
    let ben = 'aposentadoria';
    const nome = el('input', { required: true, maxlength: '120', autocomplete: 'off', value: contato ? semFict(contato.nome || '') : '' });
    const ap = el('input', { maxlength: '40', placeholder: 'Ex.: Maria (BPC)' });
    const tel = contato ? null : el('input', { maxlength: '30', inputmode: 'tel', autocomplete: 'off', placeholder: 'Opcional: confere caso repetido' });
    const cartoes = el('div', { slot: 'beneficio-cartoes', role: 'radiogroup', 'aria-label': 'Benefício' }, Object.entries(N.BENEFICIOS).map(([k, v]) => el('button', { type: 'button', role: 'radio', 'aria-checked': String(k === ben), 'data-v': k,
      on: { click: () => { ben = k; for (const b of cartoes.children) b.setAttribute('aria-checked', String(b.dataset.v === k)); } } }, icone((BEN_INFO[k] || [])[0] || 'folder-open'), el('strong', { text: v }), el('span', { class: 'peq suave', text: (BEN_INFO[k] || [])[1] || '' }))));
    const FASES = [['administrativa', 'Administrativa'], ['judicial', 'Judicial'], ['planejamento', 'Planejamento']];
    const fase = el('select', { slot: 'select' }, FASES.map(([k, v]) => el('option', { value: k, text: v, selected: opts.numero ? k === 'judicial' : k === 'administrativa' })));
    const etapa = el('select', { slot: 'select' }, permitidas.map((k) => el('option', { value: k, text: nomeEtapa(k), selected: k === (permitidas.includes(etapaInicial) ? etapaInicial : 'contato') })));
    const mesmo = el('input', { type: 'checkbox' });
    dialogo({
      titulo: contato ? `Novo caso para ${semFict(contato.nome) || 'o contato'}` : 'Novo caso', confirmar: 'Criar caso',
      descricao: opts.numero ? `Ao criar, vincula automaticamente o processo ${opts.numero} ao caso.` : contato ? 'O caso nasce ligado a esta conversa: o telefone vem do contato.' : 'Entra na etapa escolhida (padrão: Contato). O adv avisa se já há caso com o mesmo nome ou telefone.',
      campos: [campo('Nome do beneficiário', nome), campo('Apelido (o que a equipe vê no painel)', ap), tel ? campo('Telefone', tel) : null,
        el('div', { style: 'display:grid;gap:6px' }, el('span', { style: 'font-weight:500', text: 'Benefício' }), cartoes),
        el('div', { style: 'display:grid;grid-template-columns:1fr 1fr;gap:10px' }, campo('Fase', fase), campo('Etapa', etapa)),
        advogada ? null : el('p', { class: 'peq suave', text: 'Depois da Triagem, só a advogada abre caso (pularia um portão).' }),
        el('label', { class: 'linha peq' }, mesmo, 'É outro caso da mesma pessoa: criar mesmo com caso parecido')],
      comando: () => 'adv caso novo',
      pedido: () => ({ acao: 'caso_novo', nome: nome.value.trim(), apelido: ap.value.trim(), beneficio: ben, fase: fase.value, etapa: etapa.value, telefone: tel ? tel.value.trim() : '', contato: contato?.id || null, mesmo_assim: mesmo.checked }),
      depois: opts.numero ? async (r) => {
        if (r?.resultado?.caso) await fazer('', { acao: 'caso_processo', caso: r.resultado.caso, tipo: 'judicial', numero: opts.numero }).catch(() => {});
      } : null,
    });
  }
  /** Nomes dos campos editáveis do caso (= CAMPOS_* da lib; teste `nomes`). */
  const NOMES_CAMPOS = {
    cliente: { nome: 'Nome completo', cpf: 'CPF', rg: 'RG', nascimento: 'Nascimento', nacionalidade: 'Nacionalidade', estado_civil: 'Estado civil', profissao: 'Profissão', endereco: 'Endereço', telefone: 'Telefone', email: 'E-mail',
      cidade_uf: 'Cidade/UF', contato_confianca: 'Contato de confiança', canal_preferido: 'Canal preferido', origem: 'Origem', consentimento_lgpd: 'Consentimento LGPD', consentimento_em: 'Consentimento em' },
    beneficio: { nb: 'NB', especie: 'Espécie', der: 'DER', dib: 'DIB', primeira_prestacao: 'Primeira prestação', indeferido_em: 'Indeferido em', dcb: 'DCB', cadunico_atualizado_em: 'CadÚnico atualizado em', dispensa_revisao: 'Dispensa de revisão' },
    contrato: { modelo: 'Modelo', honorarios_percentual: 'Honorários (%)', honorarios_outros: 'Outros honorários', assinado_em: 'Assinado em', meio_assinatura: 'Meio de assinatura', procuracao_em: 'Procuração em' },
  };
  /** Máscara de digitação e regra de formato para CPF, telefone e e-mail (espelha ferramentas/lib/nucleo/validar.mjs;
   *  o servidor confere de novo e recusa). Item 1 da validação dos campos, 06/12/2026. */
  const MASCARAS_CAMPO = {
    cpf: (v) => { const d = String(v).replace(/\D/g, '').slice(0, 11); let s = d.slice(0, 3); if (d.length > 3) s += '.' + d.slice(3, 6); if (d.length > 6) s += '.' + d.slice(6, 9); if (d.length > 9) s += '-' + d.slice(9, 11); return s; },
    telefone: (v) => { const d = String(v).replace(/\D/g, '').slice(0, 11); if (d.length <= 2) return d; const corte = d.length > 10 ? 7 : 6; return d.length <= corte ? `(${d.slice(0, 2)}) ${d.slice(2)}` : `(${d.slice(0, 2)}) ${d.slice(2, corte)}-${d.slice(corte)}`; },
  };
  function cpfValidoTela(cpf) {
    const d = String(cpf || '').replace(/\D/g, '');
    if (d.length !== 11 || /^(\d)\1{10}$/.test(d)) return false;
    const dv = (n) => { let soma = 0; for (let i = 0; i < n; i++) soma += Number(d[i]) * (n + 1 - i); const r = (soma * 10) % 11; return r === 10 ? 0 : r; };
    return dv(9) === Number(d[9]) && dv(10) === Number(d[10]);
  }
  /** Motivo de recusa de um campo digitado, ou '' (vazio pode: é apagar). */
  function erroCampoTela(c, valor) {
    const t = String(valor ?? '').trim();
    if (!t) return '';
    if (c === 'cpf') { const d = t.replace(/\D/g, ''); return cpfValidoTela(t) ? '' : (d.length < 11 ? 'CPF incompleto' : 'CPF não confere (dígitos verificadores)'); }
    if (c === 'telefone') { let d = t.replace(/\D/g, ''); if ((d.length === 12 || d.length === 13) && d.startsWith('55')) d = d.slice(2); const ok = (d.length === 10 || d.length === 11) && Number(d.slice(0, 2)) >= 11 && (d.length === 10 || d[2] === '9') && !/^(\d)\1+$/.test(d); return ok ? '' : 'Telefone precisa de DDD e 10 ou 11 dígitos'; }
    if (c === 'email') return /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(t) && t.length <= 254 ? '' : 'E-mail sem formato válido (falta @ ou domínio)';
    return '';
  }
  const CAMPOS_DATA_TELA = ['nascimento', 'consentimento_em', 'der', 'dib', 'primeira_prestacao', 'indeferido_em', 'dcb', 'cadunico_atualizado_em', 'assinado_em', 'procuracao_em'];
  const CAMPOS_SIM_NAO = ['consentimento_lgpd', 'dispensa_revisao'];
  /**
   * Editar os dados do caso (ação caso_campos). Só vai o que mudou. A advogada recebe e edita os campos pessoais (Lote B);
   * para a equipe, chegam como "preenchido" (ou com os 2 últimos dígitos): em branco, fica como está; escrito, substitui.
   * Contrato só a advogada.
   */
  function editarDados(k, grupo = 'cliente') {
    const x = k.detalhe || (MODO_API ? null : { dados: {}, contrato: null });
    if (!x?.dados) { avisar('Lendo o caso… tente de novo em um instante.'); return; }
    const atuais = x.dados[grupo] || {};
    const pessoal = (v) => typeof v === 'string' && (v === 'preenchido' || v.startsWith('•'));
    const entradas = Object.entries(NOMES_CAMPOS[grupo]).map(([c, rot]) => {
      const v = atuais[c];
      const inp = CAMPOS_SIM_NAO.includes(c)
        ? el('select', { slot: 'select', 'data-campo': c }, [['', '—'], ['sim', 'Sim'], ['não', 'Não']].map(([o, t]) => el('option', { value: o, text: t, selected: (v === true && o === 'sim') || (v === false && o === 'não') || (v !== true && v !== false && o === '') })))
        : el('input', { 'data-campo': c, maxlength: '300', autocomplete: 'off', type: CAMPOS_DATA_TELA.includes(c) ? 'date' : 'text', value: pessoal(v) ? '' : String(v ?? ''), placeholder: pessoal(v) ? `${v === 'preenchido' ? 'preenchido' : v} · em branco fica como está` : '' });
      inp._inicial = inp.value;
      if (MASCARAS_CAMPO[c] || c === 'email') {
        const aviso = el('span', { class: 'peq', 'data-estado': 'pendente', role: 'alert', hidden: true });
        const conferir = () => { const e = erroCampoTela(c, inp.value); inp.setAttribute('aria-invalid', String(Boolean(e))); aviso.textContent = e; aviso.hidden = !e; };
        if (MASCARAS_CAMPO[c]) inp.addEventListener('input', () => { inp.value = MASCARAS_CAMPO[c](inp.value); });
        inp.addEventListener('blur', conferir);
        return el('div', {}, campo(rot, inp), aviso);
      }
      return campo(rot, inp);
    });
    const ct = x.contrato || {};
    dialogo({
      titulo: `${{ cliente: 'Dados do cliente', beneficio: 'Dados do benefício', contrato: 'Dados do contrato' }[grupo]}: ${semFict(k.apelido)}`, confirmar: 'Gravar',
      descricao: 'Só o que você mudar é gravado; cada mudança fica no registro do caso (quem, quando, de e para).',
      campos: [
        grupo !== 'beneficio' && ct.pacote_aprovado_por && !ct.assinado_em ? el('p', { class: 'peq', 'data-estado': 'pendente', text: 'O pacote de contratação já foi aprovado: mudar nome, documentos, qualificação, modelo ou honorários derruba a aprovação, e o pacote precisa ser refeito.' }) : null,
        grupo === 'contrato' && ct.assinado_em ? el('p', { class: 'peq', 'data-estado': 'pendente', text: 'Contrato assinado: modelo e honorários não mudam mais (faça um aditivo).' }) : null,
        el('div', { style: 'display:grid;grid-template-columns:1fr 1fr;gap:10px' }, entradas)],
      comando: () => `adv caso ${grupo} --caso casos/${k.id} --<campo> <valor>`,
      checar: () => {
        const erros = [];
        for (const inp of document.querySelectorAll('dialog [data-campo]')) {
          const c = inp.dataset.campo;
          if (inp.value === inp._inicial || (inp.value === '' && pessoal(atuais[c]))) continue;
          if (grupo === 'cliente') { const e = erroCampoTela(c, inp.value); if (e) erros.push(e); }
        }
        return erros.length ? `Corrija antes de gravar: ${erros[0]}.` : '';
      },
      pedido: () => {
        const valores = {};
        for (const inp of document.querySelectorAll('dialog [data-campo]')) if (inp.value !== inp._inicial && !(inp.value === '' && pessoal(atuais[inp.dataset.campo]))) valores[inp.dataset.campo] = inp.value;
        if (!Object.keys(valores).length) throw new Error('Nada mudou.');
        return { acao: 'caso_campos', caso: k.id, grupo, valores };
      },
    });
  }
  /** Arquivar (com motivo) ou desarquivar: só a advogada; o adv recusa com prazo aberto ou compromisso por vir. */
  function arquivarCaso(k, desfazer = false) {
    if (desfazer) return fazer(`adv caso arquivar --caso casos/${k.id} --desfazer --por "<seu nome>"`, { acao: 'caso_arquivar', caso: k.id, desfazer: true }).catch(() => {});
    const motivo = el('input', { required: true, maxlength: '200', placeholder: 'Ex.: desistiu do pedido; sem direito por ora' });
    dialogo({
      titulo: `Arquivar ${semFict(k.apelido)}?`, confirmar: 'Arquivar',
      descricao: 'O caso sai do funil e das listas e fica em Casos › Arquivados, na mesma etapa. Dá para desarquivar. Com prazo aberto ou compromisso por vir, o adv não arquiva.',
      campos: [campo('Motivo', motivo)],
      comando: () => `adv caso arquivar --caso casos/${k.id} --motivo "…" --por "<seu nome>"`,
      pedido: () => ({ acao: 'caso_arquivar', caso: k.id, motivo: motivo.value.trim() }),
    });
  }
  /** Excluir caso (Lote B): vai inteiro para a lixeira (restaura em Gestão › Lixeira); a prévia do adv diz o que vai junto. */
  async function excluirCaso(k) {
    if (!MODO_API) return fazer(`adv caso excluir --caso casos/${k.id} --confirmar "${k.apelido}" --por "<seu nome>"`);
    let pr;
    try { pr = (await api('/api/acao', { method: 'POST', headers: { 'Content-Type': 'application/json', 'X-CSRF': SESSAO?.csrf || '', 'Idempotency-Key': chaveNova() }, body: JSON.stringify({ acao: 'caso_excluir', caso: k.id, previa: true }) })).resultado; }
    catch (e) { avisar(`Não consegui conferir o caso: ${e.message}`, null, null, true); return; }
    const conf = el('input', { required: true, maxlength: '60', autocomplete: 'off', placeholder: semFict(k.apelido) });
    const motivo = el('input', { maxlength: '300', placeholder: 'Ex.: duplicado; aberto no cliente errado' });
    dialogo({
      titulo: `Excluir ${semFict(k.apelido)}?`, perigo: true, confirmar: 'Mandar para a lixeira',
      descricao: 'O caso vai inteiro para a lixeira (pasta, documentos e histórico) e sai do funil. Dá para restaurar em Gestão › Lixeira; apagar de vez é lá, só a advogada.',
      campos: [(pr.avisos || []).length ? el('p', { class: 'peq', 'data-estado': 'pendente', text: `Atenção: ${pr.avisos.join('; ')}.` }) : null,
        campo('Motivo (opcional)', motivo), campo(`Para confirmar, digite o apelido: ${k.apelido}`, conf)].filter(Boolean),
      comando: () => `adv caso excluir --caso casos/${k.id} --confirmar "${k.apelido}" --por "<seu nome>"`,
      pedido: () => ({ acao: 'caso_excluir', caso: k.id, confirmacao: conf.value, ...(motivo.value.trim() ? { motivo: motivo.value.trim() } : {}) }),
    });
  }
  /** Casos arquivados (decisão de 03/12/2026): fora do funil, na mesma etapa; abrir ou desarquivar (só a advogada). */
  function telaArquivados() {
    const l = D.arquivados || [];
    return [el('div', { slot: 'toolbar' }, el('h1', {}, 'Arquivados', ' ', contagem(l.length))),
      l.length ? el('div', { slot: 'record-table-frame' }, el('table', { slot: 'record-table', 'data-compacta': true, 'data-cartoes': '' },
        el('thead', {}, el('tr', {}, ['Caso', 'Etapa', 'Arquivado', 'Motivo', ''].map((t) => el('th', { scope: 'col' }, t || el('span', { class: 'sr', text: 'Ações' }))))),
        el('tbody', {}, l.map((a) => el('tr', {},
          el('td', {}, el('strong', {}, ...fict(a.apelido)), el('span', { class: 'suave', text: ` · ${nomeBeneficio(a.beneficio)}` })),
          el('td', { text: nomeEtapa(a.etapa) }),
          el('td', { class: 'suave', text: `${dataBR(a.em)}${a.por ? ` · ${semFict(a.por).split(' ')[0]}` : ''}` }),
          el('td', { class: 'suave', text: a.motivo || '—' }),
          el('td', { style: 'text-align:right' }, botao('Desarquivar', { escrita: true, advogada: true, variante: 'fantasma', icone: 'archive-arrow-up', on: { click: () => arquivarCaso(a, true) } })))))))
        : vazio('Nenhum caso arquivado.', null, 'os casos que a advogada arquivou (adv caso arquivar): saem do funil, dos prazos e da agenda e voltam na mesma etapa ao desarquivar.')];
  }
  /** Ícone e "quando usar" de cada benefício (item 112). As chaves são as de nomes.json (= BENEFICIOS da lib). */
  const BEN_INFO = {
    aposentadoria: ['clock', 'Idade ou tempo de contribuição'], aposentadoria_especial: ['shield', 'Trabalho com agente nocivo (PPP)'],
    aposentadoria_rural: ['sun', 'Trabalhador rural ou segurado especial'], bpc_loas: ['hand', 'Idoso ou pessoa com deficiência, de baixa renda'],
    incapacidade: ['activity', 'Doença ou acidente que afasta do trabalho'], pensao_por_morte: ['users', 'Dependente de segurado que faleceu'],
    salario_maternidade: ['user-plus', 'Parto, adoção ou guarda'], auxilio_acidente: ['triangle-exclamation-point', 'Sequela que reduz a capacidade'],
    revisao: ['rotate-ccw', 'Benefício concedido, valor a rever'], planejamento: ['calendar-days', 'Quando e como se aposentar'], outro: ['ellipsis', 'Nenhum dos anteriores'],
  };
  /**
   * Lançar prazo (item 113; LíderHub: predefinições + "Outra"): os prazos comuns (nomes.json PRAZOS = PRAZOS_COMUNS da
   * lib) em botões, e "Outro" com dias e contagem. Monta dois comandos: o adv prazo calcula o vencimento (dias úteis com
   * os feriados nacionais) e o adv caso prazo lança no caso. O painel não calcula nem lança.
   */
  function lancarPrazo(k) {
    const P = N.PRAZOS || {};
    let tipo = Object.keys(P)[0] || 'outro';
    const intim = el('input', { type: 'date', value: HOJE, max: HOJE });
    const venc = el('input', { type: 'date', min: HOJE });
    const dias = el('input', { type: 'number', min: '1', max: '365', value: '15' });
    const contagem = el('select', { slot: 'select' }, [['uteis', 'dias úteis'], ['corridos', 'dias corridos']].map(([v, t]) => el('option', { value: v, text: t })));
    const descOutro = el('input', { maxlength: '120', placeholder: 'Ex.: Manifestação sobre o laudo' });
    const outro = el('div', { style: 'display:grid;gap:10px', hidden: true }, campo('O que é', descOutro), el('div', { style: 'display:grid;grid-template-columns:110px 1fr;gap:10px' }, campo('Dias', dias), campo('Contagem', contagem)));
    const botoes = el('div', { slot: 'tipo-botoes', 'data-largo': true, role: 'radiogroup', 'aria-label': 'Prazo' }, [...Object.entries(P), ['outro', { nome: 'Outro' }]].map(([v, p]) => el('button', { type: 'button', role: 'radio', 'aria-checked': String(v === tipo), 'data-v': v, title: p.fonte || 'Dias e contagem à sua escolha',
      on: { click: () => { tipo = v; for (const b of botoes.children) b.setAttribute('aria-checked', String(b.dataset.v === v)); outro.hidden = v !== 'outro'; } } }, el('strong', { text: p.nome }), el('span', { class: 'peq suave', text: p.dias ? `${p.dias} dias ${p.contagem === 'uteis' ? 'úteis' : 'corridos'}` : 'dias à escolha' }))));
    const p = () => (tipo === 'outro' ? null : P[tipo]);
    const descricao = () => (p() ? p().nome : descOutro.value.trim());
    const justica = () => (p()?.justica ? ` --justica ${p().justica}` : '');
    dialogoComando({
      titulo: 'Lançar prazo', descricao: MODO_API ? `No caso ${semFict(k.apelido)}. O adv conta o vencimento e lança no caso, a conferir.` : `No caso ${semFict(k.apelido)}. Rode os dois comandos no terminal: o primeiro diz o vencimento, que você põe no campo para o segundo lançar no caso.`,
      campos: [el('div', { style: 'display:grid;gap:6px' }, el('span', { style: 'font-weight:500', text: 'Prazo' }), botoes), outro,
        MODO_API ? campo('Data da intimação', intim) : el('div', { style: 'display:grid;grid-template-columns:1fr 1fr;gap:10px' }, campo('Data da intimação', intim), campo('Vencimento (do 1º comando)', venc))],
      montar: () => [
        `adv prazo --intimacao ${intim.value || '<AAAA-MM-DD>'} ${p() ? `--tipo ${tipo}` : `--dias ${dias.value || 'N'} --contagem ${contagem.value}`}${justica()}`,
        `adv caso prazo --caso casos/${k.id} --descricao ${aspas(descricao() || '<o que é>')} --vencimento ${MODO_API ? '<o que o 1º comando contar>' : venc.value || '<vencimento>'}${justica()} --origem ${aspas(`intimação de ${dataBR(intim.value)}`)} --por ${aspas(D.usuario?.nome || '')}`,
      ].join('\n'),
      resumo: () => [['Prazo', descricao()], ['Conta', p() ? `${p().dias} dias ${p().contagem === 'uteis' ? 'úteis' : 'corridos'}` : `${dias.value || '?'} ${contagem.value === 'uteis' ? 'dias úteis' : 'dias corridos'}`], ['Fundamento', p()?.fonte || ''], ['Intimação', dataBR(intim.value)], ['Vencimento', venc.value ? dataBR(venc.value) : 'depois do 1º comando']],
      pendencia: () => (!intim.value ? 'a data da intimação' : !p() && !descOutro.value.trim() ? 'o que é o prazo' : ''),
      aviso: 'Prazo é estimativa até alguém conferir: feriado local e portaria de suspensão não entram na conta. O painel não lança: rode no terminal.',
      rodar: { rotulo: 'Lançar o prazo', icone: 'hourglass', aviso: 'Prazo é estimativa até alguém conferir: feriado local e portaria de suspensão não entram na conta.',
        pedido: () => ({ acao: 'prazo_lancar', caso: k.id, intimacao: intim.value, descricao: descricao(), ...(p() ? { tipo } : { dias: Number(dias.value), contagem: contagem.value }) }) },
    });
  }
  /** Novo compromisso (item 14): tipo em botões, data, hora e local; monta `adv agenda add`. */
  function novoCompromisso(data = HOJE, k = null) {
    let tipo = 'atendimento';
    const tipos = el('div', { slot: 'tipo-botoes', role: 'radiogroup', 'aria-label': 'Tipo' }, Object.entries(N.COMPROMISSOS).map(([v, t]) => el('button', { type: 'button', role: 'radio', 'aria-checked': String(v === tipo), on: { click: (e) => { tipo = v; for (const b of tipos.children) b.setAttribute('aria-checked', String(b === e.currentTarget)); } } },
      icone({ atendimento: 'users', retorno: 'rotate-ccw', pericia_medica: 'stamp', avaliacao_social: 'user-check', audiencia: 'gavel', entrevista_rural: 'landmark', outro: 'calendar' }[v] || 'calendar'), t)));
    const casoSel = el('select', { slot: 'select' }, ativos().map((c) => el('option', { value: c.id, text: semFict(c.apelido), selected: k?.id === c.id })));
    const dia = el('input', { type: 'date', value: data, min: HOJE });
    const hora = el('input', { type: 'time' });
    const local = el('input', { maxlength: '120', placeholder: 'Ex.: Justiça Federal, sala 2' });
    dialogoComando({
      titulo: 'Novo compromisso', descricao: 'Perícia, audiência, atendimento… O adv controla os avisos ao cliente (7 e 1 dia antes).',
      campos: [campo('Caso', casoSel), el('div', { style: 'display:grid;gap:6px' }, el('span', { style: 'font-weight:500', text: 'Tipo' }), tipos), el('div', { style: 'display:grid;grid-template-columns:1fr 1fr;gap:10px' }, campo('Data', dia), campo('Hora', hora)), campo('Local', local)],
      montar: () => ['adv agenda add', `--caso casos/${casoSel.value}`, `--tipo ${tipo}`, `--data ${dia.value || '<AAAA-MM-DD>'}`, hora.value ? `--hora ${hora.value}` : '', local.value.trim() ? `--local ${aspas(local.value.trim())}` : ''].filter(Boolean).join(' '),
      aviso: 'O painel não cria compromisso: rode no terminal. Depois, "Atualizar agora" traz para a Agenda.',
      pendencia: () => (!casoSel.value ? 'o caso' : !dia.value ? 'a data' : ''),
      rodar: { rotulo: 'Agendar', icone: 'calendar-plus', aviso: '',
        pedido: () => ({ acao: 'agenda_novo', caso: casoSel.value, tipo, data: dia.value, ...(hora.value ? { hora: hora.value } : {}), ...(local.value.trim() ? { local: local.value.trim() } : {}) }) },
    });
  }

