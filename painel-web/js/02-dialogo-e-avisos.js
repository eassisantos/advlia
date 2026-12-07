  // ---------- aviso flutuante e diálogo ----------
  // Item 306: dois diálogos abertos juntos não repetem o id do título (`dlg-t`): ao abrir, o título ganha um id único e o
  // `aria-labelledby` aponta para ele.
  let nDialogo = 0;
  const abrirModal0 = HTMLDialogElement.prototype.showModal;
  HTMLDialogElement.prototype.showModal = function () {
    const id = this.getAttribute('aria-labelledby');
    const h = id && !/-\d+$/.test(id) ? this.querySelector(`#${CSS.escape(id)}`) : null;
    if (h) { const novo = `${id}-${++nDialogo}`; h.id = novo; this.setAttribute('aria-labelledby', novo); }
    return abrirModal0.call(this);
  };
  /** Item 307: algum campo do diálogo mudou desde que ele abriu? (texto, marca ou escolha). */
  const dialogoMudou = (d) => [...d.querySelectorAll('input, textarea, select')].some((c) => (c.type === 'checkbox' || c.type === 'radio' ? c.checked !== c.defaultChecked
    : c.tagName === 'SELECT' ? [...c.options].some((o) => o.selected !== o.defaultSelected) : c.value !== c.defaultValue));
  /**
   * Item 307: ao mudar de tela, fecha os diálogos modais abertos que não têm mudança (o "Novo compromisso" ficava aberto
   * por cima da tela nova). Pergunta de saída (`alertdialog`) e diálogo com algo escrito ficam: a pessoa decide; a folha do caso e a gaveta
   * seguem o endereço e se redesenham sozinhas.
   */
  /**
   * Item 310 (0.143.0; LíderHub: a mensagem fica embaixo do campo, com borda vermelha): nos diálogos e painéis, o campo
   * inválido que a pessoa já mexeu (ou deixou) mostra o erro em português embaixo dele, com `aria-invalid` e
   * `aria-describedby`. Some quando o campo fica certo. Vale para todo diálogo, sem mudar cada tela.
   */
  let nErroCampo = 0;
  function mensagemDoCampo(c) {
    const v = c.validity;
    const nome = minuscula(rotuloDoCampo(c) || 'este campo');
    if (v.valueMissing) return c.type === 'checkbox' ? 'Marque para continuar.' : `Preencha ${nome}.`;
    if (v.customError) return c.validationMessage;
    if (v.typeMismatch) return c.type === 'email' ? 'E-mail incompleto: confira o @ e o domínio.' : c.type === 'url' ? 'Endereço incompleto: comece por https://.' : 'Formato não reconhecido.';
    if (v.patternMismatch) return c.title || c.getAttribute('data-formato') || 'Formato não reconhecido.';
    if (v.tooShort) return `Pelo menos ${c.minLength} caracteres (agora ${c.value.length}).`;
    if (v.tooLong) return `No máximo ${c.maxLength} caracteres.`;
    if (v.rangeUnderflow) return `O mínimo é ${c.min}.`;
    if (v.rangeOverflow) return `O máximo é ${c.max}.`;
    if (v.stepMismatch) return 'Use um número inteiro.';
    if (v.badInput) return 'Valor não reconhecido.';
    return '';
  }
  function mostrarErroCampo(c) {
    const m = c.checkValidity() ? '' : mensagemDoCampo(c);
    let p = c._erroCampo;
    if (!m) { if (p) { p.remove(); c._erroCampo = null; c.removeAttribute('aria-invalid'); c.setAttribute('aria-describedby', (c.getAttribute('aria-describedby') || '').split(' ').filter((x) => x !== p.id).join(' ')); if (!c.getAttribute('aria-describedby')) c.removeAttribute('aria-describedby'); } return; }
    if (!p) {
      p = el('p', { slot: 'erro-campo', id: `erro-campo-${++nErroCampo}`, role: 'alert' });
      c.after(p);
      c._erroCampo = p;
      c.setAttribute('aria-describedby', [c.getAttribute('aria-describedby'), p.id].filter(Boolean).join(' '));
    }
    p.textContent = m;
    c.setAttribute('aria-invalid', 'true');
  }
  const campoDeDialogo = (c) => c?.willValidate && c.closest?.('dialog') && !c.closest('[data-sem-erro-inline]') && /^(INPUT|TEXTAREA|SELECT)$/.test(c.tagName) && c.type !== 'hidden';
  document.addEventListener('input', (e) => { const c = e.target; if (!campoDeDialogo(c)) return; c.dataset.mexeu = '1'; if (c._erroCampo) mostrarErroCampo(c); }, true);
  document.addEventListener('change', (e) => { const c = e.target; if (campoDeDialogo(c) && c._erroCampo) mostrarErroCampo(c); }, true);
  document.addEventListener('focusout', (e) => { const c = e.target; if (campoDeDialogo(c) && (c.dataset.mexeu || c.value)) mostrarErroCampo(c); }, true);
  // Envio com campo inválido (painéis sem o botão desligado): a mensagem aparece em vez da dica nativa do navegador.
  document.addEventListener('invalid', (e) => { const c = e.target; if (!campoDeDialogo(c)) return; e.preventDefault(); mostrarErroCampo(c);
    const d = c.closest('dialog'); if (d && d.querySelector(':invalid') === c) c.focus(); }, true);
  function fecharDialogosAoMudarDeTela() {
    for (const d of [...document.querySelectorAll('dialog[open]')]) {
      if (!d.matches(':modal') || d.dataset.slot === 'sheet' || d.getAttribute('role') === 'alertdialog' || d.hasAttribute('data-fica') || d.querySelector('dialog[open]') || dialogoMudou(d)) continue;
      d.close();
    }
  }
  let avisoTimer;
  /** Aviso flutuante. `acao` = [rótulo, função] mostra um botão (ex.: Desfazer), como o aviso do LíderHub. */
  function avisar(texto, comando, acao, erro) {
    document.querySelector('[data-slot="toast"]')?.remove();
    clearTimeout(avisoTimer);
    const t = el('div', { slot: 'toast', role: erro ? 'alert' : 'status', 'data-estado': erro ? 'urgente' : null }, icone(erro ? 'triangle-exclamation-point' : 'info'), el('div', {}, el('div', { text: texto }), comando ? el('div', { class: 'mono peq', style: 'opacity:.8;margin-top:4px;overflow-wrap:anywhere', text: comando }) : null),
      acao ? el('button', { type: 'button', slot: 'toast-acao', on: { click: () => { t.remove(); acao[1](); } } }, acao[0]) : null);
    // Item 236: dentro do diálogo aberto mais em cima (folha ou diálogo), o aviso fica visível e acima do rodapé dele.
    ([...document.querySelectorAll('dialog[open]')].at(-1) || document.body).append(t);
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
      const q = el('dialog', { slot: 'dialog', 'data-estreito': true, 'data-saida': true, role: 'alertdialog', 'aria-labelledby': 'dlg-r' }, el('form', { method: 'dialog' },
        el('div', { slot: 'dialog-corpo' }, el('span', { slot: 'dialogo-icone' }, icone('file-pen-line')), el('h2', { id: 'dlg-r', text: 'Guardar o rascunho?' }), el('p', { class: 'suave', text: 'O texto ainda não foi gravado. Guardado, ele volta quando você abrir isto de novo nesta aba; fechar a aba apaga.' })),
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
