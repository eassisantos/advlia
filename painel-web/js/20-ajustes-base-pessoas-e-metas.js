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
  /**
   * Item 314 (LíderHub: [Docs] no topo de toda página de configuração): o que cada página de Ajustes faz e quem pode
   * mudar. Abre pelo [Ajuda] do cabeçalho.
   */
  const AJUDA_AJUSTES = {
    conta: ['Quem você é no painel, a sua senha, a privacidade da tela, a verificação em duas etapas e os aparelhos onde a sua conta está aberta.', 'Cada pessoa muda a própria conta.'],
    alertas: ['O som e o aviso na tela de cada evento (prazo urgente, conversa que precisa de pessoa, aprovação…). Vale só para este navegador.', 'Cada pessoa escolhe os próprios sons.'],
    escritorio: ['Quem assina as peças e o contrato, a lista de nomes da equipe e os dados que entram no contrato e nas procurações.', 'Só a advogada muda; a equipe vê.'],
    pessoas: ['Quem entra no painel, com que papel, e o que cada papel pode fazer. A senha fica guardada cifrada no computador do escritório.', 'Só a advogada cadastra, muda o papel, desativa ou remove.'],
    metas: ['Quantos dias um caso pode ficar em cada etapa, quantos casos cabem nela e com quem fica a bola. Alimenta "Acima da meta" e os alertas.', 'Só a advogada muda; a equipe vê.'],
    atendimento: ['Como a assistente do WhatsApp atende: horário, roteiros, propostas, avisos, avaliação e os canais.', 'Só a advogada muda; a equipe vê.'],
    lia: ['A Lia é a assistente do painel: só consulta. Aqui ficam a situação dela e as respostas marcadas como úteis ou não úteis.', 'A equipe vê; quem liga a Lia é o servidor do escritório.'],
    integracoes: ['Os serviços de fora que o ADV usa (DataJud, DJEN, ZapSign, Google Agenda, WhatsApp, Claude) e as chaves de cada um. O painel nunca mostra o valor de uma chave.', 'Só a advogada grava chaves, e só no próprio computador do escritório.'],
    mcp: ['Como ligar o servidor de dados do ADV a uma IA (Claude, Antigravity) e pedidos prontos para copiar.', 'Qualquer pessoa pode copiar os pedidos.'],
    sobre: ['A versão do painel e do servidor, de onde vêm os dados e o que fica guardado neste navegador.', 'Só leitura.'],
    lixeira: ['O que foi excluído e ainda pode voltar.', 'A equipe restaura; apagar de vez é só da advogada.'],
  };
  function botaoAjudaAjuste() {
    const a = AJUDA_AJUSTES[rota()[1] || 'escritorio'];
    if (!a) return null;
    return el('button', { type: 'button', slot: 'button', 'data-variante': 'fantasma', 'data-ajuda-ajuste': '', 'aria-haspopup': 'dialog',
      on: { click: (e) => popoverEm(e.currentTarget, 'ajuda-ajuste', 'Sobre esta página', (_r, fechar) => [
        el('p', { class: 'peq', style: 'padding:4px 8px', text: a[0] }),
        el('p', { class: 'peq suave', style: 'padding:0 8px 6px' }, icone('lock'), ' ', a[1]),
        el('div', { slot: 'menu-separador' }),
        el('a', { slot: 'menu-item', href: '#/escritorio/como-funciona', on: { click: fechar } }, icone('workflow'), 'Como funciona o escritório'),
      ], 300) } }, icone('circle-question-mark'), el('span', { text: 'Ajuda' }));
  }
  /** Item 315: [Mostrar comandos] só para a advogada (quem cuida do computador do escritório) e nunca no celular. */
  const podeVerComandos = () => !MODO_API || SESSAO?.papel === 'advogada';
  const paginaAjuste = (titulo, descricao, ...secoes) => {
    const acoes = el('div', { class: 'linha', 'data-acoes-ajuste': '', style: 'gap:4px' });
    const pg = el('div', { slot: 'settings-page' },
      el('header', { slot: 'settings-cabecalho' }, el('div', { class: 'linha', style: 'justify-content:space-between;gap:8px;flex-wrap:wrap' }, el('h1', { text: titulo }), acoes), el('p', { class: 'suave', text: descricao })), ...secoes);
    if (podeVerComandos() && pg.querySelector('[data-slot="settings-row-comando"], [data-so-comandos]')) { const b = botaoComandos(); b.classList.add('so-largo'); acoes.append(b); }
    const aj = botaoAjudaAjuste(); if (aj) acoes.append(aj);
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
    // Item 338: "N de 9 preenchidos" no título e as linhas vazias recolhidas.
    const cheios = CAMPOS_DADOS_ESC.filter(([c]) => valor(c));
    const vazios = CAMPOS_DADOS_ESC.filter(([c]) => !valor(c));
    const linha = ([c, rot]) => linhaValor(c.startsWith('escritorio') ? 'briefcase' : 'user-check', rot, valor(c));
    const sec = secaoEditavel('Dados do escritório', `${cheios.length} de ${CAMPOS_DADOS_ESC.length} preenchidos. Vão no contrato, nas procurações e no termo LGPD. Só você vê.`, editar,
      ...cheios.map(linha),
      vazios.length ? el('details', { slot: 'chaves-catalogo', open: !cheios.length || null }, el('summary', {}, icone('chevron-right', 'chev'), el('span', { 'data-fechado': '' }, `Mostrar os ${vazios.length} vazios`), el('span', { 'data-aberto': '' }, `Esconder os ${vazios.length} vazios`)), ...vazios.map(linha)) : null);
    return sec;
  }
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
      secaoAjuste('Na lixeira', linhas.length ? `${linhas.length} ${linhas.length === 1 ? 'item' : 'itens'}, o mais recente primeiro.` : null,
        ...(linhas.length ? linhas : [vazio('A lixeira está vazia.', null, 'casos, documentos, anotações, prazos e compromissos excluídos ficam aqui até alguém restaurar.')])),
      secaoAjuste('Histórico do escritório', 'Exclusões, restaurações e apagamentos. O de cada caso fica na Linha do tempo dele.',
        hist.length ? el('ul', { slot: 'lista-linhas' }, hist) : vazio('Nada registrado ainda.', null, 'cada exclusão, restauração e apagamento do escritório, com quem fez e quando.')));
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
        // Item 337: cada nome diz se entra no painel (mesmo nome em Pessoas e papéis) e há caminho para lá.
        linhaValor('users', 'Nomes', (c.equipe || []).length ? el('span', { class: 'linha', style: 'gap:6px;flex-wrap:wrap' }, ...(c.equipe || []).map((x) => {
          const entra = (D.usuarios || []).some((u) => !u.desativada_em && semFict(u.nome).toLowerCase().split(/[ ,]/)[0] && semFict(x).toLowerCase().includes(semFict(u.nome).toLowerCase().split(/[ ,]/)[0]));
          return el('span', { slot: 'chip-ajuste', title: entra ? 'Entra no painel (Pessoas e papéis)' : 'Só nome para escolher responsável; não entra no painel' }, entra ? icone('user-check') : null, semFict(x));
        })) : '', el('a', { slot: 'button', 'data-variante': 'fantasma', href: '#/config/pessoas' }, icone('users'), 'Quem entra: Pessoas e papéis'))),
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
  /** Item 330: papel como selo com bolinha de cor (LíderHub: cargo em Membros), igual em toda parte. */
  const seloPapel = (papel) => el('span', { slot: 'badge', 'data-papel': papel === 'advogada' ? 'advogada' : 'equipe' }, papel === 'advogada' ? 'Advogada' : 'Equipe');
  /** Item 333: desativar ou reativar o acesso, sem apagar o cadastro nem o nome nos registros. */
  function desativarPessoa(u) {
    const reativar = Boolean(u.desativada_em);
    dialogo({ titulo: reativar ? `Reativar ${semFict(u.nome)}?` : `Desativar ${semFict(u.nome)}?`,
      descricao: reativar ? 'Ela volta a entrar com a mesma senha.' : 'Ela deixa de entrar na hora (as sessões abertas caem). O cadastro e o que ela fez continuam; dá para reativar depois.',
      campos: [], confirmar: reativar ? 'Reativar' : 'Desativar', perigo: !reativar,
      comando: () => 'no painel (Pessoas e papéis)', pedido: () => ({ acao: 'usuario_desativar', login: u.login, desativar: !reativar }) });
  }
  const ultimoAcesso = (u) => (u.ultimo_acesso ? el('time', { datetime: u.ultimo_acesso, title: dataHoraCompleta(u.ultimo_acesso), text: haQuantoTempo(u.ultimo_acesso) }) : el('span', { class: 'suave', text: 'ainda não entrou' }));
  const situacaoPessoa = (u) => (u.desativada_em ? selo('Desativada', null, 'user-x') : u.primeiro_acesso ? selo('Primeiro acesso pendente', 'pendente', 'key-round') : el('span', { class: 'peq suave', text: u.criado_em ? `desde ${dataBR(u.criado_em.slice(0, 10))}` : 'ativa' }));
  /**
   * Item 331 (LíderHub: [Gerenciar acesso] abre painel de 448 com cargo, permissões, detalhes e [Remover] no rodapé):
   * o painel da pessoa, com o que a advogada pode fazer por ela.
   */
  function painelPessoa(u, { advogada, eu, ultima }) {
    const d = el('dialog', { slot: 'painel-ajuste', 'data-pessoa': u.login, 'aria-labelledby': 'pessoa-t' });
    const fechar = () => d.close();
    const acao = (ic, t, fn, extra = {}) => el('button', { type: 'button', slot: 'button', 'data-variante': 'contorno', disabled: !advogada || null, ...extra, on: { click: () => { fechar(); fn(); } } }, icone(ic), t);
    const proprio = u.login === eu;
    const linha = (rot, valor) => [el('dt', { text: rot }), el('dd', {}, valor)];
    d.append(el('div', { slot: 'painel-ajuste-form' },
      el('header', { slot: 'painel-ajuste-cab' }, el('div', { class: 'linha', style: 'gap:10px' }, avatar(u.nome), el('div', {}, el('h2', { id: 'pessoa-t' }, ...fict(u.nome)), el('p', { class: 'peq suave' }, el('code', { text: u.login })))),
        el('button', { type: 'button', slot: 'lia-icone', 'aria-label': 'Fechar', title: 'Fechar', on: { click: fechar } }, icone('x'))),
      el('div', { slot: 'painel-ajuste-corpo' },
        el('dl', { slot: 'pessoa-detalhes' },
          ...linha('Papel', [seloPapel(u.papel), el('span', { class: 'peq suave', text: ` ${PODE_PAPEL[u.papel] || ''}` })]),
          ...linha('Situação', situacaoPessoa(u)),
          ...linha('Último acesso', ultimoAcesso(u)),
          ...(u.aparelhos != null ? linha('Aparelhos abertos', el('span', { text: u.aparelhos ? `${u.aparelhos} agora` : 'nenhum agora' })) : []),
          ...linha('Verificação em duas etapas', u.duas_etapas ? selo('Ligada', 'assinado', 'shield-check') : el('span', { class: 'suave', text: 'desligada' })),
          ...linha('No painel desde', el('span', { text: u.criado_em ? `${dataBR(u.criado_em.slice(0, 10))}${u.criado_por ? `, por ${semFict(u.criado_por)}` : ''}` : '—' }))),
        proprio ? el('p', { class: 'peq suave', text: 'É você: a sua conta fica em Minha conta.' }) : el('div', { slot: 'pessoa-acoes' },
          acao('badge', 'Mudar o papel…', () => mudarPapel(u), { disabled: !advogada || (u.papel === 'advogada' && ultima) || null }),
          acao('key-round', 'Redefinir a senha…', () => redefinirSenha(u)),
          u.duas_etapas ? acao('shield', 'Desligar a verificação…', () => dialogo({ titulo: `Desligar a verificação de ${semFict(u.nome)}?`,
            descricao: 'Para quem perdeu o celular e os códigos de recuperação. As sessões abertas dela caem; no próximo login, entra só com a senha e pode ligar de novo.', confirmar: 'Desligar', perigo: true, campos: [],
            comando: () => `node painel-web/servidor.mjs usuario duas-etapas-desligar ${u.login}`, pedido: () => ({ acao: 'usuario_duas_etapas_desligar', login: u.login }) })) : null,
          acao(u.desativada_em ? 'user-check' : 'user-minus', u.desativada_em ? 'Reativar o acesso…' : 'Desativar o acesso…', () => desativarPessoa(u), { disabled: !advogada || (!u.desativada_em && ultima) || null }))),
      el('footer', { slot: 'painel-ajuste-pe' },
        !proprio ? el('button', { type: 'button', slot: 'button', 'data-variante': 'perigo', disabled: !advogada || ultima || null, title: ultima ? 'O escritório precisa de pelo menos uma advogada' : null, on: { click: () => { fechar(); removerPessoa(u); } } }, icone('user-x'), 'Remover do painel') : null,
        el('span', { class: 'espaco' }), el('button', { type: 'button', slot: 'button', 'data-variante': 'contorno', on: { click: fechar } }, 'Fechar'))));
    d.addEventListener('close', () => d.remove());
    document.body.append(d); d.showModal();
  }
  function telaConfigPessoas() {
    const us = D.usuarios;
    if (!us) return semConfig('Pessoas e papéis');
    const advogada = !MODO_API || SESSAO?.papel === 'advogada';
    const eu = SESSAO?.login || D.usuario?.login || '';
    const nAdv = us.filter((u) => u.papel === 'advogada' && !u.desativada_em).length;
    const filtro = E.papelPessoas || '';
    const sit = E.situacaoPessoas || 'ativas';
    const q = (E.buscaPessoas || '').trim().toLowerCase();
    const lista = us.filter((u) => !filtro || u.papel === filtro)
      .filter((u) => sit === 'todas' || (sit === 'desativadas' ? Boolean(u.desativada_em) : !u.desativada_em))
      .filter((u) => !q || `${semFict(u.nome)} ${u.login}`.toLowerCase().includes(q));
    const papel = el('select', { slot: 'select', 'data-tamanho': 'm', 'aria-label': 'Papel', on: { change: (e) => { E.papelPessoas = e.target.value; conteudo(rota()); } } },
      [['', 'Todos os papéis'], ['advogada', 'Advogada'], ['equipe', 'Equipe']].map(([v, t]) => el('option', { value: v, text: t, selected: filtro === v })));
    const nDesat = us.filter((u) => u.desativada_em).length;
    const situacao = el('select', { slot: 'select', 'data-tamanho': 'm', 'aria-label': 'Situação', on: { change: (e) => { E.situacaoPessoas = e.target.value; conteudo(rota()); } } },
      [['ativas', 'Ativas'], ['desativadas', `Desativadas${nDesat ? ` (${nDesat})` : ''}`], ['todas', 'Todas']].map(([v, t]) => el('option', { value: v, text: t, selected: sit === v })));
    const ultimaDe = (u) => u.papel === 'advogada' && !u.desativada_em && nAdv <= 1;
    const abrir = (u) => painelPessoa(u, { advogada, eu, ultima: ultimaDe(u) });
    const ativos = us.filter((u) => !u.desativada_em).length;
    const pelo = secaoAjuste('Pelo terminal', 'O mesmo cadastro também funciona no computador do escritório (útil para a primeira advogada).',
      linhaAjuste('user-plus', 'Nova pessoa', el('span', { class: 'suave', text: 'pede a senha no terminal' }), 'node painel-web/servidor.mjs usuario novo <login> --nome "Nome" --papel advogada|equipe'),
      linhaAjuste('x', 'Remover', el('span', { class: 'suave', text: 'na hora' }), 'node painel-web/servidor.mjs usuario remover <login>'));
    // Item 336: o bloco do terminal só aparece com [Mostrar comandos].
    pelo.setAttribute('data-so-comandos', '');
    return paginaAjuste('Pessoas e papéis', 'Quem entra no painel e o que cada papel pode fazer. Advogada aprova, decide e cadastra; Equipe opera casos e conversas (sem aprovar).',
      secaoAjuste('Quem usa o painel', `${ativos} pessoa${ativos > 1 ? 's' : ''} com acesso${nDesat ? ` e ${nDesat} desativada${nDesat > 1 ? 's' : ''}` : ''}. A senha fica guardada cifrada no computador do escritório; ninguém, nem o painel, consegue lê-la.`,
        el('div', { slot: 'settings-filtros' }, papel, situacao,
          el('label', { slot: 'conversation-busca', style: 'margin:0;flex:1;max-width:280px' }, icone('search'), el('input', { type: 'search', placeholder: 'Buscar por nome ou login', 'aria-label': 'Buscar pessoa', value: E.buscaPessoas || '',
            on: { input: (e) => { E.buscaPessoas = e.target.value; const pos = e.target.selectionStart; conteudo(rota()); const n = document.querySelector('[aria-label="Buscar pessoa"]'); n?.focus(); n?.setSelectionRange(pos, pos); } } })),
          el('span', { style: 'margin-left:auto' }), botao('Nova pessoa', { variante: 'primario', escrita: true, advogada: true, icone: 'user-plus', on: { click: novaPessoa } })),
        lista.length ? el('div', { slot: 'record-table-frame', 'data-cabe': '' }, el('table', { slot: 'record-table', 'data-tabela': 'pessoas', 'data-cartoes': '' },
          el('thead', {}, el('tr', {}, ['Pessoa', 'Login', 'Papel', 'Situação', 'Último acesso', ''].map((t) => el('th', { scope: 'col' }, t || el('span', { class: 'sr', text: 'Ações' }))))),
          el('tbody', {}, lista.map((u) => el('tr', { 'data-abre': '', 'data-desativada': u.desativada_em ? '' : null, on: { click: (e) => { if (!e.target.closest('button, a')) abrir(u); } } },
            el('td', { 'data-rotulo': 'Pessoa' }, el('span', { class: 'linha' }, avatar(u.nome, { p: true }), ...fict(u.nome), u.login === eu ? el('span', { class: 'peq suave', text: ' (você)' }) : null)),
            el('td', { 'data-rotulo': 'Login' }, el('code', { text: u.login })),
            el('td', { 'data-rotulo': 'Papel' }, seloPapel(u.papel)),
            el('td', { 'data-rotulo': 'Situação' }, situacaoPessoa(u), u.duas_etapas ? comDica(selo('2 etapas', 'assinado', 'shield-check'), 'Entra com senha e o código do aplicativo autenticador.') : null),
            el('td', { 'data-rotulo': 'Último acesso', class: 'peq' }, ultimoAcesso(u)),
            // Item 332: ação visível na linha, não só no ⋯.
            el('td', { 'data-abrir': '' }, el('button', { type: 'button', slot: 'button', 'data-variante': 'contorno', 'data-tamanho': 'p', 'aria-label': `Gerenciar ${semFict(u.nome)}`, on: { click: () => abrir(u) } }, 'Gerenciar'))))))) 
          : vazio(sit === 'desativadas' ? 'Ninguém desativado.' : 'Ninguém com esse filtro.')),
      pelo);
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
      secaoAjuste('Etapas', `As ${etapas.length} etapas em andamento são fixas (as mesmas do adv; Encerrado não tem meta). Os portões, com o carimbo, só andam com a decisão da advogada. Vazio = sem meta ou sem limite.`,
        el('div', { slot: 'settings-etapas-cab', 'aria-hidden': 'true' }, el('span'), el('span', { text: 'Etapa' }), el('span', { text: 'Meta (dias)' }), el('span', { text: 'Limite (casos)' }), el('span', { text: 'Com quem fica a bola' })),
        el('ol', { slot: 'settings-etapas', 'data-editavel': true }, etapas.map((e, i) => el('li', { 'data-mudou': JSON.stringify(r[e]) !== JSON.stringify(ini[e]) || null },
          el('span', { slot: 'contagem', text: String(i + 1) }),
          el('span', { slot: 'settings-etapa-nome' }, nomeEtapa(e), N.PORTOES[e] ? selo(N.PORTOES[e].nome, 'pendente', 'stamp') : null),
          // No celular os títulos das colunas somem: cada campo leva o seu rótulo (auditoria de 05/12/2026).
          el('label', { slot: 'meta-campo' }, el('span', { slot: 'meta-campo-rotulo', 'aria-hidden': 'true', text: 'Meta (dias)' }), numero(e, 'meta', 365, 'Meta em dias')),
          el('label', { slot: 'meta-campo' }, el('span', { slot: 'meta-campo-rotulo', 'aria-hidden': 'true', text: 'Limite (casos)' }), numero(e, 'limite', 999, 'Limite de casos')),
          el('label', { slot: 'meta-campo' }, el('span', { slot: 'meta-campo-rotulo', 'aria-hidden': 'true', text: 'Com quem fica a bola' }), el('select', { slot: 'select', 'data-tamanho': 'm', 'aria-label': `Bola: ${nomeEtapa(e)}`, disabled: !pode, on: { change: (ev) => { E.rascunhoMetas = r; r[e] = { ...r[e], bola: ev.target.value }; ev.target.closest('li').toggleAttribute('data-mudou', JSON.stringify(r[e]) !== JSON.stringify(ini[e])); desenharPe(); } } },
            Object.entries(nomeDono).map(([v, t]) => el('option', { value: v, text: t, selected: r[e].bola === v })))))))),
      pode ? pe : null);
  }

