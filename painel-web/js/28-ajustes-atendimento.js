  // ---------- Ajustes novos (itens 59, 60, 61, 63, 74, 91) ----------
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
      : fora ? `Motivo: ${fora.motivo}. Depois de resolver, reinicie o servidor no computador do escritório.` : lia?.religadas ? `Religada ${plural(lia.religadas, 'vez', 'vezes')} desde que o servidor ligou.` : '';
    return secaoAjuste('Atendente do WhatsApp (IA)', 'Roda no computador do escritório (adv servidor). Na API oficial, a Meta entrega as mensagens num endereço HTTPS público que abre só /webhook (Tailscale Funnel); a Evolution roda no mesmo computador e não precisa desse endereço. Como instalar: guia do Windows, parte "WhatsApp".',
      linhaValor(ic, 'Situação', selo(t, est, ic)),
      oQue ? el('p', { class: 'peq suave', style: 'padding:0 16px 8px', text: oQue }) : null);
  }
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
      el('span', { slot: 'roteiro-valor' }, el('span', { class: 'peq suave', text: `${AREAS_ROTEIRO[r.area] || r.area}${r.fixo ? ' · sempre ligado' : ''}${r.marcadas ? ` · ${r.marcadas} fora do perfil` : ''}` }),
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
  /** Item 324 (LíderHub: motivos de fechamento em tabela com categoria): a lista fechada, só para ler. */
  function secaoMotivosFechamento() {
    const mot = Object.entries(N.MOTIVOS_FECHAMENTO || {});
    const cat = N.CATEGORIAS_FECHAMENTO || {};
    if (!mot.length) return null;
    return secaoAjuste('Motivos de fechamento', 'O que a equipe escolhe ao resolver uma conversa. A lista é fixa (vem do adv), para o relatório comparar mês com mês.',
      el('div', { slot: 'record-table-frame', 'data-cabe': '' }, el('table', { slot: 'record-table', 'data-cartoes': '' },
        el('thead', {}, el('tr', {}, ['Motivo', 'Categoria'].map((t) => el('th', { scope: 'col', text: t })))),
        el('tbody', {}, mot.map(([, m]) => el('tr', {}, el('td', { 'data-rotulo': 'Motivo', text: m.nome }), el('td', { 'data-rotulo': 'Categoria' }, selo(cat[m.categoria] || m.categoria))))))));
  }
  /** Item 323 (LíderHub: canais em tabela com número para copiar e situação): os números do WhatsApp do escritório. */
  function secaoCanaisAtendimento() {
    if (MODO_API && !E.chaves) { carregar('chaves', '/api/chaves', (r) => { E.chaves = r; }); return secaoAjuste('Canais do WhatsApp', null, esqueleto('Lendo os canais…', 2)); }
    const canais = (E.chaves?.canais_do_escritorio || []).filter((c) => !c.implicito);
    const conectar = el('a', { slot: 'button', 'data-variante': 'contorno', href: '#/config/integracoes' }, icone('plug-zap'), 'Conectar em Integrações');
    if (!canais.length) return secaoAjuste('Canais do WhatsApp', 'Um número só: o do serviço do escritório. Para ter mais de um (atendimento e marketing), use adv whatsapp canal no computador do escritório.', el('div', { style: 'padding:12px 16px' }, conectar));
    const situacao = (c) => {
      const t = E.testeIntegracao?.[`${c.provedor === 'evolution' ? 'evolution' : 'lia'}:${c.id}`];
      return !t ? el('span', { class: 'suave', text: 'não testado' }) : t.estado === 'erro' ? selo('Fora do ar', 'urgente') : t.conectado === false ? selo('QR Code pendente', 'pendente') : selo('No ar', 'assinado');
    };
    return secaoAjuste('Canais do WhatsApp', 'A resposta sai sempre pelo canal em que a pessoa escreveu. Para conectar ou testar um número, use Integrações.',
      el('div', { slot: 'record-table-frame', 'data-cabe': '' }, el('table', { slot: 'record-table', 'data-cartoes': '', 'data-tabela': 'canais' },
        el('thead', {}, el('tr', {}, ['Canal', 'Função', 'Tipo', 'Número', 'Situação'].map((t) => el('th', { scope: 'col', text: t })))),
        el('tbody', {}, canais.map((c) => el('tr', {},
          el('td', { 'data-rotulo': 'Canal' }, el('strong', { text: c.nome || `WhatsApp ${c.id}` })),
          el('td', { 'data-rotulo': 'Função', text: PAPEL_CANAL[c.funcao] || c.funcao }),
          el('td', { 'data-rotulo': 'Tipo', text: c.provedor === 'evolution' ? 'Não oficial (QR Code)' : 'Oficial (Meta)' }),
          el('td', { 'data-rotulo': 'Número' }, c.numero ? el('span', { class: 'linha', style: 'gap:4px' }, el('span', { class: 'mono', text: c.numero }),
            el('button', { type: 'button', slot: 'coluna-menu', 'aria-label': `Copiar o número ${c.numero}`, title: 'Copiar o número', on: { click: () => copiar(c.numero, 'Número copiado.') } }, icone('copy'))) : el('span', { class: 'suave', text: '—' })),
          el('td', { 'data-rotulo': 'Situação' }, situacao(c))))))),
      el('div', { style: 'padding:12px 16px' }, conectar));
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
      const ini = entrada(a.horario.inicio, { type: 'time', 'aria-label': 'Começa às', required: true, style: 'max-width:140px' });
      const fim = entrada(a.horario.fim, { type: 'time', 'aria-label': 'Termina às', required: true, style: 'max-width:140px' });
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
    const editarTeto = () => {
      const dia = entrada(String(a.limites?.teto_dia_usd ?? 10), { type: 'number', min: 0, max: 365, step: 1, style: 'max-width:120px' });
      const contato = entrada(String(a.limites?.respostas_por_contato_dia ?? 40), { type: 'number', min: 0, max: 365, step: 1, style: 'max-width:120px' });
      painelAjuste({ titulo: 'Teto de gasto', descricao: 'Ao chegar no teto, a assistente para, avisa a pessoa uma vez e põe a conversa na fila. No dia seguinte, volta. 0 = sem teto.',
        campos: [campoAj('Por dia (US$)', dia), campoAj('Respostas por contato no dia', contato)],
        ler: () => ({ 'limites.teto_dia_usd': dia.value === '' ? null : Number(dia.value), 'limites.respostas_por_contato_dia': contato.value === '' ? null : Number(contato.value) }),
        salvar: (cs) => {
          if (Object.values(cs).includes(null)) throw new Error('Preencha os dois (0 = sem teto).');
          return salvarA(cs);
        } });
    };
    // Item 316 (LíderHub: configuração em abas com endereço próprio): a página de 12 blocos vira 5 abas (`?aba=`).
    const ABAS_AT = [['assistente', 'Assistente'], ['roteiros', 'Roteiros e propostas'], ['avisos', 'Avisos e avaliação'], ['contrato', 'Contrato e canais'], ['testar', 'Testar']];
    const abaAt = (location.hash.match(/[?&]aba=([a-z]+)/) || [])[1];
    const aba = ABAS_AT.some(([v]) => v === abaAt) ? abaAt : 'assistente';
    // Auditoria visual (07/12/2026): no celular as 5 abas quebravam em duas linhas; agora rolam de lado numa linha só,
    // com o esmaecido na borda que tem mais (mesmo padrão das abas do caso).
    const abas = el('div', { slot: 'tabs', role: 'tablist', 'aria-label': 'Atendimento', 'data-rola': '', style: 'border:0;padding:0;background:none;position:static' },
      ABAS_AT.map(([v, t]) => el('button', { type: 'button', role: 'tab', 'aria-selected': String(aba === v), on: { click: () => { location.hash = `#/config/atendimento${v === 'assistente' ? '' : `?aba=${v}`}`; } } }, t)));
    const sombrasAbas = () => { abas.toggleAttribute('data-mais-esq', abas.scrollLeft > 2); abas.toggleAttribute('data-mais-dir', abas.scrollLeft + abas.clientWidth < abas.scrollWidth - 2); };
    abas.addEventListener('scroll', sombrasAbas, { passive: true });
    requestAnimationFrame(() => { abas.querySelector('[aria-selected="true"]')?.scrollIntoView({ block: 'nearest', inline: 'nearest' }); sombrasAbas(); });
    const porAba = {
      assistente: () => [secaoLiaNoAr(),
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
        linhaValor('hourglass', 'Antecedência e janela', `${a.consultas.antecedencia_dias == null ? '—' : plural(a.consultas.antecedencia_dias, 'dia')} de antecedência · até ${a.consultas.janela_dias ?? '—'} dias`)),
        secaoEditavel('A assistente', 'Modelo, esforço e o que ela atende.', editarAssistente,
        linhaValor('bot', 'Modelo', el('span', { class: 'linha', style: 'gap:8px;flex-wrap:wrap' }, `${nomeModelo[a.modelo.id] || a.modelo.id || '—'}${a.modelo.esforco ? ` · esforço ${(nomeEsforco[a.modelo.esforco] || a.modelo.esforco).toLowerCase()}` : ''}`, a.modelo.id === 'claude-opus-5-5' ? SELO_CREDITOS() : null)),
        linhaValor('briefcase', 'Benefícios que atende', (a.beneficios || []).join(', ')),
        linhaValor('sticky-note', 'Tom (voz da advogada)', [a.voz.tratamento, a.voz.estilo].filter(Boolean).join(' · ') || 'padrão')),
        secaoEditavel('Teto de gasto', 'O quanto a assistente do WhatsApp pode gastar com a API.', editarTeto,
          linhaValor('cpu', 'Por dia', a.limites?.teto_dia_usd ? `US$ ${a.limites.teto_dia_usd}` : 'sem teto'),
          linhaValor('message-circle', 'Respostas por contato no dia', a.limites?.respostas_por_contato_dia ? String(a.limites.respostas_por_contato_dia) : 'sem limite')),
      ],
      roteiros: () => [...[secaoRoteiros()].flat(), secaoPropostasPadrao()],
      avisos: () => [secaoAjuste('Avisos', 'Mudam na hora.',
        linhaValor('bell', 'Lembretes de compromisso', a.lembretes ? 'Sim, 7 e 1 dia antes' : 'Não', interruptor('Lembretes de compromisso', a.lembretes, (v) => salvarA({ 'lembretes.compromissos': v })))),
        secaoAjuste('Avaliação do atendimento (CSAT)', 'Pesquisa automática de satisfação ao resolver uma conversa (janela de 24 h aberta).',
        el('div', { slot: 'csat-previa-grade', 'data-desligado': !a.avaliacao || null },
          el('div', { slot: 'csat-previa-controles' },
            linhaValor('star', 'Avaliação ao resolver', a.avaliacao ? 'Ativada (nota de 1 a 5)' : 'Desligada', interruptor('Avaliação ao resolver', a.avaliacao, (v) => salvarA({ 'avaliacao.pedir': v }))),
            el('p', { class: 'peq suave', style: 'padding:0 16px 12px', text: a.avaliacao
              ? 'Ao resolver um atendimento dentro da janela de 24 h, quem atende pode enviar a pesquisa abaixo. Notas e comentários aparecem em Gestão › Atendimento.'
              : 'Ligue acima para que a equipe possa pedir uma avaliação de 1 a 5 estrelas ao encerrar atendimentos.' }),
            el('div', { style: 'padding:0 16px 12px' }, el('a', { slot: 'button', 'data-variante': 'fantasma', href: '#/atendimento/relatorio' }, icone('chart-column'), 'Ver relatório de satisfação'))),
          // Item 325 (LíderHub: "Prévia · como o cliente recebe", com o texto e as estrelas mesmo desligada).
          el('div', { slot: 'csat-previa-lado' }, el('span', { class: 'peq suave', text: a.avaliacao ? 'Prévia · como o cliente recebe' : 'Prévia · como o cliente receberia (desligada)' }),
          el('div', { slot: 'celular', 'aria-label': 'Prévia da pesquisa de avaliação no celular' },
            el('div', { slot: 'celular-tela' },
              el('div', { slot: 'celular-topo' }, avatar(esc.nome || 'Escritório', { p: true }), el('span', { text: esc.nome || 'Escritório' })),
              el('div', { slot: 'celular-bolha' },
                el('p', { text: 'Olá! Como foi o seu atendimento hoje? Responda com uma nota de 1 a 5 estrelas (e, se quiser, deixe um comentário).' }),
                el('div', { slot: 'csat-estrelas', 'aria-hidden': 'true' }, [1, 2, 3, 4, 5].map(() => icone('star')))),
              el('div', { slot: 'celular-hora', text: 'agora ✓✓' })))))),
        // Item 326: as mensagens prontas moram em Conversas; daqui, um atalho.
        secaoAjuste('Mensagens prontas', 'Textos que a equipe usa nas conversas (respostas rápidas, lembretes e convites). Ficam em Conversas.',
          linhaValor('message-square-text', 'Mensagens prontas', `${(D.mensagens || []).length || 'nenhuma'} mensage${(D.mensagens || []).length === 1 ? 'm' : 'ns'}`,
            el('a', { slot: 'button', 'data-variante': 'contorno', href: '#/atendimento/mensagens' }, icone('arrow-right'), 'Abrir'))),
        secaoMotivosFechamento()],
      contrato: () => [secaoAjuste('Contratado (no contrato)', 'Quem aparece como contratado. Editável pela advogada em Ajustes › Escritório.',
        linhaValor('user-check', 'Nome e OAB', [a.contratado.nome, a.contratado.oab].filter(Boolean).join(' · '),
          podeAjustar() ? el('a', { slot: 'button', 'data-variante': 'contorno', href: '#/config/escritorio' }, icone('pencil'), 'Editar em Escritório') : null),
        linhaAjuste('landmark', 'Foro', a.contratado.foro, null)),
        secaoCanaisAtendimento()],
      testar: () => [secaoAjuste('Testar', null, el('div', { slot: 'settings-row' }, el('div', { slot: 'settings-row-rotulo' }, icone('bot'), 'Simular uma mensagem'), el('div', { slot: 'settings-row-valor', class: 'suave', text: 'modelo falso, sem rede' }), el('div', {}, botao('Testar a assistente', { icone: 'play', on: { click: testarAssistente } }))))],
    };
    return paginaAjuste('Atendimento (WhatsApp)', 'Como a assistente atende. Os dados do escritório e do contratado (quem o cliente contrata) ficam em Ajustes › Escritório, que só a advogada vê; as chaves, só no arquivo das chaves.',
      notaEquipeAjustes(), abas, ...porAba[aba]().flat().filter(Boolean));
  }
