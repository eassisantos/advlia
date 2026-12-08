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
      el('div', {}, el('strong', { title: faltam.join(', '), text: `Falta conectar: ${faltam.map(nomeChave).join(', ')}` }), el('p', { class: 'peq', text: `Dá para salvar os ajustes agora. ${oQue}` })),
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
      E.testeIntegracao[k] = { estado: parado ? 'pendente' : 'ok', texto: r.mensagem || 'Conexão OK.', conectado: r.resultado?.conectado, em: new Date().toISOString() };
      avisar(r.mensagem || 'Conexão OK.');
    } catch (e) {
      E.testeIntegracao[k] = { estado: 'erro', texto: e.message, em: new Date().toISOString() };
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
  // ---------- Conectar o Claude (0.150.0): o mesmo diálogo em Ajustes e na Lia ----------
  const postarClaude = (rota, corpo = {}) => api(`/api/claude/${rota}`, { method: 'POST', headers: { 'Content-Type': 'application/json', 'X-CSRF': SESSAO?.csrf || '' }, body: JSON.stringify(corpo) });
  /** Lê o estado e redesenha a tela e a Lia (só no servidor). */
  function lerClaude() {
    if (!MODO_API || emLeitura.has('claude')) return;
    emLeitura.add('claude');
    api('/api/claude').then((r) => { E.claude = r; redesenharNoLugar('conteudo'); desenharLia(); }).catch(() => { E.claude = null; }).finally(() => emLeitura.delete('claude'));
  }
  function conectarClaude() {
    const passo = el('div', {}, esqueleto('Pedindo o endereço de login…', 2));
    const falha = el('p', { class: 'peq', role: 'alert', 'data-estado': 'urgente' });
    let pronto = false;
    const gerar = () => {
      falha.textContent = '';
      postarClaude('entrar').then(({ endereco }) => {
        const inp = el('input', { type: 'password', autocomplete: 'off', spellcheck: 'false', autocapitalize: 'none', maxlength: 2000, placeholder: 'Cole aqui o código' });
        const concluir = botao('Concluir', { icone: 'check', on: { click: () => {
          if (!inp.value.trim()) { inp.focus(); return; }
          falha.textContent = ''; concluir.disabled = true;
          postarClaude('codigo', { codigo: inp.value }).then(() => {
            pronto = true; inp.value = ''; falha.closest('dialog')?.close(); avisar('Claude conectado. A Lia e a equipe já respondem por ele.'); E.claude = null; lerClaude();
          }).catch((e) => {
            falha.textContent = e.message;
            if (e.code === 'incompleto') { concluir.disabled = false; inp.select(); return; }
            passo.replaceChildren(botao('Gerar endereço novo', { icone: 'rotate-ccw', variante: 'contorno', on: { click: () => { passo.replaceChildren(esqueleto('Pedindo o endereço de login…', 2)); gerar(); } } })); });
        } } });
        inp.addEventListener('keydown', (ev) => { if (ev.key === 'Enter') { ev.preventDefault(); concluir.click(); } });
        passo.replaceChildren(
          el('ol', { slot: 'guia-passos' },
            el('li', {}, el('a', { href: endereco, target: '_blank', rel: 'noopener noreferrer' }, icone('link'), ' Abrir a página do Claude'), el('span', { text: ' e entrar na sua conta.' })),
            el('li', { text: 'Autorizar e copiar o código que a página mostrar.' }),
            el('li', {}, el('span', { text: 'Colar o código aqui:' }), campo('Código', inp), el('div', { style: 'margin-top:8px' }, concluir))));
        inp.focus();
      }).catch((e) => { passo.replaceChildren(); falha.textContent = e.message; });
    };
    janelaGuia('Conectar o Claude',
      el('p', { text: 'Com a conta conectada, a Lia e a equipe usam a sua assinatura do Claude. A senha é digitada só no site do Claude; o painel não a vê.' }),
      passo, falha);
    const d = document.querySelector('dialog[data-guia-api]');
    d?.addEventListener('close', () => { if (!pronto) postarClaude('cancelar').catch(() => {}); });
    gerar();
  }
  function desconectarClaude() {
    const sim = botao('Desconectar agora', { variante: 'contorno', on: { click: () => { postarClaude('sair').then(() => { E.claude = null; lerClaude(); avisar('Claude desconectado.'); }).catch((e) => avisar(e.message)); sim.closest('dialog')?.close(); } } });
    janelaGuia('Desconectar o Claude?', el('p', { text: 'A Lia e a equipe param de usar a assinatura. Com a chave da API gravada, passam a responder por ela, que gasta crédito.' }), sim);
  }
  /** Aviso com o botão, para a Lia: só quando há o que fazer. */
  function avisoClaude() {
    const c = E.claude;
    if (!c?.ligado || !c.instalado || c.logado !== false) return null;
    return el('div', { slot: 'lia-desligada', role: 'status' }, icone('plug-zap'), el('div', {},
      el('strong', { text: 'Conecte o Claude' }),
      el('p', { class: 'peq', text: c.reserva_api ? 'Sem o login, a Lia responde pela API, que gasta crédito.' : 'Sem o login, a Lia não responde.' }),
      c.pode ? botao('Conectar', { icone: 'plug-zap', compacto: true, on: { click: conectarClaude } })
        : el('p', { class: 'peq suave', text: c.local ? 'Quem conecta é a advogada.' : 'Conecte no próprio computador do escritório (http://localhost).' })));
  }
  function secaoClaude() {
    const titulo = 'Claude (assinatura)';
    const sobre = 'O primeiro caminho da Lia e da equipe. A chave da API, nas Chaves, é a reserva.';
    if (!E.claude) { lerClaude(); return secaoAjuste(titulo, sobre, esqueleto('Perguntando ao Claude CLI…', 2)); }
    const c = E.claude;
    const motivo = SESSAO?.papel !== 'advogada' ? 'Só a advogada conecta o Claude.' : !c.ligado ? 'O painel foi ligado sem a equipe de IA.'
      : !c.instalado ? 'Este computador não tem o Claude CLI.' : !c.local ? 'Para conectar, abra o painel no próprio computador do escritório (http://localhost).' : '';
    const situacao = c.logado === true ? selo('conectado', 'assinado') : c.logado === false ? selo('sem login', 'pendente') : selo('não conferido', null);
    return secaoAjuste(titulo, sobre,
      motivo ? el('p', { slot: 'settings-nota' }, icone('lock'), motivo) : null,
      SESSAO?.papel === 'advogada' && c.ligado && c.instalado ? el('div', { slot: 'settings-row' },
        el('div', { slot: 'settings-row-rotulo' }, icone('plug-zap'), 'Conta do Claude'),
        el('div', { slot: 'settings-row-valor' }, situacao, c.conta ? el('span', { class: 'peq suave', text: ` ${c.conta}` }) : null),
        el('div', { slot: 'settings-row-acao' }, !c.pode ? null : c.logado !== true ? botao('Conectar', { icone: 'plug-zap', on: { click: conectarClaude } })
          : c.docker ? botao('Desconectar', { variante: 'contorno', on: { click: desconectarClaude } }) : null)) : null);
  }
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
          el('dt', { title: n }, el('strong', { text: nomeChave(n) }), ' ', selo(estado(n) ? 'preenchida' : 'vazia', estado(n) ? 'assinado' : null)), el('dd', { class: 'peq', text: t })]))] : null,
      g.avisos?.length ? el('div', { slot: 'aviso-conectar', role: 'note' }, icone('triangle-exclamation-point'), el('div', {}, el('ul', { class: 'peq' }, g.avisos.map((t) => el('li', { text: t }))))) : null,
      g.links?.length ? [el('h3', { text: 'Links oficiais' }), el('ul', { slot: 'guia-links' }, g.links.map(linkOficial))] : null,
      el('p', { class: 'peq suave', text: `Grave cada chave em Chaves das APIs (lápis ao lado do nome), só no computador do escritório. Nunca cole a chave em chat ou e-mail. Links conferidos em ${E.chaves?.links_conferidos_em || '—'}; os sites mudam os menus de vez em quando.` }));
  }
  const apiDoGuia = (re) => (E.chaves?.apis || []).find((a) => re.test(a.api) && a.guia);
  const btnGuia = (re, rotulo = 'Como configurar') => { const a = apiDoGuia(re); return a ? botao(rotulo, { variante: 'fantasma', icone: 'book-open-text', on: { click: () => abrirGuiaApi(a) } }) : null; };
  function abrirCanaisWhatsApp() {
    const c = E.chaves?.canais_whatsapp;
    if (!c) return;
    janelaGuia('WhatsApp: API oficial ou não oficial?',
      el('p', { class: 'suave', text: 'O ADV trata os dois do mesmo jeito; muda o que cada provedor consegue fazer.' }),
      el('div', { slot: 'guia-tabela' }, el('table', { slot: 'table' },
        el('thead', {}, el('tr', {}, el('th', { scope: 'col', text: '' }), ...c.colunas.map((t) => el('th', { scope: 'col', text: t })))),
        el('tbody', {}, c.linhas.map(([r, ...v]) => el('tr', {}, el('th', { scope: 'row', text: r }), ...v.map((t) => el('td', { text: t }))))))),
      el('div', { slot: 'aviso-conectar', role: 'note' }, icone('lightbulb'), el('div', {}, el('strong', { text: 'Recomendação' }), el('p', { class: 'peq', text: c.recomendacao }))),
      el('div', { slot: 'integracao-acoes' }, btnGuia(/^WhatsApp Business Cloud API/, 'Como configurar a Meta'), btnGuia(/^Evolution API/, 'Como configurar a Evolution')));
  }
  /** Item 355: o resultado do último teste fica no cartão, com a hora. */
  function resultadoTeste(k) {
    const t = E.testeIntegracao?.[k];
    if (!t) return null;
    const st = t.estado === 'ok' ? 'assinado' : t.estado === 'erro' ? 'urgente' : 'pendente';
    const ic = t.estado === 'ok' ? 'circle-check' : t.estado === 'erro' ? 'triangle-exclamation-point' : 'clock';
    const hora = t.em ? new Date(t.em).toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' }) : '';
    return el('div', { slot: 'integracao-teste', role: 'status' }, selo(t.estado === 'ok' ? 'Online' : t.estado === 'erro' ? 'Falha' : t.estado === 'testando' ? 'Testando…' : 'Atenção', st, ic),
      el('span', { class: 'peq suave', text: `${t.texto}${hora ? ` · testado às ${hora}` : ''}` }));
  }
  /**
   * Item 321 (LíderHub: [Conectar] abre painel lateral com o passo a passo, os campos e [Testar]): o painel do serviço,
   * com o que ele faz, os passos do guia, as chaves dele (nome legível e se está preenchida), testar e o guia completo.
   */
  function painelServico(sv) {
    const d = el('dialog', { slot: 'painel-ajuste', 'data-servico': sv.id, 'aria-labelledby': 'servico-t' });
    const fechar = () => d.close();
    const apis = sv.re && E.chaves ? (E.chaves.apis || []).filter((a) => sv.re.test(a.api)) : [];
    const guia = apis.find((a) => a.guia);
    const pode = MODO_API && SESSAO?.papel === 'advogada' && E.chaves?.local;
    const corpo = el('div', { slot: 'painel-ajuste-corpo' });
    const desenhar = () => corpo.replaceChildren(...[
      el('p', { class: 'suave', text: sv.frase }),
      el('div', { class: 'linha', style: 'gap:8px' }, selo(sv.estado[0], sv.estado[1])),
      guia?.guia?.passos?.length ? el('section', { slot: 'servico-bloco' }, el('h3', { text: 'Passo a passo' }), el('ol', { slot: 'guia-passos' }, guia.guia.passos.map((t) => el('li', { text: t })))) : null,
      apis.some((a) => a.variaveis.length) ? el('section', { slot: 'servico-bloco' }, el('h3', { text: 'Chaves' }),
        el('ul', { slot: 'servico-chaves' }, apis.flatMap((a) => a.variaveis).map((v) => el('li', { title: v.nome },
          icone(v.preenchida ? 'circle-check' : 'key-round'), el('span', { text: nomeChave(v.nome) }),
          selo(v.origem === 'ambiente' ? 'no ambiente' : v.preenchida ? 'preenchida' : 'vazia', v.preenchida ? 'assinado' : null),
          pode ? el('button', { type: 'button', slot: 'button', 'data-variante': 'fantasma', 'data-tamanho': 'p', on: { click: () => { fechar(); definirChave(v); } } }, v.preenchida ? 'Trocar' : 'Gravar') : null))),
        !pode && MODO_API ? el('p', { class: 'peq suave' }, icone('lock'), SESSAO?.papel !== 'advogada' ? ' Só a advogada grava chaves.' : ' Só no próprio computador do escritório (localhost).') : null) : null,
      sv.testar || sv.chaveTeste ? el('section', { slot: 'servico-bloco' }, el('h3', { text: 'Conexão' }), resultadoTeste(sv.chaveTeste) || el('p', { class: 'peq suave', text: 'Ainda não testada nesta sessão.' })) : null,
      sv.extra?.length ? el('div', { slot: 'integracao-acoes' }, ...sv.extra) : null,
      sv.cmd && podeVerComandos() ? el('div', { slot: 'settings-row-comando', 'data-sempre': '', class: 'so-largo' }, el('code', { text: sv.cmd }),
        el('button', { type: 'button', 'aria-label': `Copiar o comando: ${sv.cmd}`, title: 'Copiar o comando', on: { click: () => copiar(sv.cmd, CMD_COPIADO) } }, icone('copy'))) : null].filter(Boolean));
    desenhar();
    d.append(el('div', { slot: 'painel-ajuste-form' },
      el('header', { slot: 'painel-ajuste-cab' }, el('div', { class: 'linha', style: 'gap:10px' }, el('span', { slot: 'report-stat-icone' }, icone(sv.ic)),
        el('h2', { id: 'servico-t', text: sv.estado[1] === 'assinado' ? sv.nome : `Conectar ${sv.nome}` })),
        el('button', { type: 'button', slot: 'lia-icone', 'aria-label': 'Fechar', title: 'Fechar', on: { click: fechar } }, icone('x'))),
      corpo,
      el('footer', { slot: 'painel-ajuste-pe' },
        guia ? el('button', { type: 'button', slot: 'button', 'data-variante': 'fantasma', on: { click: () => abrirGuiaApi(guia) } }, icone('book-open-text'), sv.rotuloGuia || 'Como configurar') : null,
        el('span', { class: 'espaco' }),
        MODO_API && sv.testar ? botao('Testar conexão', { variante: 'contorno', escrita: true, advogada: true, icone: 'plug-zap', on: { click: async () => { await sv.testar(); desenhar(); } } }) : null,
        el('button', { type: 'button', slot: 'button', 'data-variante': 'primario', on: { click: fechar } }, 'Fechar'))));
    d.addEventListener('close', () => d.remove());
    document.body.append(d); d.showModal();
  }
  /**
   * Integrações (itens 317 a 322 e 355, 0.143.0; LíderHub: Configurações › Integrações): abas Serviços e Chaves, busca,
   * grade de 2 colunas e cartões curtos (ícone, nome, frase, selo e um botão). O resto mora no painel [Conectar].
   */
  function telaConfigIntegracoes() {
    const c = D.config || {};
    const aba = /[?&]aba=chaves\b/.test(location.hash) ? 'chaves' : 'servicos';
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
      return !vs.length ? ['Fora do painel', null] : faltam ? [`Falta${faltam > 1 ? 'm' : ''} ${faltam} chave${faltam > 1 ? 's' : ''}`, 'pendente'] : ['Conectado', 'assinado'];
    };
    const teste = (tipo, canal = '') => ({ chaveTeste: canal ? `${tipo}:${canal}` : tipo, testar: () => testarConexaoPainel(tipo, canal) });
    const servicos = [
      { id: 'datajud', grupo: 'Jurídico', ic: 'scale', nome: 'DataJud (CNJ)', frase: 'Capa e movimentos dos processos, só leitura.', estado: c.datajud_chave_propria ? ['Chave própria', 'assinado'] : ['Chave pública do CNJ', 'assinado'], cmd: 'adv processo --numero <CNJ>', re: /^DataJud/, ...teste('datajud') },
      { id: 'djen', grupo: 'Jurídico', ic: 'scroll-text', nome: 'DJEN (Diário de Justiça)', frase: 'Intimações lidas pela vigia, sem chave.', estado: D.intimacoes?.ultima_leitura ? ['Lendo', 'assinado'] : ['Sem leitura ainda', 'pendente'], cmd: 'adv vigia intimacoes', extra: [botaoRodarRotina('intimacoes', false)] },
      { id: 'zapsign', grupo: 'Assinaturas e documentos', ic: 'signature', nome: 'ZapSign', frase: 'Assinatura do pacote aprovado; começa no modo de teste.', estado: pelasChaves(/ZapSign/), cmd: 'adv assinatura status --caso casos/<id>', re: /^ZapSign/, ...teste('zapsign') },
      { id: 'google', grupo: 'Agendamento', ic: 'calendar-days', nome: 'Google Agenda', frase: 'Só compromissos do escritório, evento privado, nunca apaga.', estado: pelasChaves(/Google Agenda/), cmd: 'adv agenda google testar', re: /^Google Agenda/, ...teste('google'),
        extra: [MODO_API && googleOk ? botao('Prévia e envio…', { variante: 'contorno', icone: 'calendar-days', on: { click: () => { document.querySelector('dialog[data-servico]')?.close(); ir('prazos/agenda'); setTimeout(() => previaGoogle(), 80); } } }) : null].filter(Boolean) },
      { id: 'anthropic', grupo: 'IA do painel e avisos', ic: 'sparkles', nome: 'Claude (Lia e especialistas)',
        frase: EXECUTOR?.ligado ? `Executor ativo (${EXECUTOR.modo === 'anthropic-api' ? 'API Messages nativa' : 'Claude CLI'}).` : 'A Lia e os especialistas usam a API do Claude. O executor liga junto com o painel no computador do escritório.',
        estado: temVar('ANTHROPIC_API_KEY') ? [EXECUTOR?.ligado ? 'Pronta e ativa' : 'Conectado', 'assinado'] : ['Sem chave', 'pendente'], re: /^API do Claude|Anthropic/, ...teste('anthropic') },
      { id: 'webhooks', grupo: 'IA do painel e avisos', ic: 'globe', nome: 'Avisos recebidos (WhatsApp e ZapSign)',
        frase: [temVar('WHATSAPP_APP_SECRET') ? 'Meta conferida' : null, temVar('EVOLUTION_WEBHOOK_TOKEN') ? 'Evolution conferida' : null, temVar('ZAPSIGN_WEBHOOK_SEGREDO') ? 'ZapSign conferido' : null].filter(Boolean).join(' · ') || 'Os segredos que conferem que o aviso veio mesmo do WhatsApp ou do ZapSign.',
        estado: (temVar('ZAPSIGN_WEBHOOK_SEGREDO') || temVar('WHATSAPP_APP_SECRET') || temVar('EVOLUTION_WEBHOOK_TOKEN')) ? ['Assinatura ativa', 'assinado'] : ['Sem segredo', 'pendente'],
        cmd: '/webhook (Meta) · /webhook/evolution · /zapsign', ...teste('lia') },
      ...cartoesDosCanais(temVar).map((x) => ({ ...x, grupo: 'Comunicação (WhatsApp)' })),
    ];
    const q = (E.buscaIntegracao || '').trim().toLowerCase();
    const achados = servicos.filter((x) => !q || `${x.nome} ${x.frase} ${x.grupo}`.toLowerCase().includes(q));
    // Auditoria visual (07/12/2026): um só botão azul na tela, no primeiro serviço que falta conectar; os outros
    // "Conectar" ficam com contorno (antes eram 5 azuis lado a lado). O selo do cartão diz o que falta.
    const primeiroAConectar = achados.find((x) => x.estado[1] !== 'assinado')?.id;
    const cartao = (x) => {
      const ok = x.estado[1] === 'assinado';
      return el('div', { slot: 'integracao-cartao', 'data-servico': x.id },
        el('div', { slot: 'integracao-topo' }, el('span', { slot: 'report-stat-icone' }, icone(x.ic)), el('strong', { text: x.nome }), selo(x.estado[0], x.estado[1])),
        el('p', { slot: 'integracao-desc', class: 'peq suave', text: x.frase }),
        resultadoTeste(x.chaveTeste),
        el('div', { slot: 'integracao-acoes' }, el('button', { type: 'button', slot: 'button', 'data-variante': !ok && x.id === primeiroAConectar ? 'primario' : 'contorno', 'aria-haspopup': 'dialog', 'aria-label': `${ok ? 'Gerenciar' : 'Conectar'} ${x.nome}`,
          on: { click: () => painelServico(x) } }, icone(ok ? 'settings' : 'plug-zap'), ok ? 'Gerenciar' : 'Conectar')));
    };
    // A mesma conta do selo na coluna de Ajustes (item 354): serviços em uso com chave obrigatória faltando.
    const faltando = pendenciaAjuste('integracoes').n || 0;
    const abas = el('div', { slot: 'tabs', role: 'tablist', 'aria-label': 'Integrações', style: 'border:0;padding:0;background:none;position:static' },
      [['servicos', 'Serviços', faltando], ['chaves', 'Chaves', 0]].map(([v, t, n]) => el('button', { type: 'button', role: 'tab', 'aria-selected': String(aba === v),
        on: { click: () => { location.hash = `#/config/integracoes${v === 'servicos' ? '' : '?aba=chaves'}`; } } }, t, n ? [' ', contagem(n)] : null)));
    const busca = el('label', { slot: 'conversation-busca', style: 'margin:0;flex:1;max-width:320px' }, icone('search'), el('input', { type: 'search', placeholder: 'Buscar serviço', 'aria-label': 'Buscar serviço', value: E.buscaIntegracao || '',
      on: { input: (e) => { E.buscaIntegracao = e.target.value; const pos = e.target.selectionStart; conteudo(rota()); const n = document.querySelector('[aria-label="Buscar serviço"]'); n?.focus(); n?.setSelectionRange(pos, pos); } } }));
    const grupos = [...new Set(achados.map((x) => x.grupo))];
    const conteudoAba = aba === 'chaves' ? [secaoChaves()] : [
      ...(MODO_API ? [secaoClaude()] : []),
      el('div', { slot: 'settings-filtros' }, busca, E.chaves?.canais_whatsapp ? el('span', { style: 'margin-left:auto' }, botao('WhatsApp: oficial ou não oficial?', { variante: 'fantasma', icone: 'scale', on: { click: () => abrirCanaisWhatsApp() } })) : null),
      ...(grupos.length ? grupos.map((g) => secaoAjuste(g, null, el('div', { slot: 'integracoes-grade' }, ...achados.filter((x) => x.grupo === g).map(cartao))))
        : [vazio('Nenhum serviço com esse nome.', botao('Limpar a busca', { on: { click: () => { E.buscaIntegracao = ''; conteudo(rota()); } } }))])];
    return paginaAjuste('Integrações e chaves', 'Conexões do ADV com serviços de fora. O painel nunca mostra o valor de uma chave: mostra se está preenchida, testa a conexão e pareia o WhatsApp.',
      abas, ...conteudoAba);
  }
  /**
   * Provedor do WhatsApp: o servidor diz qual (regra única de lib/atendimento/provedor.mjs, `adv chaves --situacao`).
   * Sem essa resposta (protótipo), a mesma regra pelas chaves preenchidas; WHATSAPP_PROVEDOR fica de fora (o painel não lê valor).
   */
  function provedorWhatsApp(tem) {
    if (E.chaves?.provedor_whatsapp) return E.chaves.provedor_whatsapp;
    return !tem('WHATSAPP_TOKEN') && !tem('WHATSAPP_PHONE_NUMBER_ID') && (tem('EVOLUTION_API_URL') || tem('EVOLUTION_API_KEY') || tem('EVOLUTION_INSTANCE')) ? 'evolution' : 'meta';
  }
  /** Os números de WhatsApp do escritório como serviços (um cartão por canal; sem canal, o do serviço). */
  function cartoesDosCanais(temVar) {
    const canais = (E.chaves?.canais_do_escritorio || []).filter((c) => !c.implicito);
    if (!canais.length) return [cartaoWhatsApp(temVar)];
    return canais.map((c) => {
      const evo = c.provedor === 'evolution';
      const cred = (evo ? ['EVOLUTION_API_URL', 'EVOLUTION_API_KEY'] : ['WHATSAPP_TOKEN', 'WHATSAPP_APP_SECRET', 'WHATSAPP_VERIFY_TOKEN']).every(temVar);
      const tipo = evo ? 'evolution' : 'lia';
      const t = E.testeIntegracao?.[`${tipo}:${c.id}`];
      const estado = !cred ? ['Faltam chaves', 'pendente']
        : t?.estado === 'erro' ? ['Fora do ar', 'urgente']
          : evo && t ? (t.conectado ? ['Conectado', 'assinado'] : ['QR Code pendente', 'pendente'])
            : t?.estado === 'ok' ? ['No ar', 'assinado'] : ['Não testado', null];
      return { id: `canal-${c.id}`, ic: c.funcao === 'marketing' ? 'megaphone' : 'message-circle', nome: c.nome || `WhatsApp ${c.id}`,
        frase: `${PAPEL_CANAL[c.funcao] || c.funcao}. ${evo ? 'Não oficial (Evolution, QR Code)' : 'Oficial (API da Meta)'}${c.numero ? ` · ${c.numero}` : ''}.`,
        estado, cmd: 'adv whatsapp canais', re: evo ? /^Evolution API/ : /^WhatsApp Business Cloud API/, rotuloGuia: evo ? 'Como configurar a Evolution' : 'Como configurar a Meta',
        ...(cred ? { chaveTeste: `${tipo}:${c.id}`, testar: () => testarConexaoPainel(tipo, c.id) } : {}),
        extra: [MODO_API && evo && cred ? botao('Conectar (QR Code)', { variante: 'primario', escrita: true, advogada: true, icone: 'smartphone', on: { click: () => abrirQrEvolutionModal(c.id) } }) : null].filter(Boolean) };
    });
  }
  function cartaoWhatsApp(tem) {
    const base = { id: 'whatsapp', ic: 'message-circle', nome: 'WhatsApp (serviço do escritório)', frase: 'Responde a quem escreveu; a equipe envia pelo painel, em conversa assumida, pelo serviço.' };
    if (!D.atendimento) return { ...base, estado: ['Sem configuração', 'pendente'], cmd: 'adv whatsapp config' };
    if (!E.chaves) return { ...base, frase: `${base.frase} As chaves do serviço são conferidas no servidor.`, estado: ['Chaves não conferidas', 'pendente'], cmd: 'adv chaves --situacao' };
    const usaEvo = provedorWhatsApp(tem) === 'evolution';
    const evoCred = ['EVOLUTION_API_URL', 'EVOLUTION_API_KEY', 'EVOLUTION_INSTANCE'].every(tem);
    const qual = usaEvo ? 'Evolution API' : 'Meta Cloud API';
    const faltam = (usaEvo ? CHAVES_EVOLUTION : CHAVES_WHATSAPP).filter((n) => !tem(n));
    return { ...base, frase: `${base.frase} Provedor: ${qual}.`, re: usaEvo ? /^Evolution API/ : /^WhatsApp Business Cloud API/, rotuloGuia: usaEvo ? 'Como configurar a Evolution' : 'Como configurar a Meta',
      estado: faltam.length ? [`Falta${faltam.length > 1 ? 'm' : ''} ${faltam.length} chave${faltam.length > 1 ? 's' : ''}`, 'pendente'] : ['Conectado', 'assinado'],
      cmd: faltam.length ? 'adv chaves --situacao' : 'adv servidor estado',
      ...(evoCred ? { chaveTeste: 'evolution', testar: () => testarConexaoPainel('evolution') } : {}),
      extra: [MODO_API && usaEvo && evoCred ? botao('Conectar WhatsApp (QR Code)', { variante: 'primario', escrita: true, advogada: true, icone: 'smartphone', on: { click: () => abrirQrEvolutionModal() } }) : null].filter(Boolean) };
  }
  /** Gravar ou trocar uma chave (só a advogada, só no próprio computador do escritório). */
  function definirChave(v) {
    const inp = el('input', { type: 'password', autocomplete: 'off', spellcheck: 'false', autocapitalize: 'none', maxlength: 4096, required: !v.preenchida || null, 'data-rotulo': v.nome, placeholder: v.preenchida ? 'Cole a nova chave (vazio apaga)' : 'Cole a chave', 'aria-label': `Valor de ${nomeChave(v.nome)}` });
    if (!v.preenchida) inp.addEventListener('input', () => inp.setCustomValidity(inp.value.trim() ? '' : 'Cole o valor da chave'));
    dialogo({
      titulo: `${v.preenchida ? 'Trocar' : 'Gravar'}: ${nomeChave(v.nome)}`,
      descricao: 'Vai direto para o arquivo das chaves (permissão 600), fora do painel e do backup. O painel nunca mostra a chave de volta. O serviço do WhatsApp lê o arquivo ao iniciar: reinicie-o depois no computador do escritório.',
      campos: [el('p', { class: 'peq suave' }, 'Nome técnico: ', el('code', { text: v.nome })), campo('Chave', inp), el('p', { class: 'peq suave', text: 'Não cole a chave em chat, e-mail ou documento.' })],
      confirmar: 'Gravar', perigo: false,
      comando: () => `adv chaves --definir ${v.nome} (valor pela entrada padrão)`,
      pedido: () => ({ acao: 'chave', nome: v.nome, valor: inp.value }),
    });
    setTimeout(() => inp.focus());
    document.querySelector('dialog[data-slot="dialog"]')?.addEventListener('close', () => { inp.value = ''; E.chaves = null; });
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
    const visivel = (a) => a.situacao !== 'catálogo' || a.variaveis.some((v) => v.preenchida);
    const escondidas = k.apis.filter((a) => !visivel(a));
    const linhaApi = (a) => el('div', { slot: 'settings-row', 'data-chave-linha': true, 'data-api-nome': a.api },
        el('div', { slot: 'settings-row-rotulo' }, icone(a.variaveis.every((v) => v.preenchida) ? 'circle-check' : 'key-round'), a.api),
        el('div', { slot: 'settings-row-valor' }, el('div', { slot: 'chaves-lista' }, a.variaveis.map((v) => el('span', { slot: 'chave-item', 'data-preenchida': v.preenchida || null },
          el('span', { title: v.nome, text: nomeChave(v.nome) }), v.origem === 'ambiente' ? el('span', { title: 'Definida no ambiente do computador: vale antes do arquivo das chaves.' }, selo('no ambiente', 'assinado')) : selo(v.preenchida ? 'preenchida' : 'vazia', v.preenchida ? 'assinado' : null),
          pode ? el('button', { type: 'button', slot: 'coluna-menu', 'aria-label': `${v.preenchida ? 'Trocar' : 'Gravar'} ${nomeChave(v.nome)}`, title: v.preenchida ? 'Trocar' : 'Gravar', on: { click: () => definirChave(v) } }, icone('pencil')) : null)))),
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
      // Item 339 (LíderHub: [Copiar] com texto e "Copiado" por 2 s).
      const copiarBtn = el('button', { type: 'button', slot: 'button', 'data-variante': 'contorno', 'data-tamanho': 'p', 'aria-label': `Copiar o pedido de ${t}`,
        on: { click: (e) => { const b = e.currentTarget; copiar(p, 'Pedido copiado.'); b.replaceChildren(icone('check'), 'Copiado'); b.dataset.copiado = ''; clearTimeout(b._t);
          b._t = setTimeout(() => { b.replaceChildren(icone('copy'), 'Copiar pedido'); delete b.dataset.copiado; }, 2000); } } }, icone('copy'), 'Copiar pedido');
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
