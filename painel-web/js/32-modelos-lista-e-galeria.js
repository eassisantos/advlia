  // ---------- Modelos de peças (item 18: lista do adv peca modelos, com o comando para usar num caso) ----------
  const detalheModelo = (m) => (D.modelos_detalhe || []).find((x) => x.id === m) || { id: m, grupo: m.split('/')[0], origem: 'plugin', etiquetas: [], arquivado: false, do_pacote: false };
  const ehAdvogada = () => !MODO_API || SESSAO?.papel === 'advogada';
  // Quem decide a aprovação é sempre a advogada: para a equipe, "você" vira "a advogada" (auditoria de 05/12/2026).
  const aguardaQuem = () => (ehAdvogada() ? 'Aguarda você' : 'Aguarda a advogada');
  const aguardandoQuem = () => (ehAdvogada() ? 'Aguardando você' : 'Aguardando a advogada');
  function etiquetarModeloTela(m) {
    const d0 = detalheModelo(m);
    const inp = el('input', { maxlength: '260', value: d0.etiquetas.join(', '), placeholder: 'Ex.: BPC, administrativo' });
    const todas = [...new Set((D.modelos_detalhe || []).flatMap((x) => x.etiquetas))].sort();
    dialogo({ titulo: `Etiquetas: ${nomeModelo(m)}`, descricao: 'Separe por vírgula (até 8). Servem para filtrar a lista de modelos.', confirmar: 'Salvar',
      campos: [campo('Etiquetas', inp), todas.length ? el('p', { class: 'peq suave', text: `Já usadas no escritório: ${todas.join(', ')}.` }) : el('p', { class: 'peq suave', text: 'Nenhuma etiqueta ainda: a primeira nasce aqui.' })],
      comando: () => `adv peca modelo etiquetas --modelo ${m} --etiquetas "${inp.value}"`,
      pedido: () => ({ acao: 'modelo_etiquetas', modelo: m, etiquetas: inp.value.split(',').map((x) => x.trim()).filter(Boolean) }) });
  }
  /**
   * Novo modelo: pede o nome e o grupo. Pelo menu "Novo modelo" (LíderHub: Partir de um modelo › ou › Criar do zero) e
   * pelo ⋯ do cartão, o ponto de partida já vem escolhido e o seletor "Como começar" some.
   */
  function novoModeloTela(de = '', { escolher = true } = {}) {
    const nome = el('input', { required: true, maxlength: '80', placeholder: 'Ex.: Contrato de honorários rural', value: de && !escolher ? `${nomeModelo(de)} (escritório)` : '' });
    const grupos = [...new Set([...Object.keys(GRUPOS_MODELO), ...(D.modelos || []).map((x) => x.split('/')[0])])];
    const grupo = el('select', {}, grupos.map((g) => el('option', { value: g, text: nomeGrupoModelo(g), selected: g === (de ? de.split('/')[0] : 'escritorio') })));
    const origem = el('select', {}, el('option', { value: '', text: 'Criar do zero (título, campos de partida e fecho)' }), (D.modelos || []).map((x) => el('option', { value: x, text: `Partir de: ${nomeModelo(x)} (${nomeGrupoModelo(x.split('/')[0])})`, selected: x === de })));
    dialogo({ titulo: escolher ? 'Novo modelo' : de ? `Partir de: ${nomeModelo(de)}` : 'Criar do zero',
      descricao: escolher ? 'Partir de um modelo faz uma cópia para o escritório; o original fica como está. Depois, o editor abre.'
        : de ? 'Uma cópia vem para o escritório e abre no editor. O original fica como está.' : 'O editor abre com um título, campos de partida e o fecho.',
      confirmar: escolher ? 'Criar' : 'Criar e abrir',
      campos: [escolher ? campo('Como começar', origem) : null, campo('Nome do modelo', nome), campo('Grupo', grupo)].filter(Boolean),
      comando: () => `adv peca modelo novo --nome "${nome.value}" --grupo ${grupo.value}${origem.value ? ` --de ${origem.value}` : ''}`,
      pedido: () => ({ acao: 'modelo_novo', nome: nome.value.trim(), grupo: grupo.value, ...(origem.value ? { de: origem.value } : {}) }),
      depois: (r) => { if (r.resultado?.modelo) ir(`documentos/modelos/editar/${r.resultado.modelo}`); } });
  }
  /** Menu do [Novo modelo] (LíderHub `create-menu`): o caminho recomendado grande, "ou", e o outro pequeno. */
  function menuNovoModelo(ancora) {
    popoverEm(ancora, 'criar-modelo', 'Novo modelo', (r, fechar) => [
      el('button', { type: 'button', slot: 'criar-principal', on: { click: () => { fechar(); galeriaModelos(); } } }, icone('layout-dashboard'),
        el('span', {}, el('strong', { text: 'Partir de um modelo' }), el('span', { class: 'peq suave', text: 'Um do plugin ou um do escritório, como ponto de partida.' }))),
      el('div', { slot: 'criar-ou', 'aria-hidden': 'true' }, el('span'), el('small', { text: 'ou' }), el('span')),
      el('div', { slot: 'criar-outros' }, botao('Criar do zero', { variante: 'contorno', compacto: true, icone: 'file-plus', on: { click: () => { fechar(); novoModeloTela('', { escolher: false }); } } })),
    ], 336);
  }
  /**
   * "Partir de um modelo" (LíderHub: galeria com busca, "Prontos" e "Do escritório", cartões com a 1ª página):
   * escolher abre o nome da cópia; o original não muda.
   */
  function galeriaModelos() {
    const todos = (D.modelos_detalhe?.length ? D.modelos_detalhe : (D.modelos || []).map((m) => detalheModelo(m))).filter((x) => !x.arquivado);
    const busca = el('input', { type: 'search', placeholder: 'Buscar modelo', 'aria-label': 'Buscar na galeria de modelos' });
    const corpoG = el('div', { slot: 'galeria-modelos' });
    const d = el('dialog', { slot: 'dialog', 'data-largo': true, 'data-galeria': true, 'aria-labelledby': 'dlg-t' });
    const cartaoG = (x) => el('button', { type: 'button', slot: 'galeria-cartao', on: { click: () => { d.close(); novoModeloTela(x.id, { escolher: false }); } } },
      el('span', { slot: 'galeria-folha', 'aria-hidden': 'true' }, el('b', { text: nomeModelo(x.id).toUpperCase() }), ...Array.from({ length: 9 }, (_, i) => el('i', { style: `width:${[94, 88, 96, 70, 90, 84, 92, 66, 48][i]}%`, 'data-campo': [1, 4, 7].includes(i) ? true : null }))),
      el('strong', { text: nomeModelo(x.id) }), el('span', { class: 'peq suave', text: `${nomeGrupoModelo(x.grupo)} · ${x.usos ? `usado ${x.usos} ${x.usos === 1 ? 'vez' : 'vezes'}` : 'ainda não usado'}` }));
    const desenharG = () => {
      const q = busca.value.trim().toLowerCase();
      const vis = todos.filter((x) => !q || `${nomeModelo(x.id)} ${x.id} ${x.etiquetas.join(' ')}`.toLowerCase().includes(q));
      const grupos = [['Prontos do plugin', vis.filter((x) => x.origem === 'plugin')], ['Do escritório', vis.filter((x) => x.origem !== 'plugin')]].filter(([, l]) => l.length);
      corpoG.replaceChildren(...(grupos.length ? grupos.map(([t, l]) => el('section', { 'aria-label': t }, el('h3', { slot: 'galeria-grupo', text: `${t} · ${l.length}` }), el('div', { slot: 'galeria-grade' }, l.map(cartaoG))))
        : [vazio('Nenhum modelo com essa busca.')]));
    };
    busca.addEventListener('input', desenharG);
    d.append(el('form', { method: 'dialog' }, el('div', { slot: 'dialog-corpo' }, el('h2', { id: 'dlg-t', text: 'Partir de um modelo' }),
      el('p', { class: 'suave', text: 'Escolha um: uma cópia vem para o escritório e abre no editor. O original fica como está.' }),
      el('label', { slot: 'conversation-busca', style: 'margin:0' }, icone('search'), busca), corpoG),
    el('div', { slot: 'dialog-pe' }, el('button', { slot: 'button', 'data-variante': 'contorno', type: 'submit' }, 'Fechar'))));
    d.addEventListener('close', () => d.remove());
    document.body.append(d); d.showModal(); desenharG(); busca.focus();
  }
  function menuModelo(ancora, m) {
    const d0 = detalheModelo(m);
    const adv = ehAdvogada();
    popoverEm(ancora, 'modelo', `Modelo ${nomeModelo(m)}`, (r, fechar) => [
      el('div', { slot: 'menu-cabecalho', 'data-titulo': true }, el('strong', { text: nomeModelo(m) })),
      el('button', { type: 'button', slot: 'menu-item', on: { click: () => { fechar(); verModeloDialogo(m, nomeModelo(m)); } } }, icone('file-text'), 'Ver o modelo'),
      d0.arquivado ? null : el('button', { type: 'button', slot: 'menu-item', on: { click: () => { fechar(); usarModelo(m); } } }, icone('arrow-right'), 'Usar num caso…'),
      adv && !d0.arquivado ? el('button', { type: 'button', slot: 'menu-item', on: { click: () => { fechar(); ir(`documentos/modelos/editar/${m}`); } } }, icone('pencil'), 'Editar') : null,
      adv ? el('button', { type: 'button', slot: 'menu-item', on: { click: () => { fechar(); etiquetarModeloTela(m); } } }, icone('tag'), 'Etiquetas…') : null,
      adv ? el('button', { type: 'button', slot: 'menu-item', on: { click: () => { fechar(); novoModeloTela(m, { escolher: false }); } } }, icone('copy'), 'Partir deste modelo…') : null,
      el('button', { type: 'button', slot: 'menu-item', on: { click: () => { fechar(); copiar(m, 'Nome do modelo copiado.'); } } }, icone('copy'), 'Copiar o nome'),
      adv ? el('div', { slot: 'menu-separador' }) : null,
      adv && d0.origem === 'alterado' ? el('button', { type: 'button', slot: 'menu-item', on: { click: () => { fechar(); dialogo({ titulo: 'Voltar ao original?', descricao: 'O modelo do plugin volta a valer. A versão do escritório fica guardada (modelos/.versoes). As peças já geradas não mudam.', confirmar: 'Voltar ao original', campos: [], comando: () => `adv peca modelo original --modelo ${m}`, pedido: () => ({ acao: 'modelo_original', modelo: m }) }); } } }, icone('undo-2'), 'Voltar ao original…') : null,
      adv ? el('button', { type: 'button', slot: 'menu-item', disabled: (!d0.arquivado && d0.do_pacote) || null, title: !d0.arquivado && d0.do_pacote ? 'Faz parte do pacote de contratação: edite em vez de arquivar' : null,
        on: { click: () => { fechar(); fazer(`adv peca modelo arquivar --modelo ${m}${d0.arquivado ? ' --restaurar' : ''}`, { acao: 'modelo_arquivar', modelo: m, ...(d0.arquivado ? { restaurar: true } : {}) }).then((r) => { if (r && !d0.arquivado) avisar('Modelo arquivado.', null, ['Desfazer', () => fazer('', { acao: 'modelo_arquivar', modelo: m, restaurar: true }).catch(() => {})]); }).catch(() => {}); } } },
      icone('archive'), d0.arquivado ? 'Restaurar' : 'Arquivar') : null,
    ].filter(Boolean), 232);
  }
  function telaModelos() {
    const todos = D.modelos_detalhe?.length ? D.modelos_detalhe : (D.modelos || []).map((m) => detalheModelo(m));
    const q = (E.buscaModelo || '').toLowerCase();
    const gSel = E.grupoModelo || '';
    const eSel = E.etiquetaModelo || '';
    const ativos = todos.filter((x) => !x.arquivado);
    const arquivados = todos.filter((x) => x.arquivado);
    const casa = (x) => (!q || `${x.id} ${nomeModelo(x.id)} ${x.etiquetas.join(' ')}`.toLowerCase().includes(q)) && (!gSel || x.grupo === gSel) && (!eSel || x.etiquetas.includes(eSel));
    const grupos = {};
    for (const x of ativos.filter(casa)) (grupos[x.grupo] ||= []).push(x);
    const todosGrupos = [...new Set(ativos.map((x) => x.grupo))];
    const etiquetas = [...new Set(todos.flatMap((x) => x.etiquetas))].sort();
    const emLista = E.visaoModelo === 'lista';
    const selos = (x) => [ORIGEM_MODELO[x.origem] ? selo(...ORIGEM_MODELO[x.origem]) : null, ...x.etiquetas.map((t) => el('span', { slot: 'chip-ajuste', text: t }))].filter(Boolean);
    const botaoMenu = (x) => el('button', { type: 'button', 'aria-label': `Ações do modelo ${nomeModelo(x.id)}`, title: 'Ações', 'aria-haspopup': 'menu', on: { click: (e) => { e.stopPropagation(); menuModelo(e.currentTarget, x.id); } } }, icone('ellipsis'));
    // Item 198 (LíderHub doc 21): título cortado com a dica e quantas vezes o modelo foi usado nos casos.
    const uso = (x) => (x.usos ? `Usado ${x.usos} ${x.usos === 1 ? 'vez' : 'vezes'}` : 'Ainda não usado');
    const miniatura = (x, mini) => el('button', { type: 'button', slot: 'modelo-miniatura', 'data-mini': mini || null, tabindex: mini ? '-1' : null, 'aria-label': `Ver o modelo ${nomeModelo(x.id)}`, on: { click: (e) => { e.stopPropagation(); verModeloDialogo(x.id, nomeModelo(x.id)); } } },
      el('b', { text: nomeModelo(x.id).toUpperCase() }), ...Array.from({ length: mini ? 4 : 7 }, (_, i) => el('i', { style: `width:${[92, 86, 95, 60, 88, 78, 40][i]}%`, 'data-campo': i === 1 || i === 4 ? true : null })));
    // LíderHub (05/12): [👁 Ver] e [⋯] lado a lado no cartão; o título também abre a prévia.
    const botaoVer = (x) => el('button', { type: 'button', 'aria-label': `Ver ${nomeModelo(x.id)}`, title: 'Ver o modelo', on: { click: (e) => { e.stopPropagation(); verModeloDialogo(x.id, nomeModelo(x.id)); } } }, icone('eye'));
    const cartao = (x) => el('div', { slot: 'modelo-cartao', 'data-arquivado': x.arquivado || null },
      miniatura(x),
      el('div', { style: 'min-width:0' }, el('button', { type: 'button', slot: 'modelo-titulo', title: nomeModelo(x.id), text: nomeModelo(x.id), on: { click: () => verModeloDialogo(x.id, nomeModelo(x.id)) } }), el('div', { class: 'peq suave', text: x.id }),
        el('div', { class: 'peq', slot: 'modelo-uso', text: uso(x) }),
        el('div', { class: 'linha', style: 'gap:4px;flex-wrap:wrap;margin-top:4px' }, ...selos(x))),
      el('div', { slot: 'modelo-acoes' }, botaoVer(x), botaoMenu(x)));
    const linhaTabela = (x) => el('tr', { tabindex: '0', on: { click: () => verModeloDialogo(x.id, nomeModelo(x.id)), keydown: (e) => { if (e.key === 'Enter') verModeloDialogo(x.id, nomeModelo(x.id)); } } },
      el('td', {}, el('span', { class: 'linha' }, miniatura(x, true), el('strong', { title: nomeModelo(x.id), text: nomeModelo(x.id) }))), el('td', { class: 'peq suave', text: x.id }),
      el('td', { class: 'peq suave', text: uso(x) }), el('td', {}, el('span', { class: 'linha', style: 'gap:4px;flex-wrap:wrap' }, ...selos(x))),
      el('td', { slot: 'abrir-celula' }, botaoMenu(x)));
    const bloco = (titulo, lista) => el('section', { 'aria-label': titulo }, el('h2', { slot: 'report-section-head', text: titulo }),
      emLista ? el('div', { slot: 'record-table-frame', style: 'padding:0 0 12px' }, el('table', { slot: 'record-table' }, el('tbody', {}, lista.map(linhaTabela)))) : el('div', { slot: 'modelos-grade' }, lista.map(cartao)));
    const alterados = ativos.filter((x) => x.origem !== 'plugin').length;
    const novoTracejado = ehAdvogada() && !emLista && !q && !gSel && !eSel ? el('button', { type: 'button', slot: 'modelo-novo-tracejado', 'data-escrita': true, on: { click: (e) => menuNovoModelo(e.currentTarget) } }, icone('plus'), 'Novo modelo') : null;
    return [el('div', { slot: 'toolbar' }, el('h1', { text: 'Modelos de peças' }), el('span', { class: 'peq suave', text: `${ativos.length} modelos${alterados ? ` · ${alterados} do escritório` : ''}` }),
      el('select', { slot: 'select', 'data-tamanho': 'm', 'aria-label': 'Grupo', on: { change: (e) => { E.grupoModelo = e.target.value; conteudo(rota()); } } }, [['', 'Todos os grupos'], ...todosGrupos.map((g) => [g, `${nomeGrupoModelo(g)} (${ativos.filter((x) => x.grupo === g).length})`])].map(([v, t]) => el('option', { value: v, text: t, selected: gSel === v }))),
      el('select', { slot: 'select', 'data-tamanho': 'm', 'aria-label': 'Etiqueta', on: { change: (e) => { E.etiquetaModelo = e.target.value; conteudo(rota()); } } }, [['', etiquetas.length ? 'Todas as etiquetas' : 'Sem etiquetas ainda'], ...etiquetas.map((t) => [t, t])].map(([v, t]) => el('option', { value: v, text: t, selected: eSel === v }))),
      el('div', { slot: 'toggle-group', role: 'group', 'aria-label': 'Visão' }, [['grade', 'Cartões', 'layout-grid'], ['lista', 'Lista', 'list']].map(([v, t, ic]) => el('button', { type: 'button', 'aria-pressed': String((E.visaoModelo || 'grade') === v), on: { click: () => { E.visaoModelo = v; conteudo(rota()); } } }, icone(ic), t))),
      el('label', { slot: 'conversation-busca', style: 'margin:0;min-width:220px' }, icone('search'), el('input', { type: 'search', placeholder: 'Buscar modelo', 'aria-label': 'Buscar modelo', value: E.buscaModelo || '', on: { input: (e) => { E.buscaModelo = e.target.value; const pos = e.target.selectionStart; conteudo(rota()); const n = document.querySelector('[aria-label="Buscar modelo"]'); n?.focus(); n?.setSelectionRange(pos, pos); } } })),
      sobreTela('modelos'),
      ehAdvogada() ? botao('Novo modelo', { variante: 'primario', icone: 'plus', escrita: true, on: { click: (e) => menuNovoModelo(e.currentTarget) } }) : null),
      el('p', { slot: 'tela-descricao', text: 'Os modelos que a equipe usa para montar as peças e o pacote de contratação. O que é do escritório vale no lugar do original do plugin.' }),
      todos.length ? el('div', { slot: 'report-corpo' },
        Object.keys(grupos).length ? [...Object.entries(grupos).map(([g, ms]) => bloco(nomeGrupoModelo(g), ms)), novoTracejado] : vazio('Nenhum modelo com esse filtro.', botao('Limpar os filtros', { on: { click: () => { E.buscaModelo = ''; E.grupoModelo = ''; E.etiquetaModelo = ''; conteudo(rota()); } } })),
        // Arquivados no fim da tela, com Restaurar no menu (LíderHub doc 21).
        arquivados.length ? el('details', { slot: 'modelos-arquivados', open: E.verArquivadosModelo || null, on: { toggle: (e) => { E.verArquivadosModelo = e.currentTarget.open; } } },
          el('summary', {}, icone('archive'), `Arquivados (${arquivados.length})`), bloco('Arquivados: fora da lista e do uso', arquivados)) : null)
        : vazio(MODO_API ? 'Nenhum modelo encontrado.' : 'A demonstração estática não traz a lista de modelos. Veja no servidor.')];
  }
