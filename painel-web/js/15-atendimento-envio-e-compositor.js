  /** Janela de 24 h da Meta: aberta (resposta sai em 1 minuto) ou fechada (o serviço manda o convite antes). */
  function situacaoJanela(c) {
    if (c.parou) return el('span', { class: 'peq linha', 'data-estado': 'urgente' }, icone('ban'), 'Pediu para parar: não envie.');
    const ate = c.janela_ate ? new Date(c.janela_ate) : null;
    const aberta = ate && ate > new Date();
    return el('span', { class: 'peq suave linha', title: 'Regra da Meta: resposta livre só até 24 h depois da última mensagem da pessoa; fora disso, só modelo aprovado.' }, icone(aberta ? 'clock' : 'clock-fading'),
      aberta ? `Janela aberta até ${ate.toLocaleString('pt-BR', { weekday: 'short', hour: '2-digit', minute: '2-digit' })}` : 'Janela de 24 h fechada: o serviço manda o convite antes da resposta');
  }
  /** O que está na fila do serviço para este contato (a resposta da equipe ainda se cancela). */
  function filaDeEnvio(c) {
    const l = c.envios || [];
    if (!l.length) return null;
    return el('div', { slot: 'fila-envio', 'aria-label': 'Na fila de envio' }, l.map((x) => el('div', {},
      icone(x.agendada ? 'calendar-clock' : x.tipo === 'avaliacao' ? 'star' : 'send'), el('div', {}, el('strong', { text: x.agendada ? `Agendada para ${new Date(x.liberar_em).toLocaleString('pt-BR', { weekday: 'short', day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' })}` : x.tipo === 'avaliacao' ? 'Pedido de avaliação na fila de envio' : x.tipo === 'resposta' ? 'Resposta na fila de envio' : `${x.tipo === 'contrato' ? 'Contrato' : 'Proposta'} aprovada, esperando a janela` }),
        x.texto ? el('div', { class: 'peq', text: x.texto.length > 140 ? `${x.texto.slice(0, 140)}…` : x.texto }) : null,
        el('div', { class: 'peq suave', text: `${semFict(x.por)}${x.em ? ` · ${new Date(x.em).toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' })}` : ''}` })),
      x.tipo === 'resposta' ? botao(x.agendada ? 'Cancelar o agendamento' : 'Cancelar', { variante: 'fantasma', escrita: true, on: { click: () => cancelarEnvio(c, x.id, x.texto) } }) : el('span'))));
  }
  /**
   * Tira uma resposta da fila (Desfazer do aviso ou Cancelar da fila) e devolve o texto à caixa de resposta, para
   * corrigir e enviar de novo (achado do teste 8.2, 02/12/2026: o texto sumia). O texto volta na próxima vez que a
   * conversa desenha o compositor; se a caixa já tiver outro texto, não o sobrescreve.
   */
  function cancelarEnvio(c, id, texto) {
    E.textoDeVolta = texto ? { contato: c.id, texto } : null;
    return fazer(`adv whatsapp cancelar-envio --contato ${c.id} --id ${id}`, { acao: 'enviar_cancelar', contato: c.id, id }).catch(() => { E.textoDeVolta = null; });
  }
  /**
   * Enviar a resposta (decisão do dono, 02/12/2026): prévia no celular, a janela e a confirmação. Uma pessoa, um contato.
   * O servidor põe na fila do serviço do WhatsApp; o aviso traz Desfazer (vale até o serviço pegar, 1 minuto).
   */
  function comAssinaturaWA(texto) {
    const corpo = String(texto || '').trim();
    const quem = semFict(D.usuario?.nome || '');
    if (!E.assinarWA || !quem || !corpo) return corpo;
    const prefixo = `*${quem}:*`;
    return corpo.startsWith(prefixo) ? corpo : `${prefixo}\n${corpo}`;
  }
  function enviarResposta(c, ta) {
    const original = ta.value;
    const texto = comAssinaturaWA(resolverVariaveis(original, c));
    if (!texto) { avisar('Escreva a resposta primeiro.'); ta.focus(); return; }
    const falta = texto.match(/\[(?:lacuna[^\]]*|[a-z_.]+)\]/);
    if (falta) { avisar(`Falta completar ${falta[0]} antes de enviar.`); ta.focus(); return; }
    const d = el('dialog', { slot: 'dialog', 'aria-labelledby': 'dlg-t' });
    const ok = el('button', { slot: 'button', 'data-variante': 'primario', type: 'submit', value: 'ok' }, icone('send'), 'Enviar');
    // Agendar (item 30): de 5 minutos a 30 dias. Fora da janela na hora marcada, vai antes o convite aprovado pela Meta.
    const local = (dt) => new Date(dt.getTime() - dt.getTimezoneOffset() * 60_000).toISOString().slice(0, 16);
    const hora = el('input', { type: 'datetime-local', min: local(new Date(Date.now() + 5 * 60_000)), max: local(new Date(Date.now() + 30 * 86_400_000)), value: local(new Date(Date.now() + 86_400_000)), 'aria-label': 'Quando enviar', hidden: true, required: false });
    const modo = el('div', { slot: 'toggle-group', role: 'group', 'aria-label': 'Quando' });
    const notaAgenda = el('p', { class: 'peq suave', hidden: true, text: 'Na hora marcada, se a janela de 24 h estiver fechada, o serviço manda antes o convite aprovado pela Meta (rotina das 9h) e a mensagem sai quando a pessoa responder.' });
    const janelaAgora = situacaoJanela(c);
    const notaAgora = el('p', { class: 'peq suave', text: `Sai pelo WhatsApp do escritório, com o seu nome no registro (${semFict(D.usuario?.nome || '')}). Dá para desfazer por 1 minuto; depois de enviada, não volta.` });
    const escolher = (agendar) => { for (const b of modo.children) b.setAttribute('aria-pressed', String((b.dataset.v === 'agendar') === agendar)); hora.hidden = !agendar; hora.required = agendar; notaAgenda.hidden = !agendar; janelaAgora.hidden = agendar; notaAgora.textContent = agendar ? `Fica na conversa como agendada, com o seu nome (${semFict(D.usuario?.nome || '')}); até a hora marcada dá para cancelar.` : `Sai pelo WhatsApp do escritório, com o seu nome no registro (${semFict(D.usuario?.nome || '')}). Dá para desfazer por 1 minuto; depois de enviada, não volta.`; ok.lastChild.textContent = agendar ? 'Agendar' : 'Enviar'; };
    for (const [v, t] of [['agora', 'Enviar agora'], ['agendar', 'Agendar']]) modo.append(el('button', { type: 'button', 'data-v': v, 'aria-pressed': String(v === 'agora'), on: { click: () => escolher(v === 'agendar') } }, icone(v === 'agora' ? 'send' : 'calendar-clock'), t));
    d.append(el('form', { method: 'dialog' },
      el('div', { slot: 'dialog-corpo' }, el('h2', { id: 'dlg-t', text: `Enviar para ${semFict(c.nome)}?` }),
        el('div', { slot: 'celular' }, bolhaWhatsApp(texto)), modo, hora, notaAgenda, janelaAgora, notaAgora),
      el('div', { slot: 'dialog-pe' }, el('button', { slot: 'button', 'data-variante': 'contorno', type: 'button', on: { click: () => d.close() } }, 'Revisar'), ok)));
    d.addEventListener('close', async () => {
      const vol = d._volta; d.remove(); vol?.focus?.();
      if (d.returnValue !== 'ok') return;
      const quando = !hora.hidden && hora.value ? new Date(hora.value).toISOString() : '';
      const r = await fazer(`adv whatsapp enviar --contato ${c.id} --texto "…" --por "${D.usuario?.nome || ''}"${quando ? ` --quando ${quando}` : ''}`, { acao: 'enviar', contato: c.id, texto, ...(quando ? { quando } : {}) }).catch(() => null);
      if (r) apagarRascunho(`resposta:${c.id}`);
      if (r && MODO_API && r.resultado?.id) avisar(r.mensagem, null, ['Desfazer', () => cancelarEnvio(c, r.resultado.id, original)]);
    });
    d._volta = document.activeElement;
    document.body.append(d);
    d.showModal();
    ok.focus();
  }
  /** Nome do canal para a tela: o que a advogada deu em Integrações, senão "número <id>"; nunca o telefone. */
  const nomeDoCanal = (id) => { const k = (E.chaves?.canais_do_escritorio || []).find((x) => x.id === id); return k?.nome ? `número ${k.nome}` : id === 'principal' ? 'número principal' : `número “${id}”`; };
  function compositor(c) {
    const nota = E.abaWA === 'nota';
    // Auditoria de UX (05/12/2026): sem assumir, a resposta não sai. Em vez do compositor desligado (7 controles apagados
    // e o aviso por cima do texto), um bloco só: o que acontece, Assumir e a nota interna (que não pede assumir).
    if (donoDe(c) && !nota) {
      return el('div', { slot: 'chat-input', 'data-portao': '' },
        el('div', { slot: 'chat-status-gate' },
          el('span', { class: 'suave', text: `${comQuem(c)}: só ${semFict(c.com)} responde nesta conversa.${SESSAO?.papel === 'advogada' ? '' : ` Para atender, combine com ${semFict(c.com)}.`}` }),
          botaoTomar(c),
          botao('Escrever nota interna', { variante: 'fantasma', icone: 'sticky-note', on: { click: () => { E.abaWA = 'nota'; conteudo(rota()); } } })));
    }
    if (c.estado !== 'equipe' && !nota) {
      return el('div', { slot: 'chat-input', 'data-portao': '' },
        el('div', { slot: 'chat-status-gate' },
          el('span', { class: 'suave', text: `${c.estado === 'ia' ? 'A assistente está atendendo.' : 'Esperando uma pessoa.'} Assuma para responder${c.sugestao ? ': a sugestão da assistente já vem no texto' : ''}.` }),
          botao('Assumir', { escrita: true, variante: 'primario', icone: 'user-plus', on: { click: assumir(c) } }),
          botao('Escrever nota interna', { variante: 'fantasma', icone: 'sticky-note', on: { click: () => { E.abaWA = 'nota'; conteudo(rota()); } } })));
    }
    const ta = el('textarea', { slot: 'chat-input-textarea', 'data-nota': nota || null, rows: 1, 'aria-label': nota ? 'Nota interna' : 'Resposta ao cliente',
      placeholder: nota ? 'Só a equipe vê. Ex.: cliente prefere ligação à tarde.' : 'Escreva a resposta. Enviar põe na fila do serviço do WhatsApp (sai em 1 minuto; dá para desfazer). Ou guarde como sugestão.' });
    if (!nota && E.textoDeVolta?.contato === c.id) { ta.value = E.textoDeVolta.texto; E.textoDeVolta = null; } else if (!nota && c.sugestao) ta.value = c.sugestao;
    // Item 114: o que se escreve fica nesta aba (sessionStorage) até gravar ou enviar; a releitura a cada 30 s não apaga.
    const chaveR = `${nota ? 'nota' : 'resposta'}:${c.id}`;
    const guardado = lerRascunho(chaveR)?.[0];
    if (guardado && guardado !== ta.value) ta.value = guardado;
    const naoSalvo = el('span', { slot: 'nao-salvo', hidden: !guardado, title: 'Fica só nesta aba até você gravar ou enviar; fechar a aba apaga.' }, icone('pencil'), 'Rascunho nesta aba');
    ta.addEventListener('input', () => { if (ta.value.trim() && ta.value !== (nota ? '' : c.sugestao || '')) { gravarRascunho(chaveR, [ta.value]); naoSalvo.hidden = false; } else { apagarRascunho(chaveR); naoSalvo.hidden = true; } });
    // Itens 48–50 e 47: atalho "/" para mensagem do escritório, variáveis, contador e prévia no celular.
    // Item 248 (0.141.0): o contador só aparece perto do limite (3.500); acima de 4.096 a resposta sai em 2 mensagens e,
    // acima de 8.192 (o máximo do envio, envio.mjs), [Enviar…] desliga com o motivo.
    const L = LIMITES_RESPOSTA;
    const conta = el('span', { class: 'peq suave', 'aria-live': 'polite' });
    const previa = el('div', { slot: 'celular', hidden: true });
    let botaoEnviar = null;
    // Item 247: o campo começa com 44 px e cresce até 200 px (onde o navegador não tem field-sizing).
    const crescer = () => { if (CSS.supports?.('field-sizing', 'content')) return; ta.style.height = 'auto'; ta.style.height = `${Math.min(200, Math.max(44, ta.scrollHeight + 2))}px`; };
    const atualizarCompositor = () => {
      const txt = comAssinaturaWA(resolverVariaveis(ta.value, c));
      const n = txt.length;
      conta.hidden = !nota ? n <= L.aviso : n <= 900;
      const limite = nota ? 1000 : L.mensagem;
      conta.textContent = !nota && n > L.mensagem ? `${n.toLocaleString('pt-BR')} caracteres: ${n > L.maximo ? `passa do máximo de ${L.maximo.toLocaleString('pt-BR')}` : 'sai em 2 mensagens'}` : `${n.toLocaleString('pt-BR')}/${limite.toLocaleString('pt-BR')}`;
      conta.dataset.estado = (nota ? n > 1000 : n > L.maximo) ? 'urgente' : n > limite * 0.9 ? 'pendente' : '';
      if (botaoEnviar) {
        const passou = n > L.maximo;
        const motivoBase = MODO_API && c.parou ? 'A pessoa pediu para não receber mais mensagens.' : '';
        botaoEnviar.disabled = Boolean(motivoBase) || passou || Boolean(E.gravando);
        botaoEnviar.title = motivoBase || (passou ? `A resposta passa de ${L.maximo.toLocaleString('pt-BR')} caracteres: encurte para enviar.` : '');
      }
      if (!previa.hidden) previa.replaceChildren(bolhaWhatsApp(txt || '…'));
      crescer();
    };
    ta.addEventListener('input', () => { atualizarCompositor(); atalhoBarra(ta, c, atualizarCompositor); if (nota) atalhoMencao(ta); else atalhoCampo(ta, atualizarCompositor); });
    ta.addEventListener('keydown', (e) => { if (e.key === 'Escape') document.querySelector('[data-slot="barra-mensagens"]')?.remove(); });
    setTimeout(atualizarCompositor);
    const assinarToggle = nota || !semFict(D.usuario?.nome || '') ? null : el('button', { type: 'button', 'aria-pressed': String(Boolean(E.assinarWA)),
      title: `Prefixa *${semFict(D.usuario.nome)}:* ao enviar`,
      on: { click: (e) => { E.assinarWA = !E.assinarWA; try { E.assinarWA ? localStorage.setItem('adv-wa-assinar', '1') : localStorage.removeItem('adv-wa-assinar'); } catch {} e.currentTarget.setAttribute('aria-pressed', String(Boolean(E.assinarWA))); atualizarCompositor(); } } },
      icone('signature'), 'Assinar');
    const ferramentas = nota ? null : el('div', { slot: 'chat-input-ferramentas' },
      el('button', { type: 'button', title: 'Mensagens do escritório (ou digite / no texto)', 'aria-haspopup': 'dialog', on: { click: () => escolherMensagem(c, ta, () => ta.dispatchEvent(new Event('input'))) } }, icone('message-square-text'), 'Mensagens'),
      el('button', { type: 'button', title: 'Adicionar variável', 'aria-haspopup': 'menu', on: { click: (e) => popoverEm(e.currentTarget, 'variaveis', 'Variáveis', (r, fechar) => [
        el('div', { slot: 'menu-cabecalho', 'data-titulo': true }, el('strong', { text: 'Variáveis' }), el('span', { class: 'peq suave', text: 'o painel preenche com o contato' })),
        VARIAVEIS.map(([v, t]) => el('button', { type: 'button', slot: 'menu-item', on: { click: () => { fechar(); ta.focus(); ta.setRangeText(`{{${v}}}`, ta.selectionStart, ta.selectionEnd, 'end'); atualizarCompositor(); } } }, el('code', { text: `{{${v}}}` }), el('span', { class: 'peq suave', text: t }))),
      ], 300) } }, icone('braces'), 'Variável'),
      el('button', { type: 'button', title: 'Emoji', 'aria-haspopup': 'dialog', on: { click: (e) => escolherEmoji(e.currentTarget, ta, atualizarCompositor) } }, icone('sticker'), 'Emoji'),
      el('button', { type: 'button', 'aria-pressed': 'false', title: 'Prévia no celular', on: { click: (e) => { previa.hidden = !previa.hidden; e.currentTarget.setAttribute('aria-pressed', String(!previa.hidden)); atualizarCompositor(); } } }, icone('smartphone'), 'Prévia'),
      assinarToggle,
      el('span', { class: 'espaco' }), naoSalvo, conta);
    const comp = el('div', { slot: 'chat-input' },
      el('div', { slot: 'chat-input-abas', role: 'group', 'aria-label': 'Tipo de texto' },
        [['sugestao', 'Resposta'], ['nota', 'Nota interna']].map(([v, t]) => el('button', { type: 'button', 'aria-pressed': String(E.abaWA === v), on: { click: () => { E.abaWA = v; conteudo(rota()); } } }, t))),
      ta, ferramentas || (nota ? el('div', { slot: 'chat-input-ferramentas' }, el('span', { class: 'peq suave', text: 'Digite @ para chamar alguém da equipe: a conversa aparece em Menções para essa pessoa.' })) : null), previa,
      nota ? null : filaDeEnvio(c),
      el('div', { slot: 'chat-input-pe' }, nota ? el('span', { class: 'peq suave linha' }, icone('lock'), 'Nota interna: nunca vai ao cliente.') : situacaoJanela(c),
        // Item 249: só leitura. A resposta sai pelo número em que a pessoa escreveu por último (regra dos canais).
        nota || !c.canal ? null : el('span', { slot: 'canal-de-saida', title: 'A resposta sai pelo número em que a pessoa escreveu por último. Para mudar, a pessoa escreve no outro número.' },
          icone('smartphone'), `Sai pelo ${nomeDoCanal(c.canal)}`),
        el('span', { class: 'espaco' }),
        nota ? null : el('span', { slot: 'pendencia', 'aria-live': 'polite', text: c.parou ? 'Cliente pediu para parar.' : c.estado !== 'equipe' ? 'Assuma a conversa para enviar.' : '' }),
        nota ? null : (botaoEnviar = botao('Enviar…', { escrita: true, variante: 'primario', icone: 'send', motivo: c.parou ? 'A pessoa pediu para não receber mais mensagens.' : c.estado !== 'equipe' ? 'Assuma a conversa para enviar.' : '', on: { click: () => { if (comAssinaturaWA(resolverVariaveis(ta.value, c)).length > L.maximo) { avisar(`A resposta passa de ${L.maximo.toLocaleString('pt-BR')} caracteres: encurte para enviar.`); return; } enviarResposta(c, ta); } } })),
        botao(nota ? 'Guardar nota' : 'Guardar sugestão', { escrita: true, variante: nota ? 'primario' : 'contorno', icone: nota ? 'sticky-note' : 'file-pen-line', on: { click: () => {
          if (!ta.value.trim()) { avisar('Escreva o texto primeiro.'); ta.focus(); return; }
          // Item 160: a nota fica na conversa (só a equipe vê); quem foi citado com @ a vê em Menções.
          const mencoes = nota ? pessoasDaEquipe().filter((p) => ta.value.includes(`@${semFict(p)}`)) : [];
          fazer(nota ? `adv whatsapp nota --contato ${c.id} --texto "…" --por "${D.usuario.nome}"${mencoes.length ? ` --mencoes "${mencoes.map(semFict).join(',')}"` : ''}` : `adv whatsapp sugestao --contato ${c.id} --texto "…"`,
            nota ? { acao: 'whatsapp_nota', contato: c.id, texto: ta.value, mencoes } : { acao: 'sugestao', contato: c.id, texto: ta.value }).then(() => apagarRascunho(chaveR)).catch(() => {});
        } } })));
    return comp;
  }
  function reguaAssistente(c) {
    const pos = DEGRAUS_ASSISTENTE.findIndex((d) => d.fases.includes(c.fase));
    const quem = { ia: ['bot', 'a assistente faz'], aprovacao: ['stamp', 'só com aprovação'], pessoa: ['user', 'fica com a equipe'] };
    return el('section', { slot: 'panel-section' }, el('h3', { slot: 'panel-section-titulo', text: 'Até onde a assistente vai' }),
      c.estado !== 'ia' && c.fase !== 'encerrado' ? el('p', { class: 'peq', style: 'color:var(--pendente-ink)', text: 'Agora com a equipe: a assistente não responde nesta conversa até alguém devolver.' }) : null,
      el('ol', { slot: 'assistente-regua', 'aria-label': `Fase ${pos + 1} de ${DEGRAUS_ASSISTENTE.length}` }, DEGRAUS_ASSISTENTE.map((d, i) =>
        el('li', { 'data-passo': i < pos ? 'feito' : i === pos ? 'atual' : 'futuro', 'data-quem': d.quem, 'aria-current': i === pos ? 'step' : null },
          el('span', { slot: 'assistente-marca', 'aria-hidden': 'true' }, icone(i < pos ? 'check' : quem[d.quem][0])),
          el('div', {}, el('div', { text: d.nome }), el('div', { class: 'peq suave', text: [quem[d.quem][1], d.nota].filter(Boolean).join(' · ') }))))),
      el('details', { slot: 'assistente-handoff' }, el('summary', { class: 'peq' }, 'Passa para uma pessoa quando…'),
        el('ul', {}, MOTIVOS_HANDOFF.map((m) => el('li', { class: 'peq', 'data-atual': c.motivo === m || null }, N.MOTIVOS[m] || m))),
        el('p', { class: 'peq suave', text: 'Lista fechada (referencias/whatsapp.md). Nunca manda a primeira mensagem, não diz se há direito e não fala de valores fora da proposta aprovada.' })));
  }
