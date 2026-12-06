  /** Contatos do WhatsApp (item 37): lista só de leitura, com fase, situação, caso e última mensagem. */
  function telaContatos() {
    const q = (E.buscaContatos || '').toLowerCase();
    const fase = E.faseContatos || '';
    const ordC = E.ordemContatos || 'recente';
    const lista = D.contatos.filter((c) => (!fase || c.fase === fase) && (!q || semFict(c.nome).toLowerCase().includes(q)))
      .sort((a, b) => (ordC === 'nome' ? semFict(a.nome).localeCompare(semFict(b.nome), 'pt-BR') : ordC === 'fase' ? Object.keys(N.FASES_WA).indexOf(a.fase) - Object.keys(N.FASES_WA).indexOf(b.fase) : (b.ultima_em || "").localeCompare(a.ultima_em || "")));
    const sit = (c) => (c.estado === 'ia' ? ['Com a assistente', null] : c.estado === 'equipe' ? [`Com ${semFict(c.com)}`, null] : ['Esperando uma pessoa', c.urgente ? 'urgente' : 'pendente']);
    return [el('div', { slot: 'toolbar' }, el('h1', { text: 'Contatos' }), el('span', { class: 'peq suave', text: `${D.contatos.length} contatos` }),
      el('select', { slot: 'select', 'data-tamanho': 'm', 'aria-label': 'Fase', on: { change: (e) => { E.faseContatos = e.target.value; conteudo(rota()); } } }, [['', 'Todas as fases'], ...Object.entries(N.FASES_WA)].map(([v, t]) => el('option', { value: v, text: t, selected: fase === v }))),
      el('select', { slot: 'select', 'data-tamanho': 'm', 'data-largura': 'auto', 'aria-label': 'Ordenar', on: { change: (e) => { E.ordemContatos = e.target.value; conteudo(rota()); } } }, [['recente', 'Última mensagem'], ['nome', 'Nome (A → Z)'], ['fase', 'Fase']].map(([v, t]) => el('option', { value: v, text: `Ordenar: ${t}`, selected: ordC === v }))),
      botao('Exportar planilha', { variante: 'fantasma', icone: 'download', on: { click: () => baixarCsv('contatos', ['Contato', 'Fase', 'Situação', 'Caso', 'Última mensagem', 'Não lidas'], lista.map((c) => [semFict(c.nome), N.FASES_WA[c.fase] || c.fase, sit(c)[0], c.caso ? semFict(caso(c.caso)?.apelido || c.caso) : '', c.ultima, c.nao_lidas || 0])) } }),
      el('label', { slot: 'conversation-busca', style: 'margin:0;min-width:200px' }, icone('search'), el('input', { type: 'search', placeholder: 'Buscar pelo nome', 'aria-label': 'Buscar contato pelo nome', value: E.buscaContatos || '', on: { input: (e) => { E.buscaContatos = e.target.value; const pos = e.target.selectionStart; conteudo(rota()); const x = document.querySelector('[aria-label="Buscar contato pelo nome"]'); x?.focus(); x?.setSelectionRange(pos, pos); } } }))),
      lista.length ? el('div', { slot: 'record-table-frame' }, el('table', { slot: 'record-table', 'data-cartoes': '' },
        el('thead', {}, el('tr', {}, ['Contato', 'Fase', 'Situação', 'Caso', 'Última mensagem', 'Não lidas', ''].map((t) => el('th', { scope: 'col' }, t || el('span', { class: 'sr', text: 'Abrir' }))))),
        el('tbody', {}, lista.map((c) => { const [t, est] = sit(c); const k = c.caso ? caso(c.caso) : null; const abrir = () => ir(`atendimento/todas/${encodeURIComponent(c.id)}`);
          return el('tr', { tabindex: '0', 'data-estado': est, on: { click: (e) => { if (!e.target.closest('a')) abrir(); }, keydown: (e) => { if (e.key === 'Enter') abrir(); } } },
            el('td', {}, el('span', { class: 'linha' }, avatar(c.nome, { p: true }), el('strong', {}, ...fict(c.nome)))), el('td', { text: N.FASES_WA[c.fase] || c.fase }), el('td', {}, selo(t, est)),
            el('td', {}, k ? el('a', { href: `#/casos/${encodeURIComponent(k.id)}`, class: 'link-caso' }, ...fict(k.apelido)) : el('span', { class: 'suave', text: 'sem caso' })),
            el('td', { class: 'suave' }, `${c.ultima} · `, el('span', { text: c.previa })), el('td', {}, c.nao_lidas ? contagem(c.nao_lidas, 'novo') : '—'),
            el('td', { slot: 'abrir-celula' }, el('a', { href: `#/atendimento/todas/${encodeURIComponent(c.id)}`, tabindex: '-1', 'aria-label': `Abrir a conversa de ${semFict(c.nome)}` }, icone('maximize-2'))));
        })))) : vazio('Nenhum contato com esse filtro.')];
  }
  function telaMensagens() {
    const l = D.mensagens || [];
    const q = (E.buscaMsg || '').toLowerCase();
    const g = E.grupoMsg || '';
    const vis = l.filter((m) => (!g || grupoMsg(m) === g) && (!q || `${m.nome} ${m.quando} ${m.texto}`.toLowerCase().includes(q)));
    const lista = E.visaoMsg === 'lista';
    const abrir = (m) => previaMensagem(m);
    return [el('div', { slot: 'toolbar' }, el('h1', { text: 'Mensagens do escritório' }), el('span', { class: 'peq suave', text: `${l.length} modelos · use / no compositor` }),
      el('select', { slot: 'select', 'data-tamanho': 'm', 'aria-label': 'Grupo', on: { change: (e) => { E.grupoMsg = e.target.value; conteudo(rota()); } } }, GRUPOS_MSG.map(([v, t]) => el('option', { value: v, text: v ? `${t} (${l.filter((m) => grupoMsg(m) === v).length})` : t, selected: g === v }))),
      el('label', { slot: 'conversation-busca', style: 'margin:0;min-width:240px' }, icone('search'), el('input', { type: 'search', placeholder: 'Buscar por nome, uso ou texto', 'aria-label': 'Buscar mensagem', value: E.buscaMsg || '', on: { input: (e) => { E.buscaMsg = e.target.value; const pos = e.target.selectionStart; conteudo(rota()); const x = document.querySelector('[aria-label="Buscar mensagem"]'); x?.focus(); x?.setSelectionRange(pos, pos); } } })),
      el('span', { class: 'espaco' }),
      el('div', { slot: 'toggle-group', role: 'group', 'aria-label': 'Visão' }, [['cards', 'Cartões', 'layout-grid'], ['lista', 'Lista', 'list']].map(([v, t, ic]) => el('button', { type: 'button', 'aria-pressed': String((E.visaoMsg || 'cards') === v), on: { click: () => { E.visaoMsg = v; conteudo(rota()); } } }, icone(ic), t)))),
      !l.length ? vazio(MODO_API ? 'Nenhuma mensagem em modelos/mensagens.' : 'A demonstração estática não traz as mensagens. Veja no servidor.')
        : lista ? el('div', { slot: 'record-table-frame' }, el('table', { slot: 'record-table' }, el('thead', {}, el('tr', {}, ['Mensagem', 'Quando usar', 'Campos'].map((t) => el('th', { scope: 'col', text: t })))),
          el('tbody', {}, vis.map((m) => el('tr', { tabindex: '0', on: { click: () => abrir(m), keydown: (e) => { if (e.key === 'Enter') abrir(m); } } }, el('td', {}, el('strong', { text: nomeMsg(m) }), el('div', { class: 'peq suave', text: `/${m.nome}` })), el('td', { class: 'peq', text: m.quando || '—' }), el('td', { class: 'peq suave', text: m.campos.length ? m.campos.join(', ') : '—' }))))))
          : el('div', { slot: 'report-corpo' }, el('div', { slot: 'modelos-grade' }, vis.map((m) => el('button', { type: 'button', slot: 'mensagem-cartao', on: { click: () => abrir(m) } },
            el('strong', { text: nomeMsg(m) }), el('code', { class: 'peq', text: `/${m.nome}` }), el('span', { class: 'peq suave', text: m.quando || ' ' }), el('span', { slot: 'mensagem-trecho', text: m.texto.slice(0, 140) }))))),
      el('p', { class: 'peq suave', style: 'padding:0 16px 24px', text: 'Os textos ficam em modelos/mensagens do plugin. O painel não envia: a mensagem entra na sugestão de resposta, e quem envia é a assistente ou a equipe, pelo WhatsApp.' })];
  }
  /**
   * Mensagens agendadas (item 173; LíderHub: lista + Desempenho 7/30/90 dias): as respostas com "Agendar" que ainda não
   * saíram, de todas as conversas, com cancelar (a mesma ação da conversa). Quem envia é o serviço do WhatsApp.
   */
  function telaAgendadas() {
    const lista = D.contatos.flatMap((c) => (c.envios || []).filter((x) => x.agendada).map((x) => ({ c, x }))).sort((a, b) => (a.x.liberar_em || '').localeCompare(b.x.liberar_em || ''));
    const saidas = D.contatos.flatMap((c) => c.agendadas_enviadas || []);
    const periodo = Number(E.periodoAgendadas || 30);
    const noPeriodo = saidas.filter((iso) => Date.now() - Date.parse(iso) <= periodo * DIA_MS).length;
    const quando = (iso) => new Date(iso).toLocaleString('pt-BR', { weekday: 'short', day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' });
    return [el('div', { slot: 'toolbar' }, el('h1', { text: 'Mensagens agendadas' }),
      el('span', { class: 'peq suave', text: `${lista.length} na fila` })),
      el('div', { slot: 'report-corpo' },
        el('section', { 'aria-label': 'Desempenho' }, el('div', { slot: 'report-section-head' }, el('h2', { text: 'Desempenho' }), dica('Quantas mensagens agendadas o serviço do WhatsApp já enviou no período. Agendada fora da janela de 24 h espera a pessoa escrever de novo.')),
          el('div', { slot: 'filter-pills', role: 'group', 'aria-label': 'Período' }, [7, 30, 90].map((n) => el('button', { type: 'button', slot: 'filter-pill', 'aria-pressed': String(periodo === n), on: { click: () => { E.periodoAgendadas = n; conteudo(rota()); } } }, `${n} dias`))),
          el('div', { slot: 'report-numeros' },
            cartaoNumero({ ic: 'send', rotulo: 'Enviadas', valor: noPeriodo, apoio: `nos últimos ${periodo} dias`, texto: 'Contadas pelo dia em que o serviço enviou.' }),
            cartaoNumero({ ic: 'calendar-clock', rotulo: 'Na fila', valor: lista.length, apoio: 'esperando a hora', texto: 'É o estado de agora: não muda com o período.' }))),
        el('section', { 'aria-label': 'Na fila' }, el('h2', { slot: 'report-section-head', text: 'Na fila' }),
          lista.length ? el('div', { slot: 'record-table-frame' }, el('table', { slot: 'record-table', 'data-cartoes': '' },
            el('thead', {}, el('tr', {}, ['Contato', 'Sai em', 'Mensagem', 'Quem agendou', ''].map((t) => el('th', { scope: 'col', text: t })))),
            el('tbody', {}, lista.map(({ c, x }) => el('tr', {},
              el('td', {}, el('a', { href: `#/atendimento/todas/${encodeURIComponent(c.id)}`, class: 'linha' }, avatar(c.nome, { p: true }), el('strong', {}, ...fict(c.nome)))),
              el('td', { text: x.liberar_em ? quando(x.liberar_em) : '—' }), el('td', { class: 'peq', text: x.texto.length > 120 ? `${x.texto.slice(0, 120)}…` : x.texto }), el('td', { text: semFict(x.por) }),
              el('td', {}, botao('Cancelar', { variante: 'fantasma', escrita: true, compacto: true, icone: 'x', on: { click: () => cancelarEnvio(c, x.id, x.texto) } })))))))
            : vazio('Nada agendado.', el('a', { slot: 'button', 'data-variante': 'contorno', href: '#/atendimento/equipe' }, icone('message-square'), 'Ir às conversas com a equipe'), 'as respostas agendadas pela conversa: assuma, escreva e, em Enviar…, escolha Agendar.')))];
  }
  function previaMensagem(m) {
    const contatoSel = el('select', { slot: 'select', 'aria-label': 'Contato para preencher a prévia' }, el('option', { value: '', text: 'Sem contato (mostra os campos)' }), D.contatos.map((c) => el('option', { value: c.id, text: semFict(c.nome) })));
    const tela = el('div', {});
    const desenharP = () => { const c = contato(contatoSel.value); tela.replaceChildren(el('div', { slot: 'celular' }, bolhaWhatsApp(c ? resolverVariaveis(m.texto, c) : m.texto.replace(/\{\{\s*([^}]+?)\s*\}\}/g, '[$1]')))); };
    contatoSel.addEventListener('change', desenharP);
    const d = el('dialog', { slot: 'dialog', 'data-largo': true, 'aria-labelledby': 'dlg-t' }, el('form', { method: 'dialog' },
      el('div', { slot: 'dialog-corpo' }, el('h2', { id: 'dlg-t', text: nomeMsg(m) }), el('p', { class: 'peq suave', text: `/${m.nome}${m.quando ? ` · ${m.quando}` : ''}` }),
        el('div', { slot: 'mensagem-previa' }, el('div', {}, campo('Prévia com o contato', contatoSel), tela),
          el('div', {}, el('div', { slot: 'onde-entra' }, icone('route'), el('div', {}, el('strong', { text: `Onde entra no processo: ${ONDE_ENTRA_MSG[grupoMsg(m)][0]}` }), el('p', { class: 'peq suave', text: ONDE_ENTRA_MSG[grupoMsg(m)][1] }))),
            camposDoModelo([...m.texto.matchAll(/\{\{\s*([^}]+?)\s*\}\}/g)].map((x) => x[1]), () => d.close()), textoComLacunas(m.texto)))),
      el('div', { slot: 'dialog-pe' }, el('button', { slot: 'button', 'data-variante': 'contorno', type: 'submit' }, 'Fechar'),
        el('button', { slot: 'button', 'data-variante': 'primario', type: 'button', on: { click: () => { const c = contato(contatoSel.value); copiar(c ? resolverVariaveis(m.texto, c) : m.texto, 'Texto copiado.'); } } }, icone('copy'), 'Copiar o texto'))));
    d.addEventListener('close', () => d.remove());
    document.body.append(d); d.showModal(); desenharP();
  }
  /** "Testar a assistente" (item 62): monta `adv whatsapp simular` (modelo falso, sem rede) para copiar. */
  function testarAssistente() {
    const msg = el('textarea', { rows: 3, maxlength: '600', placeholder: 'Ex.: Oi, minha mãe tem 70 anos e nunca contribuiu. Tem direito a algum benefício?' });
    dialogoComando({ titulo: 'Testar a assistente', descricao: 'Simula uma mensagem de cliente com o modelo falso, sem rede e sem enviar nada. Mostra a resposta e se passaria para uma pessoa.',
      campos: [campo('Mensagem do cliente', msg)], montar: () => `adv whatsapp simular ${aspas(msg.value.trim() || '<mensagem>')}`,
      aviso: 'Rode no terminal do escritório. Para testar com o modelo real, use o roteiro de whatsapp/roteiro-de-teste.md.',
      pendencia: () => (msg.value.trim() ? '' : 'a mensagem do cliente'),
      rodar: { rotulo: 'Simular', icone: 'bot', aviso: 'Nada é enviado nem gravado. É a assistente de teste (sem rede): para testar com o modelo real, use o roteiro de whatsapp/roteiro-de-teste.md.',
        pedido: () => ({ acao: 'simular', texto: msg.value.trim() }),
        mostrar: (r) => {
          const x = r?.resultado || {};
          return [el('h3', { style: 'margin-top:4px', text: 'Resposta da assistente' }),
            ...(x.enviar?.length ? x.enviar.map((t) => el('p', { slot: 'balao-simulado', text: t })) : [el('p', { class: 'suave', text: 'Sem resposta: a conversa iria para uma pessoa da equipe.' })]),
            x.eventos?.length ? el('ul', { class: 'peq suave' }, x.eventos.map((e) => el('li', { text: `${e.tipo}${e.motivo ? `: ${e.motivo}` : ''}` }))) : null].filter(Boolean);
        } } });
  }
  function usarModelo(m) {
    const casoSel = el('select', { slot: 'select' }, ativos().map((c) => el('option', { value: c.id, text: semFict(c.apelido) })));
    dialogoComando({ titulo: 'Usar o modelo num caso', descricao: m, campos: [campo('Caso', casoSel)],
      montar: () => `adv peca nova --caso casos/${casoSel.value} --modelo ${m}`, aviso: 'Cria a peça no caso, com os campos preenchidos e as [lacuna] no que faltar. O painel não cria: rode no terminal.',
      pendencia: () => (casoSel.value ? '' : 'o caso'),
      rodar: { rotulo: 'Criar a peça', icone: 'file-plus', aviso: 'Cria a peça no caso, com os campos preenchidos e as [lacuna] no que faltar.',
        pedido: () => ({ acao: 'peca_nova', caso: casoSel.value, modelo: m }),
        // Com lacunas, dá para pedir ao redator (equipe de IA, pelo executor) que complete com o que está no caso.
        mostrar: (r) => {
          const x = r?.resultado || {}; const id = casoSel.value;
          return [el('p', { class: 'linha', 'data-estado': 'assinado' }, icone('circle-check'), `Peça criada: ${x.arquivo || 'na pasta do caso'}.`),
            el('div', { class: 'linha', style: 'gap:8px;flex-wrap:wrap' },
              el('a', { slot: 'button', 'data-variante': 'contorno', href: `#/casos/${encodeURIComponent(id)}/arquivos` }, icone('folder-open'), 'Abrir no caso'),
              x.lacunas ? botao(`Pedir ao redator para completar (${x.lacunas} lacuna${x.lacunas > 1 ? 's' : ''})`, { variante: 'contorno', icone: 'send', escrita: true,
                on: { click: (e) => { e.currentTarget.disabled = true; fazer('', { acao: 'pedido', caso: id, agente: 'redator', texto: `Completar as lacunas da peça ${x.arquivo} (modelo ${m}) com o que está no caso; o que não houver no caso fica como [lacuna].` }).catch(() => { e.currentTarget.disabled = false; }); } } }) : null)];
        } } });
  }

