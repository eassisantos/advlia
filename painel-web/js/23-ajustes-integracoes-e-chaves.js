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
   * Provedor do WhatsApp: o servidor diz qual (regra única de lib/atendimento/provedor.mjs, `adv chaves --situacao`).
   * Sem essa resposta (protótipo), a mesma regra pelas chaves preenchidas; WHATSAPP_PROVEDOR fica de fora (o painel não lê valor).
   */
  function provedorWhatsApp(tem) {
    if (E.chaves?.provedor_whatsapp) return E.chaves.provedor_whatsapp;
    return !tem('WHATSAPP_TOKEN') && !tem('WHATSAPP_PHONE_NUMBER_ID') && (tem('EVOLUTION_API_URL') || tem('EVOLUTION_API_KEY') || tem('EVOLUTION_INSTANCE')) ? 'evolution' : 'meta';
  }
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
