  // ---------- Modelos de peças (item 18: lista do adv peca modelos, com o comando para usar num caso) ----------
  /**
   * Modelos de peças (itens 18, 43, 98 e os modelos editáveis: decisão do dono, 03/12/2026; LíderHub doc 21). O plugin
   * traz os modelos; o escritório edita uma cópia que passa a valer (o original fica intacto), cria do zero ou a partir
   * de outro, etiqueta e arquiva. Editar, etiquetar, arquivar e criar: só a advogada.
   */
  const ORIGEM_MODELO = { alterado: ['Alterado no escritório', 'novo', 'pencil'], escritorio: ['Do escritório', 'assinado', 'briefcase'] };
  const GRUPOS_MODELO = { documentos: 'Documentos da contratação', comum: 'Comuns a todos', bpc: 'BPC/LOAS', maternidade: 'Salário-maternidade', rural: 'Aposentadoria rural', incapacidade: 'Auxílio por incapacidade', aposentadoria: 'Aposentadoria', escritorio: 'Criados pelo escritório' };
  const PALAVRAS_MODELO = { jef: 'JEF', crps: 'CRPS', inss: 'INSS', lgpd: 'LGPD', avaliacao: 'avaliação', pericia: 'perícia', medica: 'médica', exigencia: 'exigência', replica: 'réplica', honorarios: 'honorários', declaracao: 'declaração', hipossuficiencia: 'hipossuficiência', procuracao: 'procuração', justificacao: 'justificação', ciencia: 'ciência', ficticio: '(fictício)' };
  const nomeGrupoModelo = (g) => GRUPOS_MODELO[g] || g.charAt(0).toUpperCase() + g.slice(1);
  const nomeModelo = (m) => m.split('/')[1].split('-').map((w) => PALAVRAS_MODELO[w] || w).join(' ').replace(/^./, (x) => x.toUpperCase());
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
      el('p', { slot: 'tela-descricao', text: 'Os modelos que o adv usa para montar as peças e o pacote de contratação. O que é do escritório vale no lugar do original do plugin.' }),
      todos.length ? el('div', { slot: 'report-corpo' },
        Object.keys(grupos).length ? [...Object.entries(grupos).map(([g, ms]) => bloco(nomeGrupoModelo(g), ms)), novoTracejado] : vazio('Nenhum modelo com esse filtro.', botao('Limpar os filtros', { on: { click: () => { E.buscaModelo = ''; E.grupoModelo = ''; E.etiquetaModelo = ''; conteudo(rota()); } } })),
        // Arquivados no fim da tela, com Restaurar no menu (LíderHub doc 21).
        arquivados.length ? el('details', { slot: 'modelos-arquivados', open: E.verArquivadosModelo || null, on: { toggle: (e) => { E.verArquivadosModelo = e.currentTarget.open; } } },
          el('summary', {}, icone('archive'), `Arquivados (${arquivados.length})`), bloco('Arquivados: fora da lista e do uso', arquivados)) : null)
        : vazio(MODO_API ? 'Nenhum modelo encontrado.' : 'A demonstração estática não traz a lista de modelos. Veja no servidor.')];
  }
  /**
   * Editor do modelo (06/12/2026; LíderHub doc 21, `lidsign-template-studio`): a folha. Escreve-se no papel, do jeito
   * que a peça sai: títulos, cláusulas, negrito, listas, notas, tabelas, campos {{…}} como fichas com nome legível,
   * lacunas, precedentes e trechos "Só entra se…". O arquivo continua Markdown: `folha-md.js` converte nos dois
   * sentidos sem perda (o bloco que ninguém mexeu sai igual, byte a byte). O modo Markdown fica para o texto cru.
   * Ao lado: Estrutura, Campos e Pendências. O texto em edição fica em E.editorModelo: a releitura de 30 s não apaga
   * o que está sendo escrito (e não redesenha com o foco na folha).
   */
  const GRUPO_CAMPO = { 'cliente': 'cliente', caso: 'caso', processo: 'processo', 'contrato': 'contrato', escritorio: 'escritório', calculo: 'cálculo', atrasados: 'atrasados',
    qualidade: 'qualidade de segurado', bpc: 'BPC', rural: 'prova rural', maternidade: 'salário-maternidade', agenda: 'agenda', vinculos: 'vínculos' };
  const PALAVRA_CAMPO = { der: 'DER', dib: 'DIB', dii: 'DII', did: 'DID', nb: 'NB', rmi: 'RMI', cpf: 'CPF', cnpj: 'CNPJ', rg: 'RG', oab: 'OAB', uf: 'UF', ec: 'EC', cid: 'CID', cnis: 'CNIS',
    referencia: 'referência', calculo: 'cálculo', beneficio: 'benefício', numero: 'número', endereco: 'endereço', carencia: 'carência', contribuicao: 'contribuição', inicio: 'início',
    salario: 'salário', minimo: 'mínimo', periodo: 'período', periodos: 'períodos', ultimo: 'último', ultima: 'última', familia: 'família', deducoes: 'deduções', condicao: 'condição',
    competencia: 'competência', previdenciario: 'previdenciário', especie: 'espécie', mae: 'mãe', nascimento: 'nascimento', exigencia: 'exigência', honorarios: 'honorários', cidade: 'cidade' };
  const capitalizar = (s) => s.charAt(0).toUpperCase() + s.slice(1);
  /** Nome legível do campo (LíderHub: a ficha mostra "Nome completo do cliente", não o código; o código vai na dica). */
  function nomeCampo(c) {
    if (NOME_CAMPO_CONTRATO[c]) return NOME_CAMPO_CONTRATO[c];
    const partes = String(c).split('.').filter((p) => p && p !== '*' && !/^\d+$/.test(p));
    const g = partes.length > 1 && GRUPO_CAMPO[partes[0]] ? partes.shift() : '';
    const pal = (p) => p.split('_').map((w) => PALAVRA_CAMPO[w] || w).join(' ');
    if (!partes.length) return c;
    const ult = capitalizar(pal(partes.pop()));
    const resto = partes.map(pal).join(', ');
    return `${ult}${resto ? ` (${resto})` : ''}${g ? ` · ${GRUPO_CAMPO[g]}` : ''}`;
  }
  const rotuloLacuna = (bruto) => { const m = String(bruto).match(/^\[(lacuna|hipótese|conferir)(?::\s*([^\]]*))?\]$/); return m ? (m[2]?.trim() || m[1]) : bruto; };

  /** Ficha que não se edita por dentro (campo, lacuna, precedente, início e fim de condição): entra e sai inteira. */
  function fichaFolha(tipo, v) {
    const conhecidos = new Set((D.campos_modelo || []).flatMap((g) => g.campos));
    const desconhecido = tipo === 'campo' && (D.campos_modelo || []).length && !conhecidos.has(v) && !v.endsWith('.*');
    const [ic, texto, dica] = tipo === 'campo' ? ['braces', nomeCampo(v), `${v}: ${origemCampo(v)}${desconhecido ? ' O adv não conhece este campo: vira [lacuna] na peça.' : ''}`]
      : tipo === 'lacuna' ? ['square-dashed', rotuloLacuna(v), `${v}: a advogada completa na peça.`]
        : tipo === 'pesquisa' ? ['book-open-text', v, `Precedente a conferir pelo pesquisador: [[pesquisa: ${v}]]`]
          : tipo === 'se' ? ['git-branch', `Só se: ${v}`, `Daqui até o "fim", só entra na peça se: ${v}`]
            : ['git-branch', 'fim', 'Fim do trecho condicional'];
    return el('span', { 'data-ficha': tipo, 'data-v': v, 'data-desconhecido': desconhecido || null, contentEditable: 'false', title: dica }, icone(ic), el('span', { text: texto }));
  }
  function folhaDoTexto(md) {
    return FolhaMd.analisarTexto(md).map((s) => {
      let n = s.t === 'texto' ? document.createTextNode(s.v.replace(/\n/g, ' ')) : s.t === 'codigo' ? el('code', { text: s.v }) : fichaFolha(s.t, s.v);
      if (s.i) n = el('em', {}, n);
      if (s.b) n = el('strong', {}, n);
      return n;
    });
  }
  function folhaDoBloco(b) {
    let n;
    if (b.tipo === 'titulo') n = el(`h${Math.min(4, b.nivel)}`, { 'data-nivel': b.nivel > 4 ? b.nivel : null }, folhaDoTexto(b.texto));
    else if (b.tipo === 'paragrafo') n = el('p', {}, folhaDoTexto(b.texto));
    else if (b.tipo === 'nota') n = el('blockquote', { title: 'Nota do modelo: orienta quem usa; não é texto da peça' }, b.paragrafos.map((p) => el('p', {}, folhaDoTexto(p))));
    else if (b.tipo === 'lista') {
      const ord = /\d/.test(b.itens[0]?.marcador || '');
      n = el(ord ? 'ol' : 'ul', {}, b.itens.map((it) => el('li', { 'data-recuo': it.recuo || null, 'data-antes': it.antes || null, 'data-ord': /\d/.test(it.marcador) !== ord ? (ord ? 'nao' : 'sim') : null }, folhaDoTexto(it.texto))));
    } else if (b.tipo === 'tabela') {
      n = el('table', {}, el('thead', {}, el('tr', {}, b.cabecalho.map((c) => el('th', {}, folhaDoTexto(c))))),
        el('tbody', {}, b.linhas.map((l) => el('tr', {}, b.cabecalho.map((_, i) => el('td', {}, folhaDoTexto(l[i] || '')))))));
    } else if (b.tipo === 'linha') n = el('hr', { contentEditable: 'false' });
    else if (b.tipo === 'quebra') n = blocoQuebra();
    else if (b.tipo === 'assinatura') n = blocoAssinatura(b.rotulo);
    else if (b.tipo === 'condicional') n = secaoCondicional(b.condicao, (b.filhos || []).map(folhaDoBloco));
    else n = el('pre', { 'data-tecnico': '', contentEditable: 'false', title: 'Trecho técnico: mude no modo Markdown' }, (b.bruto || []).join('\n'));
    n._bloco = b;
    return n;
  }
  /**
   * Quebra de página (LíderHub: `separator-horizontal` "Quebra de página"): no arquivo, `<!-- QUEBRA DE PÁGINA -->`; na
   * folha, uma linha tracejada; no Imprimir / salvar PDF, o que vem depois começa na página seguinte.
   */
  const blocoQuebra = () => el('div', { 'data-quebra': '', contentEditable: 'false', title: 'Quebra de página: o que vem depois começa na página seguinte' },
    el('span', { text: 'Quebra de página' }));
  /**
   * Lugar da assinatura (LíderHub: `lidsign-paper-signature`, "Arraste para mudar a assinatura de lugar"). No arquivo
   * continua a linha de sempre ("______________________________ CONTRATANTE"); na folha, a linha com quem assina embaixo,
   * que se arrasta para outro lugar e se renomeia ou tira pelo clique no nome.
   */
  const ASSINANTES = ['CONTRATANTE', 'CONTRATADO(A)', 'OUTORGANTE', 'DECLARANTE', 'TITULAR', 'TESTEMUNHA'];
  function blocoAssinatura(rotulo) {
    const b = el('div', { 'data-assinatura': '', 'data-rotulo': rotulo, contentEditable: 'false', draggable: 'true', title: 'Arraste para mudar a assinatura de lugar' },
      el('span', { 'data-assinatura-dica': '', 'aria-hidden': 'true', text: 'Arraste para mover' }), el('span', { 'data-assinatura-linha': '', 'aria-hidden': 'true' }),
      el('button', { type: 'button', 'data-assinatura-rotulo': '', title: 'Mudar quem assina ou tirar', text: rotulo, on: { click: (e) => menuAssinatura(e.currentTarget, b) } }));
    return b;
  }
  function menuAssinatura(ancora, bloco) {
    const ed = E.editorModelo; if (!ed?.folha || ed.folha.contentEditable !== 'true') return;
    popoverEm(ancora, 'assinatura', 'Quem assina aqui', (r, fechar) => {
      const campo = el('input', { value: bloco.dataset.rotulo, maxlength: '80', 'aria-label': 'Quem assina', placeholder: 'ex.: CONTRATANTE' });
      const aplicar = () => { const v = campo.value.replace(/\s+/g, ' ').trim(); if (!v) return; bloco.dataset.rotulo = v; bloco.querySelector('[data-assinatura-rotulo]').textContent = v; fechar(); folhaMudou(ed); };
      campo.addEventListener('keydown', (e) => { if (e.key === 'Enter') { e.preventDefault(); aplicar(); } });
      queueMicrotask(() => { campo.focus(); campo.select(); });
      return [el('p', { class: 'peq suave', style: 'padding:4px 8px', text: 'O nome embaixo da linha. Para mudar de lugar, arraste a assinatura na folha.' }),
        el('div', { class: 'linha', style: 'gap:6px;padding:4px 8px' }, campo, botao('Aplicar', { variante: 'primario', on: { click: aplicar } })),
        el('button', { type: 'button', slot: 'menu-item', on: { click: () => { fechar(); bloco.remove(); folhaMudou(ed); } } }, icone('x'), 'Tirar a assinatura')];
    }, 320);
  }
  function secaoCondicional(condicao, filhos) {
    const s = el('section', { 'data-condicional': '', 'data-condicao': condicao });
    const cab = el('div', { 'data-se-cabeca': '', contentEditable: 'false' }, icone('git-branch'), el('span', { class: 'peq', text: 'Só entra na peça se:' }),
      el('button', { type: 'button', 'data-se-condicao': '', title: 'Mudar a condição ou tirar', text: condicao, on: { click: (e) => menuCondicao(e.currentTarget, s) } }));
    s.append(cab, ...(filhos.length ? filhos : [el('p', {}, el('br'))]));
    return s;
  }
  function menuCondicao(ancora, secao) {
    const ed = E.editorModelo; if (!ed?.folha || ed.folha.contentEditable !== 'true') return;
    popoverEm(ancora, 'condicao', 'Condição do trecho', (r, fechar) => {
      const campo = el('input', { value: secao.dataset.condicao, maxlength: '120', 'aria-label': 'Condição', placeholder: 'ex.: tempo especial' });
      const aplicar = () => { const v = campo.value.trim(); if (!v) return; secao.dataset.condicao = v; secao.querySelector('[data-se-condicao]').textContent = v; fechar(); folhaMudou(ed); };
      campo.addEventListener('keydown', (e) => { if (e.key === 'Enter') { e.preventDefault(); aplicar(); } });
      queueMicrotask(() => campo.focus());
      return [el('p', { class: 'peq suave', style: 'padding:4px 8px', text: 'O redator usa o trecho só quando o caso cumpre a condição; senão, tira.' }),
        el('div', { class: 'linha', style: 'gap:6px;padding:4px 8px' }, campo, botao('Aplicar', { variante: 'primario', on: { click: aplicar } })),
        el('button', { type: 'button', slot: 'menu-item', on: { click: () => { fechar(); secao.querySelector('[data-se-cabeca]').remove(); secao.replaceWith(...secao.childNodes); folhaMudou(ed); } } }, icone('x'), 'Tirar a condição (o texto fica)')];
    }, 320);
  }

  /** Da folha de volta para os blocos do folha-md.js (o bloco lido guarda de onde veio, para sair igual se não mudou). */
  function segsDoNo(no, f = { b: false, i: false }, out = []) {
    for (const c of no.childNodes) {
      if (c.nodeType === 3) { out.push({ t: 'texto', v: c.nodeValue.replace(/[ ​]/g, (x) => (x === ' ' ? ' ' : '')), ...f }); continue; }
      if (c.nodeType !== 1) continue;
      if (c.dataset.ficha) { out.push({ t: c.dataset.ficha, v: c.dataset.v || '', ...f }); continue; }
      if (c.tagName === 'BR') { out.push({ t: 'texto', v: ' ', ...f }); continue; }
      if (c.tagName === 'CODE') { out.push({ t: 'codigo', v: c.textContent, ...f }); continue; }
      if (c.tagName === 'UL' || c.tagName === 'OL') continue;
      const peso = parseInt(c.style?.fontWeight, 10);
      segsDoNo(c, { b: f.b || ['STRONG', 'B'].includes(c.tagName) || peso >= 600 || c.style?.fontWeight === 'bold', i: f.i || ['EM', 'I'].includes(c.tagName) || c.style?.fontStyle === 'italic' }, out);
    }
    return out;
  }
  const mdDoNo = (n) => FolhaMd.textoParaMd(segsDoNo(n)).trim();
  function itensDaLista(lista, recuo, out = []) {
    const ol = lista.tagName === 'OL';
    for (const li of lista.children) {
      if (li.tagName === 'UL' || li.tagName === 'OL') { itensDaLista(li, recuo + 3, out); continue; }
      if (li.tagName !== 'LI') continue;
      const ord = li.dataset.ord === 'sim' ? true : li.dataset.ord === 'nao' ? false : ol;
      const texto = mdDoNo(li);
      if (texto) out.push({ recuo: li.dataset.recuo ? +li.dataset.recuo : recuo, marcador: ord ? '1.' : '-', antes: +(li.dataset.antes || 0), texto });
      for (const sub of li.children) if (sub.tagName === 'UL' || sub.tagName === 'OL') itensDaLista(sub, (li.dataset.recuo ? +li.dataset.recuo : recuo) + 3, out);
    }
    return out;
  }
  function blocosDaFolha(cont) {
    const out = [];
    for (const n of cont.children) {
      if ('seCabeca' in n.dataset) continue;
      const o = n._bloco; const t = n.tagName; let b;
      if (/^H[1-6]$/.test(t)) b = { tipo: 'titulo', nivel: +(n.dataset.nivel || t[1]), texto: mdDoNo(n) };
      else if (t === 'UL' || t === 'OL') b = { tipo: 'lista', itens: itensDaLista(n, 0) };
      else if (t === 'BLOCKQUOTE') b = { tipo: 'nota', paragrafos: ([...n.children].some((x) => x.tagName === 'P' || x.tagName === 'DIV') ? [...n.children].map(mdDoNo) : [mdDoNo(n)]).filter(Boolean) };
      else if (t === 'TABLE') { const ls = [...n.querySelectorAll('tr')].map((tr) => [...tr.children].map(mdDoNo)); b = { tipo: 'tabela', cabecalho: ls[0] || [], separador: o?.separador, linhas: ls.slice(1) }; }
      else if (t === 'HR') b = { tipo: 'linha' };
      else if (t === 'DIV' && 'quebra' in n.dataset) b = { tipo: 'quebra' };
      else if (t === 'DIV' && 'assinatura' in n.dataset) b = { tipo: 'assinatura', rotulo: n.dataset.rotulo || 'ASSINATURA' };
      else if (t === 'SECTION' && 'condicional' in n.dataset) b = { tipo: 'condicional', condicao: n.dataset.condicao, abre: o?.abre, fecha: o?.fecha, antesFim: o?.antesFim, semFim: o?.semFim, filhos: blocosDaFolha(n) };
      else if (t === 'PRE' && 'tecnico' in n.dataset) b = { tipo: 'tecnico', bruto: o?.bruto || n.textContent.split('\n') };
      else b = { tipo: 'paragrafo', texto: mdDoNo(n) };
      if ((b.tipo === 'paragrafo' || b.tipo === 'titulo') && !b.texto) continue;
      if ((b.tipo === 'lista' && !b.itens.length) || (b.tipo === 'nota' && !b.paragrafos.length)) continue;
      if (o) Object.assign(b, { antes: o.antes, bruto: o.tipo === b.tipo ? o.bruto : undefined, canonico: o.tipo === b.tipo ? o.canonico : undefined });
      out.push(b);
    }
    return out;
  }
  /** A folha mudou: passa para o Markdown (com pausa curta) e atualiza o painel ao lado e o botão Salvar. */
  function folhaMudou(ed, ja) {
    clearTimeout(ed.tFolha);
    const fazer = () => {
      if (!ed.folha?.isConnected) return;
      ed.texto = FolhaMd.serializar({ blocos: blocosDaFolha(ed.folha), finalComQuebra: ed.doc?.finalComQuebra, brancosNoFim: ed.doc?.brancosNoFim });
      estadoDoEditor(ed); atualizarPreviaModelo(ed);
    };
    if (ja) fazer(); else ed.tFolha = setTimeout(fazer, 250);
  }
  function estadoDoEditor(ed) {
    const sujo = ed.texto !== ed.original;
    if (ed.botaoSalvar && !E.gravando) ed.botaoSalvar.disabled = !sujo;
    if (ed.pendencia) ed.pendencia.textContent = ed.texto === null ? 'Lendo o modelo…' : sujo ? 'Alterações não salvas' : 'Sem alterações para salvar.';
    if (ed.pendencia) ed.pendencia.toggleAttribute('data-sujo', sujo);
  }
  /** Antes de salvar, sair ou trocar de modo: o que está na folha vai para o texto agora, sem esperar a pausa. */
  const descarregarFolha = (ed) => { if (ed?.modo !== 'markdown' && ed?.folha?.isConnected && ed.tFolha) { clearTimeout(ed.tFolha); ed.tFolha = null; folhaMudou(ed, true); } };

  /**
   * Etiquetas no cabeçalho do editor (LíderHub: "Pôr etiqueta", combobox com "Buscar ou criar etiqueta"): marcar ou
   * desmarcar grava na hora (ação modelo_etiquetas, só a advogada), sem mexer no texto em edição.
   */
  function etiquetasNoEditor(m, d0, pode) {
    const caixa = el('span', { slot: 'editor-etiquetas' });
    const desenhar = () => {
      const atuais = detalheModelo(m).etiquetas || [];
      caixa.replaceChildren(
        ...atuais.map((t) => el('span', { slot: 'chip-ajuste', text: t })),
        pode ? el('button', { type: 'button', slot: 'editor-etiquetas-botao', 'aria-haspopup': 'dialog', 'aria-label': 'Etiquetas do modelo', on: { click: (e) => abrir(e.currentTarget) } },
          icone('tag'), atuais.length ? null : el('span', { text: 'Pôr etiqueta' })) : null);
    };
    const gravar = async (lista) => {
      if (!MODO_API) { avisar('No protótipo as etiquetas não se gravam.'); return; }
      try {
        const r = await postarAcao({ acao: 'modelo_etiquetas', modelo: m, etiquetas: lista });
        const x = (D.modelos_detalhe || []).find((y) => y.id === m); if (x) x.etiquetas = lista; else (D.modelos_detalhe ||= []).push({ ...d0, etiquetas: lista });
        avisar(r.mensagem); desenhar();
      } catch (e) { avisar(`Não gravou: ${e.message}`, null, null, true); }
    };
    const abrir = (ancora) => popoverEm(ancora, 'etiquetas-modelo', 'Etiquetas do modelo', (redesenhar, fechar) => {
      const busca = el('input', { type: 'search', placeholder: 'Buscar ou criar etiqueta', maxlength: '30', 'aria-label': 'Buscar ou criar etiqueta' });
      const lista = el('div', { role: 'listbox', 'aria-multiselectable': 'true', 'aria-label': 'Etiquetas' });
      const montar = () => {
        const atuais = detalheModelo(m).etiquetas || [];
        const todas = [...new Set([...(D.modelos_detalhe || []).flatMap((x) => x.etiquetas || []), ...atuais])].sort((a, b) => a.localeCompare(b, 'pt-BR'));
        const q = busca.value.trim().replace(/,/g, '');
        const vis = todas.filter((t) => !q || t.toLowerCase().includes(q.toLowerCase()));
        const criar = q && !todas.some((t) => t.toLowerCase() === q.toLowerCase());
        lista.replaceChildren(
          ...vis.map((t) => { const sel = atuais.includes(t); return el('button', { type: 'button', slot: 'menu-item', role: 'option', 'aria-selected': String(sel),
            on: { click: async () => { await gravar(sel ? atuais.filter((x) => x !== t) : [...atuais, t]); montar(); } } }, icone(sel ? 'check' : 'tag'), t); }),
          criar ? el('button', { type: 'button', slot: 'menu-item', on: { click: async () => { if (atuais.length >= 8) { avisar('Até 8 etiquetas por modelo.'); return; } await gravar([...atuais, q]); busca.value = ''; montar(); } } }, icone('plus'), `Criar "${q}"`) : null,
          !vis.length && !criar ? el('p', { class: 'peq suave', style: 'padding:6px 8px', text: 'Nenhuma etiqueta ainda. Digite um nome para criar.' }) : null);
      };
      busca.addEventListener('input', montar);
      busca.addEventListener('keydown', (e) => { if (e.key === 'Enter') { e.preventDefault(); lista.querySelector('button')?.click(); } });
      montar(); queueMicrotask(() => busca.focus());
      return [el('div', { style: 'padding:4px 6px' }, busca), lista];
    }, 280);
    desenhar();
    return caixa;
  }
  function telaEditorModelo(m) {
    const ed = E.editorModelo?.id === m ? E.editorModelo : (E.editorModelo = { id: m, texto: null, original: null, erro: '', modo: E.modoEditorModelo || 'folha', aba: 'estrutura' });
    // Sem `!ed.erro`, a falha redesenhava a tela e pedia de novo, em laço (auditoria de 05/12/2026: 212 pedidos em segundos).
    if (ed.texto === null && !ed.lendo && !ed.erro) {
      ed.lendo = true;
      (MODO_API ? api(`/api/modelo?nome=${encodeURIComponent(m)}`) : Promise.resolve({ texto: '> Modelo de demonstração: o texto real vem do servidor.\n\n# PETIÇÃO DE DEMONSTRAÇÃO\n\n**{{cliente.nome}}**, CPF {{cliente.cpf}}, residente em [lacuna: endereço], vem requerer.\n\n## 1. Dos fatos\n\nRequerimento em {{der}}. [[pesquisa: Tema 350/STF]]\n\n<!-- SE: tutela de urgência -->\n## 2. Da tutela\n\nProbabilidade do direito e perigo de dano.\n<!-- FIM SE -->\n', origem: 'plugin' }))
        .then((r) => { ed.texto = r.texto; ed.original = r.texto; ed.origem = r.origem; }).catch((e) => { ed.erro = e.message; }).finally(() => { ed.lendo = false; conteudo(rota()); });
    }
    if (!telaEditorModelo.guardas) {
      telaEditorModelo.guardas = true;
      addEventListener('beforeunload', (e) => { const x = E.editorModelo; descarregarFolha(x); if (x && x.texto !== null && x.texto !== x.original) e.preventDefault(); });
      document.addEventListener('selectionchange', () => { const x = E.editorModelo; const s = getSelection(); if (x?.folha?.isConnected && s.rangeCount && x.folha.contains(s.anchorNode)) { x.faixa = s.getRangeAt(0).cloneRange(); marcarBarra(x); } });
    }
    const pode = ehAdvogada();
    const d0 = detalheModelo(m);
    const voltar = () => { descarregarFolha(ed); sairDoEditorModelo(() => ir('documentos/modelos')); };
    const topo = el('div', { slot: 'toolbar' },
      botao('Voltar para os modelos', { variante: 'fantasma', soIcone: true, icone: 'arrow-left', on: { click: voltar } }),
      el('h1', { text: nomeModelo(m) }), el('span', { class: 'peq suave', text: m }),
      ORIGEM_MODELO[ed.origem || d0.origem] ? selo(...ORIGEM_MODELO[ed.origem || d0.origem]) : selo('Original do plugin', null, 'package'),
      etiquetasNoEditor(m, d0, pode),
      el('span', { class: 'espaco' }),
      pode ? (ed.pendencia = el('span', { slot: 'pendencia', 'aria-live': 'polite' })) : el('span', { class: 'peq suave', text: 'Só a advogada edita os modelos.' }),
      botao('Cancelar', { variante: 'contorno', on: { click: voltar } }),
      pode ? (ed.botaoSalvar = botao('Salvar modelo', { variante: 'primario', icone: 'check', escrita: true, on: { click: () => salvarModeloTela(ed) } })) : null);
    if (ed.erro) return [topo, vazio(`Não consegui ler o modelo: ${ed.erro}`, botao('Tentar de novo', { icone: 'rotate-ccw', on: { click: () => { ed.erro = ''; conteudo(rota()); } } }))];
    if (ed.texto === null) return [topo, esqueleto('Lendo o modelo…', 10)];
    queueMicrotask(() => estadoDoEditor(ed));

    // ---- o que a barra faz ----
    const naFolha = () => ed.modo !== 'markdown';
    const devolverFaixa = () => {
      if (!naFolha()) return;
      ed.folha.focus({ preventScroll: true });
      const s = getSelection();
      if (ed.faixa && ed.folha.contains(ed.faixa.startContainer)) { s.removeAllRanges(); s.addRange(ed.faixa); }
    };
    const comando = (nome, valor) => () => { devolverFaixa(); document.execCommand(nome, false, valor); folhaMudou(ed); marcarBarra(ed); };
    const inserirNaFolha = (no) => {
      devolverFaixa();
      const s = getSelection();
      let r = s.rangeCount && ed.folha.contains(s.anchorNode) ? s.getRangeAt(0) : null;
      if (!r) { r = document.createRange(); r.selectNodeContents(ed.folha.lastElementChild || ed.folha); r.collapse(false); }
      r.deleteContents(); r.insertNode(no);
      const depois = document.createTextNode(no.nextSibling?.nodeType === 3 && /^[\s.,;:)]/.test(no.nextSibling.nodeValue) ? '' : ' ');
      no.after(depois);
      r = document.createRange(); r.setStart(depois, depois.length); r.collapse(true); s.removeAllRanges(); s.addRange(r);
      folhaMudou(ed);
    };
    /** Bloco inteiro (quebra, assinatura) depois do bloco do cursor; o cursor vai para o parágrafo seguinte. */
    const blocoDoCursor = () => {
      const s = getSelection(); let n = s.rangeCount && ed.folha.contains(s.anchorNode) ? s.anchorNode : null;
      while (n && n.parentElement && n.parentElement !== ed.folha && !('condicional' in (n.parentElement.dataset || {}))) n = n.parentElement;
      return n?.parentElement && n.nodeType === 1 && !('seCabeca' in n.dataset) ? n : null;
    };
    const inserirBloco = (no, md) => {
      if (!naFolha()) { inserirMd(`\n\n${md}\n\n`); return; }
      devolverFaixa();
      const ref = blocoDoCursor();
      if (ref) ref.after(no); else ed.folha.append(no);
      let prox = no.nextElementSibling;
      if (!prox || !['P', 'H1', 'H2', 'H3', 'H4'].includes(prox.tagName)) { prox = el('p', {}, el('br')); no.after(prox); }
      const r = document.createRange(); r.selectNodeContents(prox); r.collapse(true); const s = getSelection(); s.removeAllRanges(); s.addRange(r); ed.faixa = r.cloneRange();
      folhaMudou(ed);
    };
    const inserirAssinatura = (rotulo) => inserirBloco(blocoAssinatura(rotulo), `______________________________ ${rotulo}`);
    const inserirMd = (t) => { const a = ed.area; a.setRangeText(t, a.selectionStart, a.selectionEnd, 'end'); a.focus(); a.dispatchEvent(new Event('input')); };
    const inserirFicha = (tipo, v, md) => (naFolha() ? inserirNaFolha(fichaFolha(tipo, v)) : inserirMd(md));
    const abrirCampos = (ancora) => popoverEm(ancora, 'campos-modelo', 'Inserir campo', (r, fechar) => {
      const busca = el('input', { type: 'search', placeholder: 'Buscar campo', 'aria-label': 'Buscar campo' });
      const outro = el('input', { placeholder: 'Outro: processo.numero', maxlength: '60', 'aria-label': 'Outro campo' });
      const lista = el('div', { slot: 'campos-lista' });
      const por = (c) => { fechar(); inserirFicha('campo', c, `{{${c}}}`); };
      const desenhar = () => {
        const q = busca.value.trim().toLowerCase();
        const gs = (D.campos_modelo || []).map((g) => ({ ...g, campos: g.campos.filter((c) => !q || `${c} ${nomeCampo(c)}`.toLowerCase().includes(q)) })).filter((g) => g.campos.length);
        lista.replaceChildren(...(gs.length ? gs.map((g) => el('details', { slot: 'menu-grupo', open: q || gs.length === 1 || null }, el('summary', { text: `${g.nome} (${g.campos.length})` }),
          g.campos.map((c) => el('button', { type: 'button', slot: 'menu-item', title: origemCampo(c), on: { click: () => por(c) } }, el('span', { text: nomeCampo(c) }), el('code', { class: 'peq suave', text: c })))))
          : [el('p', { class: 'peq suave', style: 'padding:6px 8px', text: q ? 'Nenhum campo com esse nome. Use "Outro" abaixo.' : 'A lista de campos vem do servidor.' })]));
      };
      busca.addEventListener('input', desenhar);
      busca.addEventListener('keydown', (e) => { if (e.key === 'Enter') { e.preventDefault(); lista.querySelector('[data-slot="menu-item"]')?.click(); } });
      desenhar(); queueMicrotask(() => busca.focus());
      const usarOutro = () => { const v = outro.value.trim().replace(/[{}\s]/g, ''); if (v) por(v); };
      outro.addEventListener('keydown', (e) => { if (e.key === 'Enter') { e.preventDefault(); usarOutro(); } });
      return [el('p', { class: 'peq suave', style: 'padding:4px 8px', text: 'Entra onde está o cursor. O adv preenche com o caso; o que faltar vira [lacuna].' }),
        el('div', { style: 'padding:0 8px 6px' }, busca), lista,
        el('div', { class: 'linha', style: 'gap:6px;padding:6px 8px' }, outro, botao('Inserir', { on: { click: usarOutro } })),
        // Assinatura (LíderHub: "Assinatura" no [+ Campo], uma por pessoa que assina): entra depois do parágrafo do cursor.
        el('div', { slot: 'campos-assinatura' }, el('h3', { class: 'peq suave', text: 'Assinatura' }),
          el('div', { class: 'linha', style: 'gap:4px;flex-wrap:wrap' }, ASSINANTES.map((a) => el('button', { type: 'button', slot: 'chip-ajuste', title: `Lugar da assinatura: ${a}`, on: { click: () => { fechar(); inserirAssinatura(a); } } }, icone('pen-line'), a))))];
    }, 360);
    const pedirTexto = (ancora, titulo, dica, exemplo, feito) => popoverEm(ancora, 'texto-ficha', titulo, (r, fechar) => {
      const campo = el('input', { placeholder: exemplo, maxlength: '160', 'aria-label': titulo });
      const ok = () => { const v = campo.value.trim().replace(/[[\]]/g, ''); fechar(); feito(v); };
      campo.addEventListener('keydown', (e) => { if (e.key === 'Enter') { e.preventDefault(); ok(); } });
      queueMicrotask(() => campo.focus());
      return [el('p', { class: 'peq suave', style: 'padding:4px 8px', text: dica }), el('div', { class: 'linha', style: 'gap:6px;padding:4px 8px 8px' }, campo, botao('Inserir', { variante: 'primario', on: { click: ok } }))];
    }, 340);
    const lacuna = (e) => pedirTexto(e.currentTarget, 'Lacuna', 'O que a advogada completa na peça (pode ficar vazio).', 'ex.: subseção judiciária', (v) => { const md = v ? `[lacuna: ${v}]` : '[lacuna]'; inserirFicha('lacuna', md, md); });
    const precedente = (e) => pedirTexto(e.currentTarget, 'Precedente', 'O pesquisador confere e cita com o link oficial; sem fonte, sai da peça.', 'ex.: Tema 995/STJ — reafirmação da DER', (v) => { if (v) inserirFicha('pesquisa', v, `[[pesquisa: ${v}]]`); });
    const condicao = (e) => pedirTexto(e.currentTarget, 'Só entra se…', 'O trecho marcado (ou o parágrafo do cursor) só entra na peça quando o caso cumpre a condição.', 'ex.: tutela de urgência', (v) => {
      if (!v) return;
      if (!naFolha()) { const a = ed.area; const sel = a.value.slice(a.selectionStart, a.selectionEnd) || 'texto'; a.setRangeText(`<!-- SE: ${v} -->\n${sel}\n<!-- FIM SE -->`, a.selectionStart, a.selectionEnd, 'end'); a.focus(); a.dispatchEvent(new Event('input')); return; }
      devolverFaixa();
      const s = getSelection(); const r = s.rangeCount ? s.getRangeAt(0) : null;
      const topoDe = (n) => { while (n && n.parentElement && n.parentElement !== ed.folha && !('condicional' in (n.parentElement.dataset || {}))) n = n.parentElement; return n?.parentElement ? n : null; };
      const a = r && topoDe(r.startContainer); const b = r && topoDe(r.endContainer);
      if (!a || a.parentElement !== b?.parentElement) { avisar('Ponha o cursor no parágrafo (ou marque os parágrafos de um mesmo trecho).'); return; }
      const blocos = []; for (let n = a; n; n = n.nextElementSibling) { blocos.push(n); if (n === b) break; }
      const secao = secaoCondicional(v, []); secao.lastChild.remove();
      a.before(secao); secao.append(...blocos); folhaMudou(ed);
    });

    // ---- barra ----
    // Dica própria embaixo do botão (LíderHub: `tooltip-trigger`), no lugar do title do navegador, que demora e não aparece no foco.
    const fer = (rotulo, ic, fn, atalho) => el('button', { type: 'button', slot: 'tooltip-trigger', 'aria-label': rotulo, 'data-dica': atalho ? `${rotulo} · ${atalho}` : rotulo, disabled: !pode || null, 'data-cmd': rotulo,
      on: { mousedown: (e) => e.preventDefault(), click: fn } }, icone(ic));
    const estilo = el('select', { slot: 'select', 'data-tamanho': 'm', 'aria-label': 'Estilo do parágrafo', disabled: !pode || null, on: { change: (e) => { const v = e.target.value; comando('formatBlock', `<${v}>`)(); } } },
      [['p', 'Texto'], ['h1', 'Título'], ['h2', 'Cláusula'], ['h3', 'Subcláusula'], ['blockquote', 'Nota do modelo']].map(([v, t]) => el('option', { value: v, text: t })));
    ed.estilo = estilo;
    const modo = el('div', { slot: 'toggle-group', role: 'group', 'aria-label': 'Modo de edição' }, [['folha', 'Folha', 'file-text'], ['markdown', 'Markdown', 'code']].map(([v, t, ic]) =>
      el('button', { type: 'button', 'aria-pressed': String(ed.modo === v), title: v === 'folha' ? 'Escrever no papel, como a peça sai' : 'O texto cru do arquivo (Markdown)', on: { click: () => { if (ed.modo === v) return; descarregarFolha(ed); ed.modo = v; E.modoEditorModelo = v; conteudo(rota()); } } }, icone(ic), t)));
    const soFolha = (x) => (naFolha() ? x : null);
    const barra = el('div', { slot: 'editor-modelo-barra', role: 'toolbar', 'aria-label': 'Formatação' },
      soFolha(fer('Desfazer', 'undo-2', comando('undo'), 'Ctrl+Z')), soFolha(fer('Refazer', 'redo-2', comando('redo'), 'Ctrl+Y')), soFolha(el('span', { slot: 'barra-divisor' })),
      naFolha() ? estilo : [fer('Título', 'heading-1', () => linhaMd('# ')), fer('Cláusula', 'heading-2', () => linhaMd('## ')), fer('Subcláusula', 'heading-3', () => linhaMd('### '))],
      fer('Negrito', 'bold', naFolha() ? comando('bold') : () => envolverMd('**'), 'Ctrl+B'), fer('Itálico', 'italic', naFolha() ? comando('italic') : () => envolverMd('*'), 'Ctrl+I'),
      fer('Lista', 'list', naFolha() ? comando('insertUnorderedList') : () => linhaMd('- ')), fer('Lista numerada', 'list-ordered', naFolha() ? comando('insertOrderedList') : () => linhaMd('1. ')),
      fer('Quebra de página', 'separator-horizontal', () => inserirBloco(blocoQuebra(), '<!-- QUEBRA DE PÁGINA -->')),
      el('span', { slot: 'barra-divisor' }),
      fer('Lacuna (a advogada completa)', 'square-dashed', lacuna), fer('Precedente a conferir', 'book-open-text', precedente), fer('Só entra se… (trecho condicional)', 'git-branch', condicao),
      ed.botaoCampo = botao('Campo', { variante: 'primario', icone: 'plus', compacto: true, disabled: !pode, on: { mousedown: (e) => e.preventDefault(), click: (e) => abrirCampos(e.currentTarget) } }),
      el('span', { class: 'espaco' }),
      comTimbrado(m) ? (ed.botaoTimbrado = el('button', { type: 'button', slot: 'tooltip-trigger', 'aria-label': 'Papel timbrado', 'data-dica': 'Papel timbrado', 'aria-pressed': 'false',
        on: { mousedown: (e) => e.preventDefault(), click: () => dialogoTimbrado(ed) } }, icone('file-image'))) : null,
      el('button', { type: 'button', slot: 'tooltip-trigger', 'aria-label': 'Imprimir / salvar PDF', 'data-dica': 'Imprimir / salvar PDF',
        on: { mousedown: (e) => e.preventDefault(), click: () => { descarregarFolha(ed); imprimirFolha(naFolha() ? folhaParaImprimir(ed) : markdownLia(ed.texto), { timbrado: comTimbrado(m), titulo: nomeModelo(m) }); } } }, icone('printer')),
      fer('Localizar e substituir', 'replace', () => abrirLocalizar(), 'Ctrl+F'), modo);
    // No modo Markdown, a barra age no texto cru (como antes).
    const envolverMd = (marca) => { const a = ed.area; const i = a.selectionStart; const f = a.selectionEnd; a.setRangeText(`${marca}${a.value.slice(i, f) || 'texto'}${marca}`, i, f, 'select'); a.focus(); a.dispatchEvent(new Event('input')); };
    const linhaMd = (prefixo) => { const a = ed.area; const i = a.value.lastIndexOf('\n', a.selectionStart - 1) + 1; a.setRangeText(prefixo, i, i, 'end'); a.focus(); a.dispatchEvent(new Event('input')); };

    // ---- localizar e substituir ----
    const achar = el('input', { type: 'search', placeholder: 'Localizar', 'aria-label': 'Localizar' });
    const trocar = el('input', { placeholder: 'Substituir por', 'aria-label': 'Substituir por', disabled: !pode || null });
    const conta = el('span', { class: 'peq suave', 'aria-live': 'polite' });
    const localizar = el('div', { slot: 'editor-localizar', hidden: !ed.localizando || null }, icone('search'), achar, conta,
      botao('Anterior', { variante: 'fantasma', soIcone: true, icone: 'chevron-up', on: { click: () => irPara(-1) } }), botao('Próximo', { variante: 'fantasma', soIcone: true, icone: 'chevron-down', on: { click: () => irPara(1) } }),
      trocar, botao('Substituir', { variante: 'contorno', icone: 'replace', compacto: true, disabled: !pode, on: { click: () => substituir(false) } }), botao('Substituir tudo', { variante: 'contorno', icone: 'replace-all', compacto: true, disabled: !pode, on: { click: () => substituir(true) } }),
      botao('Fechar a busca', { variante: 'fantasma', soIcone: true, icone: 'x', on: { click: () => { ed.localizando = false; localizar.hidden = true; } } }));
    const ocorrencias = () => {
      const q = achar.value; if (!q) return [];
      if (!naFolha()) { const out = []; const t = ed.area.value.toLowerCase(); let i = t.indexOf(q.toLowerCase()); while (i >= 0) { out.push({ i, f: i + q.length }); i = t.indexOf(q.toLowerCase(), i + q.length); } return out; }
      const out = []; const w = document.createTreeWalker(ed.folha, NodeFilter.SHOW_TEXT, { acceptNode: (n) => (n.parentElement.closest('[data-ficha], [data-tecnico], [data-se-cabeca]') ? NodeFilter.FILTER_REJECT : NodeFilter.FILTER_ACCEPT) });
      for (let n = w.nextNode(); n; n = w.nextNode()) { const t = n.nodeValue.toLowerCase(); let i = t.indexOf(q.toLowerCase()); while (i >= 0) { out.push({ n, i, f: i + q.length }); i = t.indexOf(q.toLowerCase(), i + q.length); } }
      return out;
    };
    let atual = -1;
    const mostrar = (o) => {
      if (!naFolha()) { ed.area.focus(); ed.area.setSelectionRange(o.i, o.f); return; }
      const r = document.createRange(); r.setStart(o.n, o.i); r.setEnd(o.n, o.f);
      const s = getSelection(); s.removeAllRanges(); s.addRange(r); ed.faixa = r.cloneRange();
      o.n.parentElement.scrollIntoView({ block: 'center', behavior: 'smooth' });
    };
    const irPara = (passo) => { const l = ocorrencias(); if (!l.length) { conta.textContent = achar.value ? 'Nada encontrado' : ''; return; } atual = (atual + passo + l.length) % l.length; conta.textContent = `${atual + 1} de ${l.length}`; mostrar(l[atual]); };
    const substituir = (tudo) => {
      const l = ocorrencias(); if (!l.length) return;
      if (!naFolha()) {
        const a = ed.area; const q = achar.value;
        a.value = tudo ? a.value.split(new RegExp(q.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'gi')).join(trocar.value) : a.value.slice(0, l[Math.max(0, atual)].i) + trocar.value + a.value.slice(l[Math.max(0, atual)].f);
        a.dispatchEvent(new Event('input'));
      } else {
        for (const o of (tudo ? l.reverse() : [l[Math.max(0, atual)]])) o.n.nodeValue = o.n.nodeValue.slice(0, o.i) + trocar.value + o.n.nodeValue.slice(o.f);
        folhaMudou(ed);
      }
      avisar(tudo ? `${l.length} ${l.length === 1 ? 'troca' : 'trocas'} no texto. Os campos e as lacunas não mudam.` : 'Trocado.');
      atual = -1; irPara(1);
    };
    achar.addEventListener('input', () => { atual = -1; irPara(1); });
    achar.addEventListener('keydown', (e) => { if (e.key === 'Enter') { e.preventDefault(); irPara(e.shiftKey ? -1 : 1); } if (e.key === 'Escape') { e.preventDefault(); ed.localizando = false; localizar.hidden = true; devolverFaixa(); } });
    const abrirLocalizar = () => { ed.localizando = true; localizar.hidden = false; const s = getSelection(); if (naFolha() && s.rangeCount && !s.isCollapsed && ed.folha.contains(s.anchorNode)) achar.value = s.toString().slice(0, 80); achar.focus(); achar.select(); if (achar.value) irPara(1); };

    // ---- atalhos (valem nos dois modos) ----
    const teclas = (e) => {
      const ctrl = e.ctrlKey || e.metaKey;
      if (ctrl && e.key.toLowerCase() === 's') { e.preventDefault(); descarregarFolha(ed); if (pode && ed.texto !== ed.original) salvarModeloTela(ed); return; }
      if (ctrl && e.key.toLowerCase() === 'f') { e.preventDefault(); abrirLocalizar(); return; }
      if (ctrl && e.key.toLowerCase() === 'k' && pode) { e.preventDefault(); abrirCampos(ed.botaoCampo); }
    };

    // ---- a folha ou o texto cru ----
    let escrita;
    if (naFolha()) {
      ed.doc = FolhaMd.analisar(ed.texto);
      const folha = el('div', { slot: 'folha-editor', role: 'textbox', 'aria-multiline': 'true', 'aria-label': 'Texto do modelo', spellcheck: true, contentEditable: pode ? 'true' : 'false', lang: 'pt-BR' },
        ed.doc.blocos.length ? ed.doc.blocos.map(folhaDoBloco) : el('p', {}, el('br')));
      ed.folha = folha;
      folha.addEventListener('focus', () => { document.execCommand('defaultParagraphSeparator', false, 'p'); document.execCommand('styleWithCSS', false, false); });
      folha.addEventListener('input', () => {
        if (!folha.firstElementChild) folha.append(el('p', {}, el('br')));
        // Digitar {{ abre a lista de campos (como o [+ Campo]); as chaves digitadas saem.
        const s = getSelection(); const n = s.anchorNode;
        if (pode && n?.nodeType === 3 && s.anchorOffset >= 2 && n.nodeValue.slice(s.anchorOffset - 2, s.anchorOffset) === '{{') {
          const o = s.anchorOffset; n.nodeValue = n.nodeValue.slice(0, o - 2) + n.nodeValue.slice(o);
          const r = document.createRange(); r.setStart(n, o - 2); r.collapse(true); s.removeAllRanges(); s.addRange(r); ed.faixa = r.cloneRange();
          abrirCampos(ed.botaoCampo);
        }
        folhaMudou(ed);
      });
      // Colar só texto: formatação de fora (Word, site) não entra no modelo.
      folha.addEventListener('paste', (e) => { e.preventDefault(); const t = e.clipboardData.getData('text/plain'); if (t) document.execCommand('insertText', false, t); });
      // Arrastar a assinatura para outro lugar: a marca mostra onde ela cai (antes ou depois do bloco sob o ponteiro).
      const alvoDoArraste = (e) => {
        let n = e.target.nodeType === 1 ? e.target : e.target.parentElement;
        while (n && n.parentElement && n.parentElement !== folha && !('condicional' in (n.parentElement.dataset || {}))) n = n.parentElement;
        if (!n || n === folha || n === ed.arrastando || 'seCabeca' in (n.dataset || {})) return null;
        const r = n.getBoundingClientRect();
        return { n, lado: e.clientY < r.top + r.height / 2 ? 'antes' : 'depois' };
      };
      const limparMarca = () => folha.querySelectorAll('[data-soltar]').forEach((x) => x.removeAttribute('data-soltar'));
      folha.addEventListener('dragstart', (e) => {
        const a = e.target.closest?.('[data-assinatura]');
        if (!a || !pode) return;
        ed.arrastando = a; a.setAttribute('data-arrastando', '');
        e.dataTransfer.effectAllowed = 'move'; e.dataTransfer.setData('application/x-adv-assinatura', a.dataset.rotulo);
      });
      folha.addEventListener('dragover', (e) => {
        if (!ed.arrastando) return;
        e.preventDefault(); e.dataTransfer.dropEffect = 'move';
        const alvo = alvoDoArraste(e); limparMarca(); if (alvo) alvo.n.setAttribute('data-soltar', alvo.lado);
      });
      folha.addEventListener('dragend', () => { ed.arrastando?.removeAttribute('data-arrastando'); ed.arrastando = null; limparMarca(); });
      folha.addEventListener('drop', (e) => {
        if (ed.arrastando) {
          e.preventDefault();
          const alvo = alvoDoArraste(e); const a = ed.arrastando;
          limparMarca(); a.removeAttribute('data-arrastando'); ed.arrastando = null;
          // No lugar novo, o bloco ganha a linha em branco de praxe (a de onde saiu não vale mais).
          if (alvo) { if (a._bloco) a._bloco = { ...a._bloco, antes: undefined }; alvo.n[alvo.lado === 'antes' ? 'before' : 'after'](a); folhaMudou(ed); }
          return;
        }
        if (!e.dataTransfer.types.includes('text/plain')) e.preventDefault();
      });
      folha.addEventListener('keydown', (e) => {
        teclas(e);
        if (e.key === 'Tab' && folha.contains(getSelection().anchorNode) && getSelection().anchorNode.parentElement?.closest('li')) { e.preventDefault(); document.execCommand(e.shiftKey ? 'outdent' : 'indent'); folhaMudou(ed); }
      });
      folha.addEventListener('click', (e) => {
        const f = e.target.closest('[data-ficha]'); if (!f) return;
        const r = document.createRange(); r.selectNode(f); const s = getSelection(); s.removeAllRanges(); s.addRange(r); ed.faixa = r.cloneRange();
      });
      ed.papel = el('div', { slot: 'folha-modelo' }, folha);
      escrita = el('div', { slot: 'folha-area' }, ed.papel);
      queueMicrotask(() => aplicarTimbradoNaFolha(ed));
    } else {
      ed.folha = null;
      const area = el('textarea', { slot: 'editor-modelo-texto', 'aria-label': 'Texto do modelo (Markdown)', spellcheck: 'true', readonly: !pode || null,
        on: { input: (e) => { ed.texto = e.target.value; clearTimeout(ed.tPrevia); ed.tPrevia = setTimeout(() => atualizarPreviaModelo(ed), 250); estadoDoEditor(ed); }, keydown: teclas } });
      area.value = ed.texto; ed.area = area;
      escrita = area;
    }
    const previa = el('aside', { slot: 'editor-modelo-previa', 'aria-label': 'Estrutura, campos e pendências do modelo' });
    ed.previa = previa;
    const corpo = el('div', { slot: 'editor-modelo', 'data-modo': ed.modo }, el('div', { slot: 'editor-modelo-escrita' }, barra, localizar, escrita, el('div', { slot: 'editor-rodape', class: 'peq suave' }, ed.rodape = el('span'), el('span', { text: naFolha() ? 'Ctrl+K ou {{ insere campo · Ctrl+F localiza · Ctrl+S salva' : 'Markdown: # título, ## cláusula, **negrito**, {{campo}}' }))), previa);
    queueMicrotask(() => { atualizarPreviaModelo(ed); if (ed.localizando) abrirLocalizar(); });
    return [topo, d0.do_pacote ? el('div', { slot: 'callout', 'data-estado': 'pendente', class: 'aviso-pacote' }, icone('package'), el('div', {}, el('strong', { text: 'Este modelo faz parte do pacote de contratação' }), el('div', { class: 'peq', text: 'O pacote novo já sai com este texto; os pacotes aprovados não mudam.' }))) : null, corpo];
  }
  /** Botões da barra que mostram o estado do cursor (negrito, itálico, estilo do parágrafo). */
  function marcarBarra(ed) {
    if (!ed?.folha?.isConnected) return;
    for (const [rot, cmd] of [['Negrito', 'bold'], ['Itálico', 'italic'], ['Lista', 'insertUnorderedList'], ['Lista numerada', 'insertOrderedList']]) {
      const b = ed.folha.closest('[data-slot="editor-modelo-escrita"]')?.querySelector(`[data-cmd="${rot}"]`);
      if (b) b.setAttribute('aria-pressed', String(document.queryCommandState(cmd)));
    }
    let n = getSelection().anchorNode; n = n?.nodeType === 3 ? n.parentElement : n;
    const bloco = n?.closest?.('h1, h2, h3, h4, blockquote, p, li, td, th');
    if (ed.estilo) ed.estilo.value = bloco?.closest('blockquote') ? 'blockquote' : ['H1', 'H2', 'H3'].includes(bloco?.tagName) ? bloco.tagName.toLowerCase() : 'p';
  }
  /** Painel ao lado: Estrutura (títulos e trechos condicionais), Campos (por origem) e Pendências (lacunas e precedentes). */
  function atualizarPreviaModelo(ed) {
    if (!ed.previa?.isConnected) return;
    const md = String(ed.texto);
    const conhecidos = new Set((D.campos_modelo || []).flatMap((g) => g.campos));
    const ocorr = {}; for (const x of md.matchAll(/\{\{\s*([^{}]+?)\s*\}\}/g)) ocorr[x[1]] = (ocorr[x[1]] || 0) + 1;
    const campos = Object.keys(ocorr);
    const desconhecidos = campos.filter((c) => conhecidos.size && !conhecidos.has(c) && !c.endsWith('.*') && !/^[#/]/.test(c));
    const lacunas = [...md.matchAll(/(?<!\[)\[(?:lacuna|hipótese|conferir)[^\]]*\]/g)].map((x) => x[0]);
    const precedentes = [...md.matchAll(/\[\[pesquisa:\s*([^\]]*)\]\]/g)].map((x) => x[1]);
    const palavras = (md.replace(/<!--[\s\S]*?-->|\{\{[^}]*\}\}|[#>*`|-]/g, ' ').match(/[\p{L}\d]+/gu) || []).length;
    if (ed.rodape) ed.rodape.textContent = `${palavras} palavras · ${campos.length} ${campos.length === 1 ? 'campo' : 'campos'} · ${lacunas.length} ${lacunas.length === 1 ? 'lacuna' : 'lacunas'}`;
    // Ir até a ficha (ou o título) na folha; no modo Markdown, seleciona no texto.
    const irAte = (achar, textoMd) => {
      if (ed.folha?.isConnected) {
        const alvos = achar(); if (!alvos.length) return;
        ed.giro = ((ed.giro ?? -1) + 1) % alvos.length; const a = alvos[ed.giro];
        a.scrollIntoView({ block: 'center', behavior: 'smooth' }); a.setAttribute('data-piscando', ''); setTimeout(() => a.removeAttribute('data-piscando'), 1200);
        if (a.dataset.ficha) { const r = document.createRange(); r.selectNode(a); const s = getSelection(); s.removeAllRanges(); s.addRange(r); ed.faixa = r.cloneRange(); }
      } else if (ed.area) { const i = ed.area.value.indexOf(textoMd); if (i >= 0) { ed.area.focus(); ed.area.setSelectionRange(i, i + textoMd.length); } }
    };
    const fichas = (tipo, v) => () => [...ed.folha.querySelectorAll(`[data-ficha="${tipo}"]`)].filter((f) => v === undefined || f.dataset.v === v);
    const aba = ed.aba || 'estrutura';
    const abas = el('div', { slot: 'tabs', role: 'tablist', 'aria-label': 'Painel do modelo' }, [['estrutura', 'Estrutura'], ['campos', `Campos · ${campos.length}`], ['pendencias', `Pendências · ${lacunas.length + precedentes.length}`]].map(([v, t]) =>
      el('button', { type: 'button', role: 'tab', 'aria-selected': String(aba === v), on: { click: () => { ed.aba = v; atualizarPreviaModelo(ed); } } }, t)));
    let conteudoAba;
    if (aba === 'campos') {
      const grupos = {}; for (const c of campos) (grupos[c.split('.')[0]] ||= []).push(c);
      conteudoAba = [
        desconhecidos.length ? el('p', { class: 'peq', 'data-estado': 'urgente', text: `O adv não conhece: ${desconhecidos.join(', ')}. Vão virar [lacuna] na peça.` }) : null,
        campos.length ? Object.entries(grupos).map(([g, cs]) => el('section', {}, el('h3', { class: 'peq suave', text: GRUPO_CAMPO[g] ? `Do ${GRUPO_CAMPO[g]}` : 'Outros' }),
          el('ul', { slot: 'lista-linhas' }, cs.map((c) => el('li', {}, el('button', { type: 'button', slot: 'previa-item', title: origemCampo(c), on: { click: () => irAte(fichas('campo', c), `{{${c}}}`) } },
            icone(desconhecidos.includes(c) ? 'triangle-exclamation-point' : 'braces'), el('span', {}, el('span', { text: nomeCampo(c) }), el('code', { class: 'peq suave', text: c })), el('span', { class: 'peq suave', text: ocorr[c] > 1 ? `${ocorr[c]}×` : '' })))))))
          : el('p', { class: 'peq suave', text: 'Nenhum campo ainda. Use [+ Campo] ou digite {{ na folha.' })];
    } else if (aba === 'pendencias') {
      conteudoAba = [el('p', { class: 'peq suave', text: 'Lacunas: o que a advogada completa em cada peça. Precedentes: o pesquisador confere e cita com o link oficial.' }),
        lacunas.length ? el('section', {}, el('h3', { class: 'peq suave', text: `Lacunas · ${lacunas.length}` }), el('ul', { slot: 'lista-linhas' }, lacunas.map((l, i) => el('li', {}, el('button', { type: 'button', slot: 'previa-item', on: { click: () => { ed.giro = i - 1; irAte(fichas('lacuna'), l); } } }, icone('square-dashed'), el('span', { text: rotuloLacuna(l) })))))) : null,
        precedentes.length ? el('section', {}, el('h3', { class: 'peq suave', text: `Precedentes · ${precedentes.length}` }), el('ul', { slot: 'lista-linhas' }, precedentes.map((p) => el('li', {}, el('button', { type: 'button', slot: 'previa-item', on: { click: () => irAte(fichas('pesquisa', p), `[[pesquisa: ${p}`) } }, icone('book-open-text'), el('span', { text: p })))))) : null,
        lacunas.length + precedentes.length ? null : el('p', { class: 'peq suave', text: 'Nenhuma lacuna nem precedente.' })];
    } else {
      // Estrutura: os títulos e os trechos condicionais, na ordem, com recuo; clicar leva até lá.
      const itens = [];
      const doc = FolhaMd.analisar(md);
      let k = 0;
      const andar = (bs, fundo) => bs.forEach((b) => {
        if (b.tipo === 'titulo') { const i = k++; itens.push(el('li', { 'data-nivel': Math.min(b.nivel + fundo, 5) }, el('button', { type: 'button', slot: 'previa-item', on: { click: () => irAte(() => [ed.folha.querySelectorAll('h1, h2, h3, h4')[i]].filter(Boolean), b.bruto?.[0] || '') } },
          icone(b.nivel <= 1 ? 'heading-1' : b.nivel === 2 ? 'heading-2' : 'heading-3'), el('span', { text: FolhaMd.textoCanonico(b.texto).replace(/[*`]/g, '').replace(/\{\{\s*([^}]+?)\s*\}\}/g, (_, c) => nomeCampo(c)) || '(sem título)' })))); }
        if (b.tipo === 'assinatura' || b.tipo === 'quebra') {
          const ass = b.tipo === 'assinatura'; const i = itens.filter((x) => x.dataset.tipo === b.tipo).length;
          itens.push(el('li', { 'data-nivel': Math.min(2 + fundo, 5), 'data-tipo': b.tipo }, el('button', { type: 'button', slot: 'previa-item', on: { click: () => irAte(() => [ed.folha.querySelectorAll(ass ? '[data-assinatura]' : '[data-quebra]')[i]].filter(Boolean), b.bruto?.[0] || '') } },
            icone(ass ? 'pen-line' : 'separator-horizontal'), el('span', { text: ass ? `Assinatura: ${b.rotulo}` : 'Quebra de página' }))));
        }
        if (b.tipo === 'condicional') {
          const c = b.condicao;
          itens.push(el('li', { 'data-nivel': Math.min(2 + fundo, 5), 'data-condicional': '' }, el('button', { type: 'button', slot: 'previa-item', on: { click: () => irAte(() => [...ed.folha.querySelectorAll('section[data-condicional]')].filter((s) => s.dataset.condicao === c), b.abre || '') } }, icone('git-branch'), el('span', { text: `Só se: ${c}` }))));
          andar(b.filhos || [], fundo + 1);
        }
      });
      andar(doc.blocos, 0);
      conteudoAba = itens.length ? el('ol', { slot: 'estrutura-modelo' }, itens) : el('p', { class: 'peq suave', text: 'Sem títulos ainda. Use o estilo Título ou Cláusula na barra.' });
    }
    // 06/12/2026 (LíderHub, medido): cada aba do painel diz para que serve, no topo, antes da lista.
    const AJUDA_ABA = { estrutura: 'Títulos e trechos condicionais, na ordem do texto. Clique para ir até o trecho.', campos: 'Os dados que entram no texto. O caso e o escritório preenchem; clique para ver cada um na folha.' };
    ed.previa.replaceChildren(abas, el('div', { slot: 'previa-aba' }, AJUDA_ABA[aba] ? el('p', { class: 'peq suave', text: AJUDA_ABA[aba] }) : null, conteudoAba));
  }
  /**
   * Papel timbrado (pedido do dono, 06/12/2026; lib/escritorio/timbrado.mjs, `adv peca timbrado`): uma imagem da página A4
   * e as margens (mm) de onde o texto começa e termina. A folha do editor mostra a primeira página como sai; o
   * "Imprimir / salvar PDF" repete o timbrado em cada página (imagem fixa + cabeçalho e pé de tabela, que o navegador
   * repete). Vale para peças e documentos, não para mensagens. O texto do modelo não muda.
   */
  const MARGENS_TIMBRADO = { topo: 40, direita: 20, base: 30, esquerda: 25 };
  const MARGEM_TIMBRADO_MAX = { topo: 120, direita: 60, base: 120, esquerda: 60 };
  const ROTULO_MARGEM = { topo: 'Começa a', base: 'Termina a', esquerda: 'Esquerda', direita: 'Direita' };
  const DICA_MARGEM = { topo: 'Distância do topo da folha até a primeira linha do texto', base: 'Distância do pé da folha até a última linha do texto', esquerda: 'Margem esquerda do texto', direita: 'Margem direita do texto' };
  // Onde a imagem fica (LíderHub, menu do "Papel timbrado"; lib/escritorio/timbrado.mjs POSICOES/TAMANHOS).
  const POSICOES_TIMBRADO = [
    ['cabecalho', 'Cabeçalho', 'panel-top', 'Fica no topo da página, acima do texto. É onde a logo costuma ir.'],
    ['rodape', 'Rodapé', 'panel-bottom', 'Fica no pé da página, abaixo do texto. Bom para os contatos.'],
    ['fundo', 'Fundo da página', 'file-image', 'Fica atrás do texto: a folha timbrada inteira ou uma marca-d\'água. A margem do texto se ajusta.']];
  const TAMANHOS_TIMBRADO = { p: [30, 'Pequena'], m: [50, 'Média'], g: [100, 'Grande'] };
  const comTimbrado = (id) => !/^(mensagens|caso)\//.test(String(id || ''));
  function timbradoAtual(refazer) {
    const vazio_ = { ativo: false, margens: { ...MARGENS_TIMBRADO }, posicao: 'fundo', tamanho: 'm', carregado: !MODO_API };
    if (!MODO_API) return vazio_;
    if (E.timbrado && !refazer) return E.timbrado;
    if (!E.timbradoLendo) {
      E.timbradoLendo = true;
      api('/api/timbrado').then((r) => { E.timbrado = { ...r, carregado: true }; }).catch(() => { E.timbrado = { ...vazio_, carregado: true, erro: true }; })
        .finally(() => { E.timbradoLendo = false; aplicarTimbradoNaFolha(E.editorModelo); });
    }
    return E.timbrado || vazio_;
  }
  const urlTimbrado = (t) => `/api/timbrado/imagem?v=${encodeURIComponent(t.sha256 || '')}`;
  const posicaoTimbrado = (t) => (POSICOES_TIMBRADO.some(([v]) => v === t.posicao) ? t.posicao : 'fundo');
  const larguraTimbrado = (t) => (TAMANHOS_TIMBRADO[t.tamanho] || TAMANHOS_TIMBRADO.m)[0];
  /**
   * Fundo (ou faixa de cabeçalho/rodapé) e margens na folha do editor, sem redesenhar (o cursor fica onde estava). Tudo em
   * proporção da largura do papel (padding em % e a faixa em cqw): a folha encolhe e o timbrado acompanha.
   */
  function aplicarTimbradoNaFolha(ed) {
    if (!ed?.papel?.isConnected) return;
    const t = timbradoAtual();
    const usar = t.ativo && comTimbrado(ed.id) && !E.semTimbradoNaFolha;
    const pos = posicaoTimbrado(t);
    const pc = (mm) => `${((mm / 210) * 100).toFixed(3)}%`;
    const m = { ...MARGENS_TIMBRADO, ...(t.margens || {}) };
    if (usar) ed.papel.dataset.timbrado = pos; else delete ed.papel.dataset.timbrado;
    ed.papel.style.backgroundImage = usar && pos === 'fundo' ? `url("${urlTimbrado(t)}")` : '';
    ed.papel.querySelector('[data-slot="timbrado-faixa"]')?.remove();
    if (usar && pos !== 'fundo') {
      const img = el('img', { src: urlTimbrado(t), alt: '' }); img.style.maxWidth = `${larguraTimbrado(t)}%`;
      const faixa = el('div', { slot: 'timbrado-faixa', 'data-lado': pos, 'aria-hidden': 'true' }, img);
      faixa.style.height = `${(((pos === 'cabecalho' ? m.topo : m.base) / 210) * 100).toFixed(3)}cqw`;
      ed.papel.append(faixa);
    }
    ed.folha.style.padding = usar ? `${pc(m.topo)} ${pc(m.direita)} ${pc(m.base)} ${pc(m.esquerda)}` : '';
    ed.folha.style.minHeight = usar ? 'auto' : '';
    if (ed.botaoTimbrado) ed.botaoTimbrado.setAttribute('aria-pressed', String(usar));
  }
  function dialogoTimbrado(ed) {
    const pode = ehAdvogada() && MODO_API;
    const d = el('dialog', { slot: 'dialog', 'aria-labelledby': 'dlg-timbrado' });
    const corpo = el('div', { slot: 'dialog-corpo' });
    const pe = el('div', { slot: 'dialog-pe' });
    // O que está na tela e ainda não foi salvo: margens, posição e tamanho.
    let cfg = null;
    const desenhar = () => {
      const t = timbradoAtual();
      if (!cfg) cfg = { ...MARGENS_TIMBRADO, ...(t.margens || {}), posicao: posicaoTimbrado(t), tamanho: t.tamanho in TAMANHOS_TIMBRADO ? t.tamanho : 'm' };
      const area = el('div', { slot: 'timbrado-area' },
        el('span', { 'data-alca': 'topo', title: 'Arraste para mudar onde o texto começa' }, 'O texto começa aqui'),
        el('span', { 'data-alca': 'base', title: 'Arraste para mudar onde o texto termina' }, 'O texto termina aqui'));
      const entradas = {};
      const pos = () => {
        area.style.top = `${(cfg.topo / 297) * 100}%`; area.style.bottom = `${(cfg.base / 297) * 100}%`;
        area.style.left = `${(cfg.esquerda / 210) * 100}%`; area.style.right = `${(cfg.direita / 210) * 100}%`;
        for (const [k, i] of Object.entries(entradas)) if (document.activeElement !== i) i.value = String(cfg[k]);
        if (faixa) faixa.style.height = `${(((cfg.posicao === 'cabecalho' ? cfg.topo : cfg.base) / 297) * 100)}%`;
      };
      const img = t.ativo ? el('img', { src: urlTimbrado(t), alt: 'Papel timbrado do escritório' }) : null;
      const faixa = img && cfg.posicao !== 'fundo' ? el('div', { slot: 'timbrado-faixa', 'data-lado': cfg.posicao }, img) : null;
      if (faixa) img.style.maxWidth = `${TAMANHOS_TIMBRADO[cfg.tamanho][0]}%`;
      const previa = el('div', { slot: 'timbrado-previa', 'data-posicao': cfg.posicao }, faixa || img || el('span', { class: 'peq suave', text: t.carregado ? 'Sem papel timbrado' : 'Lendo…' }), area);
      // Arrastar as linhas "começa aqui" e "termina aqui" (LíderHub: no timbrado de fundo, a margem se ajusta pela arte).
      for (const alca of area.querySelectorAll('[data-alca]')) {
        if (!pode) continue;
        alca.addEventListener('pointerdown', (e) => {
          e.preventDefault(); alca.setPointerCapture(e.pointerId);
          const k = alca.dataset.alca;
          const mover = (ev) => {
            const r = previa.getBoundingClientRect(); const y = Math.min(Math.max(ev.clientY - r.top, 0), r.height);
            const mm = Math.round(((k === 'topo' ? y : r.height - y) / r.height) * 297);
            cfg[k] = Math.min(MARGEM_TIMBRADO_MAX[k], Math.max(5, mm)); pos();
          };
          const soltar = () => { alca.removeEventListener('pointermove', mover); alca.removeEventListener('pointerup', soltar); alca.removeEventListener('pointercancel', soltar); };
          alca.addEventListener('pointermove', mover); alca.addEventListener('pointerup', soltar); alca.addEventListener('pointercancel', soltar);
        });
      }
      for (const k of ['topo', 'base', 'esquerda', 'direita']) {
        const i = el('input', { type: 'number', min: '5', value: String(cfg[k]), name: k, title: DICA_MARGEM[k], disabled: !pode || null });
        i.max = String(MARGEM_TIMBRADO_MAX[k]); i.step = '1';
        i.addEventListener('input', () => { const v = Number(i.value); if (Number.isFinite(v)) { cfg[k] = Math.min(MARGEM_TIMBRADO_MAX[k], Math.max(5, v)); pos(); } });
        entradas[k] = i;
      }
      pos();
      const posicoes = el('div', { slot: 'timbrado-posicoes', role: 'radiogroup', 'aria-label': 'Onde a imagem fica' }, POSICOES_TIMBRADO.map(([v, rot, ic, dica]) =>
        el('button', { type: 'button', role: 'radio', 'aria-checked': String(cfg.posicao === v), disabled: !pode || null, on: { click: () => { cfg.posicao = v; desenhar(); } } },
          icone(ic), el('span', {}, el('strong', { text: rot }), el('span', { class: 'peq suave', text: dica })))));
      const tamanhos = cfg.posicao === 'fundo' ? null : el('div', { slot: 'toggle-group', role: 'group', 'aria-label': 'Tamanho da imagem' }, Object.entries(TAMANHOS_TIMBRADO).map(([v, [, rot]]) =>
        el('button', { type: 'button', 'aria-pressed': String(cfg.tamanho === v), disabled: !pode || null, on: { click: () => { cfg.tamanho = v; desenhar(); } } }, rot)));
      const arquivo = el('input', { type: 'file', hidden: true, 'aria-label': 'Imagem do papel timbrado' });
      arquivo.accept = 'image/png,image/jpeg';
      arquivo.addEventListener('change', async () => {
        const f = arquivo.files?.[0]; if (!f) return;
        if (!['image/png', 'image/jpeg'].includes(f.type)) { avisar('Use uma imagem PNG ou JPG. Se o timbrado está em PDF ou Word, exporte a página (ou a logo) como imagem.', null, null, true); return; }
        if (f.size > 5 * 1024 * 1024) { avisar('Imagem grande demais: até 5 MB.', null, null, true); return; }
        try {
          const r = await api(`/api/timbrado?nome=${encodeURIComponent(f.name.slice(0, 120))}`, { method: 'POST', headers: { 'Content-Type': f.type, 'X-CSRF': SESSAO?.csrf || '' }, body: f });
          E.timbrado = { ...r.resultado, carregado: true }; avisar(r.resultado?.aviso || r.mensagem); desenhar(); aplicarTimbradoNaFolha(ed);
        } catch (e) { avisar(`Não gravou: ${e.message}`, null, null, true); }
      });
      const salvar = async () => {
        try { const r = await postarAcao({ acao: 'timbrado_margens', ...cfg }); E.timbrado = { ...r.resultado, carregado: true }; cfg = null; avisar(r.mensagem); desenhar(); aplicarTimbradoNaFolha(ed); }
        catch (e) { avisar(`Não gravou: ${e.message}`, null, null, true); }
      };
      const tirar = async () => {
        try { const r = await postarAcao({ acao: 'timbrado_remover' }); E.timbrado = { ...r.resultado, carregado: true }; avisar(r.mensagem); desenhar(); aplicarTimbradoNaFolha(ed); }
        catch (e) { avisar(`Não tirou: ${e.message}`, null, null, true); }
      };
      const mostrar = el('input', { type: 'checkbox', checked: !E.semTimbradoNaFolha, on: { change: (e) => { E.semTimbradoNaFolha = !e.target.checked; aplicarTimbradoNaFolha(ed); } } });
      corpo.replaceChildren(
        el('h2', { id: 'dlg-timbrado', text: 'Papel timbrado' }),
        el('p', { class: 'suave', text: 'A imagem do escritório (PNG ou JPG, até 5 MB) entra em todas as páginas das peças e dos documentos: na folha do editor e no Imprimir / salvar PDF. O texto do modelo não muda; o ZapSign recebe só o texto.' }),
        el('div', { slot: 'timbrado-corpo' }, previa,
          el('div', { slot: 'timbrado-lado' },
            el('h3', { class: 'peq suave', text: 'Onde a imagem fica?' }), posicoes,
            tamanhos ? el('h3', { class: 'peq suave', text: 'Tamanho' }) : null, tamanhos,
            el('h3', { class: 'peq suave', text: 'Onde o texto começa e termina (mm)' }),
            el('div', { slot: 'timbrado-margens' }, ['topo', 'base', 'esquerda', 'direita'].map((k) =>
              el('label', { slot: 'timbrado-margem' }, el('span', { class: 'peq', text: ROTULO_MARGEM[k] }), el('span', { class: 'linha', style: 'gap:4px' }, entradas[k], el('span', { class: 'peq suave', text: 'mm' }))))),
            pode ? el('p', { class: 'peq suave', text: 'Ou arraste as linhas tracejadas na folha ao lado.' }) : null,
            el('label', { class: 'peq', style: 'display:flex;align-items:center;gap:6px;margin-top:4px' }, mostrar, 'Mostrar o timbrado na folha do editor'),
            t.ativo && t.largura ? el('p', { class: 'peq suave', text: `${t.nome || t.arquivo} · ${t.largura} × ${t.altura} px` }) : null,
            pode ? null : el('p', { class: 'peq suave', text: MODO_API ? 'Só a advogada troca o papel timbrado.' : 'No protótipo não se grava o timbrado. No servidor: adv peca timbrado --definir <imagem>.' }))),
        arquivo);
      pe.replaceChildren(
        pode && t.ativo ? botao('Tirar o timbrado', { variante: 'fantasma', icone: 'trash', on: { click: tirar } }) : null,
        el('span', { class: 'espaco' }),
        pode ? botao(t.ativo ? 'Trocar imagem…' : 'Enviar imagem…', { variante: 'contorno', icone: 'upload', on: { click: () => arquivo.click() } }) : null,
        pode ? botao('Salvar', { variante: 'primario', icone: 'check', on: { click: salvar } }) : null,
        el('button', { slot: 'button', 'data-variante': pode ? 'contorno' : 'primario', type: 'submit', value: 'fechar' }, 'Fechar'));
    };
    d.append(el('form', { method: 'dialog' }, corpo, pe));
    d.addEventListener('close', () => d.remove());
    document.body.append(d);
    desenhar();
    if (MODO_API && !E.timbrado?.carregado) { const t0 = setInterval(() => { if (E.timbrado?.carregado || !d.isConnected) { clearInterval(t0); if (d.isConnected) { cfg = null; desenhar(); } } }, 200); }
    d.showModal();
  }
  /**
   * Imprimir / salvar PDF numa folha A4: o conteúdo com as margens do timbrado e a imagem em cada página (no fundo, fixa;
   * no cabeçalho ou no rodapé, dentro do cabeçalho e do pé da tabela, que o navegador repete). Usa a impressão do
   * navegador ("Salvar como PDF"); nada sai do computador.
   */
  function imprimirFolha(conteudoNo, { timbrado = true, titulo = '' } = {}) {
    const t = timbradoAtual();
    const usar = timbrado && t.ativo;
    const pos = posicaoTimbrado(t);
    const m = { ...MARGENS_TIMBRADO, ...(t.margens || {}) };
    const caixa = el('div', { slot: 'impressao' });
    if (usar && pos === 'fundo') caixa.append(el('img', { slot: 'impressao-fundo', alt: '', src: urlTimbrado(t) }));
    const faixa = (mm) => { const img = el('img', { alt: '', src: urlTimbrado(t) }); img.style.maxWidth = `${larguraTimbrado(t)}%`; img.style.maxHeight = `${Math.max(4, mm - 6)}mm`; return img; };
    const celula = el('td', {}, conteudoNo); celula.style.padding = `0 ${m.direita}mm 0 ${m.esquerda}mm`;
    const topo = el('td', { 'data-faixa': usar && pos === 'cabecalho' ? '' : null }, usar && pos === 'cabecalho' ? faixa(m.topo) : null); topo.style.height = `${m.topo}mm`;
    const pe = el('td', { 'data-faixa': usar && pos === 'rodape' ? '' : null }, usar && pos === 'rodape' ? faixa(m.base) : null); pe.style.height = `${m.base}mm`;
    caixa.append(el('table', {}, el('thead', {}, el('tr', {}, topo)), el('tbody', {}, el('tr', {}, celula)), el('tfoot', {}, el('tr', {}, pe))));
    document.body.append(caixa);
    document.body.dataset.imprimindo = 'folha';
    const tituloAntes = document.title;
    if (titulo) document.title = titulo;
    const fim = () => { caixa.remove(); if (document.body.dataset.imprimindo === 'folha') delete document.body.dataset.imprimindo; document.title = tituloAntes; removeEventListener('afterprint', fim); };
    addEventListener('afterprint', fim);
    const imgs = [...caixa.querySelectorAll('img')].filter((i) => !i.complete);
    if (imgs.length) { let falta = imgs.length; const pronto = () => { if (--falta === 0) print(); }; imgs.forEach((i) => { i.addEventListener('load', pronto, { once: true }); i.addEventListener('error', pronto, { once: true }); }); } else print();
  }
  /** A folha do editor para imprimir: as fichas viram texto marcado (o nome do campo), sem a faixa de condição editável. */
  function folhaParaImprimir(ed) {
    const c = ed.folha.cloneNode(true);
    c.removeAttribute('contenteditable'); c.removeAttribute('role'); c.removeAttribute('aria-label'); c.style.padding = '0'; c.style.minHeight = '0';
    return c;
  }
  function sairDoEditorModelo(seguir) {
    const ed = E.editorModelo;
    descarregarFolha(ed);
    if (!ed || ed.texto === null || ed.texto === ed.original) { E.editorModelo = null; seguir(); return; }
    const d = el('dialog', { slot: 'dialog', 'data-estreito': true, role: 'alertdialog', 'aria-labelledby': 'dlg-t' }, el('form', { method: 'dialog' },
      el('div', { slot: 'dialog-corpo' }, el('h2', { id: 'dlg-t', text: 'Sair sem salvar?' }), el('p', { class: 'suave', text: 'O que você mudou neste modelo se perde.' })),
      el('div', { slot: 'dialog-pe' }, el('button', { slot: 'button', 'data-variante': 'contorno', type: 'submit', value: 'ficar', autofocus: true }, 'Ficar'), el('button', { slot: 'button', 'data-variante': 'perigo', type: 'submit', value: 'sair' }, 'Sair'))));
    d.addEventListener('close', () => { const v = d.returnValue; d.remove(); if (v === 'sair') { E.editorModelo = null; seguir(); } });
    document.body.append(d); abrirPergunta(d, 'ficar');
  }
  async function salvarModeloTela(ed) {
    if (!MODO_API) { avisar('Protótipo: nada foi gravado. No servidor, isto roda:', `adv peca modelo salvar --modelo ${ed.id} (o texto pela entrada padrão)`); return; }
    try {
      const r = await api('/api/modelo/salvar', { method: 'POST', headers: { 'Content-Type': 'application/json', 'X-CSRF': SESSAO?.csrf || '' }, body: JSON.stringify({ modelo: ed.id, texto: ed.texto }) });
      ed.original = ed.texto; ed.origem = r.resultado?.origem || ed.origem;
      estadoDoEditor(ed);
      avisar(`${r.mensagem}${r.resultado?.desconhecidos?.length ? ` Atenção: o adv não conhece ${r.resultado.desconhecidos.join(', ')}; na peça, vira [lacuna].` : ''}`);
      await atualizar(true);
    } catch (e) { avisar(`Não salvou: ${e.message}`, null, null, true); }
  }
  /**
   * Prévia do modelo (item 43; LíderHub 05/12: gaveta lateral, "N campos · Usado N vezes" no cabeçalho, folha com os
   * campos marcados e, no pé, [Editar] e [Usar num caso →]).
   */
  async function verModeloDialogo(m, titulo) {
    const d0 = detalheModelo(m);
    const linha = el('p', { class: 'peq suave', text: `${nomeGrupoModelo(d0.grupo)} · ${d0.usos ? `Usado ${d0.usos} ${d0.usos === 1 ? 'vez' : 'vezes'}` : 'Ainda não usado'}` });
    const corpo = el('div', { slot: 'previa-modelo-corpo' }, esqueleto('Lendo o modelo…', 8));
    const d = el('dialog', { slot: 'sheet', 'data-estreito': true, 'data-entrando': true, 'aria-labelledby': 'previa-t' });
    d.append(el('header', { slot: 'sheet-cabecalho' }, el('div', { slot: 'sheet-titulo' }, el('h2', { id: 'previa-t', tabindex: '-1', text: titulo }), linha),
      el('button', { slot: 'button', type: 'button', 'data-variante': 'fantasma', 'data-icone': true, 'aria-label': 'Fechar', title: 'Fechar', on: { click: () => d.close() } }, icone('x'))),
    corpo,
    el('footer', { slot: 'sheet-rodape' },
      ehAdvogada() && !d0.arquivado ? el('button', { slot: 'button', 'data-variante': 'contorno', type: 'button', on: { click: () => { d.close(); ir(`documentos/modelos/editar/${m}`); } } }, icone('pencil'), 'Editar') : null,
      d0.arquivado ? null : el('button', { slot: 'button', 'data-variante': 'primario', type: 'button', on: { click: () => { d.close(); usarModelo(m); } } }, 'Usar num caso', icone('arrow-right'))));
    d.addEventListener('close', () => { const v = d._volta; d.remove(); v?.isConnected && v.focus(); });
    d._volta = document.activeElement;
    document.body.append(d); d.showModal(); d.querySelector('h2').focus();
    if (!MODO_API) { corpo.replaceChildren(vazio('A demonstração estática não lê o texto dos modelos. Veja no servidor.')); return; }
    try {
      const r = await api(`/api/modelo?nome=${encodeURIComponent(m)}`);
      linha.textContent = `${nomeGrupoModelo(d0.grupo)} · ${r.campos.length} ${r.campos.length === 1 ? 'campo' : 'campos'} · ${d0.usos ? `Usado ${d0.usos} ${d0.usos === 1 ? 'vez' : 'vezes'}` : 'Ainda não usado'}`;
      corpo.replaceChildren(el('div', { slot: 'folha-papel' }, textoComLacunas(r.texto)),
        el('details', { slot: 'previa-campos' }, el('summary', {}, `Campos que o adv preenche com o caso · ${r.campos.length}`), camposDoModelo(r.campos, () => d.close())),
        el('p', { class: 'peq suave', text: 'O que faltar no caso vira [lacuna] para a advogada completar.' }));
    } catch (e) { corpo.replaceChildren(vazio(`Não consegui ler: ${e.message}`)); }
  }
  /**
   * Novo contrato (LíderHub 05/12, `lidsign-new-contract`): tela de foco com barra de andamento, um passo por tela,
   * [Voltar] e [Continuar] no pé e, ao lado, a prévia ao vivo do contrato: o campo que falta em âmbar com o nome
   * legível, o já preenchido em verde com ✓. No adv, gerar não envia nada: o pacote vai para Aprovações.
   */
  const DOCS_PACOTE = [['contrato-honorarios', 'Contrato de honorários', 'O que o escritório faz e quanto cobra.'], ['procuracao-inss', 'Procuração do INSS', 'Para pedir e acompanhar no INSS.'],
    ['declaracao-hipossuficiencia', 'Declaração de hipossuficiência', 'Para a gratuidade da justiça.'], ['termo-lgpd', 'Termo LGPD', 'O consentimento para tratar os dados.']];
  const NOME_CAMPO_CONTRATO = { 'cliente.nome': 'Nome completo do cliente', 'cliente.cpf': 'CPF do cliente', 'cliente.email': 'E-mail do cliente', 'cliente.telefone': 'Telefone do cliente',
    'cliente.nascimento': 'Data de nascimento', 'cliente.cidade_uf': 'Cidade e UF do cliente', 'cliente.endereco': 'Endereço do cliente', 'cliente.rg': 'RG do cliente', 'cliente.estado_civil': 'Estado civil', 'cliente.profissao': 'Profissão',
    'caso.beneficio_alvo': 'Benefício', 'contrato.honorarios_percentual': 'Percentual dos honorários (ex.: 30)', 'contrato.honorarios_outros': 'Outros honorários', hoje: 'Data de hoje' };
  const NC = () => (E.novoContrato ||= { passo: 1, judicial: false, caso: '', data: HOJE, busca: '', gerado: null });
  /** Valor de um campo para a prévia: do caso (mascarado para a equipe), do escritório (Ajustes) ou a data de hoje. */
  const CAMPOS_SENSIVEIS = new Set(['cliente.cpf', 'cliente.rg', 'cliente.telefone', 'cliente.email', 'cliente.endereco', 'contratado.cpf']);
  const mascararDado = (v) => { const s = String(v || ''); return s.length <= 4 ? '••••' : `${'•'.repeat(Math.min(8, s.length - 2))}${s.slice(-2)}`; };
  function valorCampoContrato(c, k) {
    let val = '';
    if (c === 'hoje') val = new Date(`${HOJE}T12:00:00Z`).toLocaleDateString('pt-BR', { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'UTC' });
    else if (CAMPOS_ESCRITORIO[c]) { const v = CAMPOS_ESCRITORIO[c][0](); val = typeof v === 'string' ? v : v ? 'do escritório' : ''; }
    else if (k) {
      if (c === 'caso.beneficio_alvo') val = nomeBeneficio(k.beneficio);
      else { const [g, x] = c.split('.'); const v = k.detalhe?.dados?.[g]?.[x]; val = v ? String(v) : ''; }
    }
    if (val && E.lgpdMascarar && !E.revelarPII && CAMPOS_SENSIVEIS.has(c)) return mascararDado(val);
    return val;
  }
  /** O texto do contrato de honorários (modelo do escritório ou do plugin), lido uma vez e guardado. */
  function modeloContrato(redesenhar, k) {
    // Por caso: para a advogada, o servidor já devolve as [lacuna] de quem contrata e do cliente preenchidas, como o
    // pacote sairá (auditoria de 05/12/2026). Para a equipe, o texto do modelo.
    const chave = k?.id || '';
    E.modelosContrato ||= {};
    const m = (E.modelosContrato[chave] ||= { texto: '', lendo: false, erro: '', preenchido: false });
    if (!m.texto && !m.lendo && !m.erro && MODO_API) {
      m.lendo = true;
      api(`/api/modelo?nome=${encodeURIComponent('documentos/contrato-honorarios')}&contratado=1${chave ? `&caso=${encodeURIComponent(chave)}` : ''}`)
        .then((r) => { m.texto = String(r.texto || ''); m.preenchido = Boolean(r.preenchido); }).catch((e) => { m.erro = e.message; }).finally(() => { m.lendo = false; redesenhar(); });
    }
    return m;
  }
  /** Folha do contrato com fichas: preenchido em verde com ✓, o que falta em âmbar com o nome legível. Devolve [legenda, folha]. */
  function folhaContrato(k, redesenhar, legenda = 'Prévia: o texto se completa conforme você escolhe.') {
    if (!MODO_API) return [el('p', { class: 'peq suave', text: 'A demonstração estática não lê o texto do contrato. Veja no servidor.' })];
    const m = modeloContrato(redesenhar, k);
    if (m.erro) return [el('p', { class: 'peq suave', text: `Não consegui ler o contrato: ${m.erro}` })];
    if (!m.texto) return [esqueleto('Lendo o contrato…', 10)];
    if (k && !k.detalhe) carregar(`caso:${k.id}`, `/api/caso?id=${encodeURIComponent(k.id)}`, (r) => { k.detalhe = r; });
    const pre = el('pre', { slot: 'folha-papel' });
    let faltam = 0;
    for (const p of m.texto.split(/(\{\{[^}]+\}\})/)) {
      if (!p.startsWith('{{')) { pre.append(document.createTextNode(p.replace(/^#+\s*/gm, '').replace(/\*\*/g, ''))); continue; }
      const c = p.slice(2, -2).trim();
      const v = valorCampoContrato(c, k);
      if (!v) faltam++;
      pre.append(v ? el('mark', { slot: 'campo-folha', 'data-campo': c, 'data-preenchido': true, title: `${NOME_CAMPO_CONTRATO[c] || c}: preenchido` }, icone('check'), v)
        : el('mark', { slot: 'campo-folha', 'data-campo': c, title: `${NOME_CAMPO_CONTRATO[c] || c}: ${k ? 'falta no caso; vira [lacuna]' : 'vem do caso'}` }, NOME_CAMPO_CONTRATO[c] || c));
    }
    const lacunasTexto = (m.texto.match(/\[lacuna[^\]]*\]/g) || []).length;
    return [el('p', { slot: 'folha-legenda' }, legenda, m.preenchido ? '' : ' Os dados de quem contrata entram ao gerar.', lacunasTexto ? ` ${lacunasTexto} trecho${lacunasTexto > 1 ? 's' : ''} [lacuna] a advogada completa no pacote.` : '', k?.detalhe ? el('span', { 'data-estado': faltam ? 'pendente' : 'assinado' }, faltam ? ` ${faltam} campo${faltam > 1 ? 's' : ''} em branco viram [lacuna].` : ' Nada em branco.') : null), pre];
  }
  function previaContrato(n, k) { return folhaContrato(k, () => { if (rota()[2] === 'novo') redesenharNoLugar('conteudo'); }); }
  /** Campos do contrato (coluna da direita da aba Contrato): o que o caso já tem e o que falta; passar o mouse marca na folha. */
  function camposDoContrato(k) {
    const m = E.modelosContrato?.[k.id]?.texto || '';
    const lista = [...new Set([...m.matchAll(/\{\{\s*([^}]+?)\s*\}\}/g)].map((x) => x[1]))];
    const campos = lista.length ? lista : Object.keys(NOME_CAMPO_CONTRATO);
    const marcar = (c, sim) => document.querySelectorAll(`mark[data-slot="campo-folha"][data-campo="${CSS.escape(c)}"]`).forEach((x) => { x.toggleAttribute('data-atual', sim); if (sim) x.scrollIntoView({ block: 'nearest' }); });
    const grupo = (titulo, filtro, editar) => {
      const cs = campos.filter(filtro);
      if (!cs.length) return null;
      const faltam = cs.filter((c) => !valorCampoContrato(c, k)).length;
      return [el('h3', { slot: 'sheet-secao-titulo' }, titulo, faltam ? el('span', { 'data-estado': 'pendente', text: ` · ${faltam} em branco` }) : null),
        el('ul', { slot: 'campos-contrato' }, cs.map((c) => {
          const v = valorCampoContrato(c, k);
          return el('li', { 'data-preenchido': v ? true : null, tabindex: '0', on: { mouseenter: () => marcar(c, true), mouseleave: () => marcar(c, false), focus: () => marcar(c, true), blur: () => marcar(c, false) } },
            el('span', { slot: 'campo-contrato-rotulo', text: NOME_CAMPO_CONTRATO[c] || c }),
            v ? el('span', { slot: 'campo-contrato-valor' }, icone('check'), v) : el('span', { slot: 'campo-contrato-falta', text: k.detalhe || !MODO_API ? 'Em branco' : '…' }));
        })),
        editar];
    };
    const ehAdv = SESSAO?.papel === 'advogada' || !MODO_API;
    return el('aside', { slot: 'sheet-campos', 'aria-label': 'Campos do contrato', 'data-aba': 'contrato' },
      el('div', {}, el('h2', { slot: 'campos-contrato-titulo', text: 'Campos do contrato' }), el('p', { class: 'peq suave', text: 'O que o adv põe no contrato. Passe o mouse para ver onde entra no texto.' }),
        E.lgpdMascarar ? botao(E.revelarPII ? 'Mascarar dados' : 'Revelar dados', { variante: 'fantasma', icone: E.revelarPII ? 'eye-off' : 'eye', compacto: true, on: { click: () => { E.revelarPII = !E.revelarPII; conteudo(rota()); } } }) : null),
      grupo('Cliente', (c) => c.startsWith('cliente.'), botao('Editar dados do cliente', { variante: 'contorno', icone: 'pencil', escrita: true, compacto: true, on: { click: () => editarDados(k, 'cliente') } })),
      grupo('Contrato', (c) => c.startsWith('contrato.') || c.startsWith('caso.'), ehAdv ? botao('Editar dados do contrato', { variante: 'contorno', icone: 'pencil', escrita: true, compacto: true, on: { click: () => editarDados(k, 'contrato') } }) : null),
      grupo('Escritório e data', (c) => !/^(cliente|contrato|caso)\./.test(c), el('a', { slot: 'button', 'data-variante': 'fantasma', 'data-compacto': true, href: '#/config/escritorio' }, icone('settings'), 'Dados do escritório')));
  }
  /** Saída com algo escolhido: pergunta (foco em Ficar) e mostra o que se perde. */
  function sairDoNovoContrato(seguir) {
    const n = E.novoContrato;
    const k = n?.caso ? caso(n.caso) : null;
    if (!n || (!k && n.passo === 1 && !n.judicial) || n.gerado) { E.novoContrato = null; seguir(); return; }
    const d = el('dialog', { slot: 'dialog', 'data-estreito': true, 'data-sair': true, role: 'alertdialog', 'aria-labelledby': 'dlg-t' }, el('form', { method: 'dialog' },
      el('div', { slot: 'dialog-corpo' }, el('span', { slot: 'sair-icone', 'aria-hidden': 'true' }, icone('file-exclamation-point')), el('h2', { id: 'dlg-t', text: 'Sair sem gerar?' }),
        el('p', { class: 'suave', text: 'Nada foi gerado. O que você escolheu aqui se perde.' }),
        el('span', { slot: 'sair-pilula' }, icone('file-text'), k ? `Pacote de ${semFict(k.apelido)}` : 'Pacote de contratação')),
      el('div', { slot: 'dialog-pe' }, el('button', { slot: 'button', 'data-variante': 'contorno', type: 'submit', value: 'ficar' }, 'Ficar'), el('button', { slot: 'button', 'data-variante': 'perigo', type: 'submit', value: 'sair' }, 'Sair'))));
    d.addEventListener('close', () => { const v = d.returnValue; d.remove(); if (v === 'sair') { E.novoContrato = null; seguir(); } });
    document.body.append(d); abrirPergunta(d, 'ficar');
  }
  function telaNovoContrato() {
    const n = NC();
    const k = n.caso ? caso(n.caso) : null;
    const redesenhar = () => conteudo(rota());
    const sair = () => sairDoNovoContrato(() => ir('documentos/contratos'));
    const candidatos = D.casos.filter((c) => c.etapa !== 'encerrado' && situacaoContrato(c)[0] === 'sem');
    const topo = el('header', { slot: 'foco-topo' }, botao('Voltar para os contratos', { variante: 'contorno', soIcone: true, icone: 'arrow-left', on: { click: sair } }), el('strong', { text: 'Novo contrato' }),
      el('div', { slot: 'foco-andamento', role: 'progressbar', 'aria-label': 'Andamento', 'aria-valuemin': '1', 'aria-valuemax': '3', 'aria-valuenow': String(n.gerado ? 3 : n.passo) }, el('i', { style: `width:${n.gerado ? 100 : Math.round((n.passo / 3) * 100)}%` })),
      el('span', { class: 'espaco' }), n.gerado ? null : botao('Cancelar', { variante: 'fantasma', icone: 'x', on: { click: sair } }));
    if (n.gerado) {
      return el('section', { slot: 'foco', 'aria-label': 'Novo contrato' }, topo, el('div', { slot: 'foco-fim' }, el('span', { slot: 'foco-fim-icone' }, icone('circle-check')), el('h1', { text: 'Pacote gerado' }), el('p', { class: 'suave', text: n.gerado }),
        el('div', { class: 'linha', style: 'gap:8px;justify-content:center;flex-wrap:wrap' },
          el('a', { slot: 'button', 'data-variante': 'primario', href: '#/aprovacoes/pendentes' }, icone('stamp'), 'Ir às Aprovações'),
          k ? el('a', { slot: 'button', 'data-variante': 'contorno', href: `#/casos/${encodeURIComponent(k.id)}/contrato` }, icone('signature'), 'Ver o contrato do caso') : null,
          botao('Novo contrato', { variante: 'fantasma', icone: 'plus', on: { click: () => { E.novoContrato = null; redesenhar(); } } }))));
    }
    const opcao = ({ marcado, desligado, titulo, apoio, pilula, onde, radio }) => el('label', { slot: 'foco-opcao', 'data-marcado': marcado || null, 'data-desligado': desligado || null },
      el('input', { type: radio ? 'radio' : 'checkbox', name: radio ? 'caso-novo-contrato' : null, checked: marcado || null, disabled: desligado || null, on: { change: onde || null } }),
      el('span', { slot: 'foco-opcao-texto' }, el('strong', { text: titulo }), apoio ? el('span', { class: 'peq suave', text: apoio }) : null), pilula ? el('span', { slot: 'foco-pilula', text: pilula }) : null);
    let titulo; let sub; let corpo;
    if (n.passo === 1) {
      titulo = 'O que vai no pacote?'; sub = 'O pacote de contratação do adv. O cliente assina tudo de uma vez, pelo link, depois que a advogada aprova.';
      corpo = [el('fieldset', { slot: 'foco-opcoes' }, el('legend', { class: 'sr', text: 'Documentos do pacote' }),
        ...DOCS_PACOTE.map(([, t, a]) => opcao({ marcado: true, desligado: true, titulo: t, apoio: a, pilula: 'Sempre vai' })),
        opcao({ marcado: n.judicial, titulo: 'Procuração judicial', apoio: 'Quando o caso vai (ou pode ir) para a Justiça.', pilula: 'Opcional', onde: (e) => { n.judicial = e.target.checked; redesenhar(); } })),
      el('div', { slot: 'foco-rodape-passo' }, el('p', { class: 'peq suave', text: 'Os textos vêm de Modelos de peças: o que é do escritório vale no lugar do original do plugin.' }),
        el('a', { slot: 'button', 'data-variante': 'contorno', href: '#/documentos/modelos' }, icone('list'), 'Ver os modelos'))];
    } else if (n.passo === 2) {
      const q = n.busca.trim().toLowerCase();
      const lista = candidatos.filter((c) => !q || semFict(c.apelido).toLowerCase().includes(q));
      titulo = 'Para quem é o contrato?'; sub = `${['Contrato de honorários', 'procurações', 'declaração', 'termo LGPD'].join(', ')}${n.judicial ? ' e procuração judicial' : ''}.`;
      corpo = [el('label', { slot: 'conversation-busca', 'data-grande': true }, icone('search'), el('input', { type: 'search', placeholder: 'Buscar o caso pelo nome', 'aria-label': 'Buscar o caso pelo nome', value: n.busca,
        on: { input: (e) => { n.busca = e.target.value; const pos = e.target.selectionStart; redesenhar(); const x = document.querySelector('[aria-label="Buscar o caso pelo nome"]'); x?.focus(); x?.setSelectionRange(pos, pos); } } })),
      candidatos.length ? el('fieldset', { slot: 'foco-opcoes' }, el('legend', { class: 'sr', text: 'Caso' }),
        ...(lista.length ? lista.slice(0, 40).map((c) => opcao({ radio: true, marcado: n.caso === c.id, titulo: semFict(c.apelido), apoio: `${nomeBeneficio(c.beneficio)} · ${nomeEtapa(c.etapa)}`, pilula: c.etapa === 'contratacao' ? 'Na contratação' : null,
          onde: () => { n.caso = c.id; redesenhar(); } })) : [el('p', { class: 'peq suave', text: 'Nenhum caso com esse nome.' })]))
        : vazio('Todos os casos ativos já têm pacote.', el('a', { slot: 'button', 'data-variante': 'contorno', href: '#/documentos/contratos' }, 'Ver os contratos')),
      el('p', { class: 'peq suave', text: 'Aparecem os casos ativos ainda sem pacote. Os dados do cliente vêm do cadastro do caso; o que faltar vira [lacuna] para a advogada completar.' })];
    } else {
      titulo = 'Revisar e gerar'; sub = 'Gerar não envia nada: o pacote vai para Aprovações, a advogada lê e aprova e só então sai o link para o cliente.';
      const data = el('input', { type: 'date', value: n.data, on: { change: (e) => { n.data = e.target.value || HOJE; } } });
      corpo = [el('dl', { slot: 'foco-resumo' },
        el('dt', { text: 'Caso' }), el('dd', {}, k ? el('strong', {}, ...fict(k.apelido)) : '—', k ? el('span', { class: 'peq suave', text: ` · ${nomeBeneficio(k.beneficio)} · ${nomeEtapa(k.etapa)}` }) : null),
        el('dt', { text: 'Documentos' }), el('dd', { text: [...DOCS_PACOTE.map(([, t]) => t), ...(n.judicial ? ['Procuração judicial'] : [])].join(' · ') }),
        el('dt', { text: 'Depois' }), el('dd', { text: k?.etapa === 'contratacao' ? 'Entra em Aprovações para a advogada.' : 'Fica na pasta do caso e entra em Aprovações quando o caso chegar à Contratação.' })),
      el('label', { slot: 'foco-campo' }, 'Data do pacote', data, el('span', { class: 'peq suave', text: 'Vai no fim do contrato e das procurações.' }))];
    }
    const podeSeguir = n.passo !== 2 || Boolean(k);
    const gerar = async (b) => {
      b.disabled = true;
      try {
        const r = await fazer(['adv peca contratacao', `--caso casos/${n.caso}`, n.judicial ? '--judicial' : '', n.data !== HOJE ? `--data ${n.data}` : ''].filter(Boolean).join(' '),
          { acao: 'contratacao_gerar', caso: n.caso, ...(n.judicial ? { judicial: true } : {}), ...(n.data !== HOJE ? { data: n.data } : {}) });
        if (r) { n.gerado = r.mensagem || 'Pacote gerado.'; redesenhar(); }
      } catch { b.disabled = false; }
    };
    const pe = el('footer', { slot: 'foco-pe' }, n.passo > 1 ? botao('Voltar', { variante: 'fantasma', on: { click: () => { n.passo--; redesenhar(); } } }) : el('span'),
      n.passo < 3 ? el('span', { slot: 'pendencia', 'aria-live': 'polite', text: podeSeguir ? '' : 'Falta: o caso' }) : null,
      n.passo < 3 ? botao('Continuar', { variante: 'primario', disabled: !podeSeguir, on: { click: () => { n.passo++; redesenhar(); } } })
        : botao('Gerar o pacote', { variante: 'primario', icone: 'file-plus', escrita: true, on: { click: (e) => gerar(e.currentTarget) } }));
    return el('section', { slot: 'foco', 'aria-label': 'Novo contrato', on: { keydown: (e) => { if (e.key === 'Enter' && e.target.tagName !== 'TEXTAREA' && e.target.type !== 'search' && podeSeguir && n.passo < 3 && !e.target.closest('a,button')) { e.preventDefault(); n.passo++; redesenhar(); } } } },
      topo, el('div', { slot: 'foco-corpo' },
        el('div', { slot: 'foco-coluna' }, el('div', { slot: 'foco-passo' }, el('h1', { text: titulo }), el('p', { class: 'suave', text: sub }), ...corpo), pe),
        el('aside', { slot: 'foco-previa', 'aria-label': 'Prévia do contrato' }, previaContrato(n, k))));
  }
  // ↑ ↓ andam entre as linhas das tabelas de registros; Home e End vão à primeira e à última (LíderHub: "Use as setas…").
  document.addEventListener('keydown', (e) => {
    const tr = e.target;
    if (e.defaultPrevented || tr.tagName !== 'TR' || !tr.closest('[data-slot="record-table"]') || !tr.parentElement || tr.parentElement.tagName !== 'TBODY') return;
    const irPara = { ArrowDown: tr.nextElementSibling, ArrowUp: tr.previousElementSibling, Home: tr.parentElement.firstElementChild, End: tr.parentElement.lastElementChild }[e.key];
    if (!irPara || irPara.getAttribute('tabindex') !== '0') return;
    e.preventDefault(); focarLinha(irPara);
  });
  /** Jurídico › Contratos (item 36): o contrato de cada caso, com filtro por situação e busca. */
  function situacaoContrato(c) {
    const ct = c.contrato;
    const ap = pendentes().some((a) => a.caso === c.id && a.tipo === 'contrato');
    if (c.assinatura === 'assinado' || ct?.assinado_em) return ['assinado', 'Assinado', 'assinado'];
    if (ct?.recusados) return ['recusado', 'Recusado ou expirado', 'urgente'];
    if (ct?.envios) return ['aguardando', 'Aguardando o cliente', 'pendente'];
    if (ct?.pacote_aprovado_em) return ['aprovado', 'Aprovado, falta enviar', 'novo'];
    if (ap) return ['aprovacao', 'Aguarda a advogada', 'pendente'];
    return ['sem', 'Sem pacote', null];
  }
  function telaContratos() {
    const SIT = [['', 'Todas as situações'], ['aprovacao', 'Aguarda a advogada'], ['aprovado', 'Aprovado, falta enviar'], ['aguardando', 'Aguardando o cliente'], ['recusado', 'Recusado ou expirado'], ['assinado', 'Assinado'], ['sem', 'Sem pacote']];
    const f = E.sitContrato || '';
    const q = (E.buscaContrato || '').toLowerCase();
    // Item 204 (LíderHub doc 21): filtro Modelo só com os modelos em uso e ordenação só pelas datas (pacote e assinatura).
    const mSel = E.modeloContrato || '';
    const nomeModeloContrato = (m) => nomeModelo(`documentos/${m}`);
    const ord = E.ordemContrato || null;
    const todos = D.casos.filter((c) => c.etapa !== 'encerrado' || c.contrato || c.assinatura === 'assinado');
    const modelosUsados = [...new Set(todos.map((c) => c.contrato?.modelo).filter(Boolean))].sort();
    const dataDe = (c, col) => (col === 'pacote' ? c.contrato?.pacote_aprovado_em : c.contrato?.assinado_em) || '';
    const lista = todos.filter((c) => (!f || situacaoContrato(c)[0] === f) && (!mSel || c.contrato?.modelo === mSel) && (!q || semFict(c.apelido).toLowerCase().includes(q)))
      .sort((a, b) => (!ord ? 0 : (dataDe(a, ord.col) || (ord.dir === 'desc' ? '' : '9')).localeCompare(dataDe(b, ord.col) || (ord.dir === 'desc' ? '' : '9')) * (ord.dir === 'desc' ? -1 : 1)));
    const cab = (t, col) => { if (!col) return el('th', { scope: 'col', text: t }); const ativo = ord?.col === col;
      return el('th', { scope: 'col', 'aria-sort': ativo ? (ord.dir === 'desc' ? 'descending' : 'ascending') : null },
        el('button', { type: 'button', slot: 'ordenar', title: `Ordenar por ${t}`, on: { click: () => { E.ordemContrato = ativo && ord.dir === 'desc' ? { col, dir: 'asc' } : ativo ? null : { col, dir: 'desc' }; conteudo(rota()); } } },
          t, icone(ativo ? (ord.dir === 'desc' ? 'chevron-down' : 'chevron-up') : 'chevrons-up-down'))); };
    const n = (k) => todos.filter((c) => situacaoContrato(c)[0] === k).length;
    return [el('div', { slot: 'toolbar' }, el('h1', { text: 'Contratos' }), el('span', { class: 'peq suave', text: `${n('assinado')} assinados · ${n('aguardando')} aguardando · ${n('aprovacao')} com a advogada` }),
      el('select', { slot: 'select', 'data-tamanho': 'm', 'aria-label': 'Situação', on: { change: (e) => { E.sitContrato = e.target.value; conteudo(rota()); } } }, SIT.map(([v, t]) => el('option', { value: v, text: v ? `${t} (${n(v)})` : t, selected: f === v }))),
      modelosUsados.length ? el('select', { slot: 'select', 'data-tamanho': 'm', 'aria-label': 'Modelo do contrato', on: { change: (e) => { E.modeloContrato = e.target.value; conteudo(rota()); } } },
        [['', 'Todos os modelos'], ...modelosUsados.map((m) => [m, `${nomeModeloContrato(m)} (${todos.filter((c) => c.contrato?.modelo === m).length})`])].map(([v, t]) => el('option', { value: v, text: t, selected: mSel === v }))) : null,
      botao('Exportar planilha', { variante: 'fantasma', icone: 'download', on: { click: () => baixarCsv('contratos', ['Caso', 'Benefício', 'Situação', 'Modelo', 'Documentos assinados', 'Documentos', 'Pacote aprovado', 'Enviado', 'Assinado', 'Ambiente', 'PDF assinado na pasta'], lista.map((c) => { const ct = c.contrato || {}; return [semFict(c.apelido), nomeBeneficio(c.beneficio), situacaoContrato(c)[1], ct.modelo || '', ct.assinados ?? '', ct.envios || ct.documentos || '', ct.pacote_aprovado_em || '', ct.enviado_em || '', ct.assinado_em || (c.assinatura === 'assinado' ? 'sim' : ''), ct.envios ? (ct.sandbox ? 'sandbox' : 'produção') : '', ct.pdf_assinado ? 'sim' : '']; })) } }),
      el('label', { slot: 'conversation-busca', style: 'margin:0;min-width:200px' }, icone('search'), el('input', { type: 'search', placeholder: 'Buscar caso', 'aria-label': 'Buscar contrato pelo caso', value: E.buscaContrato || '', on: { input: (e) => { E.buscaContrato = e.target.value; const pos = e.target.selectionStart; conteudo(rota()); const x = document.querySelector('[aria-label="Buscar contrato pelo caso"]'); x?.focus(); x?.setSelectionRange(pos, pos); } } })),
      el('span', { class: 'espaco' }),
      el('a', { slot: 'button', 'data-variante': 'primario', href: '#/documentos/contratos/novo' }, icone('plus'), 'Novo contrato')),
      el('p', { slot: 'tela-descricao', text: 'O contrato de cada caso: o pacote, a aprovação da advogada, o envio para assinar e a assinatura.' }),
      lista.length ? el('div', { slot: 'record-table-frame' }, el('table', { slot: 'record-table' }, el('caption', { class: 'sr', text: 'Contratos. Use as setas para cima e para baixo para andar entre as linhas; Enter abre o contrato do caso.' }),
        el('thead', {}, el('tr', {}, [['Caso'], ['Situação'], ['Documentos'], ['Pacote aprovado', 'pacote'], ['Enviado'], ['Assinado', 'assinado'], ['Ambiente'], ['PDF assinado'], ['']].map(([t, col]) => cab(t, col)))),
        el('tbody', {}, lista.map((c) => { const [, t, est] = situacaoContrato(c); const ct = c.contrato || {}; const abrir = () => ir(`casos/${encodeURIComponent(c.id)}/contrato`);
          return el('tr', { tabindex: '0', 'data-estado': est === 'urgente' ? 'urgente' : null, on: { click: abrir, keydown: (e) => { if (e.key === 'Enter') abrir(); } } },
            // O modelo vai embaixo da situação (uma coluna a menos: a tabela já rolava para o lado).
            el('td', {}, el('strong', {}, ...fict(c.apelido)), el('div', { class: 'peq suave', text: nomeBeneficio(c.beneficio) })), el('td', {}, selo(t, est), ct.modelo ? el('div', { class: 'peq suave', text: nomeModeloContrato(ct.modelo) }) : null),
            el('td', { text: ct.envios ? `${ct.assinados}/${ct.envios} assinados` : ct.documentos ? `${ct.documentos} no pacote` : '—' }),
            el('td', { text: ct.pacote_aprovado_em ? dataBR(ct.pacote_aprovado_em) : '—' }), el('td', { text: ct.enviado_em ? dataBR(ct.enviado_em) : '—' }),
            el('td', { text: ct.assinado_em ? dataBR(ct.assinado_em) : c.assinatura === 'assinado' ? 'sim' : '—' }), el('td', {}, ct.envios ? selo(ct.sandbox ? 'Sandbox' : 'Produção', ct.sandbox ? null : 'assinado') : '—'),
            // O PDF assinado fica em documentos/07-contrato-e-procuracao/ do caso: aqui baixa direto pelo servidor sem expor caminho.
            el('td', {}, ct.pdf_assinado
              ? MODO_API
                ? el('button', { type: 'button', slot: 'button', 'data-variante': 'contorno', 'data-tamanho': 'm', title: 'Baixar PDF assinado do contrato',
                    on: { click: async (ev) => {
                      ev.stopPropagation();
                      const b = ev.currentTarget; b.disabled = true;
                      try {
                        const r = await fetch(`/api/caso/contrato/pdf?caso=${encodeURIComponent(c.id)}`);
                        if (!r.ok) { const j = await r.json().catch(() => ({})); throw new Error(j.message || 'PDF assinado não encontrado na pasta do caso.'); }
                        const blob = await r.blob();
                        const urlB = URL.createObjectURL(blob);
                        const a = el('a', { href: urlB, download: `${c.id}-contrato-assinado.pdf` });
                        document.body.append(a); a.click();
                        setTimeout(() => { URL.revokeObjectURL(urlB); a.remove(); }, 500);
                      } catch (e) { avisar(e.message, null, null, true); } finally { b.disabled = false; }
                    } } }, icone('download'), 'Baixar PDF')
                : el('span', { class: 'linha peq', title: 'O PDF assinado (baixado do ZapSign) está em documentos/07-contrato-e-procuracao/ do caso' }, icone('circle-check'), 'Na pasta')
              : el('span', { class: 'suave', text: '—' })),
            el('td', { slot: 'abrir-celula' }, el('a', { href: `#/casos/${encodeURIComponent(c.id)}/contrato`, tabindex: '-1', 'aria-label': `Abrir o contrato de ${semFict(c.apelido)}` }, icone('maximize-2'))));
        })))) : vazio('Nenhum contrato com esse filtro.')];
  }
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
  /** Atendimento › Mensagens (item 46): as mensagens-modelo do escritório, com busca, grupos e prévia no celular. */
  const GRUPOS_MSG = [['', 'Todas'], ['aviso', 'Avisos de compromisso'], ['lista', 'Listas de documentos'], ['outras', 'Andamento e contato']];
  const grupoMsg = (m) => (m.nome.startsWith('aviso') ? 'aviso' : m.nome.startsWith('lista') ? 'lista' : 'outras');
  const nomeMsg = (m) => m.nome.split('-').map((w) => ({ bpc: 'BPC', pericia: 'perícia', audiencia: 'audiência' }[w] || w)).join(' ').replace(/^./, (x) => x.toUpperCase());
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
  /** Item 171: onde cada grupo de mensagem entra no processo (repete referencias/whatsapp.md e as fases do funil). */
  const ONDE_ENTRA_MSG = {
    aviso: ['Depois de marcar perícia, audiência ou consulta', 'Os lembretes saem 7 dias e 1 dia antes, pela rotina de lembretes, se ligada em Ajustes › Atendimento. A equipe também pode usar na resposta.'],
    lista: ['Fase "Pede os documentos" do funil do WhatsApp', 'A assistente manda a lista do benefício depois da qualificação; saúde só com consentimento.'],
    outras: ['Andamento do caso e contato com o cliente', 'A equipe usa na resposta (digite / na conversa). Nada sai sem alguém enviar.'],
  };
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

