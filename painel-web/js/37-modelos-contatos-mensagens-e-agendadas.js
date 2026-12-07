  /** Contatos do WhatsApp (item 37): lista só de leitura, com fase, situação, caso e última mensagem. */
  /**
   * Colunas de Contatos (itens 297 a 299, LíderHub: Canal, Conversas, Criado em e [Colunas visíveis]). "Contato" não sai;
   * Atendimentos e Primeiro contato ficam escondidas por padrão.
   */
  const COLUNAS_CONTATOS = [
    { id: 'canal', nome: 'Canal' },
    { id: 'fase', nome: 'Fase' },
    { id: 'situacao', nome: 'Situação' },
    { id: 'caso', nome: 'Caso' },
    { id: 'ultima', nome: 'Última mensagem' },
    { id: 'nao_lidas', nome: 'Não lidas' },
    { id: 'atendimentos', nome: 'Atendimentos', padrao: false },
    { id: 'primeiro', nome: 'Primeiro contato', padrao: false },
  ];
  const chaveColContatos = () => `adv-colunas-contatos:${D.usuario?.login || 'demo'}`;
  function colunasContatos() {
    try { const v = JSON.parse(localStorage.getItem(chaveColContatos()) || 'null'); if (Array.isArray(v)) return COLUNAS_CONTATOS.map((k) => k.id).filter((id) => v.includes(id)); } catch { /* padrão */ }
    return COLUNAS_CONTATOS.filter((k) => k.padrao !== false).map((k) => k.id);
  }
  function abrirColunasContatos(ancora) {
    popoverEm(ancora, 'colunas', 'Colunas visíveis', (redesenhar) => {
      const vis = colunasContatos();
      const salvar = (l) => { try { localStorage.setItem(chaveColContatos(), JSON.stringify(l)); } catch { /* só nesta aba */ } conteudo(rota()); redesenhar(); };
      return [el('div', { slot: 'menu-cabecalho', 'data-titulo': true }, el('strong', { text: 'Colunas visíveis' })),
        el('div', { slot: 'menu-item', 'aria-disabled': 'true', class: 'suave' }, icone('lock'), 'Contato (sempre)'),
        COLUNAS_CONTATOS.map((k) => el('label', { slot: 'menu-item' }, el('input', { type: 'checkbox', checked: vis.includes(k.id), on: { change: (e) => salvar(e.target.checked ? [...vis, k.id] : vis.filter((id) => id !== k.id)) } }), k.nome)),
        el('div', { slot: 'menu-separador' }),
        el('button', { type: 'button', slot: 'menu-item', on: { click: () => { try { localStorage.removeItem(chaveColContatos()); } catch { /* nada */ } conteudo(rota()); redesenhar(); } } }, icone('rotate-ccw'), 'Restaurar padrão')];
    }, 240);
  }
  /** Quantos atendimentos a pessoa teve: os resolvidos e o aberto, se a última mensagem veio depois da última resolução. */
  const atendimentosDe = (c) => { const r = c.resolucoes || []; const ult = r.at(-1)?.em || ''; return r.length + (!ult || (c.ultima_entrada || '') > ult ? 1 : 0); };
  function telaContatos() {
    const q = (E.buscaContatos || '').toLowerCase();
    const fase = E.faseContatos || '';
    const ordC = E.ordemContatos || 'recente';
    const lista = D.contatos.filter((c) => (!fase || c.fase === fase) && (!q || semFict(c.nome).toLowerCase().includes(q)))
      .sort((a, b) => (ordC === 'nome' ? semFict(a.nome).localeCompare(semFict(b.nome), 'pt-BR') : ordC === 'fase' ? Object.keys(N.FASES_WA).indexOf(a.fase) - Object.keys(N.FASES_WA).indexOf(b.fase) : (b.ultima_em || "").localeCompare(a.ultima_em || "")));
    const sit = (c) => (c.estado === 'ia' ? ['Com a assistente', null] : c.estado === 'equipe' ? [`Com ${semFict(c.com)}`, null] : [c.urgente ? 'Urgente: esperando uma pessoa' : 'Esperando uma pessoa', c.urgente ? 'urgente' : 'pendente']);
    const ultima = (c) => [c.ultima, previaLegivel(c.previa)].filter(Boolean).join(' · ');
    const canal = (c) => (c.canal ? nomeDoCanal(c.canal).replace(/^número /, '') : '—');
    const vis = colunasContatos();
    const cols = COLUNAS_CONTATOS.filter((k) => vis.includes(k.id));
    const celula = {
      canal: (c) => el('td', { class: 'suave', text: canal(c) }),
      fase: (c) => el('td', { text: N.FASES_WA[c.fase] || c.fase }),
      situacao: (c) => { const [t, est] = sit(c); return el('td', {}, selo(t, est)); },
      caso: (c) => { const k = c.caso ? caso(c.caso) : null; return el('td', {}, k ? el('a', { href: `#/casos/${encodeURIComponent(k.id)}`, class: 'link-caso' }, ...fict(k.apelido)) : el('span', { class: 'suave', text: 'sem caso' })); },
      ultima: (c) => el('td', { class: 'suave', 'data-trunca': '', title: ultima(c) || null, text: ultima(c) || '—' }),
      nao_lidas: (c) => el('td', {}, c.nao_lidas ? contagem(c.nao_lidas, 'novo') : '—'),
      atendimentos: (c) => el('td', { text: String(atendimentosDe(c)) }),
      primeiro: (c) => el('td', { class: 'suave', title: c.criado_em ? dataHoraCompleta(c.criado_em) : null, text: c.criado_em ? dataBR(c.criado_em) : '—' }),
    };
    const titulos = ['Contato', ...cols.map((k) => k.nome), ''];
    const ver = (c) => ({ Contato: semFict(c.nome), Canal: canal(c), Fase: N.FASES_WA[c.fase] || c.fase, 'Situação': sit(c)[0], Caso: c.caso ? semFict(caso(c.caso)?.apelido || c.caso) : '', 'Última mensagem': ultima(c), 'Não lidas': c.nao_lidas || 0, Atendimentos: atendimentosDe(c), 'Primeiro contato': c.criado_em ? dataBR(c.criado_em) : '' });
    return [el('div', { slot: 'toolbar' }, el('h1', { text: 'Contatos' }), el('span', { class: 'peq suave', text: `${D.contatos.length} contatos` }),
      el('select', { slot: 'select', 'data-tamanho': 'm', 'aria-label': 'Fase', on: { change: (e) => { E.faseContatos = e.target.value; conteudo(rota()); } } }, [['', 'Todas as fases'], ...Object.entries(N.FASES_WA)].map(([v, t]) => el('option', { value: v, text: t, selected: fase === v }))),
      el('select', { slot: 'select', 'data-tamanho': 'm', 'data-largura': 'auto', 'aria-label': 'Ordenar', on: { change: (e) => { E.ordemContatos = e.target.value; conteudo(rota()); } } }, [['recente', 'Última mensagem'], ['nome', 'Nome (A → Z)'], ['fase', 'Fase']].map(([v, t]) => el('option', { value: v, text: `Ordenar: ${t}`, selected: ordC === v }))),
      el('label', { slot: 'conversation-busca', style: 'margin:0;min-width:200px' }, icone('search'), el('input', { type: 'search', placeholder: 'Buscar pelo nome', 'aria-label': 'Buscar contato pelo nome', value: E.buscaContatos || '', on: { input: (e) => { E.buscaContatos = e.target.value; const pos = e.target.selectionStart; conteudo(rota()); const i = document.querySelector('[aria-label="Buscar contato pelo nome"]'); i?.focus(); i?.setSelectionRange(pos, pos); } } })),
      el('span', { class: 'espaco' }),
      botao('Exportar planilha', { variante: 'fantasma', icone: 'download', on: { click: () => baixarCsv('contatos', titulos.slice(0, -1), lista.map((c) => titulos.slice(0, -1).map((t) => ver(c)[t]))) } }),
      botao('Colunas visíveis', { variante: 'fantasma', soIcone: true, icone: 'columns-3', on: { click: (e) => abrirColunasContatos(e.currentTarget) } })),
      lista.length ? el('div', { slot: 'record-table-frame', 'data-cabe': '' }, el('table', { slot: 'record-table', 'data-cartoes': '', 'data-tabela': 'contatos' },
        el('thead', {}, el('tr', {}, titulos.map((t) => el('th', { scope: 'col', 'data-abrir': t ? null : '' }, t || el('span', { class: 'sr', text: 'Abrir' }))))),
        el('tbody', {}, lista.map((c) => { const est = sit(c)[1]; const abrir = () => ir(`atendimento/todas/${encodeURIComponent(c.id)}`);
          // Linha que abre (item 302): cursor de clique, Enter abre; o nome é o link.
          return el('tr', { tabindex: '0', 'data-abre': '', 'data-estado': est, on: { click: (e) => { if (!e.target.closest('a')) abrir(); }, keydown: (e) => { if (e.key === 'Enter' && e.target === e.currentTarget) abrir(); } } },
            el('td', {}, el('span', { class: 'linha' }, avatar(c.nome, { p: true }), el('strong', {}, ...fict(c.nome)))),
            ...cols.map((k) => celula[k.id](c)),
            el('td', { slot: 'abrir-celula', 'data-abrir': '' }, el('a', { href: `#/atendimento/todas/${encodeURIComponent(c.id)}`, tabindex: '-1', 'aria-label': `Abrir a conversa de ${semFict(c.nome)}` }, icone('maximize-2'))));
        }))))
        : D.contatos.length ? vazio('Nenhum contato com esse filtro.')
          : vazioComPrevia(titulos, 'Nenhum contato ainda.', null, 'cada pessoa que escreve no WhatsApp do escritório vira um contato (um por telefone). O caso nasce em Casos › Novo caso.')];
  }
  function telaMensagens() {
    const l = D.mensagens || [];
    const q = (E.buscaMsg || '').toLowerCase();
    const g = E.grupoMsg || '';
    const vis = l.filter((m) => (!g || grupoMsg(m) === g) && (!q || `${m.nome} ${m.quando} ${m.texto}`.toLowerCase().includes(q)));
    const lista = E.visaoMsg === 'lista';
    const abrir = (m) => previaMensagem(m);
    // Auditoria visual (07/12/2026): a nota ia fora da área que rola e, no celular, ficava presa embaixo cortando os
    // cartões; agora vem no fim da lista.
    const notaMsg = () => el('p', { class: 'peq suave', style: 'padding:16px 0 24px', text: 'Os textos são os modelos de mensagem do plugin. O painel não envia: a mensagem entra na sugestão de resposta, e quem envia é a assistente ou a equipe, pelo WhatsApp.' });
    return [el('div', { slot: 'toolbar' }, el('h1', { text: 'Mensagens do escritório' }), el('span', { class: 'peq suave', text: `${l.length} modelos · use / no compositor` }),
      el('select', { slot: 'select', 'data-tamanho': 'm', 'aria-label': 'Grupo', on: { change: (e) => { E.grupoMsg = e.target.value; conteudo(rota()); } } }, GRUPOS_MSG.map(([v, t]) => el('option', { value: v, text: v ? `${t} (${l.filter((m) => grupoMsg(m) === v).length})` : t, selected: g === v }))),
      el('label', { slot: 'conversation-busca', style: 'margin:0;min-width:240px' }, icone('search'), el('input', { type: 'search', placeholder: 'Buscar por nome, uso ou texto', 'aria-label': 'Buscar mensagem', value: E.buscaMsg || '', on: { input: (e) => { E.buscaMsg = e.target.value; const pos = e.target.selectionStart; conteudo(rota()); const x = document.querySelector('[aria-label="Buscar mensagem"]'); x?.focus(); x?.setSelectionRange(pos, pos); } } })),
      el('span', { class: 'espaco' }),
      el('div', { slot: 'toggle-group', role: 'group', 'aria-label': 'Visão' }, [['cards', 'Cartões', 'layout-grid'], ['lista', 'Lista', 'list']].map(([v, t, ic]) => el('button', { type: 'button', 'aria-pressed': String((E.visaoMsg || 'cards') === v), on: { click: () => { E.visaoMsg = v; conteudo(rota()); } } }, icone(ic), t)))),
      !l.length ? vazio(MODO_API ? 'Nenhuma mensagem em modelos/mensagens.' : 'A demonstração estática não traz as mensagens. Veja no servidor.')
        : lista ? el('div', { slot: 'record-table-frame' }, el('table', { slot: 'record-table' }, el('thead', {}, el('tr', {}, ['Mensagem', 'Quando usar', 'Campos'].map((t) => el('th', { scope: 'col', text: t })))),
          el('tbody', {}, vis.map((m) => el('tr', { tabindex: '0', on: { click: () => abrir(m), keydown: (e) => { if (e.key === 'Enter') abrir(m); } } }, el('td', {}, el('strong', { text: nomeMsg(m) }), el('div', { class: 'peq suave', text: `/${m.nome}` })), el('td', { class: 'peq', text: quandoSemComando(m.quando) || '—' }), el('td', { class: 'peq suave', text: m.campos.length ? m.campos.join(', ') : '—' }))))), notaMsg())
          // Itens 350 a 352: prévia limpa com as variáveis em fichas, "quando usar" sem comando e ⋯ por cartão.
          : el('div', { slot: 'report-corpo' }, el('div', { slot: 'modelos-grade' }, vis.map((m) => el('div', { slot: 'mensagem-cartao', role: 'button', tabindex: '0', 'data-cartao-msg': m.nome,
              on: { click: (e) => { if (!e.target.closest('[slot="coluna-menu"]')) abrir(m); }, keydown: (e) => { if (e.target === e.currentTarget && (e.key === 'Enter' || e.key === ' ')) { e.preventDefault(); abrir(m); } } } },
            el('div', { class: 'linha', style: 'justify-content:space-between;gap:8px' }, el('strong', { text: nomeMsg(m) }),
              el('button', { type: 'button', slot: 'coluna-menu', 'aria-label': `Ações de ${nomeMsg(m)}`, 'aria-haspopup': 'menu', on: { click: (e) => { e.stopPropagation(); popoverEm(e.currentTarget, 'msg', nomeMsg(m), (_r, fechar) => [
                el('button', { type: 'button', slot: 'menu-item', on: { click: () => { fechar(); copiar(m.texto, 'Texto copiado. As variáveis ({{…}}) ficam para preencher.'); } } }, icone('copy'), 'Copiar o texto'),
                el('button', { type: 'button', slot: 'menu-item', on: { click: () => { fechar(); abrir(m); } } }, icone('maximize-2'), 'Ver inteira'),
                el('button', { type: 'button', slot: 'menu-item', on: { click: () => { fechar(); copiar(`/${m.nome}`, 'Atalho copiado: digite no compositor da conversa.'); } } }, icone('hash'), 'Copiar o atalho'),
              ], 220); } } }, icone('ellipsis'))),
            el('code', { class: 'peq', text: `/${m.nome}` }), el('span', { class: 'peq suave', text: quandoSemComando(m.quando) || ' ' }),
            el('span', { slot: 'mensagem-trecho' }, ...partesDaPrevia(m.texto, 150).map((p) => (p.v ? el('span', { slot: 'chip-variavel', title: `{{${p.v}}}`, text: p.nome }) : p.t)))))), notaMsg()),
    ];
  }
  /**
   * Mensagens agendadas (item 173; LíderHub: lista + Desempenho 7/30/90 dias): as respostas com "Agendar" que ainda não
   * saíram, de todas as conversas, com cancelar (a mesma ação da conversa). Quem envia é o serviço do WhatsApp.
   */
  function telaAgendadas() {
    const eu = semFict(D.usuario?.nome || '');
    const q = new URLSearchParams(location.hash.split('?')[1] || '');
    const vista = q.get('vista') === 'desempenho' ? 'desempenho' : 'fila';
    const soMinhas = Boolean(E.agendadasMinhas);
    const canalF = E.agendadasCanal || '';
    const todas = D.contatos.flatMap((c) => (c.envios || []).filter((x) => x.agendada).map((x) => ({ c, x }))).sort((a, b) => (a.x.liberar_em || '').localeCompare(b.x.liberar_em || ''));
    const lista = todas.filter(({ c, x }) => (!soMinhas || semFict(x.por) === eu) && (!canalF || (c.canal || 'principal') === canalF));
    const canais = [...new Set(todas.map(({ c }) => c.canal || 'principal'))];
    const ligados = [soMinhas, canalF].filter(Boolean).length;
    const saidas = D.contatos.flatMap((c) => c.agendadas_enviadas || []);
    const periodo = Number(E.periodoAgendadas || 30);
    const noPeriodo = saidas.filter((iso) => Date.now() - Date.parse(iso) <= periodo * DIA_MS).length;
    const quando = (iso) => new Date(iso).toLocaleString('pt-BR', { weekday: 'short', day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' });
    const mudarVista = (v) => { location.hash = `#/atendimento/agendadas${v === 'fila' ? '' : `?vista=${v}`}`; };
    // Fila e Desempenho em abas (item 272), com a vista no endereço; a fila tem os filtros (274) e o canal de saída (275).
    const abas = el('div', { slot: 'tabs', role: 'tablist', 'aria-label': 'Mensagens agendadas', style: 'border:0;padding:0;background:none;position:static' },
      [['fila', 'Fila', todas.length], ['desempenho', 'Desempenho', null]].map(([v, t, n]) =>
        el('button', { type: 'button', role: 'tab', 'aria-selected': String(vista === v), on: { click: () => mudarVista(v) } }, t, n != null ? [' ', contagem(n)] : null)));
    const colunas = ['Contato', 'Sai em', 'Sai pelo', 'Mensagem', 'Quem agendou', ''];
    const fila = [
      el('div', { slot: 'filter-pills', role: 'group', 'aria-label': `Filtros${ligados ? ` (${ligados} ligado${ligados > 1 ? 's' : ''})` : ''}`, style: 'padding:0 16px' },
        el('button', { type: 'button', slot: 'filter-pill', 'aria-pressed': String(soMinhas), on: { click: () => { E.agendadasMinhas = !soMinhas; conteudo(rota()); } } }, icone('user'), 'Só as minhas'),
        canais.length > 1 || canalF ? el('select', { slot: 'select', 'data-tamanho': 'm', 'data-largura': 'auto', 'aria-label': 'Canal', on: { change: (e) => { E.agendadasCanal = e.target.value; conteudo(rota()); } } },
          [['', 'Todos os canais'], ...canais.map((k) => [k, nomeDoCanal(k).replace(/^número /, '')])].map(([v, t]) => el('option', { value: v, text: v ? `Canal: ${t}` : t, selected: canalF === v }))) : null,
        ligados ? botao(`Limpar filtros (${ligados})`, { variante: 'fantasma', compacto: true, icone: 'x', on: { click: () => { E.agendadasMinhas = false; E.agendadasCanal = ''; conteudo(rota()); } } }) : null),
      lista.length ? el('div', { slot: 'record-table-frame', 'data-cabe': '' }, el('table', { slot: 'record-table', 'data-cartoes': '' },
        el('thead', {}, el('tr', {}, colunas.map((t) => el('th', { scope: 'col' }, t || el('span', { class: 'sr', text: 'Ações' }))))),
        el('tbody', {}, lista.map(({ c, x }) => el('tr', {},
          el('td', {}, el('a', { href: `#/atendimento/todas/${encodeURIComponent(c.id)}`, class: 'linha' }, avatar(c.nome, { p: true }), el('strong', {}, ...fict(c.nome)))),
          el('td', { style: 'white-space:nowrap', text: x.liberar_em ? quando(x.liberar_em) : '—' }),
          el('td', { class: 'suave', text: nomeDoCanal(c.canal || 'principal').replace(/^número /, '') }),
          el('td', { class: 'peq', 'data-trunca': '', title: x.texto, text: x.texto }), el('td', { text: semFict(x.por) }),
          el('td', {}, botao('Cancelar', { variante: 'fantasma', escrita: true, compacto: true, icone: 'x', on: { click: () => cancelarEnvio(c, x.id, x.texto) } })))))))
        : todas.length ? vazio('Nenhuma agendada com esses filtros.')
          : vazioComPrevia(colunas, 'Nada agendado.', el('a', { slot: 'button', 'data-variante': 'contorno', href: '#/atendimento/equipe' }, icone('message-square'), 'Ir às conversas com a equipe'), 'as respostas agendadas pela conversa: assuma, escreva e, em Enviar…, escolha Agendar.')];
    const desempenho = [el('section', { 'aria-label': 'Desempenho' }, el('div', { slot: 'report-section-head' }, el('h2', { text: 'Desempenho' }), dica('Quantas mensagens agendadas o serviço do WhatsApp já enviou no período. Agendada fora da janela de 24 h espera a pessoa escrever de novo.')),
      el('div', { slot: 'filter-pills', role: 'group', 'aria-label': 'Período' }, [7, 30, 90].map((n) => el('button', { type: 'button', slot: 'filter-pill', 'aria-pressed': String(periodo === n), on: { click: () => { E.periodoAgendadas = n; conteudo(rota()); } } }, `${n} dias`))),
      // O que o período cobre (item 273).
      el('p', { class: 'peq suave', text: `Enviadas: as que saíram nos últimos ${periodo} dias. Na fila: as de agora, que não mudam com o período.` }),
      el('div', { slot: 'report-numeros' },
        cartaoNumero({ ic: 'send', rotulo: 'Enviadas', valor: noPeriodo, apoio: `nos últimos ${periodo} dias`, texto: 'Contadas pelo dia em que o serviço enviou.' }),
        cartaoNumero({ ic: 'calendar-clock', rotulo: 'Na fila', valor: todas.length, apoio: 'agora', texto: 'É o estado de agora: não muda com o período.' })))];
    return [el('div', { slot: 'toolbar' }, el('h1', { text: 'Mensagens agendadas' }), abas,
      el('span', { class: 'peq suave', text: vista === 'fila' ? `${lista.length}${ligados ? ` de ${todas.length}` : ''} na fila` : '' })),
      el('div', { slot: 'report-corpo' }, vista === 'fila' ? fila : desempenho)];
  }
  function previaMensagem(m) {
    const contatoSel = el('select', { slot: 'select', 'aria-label': 'Contato para preencher a prévia' }, el('option', { value: '', text: 'Sem contato (mostra os campos)' }), D.contatos.map((c) => el('option', { value: c.id, text: semFict(c.nome) })));
    const tela = el('div', {});
    const desenharP = () => { const c = contato(contatoSel.value); tela.replaceChildren(el('div', { slot: 'celular' }, bolhaWhatsApp(c ? resolverVariaveis(m.texto, c) : m.texto.replace(/\{\{\s*([^}]+?)\s*\}\}/g, '[$1]')))); };
    contatoSel.addEventListener('change', desenharP);
    const d = el('dialog', { slot: 'dialog', 'data-largo': true, 'aria-labelledby': 'dlg-t' }, el('form', { method: 'dialog' },
      el('div', { slot: 'dialog-corpo' }, el('h2', { id: 'dlg-t', text: nomeMsg(m) }), el('p', { class: 'peq suave', text: `/${m.nome}${m.quando ? ` · ${quandoSemComando(m.quando)}` : ''}` }),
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

