  // ---------- T4: aprovações ----------
  function telaAprovacoes(id) {
    const qAp = (E.buscaAprov || '').toLowerCase();
    const todasAp = pendentes();
    const lista = todasAp.filter((a) => CAMPOS_APROV.every((f) => !E.filtrosAprov?.[f.id]?.length || E.filtrosAprov[f.id].some((v) => f.casa(a, v))) && (!qAp || `${a.titulo} ${semFict(a.quem)}`.toLowerCase().includes(qAp)));
    const atual = lista.find((a) => a.id === id) || (matchMedia('(max-width: 47.99rem)').matches ? null : lista[0]);
    const icn = { contrato: 'signature', proposta: 'file-pen-line', portao: 'stamp' };
    const itens = lista.map((a) => el('button', { slot: 'approval-item', type: 'button', 'aria-current': atual?.id === a.id ? 'true' : null, on: { click: () => ir(`aprovacoes/pendentes/${a.id}`) } },
      el('span', { class: 'linha', style: 'font-weight:600' }, icone(icn[a.tipo]), a.portao ? `Portão ${a.portao}: ${a.titulo}` : a.titulo),
      el('span', {}, ...fict(a.quem)),
      el('span', { class: 'peq suave', text: `${a.arquivos.length ? `${a.arquivos.length} arquivo${a.arquivos.length > 1 ? 's' : ''}` : 'sem arquivo'} · ${a.desde}` })));
    const shell = el('div', { slot: 'approvals-shell', 'data-vista': atual && id ? 'detalhe' : (matchMedia('(max-width: 47.99rem)').matches ? 'lista' : 'detalhe') },
      el('section', { slot: 'approvals-list', 'aria-label': 'Aprovações pendentes' },
        el('div', { class: 'linha', style: 'justify-content:space-between;padding:8px 12px 0' }, el('strong', { text: 'Aprovações' }), sobreTela('aprovacoes')),
        // Filtro por tipo e busca (item 85).
        todasAp.length > 1 ? el('div', { slot: 'aprov-filtros' },
          barraDeFiltros(CAMPOS_APROV, 'filtrosAprov', 'Filtrar aprovações'),
          el('label', { slot: 'conversation-busca', style: 'margin:0' }, icone('search'), el('input', { type: 'search', placeholder: 'Buscar', 'aria-label': 'Buscar aprovação', value: E.buscaAprov || '', on: { input: (e) => { E.buscaAprov = e.target.value; const pos = e.target.selectionStart; conteudo(rota()); const x = document.querySelector('[aria-label="Buscar aprovação"]'); x?.focus(); x?.setSelectionRange(pos, pos); } } }))) : null,
        itens.length ? itens : todasAp.length ? vazio('Nada com esse filtro.', botao('Limpar os filtros', { on: { click: () => { E.filtrosAprov = {}; E.buscaAprov = ''; conteudo(rota()); } } }))
          : vazio('Nada esperando a sua aprovação.', el('a', { slot: 'button', 'data-variante': 'contorno', href: '#/aprovacoes/registro' }, icone('scroll-text'), 'Ver o registro'), 'os portões (viabilidade, estratégia e revisão), os contratos e as propostas que a equipe preparou. Cada um mostra o que você vai aprovar, na versão exata que você leu.')),
      atual ? detalheAprovacao(atual) : el('section', { slot: 'approval-detail' }, lista.length ? vazio('Escolha um item da lista.') : null));
    return [el('h1', { class: 'sr-only', text: 'Aprovações' }), shell];
  }
  // ---------- Como funciona o escritório (Lote 5 do plano dos dois WhatsApps) ----------
  /** O que cada tela é, em uma frase (botão ⓘ "Sobre esta tela"); o detalhe fica em Início › Como funciona. */
  const DESCRICOES_TELA = {
    hoje: ['Hoje', 'O que tem consequência hoje, na ordem: prazos urgentes, clientes esperando, decisões da advogada, ações vencidas e datas a confirmar. Nada aqui é gravado sozinho.'],
    funil: ['Funil dos casos', 'Cada caso numa etapa, do contato ao encerramento. A equipe de IA trabalha as etapas e para nos portões; mover de etapa grava no caso e fica no histórico.'],
    conversas: ['Conversas', 'As conversas do WhatsApp. O atendente do WhatsApp (IA) responde até onde pode e chama uma pessoa; quem assume responde pelo painel, e o serviço envia. A fase da conversa não é a etapa do caso.'],
    modelos: ['Modelos de peças', 'Os modelos que o adv usa para montar as peças e o pacote de contratação. Uma cópia do escritório vale no lugar do original do plugin; o original nunca muda. Só a advogada edita.'],
    aprovacoes: ['Aprovações', 'O que espera a decisão da advogada: portões do caso, pacote de contratação, propostas e mensagens ao cliente. Toda aprovação grava o hash do que foi lido.'],
  };
  function sobreTela(chave, slot = null) {
    const [titulo, texto] = DESCRICOES_TELA[chave];
    return el('button', { type: 'button', ...(slot ? { slot } : { slot: 'button', 'data-variante': 'fantasma', 'data-icone': true }), 'aria-label': `Sobre esta tela: ${titulo}`, title: 'Sobre esta tela', 'aria-haspopup': 'dialog',
      on: { click: (e) => { e.stopPropagation(); popoverEm(e.currentTarget, 'sobre-tela', titulo, (r, fechar) => [el('p', { class: 'peq', text: texto }),
        el('a', { href: '#/escritorio/como-funciona', class: 'peq', on: { click: fechar } }, 'Como funciona o escritório', icone('arrow-right'))]); } } },
      icone('info'), slot ? el('span', { text: 'Sobre' }) : null);
  }
  /**
   * Do anúncio ao acompanhamento: quem age em cada passo, onde a IA para, a tela e a fase da conversa × etapa do caso.
   * Repete as regras de referencias/whatsapp.md, referencias/escritorio.md e referencias/automacoes.md (só mostra).
   */
  const PASSOS_DO_ESCRITORIO = [
    { titulo: 'Anúncio', quem: ['equipe', 'advogada'], faz: 'A equipe monta a campanha (os especialistas de Meta Ads sugerem textos; nada entra sem alguém escolher). A advogada confere a publicidade da OAB e gera o pacote; a conta de publicação sobe ao Meta, pausado.', para: 'A IA não publica nada.', tela: ['Marketing', '#/marketing'], fase: '—', etapa: '—' },
    { titulo: 'Primeira mensagem', quem: ['ia'], faz: 'O atendente do WhatsApp (IA) acolhe, entende o assunto e segue o roteiro dele, uma pergunta por mensagem. Prazo correndo vira aviso na hora. Quem já tem caso pelo telefone é reconhecido.', para: 'Mérito, honorários sem proposta aprovada, reclamação, pedido de pessoa: chama a equipe.', tela: ['Conversas', '#/atendimento'], fase: 'novo → qualificação', etapa: 'sem caso (ou o caso do telefone)' },
    { titulo: 'Consulta e documentos', quem: ['ia'], faz: 'Marca a consulta nos horários do escritório e pede os documentos do benefício (saúde só com autorização). O caso abre com o nome completo.', para: 'Não diz se há direito nem promete resultado.', tela: ['Conversas', '#/atendimento'], fase: 'agendado → documentos', etapa: 'contato' },
    { titulo: 'Consulta com a advogada', quem: ['advogada'], faz: 'A advogada atende e decide a viabilidade (portão 1).', para: 'Portão 1: a IA prepara a triagem e a viabilidade e para.', tela: ['Aprovações', '#/aprovacoes'], fase: 'consulta feita', etapa: 'triagem → viabilidade' },
    { titulo: 'Proposta', quem: ['advogada', 'ia'], faz: 'A advogada aprova a proposta: a padrão do assunto ou uma só desta pessoa (conversa › Fechamento). A IA repete o texto sem mudar uma palavra e responde objeção uma vez.', para: 'Negociação de valor vai para a equipe.', tela: ['Conversas › Fechamento', '#/atendimento'], fase: 'proposta', etapa: 'contratação' },
    { titulo: 'Aceite e contrato', quem: ['ia', 'advogada'], faz: 'A IA colhe os dados do contrato. Completos, aparece "Preparar contrato"; com as automações ligadas, o especialista de contratação gera o pacote. A advogada aprova o pacote e envia ao ZapSign.', para: 'A IA não aprova nem envia contrato.', tela: ['Aprovações', '#/aprovacoes'], fase: 'contrato', etapa: 'contratação' },
    { titulo: 'Assinatura', quem: ['equipe'], faz: 'O ZapSign avisa a assinatura (sandbox não conta); a conversa vira de cliente e a equipe confere e registra no caso.', para: 'A conferência é de uma pessoa.', tela: ['Casos', '#/casos'], fase: 'cliente', etapa: 'contratação → documentos' },
    { titulo: 'Trabalho do caso', quem: ['ia', 'advogada', 'equipe'], faz: 'A equipe de IA faz cada etapa (documentos, cálculo, estratégia, pesquisa, redação, revisão), um pedido por vez e com teto de gasto. A advogada decide nos portões 2 (estratégia) e 3 (revisão). Protocolar é de pessoa.', para: 'Portões 2 e 3; o protocolo.', tela: ['Equipe de IA', '#/equipe/execucoes'], fase: 'cliente', etapa: 'documentos → protocolo' },
    { titulo: 'Acompanhamento', quem: ['ia', 'equipe'], faz: 'A vigia lê o DJEN e abre os prazos (a equipe confere). No WhatsApp, a IA conta o andamento só com o que a pasta do caso diz: etapa, próximo passo, compromissos e prazos conferidos.', para: 'Data que não veio do caso é barrada; mérito vai para a equipe.', tela: ['Prazos', '#/prazos/intimacoes'], fase: 'cliente', etapa: 'acompanhamento → pagamento' },
  ];
  const QUEM_AGE = { ia: ['bot', 'IA'], equipe: ['users', 'Equipe'], advogada: ['stamp', 'Advogada'] };
  const GLOSSARIO = [
    ['Lia', 'A assistente do painel. Conversa com a equipe e a advogada sobre os casos; nunca fala com clientes.'],
    ['Atendente do WhatsApp (IA)', 'A assistente que conversa com quem escreve ao escritório pelo WhatsApp, com as guardas do atendimento.'],
    ['Equipe de IA', 'Os especialistas (triagem, cálculo, estratégia, redação, revisão…) que trabalham nos casos pelo executor, um pedido por vez.'],
    ['Equipe', 'As pessoas do escritório, com login no painel.'],
    ['Portão', 'Decisão da advogada que a IA não passa: viabilidade (1), estratégia (2), revisão (3) e o pacote de contratação.'],
    ['Canal', 'Cada número de WhatsApp do escritório: o de atendimento e, se houver, o oficial dos anúncios. Cada um tem a própria janela de 24 h.'],
    ['Fase × etapa', 'A fase é da conversa no WhatsApp (novo, proposta, cliente…); a etapa é do caso no funil (contato, triagem… encerrado).'],
    ['Janela de 24 h', 'Na API oficial, depois de 24 h sem a pessoa escrever, só sai mensagem de modelo aprovado pela Meta.'],
    ['Conta de publicação', 'O acesso do escritório, fora do painel, que sobe o pacote da campanha ao Meta, sempre pausado.'],
  ];
  function telaComoFunciona() {
    const quem = (q) => el('span', { class: 'linha peq', style: 'gap:4px' }, ...q.flatMap((x) => [icone(QUEM_AGE[x][0]), el('span', { text: QUEM_AGE[x][1] })]));
    return [el('div', { slot: 'toolbar' }, el('h1', { text: 'Como funciona o escritório' }), el('span', { class: 'peq suave', text: 'Do anúncio ao acompanhamento' })),
      el('div', { slot: 'settings-page' },
        el('p', { class: 'suave', text: 'Quem age em cada passo, onde a IA para e em que tela acontece. A IA anda até o próximo portão e para: nada sai sem a advogada.' }),
        el('ol', { slot: 'como-funciona' }, PASSOS_DO_ESCRITORIO.map((p, i) =>
          el('li', { slot: 'settings-section-content' },
            el('div', { class: 'linha', style: 'justify-content:space-between;gap:8px;flex-wrap:wrap' }, el('strong', { text: `${i + 1}. ${p.titulo}` }), quem(p.quem)),
            el('p', { class: 'peq', text: p.faz }),
            el('p', { class: 'peq suave linha', style: 'gap:4px' }, icone('hand'), `Onde para: ${p.para}`),
            el('div', { class: 'peq suave linha', style: 'gap:12px;flex-wrap:wrap' },
              el('a', { href: p.tela[1] }, `Tela: ${p.tela[0]}`),
              el('span', { text: `Fase da conversa: ${p.fase}` }),
              el('span', { text: `Etapa do caso: ${p.etapa}` }))))),
        el('h2', { text: 'Glossário', style: 'margin-top:16px' }),
        el('dl', { slot: 'settings-section-content', style: 'padding:12px 16px;display:grid;gap:8px' }, GLOSSARIO.flatMap(([t, d]) => [el('dt', { style: 'font-weight:600', text: t }), el('dd', { class: 'peq suave', style: 'margin:0 0 4px', text: d })])))];
  }
  /** Texto do arquivo com as lacunas marcadas (LíderHub: variáveis destacadas na prévia do modelo). Só textContent. */
  /** De onde o adv tira cada campo do modelo (item 123; LíderHub: ficha de menção com tipo e valor na dica). */
  const ORIGEM_CAMPO = {
    cliente: 'cadastro do cliente (cliente.json do caso)', caso: 'caso (caso.json)', agenda: 'agenda do caso', escritorio: 'configuração do escritório (adv config)',
    calculo: 'planejamento do caso (adv planejar)', atrasados: 'cálculo de atrasados (adv atrasados)', bpc: 'análise do BPC (adv bpc)', maternidade: 'análise do salário-maternidade (adv maternidade)',
    processo: 'processo (DataJud, adv processo)', qualidade: 'qualidade de segurado (adv qualidade)', rural: 'prova rural (adv rural)', contrato: 'contrato do caso',
  };
  const origemCampo = (nome) => `Campo ${nome}. Vem do ${ORIGEM_CAMPO[nome.split('.')[0]] || 'caso'}. Se faltar, vira [lacuna] para a advogada completar.`;
  /**
   * Item 187 (LíderHub: de-para do modelo com "onde é usado" e "Tudo resolvido"): cada campo do modelo, de onde vem e,
   * nos do escritório, se já está preenchido em Ajustes. Os do caso só se sabem ao usar num caso.
   */
  const CAMPOS_ESCRITORIO = {
    'escritorio.advogado': [() => D.config?.advogado, 'Escritório › Advogada responsável', '#/config/escritorio'],
    'escritorio.oab': [() => (D.config?.oabs || []).length, 'Escritório › Números da OAB', '#/config/escritorio'],
    'escritorio.advogada': [() => D.atendimento?.escritorio?.advogada || D.config?.advogado, 'Atendimento › Como chama a advogada', '#/config/atendimento'],
    'escritorio.horario': [() => D.atendimento?.horario?.texto, 'Atendimento › Horário', '#/config/atendimento'],
    'escritorio.nome': [() => D.atendimento?.escritorio?.nome, 'Atendimento › Nome do escritório', '#/config/atendimento'],
  };
  function camposDoModelo(campos, aoSair) {
    const unicos = [...new Set(campos.map(String))];
    if (!unicos.length) return el('p', { class: 'peq suave', text: 'Este modelo não pede campos.' });
    const linhas = unicos.map((c) => {
      const e = CAMPOS_ESCRITORIO[c];
      const ok = e ? Boolean(e[0]()) : null;
      return { c, e, ok };
    });
    const faltam = linhas.filter((x) => x.ok === false).length;
    return el('section', { slot: 'campos-modelo', 'aria-label': 'O que o modelo pede' },
      el('div', { class: 'linha', style: 'gap:8px;flex-wrap:wrap' }, el('strong', { text: 'O que o modelo pede' }),
        faltam ? selo(`Falta preencher ${faltam}`, 'pendente', 'triangle-exclamation-point') : selo('Tudo resolvido no escritório', 'assinado', 'check'),
        dica('Os campos do escritório vêm de Ajustes e valem para todos os casos. Os do caso (cliente, benefício, cálculo) só se sabem ao usar o modelo num caso; o que faltar vira [lacuna].')),
      el('table', { slot: 'table' }, el('thead', {}, el('tr', {}, ['Campo', 'De onde vem', 'Situação'].map((t) => el('th', { text: t })))),
        el('tbody', {}, linhas.map(({ c, e, ok }) => el('tr', {},
          el('td', {}, el('code', { text: c })),
          el('td', { class: 'peq', text: e ? e[1] : (ORIGEM_CAMPO[c.split('.')[0]] || 'caso') }),
          el('td', {}, ok === null ? el('span', { class: 'peq suave', text: 'do caso, ao usar' }) : ok ? selo('Preenchido', 'assinado', 'check')
            : el('a', { href: e[2], on: { click: () => aoSair?.() } }, selo('Falta em Ajustes', 'pendente', 'arrow-right'))))))));
  }
  function textoComLacunas(texto) {
    const pre = el('pre', { slot: 'approval-texto' });
    const partes = String(texto).split(/(\[lacuna[^\]]*\]|\{\{[^}]+\}\})/);
    for (const p of partes) {
      if (p.startsWith('[lacuna')) pre.append(el('mark', { slot: 'lacuna', title: 'Lacuna: a advogada completa', text: p }));
      else if (p.startsWith('{{')) pre.append(el('mark', { slot: 'lacuna', 'data-campo': true, title: origemCampo(p.slice(2, -2).trim()) }, icone('braces'), p.slice(2, -2).trim()));
      else pre.append(document.createTextNode(p));
    }
    return pre;
  }
  /** Detalhes técnicos (comandos, impressões digitais, arquivos do sistema): recolhidos, para quem precisa conferir. */
  const detalhesTecnicos = (...filhos) => el('details', { slot: 'detalhes-tecnicos' }, el('summary', { class: 'peq suave' }, icone('chevron-right', 'chev'), 'Detalhes técnicos'),
    el('div', { style: 'display:grid;gap:6px;padding-top:6px' }, ...filhos.flat().filter(Boolean)));
  function detalheAprovacao(a) {
    const k = caso(a.caso);
    const conf = E.confirmando === a.id;
    const oQue = a.tipo === 'contrato' ? 'Libera o envio do contrato e das procurações e gera o link de assinatura. O serviço do WhatsApp só envia exatamente a versão aprovada.'
      : a.tipo === 'proposta' ? 'Libera o envio desta proposta ao cliente pelo serviço do WhatsApp, exatamente com este texto.'
        : `${N.PORTOES[k?.etapa]?.nome || 'Portão'}: ${N.PORTOES[k?.etapa]?.o_que || ''}. Fica registrado no caso com data, nome e a versão exata do que foi lido.`;
    const arquivos = a.arquivos.map((f, i) => el('details', { slot: 'approval-file', open: i === 0 },
      el('summary', {}, icone('chevron-right', 'chev'), icone('file-text'), el('span', { text: f.nome })),
      textoComLacunas(f.texto),
      f.cortado ? el('p', { slot: 'aviso-lacuna', style: 'padding:0 16px', text: 'Arquivo grande: a tela mostra o começo; a aprovação vale para o arquivo inteiro.' }) : null));
    const comando = `${a.comando.replace('<pacote>', a.pacote)} --por "${D.usuario.nome}"`;
    const decisoes = a.acao === 'decidir'
      ? [['aceitar', 'Aceitar', 'primario'], ['planejar', 'Planejar', 'contorno'], ['recusar', 'Recusar', 'perigo']]
      : [[a.acao, a.acao === 'assinar' ? 'Li e assino' : 'Aprovar', 'primario']];
    const acoes = el('div', { slot: 'approval-acoes' },
      decisoes.map(([v, t, variante]) => botao(t, { escrita: true, advogada: true, disabled: !a.arquivos.length && a.portao !== 1, variante, icone: v === 'recusar' ? 'x' : 'check', on: { click: () => { E.confirmando = a.id; E.decisao = v; conteudo(rota()); } } })),
      // Assumir (Lote C): a advogada pega a etapa; a automação não mexe nela até a próxima decisão.
      a.portao && !k?.assumido ? botao('Assumir', { escrita: true, advogada: true, variante: 'contorno', icone: 'hand', on: { click: () => { E.confirmando = a.id; E.decisao = 'assumir'; conteudo(rota()); } } }) : null,
      el('span', { class: 'espaco' }),
      botao(a.portao ? 'Devolver' : 'Devolver com observação', { escrita: true, advogada: true, variante: 'fantasma', icone: 'undo-2', on: { click: () => {
        const t = el('textarea', { rows: 4, required: true, maxlength: 300, placeholder: 'O que precisa mudar' });
        // Portões: para a IA (o especialista que preparou refaz, e o revisor confere de novo) ou para uma pessoa da equipe.
        const pessoas = [...new Set([...(D.usuarios || []).map((u) => u.nome), ...(D.config?.equipe || [])].filter(Boolean))];
        const para = el('select', { required: true }, el('option', { value: 'ia', text: 'A IA refaz (o especialista que preparou)' }), pessoas.map((n) => el('option', { value: `pessoa:${n}`, text: semFict(n) })));
        dialogo({ titulo: a.portao ? `Devolver: portão ${a.portao}` : 'Devolver com observação', descricao: a.portao ? 'Volta para quem refaz, com o seu motivo, sem aprovar.' : 'Volta para quem preparou, sem aprovar.',
          campos: [campo('O que precisa mudar', t), a.portao ? campo('Para quem', para) : null].filter(Boolean), confirmar: 'Devolver',
          comando: () => (a.portao ? `adv caso ${a.portao === 1 ? 'decidir' : `aprovar --portao ${a.portao}`} --caso casos/${a.caso} --decisao devolver --motivo "…" ${para.value === 'ia' ? '--para ia' : `--para pessoa --pessoa "${para.value.slice(7)}"`} --hash ${a.pacote}` : `adv caso anotar --caso casos/${a.caso} --texto "Devolvido: …"`),
          pedido: () => ({ acao: 'devolver', id: a.id, motivo: t.value, hash: a.pacote, ...(a.portao ? (para.value === 'ia' ? { para: 'ia' } : { para: 'pessoa', pessoa: para.value.slice(7) }) : {}) }) });
      } } }));
    // LíderHub (referencia-ui/23): botão desligado diz por quê.
    if (!a.arquivos.length && a.portao !== 1) acoes.querySelectorAll('button:disabled').forEach((b) => { if (!b.title) b.title = 'Não há arquivo para ler: a equipe ainda não gravou o que vai ser aprovado.'; });
    const motivoConf = el('textarea', { rows: 2, maxlength: 300 });
    const confirmacao = conf ? el('div', { slot: 'approval-confirm', role: 'alertdialog', 'aria-labelledby': 'conf-t' },
      el('strong', { id: 'conf-t', text: E.decisao === 'assumir' ? 'Assumir esta etapa? A automação para de mexer nela até a sua próxima decisão; você edita e depois aprova ou devolve.' : E.decisao === 'recusar' ? 'Recusar encerra o caso. Confirma?' : `Confirma ${E.decisao === 'assinar' ? 'a assinatura' : E.decisao === 'aprovar' ? 'a aprovação' : `a decisão “${E.decisao}”`} destes arquivos, exatamente como estão?` }),
      el('p', { class: 'peq suave', text: 'Vale a versão que você leu: se qualquer arquivo mudar antes de gravar, a aprovação é recusada e volta para você ler de novo.' }),
      el('label', { style: 'display:grid;gap:6px;font-weight:500' }, E.decisao === 'recusar' ? 'Motivo (vai para o caso)' : 'Observação (opcional)', motivoConf),
      el('div', { slot: 'approval-acoes' },
        botao('Confirmar', { escrita: true, advogada: true, variante: E.decisao === 'recusar' ? 'perigo' : 'primario', icone: 'check', on: { click: () => {
          if (MODO_API) {
            gravar({ acao: 'aprovar', id: a.id, decisao: E.decisao, hash: a.pacote, motivo: motivoConf.value })
              .then(() => { E.confirmando = null; ir('aprovacoes/pendentes'); conteudo(rota()); }).catch(() => { E.confirmando = null; conteudo(rota()); });
            return;
          }
          E.aprovados.set(a.id, { ...a, decisao: E.decisao, quando: 'agora', por: D.usuario.nome }); E.confirmando = null;
          avisar('Protótipo: nada foi gravado. Na fase 2, isto roda:', comando.replace('<aceitar|recusar|planejar|devolver|assumir>', E.decisao));
          desenhar();
        } } }),
        botao('Cancelar', { variante: 'fantasma', on: { click: () => { E.confirmando = null; conteudo(rota()); } } }))) : null;
    return el('section', { slot: 'approval-detail', 'aria-labelledby': 'ap-t' },
      el('a', { slot: 'voltar', href: '#/aprovacoes/pendentes', class: 'linha' }, icone('chevron-left'), 'Pendentes'),
      el('div', { style: 'display:flex;gap:10px;align-items:center;flex-wrap:wrap' },
        el('h2', { id: 'ap-t', style: 'font-size:var(--t-grande);margin:0', text: a.portao ? `Portão ${a.portao}: ${a.titulo}` : a.titulo }),
        k?.assumido ? comDica(selo(ehAdvogada() ? 'Com você' : 'Com a advogada', 'pendente', 'hand'), `${ehAdvogada() ? 'Você assumiu' : 'A advogada assumiu'} esta etapa${k.assumido.em ? ` em ${dataBR(k.assumido.em)}` : ''}: a automação não mexe nela.${ehAdvogada() ? ' Edite e depois aprove ou devolva.' : ''}`) : selo(aguardaQuem(), 'pendente', 'stamp'),
        el('span', { class: 'espaco' }), k ? el('a', { slot: 'button', 'data-variante': 'contorno', href: `#/casos/${encodeURIComponent(k.id)}` }, icone('folder-open'), 'Abrir caso') : null),
      el('p', {}, el('strong', {}, ...fict(a.quem)), el('span', { class: 'suave', text: ` · ${/^(há|hoje|ontem)/.test(a.desde) ? '' : 'desde '}${a.desde}` })),
      el('p', { class: 'suave', text: oQue }),
      arquivos,
      a.lacuna ? el('p', { slot: 'aviso-lacuna' }, icone('info'), a.lacuna) : null,
      conf ? confirmacao : acoes,
      // Auditoria de UX (05/12/2026): impressões digitais (SHA-256) e comando ficam recolhidos; quem precisa conferir abre.
      detalhesTecnicos(
        a.arquivos.map((f) => el('div', { class: 'peq' }, `${f.nome}: `, el('span', { slot: 'hash', text: `SHA-256 ${f.sha256}` }))),
        a.arquivos.length > 1 ? el('div', { class: 'peq' }, `Pacote (${a.arquivos.length} arquivos): `, el('span', { slot: 'hash', text: a.pacote })) : null,
        el('span', { class: 'peq suave', text: MODO_API ? 'O que o painel roda (o adv confere a impressão digital):' : 'O que o painel vai rodar na fase 2:' }), el('div', { slot: 'comando', text: comando })));
  }
  // ---------- T7: intimações do DJEN (o que a vigia já leu; o painel não consulta a rede) ----------
  const intimacoesPendentes = () => (D.intimacoes ? D.intimacoes.avisos.filter((a) => a.sem_caso).length + D.intimacoes.prazos.filter((p) => !p.conferido).length : 0);
  const linhaIntimacoes = () => {
    const im = D.intimacoes;
    if (!im) return null;
    const sc = im.avisos.filter((a) => a.sem_caso).length; const nc = im.prazos.filter((p) => !p.conferido).length;
    return sc || nc ? [sc ? `${sc} sem caso` : '', nc ? `${nc} sem conferência` : ''].filter(Boolean).join(' · ') : im.ultima_leitura ? 'em dia' : 'a vigia ainda não leu';
  };
  function telaIntimacoes() {
    const im = D.intimacoes;
    const barra = el('div', { slot: 'toolbar' }, el('h1', { text: 'Intimações (DJEN)' }),
      im ? el('span', { class: 'peq suave', text: im.ultima_leitura ? `última leitura da vigia: ${dataBR(im.ultima_leitura)}, ${new Date(im.ultima_leitura).toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' })}` : 'a vigia ainda não leu o DJEN' }) : null);
    if (!im) return [barra, vazio('A demonstração estática não traz as intimações. Veja no servidor: node painel-web/servidor.mjs --demo.')];
    const nota = el('p', { class: 'peq suave', text: 'O painel não consulta o DJEN: mostra o que a rotina de intimações leu (Gestão › Rotinas). Prazo de intimação nasce provisório: confira o prazo real na publicação, o feriado local e a portaria de suspensão.' });
    const semCaso = im.avisos.filter((a) => a.sem_caso);
    // Filtro e busca (item 87): sem caso, sem conferência, e texto.
    const sel = E.filtrosInt?.situacao || []; const qI = (E.buscaInt || '').toLowerCase();
    const prazoPassa = (p) => !sel.length || (sel.includes('sem-conferencia') && !p.conferido) || (sel.includes('urgente') && p.faltam != null && p.faltam <= 3);
    const prazosF = im.prazos.filter((p) => prazoPassa(p) && (!qI || `${p.descricao} ${semFict(p.apelido)}`.toLowerCase().includes(qI)));
    const avisosF = im.avisos.filter((a) => (!sel.length || (sel.includes('sem-caso') && a.sem_caso)) && (!qI || a.texto.toLowerCase().includes(qI)));
    barra.append(barraDeFiltros(CAMPOS_INT, 'filtrosInt', 'Filtrar intimações'),
      el('label', { slot: 'conversation-busca', style: 'margin:0;min-width:200px' }, icone('search'), el('input', { type: 'search', placeholder: 'Buscar', 'aria-label': 'Buscar intimação', value: E.buscaInt || '', on: { input: (e) => { E.buscaInt = e.target.value; const pos = e.target.selectionStart; conteudo(rota()); const x = document.querySelector('[aria-label="Buscar intimação"]'); x?.focus(); x?.setSelectionRange(pos, pos); } } })));
    const prazos = prazosF.map((p) => el('li', { 'data-estado': p.faltam != null && p.faltam <= 3 ? 'urgente' : null }, icone('hourglass'),
      el('div', {}, el('div', {}, el('strong', { text: p.descricao }), ' · ', linkCaso(p.caso, p.apelido)),
        el('div', { class: 'peq suave', text: [`fatal ${dataBR(p.vencimento)}`, p.interno ? `interno ${dataBR(p.interno)}` : '', p.conferido ? `conferido por ${semFict(p.conferido_por)}` : p.provisorio ? 'PROVISÓRIO, sem conferência' : 'sem conferência'].filter(Boolean).join(' · ') })),
      selo(quando(p.vencimento), p.faltam != null && p.faltam <= 3 ? 'urgente' : !p.conferido ? 'pendente' : null),
      !p.conferido ? el('a', { slot: 'button', 'data-variante': 'contorno', href: `#/casos/${encodeURIComponent(p.caso)}/prazos` }, 'Conferir') : null));
    const extrairCnj = (t) => (String(t || '').match(/\b\d{7}-\d{2}\.\d{4}\.\d\.\d{2}\.\d{4}\b/) || String(t || '').match(/\b\d{20}\b/) || [])[0] || '';
    const vincularAviso = (a) => {
      const cnj = extrairCnj(a.texto);
      const casSel = el('select', { slot: 'select', required: true }, ativos().map((c) => el('option', { value: c.id, text: semFict(c.apelido) })));
      const tipoSel = el('select', { slot: 'select' }, [el('option', { value: 'judicial', text: 'Judicial (CNJ)' }), el('option', { value: 'administrativo', text: 'Administrativo (NB/Protocolo)' })]);
      const numInp = el('input', { required: true, maxlength: '60', value: cnj, placeholder: '0000000-00.0000.0.00.0000' });
      dialogo({
        titulo: 'Vincular intimação a um caso',
        descricao: 'Associa o número do processo ao caso para que os próximos movimentos e intimações caiam automaticamente nele.',
        campos: [el('p', { class: 'peq suave', text: a.texto }), campo('Caso', casSel),
          el('div', { style: 'display:grid;grid-template-columns:1fr 1fr;gap:10px' }, campo('Tipo', tipoSel), campo('Número do processo', numInp))],
        confirmar: 'Vincular processo',
        comando: () => `adv caso processo --caso casos/${casSel.value} --tipo ${tipoSel.value} --numero ${numInp.value.trim()}`,
        pedido: () => ({ acao: 'caso_processo', caso: casSel.value, tipo: tipoSel.value, numero: numInp.value.trim() }),
      });
    };
    const avisos = avisosF.map((a) => el('li', { 'data-estado': a.sem_caso ? 'urgente' : null }, icone(a.sem_caso ? 'triangle-exclamation-point' : 'scale'),
      el('div', {}, el('div', { text: a.sem_caso ? String(a.texto).replace(/\s*Ligue ao caso \([^)]*\) ou crie o caso\.?/, ' Ligue a um caso ou crie o caso.') : a.texto }), el('div', { class: 'peq suave' }, `${dataBR(a.em)}, ${new Date(a.em).toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' })}`, a.caso ? [' · ', linkCaso(a.caso, D.casos.find((c) => c.id === a.caso)?.apelido || a.caso)] : null),
        // Os botões ficam embaixo do texto (auditoria de 05/12/2026: numa coluna ao lado, empurravam o cartão a 1024 px).
        a.sem_caso ? el('div', { class: 'linha', style: 'gap:6px;flex-wrap:wrap;margin-top:6px' },
          a.intimacao_id ? botao('Ligar a um caso', { variante: 'contorno', icone: 'link', escrita: true, on: { click: () => ligarIntimacao(a) } })
            : (MODO_API && ativos().length ? botao('Vincular a um caso', { variante: 'contorno', icone: 'link', escrita: true, on: { click: () => vincularAviso(a) } }) : null),
          botao('Criar caso', { variante: 'fantasma', icone: 'plus', on: { click: () => (MODO_API ? novoCasoNoPainel('acompanhamento', null, { numero: extrairCnj(a.texto) }) : novoCaso()) } })) : null),
      a.sem_caso ? selo('Sem caso', 'urgente') : null));
    return [barra, el('div', { slot: 'case-grid' },
      cartaoCaso(`Prazos abertos vindos de intimação (${im.prazos.length})`, 'hourglass', im.prazos.some((p) => !p.conferido) ? 'pendente' : null,
        prazos.length ? el('ul', { slot: 'lista-linhas' }, prazos) : el('p', { class: 'suave', text: 'Nenhum prazo aberto vindo do DJEN.' }), nota),
      cartaoCaso(`Avisos de intimação, últimos ${im.janela_dias} dias (${im.avisos.length})`, 'scale', semCaso.length ? 'urgente' : null,
        avisos.length ? el('ul', { slot: 'lista-linhas' }, avisos) : el('p', { class: 'suave', text: 'Nenhuma intimação nova na janela.' }),
        semCaso.length ? el('p', { class: 'peq', style: 'color:var(--urgente-ink)', text: `${semCaso.length === 1 ? '1 intimação sem caso' : `${semCaso.length} intimações sem caso`}: o prazo só começa a ser contado no painel depois de ligar a um caso. Se o caso ainda não existe, crie e depois ligue.` }) : null))];
  }

