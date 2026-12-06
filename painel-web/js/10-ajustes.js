  // ---------- Configurações (só leitura; muda pelo adv config no terminal) ----------
  // ---------- Ajustes (padrão de página das Configurações do LíderHub: título + descrição, seções, linhas e rodapé) ----------
  /** Página de ajuste: cabeçalho com título e descrição, seções e, se houver, o rodapé [Cancelar] [Salvar alterações]. */
  // Auditoria de UX (05/12/2026): os comandos do terminal ficam escondidos; "Mostrar comandos" (lembrado neste
  // navegador) mostra todos, para quem cuida do computador do escritório.
  const verComandos = () => { try { return localStorage.getItem('adv-ver-comandos') === '1'; } catch { return false; } };
  document.documentElement.toggleAttribute('data-ver-comandos', verComandos());
  function botaoComandos() {
    const v = verComandos();
    return el('button', { type: 'button', slot: 'button', 'data-variante': 'fantasma', 'aria-pressed': String(v), title: 'Os comandos do terminal que mudam cada ajuste no computador do escritório',
      on: { click: (e) => { const n = !verComandos(); try { localStorage.setItem('adv-ver-comandos', n ? '1' : '0'); } catch { /* vale até recarregar */ } document.documentElement.toggleAttribute('data-ver-comandos', n); e.currentTarget.setAttribute('aria-pressed', String(n)); e.currentTarget.lastChild.textContent = n ? 'Esconder comandos' : 'Mostrar comandos'; } } },
      icone('square-terminal'), el('span', { text: v ? 'Esconder comandos' : 'Mostrar comandos' }));
  }
  const paginaAjuste = (titulo, descricao, ...secoes) => {
    const pg = el('div', { slot: 'settings-page' },
      el('header', { slot: 'settings-cabecalho' }, el('div', { class: 'linha', style: 'justify-content:space-between;gap:8px;flex-wrap:wrap' }, el('h1', { text: titulo })), el('p', { class: 'suave', text: descricao })), ...secoes);
    if (pg.querySelector('[data-slot="settings-row-comando"]')) pg.querySelector('[data-slot="settings-cabecalho"] > .linha').append(botaoComandos());
    return pg;
  };
  const secaoAjuste = (titulo, descricao, ...conteudo) => el('section', { slot: 'settings-section', 'aria-label': titulo },
    el('div', { slot: 'settings-section-meta' }, el('h2', { text: titulo }), descricao ? el('p', { class: 'peq suave', text: descricao }) : null),
    el('div', { slot: 'settings-section-content' }, ...conteudo));
  /** Linha de ajuste: rótulo com ícone, valor e o comando que muda (com botão de copiar). */
  function linhaAjuste(ic, rotulo, valor, comando) {
    const vazioV = valor == null || valor === '';
    return el('div', { slot: 'settings-row' },
      el('div', { slot: 'settings-row-rotulo' }, icone(ic), rotulo),
      el('div', { slot: 'settings-row-valor' }, vazioV ? el('span', { class: 'suave', text: 'não definido' }) : valor),
      comando ? el('div', { slot: 'settings-row-comando' }, el('code', { text: comando }),
        el('button', { type: 'button', 'aria-label': `Copiar o comando: ${comando}`, title: 'Copiar o comando', on: { click: () => copiar(comando, CMD_COPIADO) } }, icone('copy'))) : el('span'));
  }
  async function copiar(texto, msg = 'Copiado.') {
    try { await navigator.clipboard.writeText(texto); avisar(msg); } catch { avisar('Não deu para copiar: selecione o texto e copie à mão.'); }
  }
  const CMD_COPIADO = 'Comando copiado. Cole no terminal e ajuste o valor.';
  const notaSoLeitura = () => el('p', { slot: 'settings-nota' }, icone('lock'), 'Só leitura: o painel não grava a configuração do escritório. Copie o comando e rode no terminal.');
  const semConfig = (titulo) => paginaAjuste(titulo, 'A demonstração estática não traz a configuração.', vazio('Veja no servidor: node painel-web/servidor.mjs --demo.'));

  // ---------- Ajustes editáveis (Configurações do LíderHub: [Editar] abre o painel lateral de 448; interruptor grava na hora) ----------
  // Lista fechada no servidor (servidor/ajustes.mjs); cada gravação é um `adv config` ou `adv whatsapp config`. Só a
  // advogada muda; a equipe vê os mesmos valores, só para leitura. No protótipo, o botão mostra o comando que rodaria.
  const podeAjustar = () => !MODO_API || SESSAO?.papel === 'advogada';
  const notaEquipeAjustes = () => (podeAjustar() ? null : el('p', { slot: 'settings-nota' }, icone('lock'), 'Só a advogada muda os ajustes do escritório. Você vê os valores atuais.'));
  /** Interruptor (role=switch) que grava ao mudar. */
  function interruptor(rotulo, ligado, aoMudar) {
    const b = el('button', { type: 'button', slot: 'switch', role: 'switch', 'aria-checked': String(Boolean(ligado)), 'aria-label': rotulo, disabled: !podeAjustar(), title: podeAjustar() ? null : 'Só a advogada muda',
      on: { click: async () => { const novo = b.getAttribute('aria-checked') !== 'true'; b.disabled = true; b.setAttribute('aria-checked', String(novo)); try { await aoMudar(novo); } catch { b.setAttribute('aria-checked', String(!novo)); } finally { b.disabled = !podeAjustar(); } } } },
      el('span', { slot: 'switch-thumb' }));
    return b;
  }
  /** Linha editável: rótulo com ícone, valor e, à direita, o controle (interruptor) ou nada. */
  const linhaValor = (ic, rotulo, valor, controle) => el('div', { slot: 'settings-row', 'data-editavel': true },
    el('div', { slot: 'settings-row-rotulo' }, icone(ic), rotulo),
    el('div', { slot: 'settings-row-valor' }, valor == null || valor === '' || (Array.isArray(valor) && !valor.length) ? el('span', { class: 'suave', text: 'não definido' }) : valor),
    el('div', { slot: 'settings-row-controle' }, controle || null));
  /** Seção com [Editar] no cabeçalho (LíderHub: "Editar dados" ao lado do título). */
  const secaoEditavel = (titulo, descricao, abrir, ...linhas) => el('section', { slot: 'settings-section', 'aria-label': titulo },
    el('div', { slot: 'settings-section-meta', 'data-com-acao': true }, el('div', {}, el('h2', { text: titulo }), descricao ? el('p', { class: 'peq suave', text: descricao }) : null),
      abrir && podeAjustar() ? botao('Editar', { variante: 'contorno', icone: 'pencil', on: { click: abrir } }) : null),
    el('div', { slot: 'settings-section-content' }, ...linhas));
  const gravarAjuste = (alvo, campos, comando) => fazer(comando, { acao: alvo === 'atendimento' ? 'ajuste_atendimento' : 'ajuste_escritorio', campos });
  const comandoEscritorio = (campos) => `adv config ${Object.entries(campos).map(([k, v]) => `--${k.replace(/_/g, '-')} ${typeof v === 'object' && v && !Array.isArray(v) ? Object.entries(v).map(([e, x]) => `${e}=${x ?? 'sem'}`).join(',') : JSON.stringify(Array.isArray(v) ? v.join(',') : typeof v === 'boolean' ? (v ? 'sim' : 'nao') : v)}`).join(' ')}`;
  const comandoAtendimento = (campos) => Object.entries(campos).map(([k, v]) => `adv whatsapp config --campo ${k} --valor ${JSON.stringify(Array.isArray(v) ? v.join(',') : typeof v === 'boolean' ? (v ? 'sim' : 'nao') : String(v))}`).join(' && ');
  /**
   * Painel lateral de edição (LíderHub: sheet de 448 com título, descrição, campos com asterisco, [Salvar] [Cancelar] e
   * "Descartar alterações?" ao sair com mudança). `ler()` devolve os campos; só os que mudaram vão para `salvar`.
   */
  function painelAjuste({ titulo, descricao, campos, ler, salvar }) {
    const d = el('dialog', { slot: 'painel-ajuste', 'aria-labelledby': 'aj-t' });
    const inicial = JSON.stringify(ler());
    const mudou = () => JSON.stringify(ler()) !== inicial;
    const ok = el('button', { slot: 'button', type: 'submit', 'data-variante': 'primario', disabled: true }, 'Salvar');
    const pend = el('span', { class: 'peq suave', text: 'Nenhuma alteração ainda.' });
    const erro = el('p', { slot: 'pendencia', role: 'alert' });
    const atualizarEstado = () => { const m = mudou(); ok.disabled = !m; pend.textContent = m ? '' : 'Nenhuma alteração ainda.'; };
    const sair = () => {
      if (!mudou()) { d.close(); return; }
      const q = el('dialog', { slot: 'dialog', role: 'alertdialog', 'aria-labelledby': 'aj-q' }, el('form', { method: 'dialog' },
        el('div', { slot: 'dialog-corpo' }, el('h2', { id: 'aj-q', text: 'Descartar alterações?' }), el('p', { class: 'suave', text: 'O que você mudou neste painel ainda não foi salvo.' })),
        el('div', { slot: 'dialog-pe' }, el('button', { slot: 'button', 'data-variante': 'contorno', type: 'submit', value: 'ficar' }, 'Continuar editando'), el('button', { slot: 'button', 'data-variante': 'perigo', type: 'submit', value: 'sair' }, 'Descartar'))));
      q.addEventListener('close', () => { q.remove(); if (q.returnValue === 'sair') d.close(); });
      d.append(q); abrirPergunta(q, 'ficar');
    };
    const form = el('form', { slot: 'painel-ajuste-form', on: {
      input: () => { atualizarEstado(); erro.textContent = ''; },
      change: () => { atualizarEstado(); },
      submit: async (e) => {
        e.preventDefault();
        const ini = JSON.parse(inicial); const agora = ler();
        const campos2 = Object.fromEntries(Object.entries(agora).filter(([k, v]) => JSON.stringify(v) !== JSON.stringify(ini[k])));
        if (!Object.keys(campos2).length) { d.close(); return; }
        ok.disabled = true;
        try { await salvar(campos2); d.close(); } catch (err) { erro.textContent = err?.message || 'Não salvou.'; ok.disabled = false; }
      } } },
      el('header', { slot: 'painel-ajuste-cab' }, el('div', {}, el('h2', { id: 'aj-t', text: titulo }), descricao ? el('p', { class: 'peq suave', text: descricao }) : null),
        el('button', { type: 'button', slot: 'lia-icone', 'aria-label': 'Fechar', title: 'Fechar', on: { click: sair } }, icone('x'))),
      el('div', { slot: 'painel-ajuste-corpo' }, ...campos),
      el('footer', { slot: 'painel-ajuste-pe' }, erro, pend, el('span', { class: 'espaco' }), el('button', { slot: 'button', type: 'button', 'data-variante': 'contorno', on: { click: sair } }, 'Cancelar'), ok));
    d.append(form);
    d.addEventListener('cancel', (e) => { e.preventDefault(); sair(); });
    d.addEventListener('close', () => d.remove());
    document.body.append(d);
    d.showModal();
    form.querySelector('input, textarea, select, button[aria-pressed]')?.focus();
  }
  /** Campo do painel: rótulo (com * se obrigatório), controle e ajuda. */
  const campoAj = (rotulo, controle, ajuda, obrigatorio) => el('label', { slot: 'campo-ajuste' }, el('span', { slot: 'campo-ajuste-rotulo' }, rotulo, obrigatorio ? el('span', { 'aria-hidden': 'true', text: '*' }) : null),
    controle, ajuda ? el('span', { class: 'peq suave', text: ajuda }) : null);
  const entrada = (valor, extra = {}) => el('input', { value: valor ?? '', ...extra });
  /** Grupo de botões pressionáveis (dias da semana, modalidades): devolve { no, valor() }. */
  function marcaveis(opcoes, marcados, { unico = false, rotulo } = {}) {
    let sel = new Set(marcados);
    const no = el('div', { slot: 'toggle-group', role: 'group', 'aria-label': rotulo });
    const desenhar = () => no.replaceChildren(...opcoes.map(([v, t]) => el('button', { type: 'button', 'aria-pressed': String(sel.has(v)), on: { click: () => {
      if (unico) sel = new Set([v]); else if (sel.has(v)) sel.delete(v); else sel.add(v);
      desenhar(); no.dispatchEvent(new Event('change', { bubbles: true }));
    } } }, t)));
    desenhar();
    return { no, valor: () => opcoes.map(([v]) => v).filter((v) => sel.has(v)) };
  }
  const DIAS_SEMANA = [[1, 'seg'], [2, 'ter'], [3, 'qua'], [4, 'qui'], [5, 'sex'], [6, 'sáb'], [0, 'dom']];
  /**
   * Dados do escritório e de quem contrata (Lote B): endereço, e-mail, CPF, foro… vão no contrato, nas procurações e no
   * termo LGPD. Só a advogada vê e muda; vêm por uma rota própria (/api/escritorio/dados), fora do painel relido a 30 s.
   */
  const CAMPOS_CONTRATADO = [['contratado.nome', 'Nome do contratado (advogada ou sociedade)'], ['contratado.oab', 'OAB (123456/UF)'], ['contratado.cpf', 'CPF'], ['contratado.cnpj', 'CNPJ (sociedade)'], ['contratado.endereco', 'Endereço'],
    ['contratado.email', 'E-mail'], ['contratado.foro', 'Foro do contrato'], ['contratado.guarda_dados', 'Por quanto tempo guarda os dados'], ['contratado.despesas', 'Despesas (quem paga)'],
    ['contratado.validade_procuracao', 'Validade da procuração'], ['contratado.encarregado', 'Encarregado de dados (LGPD)']];
  const CAMPOS_DADOS_ESC = [['escritorio.endereco', 'Endereço do escritório'], ['escritorio.email', 'E-mail do escritório'], ...CAMPOS_CONTRATADO];
  function secaoDadosDoEscritorio() {
    if (!MODO_API || SESSAO?.papel !== 'advogada') return null;
    if (E.dadosEsc === undefined) { carregar('dados-escritorio', '/api/escritorio/dados', (r) => { E.dadosEsc = r; }); return secaoAjuste('Dados do escritório', null, esqueleto('Lendo…', 2)); }
    const valor = (chave) => { const [g, k] = chave.split('.'); return (g === 'escritorio' ? E.dadosEsc.escritorio : E.dadosEsc.contratado)?.[k] || ''; };
    const editar = () => {
      const entradas = Object.fromEntries(CAMPOS_DADOS_ESC.map(([c, rot]) => [c, entrada(valor(c), { maxlength: 300, autocomplete: 'off' })]));
      painelAjuste({ titulo: 'Dados do escritório', descricao: 'Vão no contrato, nas procurações e no termo LGPD.',
        campos: CAMPOS_DADOS_ESC.map(([c, rot]) => campoAj(rot, entradas[c])),
        ler: () => Object.fromEntries(CAMPOS_DADOS_ESC.map(([c]) => [c, entradas[c].value.trim()])),
        salvar: async (campos) => {
          const antes = E.dadosEsc;
          E.dadosEsc = undefined;
          try { await gravarAjuste('atendimento', campos, comandoAtendimento(campos)); }
          catch (e) { E.dadosEsc = antes; throw e; }
        } });
    };
    return secaoEditavel('Dados do escritório', 'Contrato, procurações e termo LGPD. Só você vê.', editar,
      ...CAMPOS_DADOS_ESC.map(([c, rot]) => linhaValor(c.startsWith('escritorio') ? 'briefcase' : 'user-check', rot, valor(c))));
  }
  /**
   * Lixeira (Lote B): o que foi excluído — caso, documento, anotação, prazo, compromisso — para restaurar (equipe e
   * advogada) ou apagar de vez (só a advogada, digitando APAGAR). Embaixo, o histórico do escritório.
   */
  const TIPO_LIXEIRA = { caso: ['Caso', 'folder-open'], documento: ['Documento', 'file-text'], item: ['Item', 'sticky-note'] };
  function telaConfigLixeira() {
    if (!MODO_API) return paginaAjuste('Lixeira', 'O que foi excluído, para restaurar ou apagar de vez.', secaoAjuste('Na demonstração', null, vazio('A demonstração estática não tem lixeira.', null, 'no servidor ligado, o que a equipe exclui fica aqui até alguém restaurar ou a advogada apagar de vez.')));
    if (E.lixeira === undefined) { carregar('lixeira', '/api/lixeira', (r) => { E.lixeira = r; }); return esqueleto('Lendo a lixeira…', 4); }
    const relerDepois = (p) => p.then(() => { E.lixeira = undefined; conteudo(rota()); }).catch(() => {});
    const linhas = (E.lixeira.itens || []).map((x) => {
      const [t, ic] = TIPO_LIXEIRA[x.tipo] || [x.tipo, 'trash'];
      const o_que = x.tipo === 'caso' ? `Caso ${semFict(x.apelido)}` : x.tipo === 'documento' ? x.rel.split('/').pop() : `${NOME_ITEM[x.lista] || x.lista}: ${x.resumo}`;
      return el('div', { slot: 'settings-row', 'data-editavel': true },
        el('div', { slot: 'settings-row-rotulo' }, icone(ic), t),
        el('div', { slot: 'settings-row-valor' }, el('div', { text: o_que }), el('div', { class: 'peq suave', text: [x.tipo !== 'caso' ? `caso ${semFict(x.apelido)}` : x.caso, `excluído ${dataBR(x.em)} por ${semFict(x.por)}`, x.motivo].filter(Boolean).join(' · ') })),
        el('div', { slot: 'settings-row-controle', class: 'linha', style: 'gap:6px' },
          botao('Restaurar', { icone: 'undo-2', escrita: true, on: { click: () => relerDepois(fazer(`adv lixeira restaurar --id ${x.id}`, { acao: 'lixeira_restaurar', id: x.id })) } }),
          E.lixeira.pode_apagar ? botao('Apagar de vez', { icone: 'trash', escrita: true, variante: 'perigo', on: { click: () => {
            const conf = el('input', { required: true, autocomplete: 'off', placeholder: 'APAGAR' });
            dialogo({ titulo: 'Apagar de vez?', perigo: true, confirmar: 'Apagar de vez', descricao: `${o_que}. Sem volta: some da lixeira e do backup seguinte. O histórico guarda só que foi apagado.`,
              campos: [campo('Para confirmar, digite APAGAR', conf)], comando: () => `adv lixeira apagar --id ${x.id} --confirmar APAGAR`,
              pedido: () => { E.lixeira = undefined; return { acao: 'lixeira_apagar', id: x.id, confirmacao: conf.value }; } });
          } } }) : null));
    });
    const hist = (E.lixeira.historico || []).slice(0, 30).map((h) => el('li', {}, icone(h.acao === 'restaurar' ? 'undo-2' : 'trash'),
      el('div', {}, el('div', { text: `${ACAO_HISTORICO[h.acao] || h.acao}: ${h.alvo}` }), el('div', { class: 'peq suave', text: [`${dataBR(h.em)}, ${new Date(h.em).toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' })}`, semFict(h.por), h.motivo].filter(Boolean).join(' · ') }))));
    return paginaAjuste('Lixeira', 'O que foi excluído. Restaurar devolve ao lugar; apagar de vez é só a advogada e não tem volta. A lixeira entra no backup.',
      secaoAjuste('Na lixeira', linhas.length ? `${linhas.length} item(ns), o mais recente primeiro.` : null,
        ...(linhas.length ? linhas : [vazio('A lixeira está vazia.', null, 'casos, documentos, anotações, prazos e compromissos excluídos ficam aqui até alguém restaurar.')])),
      secaoAjuste('Histórico do escritório', 'Exclusões, restaurações e apagamentos. O de cada caso fica na Linha do tempo dele.',
        hist.length ? el('ul', { slot: 'lista-linhas' }, hist) : el('p', { class: 'peq suave', text: 'Nada registrado ainda.' })));
  }
  function telaConfigEscritorio() {
    const c = D.config;
    if (!c) return semConfig('Escritório');
    const salvarE = (campos) => gravarAjuste('escritorio', campos, comandoEscritorio(campos));
    const quemAssina = () => {
      const adv = entrada(c.advogado, { required: true, maxlength: 120, placeholder: 'Ex.: Dra. Maria Exemplo' });
      const oab = entrada(c.oabs.join(', '), { required: true, placeholder: '123456/UF, 654321/UF', class: 'mono' });
      const just = marcaveis([['federal', 'Federal'], ['estadual', 'Estadual']], [c.justica], { unico: true, rotulo: 'Justiça padrão' });
      painelAjuste({ titulo: 'Quem assina', descricao: 'Aparece nas peças, no contrato e na busca de intimações do DJEN.',
        campos: [campoAj('Advogada que assina', adv, null, true), campoAj('OAB', oab, 'Uma ou mais, separadas por vírgula. É por ela que a vigia busca as intimações.', true), campoAj('Justiça padrão', just.no, 'Onde o caso novo começa, se o pedido não disser.')],
        ler: () => ({ advogado: adv.value.trim(), oab: oab.value.split(',').map((x) => x.trim().toUpperCase()).filter(Boolean), justica: just.valor()[0] }), salvar: salvarE });
    };
    const equipe = () => {
      const t = el('textarea', { rows: 6, maxlength: 1300, placeholder: 'Um nome por linha. Ex.:\nDra. Ana (fictício)\nPedro, analista (fictício)', value: (c.equipe || []).join('\n') });
      painelAjuste({ titulo: 'Equipe do escritório', descricao: 'Os nomes que aparecem para escolher responsável e nas rotinas. Quem entra no painel fica em Pessoas e papéis.',
        campos: [campoAj('Nomes', t, 'Até 20, um por linha, sem vírgula.')], ler: () => ({ equipe: t.value.split('\n').map((x) => x.trim()).filter(Boolean) }), salvar: salvarE });
    };
    return paginaAjuste('Escritório', 'Quem assina, a equipe, e onde ficam os casos. Rotinas e backup: Gestão › Rotinas.',
      notaEquipeAjustes(),
      secaoEditavel('Quem assina', 'Aparece nas peças, no contrato e nas consultas ao DJEN.', quemAssina,
        linhaValor('user-check', 'Advogada', c.advogado),
        linhaValor('badge', 'OAB', c.oabs.join(', ')),
        linhaValor('landmark', 'Justiça padrão', c.justica === 'estadual' ? 'Estadual' : 'Federal')),
      secaoEditavel('Equipe', 'Os nomes para escolher responsável. Quem entra no painel: Pessoas e papéis.', equipe,
        linhaValor('users', 'Nomes', (c.equipe || []).length ? el('span', {}, ...(c.equipe || []).map((x) => el('span', { slot: 'chip-ajuste', text: semFict(x) }))) : '')),
      secaoDadosDoEscritorio(),
      secaoAjuste('Pastas', 'Onde o adv lê e grava os casos. Muda só no terminal (o painel não mexe em pasta).',
        linhaAjuste('folder-open', 'Pasta do escritório', c.escritorio, 'adv config --escritorio <pasta>'),
        linhaAjuste('search', 'Onde procurar casos', c.pastas_de_casos ? `${c.pastas_de_casos} pasta${c.pastas_de_casos > 1 ? 's' : ''}` : '', 'adv config --busca-casos "<pasta>,<pasta>"'),
        linhaAjuste('calendar-days', 'Feriados locais extras', c.feriados_extras ? `${c.feriados_extras} data${c.feriados_extras > 1 ? 's' : ''}` : el('span', { class: 'suave', text: 'nenhum · entram no arquivo de configuração do adv (feriados_extras), no terminal' }), null)));
  }
  /**
   * Senha provisória (cadastro e redefinição): nasce aqui, no navegador de quem cadastra, sem letras que se confundem.
   * Vai uma vez ao servidor, que guarda só o hash; quem a recebe cria a própria no primeiro acesso.
   */
  function senhaProvisoria() {
    const alfabeto = 'abcdefghjkmnpqrstuvwxyz23456789';
    const b = new Uint32Array(16);
    crypto.getRandomValues(b);
    return [...b].map((x) => alfabeto[x % alfabeto.length]).join('').match(/.{4}/g).join('-');
  }
  function campoSenhaProvisoria() {
    const inp = el('input', { readonly: true, class: 'mono', value: senhaProvisoria(), 'aria-label': 'Senha provisória', style: 'flex:1;min-width:0' });
    return { inp, campo: el('div', { style: 'display:grid;gap:6px' }, el('span', { style: 'font-weight:500', text: 'Senha provisória' }),
      el('div', { style: 'display:flex;gap:6px' }, inp,
        botao('Outra', { icone: 'refresh-cw', on: { click: () => { inp.value = senhaProvisoria(); } } }),
        botao('Copiar', { icone: 'copy', on: { click: () => copiar(inp.value, 'Senha provisória copiada. Passe à pessoa pessoalmente.') } })),
      el('p', { class: 'peq suave', text: 'Copie agora e passe pessoalmente (não por e-mail ou grupo). O painel não mostra esta senha de novo; no primeiro acesso a pessoa cria a dela.' })) };
  }
  const PODE_PAPEL = { advogada: 'Lê, assume e devolve conversas, anota, remarca, move casos e aprova (portões, contrato, envio ao Google). Cadastra pessoas.', equipe: 'Lê, assume e devolve conversas, anota, remarca e move casos (sem passar portão). Não aprova.' };
  const loginDoNome = (nome) => { const p = semFict(nome).normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().replace(/[^a-z\s]/g, '').trim().split(/\s+/).filter(Boolean); return (p.length > 1 ? `${p[0]}.${p.at(-1)}` : p[0] || '').slice(0, 32); };
  function escolhaPapel(atual) {
    const g = el('div', { slot: 'escolha-papel', role: 'radiogroup', 'aria-label': 'Papel' });
    for (const [v, t] of [['equipe', 'Equipe'], ['advogada', 'Advogada']]) g.append(el('label', {}, el('input', { type: 'radio', name: 'papel', value: v, checked: v === atual }), el('span', {}, el('strong', { text: t }), el('span', { class: 'peq suave', text: PODE_PAPEL[v] }))));
    return { g, valor: () => g.querySelector('input:checked')?.value };
  }
  function novaPessoa() {
    const nome = el('input', { required: true, maxlength: 80, placeholder: 'Nome e sobrenome', autocomplete: 'off' });
    const login = el('input', { required: true, maxlength: 32, pattern: '[a-z][a-z0-9._-]{1,31}', placeholder: 'ex.: maria.souza', autocomplete: 'off', autocapitalize: 'none', spellcheck: 'false' });
    let mexeu = false;
    nome.addEventListener('input', () => { if (!mexeu) login.value = loginDoNome(nome.value); });
    login.addEventListener('input', () => { mexeu = true; login.value = login.value.toLowerCase(); });
    const papel = escolhaPapel('equipe');
    const sp = campoSenhaProvisoria();
    dialogo({
      titulo: 'Nova pessoa no painel',
      descricao: 'Ela entra com o login e a senha provisória e, no primeiro acesso, cria a própria senha.',
      campos: [campo('Nome', nome), campo('Login', login), el('span', { class: 'peq suave', text: 'Letras minúsculas, números, ponto, hífen ou sublinhado; começa por letra.' }), papel.g, sp.campo],
      confirmar: 'Cadastrar',
      comando: () => `node painel-web/servidor.mjs usuario novo ${login.value || '<login>'} --nome "${nome.value}" --papel ${papel.valor()}`,
      pedido: () => ({ acao: 'usuario_novo', nome: nome.value, login: login.value, papel: papel.valor(), senha: sp.inp.value }),
    });
  }
  function mudarPapel(u) {
    const papel = escolhaPapel(u.papel);
    dialogo({ titulo: `Papel de ${semFict(u.nome)}`, descricao: 'Muda o que a pessoa pode fazer. As sessões abertas dela caem; ela entra de novo.', campos: [papel.g], confirmar: 'Mudar o papel',
      comando: () => `no painel (no terminal, usuario novo ${u.login} refaz o cadastro e pede outra senha)`,
      pedido: () => ({ acao: 'usuario_papel', login: u.login, papel: papel.valor() }) });
  }
  function redefinirSenha(u) {
    const sp = campoSenhaProvisoria();
    dialogo({ titulo: `Redefinir a senha de ${semFict(u.nome)}`, descricao: 'Para quando a pessoa esqueceu a senha. A atual deixa de valer e as sessões abertas dela caem.', campos: [sp.campo], confirmar: 'Redefinir',
      comando: () => `node painel-web/servidor.mjs usuario novo ${u.login} --nome "${semFict(u.nome)}" --papel ${u.papel}   (refaz o cadastro com a senha que você digitar)`,
      pedido: () => ({ acao: 'usuario_senha', login: u.login, senha: sp.inp.value }) });
  }
  function removerPessoa(u) {
    dialogo({ titulo: `Remover ${semFict(u.nome)} do painel?`, descricao: 'Ela deixa de entrar na hora (as sessões abertas caem). O que ela fez continua no registro dos casos. Para voltar, cadastre de novo.', campos: [], confirmar: 'Remover', perigo: true,
      comando: () => `node painel-web/servidor.mjs usuario remover ${u.login}`, pedido: () => ({ acao: 'usuario_remover', login: u.login }) });
  }
  function telaConfigPessoas() {
    const us = D.usuarios;
    if (!us) return semConfig('Pessoas e papéis');
    const advogada = !MODO_API || SESSAO?.papel === 'advogada';
    const eu = SESSAO?.login || D.usuario?.login || '';
    const nAdv = us.filter((u) => u.papel === 'advogada').length;
    const filtro = E.papelPessoas || '';
    const q = (E.buscaPessoas || '').trim().toLowerCase();
    const lista = us.filter((u) => !filtro || u.papel === filtro).filter((u) => !q || `${semFict(u.nome)} ${u.login}`.toLowerCase().includes(q));
    const papel = el('select', { slot: 'select', 'data-tamanho': 'm', 'aria-label': 'Papel', on: { change: (e) => { E.papelPessoas = e.target.value; conteudo(rota()); } } },
      [['', 'Todos os papéis'], ['advogada', 'Advogada'], ['equipe', 'Equipe']].map(([v, t]) => el('option', { value: v, text: t, selected: filtro === v })));
    const menu = (u) => {
      const proprio = u.login === eu;
      const ultima = u.papel === 'advogada' && nAdv <= 1;
      return el('button', { type: 'button', slot: 'coluna-menu', 'aria-label': `Ações de ${semFict(u.nome)}`, title: proprio ? 'Você (a sua conta fica em Minha conta)' : 'Ações', disabled: !advogada || proprio || null, 'aria-haspopup': 'menu',
        on: { click: (e) => popoverEm(e.currentTarget, 'pessoa', `Ações de ${semFict(u.nome)}`, (r, fechar) => [
          el('button', { type: 'button', slot: 'menu-item', disabled: (u.papel === 'advogada' && ultima) || null, title: ultima ? 'O escritório precisa de pelo menos uma advogada' : null, on: { click: () => { fechar(); mudarPapel(u); } } }, icone('badge'), 'Mudar o papel…'),
          el('button', { type: 'button', slot: 'menu-item', on: { click: () => { fechar(); redefinirSenha(u); } } }, icone('key-round'), 'Redefinir a senha…'),
          u.duas_etapas && u.login !== SESSAO?.login ? el('button', { type: 'button', slot: 'menu-item', on: { click: () => { fechar(); dialogo({ titulo: `Desligar a verificação de ${semFict(u.nome)}?`,
            descricao: 'Para quem perdeu o celular e os códigos de recuperação. As sessões abertas dela caem; no próximo login, entra só com a senha e pode ligar de novo.', confirmar: 'Desligar', perigo: true, campos: [],
            comando: () => `node painel-web/servidor.mjs usuario duas-etapas-desligar ${u.login}`, pedido: () => ({ acao: 'usuario_duas_etapas_desligar', login: u.login }) }); } } }, icone('shield'), 'Desligar a verificação em duas etapas…') : null,
          el('div', { slot: 'menu-separador' }),
          el('button', { type: 'button', slot: 'menu-item', 'data-perigo': true, disabled: ultima || null, title: ultima ? 'O escritório precisa de pelo menos uma advogada' : null, on: { click: () => { fechar(); removerPessoa(u); } } }, icone('user-x'), 'Remover do painel…'),
        ], 224) } }, icone('ellipsis'));
    };
    return paginaAjuste('Pessoas e papéis', 'Quem entra no painel e o que cada papel pode fazer. Advogada aprova, decide e cadastra; Equipe opera casos e conversas (sem aprovar).',
      secaoAjuste('Quem usa o painel', `${us.length} pessoa${us.length > 1 ? 's' : ''} com acesso. A senha fica guardada cifrada no computador do escritório; ninguém, nem o painel, consegue lê-la.`,
        el('div', { slot: 'settings-filtros' }, papel,
          el('label', { slot: 'conversation-busca', style: 'margin:0;flex:1;max-width:280px' }, icone('search'), el('input', { type: 'search', placeholder: 'Buscar por nome ou login', 'aria-label': 'Buscar pessoa', value: E.buscaPessoas || '',
            on: { input: (e) => { E.buscaPessoas = e.target.value; const pos = e.target.selectionStart; conteudo(rota()); const n = document.querySelector('[aria-label="Buscar pessoa"]'); n?.focus(); n?.setSelectionRange(pos, pos); } } })),
          el('span', { style: 'margin-left:auto' }), botao('Nova pessoa', { variante: 'primario', escrita: true, advogada: true, icone: 'user-plus', on: { click: novaPessoa } })),
        el('div', { slot: 'record-table-frame' }, el('table', { slot: 'record-table' },
          el('thead', {}, el('tr', {}, ['Pessoa', 'Login', 'Papel', 'Situação', ''].map((t) => el('th', { scope: 'col' }, t || el('span', { class: 'sr', text: 'Ações' }))))),
          el('tbody', {}, lista.map((u) => el('tr', {},
            el('td', {}, el('span', { class: 'linha' }, avatar(u.nome, { p: true }), ...fict(u.nome), u.login === eu ? el('span', { class: 'peq suave', text: ' (você)' }) : null)), el('td', {}, el('code', { text: u.login })),
            el('td', {}, selo(u.papel === 'advogada' ? 'Advogada' : 'Equipe', u.papel === 'advogada' ? 'assinado' : null)),
            el('td', {}, u.primeiro_acesso ? selo('Primeiro acesso pendente', 'pendente', 'key-round') : el('span', { class: 'peq suave', text: u.criado_em ? `desde ${dataBR(u.criado_em.slice(0, 10))}` : 'ativa' }), u.duas_etapas ? comDica(selo('2 etapas', 'assinado', 'shield-check'), 'Entra com senha e o código do aplicativo autenticador.') : null),
            el('td', { style: 'width:40px' }, menu(u)))))))),
      secaoAjuste('Pelo terminal', 'O mesmo cadastro também funciona no computador do escritório (útil para a primeira advogada).',
        linhaAjuste('user-plus', 'Nova pessoa', el('span', { class: 'suave', text: 'pede a senha no terminal' }), 'node painel-web/servidor.mjs usuario novo <login> --nome "Nome" --papel advogada|equipe'),
        linhaAjuste('x', 'Remover', el('span', { class: 'suave', text: 'na hora' }), 'node painel-web/servidor.mjs usuario remover <login>')));
  }
  /**
   * Metas e limites (LíderHub: Pipeline › Etapas, formulário em lista com [Cancelar] [Salvar alterações] desligado até
   * mudar). As 14 etapas são fixas; por etapa, a meta de dias, o limite de casos e com quem fica a bola.
   */
  const metasOriginais = (c = D?.config) => (c ? Object.fromEntries(Object.keys(N.ETAPAS).filter((e) => e !== 'encerrado').map((e) => [e, { meta: c.metas[e] ?? null, limite: c.limites[e] ?? null, bola: c.bola[e] || 'equipe' }])) : null);
  function telaConfigMetas() {
    const c = D.config;
    if (!c) return semConfig('Metas e limites');
    const etapas = Object.keys(N.ETAPAS).filter((e) => e !== 'encerrado');
    const nomeDono = { equipe: 'Equipe', advogada: 'Advogada', cliente: 'Cliente', terceiros: 'Terceiros (INSS, Justiça)' };
    const pode = podeAjustar();
    E.rascunhoMetas ??= null;
    const ini = metasOriginais(c);
    const r = E.rascunhoMetas || metasOriginais(c);
    const mudadas = () => etapas.filter((e) => JSON.stringify(r[e]) !== JSON.stringify(ini[e]));
    const pe = el('div', { slot: 'settings-pe' });
    const desenharPe = () => {
      const n = mudadas().length;
      pe.toggleAttribute('data-mudou', n > 0);
      E.metasMudadas = n;
      pe.replaceChildren(el('span', { class: 'peq suave', text: n ? `${n} etapa${n > 1 ? 's' : ''} com mudança` : 'Nenhuma alteração para salvar.' }), el('span', { class: 'espaco' }),
        el('button', { slot: 'button', type: 'button', 'data-variante': 'contorno', disabled: !n, on: { click: () => { E.rascunhoMetas = null; E.metasMudadas = 0; conteudo(rota()); } } }, 'Cancelar'),
        el('button', { slot: 'button', type: 'button', 'data-variante': 'primario', disabled: !n, on: { click: salvar } }, 'Salvar alterações'));
    };
    const numero = (e, k, max, rotulo) => el('input', { type: 'number', min: 0, max, value: r[e][k] ?? '', placeholder: '—', 'aria-label': `${rotulo}: ${nomeEtapa(e)}`, disabled: !pode,
      on: { input: (ev) => { E.rascunhoMetas = r; r[e] = { ...r[e], [k]: ev.target.value === '' ? null : Number(ev.target.value) }; ev.target.closest('li').toggleAttribute('data-mudou', JSON.stringify(r[e]) !== JSON.stringify(ini[e])); desenharPe(); } } });
    async function salvar() {
      const ms = mudadas();
      for (const e of ms) for (const [k, max, nome] of [['meta', 365, 'A meta'], ['limite', 999, 'O limite']]) {
        const v = r[e][k];
        if (v !== null && (!Number.isInteger(v) || v < 0 || v > max)) { avisar(`${nome} de ${nomeEtapa(e)} vai de 0 a ${max}.`, null, null, true); document.querySelector(`input[aria-label="${k === 'meta' ? 'Meta em dias' : 'Limite de casos'}: ${nomeEtapa(e)}"]`)?.focus(); return; }
      }
      const campos = {};
      for (const k of ['meta', 'limite', 'bola']) { const v = Object.fromEntries(ms.filter((e) => r[e][k] !== ini[e][k]).map((e) => [e, r[e][k]])); if (Object.keys(v).length) campos[k] = v; }
      try { await gravarAjuste('escritorio', campos, comandoEscritorio(campos)); E.rascunhoMetas = null; E.metasMudadas = 0; conteudo(rota()); } catch { /* o aviso já saiu */ }
    }
    desenharPe();
    return paginaAjuste('Metas e limites', 'A política do escritório para cada etapa: quantos dias um caso pode ficar nela, quantos casos cabem e com quem fica a bola.',
      notaEquipeAjustes(),
      secaoAjuste('Etapas', 'As 14 etapas são fixas (as mesmas do adv). Os portões, com o carimbo, só andam com a decisão da advogada. Vazio = sem meta ou sem limite.',
        el('div', { slot: 'settings-etapas-cab', 'aria-hidden': 'true' }, el('span'), el('span', { text: 'Etapa' }), el('span', { text: 'Meta (dias)' }), el('span', { text: 'Limite (casos)' }), el('span', { text: 'Com quem fica a bola' })),
        el('ol', { slot: 'settings-etapas', 'data-editavel': true }, etapas.map((e, i) => el('li', { 'data-mudou': JSON.stringify(r[e]) !== JSON.stringify(ini[e]) || null },
          el('span', { slot: 'contagem', text: String(i + 1) }),
          el('span', { slot: 'settings-etapa-nome' }, nomeEtapa(e), N.PORTOES[e] ? selo(N.PORTOES[e].nome, 'pendente', 'stamp') : null),
          // No celular os títulos das colunas somem: cada campo leva o seu rótulo (auditoria de 05/12/2026).
          el('label', { slot: 'meta-campo' }, el('span', { slot: 'meta-campo-rotulo', 'aria-hidden': 'true', text: 'Meta (dias)' }), numero(e, 'meta', 365, 'Meta em dias')),
          el('label', { slot: 'meta-campo' }, el('span', { slot: 'meta-campo-rotulo', 'aria-hidden': 'true', text: 'Limite (casos)' }), numero(e, 'limite', 999, 'Limite de casos')),
          el('label', { slot: 'meta-campo' }, el('span', { slot: 'meta-campo-rotulo', 'aria-hidden': 'true', text: 'Bola' }), el('select', { slot: 'select', 'data-tamanho': 'm', 'aria-label': `Bola: ${nomeEtapa(e)}`, disabled: !pode, on: { change: (ev) => { E.rascunhoMetas = r; r[e] = { ...r[e], bola: ev.target.value }; ev.target.closest('li').toggleAttribute('data-mudou', JSON.stringify(r[e]) !== JSON.stringify(ini[e])); desenharPe(); } } },
            Object.entries(nomeDono).map(([v, t]) => el('option', { value: v, text: t, selected: r[e].bola === v })))))))),
      pode ? pe : null);
  }

  // ---------- Alertas e sons (LíderHub: Notificações com som por tipo de evento e ▶ Testar) ----------
  /** Sons sintetizados no navegador (sem arquivo): cada um é uma lista de [frequência, início, duração, forma]. */
  const SONS = {
    '': { nome: 'Sem som', notas: [] },
    sino: { nome: 'Sino', notas: [[880, 0, 0.6, 'sine'], [1320, 0, 0.45, 'sine']] },
    bip: { nome: 'Bip', notas: [[1000, 0, 0.12, 'square']] },
    estalo: { nome: 'Estalo', notas: [[1800, 0, 0.03, 'triangle'], [900, 0.03, 0.04, 'triangle']] },
    toque: { nome: 'Toque', notas: [[660, 0, 0.14, 'sine'], [880, 0.16, 0.18, 'sine']] },
    alerta: { nome: 'Alerta', notas: [[740, 0, 0.12, 'sawtooth'], [740, 0.18, 0.12, 'sawtooth'], [740, 0.36, 0.12, 'sawtooth']] },
    suave: { nome: 'Suave', notas: [[523, 0, 0.5, 'sine'], [659, 0.12, 0.5, 'sine']] },
  };
  /** Eventos que o painel percebe ao reler o escritório (a cada 30 s) e o som padrão de cada um. */
  const EVENTOS_ALERTA = [
    { id: 'prazo', nome: 'Prazo urgente', descricao: 'Um prazo do caso passou a ser urgente (vence em até 3 dias ou já venceu).', icone: 'hourglass', som: 'alerta' },
    { id: 'intimacao', nome: 'Intimação da vigia', descricao: 'A vigia leu uma intimação nova no DJEN.', icone: 'scale', som: 'sino' },
    { id: 'pessoa', nome: 'Conversa precisa de pessoa', descricao: 'A assistente passou uma conversa do WhatsApp para alguém da equipe.', icone: 'message-circle', som: 'toque' },
    { id: 'aprovacao', nome: 'Aprovação esperando você', descricao: 'Um portão, contrato ou envio pede a decisão da advogada.', icone: 'stamp', som: 'suave', soAdvogada: true },
    { id: 'documento', nome: 'Documento novo', descricao: 'Chegou documento na pasta de um caso.', icone: 'file-plus', som: '' },
    // Lote C, os avisos que faltavam: devolução ou pedido para você; automação pausada pelo teto de gasto.
    { id: 'pedido', nome: 'Pedido para você', descricao: 'A advogada devolveu um portão para você, ou alguém deixou um pedido no seu nome.', icone: 'hand', som: 'toque' },
    { id: 'automacao', nome: 'Automação pausada', descricao: 'A IA automática parou: o teto de gasto do dia (ou de um caso) foi atingido.', icone: 'bot', som: 'suave', soAdvogada: true },
  ];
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
  // ---------- Ajustes novos (itens 59, 60, 61, 63, 74, 91) ----------
  const diasSemana = (l) => (l || []).map((d) => ['dom', 'seg', 'ter', 'qua', 'qui', 'sex', 'sáb'][d] ?? d).join(', ');
  /**
   * A Lia no WhatsApp está no ar? (Lote D; adv servidor no computador do escritório, túnel só para /webhook). Diz o
   * motivo quando está desligada e o que fazer. Sem chave nem pid: só o estado.
   */
  function secaoLiaNoAr() {
    const sv = D.config?.servidor;
    if (!sv) return null;
    const lia = sv.partes.find((p) => p.nome === 'lia');
    const fora = sv.fora.find((f) => f.nome === 'lia');
    const [t, est, ic] = !sv.ligado_alguma_vez ? ['O servidor do escritório nunca foi ligado', 'pendente', 'circle-dashed']
      : !sv.no_ar ? ['O servidor do escritório está fora do ar', 'urgente', 'circle-x']
        : lia?.no_ar ? [`No ar, porta ${lia.porta}`, 'assinado', 'circle-check']
          : fora ? ['Desligada', 'pendente', 'circle-dashed'] : ['Religando', 'pendente', 'loader-circle'];
    const oQue = !sv.ligado_alguma_vez || !sv.no_ar ? 'Ligue o servidor no computador do escritório (no Windows, basta entrar de novo).'
      : fora ? `Motivo: ${fora.motivo}. Depois de resolver, reinicie o servidor no computador do escritório.` : lia?.religadas ? `Religada ${lia.religadas} vez(es) desde que o servidor ligou.` : '';
    return secaoAjuste('Atendente do WhatsApp (IA)', 'Roda no computador do escritório (adv servidor). Na API oficial, a Meta entrega as mensagens num endereço HTTPS público que abre só /webhook (Tailscale Funnel); a Evolution roda no mesmo computador e não precisa desse endereço. Como instalar: guia do Windows, parte "WhatsApp".',
      linhaValor(ic, 'Situação', selo(t, est, ic)),
      oQue ? el('p', { class: 'peq suave', style: 'padding:0 16px 8px', text: oQue }) : null);
  }
  /**
   * Roteiros do atendimento (lote 5, 04/12/2026): ligar e desligar por assunto, ver o que cada um pergunta e quando passa
   * à equipe, os critérios do BPC e as conversas marcadas fora do perfil. Só a advogada (rota /api/roteiros). A lista
   * gravada sempre leva a triagem: lista vazia voltaria aos padrões do adv.
   */
  const AREAS_ROTEIRO = { atendimento: 'Entrada', previdenciario: 'Previdenciário', trabalhista: 'Trabalhista', bancario: 'Bancário', consumidor: 'Consumidor' };
  function secaoRoteiros() {
    if (!MODO_API || SESSAO?.papel !== 'advogada') return null;
    if (E.roteiros === undefined) { carregar('roteiros', '/api/roteiros', (r) => { E.roteiros = r; }); return secaoAjuste('Roteiros', null, esqueleto('Lendo os roteiros…', 3)); }
    const { roteiros, criterios, marcadas, total_marcadas: total } = E.roteiros;
    const gravar = async (campos) => {
      await gravarAjuste('atendimento', campos, comandoAtendimento(campos));
      E.roteiros = undefined; E.propostasPadrao = undefined; conteudo(rota());
    };
    const ligar = async (r, ligado) => {
      if (ligado && r.aviso && !(await confirmarRoteiro(r))) throw new Error('não confirmado');
      await gravar({ 'roteiros.ativos': roteiros.filter((x) => (x.id === r.id ? ligado : x.ligado) || x.fixo).map((x) => x.id) });
    };
    const confirmarRoteiro = (r) => new Promise((resolve) => {
      const d = el('dialog', { slot: 'dialog', 'aria-labelledby': 'rt-t' }, el('form', { method: 'dialog' },
        el('div', { slot: 'dialog-corpo' }, el('h2', { id: 'rt-t', text: `Ligar o roteiro ${r.nome}?` }), el('p', { text: r.aviso })),
        el('div', { slot: 'dialog-pe' }, el('button', { slot: 'button', 'data-variante': 'contorno', type: 'submit', value: 'nao' }, 'Cancelar'), el('button', { slot: 'button', 'data-variante': 'primario', type: 'submit', value: 'sim' }, 'Ligar assim mesmo'))));
      d.addEventListener('close', () => { d.remove(); resolve(d.returnValue === 'sim'); });
      document.body.append(d); abrirPergunta(d, 'nao');
    });
    const ver = (r) => {
      const lista = (titulo, itens) => (itens.length ? [el('h3', { text: titulo }), el('ul', { class: 'peq' }, itens.map((x) => el('li', { text: x })))] : []);
      const d = el('dialog', { slot: 'dialog', 'aria-labelledby': 'rv-t' }, el('form', { method: 'dialog' },
        el('div', { slot: 'dialog-corpo', style: 'max-height:70vh;overflow:auto' }, el('h2', { id: 'rv-t', text: r.nome }), el('p', { class: 'peq suave', text: r.quando }),
          ...lista('Passa à equipe sem concluir quando', r.fora_do_perfil), ...lista('O que pergunta', r.dados)),
        el('div', { slot: 'dialog-pe' }, el('button', { slot: 'button', 'data-variante': 'primario', type: 'submit', value: 'ok' }, 'Fechar'))));
      d.addEventListener('close', () => d.remove());
      document.body.append(d); abrirPergunta(d, 'ok');
    };
    const editarCriterios = () => {
      const idade = entrada(criterios.bpc_idade_minima, { type: 'number', min: 18, max: 65, required: true });
      const unica = el('input', { type: 'checkbox', checked: criterios.bpc_condicao_unica_adulto });
      painelAjuste({ titulo: 'Critérios do BPC', descricao: 'Critérios do escritório, não da lei. Quem não passa vai para a equipe; a assistente nunca diz que não tem direito.',
        campos: [campoAj('Atender o BPC do idoso a partir de', idade, 'A lei pede 65 anos.', true), campoAj('Adulto com só autismo, ansiedade ou pânico vai para a equipe', unica)],
        ler: () => ({ idade: Number(idade.value), unica: unica.checked }),
        salvar: (c) => gravar({ 'roteiros.bpc_idade_minima': c.idade, 'roteiros.bpc_condicao_unica_adulto': c.unica }) });
    };
    const linhas = roteiros.map((r) => linhaValor('message-square-text', r.nome,
      el('span', { class: 'linha', style: 'gap:8px;flex-wrap:wrap' }, el('span', { class: 'peq suave', text: `${AREAS_ROTEIRO[r.area] || r.area}${r.fixo ? ' · sempre ligado' : ''}${r.marcadas ? ` · ${r.marcadas} fora do perfil` : ''}` }),
        botao('Ver', { variante: 'fantasma', compacto: true, on: { click: () => ver(r) } })),
      r.fixo ? null : interruptor(`Roteiro ${r.nome}`, r.ligado, (v) => ligar(r, v))));
    const fora = marcadas.map((m) => linhaValor('circle-dashed', semFict(m.nome) || m.contato,
      el('span', { class: 'peq' }, `${m.roteiro_nome} · ${m.descricao}`, el('span', { class: 'suave', text: ` · ${curta(String(m.em).slice(0, 10))}${m.com_a_equipe ? ' · esperando a equipe' : ''}` })),
      el('a', { slot: 'button', 'data-variante': 'contorno', href: `#/atendimento/todas/${encodeURIComponent(m.contato)}` }, 'Abrir')));
    return [
      secaoAjuste('Roteiros', 'O que a assistente pergunta em cada assunto. Assunto de roteiro desligado vai para a equipe.', ...linhas,
        linhaValor('user-check', 'Critérios do BPC', `A partir de ${criterios.bpc_idade_minima} anos · condição única em adulto: ${criterios.bpc_condicao_unica_adulto ? 'vai para a equipe' : 'segue o roteiro'}`,
          botao('Editar', { variante: 'contorno', compacto: true, on: { click: editarCriterios } }))),
      secaoAjuste('Fora do perfil', total > marcadas.length ? `As ${marcadas.length} mais recentes de ${total}.` : 'Quem decide encerrar é uma pessoa da equipe.',
        ...(fora.length ? fora : [el('p', { class: 'peq suave', style: 'padding:12px 16px', text: 'Nenhuma conversa marcada.' })])),
    ];
  }
  /**
   * Propostas padrão por roteiro (roteiros, lote 2; decisão do dono de 04/12/2026): a advogada escreve e aprova uma vez,
   * por assunto, o texto da proposta de honorários; a assistente apresenta só o aprovado, exatamente como está. Mudou o
   * texto, a aprovação cai. Só a advogada vê (rota /api/propostas-padrao) e aprova (com o hash do texto mostrado).
   */
  function secaoPropostasPadrao() {
    if (!MODO_API || SESSAO?.papel !== 'advogada') return null;
    if (E.propostasPadrao === undefined) { carregar('propostas-padrao', '/api/propostas-padrao', (r) => { E.propostasPadrao = r.propostas; }); return secaoAjuste('Propostas padrão', null, esqueleto('Lendo as propostas…', 2)); }
    const recarregar = async () => { E.propostasPadrao = undefined; conteudo(rota()); };
    const SITUACAO = { aprovada: ['Aprovada', 'assinado', 'circle-check'], rascunho: ['Rascunho', 'pendente', 'pencil'], sem_texto: ['Sem texto', null, 'circle-dashed'] };
    const editar = (p) => {
      const t = el('textarea', { rows: 10, maxlength: 2000, value: p.texto || '', placeholder: 'Como funciona, quanto e quando se paga. Sem promessa de resultado.' });
      const contador = el('span', { class: 'peq suave' });
      const contar = () => { contador.textContent = `${t.value.length}/2000`; };
      t.addEventListener('input', contar); contar();
      const doModelo = !p.texto && p.tem_modelo ? botao('Começar pelo texto que o escritório usava', { variante: 'contorno', compacto: true, icone: 'file-text', on: { click: async (ev) => {
        // O botão é guardado antes do await: depois dele, ev.currentTarget vale null (auditoria de 05/12/2026).
        const b = ev.currentTarget; b.disabled = true;
        try { const r = await api('/api/proposta-padrao/salvar', { method: 'POST', headers: { 'Content-Type': 'application/json', 'X-CSRF': SESSAO?.csrf || '' }, body: JSON.stringify({ roteiro: p.roteiro, modelo: true }) }); avisar(r.mensagem); b.closest('dialog')?.close(); await recarregar(); }
        catch (e) { avisar(`Não salvou: ${e.message}`, null, null, true); b.disabled = false; }
      } } }) : null;
      painelAjuste({ titulo: `Proposta padrão: ${p.nome}`, descricao: 'O texto que a assistente apresenta, exato, quando o roteiro termina. Ao salvar, vira rascunho até você aprovar.',
        campos: [campoAj('Texto', t, null, true), el('div', { class: 'linha', style: 'justify-content:space-between;gap:8px;flex-wrap:wrap' }, contador, doModelo)],
        ler: () => ({ texto: t.value.trim() }),
        salvar: async (c) => {
          const r = await api('/api/proposta-padrao/salvar', { method: 'POST', headers: { 'Content-Type': 'application/json', 'X-CSRF': SESSAO?.csrf || '' }, body: JSON.stringify({ roteiro: p.roteiro, texto: c.texto }) });
          avisar(r.mensagem); await recarregar();
        } });
    };
    const aprovar = (p) => {
      const d = el('dialog', { slot: 'dialog', 'aria-labelledby': 'pp-t' }, el('form', { method: 'dialog' },
        el('div', { slot: 'dialog-corpo' }, el('h2', { id: 'pp-t', text: `Aprovar a proposta padrão de ${p.nome}?` }),
          el('p', { class: 'peq suave', text: 'A assistente passa a apresentar este texto, sem mudar nada, a quem terminar o roteiro. Mudou o texto depois, a aprovação cai.' }),
          el('blockquote', { slot: 'proposta-padrao-texto', text: p.texto }),
          el('p', { class: 'peq suave mono', text: `SHA-256 ${p.sha256.slice(0, 16)}…` })),
        el('div', { slot: 'dialog-pe' }, el('button', { slot: 'button', 'data-variante': 'contorno', type: 'submit', value: 'nao' }, 'Cancelar'), el('button', { slot: 'button', 'data-variante': 'primario', type: 'submit', value: 'sim' }, 'Aprovar este texto'))));
      d.addEventListener('close', async () => {
        d.remove();
        if (d.returnValue !== 'sim') return;
        try { const r = await postarAcao({ acao: 'proposta_padrao_aprovar', roteiro: p.roteiro, hash: p.sha256 }); avisar(r.mensagem); await recarregar(); }
        catch (e) { avisar(`Não aprovou: ${e.message}`, null, null, true); }
      });
      document.body.append(d); abrirPergunta(d, 'nao');
    };
    const retirar = async (p) => {
      try { const r = await postarAcao({ acao: 'proposta_padrao_retirar', roteiro: p.roteiro }); avisar(r.mensagem); await recarregar(); }
      catch (e) { avisar(`Não retirou: ${e.message}`, null, null, true); }
    };
    const linhas = (E.propostasPadrao || []).map((p) => {
      const [st, est, ic] = SITUACAO[p.estado] || SITUACAO.sem_texto;
      const apoio = p.estado === 'aprovada' ? `por ${semFict(p.aprovada.por)} em ${curta(p.aprovada.em.slice(0, 10))}` : p.mudou_depois ? 'o texto mudou depois da aprovação' : p.estado === 'rascunho' ? 'falta aprovar' : 'quem pergunta preço vai para você';
      return el('div', { slot: 'settings-row', 'data-editavel': true },
        el('div', { slot: 'settings-row-rotulo' }, icone('banknote'), p.nome),
        el('div', { slot: 'settings-row-valor' }, el('span', { class: 'linha', style: 'gap:8px;flex-wrap:wrap' }, selo(st, est, ic), el('span', { class: 'peq suave', text: apoio }))),
        el('div', { slot: 'settings-row-controle', class: 'linha', style: 'gap:6px' },
          botao(p.texto ? 'Editar' : 'Escrever', { variante: 'contorno', compacto: true, on: { click: () => editar(p) } }),
          p.estado === 'rascunho' ? botao('Aprovar', { variante: 'primario', compacto: true, on: { click: () => aprovar(p) } }) : null,
          p.estado === 'aprovada' ? botao('Retirar', { variante: 'fantasma', compacto: true, on: { click: () => retirar(p) } }) : null));
    });
    return secaoAjuste('Propostas padrão', 'Por assunto. A assistente só apresenta a aprovada, exatamente como está; sem ela, quem pergunta preço vai para você.', ...linhas);
  }
  function telaConfigAtendimento() {
    const a = D.atendimento;
    if (!a) return semConfig('Atendimento (WhatsApp)');
    const salvarA = (campos) => gravarAjuste('atendimento', campos, comandoAtendimento(campos));
    const esc = a.escritorio || {};
    const nomeModelo = { 'claude-sonnet-5-5': 'Sonnet 5.5 (equilíbrio)', 'claude-opus-5-5': 'Opus 5.5 (mais cuidadoso, mais caro)', 'claude-haiku-5-5': 'Haiku 5.5 (rápido, mais barato)' };
    const nomeEsforco = { low: 'Baixo', medium: 'Médio', high: 'Alto' };
    const editarEscritorio = () => {
      const nome = entrada(esc.nome, { required: true, maxlength: 120 });
      const adv = entrada(esc.advogada, { maxlength: 120, placeholder: 'Ex.: a Dra. Maria' });
      const cid = entrada(esc.cidade_uf, { maxlength: 80, placeholder: 'Cidade/UF' });
      const link = entrada(esc.link_privacidade, { type: 'url', maxlength: 300, placeholder: 'https://…' });
      const cons = el('textarea', { rows: 3, maxlength: 500, value: esc.consulta_texto || '', placeholder: 'Como a assistente apresenta a consulta (valor, duração, o que trazer)' });
      painelAjuste({ titulo: 'O escritório no atendimento', descricao: 'Como a assistente apresenta o escritório na conversa. Endereço e e-mail ficam no arquivo (terminal).',
        campos: [campoAj('Nome do escritório', nome, null, true), campoAj('Como chama a advogada', adv, 'Do jeito que a assistente fala: "a Dra. Maria".'), campoAj('Cidade/UF', cid), campoAj('Texto da consulta', cons), campoAj('Aviso de privacidade (link)', link, 'Vai na primeira mensagem (LGPD).')],
        ler: () => ({ 'escritorio.nome': nome.value.trim(), 'escritorio.advogada': adv.value.trim(), 'escritorio.cidade_uf': cid.value.trim(), 'escritorio.consulta_texto': cons.value.trim(), 'escritorio.link_privacidade': link.value.trim() }), salvar: salvarA });
    };
    const editarHorario = () => {
      const dias = marcaveis(DIAS_SEMANA, a.horario.dias, { rotulo: 'Dias' });
      const ini = entrada(a.horario.inicio, { type: 'time', required: true, style: 'max-width:140px' });
      const fim = entrada(a.horario.fim, { type: 'time', required: true, style: 'max-width:140px' });
      const txt = entrada(a.horario.texto, { maxlength: 200, placeholder: 'de segunda a sexta, das 8h às 18h' });
      painelAjuste({ titulo: 'Horário da equipe', descricao: 'Fora dele a assistente diz quando a equipe volta.',
        campos: [campoAj('Dias', dias.no, null, true), el('div', { slot: 'campo-ajuste-linha' }, campoAj('Das', ini, null, true), campoAj('Às', fim, null, true)), campoAj('Como a assistente diz', txt)],
        ler: () => ({ 'horario.dias': dias.valor(), 'horario.inicio': ini.value, 'horario.fim': fim.value, 'escritorio.horario_texto': txt.value.trim() }),
        salvar: (cs) => { if (ini.value >= fim.value) throw new Error(`O fim (${fim.value}) precisa vir depois do início (${ini.value}).`); if (!dias.valor().length) throw new Error('Marque pelo menos um dia.'); return salvarA(cs); } });
    };
    const editarConsultas = () => {
      const dias = marcaveis(DIAS_SEMANA, a.consultas.dias, { rotulo: 'Dias' });
      const hor = entrada((a.consultas.horarios || []).join(', '), { maxlength: 200, placeholder: '09:00, 10:30, 14:00', class: 'mono' });
      const mod = marcaveis([['presencial', 'Presencial'], ['video', 'Vídeo']], a.consultas.modalidades, { rotulo: 'Modalidades' });
      const ant = entrada(a.consultas.antecedencia_dias ?? 0, { type: 'number', min: 0, max: 365, required: true, style: 'max-width:120px' });
      const jan = entrada(a.consultas.janela_dias ?? 0, { type: 'number', min: 1, max: 365, required: true, style: 'max-width:120px' });
      painelAjuste({ titulo: 'Consultas', descricao: 'O que a assistente oferece ao marcar uma consulta.',
        campos: [campoAj('Dias', dias.no, null, true), campoAj('Horários', hor, 'Separados por vírgula, no formato 09:00.', true), campoAj('Modalidades', mod.no),
          el('div', { slot: 'campo-ajuste-linha' }, campoAj('Antecedência (dias)', ant, '0 = pode marcar para o mesmo dia.', true), campoAj('Até quantos dias à frente', jan, null, true))],
        ler: () => ({ 'consultas.dias': dias.valor(), 'consultas.horarios': hor.value.split(',').map((x) => x.trim()).filter(Boolean), 'consultas.modalidades': mod.valor(), 'consultas.antecedencia_dias': ant.value === '' ? null : Number(ant.value), 'consultas.janela_dias': jan.value === '' ? null : Number(jan.value) }),
        salvar: (cs) => {
          const ruins = hor.value.split(',').map((x) => x.trim()).filter(Boolean).filter((x) => !/^([01]\d|2[0-3]):[0-5]\d$/.test(x));
          if (ruins.length) throw new Error(`Horário que não existe: ${ruins.join(', ')} (use de 00:00 a 23:59).`);
          if (cs['consultas.antecedencia_dias'] === null || cs['consultas.janela_dias'] === null) throw new Error('Preencha a antecedência e até quantos dias à frente.');
          return salvarA(cs);
        } });
    };
    const editarAssistente = () => {
      const mod = el('select', { slot: 'select' }, Object.entries(nomeModelo).map(([v, t]) => el('option', { value: v, text: t, selected: a.modelo.id === v })));
      const esf = marcaveis(Object.entries(nomeEsforco), [a.modelo.esforco || 'medium'], { unico: true, rotulo: 'Esforço' });
      const ben = el('textarea', { rows: 4, maxlength: 800, value: (a.beneficios || []).join('\n'), placeholder: 'Um por linha' });
      painelAjuste({ titulo: 'A assistente', descricao: 'O modelo da Anthropic que responde e o que ela diz que o escritório atende.',
        campos: [campoAj('Modelo', el('div', { class: 'linha', style: 'gap:8px;flex-wrap:wrap' }, mod, (() => { const s2 = el('span', { hidden: mod.value !== 'claude-opus-5-5' }, SELO_CREDITOS()); mod.addEventListener('change', () => { s2.hidden = mod.value !== 'claude-opus-5-5'; }); return s2; })()), 'Opus custa mais por mensagem; Haiku é o mais barato.', true), campoAj('Esforço', esf.no), campoAj('Benefícios que atende', ben, 'Um por linha, do jeito que a assistente fala.')],
        ler: () => ({ 'modelo.id': mod.value, 'modelo.esforco': esf.valor()[0], 'escritorio.beneficios': ben.value.split('\n').map((x) => x.trim()).filter(Boolean) }), salvar: salvarA });
    };
    return paginaAjuste('Atendimento (WhatsApp)', 'Como a assistente atende. Os dados do escritório e do contratado (quem o cliente contrata) ficam em Ajustes › Escritório, que só a advogada vê; as chaves, só no arquivo das chaves.',
      notaEquipeAjustes(),
      secaoLiaNoAr(),
      (() => {
        if (!MODO_API || !E.chaves) return avisoConectar(/WhatsApp Business|API do Claude/, CHAVES_WHATSAPP, 'A assistente só responde, e os lembretes e a avaliação só saem, depois que as chaves do WhatsApp (Meta ou Evolution API) e do Claude estiverem preenchidas.');
        const vars = E.chaves.apis.flatMap((a) => a.variaveis);
        const tem = (n) => Boolean(vars.find((v) => v.nome === n)?.preenchida);
        const usaEvo = provedorWhatsApp(tem) === 'evolution';
        if ((usaEvo ? CHAVES_EVOLUTION : CHAVES_WHATSAPP).every(tem)) return null;
        return avisoConectar(usaEvo ? /Evolution API|API do Claude/ : /WhatsApp Business|API do Claude/, usaEvo ? CHAVES_EVOLUTION : CHAVES_WHATSAPP, 'A assistente só responde, e os lembretes e a avaliação só saem, depois que as chaves do WhatsApp (Meta ou Evolution API) e do Claude estiverem preenchidas.');
      })(),
      secaoEditavel('O escritório', 'Como a assistente apresenta o escritório.', editarEscritorio,
        linhaValor('landmark', 'Nome', esc.nome), linhaValor('user-check', 'Como chama a advogada', esc.advogada), linhaValor('map-pin', 'Cidade/UF', esc.cidade_uf),
        linhaValor('file-text', 'Texto da consulta', esc.consulta_texto), linhaValor('shield', 'Aviso de privacidade', esc.link_privacidade)),
      secaoEditavel('Horário', 'Quando a equipe responde; fora disso a assistente diz quando volta.', editarHorario,
        linhaValor('clock', 'Dias e horas', a.horario.dias.length ? `${diasSemana(a.horario.dias)} · ${a.horario.inicio}–${a.horario.fim}` : ''),
        linhaValor('message-circle', 'Como a assistente diz', a.horario.texto)),
      secaoEditavel('Consultas', 'O que a assistente oferece ao marcar.', editarConsultas,
        linhaValor('calendar', 'Dias e horários', a.consultas.dias.length ? `${diasSemana(a.consultas.dias)} · ${(a.consultas.horarios || []).join(', ')}` : ''),
        linhaValor('users', 'Modalidades', (a.consultas.modalidades || []).map((m) => (m === 'video' ? 'Vídeo' : 'Presencial')).join(', ')),
        linhaValor('hourglass', 'Antecedência e janela', `${a.consultas.antecedencia_dias ?? '—'} dia(s) de antecedência · até ${a.consultas.janela_dias ?? '—'} dias`)),
      secaoEditavel('A assistente', 'Modelo, esforço e o que ela atende.', editarAssistente,
        linhaValor('bot', 'Modelo', el('span', { class: 'linha', style: 'gap:8px;flex-wrap:wrap' }, `${nomeModelo[a.modelo.id] || a.modelo.id || '—'}${a.modelo.esforco ? ` · esforço ${(nomeEsforco[a.modelo.esforco] || a.modelo.esforco).toLowerCase()}` : ''}`, a.modelo.id === 'claude-opus-5-5' ? SELO_CREDITOS() : null)),
        linhaValor('briefcase', 'Benefícios que atende', (a.beneficios || []).join(', ')),
        linhaValor('sticky-note', 'Tom (voz da advogada)', [a.voz.tratamento, a.voz.estilo].filter(Boolean).join(' · ') || 'padrão')),
      ...[secaoRoteiros()].flat(),
      secaoPropostasPadrao(),
      secaoAjuste('Avisos', 'Mudam na hora.',
        linhaValor('bell', 'Lembretes de compromisso', a.lembretes ? 'Sim, 7 e 1 dia antes' : 'Não', interruptor('Lembretes de compromisso', a.lembretes, (v) => salvarA({ 'lembretes.compromissos': v })))),
      secaoAjuste('Avaliação do atendimento (CSAT)', 'Pesquisa automática de satisfação ao resolver uma conversa (janela de 24 h aberta).',
        el('div', { slot: 'csat-previa-grade', 'data-desligado': !a.avaliacao || null },
          el('div', { slot: 'csat-previa-controles' },
            linhaValor('star', 'Avaliação ao resolver', a.avaliacao ? 'Ativada (nota de 1 a 5)' : 'Desligada', interruptor('Avaliação ao resolver', a.avaliacao, (v) => salvarA({ 'avaliacao.pedir': v }))),
            el('p', { class: 'peq suave', style: 'padding:0 16px 12px', text: a.avaliacao
              ? 'Ao resolver um atendimento dentro da janela de 24 h, quem atende pode enviar a pesquisa abaixo. Notas e comentários aparecem em Gestão › Atendimento.'
              : 'Ligue acima para que a equipe possa pedir uma avaliação de 1 a 5 estrelas ao encerrar atendimentos.' }),
            el('div', { style: 'padding:0 16px 12px' }, el('a', { slot: 'button', 'data-variante': 'fantasma', href: '#/atendimento/relatorio' }, icone('chart-column'), 'Ver relatório de satisfação'))),
          el('div', { slot: 'celular', 'aria-label': 'Prévia da pesquisa de avaliação no celular' },
            el('div', { slot: 'celular-tela' },
              el('div', { slot: 'celular-topo' }, avatar(esc.nome || 'Escritório', { p: true }), el('span', { text: esc.nome || 'Escritório' })),
              el('div', { slot: 'celular-bolha' },
                el('p', { text: a.avaliacao
                  ? 'Olá! Como foi o seu atendimento hoje? Responda com uma nota de 1 a 5 estrelas (e, se quiser, deixe um comentário).'
                  : 'Pesquisa de avaliação desativada — nenhuma mensagem será enviada ao resolver.' }),
                a.avaliacao ? el('div', { slot: 'csat-estrelas', 'aria-hidden': 'true' }, [1, 2, 3, 4, 5].map(() => icone('star'))) : null),
              el('div', { slot: 'celular-hora', text: 'agora ✓✓' }))))),
      secaoAjuste('Contratado (no contrato)', 'Quem aparece como contratado. Editável pela advogada em Ajustes › Escritório.',
        linhaValor('user-check', 'Nome e OAB', [a.contratado.nome, a.contratado.oab].filter(Boolean).join(' · '),
          podeAjustar() ? el('a', { slot: 'button', 'data-variante': 'contorno', href: '#/config/escritorio' }, icone('pencil'), 'Editar em Escritório') : null),
        linhaAjuste('landmark', 'Foro', a.contratado.foro, null)),
      secaoAjuste('Testar', null, el('div', { slot: 'settings-row' }, el('div', { slot: 'settings-row-rotulo' }, icone('bot'), 'Simular uma mensagem'), el('div', { slot: 'settings-row-valor', class: 'suave', text: 'modelo falso, sem rede' }), el('div', {}, botao('Testar a assistente', { icone: 'play', on: { click: testarAssistente } })))));
  }
  /**
   * Item 182 (LíderHub: aviso de integração que não bloqueia, "Dá para salvar agora…"): quando faltam chaves de uma
   * integração, a tela avisa e leva a Integrações e chaves, mas os ajustes salvam do mesmo jeito.
   */
  function avisoConectar(api, nomes, oQue) {
    if (!MODO_API) return null;
    if (!E.chaves) { carregar('chaves', '/api/chaves', (r) => { E.chaves = r; }); return null; }
    const vars = (E.chaves.apis || []).filter((a) => api.test(a.api)).flatMap((a) => a.variaveis);
    const faltam = vars.filter((v) => (!nomes || nomes.includes(v.nome)) && !v.preenchida).map((v) => v.nome);
    if (!faltam.length) return null;
    const jaEmIntegracoes = rota()[0] === 'config' && rota()[1] === 'integracoes';
    return el('div', { slot: 'aviso-conectar', role: 'note' }, icone('plug-zap'),
      el('div', {}, el('strong', { text: `Falta conectar: ${faltam.join(', ')}` }), el('p', { class: 'peq', text: `Dá para salvar os ajustes agora. ${oQue}` })),
      jaEmIntegracoes
        ? el('button', { type: 'button', slot: 'button', 'data-variante': 'contorno', on: { click: () => {
            const secao = document.querySelector('[data-chaves-secao]');
            const linhas = [...(secao?.querySelectorAll('[data-api-nome]') || [])];
            const alvo = linhas.find((l) => api.test(l.dataset.apiNome || '')) || secao;
            const det = alvo?.closest?.('details');
            if (det && !det.open) det.open = true;
            alvo?.scrollIntoView({ behavior: 'smooth', block: 'center' });
            if (alvo && alvo !== secao) {
              linhas.forEach((l) => l.removeAttribute('data-destaque'));
              alvo.setAttribute('data-destaque', '1');
              setTimeout(() => alvo.removeAttribute('data-destaque'), 2400);
            }
          } } }, icone('key-round'), 'Ver chaves abaixo')
        : el('a', { slot: 'button', 'data-variante': 'contorno', href: '#/config/integracoes' }, icone('key-round'), 'Ir às chaves'));
  }
  async function testarConexaoPainel(tipo, canal = '') {
    const k = canal ? `${tipo}:${canal}` : tipo;
    E.testeIntegracao[k] = { estado: 'testando', texto: 'Testando conexão…' };
    conteudo(rota());
    try {
      const r = await postarAcao({ acao: 'integracao_testar', tipo, ...(canal ? { canal } : {}) });
      // Evolution: "ok" é a API respondendo; o número só está no ar com a instância conectada (estado open).
      const parado = tipo === 'evolution' && r.resultado && r.resultado.conectado === false;
      E.testeIntegracao[k] = { estado: parado ? 'pendente' : 'ok', texto: r.mensagem || 'Conexão OK.', conectado: r.resultado?.conectado };
      avisar(r.mensagem || 'Conexão OK.');
    } catch (e) {
      E.testeIntegracao[k] = { estado: 'erro', texto: e.message };
      avisar(e.message, null, null, true);
    }
    conteudo(rota());
  }
  function abrirQrEvolutionModal(canal = '') {
    const caixa = el('div', { slot: 'qr-box' }, el('p', { class: 'suave', text: 'Consultando instância Evolution API…' }));
    const estadoLinha = el('p', { class: 'peq', 'aria-live': 'polite', text: '' });
    const btnAtualizar = botao('Atualizar QR / status', { variante: 'contorno', icone: 'refresh-cw', on: { click: () => consultarQr() } });
    const d = el('dialog', { slot: 'dialog', 'aria-labelledby': 'dlg-t' }, el('form', { method: 'dialog' },
      el('div', { slot: 'dialog-corpo' },
        el('h2', { id: 'dlg-t', text: 'Conectar WhatsApp (Evolution API)' }),
        el('p', { class: 'suave', text: 'Abra o WhatsApp no celular › Dispositivos conectados › Conectar dispositivo e escaneie o código abaixo.' }),
        estadoLinha, caixa),
      el('div', { slot: 'dialog-pe' }, btnAtualizar, el('button', { slot: 'button', 'data-variante': 'primario', type: 'submit' }, 'Fechar'))));
    let timer = null;
    async function consultarQr() {
      btnAtualizar.disabled = true;
      try {
        const r = await postarAcao({ acao: 'evolution_conectar', ...(canal ? { canal } : {}) });
        const x = r.resultado || {};
        estadoLinha.textContent = r.mensagem || '';
        if (x.conectado) {
          clearInterval(timer); timer = null;
          caixa.replaceChildren(selo(`Conectado (${x.instancia})`, 'assinado', 'circle-check'));
          E.testeIntegracao.evolution = { estado: 'ok', texto: r.mensagem };
          conteudo(rota());
          return;
        }
        const itens = [];
        if (x.qr_base64) itens.push(el('img', { src: x.qr_base64, alt: 'QR Code para pareamento do WhatsApp' }));
        if (x.pairingCode) itens.push(el('div', { class: 'peq' }, 'Código de pareamento: ', el('code', { text: x.pairingCode })));
        if (!itens.length) itens.push(el('p', { class: 'suave', text: r.mensagem || 'Aguardando geração do QR Code…' }));
        caixa.replaceChildren(...itens);
      } catch (e) {
        estadoLinha.textContent = e.message;
        caixa.replaceChildren(selo('Falha ao obter QR', 'urgente', 'triangle-exclamation-point'));
      } finally { btnAtualizar.disabled = false; }
    }
    d.addEventListener('close', () => { clearInterval(timer); d.remove(); });
    document.body.append(d); d.showModal();
    consultarQr();
    timer = setInterval(() => { if (d.open) consultarQr(); }, 5000);
  }
  /**
   * Guias de configuração (pedido do dono, 06/12/2026): para cada API do arquivo das chaves, para que serve, o passo a
   * passo, o que é cada chave e os links oficiais (abrem em outra aba). Vêm do /api/chaves (lib guias-de-apis.mjs); só
   * texto e endereços públicos, nunca um valor de chave.
   */
  function janelaGuia(titulo, ...corpo) {
    const d = el('dialog', { slot: 'dialog', 'data-largo': true, 'data-guia-api': true, 'aria-labelledby': 'guia-t' }, el('form', { method: 'dialog' },
      el('div', { slot: 'dialog-corpo' }, el('h2', { id: 'guia-t', text: titulo }), ...corpo),
      el('div', { slot: 'dialog-pe' }, el('button', { slot: 'button', 'data-variante': 'primario', type: 'submit' }, 'Fechar'))));
    d.addEventListener('close', () => d.remove());
    document.body.append(d); d.showModal();
  }
  const linkOficial = (l) => el('li', {}, el('a', { href: l.url, target: '_blank', rel: 'noopener noreferrer' }, icone('link'), ' ', l.texto), el('span', { class: 'peq suave', text: ` ${new URL(l.url).host}` }));
  function abrirGuiaApi(a) {
    const g = a.guia;
    if (!g) return;
    const estado = (n) => a.variaveis.find((v) => v.nome === n)?.preenchida;
    janelaGuia(`Como configurar: ${a.api}`,
      el('p', { text: g.para }),
      el('h3', { text: 'Passo a passo' }),
      el('ol', { slot: 'guia-passos' }, g.passos.map((t) => el('li', { text: t }))),
      Object.keys(g.variaveis || {}).length ? [el('h3', { text: 'O que vai em cada chave' }),
        el('dl', { slot: 'guia-chaves' }, Object.entries(g.variaveis).flatMap(([n, t]) => [
          el('dt', {}, el('code', { text: n }), ' ', selo(estado(n) ? 'preenchida' : 'vazia', estado(n) ? 'assinado' : null)), el('dd', { class: 'peq', text: t })]))] : null,
      g.avisos?.length ? el('div', { slot: 'aviso-conectar', role: 'note' }, icone('triangle-exclamation-point'), el('div', {}, el('ul', { class: 'peq' }, g.avisos.map((t) => el('li', { text: t }))))) : null,
      g.links?.length ? [el('h3', { text: 'Links oficiais' }), el('ul', { slot: 'guia-links' }, g.links.map(linkOficial))] : null,
      el('p', { class: 'peq suave', text: `Grave cada chave em Chaves das APIs (lápis ao lado do nome), só no computador do escritório. Nunca cole a chave em chat ou e-mail. Links conferidos em ${E.chaves?.links_conferidos_em || '—'}; os sites mudam os menus de vez em quando.` }));
  }
  const apiDoGuia = (re) => (E.chaves?.apis || []).find((a) => re.test(a.api) && a.guia);
  const btnGuia = (re) => { const a = apiDoGuia(re); return a ? botao('Como configurar', { variante: 'fantasma', icone: 'book-open-text', on: { click: () => abrirGuiaApi(a) } }) : null; };
  function abrirCanaisWhatsApp() {
    const c = E.chaves?.canais_whatsapp;
    if (!c) return;
    janelaGuia('WhatsApp: API oficial ou não oficial?',
      el('p', { class: 'suave', text: 'O ADV trata os dois do mesmo jeito; muda o que cada provedor consegue fazer.' }),
      el('div', { slot: 'guia-tabela' }, el('table', { slot: 'table' },
        el('thead', {}, el('tr', {}, el('th', { scope: 'col', text: '' }), ...c.colunas.map((t) => el('th', { scope: 'col', text: t })))),
        el('tbody', {}, c.linhas.map(([r, ...v]) => el('tr', {}, el('th', { scope: 'row', text: r }), ...v.map((t) => el('td', { text: t }))))))),
      el('div', { slot: 'aviso-conectar', role: 'note' }, icone('lightbulb'), el('div', {}, el('strong', { text: 'Recomendação' }), el('p', { class: 'peq', text: c.recomendacao }))),
      el('div', { slot: 'integracao-acoes' }, btnGuia(/^WhatsApp Business Cloud API/), btnGuia(/^Evolution API/)));
  }
  function telaConfigIntegracoes() {
    const c = D.config || {};
    const statusTeste = (tipo) => {
      const t = E.testeIntegracao?.[tipo];
      if (!t) return null;
      const st = t.estado === 'ok' ? 'assinado' : t.estado === 'erro' ? 'urgente' : 'pendente';
      const ic = t.estado === 'ok' ? 'circle-check' : t.estado === 'erro' ? 'triangle-exclamation-point' : 'clock';
      return el('div', { slot: 'integracao-teste' }, selo(t.estado === 'ok' ? 'Online' : t.estado === 'erro' ? 'Falha' : 'Testando…', st, ic), el('span', { class: 'peq suave', text: t.texto }));
    };
    const btnTestar = (tipo) => (MODO_API ? botao('Testar conexão', { variante: 'contorno', escrita: true, advogada: true, icone: 'plug-zap', on: { click: () => testarConexaoPainel(tipo) } }) : null);
    const card = (ic, nome, frase, estado, cmd, extra = null, tipoTeste = null) => el('div', { slot: 'integracao-cartao' },
      el('div', { slot: 'integracao-topo' },
        el('span', { slot: 'report-stat-icone' }, icone(ic)),
        el('strong', { text: nome }),
        selo(estado[0], estado[1])),
      el('p', { slot: 'integracao-desc', class: 'peq suave', text: frase }),
      cmd ? el('div', { slot: 'settings-row-comando' }, el('code', { text: cmd }), el('button', { type: 'button', 'aria-label': `Copiar o comando: ${cmd}`, title: 'Copiar o comando', on: { click: () => copiar(cmd, CMD_COPIADO) } }, icone('copy'))) : null,
      (extra || tipoTeste) ? el('div', { slot: 'integracao-acoes' }, extra, tipoTeste ? btnTestar(tipoTeste) : null, tipoTeste ? statusTeste(tipoTeste) : null) : null);
    // Opcionais não contam como faltando: GOOGLE_AGENDA_ID vazio = agenda principal; webhook e ambiente do ZapSign são opcionais.
    const OPCIONAIS_DO_SELO = new Set(['GOOGLE_AGENDA_ID', 'ZAPSIGN_WEBHOOK_SEGREDO', 'ZAPSIGN_AMBIENTE']);
    if (MODO_API && !E.chaves) carregar('chaves', '/api/chaves', (r) => { E.chaves = r; });
    const vars = E.chaves ? E.chaves.apis.flatMap((a) => a.variaveis) : [];
    const temVar = (n) => Boolean(vars.find((v) => v.nome === n)?.preenchida);
    const googleOk = ['GOOGLE_CLIENT_ID', 'GOOGLE_CLIENT_SECRET', 'GOOGLE_REFRESH_TOKEN'].every(temVar);
    const pelasChaves = (re) => {
      if (!MODO_API) return ['Fora do painel', null];
      if (!E.chaves) return ['Chaves não conferidas', 'pendente'];
      const vs = (E.chaves.apis || []).filter((a) => re.test(a.api)).flatMap((a) => a.variaveis).filter((v) => !OPCIONAIS_DO_SELO.has(v.nome));
      const faltam = vs.filter((v) => !v.preenchida).length;
      return !vs.length ? ['Fora do painel', null] : faltam ? [`Falta${faltam > 1 ? "m" : ""} ${faltam} chave${faltam > 1 ? "s" : ""}`, 'pendente'] : ['Chaves preenchidas', 'assinado'];
    };
    const usaEvo = provedorWhatsApp(temVar) === 'evolution';
    const metaWaOk = CHAVES_WHATSAPP.every(temVar);
    const evoWaOk = CHAVES_EVOLUTION.every(temVar);
    return paginaAjuste('Integrações', 'Conexões do ADV com serviços externos. O painel nunca expõe chaves: mostra o status, permite testar conexões e parear o WhatsApp.',
      secaoAjuste('Jurídico', null, el('div', { slot: 'integracoes-grade' },
        card('scale', 'DataJud (CNJ)', 'Capa e movimentos dos processos, só leitura.', c.datajud_chave_propria ? ['Chave própria', 'assinado'] : ['Chave pública do CNJ', 'assinado'], 'adv processo --numero <CNJ>', btnGuia(/^DataJud/), 'datajud'),
        card('scroll-text', 'DJEN (Diário de Justiça)', 'Intimações lidas pela vigia, sem chave.', D.intimacoes?.ultima_leitura ? ['Lendo', 'assinado'] : ['Sem leitura ainda', 'pendente'], 'adv vigia intimacoes', botaoRodarRotina('intimacoes', false)))),
      secaoAjuste('Assinaturas e documentos', null, el('div', { slot: 'integracoes-grade' },
        card('signature', 'ZapSign', 'Assinatura do pacote aprovado; sandbox por padrão.', pelasChaves(/ZapSign/), 'adv assinatura status --caso casos/<id>', btnGuia(/^ZapSign/), 'zapsign')),
        avisoConectar(/ZapSign/, ['ZAPSIGN_API_TOKEN'], 'O pacote de contratação continua sendo gerado e aprovado; só o envio para assinatura espera a chave.')),
      secaoAjuste('Agendamento', null, el('div', { slot: 'integracoes-grade' },
        card('calendar-days', 'Google Agenda', 'Só compromissos do escritório, evento privado, nunca apaga.', pelasChaves(/Google Agenda/), 'adv agenda google testar',
          [btnGuia(/^Google Agenda/), MODO_API && googleOk ? botao('Prévia e envio…', { variante: 'contorno', icone: 'calendar-days', on: { click: () => { ir('prazos/agenda'); setTimeout(() => previaGoogle(), 80); } } }) : null], 'google')),
        avisoConectar(/Google Agenda/, ['GOOGLE_CLIENT_ID', 'GOOGLE_CLIENT_SECRET', 'GOOGLE_REFRESH_TOKEN'], 'A agenda do painel funciona; só a cópia para o Google Agenda espera a configuração.')),
      secaoAjuste('IA do painel e Webhooks', 'Executor nativo via API Anthropic (Lia e Especialistas no Docker) e rotas de webhook em HTTPS.', el('div', { slot: 'integracoes-grade' },
        card('sparkles', 'Anthropic API (Lia e Especialistas)',
          EXECUTOR?.ligado ? `Executor ativo (${EXECUTOR.modo === 'anthropic-api' ? 'API Messages nativa' : 'Claude CLI'}).` : 'Desligado. No computador do escritório, o /adv liga o painel com o executor (adv config --painel-executor sim); no Docker, ADV_EXECUTOR=1 no .env. HTTPS só é exigido quando o painel abre para a rede.',
          temVar('ANTHROPIC_API_KEY') ? [EXECUTOR?.ligado ? 'Pronta e ativa' : 'Chave configurada', 'assinado'] : ['Sem chave', 'pendente'],
          null, btnGuia(/^API do Claude/), 'anthropic'),
        card('globe', 'Webhooks (WhatsApp e ZapSign)',
          [temVar('WHATSAPP_APP_SECRET') ? 'Meta HMAC OK' : null, temVar('EVOLUTION_WEBHOOK_TOKEN') ? 'Evolution OK' : null, temVar('ZAPSIGN_WEBHOOK_SEGREDO') ? 'ZapSign Bearer OK' : null].filter(Boolean).join(' · ') || 'Defina os segredos de webhook em Chaves para validar assinaturas em produção.',
          (temVar('ZAPSIGN_WEBHOOK_SEGREDO') || temVar('WHATSAPP_APP_SECRET') || temVar('EVOLUTION_WEBHOOK_TOKEN')) ? ['Assinatura ativa', 'assinado'] : ['Sem segredo', 'pendente'],
          '/webhook (Meta) · /webhook/evolution · /zapsign', null, 'lia')),
        avisoConectar(/Anthropic/, ['ANTHROPIC_API_KEY'], 'Sem a chave da API, o restante do painel funciona; só a Lia e os especialistas ficam desligados.')),
      secaoAjuste('Comunicação', 'Dois jeitos de ligar o WhatsApp: a API oficial da Meta ou o não oficial por QR Code (Evolution API).', el('div', { slot: 'integracoes-grade' },
        ...cartoesDosCanais(temVar, card)),
        E.chaves?.canais_whatsapp ? el('div', { slot: 'integracao-acoes' }, botao('Oficial ou não oficial? Compare', { variante: 'contorno', icone: 'scale', on: { click: () => abrirCanaisWhatsApp() } }), btnGuia(/^WhatsApp Business Cloud API/), btnGuia(/^Evolution API/)) : null,
        !(metaWaOk || evoWaOk) ? avisoConectar(usaEvo ? /Evolution API/ : /WhatsApp Business Cloud API/, usaEvo ? CHAVES_EVOLUTION : CHAVES_WHATSAPP, 'O atendimento no painel funciona; só o envio e o recebimento automático no WhatsApp esperam essas chaves.') : null),
      secaoChaves());
  }
  /**
   * Cartão do serviço do WhatsApp (achado do teste 8.3, 02/12/2026: dizia "Configurado" com as chaves vazias). Precisa
   * da configuração do atendimento E das chaves do serviço B preenchidas. No modo Evolution API, permite parear por QR Code.
   */
  const CHAVES_WHATSAPP = ['WHATSAPP_TOKEN', 'WHATSAPP_PHONE_NUMBER_ID', 'WHATSAPP_APP_SECRET', 'WHATSAPP_VERIFY_TOKEN', 'ANTHROPIC_API_KEY'];
  const CHAVES_EVOLUTION = ['EVOLUTION_API_URL', 'EVOLUTION_API_KEY', 'EVOLUTION_INSTANCE', 'ANTHROPIC_API_KEY'];
  /**
   * Provedor do WhatsApp: o servidor diz qual (regra única de lib/atendimento/provedor.mjs, `adv chaves --situacao`).
   * Sem essa resposta (protótipo), a mesma regra pelas chaves preenchidas; WHATSAPP_PROVEDOR fica de fora (o painel não lê valor).
   */
  function provedorWhatsApp(tem) {
    if (E.chaves?.provedor_whatsapp) return E.chaves.provedor_whatsapp;
    return !tem('WHATSAPP_TOKEN') && !tem('WHATSAPP_PHONE_NUMBER_ID') && (tem('EVOLUTION_API_URL') || tem('EVOLUTION_API_KEY') || tem('EVOLUTION_INSTANCE')) ? 'evolution' : 'meta';
  }
  /**
   * Um cartão por número (Lote 5 do plano dos dois WhatsApps): o papel (atendimento ou anúncios), o provedor, o número e
   * o estado real, pelo teste: Evolution conectada (open), QR pendente ou API fora; Meta, as chaves e o serviço no ar.
   * Sem canais em atendimento/config.json, o cartão único de sempre.
   */
  const PAPEL_CANAL = { atendimento: 'Atendimento: conversa com quem procura o escritório', marketing: 'Anúncios: recebe quem clica no botão do WhatsApp' };
  function cartoesDosCanais(temVar, card) {
    const canais = (E.chaves?.canais_do_escritorio || []).filter((c) => !c.implicito);
    if (!canais.length) return [cartaoWhatsApp(card)];
    return canais.map((c) => {
      const evo = c.provedor === 'evolution';
      const cred = (evo ? ['EVOLUTION_API_URL', 'EVOLUTION_API_KEY'] : ['WHATSAPP_TOKEN', 'WHATSAPP_APP_SECRET', 'WHATSAPP_VERIFY_TOKEN']).every(temVar);
      const t = E.testeIntegracao?.[`${evo ? 'evolution' : 'lia'}:${c.id}`];
      const estado = !cred ? ['Faltam chaves', 'pendente']
        : t?.estado === 'erro' ? ['Fora do ar', 'urgente']
          : evo && t ? (t.conectado ? ['Conectado', 'assinado'] : ['QR Code pendente', 'pendente'])
            : t?.estado === 'ok' ? ['No ar', 'assinado'] : ['Não testado', null];
      const acoes = [
        MODO_API && cred ? botao('Testar conexão', { variante: 'contorno', escrita: true, advogada: true, icone: 'plug-zap', on: { click: () => testarConexaoPainel(evo ? 'evolution' : 'lia', c.id) } }) : null,
        MODO_API && evo && cred ? botao('Conectar (QR Code)', { variante: 'primario', escrita: true, advogada: true, icone: 'smartphone', on: { click: () => abrirQrEvolutionModal(c.id) } }) : null,
        t ? el('span', { class: 'peq suave', text: t.texto }) : null];
      return card(c.funcao === 'marketing' ? 'megaphone' : 'message-circle', c.nome || `WhatsApp ${c.id}`,
        `${PAPEL_CANAL[c.funcao] || c.funcao}. ${evo ? 'Não oficial (Evolution, QR Code)' : 'Oficial (API da Meta)'}${c.numero ? ` · ${c.numero}` : ''}.`,
        estado, `adv whatsapp canais`, acoes.filter(Boolean));
    });
  }
  function cartaoWhatsApp(card) {
    const nome = 'WhatsApp (serviço do escritório)';
    const frase = 'Responde a quem escreveu; a equipe envia pelo painel, em conversa assumida, pelo serviço.';
    if (!D.atendimento) return card('message-circle', nome, frase, ['Sem configuração', 'pendente'], 'adv whatsapp config');
    const vars = E.chaves ? E.chaves.apis.flatMap((a) => a.variaveis) : null;
    if (!vars) return card('message-circle', nome, `${frase} As chaves do serviço são conferidas no servidor.`, ['Chaves não conferidas', 'pendente'], 'adv chaves --situacao');
    const tem = (n) => Boolean(vars.find((v) => v.nome === n)?.preenchida);
    const usaEvo = provedorWhatsApp(tem) === 'evolution';
    const evoCred = ['EVOLUTION_API_URL', 'EVOLUTION_API_KEY', 'EVOLUTION_INSTANCE'].every(tem);
    const btnQr = MODO_API && usaEvo && evoCred ? botao('Conectar WhatsApp (QR Code)', { variante: 'primario', escrita: true, advogada: true, icone: 'smartphone', on: { click: () => abrirQrEvolutionModal() } }) : null;
    const qual = usaEvo ? 'Evolution API' : 'Meta Cloud API';
    if ((usaEvo ? CHAVES_EVOLUTION : CHAVES_WHATSAPP).every(tem)) {
      return card('message-circle', nome, `${frase} Provedor pronto: ${qual}.`, [`Chaves preenchidas (${qual})`, 'assinado'], 'adv servidor estado', btnQr, evoCred ? 'evolution' : null);
    }
    const faltam = (usaEvo ? CHAVES_EVOLUTION : CHAVES_WHATSAPP).filter((n) => !tem(n));
    return card('message-circle', nome, `${frase} Provedor selecionado: ${qual}.`, [`Falta${faltam.length > 1 ? 'm' : ''} ${faltam.length} chave${faltam.length > 1 ? 's' : ''}`, 'pendente'], 'adv chaves --situacao', btnQr, evoCred ? 'evolution' : null);
  }
  /**
   * Chaves das APIs (decisão do dono, 02/12/2026): o painel mostra só se cada uma está preenchida. Colar uma chave só
   * a advogada e só no próprio computador do escritório (localhost); o valor vai ao arquivo das chaves (600) e não volta.
   */
  function secaoChaves() {
    if (!MODO_API) return secaoAjuste('Chaves das APIs', 'No servidor, mostra quais chaves estão preenchidas e, no próprio computador, deixa a advogada colar uma chave.', el('p', { class: 'peq suave', text: 'Protótipo: sem arquivo de chaves.' }));
    if (!E.chaves) { carregar('chaves', '/api/chaves', (r) => { E.chaves = r; }); return secaoAjuste('Chaves das APIs', null, esqueleto('Lendo o arquivo das chaves…', 3)); }
    const k = E.chaves;
    const pode = SESSAO?.papel === 'advogada' && k.local;
    const motivo = SESSAO?.papel !== 'advogada' ? 'Só a advogada grava chaves.' : !k.local ? 'Só no próprio computador do escritório: abra em http://localhost ou grave pelo terminal (.env).' : '';
    const definir = (v) => {
      const inp = el('input', { type: 'password', autocomplete: 'off', spellcheck: 'false', autocapitalize: 'none', maxlength: 4096, required: !v.preenchida || null, 'data-rotulo': v.nome, placeholder: v.preenchida ? 'Cole a nova chave (vazio apaga)' : 'Cole a chave', 'aria-label': `Valor de ${v.nome}` });
      if (!v.preenchida) inp.addEventListener('input', () => inp.setCustomValidity(inp.value.trim() ? '' : 'Cole o valor da chave'));
      dialogo({
        titulo: `${v.preenchida ? 'Trocar' : 'Gravar'} ${v.nome}`,
        descricao: 'Vai direto para o arquivo das chaves (permissão 600), fora do painel e do backup. O painel nunca mostra a chave de volta. O serviço do WhatsApp lê o arquivo ao iniciar: reinicie-o depois no computador do escritório.',
        campos: [campo('Chave', inp), el('p', { class: 'peq suave', text: 'Não cole a chave em chat, e-mail ou documento.' })],
        confirmar: 'Gravar', perigo: false,
        comando: () => `adv chaves --definir ${v.nome} (valor pela entrada padrão)`,
        pedido: () => ({ acao: 'chave', nome: v.nome, valor: inp.value }),
      });
      setTimeout(() => inp.focus());
      document.querySelector('dialog[data-slot="dialog"]')?.addEventListener('close', () => { inp.value = ''; E.chaves = null; });
    };
    const visivel = (a) => a.situacao !== 'catálogo' || a.variaveis.some((v) => v.preenchida);
    const escondidas = k.apis.filter((a) => !visivel(a));
    const linhaApi = (a) => el('div', { slot: 'settings-row', 'data-chave-linha': true, 'data-api-nome': a.api },
        el('div', { slot: 'settings-row-rotulo' }, icone(a.variaveis.every((v) => v.preenchida) ? 'circle-check' : 'key-round'), a.api),
        el('div', { slot: 'settings-row-valor' }, el('div', { slot: 'chaves-lista' }, a.variaveis.map((v) => el('span', { slot: 'chave-item', 'data-preenchida': v.preenchida || null },
          el('code', { text: v.nome }), v.origem === 'ambiente' ? el('span', { title: 'Definida no ambiente do computador: vale antes do arquivo das chaves.' }, selo('no ambiente', 'assinado')) : selo(v.preenchida ? 'preenchida' : 'vazia', v.preenchida ? 'assinado' : null),
          pode ? el('button', { type: 'button', slot: 'coluna-menu', 'aria-label': `${v.preenchida ? 'Trocar' : 'Gravar'} ${v.nome}`, title: v.preenchida ? 'Trocar' : 'Gravar', on: { click: () => definir(v) } }, icone('pencil')) : null)))),
        el('div', { slot: 'settings-row-acao' }, a.guia ? el('button', { type: 'button', slot: 'button', 'data-variante': 'fantasma', 'aria-label': `Como configurar: ${a.api}`, on: { click: () => abrirGuiaApi(a) } }, icone('book-open-text'), 'Como configurar') : null));
    const sec = secaoAjuste('Chaves das APIs', k.existe ? 'O arquivo das chaves existe. Aqui aparece só se cada chave está preenchida, nunca o valor.' : 'O arquivo das chaves ainda não existe: ao gravar a primeira, o adv cria o modelo (permissão 600).',
      motivo ? el('p', { slot: 'settings-nota' }, icone('lock'), motivo) : null,
      ...k.apis.filter(visivel).map(linhaApi),
      escondidas.length ? el('details', { slot: 'chaves-catalogo' }, el('summary', {}, icone('chevron-right', 'chev'), `Outras APIs do catálogo (${escondidas.length})`),
        el('p', { class: 'peq suave', text: 'O ADV ainda não usa estas. Grave só se for usar (ex.: dados.gov.br); depois de preenchidas, sobem para a lista de cima.' }),
        ...escondidas.map(linhaApi)) : null);
    sec.dataset.chavesSecao = '1';
    return sec;
  }
  const PEDIDOS_MCP = [
    ['Primeiros passos', 'Use o servidor adv-dados e me diga o que ele sabe consultar para o meu escritório previdenciário.'],
    ['Prazo de uma intimação', 'Com o adv-dados, leia as intimações do DJEN da OAB e calcule o prazo de cada uma, dizendo a data e o fundamento.'],
    ['Conferir um processo', 'Com o adv-dados, busque a capa e os movimentos do processo <número CNJ> no DataJud.'],
    ['Simular BPC', 'Com o adv-dados, rode a análise de BPC para uma família de 3 pessoas com renda de R$ 800.'],
  ];
  function telaConfigMcp() {
    const pedido = ([t, p]) => {
      const copiarBtn = botao(`Copiar o pedido de ${t}`, { variante: 'fantasma', soIcone: true, icone: 'copy', on: { click: () => copiar(p, 'Pedido copiado.') } });
      return el('div', { slot: 'settings-row' },
        el('div', { slot: 'settings-row-rotulo' }, icone('message-square-text'), t),
        el('div', { slot: 'settings-row-valor', class: 'peq suave', text: p }),
        el('div', {}, copiarBtn));
    };
    return paginaAjuste('MCP', 'Ligue o servidor de dados do ADV à sua IA (Antigravity ou cliente MCP): consultas públicas (DJEN, DataJud, cálculos), só leitura. Ele não protocola, não peticiona e não envia mensagem.',
      secaoAjuste('Conectar', 'No Antigravity, o servidor já vem com o plugin adv. Em outra IA, aponte para o servidor do plugin.',
        linhaAjuste('plug', 'Servidor', 'adv-dados (do plugin adv)', 'agy plugin install adv'),
        linhaAjuste('list', 'Ferramentas', 'intimações, processo, prazo, painel, cálculos (BPC, rural, maternidade, atrasados, planejamento)', null)),
      secaoAjuste('O que pedir', 'Copie e cole na IA. Ela usa só fontes públicas e gratuitas.', ...PEDIDOS_MCP.map(pedido)));
  }
  /**
   * Automações (Lote C; referencias/automacoes.md): a IA anda sozinha até o próximo portão e para. Só a advogada liga,
   * desliga e muda os tetos (ação automacoes_config → adv automacoes config); a equipe vê. Roda no adv servidor.
   */
  function telaConfigAutomacoes() {
    const a = D.config?.automacoes;
    if (!a) return semConfig('Automações');
    const usd = (n) => `US$ ${Number(n || 0).toLocaleString('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
    const salvar = (campos, cmd) => fazer(cmd, { acao: 'automacoes_config', ...campos });
    const abrirTetos = () => {
      const dia = el('input', { type: 'number', min: 0, max: 1000, step: '0.5', value: a.teto_dia_usd, required: true });
      const porCaso = el('input', { type: 'number', min: 0, max: 1000, step: '0.5', value: a.teto_caso_dia_usd, required: true });
      dialogo({ titulo: 'Tetos de gasto', descricao: 'Gasto com IA automática, em dólares. Passou, a automação pausa até o dia seguinte e avisa.',
        campos: [campo('Por dia, no escritório', dia), campo('Por dia, em cada caso', porCaso)], confirmar: 'Salvar',
        comando: () => `adv automacoes config --teto-dia ${dia.value} --teto-caso ${porCaso.value}`,
        pedido: () => {
          if (Number(porCaso.value) > Number(dia.value)) throw new Error('O teto de cada caso não pode passar do teto do dia no escritório.');
          return { acao: 'automacoes_config', teto_dia_usd: Number(dia.value), teto_caso_dia_usd: Number(porCaso.value) };
        } });
    };
    const ultimo = a.ultimo_passo ? `${dataBR(a.ultimo_passo)}, ${new Date(a.ultimo_passo).toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' })}` : 'ainda não rodou';
    return paginaAjuste('Automações', 'A equipe de IA trabalha sozinha até o próximo portão e para: a decisão da advogada no portão é o que libera a etapa seguinte. Nada protocola, assina, decide portão nem manda mensagem.',
      notaEquipeAjustes(),
      secaoAjuste('Ligar', 'Desligadas, nada roda sozinho: os pedidos esperam alguém mandar rodar.',
        linhaValor('bot', 'Automações', a.ligado ? 'Ligadas' : 'Desligadas', interruptor('Automações', a.ligado, (v) => salvar({ ligado: v }, `adv automacoes config ${v ? '--ligar' : '--desligar'}`))),
        linhaValor('gauge', 'Gasto automático hoje', `${usd(a.gasto_hoje_usd)} de ${usd(a.teto_dia_usd)}`),
        a.pausado ? linhaValor('bot', 'Pausada hoje', selo(a.pausado.motivo, 'pendente', 'circle-dashed')) : null,
        linhaValor('clock', 'Último passo', ultimo)),
      secaoAjuste('O que roda sozinho', 'Cada um tem o seu interruptor. Os marcados com IA gastam; os outros só organizam.',
        ...(a.gatilhos_lista || []).map((g) => linhaValor(g.ia ? 'sparkles' : 'list-checks', `${g.nome}${g.ia ? ' (IA)' : ''}`, g.faz,
          interruptor(g.nome, a.gatilhos?.[g.id], (v) => salvar({ gatilhos: { [g.id]: v } }, `adv automacoes config --gatilho ${g.id}=${v ? 'sim' : 'nao'}`))))),
      secaoEditavel('Tetos de gasto', 'Cada pedido continua com o teto de US$ 5 e 30 minutos.', abrirTetos,
        linhaValor('gauge', 'Por dia, no escritório', usd(a.teto_dia_usd)),
        linhaValor('gauge', 'Por dia, em cada caso', usd(a.teto_caso_dia_usd))),
      el('p', { class: 'peq suave', style: 'padding:0 16px 24px', text: 'Roda no servidor do escritório, a cada minuto, um pedido por vez; o pedido de uma pessoa passa na frente. Cada execução aparece em Execuções, marcada como automática. Regras: referencias/automacoes.md.' }));
  }
  /** Backup mora com as rotinas (04/12/2026; era Ajustes › Escritório). */
  function secaoDoBackup() {
    const c = D.config;
    if (!c) return null;
    const salvarE = (campos) => gravarAjuste('escritorio', campos, comandoEscritorio(campos));
    const backup = () => {
      const n = entrada(c.backup_manter ?? 14, { type: 'number', min: 1, max: 365, required: true, style: 'max-width:120px' });
      painelAjuste({ titulo: 'Backup', descricao: 'Quantas cópias da pasta do escritório o adv guarda (as mais antigas saem). A pasta de destino muda no terminal.',
        campos: [campoAj('Cópias guardadas', n, 'De 1 a 365.', true)], ler: () => ({ backup_manter: Number(n.value) }), salvar: salvarE });
    };
    return secaoEditavel('Backup', 'Cópia da pasta do escritório.', c.backup ? backup : null,
        linhaAjuste('cloud-check', 'Pasta de backup', c.backup || '', c.backup ? null : 'adv config --backup <pasta>'),
        linhaValor('copy', 'Cópias guardadas', c.backup_manter ? String(c.backup_manter) : ''),
        linhaValor('clock', 'Último backup', c.ultimo_backup ? `${dataBR(c.ultimo_backup)}, ${new Date(c.ultimo_backup).toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' })}` : (c.backup ? 'nenhum registrado' : '')));
  }
  function telaConfigRotinas() {
    const r = D.rotinas || {}; const c = D.config || {};
    const quandoFoi = (iso) => (iso ? `${dataBR(iso)} ${new Date(iso).toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' })}` : '—');
    const tabela = el('table', { slot: 'table', 'data-cartoes': true, 'aria-label': 'Rotinas do escritório' },
      el('thead', {}, el('tr', {}, ['Rotina', 'Quando', 'Então', 'Última vez', '7 dias', ''].map((t) => el('th', { text: t })))),
      el('tbody', {}, ROTINAS.map((R) => el('tr', { tabindex: '0', 'data-clicavel': true, on: { click: (e) => { if (!e.target.closest('button,a')) previaRotina(R); }, keydown: (e) => { if (e.key === 'Enter') previaRotina(R); } } },
        el('td', {}, el('div', { class: 'linha' }, icone(R.ic), el('strong', { text: R.nome }))),
        el('td', { class: 'peq', text: R.quando }), el('td', { class: 'peq', text: R.entao }),
        el('td', {}, el('div', { class: 'linha', style: 'flex-wrap:wrap;gap:6px' }, el('span', { class: 'peq', text: quandoFoi(r[R.id]) }), estadoRotina(R, r))),
        el('td', { text: r.em_7_dias ? String(r.em_7_dias[R.id] ?? 0) : '—' }),
        el('td', {}, el('div', { class: 'linha', style: 'gap:6px;flex-wrap:wrap' }, botaoRodarRotina(R.id), botao('Ver como funciona', { variante: 'fantasma', compacto: true, icone: 'eye', on: { click: () => previaRotina(R) } })))))));
    return paginaAjuste('Rotinas', 'O que o painel faz sozinho, quando rodou por último e quantas vezes na semana. Clique numa rotina para ver como ela funciona. O horário fica no agendador do computador do escritório; "Rodar agora" roda uma vez (só a advogada).',
      secaoAjuste('Vigia e backup', null, tabela),
      // Interruptores da rotina (lembretes também em Ajustes › Atendimento) (só a advogada).
      secaoAjuste('Ao abrir e avisos', null,
        linhaValor('file-text', 'Relatório do dia ao abrir', c.relatorio_diario ? 'Sim' : 'Não', interruptor('Relatório do dia ao abrir', c.relatorio_diario, (v) => gravarAjuste('escritorio', { relatorio_diario: v }, comandoEscritorio({ relatorio_diario: v })))),
        linhaValor('files', 'Organizar casos/ ao ligar', c.organizar_ao_ligar ? 'Sim' : 'Não', interruptor('Organizar casos/ ao ligar', c.organizar_ao_ligar, (v) => gravarAjuste('escritorio', { organizar_ao_ligar: v }, comandoEscritorio({ organizar_ao_ligar: v })))),
        linhaValor('bell', 'Lembretes de compromisso', D.atendimento?.lembretes ? 'Sim' : 'Não', interruptor('Lembretes de compromisso', D.atendimento?.lembretes, (v) => gravarAjuste('atendimento', { 'lembretes.compromissos': v }, comandoAtendimento({ 'lembretes.compromissos': v }))))),
      secaoDoBackup(),
      MODO_API ? notaEquipeAjustes() : notaSoLeitura());
  }
  function telaConfigConta() {
    const u = D.usuario || {}; const papel = SESSAO?.papel || u.papel;
    return paginaAjuste('Minha conta', 'Quem está usando o painel neste navegador.',
      secaoAjuste('Você', null,
        el('div', { slot: 'settings-row' }, el('div', { slot: 'settings-row-rotulo' }, icone('user'), 'Nome'), el('div', { slot: 'settings-row-valor' }, avatar(u.nome || '?', { p: true }), ...fict(u.nome || '')), el('span')),
        linhaAjuste('badge', 'Papel', papel === 'advogada' ? 'Advogada (aprova e decide)' : 'Equipe (não aprova)', null),
        linhaAjuste('hash', 'Login', SESSAO?.login || u.login || '', null)),
      secaoAjuste('Senha', 'A senha fica guardada cifrada no computador do escritório. Trocar pede a atual; as suas outras sessões abertas caem.',
        el('div', { slot: 'settings-row' }, el('div', { slot: 'settings-row-rotulo' }, icone('lock'), 'Trocar a senha'),
          el('div', { slot: 'settings-row-valor' }, MODO_API ? el('a', { slot: 'button', 'data-variante': 'contorno', href: '/trocar-senha' }, icone('key-round'), 'Trocar a senha') : el('span', { class: 'suave', text: 'no servidor: /trocar-senha' })), el('span'))),
      secaoAjuste('Privacidade na tela (LGPD)', 'Preferências visuais deste navegador para proteger documentos e dados ao atender ou compartilhar a tela.',
        linhaValor('eye-off', 'Borrar imagens sensíveis', E.lgpdBorrar ? 'Ligado (imagens do caso abrem borradas até clicar em Revelar)' : 'Desligado',
          el('button', { type: 'button', slot: 'switch', role: 'switch', 'aria-checked': String(Boolean(E.lgpdBorrar)), 'aria-label': 'Borrar imagens sensíveis',
            on: { click: () => { E.lgpdBorrar = !E.lgpdBorrar; try { E.lgpdBorrar ? localStorage.setItem('adv-lgpd-borrar', '1') : localStorage.removeItem('adv-lgpd-borrar'); } catch {} E.reveladosDoc.clear(); conteudo(rota()); } } }, el('i'))),
        linhaValor('shield-check', 'Mascarar dados pessoais na tela', E.lgpdMascarar ? 'Ligado (CPF, RG, telefone, e-mail e senhas mascarados na ficha e nas conversas)' : 'Desligado',
          el('button', { type: 'button', slot: 'switch', role: 'switch', 'aria-checked': String(Boolean(E.lgpdMascarar)), 'aria-label': 'Mascarar dados pessoais na tela',
            on: { click: () => { E.lgpdMascarar = !E.lgpdMascarar; E.revelarPII = false; try { E.lgpdMascarar ? localStorage.setItem('adv-lgpd-mascarar', '1') : localStorage.removeItem('adv-lgpd-mascarar'); } catch {} REVELADOS.clear(); ASSINATURA = null; atualizar(true); conteudo(rota()); } } }, el('i')))),
      ...(MODO_API ? secoesDeSeguranca() : []));
  }
  /**
   * Segurança da conta (backlog 93; decisão do dono, 03/12/2026: verificação em duas etapas opcional para todos).
   * Código de 6 dígitos de um aplicativo autenticador; códigos de recuperação mostrados uma vez; aparelhos conectados
   * com "Sair dos outros aparelhos". O segredo nunca volta do servidor depois da ativação.
   */
  function secoesDeSeguranca() {
    if (E.seguranca === undefined) { carregar('seguranca', '/api/conta/seguranca', (r) => { E.seguranca = r; }); return [secaoAjuste('Segurança', null, esqueleto('Lendo…', 2))]; }
    const sg = E.seguranca; const d = sg.duas_etapas || {};
    const reler = () => { E.seguranca = undefined; conteudo(rota()); };
    const acaoConta = async (pedido) => { const r = await postarAcao(pedido); avisar(r.mensagem || 'Feito.'); return r.resultado || {}; };
    const duas = secaoAjuste('Verificação em duas etapas', 'Depois da senha, o painel pede um código de 6 dígitos do aplicativo autenticador do seu celular (Google Authenticator, Microsoft Authenticator, Authy). Opcional.',
      linhaValor(d.ativa ? 'shield-check' : 'shield', 'Situação', d.ativa ? el('span', {}, selo('Ligada', 'assinado', 'shield-check'), el('span', { class: 'peq suave', text: ` desde ${dataBR(d.desde)} · ${d.recuperacao_restantes} código(s) de recuperação` }))
        : selo('Desligada', null, 'shield'),
      d.ativa ? botao('Desligar…', { icone: 'shield', variante: 'fantasma', on: { click: () => desligarDuasEtapas() } }) : botao('Ligar…', { icone: 'shield-check', variante: 'primario', on: { click: () => ligarDuasEtapas(acaoConta, reler) } })),
      d.ativa && d.recuperacao_restantes <= 2 ? el('p', { class: 'peq', 'data-estado': 'pendente', style: 'padding:0 16px 8px', text: `Restam ${d.recuperacao_restantes} código(s) de recuperação. Para gerar novos, desligue e ligue de novo (o aplicativo ganha uma chave nova).` }) : null);
    const aps = sg.aparelhos || [];
    const aparelhos = secaoAjuste('Aparelhos conectados', 'Onde a sua conta está aberta agora. A sessão dura 12 horas; reiniciar o servidor do escritório desconecta todos.',
      ...aps.map((a) => linhaValor(/Android|iPhone/.test(a.aparelho) ? 'smartphone' : 'monitor', a.aparelho,
        el('span', {}, a.atual ? selo('Este aparelho', 'assinado', 'check') : null, el('span', { class: 'peq suave', text: ` ${a.ip ? `${a.ip} · ` : ''}entrou ${dataBR(a.criada)} ${new Date(a.criada).toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' })} · último uso ${new Date(a.ultimo).toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' })}` })),
        a.atual ? botao('Sair deste aparelho', { icone: 'log-out', variante: 'fantasma', on: { click: sair } }) : null)),
      el('div', { style: 'padding:8px 16px 12px' }, botao('Sair dos outros aparelhos', { icone: 'log-out', disabled: aps.filter((a) => !a.atual).length === 0,
        on: { click: () => acaoConta({ acao: 'conta_sair_outros' }).then(reler).catch((e) => avisar(`Não deu: ${e.message}`, null, null, true)) } })));
    return [duas, aparelhos];
  }
  /** Ligar: 1) chave para o aplicativo; 2) o primeiro código confirma; 3) os códigos de recuperação, uma vez. */
  async function ligarDuasEtapas(acaoConta, reler) {
    let ini;
    try { ini = await acaoConta({ acao: 'conta_duas_etapas_iniciar' }); } catch (e) { avisar(`Não deu: ${e.message}`, null, null, true); return; }
    const codigo = el('input', { inputmode: 'numeric', autocomplete: 'one-time-code', maxlength: '6', pattern: '\\d{6}', required: true, placeholder: '000000', style: 'font-size:1.4em;letter-spacing:.3em;max-width:10em' });
    const erroEl = el('p', { class: 'peq', 'data-estado': 'urgente', role: 'alert', hidden: true });
    const corpo = el('div', { slot: 'dialog-corpo' },
      el('h2', { id: 'de-t', text: 'Ligar a verificação em duas etapas' }),
      el('p', { text: '1. No aplicativo autenticador, toque em adicionar conta e escolha "Inserir chave de configuração" (ou "Digitar chave").' }),
      el('div', { class: 'linha', style: 'gap:8px;flex-wrap:wrap' }, el('code', { style: 'font-size:1.1em;padding:6px 10px;border:1px solid var(--borda);border-radius:var(--raio-p)', text: ini.chave }),
        botao('Copiar a chave', { icone: 'copy', variante: 'fantasma', on: { click: () => copiar(ini.chave.replace(/\s/g, ''), 'Chave copiada.') } })),
      el('p', { class: 'peq suave', text: 'Nome da conta: ADV. Tipo: baseado em tempo. Se o seu gerenciador de senhas aceita endereço otpauth://, copie o endereço completo.' }),
      botao('Copiar o endereço otpauth://', { icone: 'copy', variante: 'fantasma', on: { click: () => copiar(ini.endereco, 'Endereço copiado.') } }),
      campo('2. Digite o código de 6 dígitos que o aplicativo mostra', codigo), erroEl);
    const confirmar = el('button', { slot: 'button', type: 'button', 'data-variante': 'primario' }, icone('shield-check'), 'Confirmar e ligar');
    const d = el('dialog', { slot: 'dialog', 'aria-labelledby': 'de-t' }, corpo, el('div', { slot: 'dialog-pe' }, el('button', { slot: 'button', type: 'button', 'data-variante': 'contorno', on: { click: () => d.close() } }, 'Cancelar'), confirmar));
    confirmar.addEventListener('click', async () => {
      confirmar.disabled = true; erroEl.hidden = true;
      try {
        const r = await acaoConta({ acao: 'conta_duas_etapas_ativar', codigo: codigo.value.trim() });
        d.close(); mostrarCodigosDeRecuperacao(r.codigos || [], reler);
      } catch (e) { erroEl.textContent = e.message; erroEl.hidden = false; confirmar.disabled = false; codigo.select(); }
    });
    d.addEventListener('close', () => { d.remove(); reler(); });
    document.body.append(d); d.showModal(); codigo.focus();
  }
  function mostrarCodigosDeRecuperacao(codigos, reler) {
    const texto = `ADV · códigos de recuperação de ${SESSAO?.login || ''} (${dataBR(new Date().toISOString())})\nCada código vale uma vez, se você estiver sem o celular.\n\n${codigos.join('\n')}\n`;
    const guardei = el('input', { type: 'checkbox' });
    const avisoMarcar = el('span', { slot: 'pendencia', 'aria-live': 'polite', text: 'Marque “Guardei os códigos” para concluir.' });
    const pronto = el('button', { slot: 'button', type: 'button', 'data-variante': 'primario', disabled: true, on: { click: () => d.close() } }, icone('check'), 'Pronto');
    guardei.addEventListener('change', () => { pronto.disabled = !guardei.checked; avisoMarcar.textContent = guardei.checked ? '' : 'Marque “Guardei os códigos” para concluir.'; });
    const d = el('dialog', { slot: 'dialog', 'aria-labelledby': 'rec-t' },
      el('div', { slot: 'dialog-corpo' }, el('h2', { id: 'rec-t', text: 'Guarde os códigos de recuperação' }),
        el('p', { text: 'Se perder o celular, cada código abre o painel uma vez. Eles não aparecem de novo: guarde num lugar seguro, fora do computador do escritório.' }),
        el('pre', { style: 'font-size:1.1em;line-height:1.7;padding:10px 14px;border:1px solid var(--borda);border-radius:var(--raio-p);user-select:all', text: codigos.join('\n') }),
        el('div', { class: 'linha', style: 'gap:8px;flex-wrap:wrap' },
          botao('Copiar', { icone: 'copy', variante: 'fantasma', on: { click: () => copiar(texto, 'Códigos copiados.') } }),
          botao('Baixar .txt', { icone: 'download', variante: 'fantasma', on: { click: () => { const a = el('a', { href: URL.createObjectURL(new Blob([texto], { type: 'text/plain' })), download: 'adv-codigos-de-recuperacao.txt' }); document.body.append(a); a.click(); setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 500); } } })),
        el('label', { slot: 'checkbox-rotulo' }, guardei, 'Guardei os códigos')),
      el('div', { slot: 'dialog-pe' }, avisoMarcar, pronto));
    // Sem fechar por fora nem pelo Esc antes de marcar "Guardei": os códigos não voltam.
    d.addEventListener('cancel', (e) => { if (!guardei.checked) { e.preventDefault(); avisar('Guarde os códigos e marque "Guardei" antes de fechar: eles não aparecem de novo.'); } });
    d.addEventListener('close', () => { d.remove(); reler(); });
    document.body.append(d); d.showModal();
  }
  function desligarDuasEtapas() {
    const codigo = el('input', { autocomplete: 'one-time-code', maxlength: '11', required: true, placeholder: 'código do aplicativo ou de recuperação' });
    dialogo({ titulo: 'Desligar a verificação em duas etapas?', descricao: 'Para confirmar que é você, digite o código atual do aplicativo (ou um código de recuperação). Depois, o login pede só a senha.', confirmar: 'Desligar',
      campos: [campo('Código', codigo)], comando: () => 'no painel: Minha conta › Verificação em duas etapas',
      pedido: () => { E.seguranca = undefined; return { acao: 'conta_duas_etapas_desligar', codigo: codigo.value.trim() }; } });
  }
  function telaConfigSobre() {
    return paginaAjuste('Sobre o painel', 'Versão e de onde vêm os dados.',
      secaoAjuste('Versão', null,
        linhaAjuste('info', 'Plugin adv', VERSAO || (MODO_API ? '—' : 'protótipo'), null),
        linhaAjuste('refresh-cw', 'Última leitura', D.atualizado_em ? `${dataBR(D.atualizado_em)} ${new Date(D.atualizado_em).toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' })}` : '', null)),
      secaoAjuste('Dados', 'O painel lê só pelo adv (nunca os arquivos direto) e grava só pela lista fechada de ações, cada uma um comando adv.',
        linhaAjuste('folder-open', 'Pasta do escritório', D.config?.escritorio || '', null),
        linhaAjuste('lock', 'Guardado no navegador', 'visualizações, filtros salvos, alertas, notificações e colunas (só referências, sem texto de cliente)', null)),
      secaoAjuste('Atalhos', null, el('div', { slot: 'settings-row' }, el('div', { slot: 'settings-row-rotulo' }, icone('type'), 'Teclado'), el('div', { slot: 'settings-row-valor', class: 'suave', text: 'aperte ? em qualquer tela' }), el('span'))));
  }
  // ---------- Uso de IA (item 58, LíderHub: Créditos › Consumo) ----------
  function telaUsoIA() {
    const ia = D.producao?.ia;
    const barra = el('div', { slot: 'toolbar' }, el('h1', { text: 'Uso de IA' }), D.producao ? el('span', { class: 'peq suave', text: `últimos ${D.producao.janela} dias` }) : null);
    if (!ia) return [barra, vazio(MODO_API ? 'Sem chamadas de IA registradas no período.' : 'A demonstração estática não traz o uso de IA.')];
    const mods = Object.entries(ia.por_modelo || {}).sort((a, b) => b[1] - a[1]);
    const max = Math.max(1, ...mods.map(([, n]) => n));
    return [barra, el('div', { slot: 'report-corpo' },
      el('div', { slot: 'report-stat-row' },
        cartaoNumero({ ic: 'cpu', rotulo: 'Chamadas', valor: ia.total, apoio: 'registradas pela equipe do adv', texto: 'Quantas vezes a equipe do adv chamou um modelo no período (cada agente registra a chamada).' }),
        cartaoNumero({ ic: 'percent', rotulo: 'No modelo maior', valor: ia.pct_opus == null ? null : `${ia.pct_opus}%`, apoio: 'opus (julgamento jurídico)', semDado: 'nenhuma chamada registrada', estado: ia.pct_opus > 60 ? 'pendente' : null, texto: 'Parcela das chamadas no modelo mais caro. O roteamento manda para o opus só o julgamento jurídico (referencias/roteamento.md).' }),
        cartaoNumero({ ic: 'list', rotulo: 'Modelos usados', valor: mods.length, apoio: 'no período', texto: 'Quantos modelos diferentes foram chamados.' })),
      el('section', { slot: 'report-chart-card' }, el('div', { slot: 'report-card-cabecalho' }, el('span', { slot: 'report-stat-icone' }, icone('chart-column')), el('h2', { text: 'Por modelo' })),
        mods.length ? mods.map(([m, n]) => el('div', { slot: 'report-barra' }, el('span', { text: m }), el('i', { style: `width:${(n / max) * 100}%` }), el('span', { text: String(n) }))) : el('p', { class: 'suave', text: 'Nada registrado.' })),
      el('p', { class: 'peq suave', text: 'O ADV não usa créditos: aqui é só o registro das chamadas, para conferir se o roteamento entre modelos está sendo seguido.' }))];
  }
