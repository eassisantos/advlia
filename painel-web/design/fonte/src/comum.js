(() => {
  'use strict';
  // Protótipo: dados fictícios. Texto de conversa entra só por textContent (mensagem de cliente é dado hostil).
  const C = window.CONCEITO || {};
  const $ = (s, r = document) => r.querySelector(s);
  const $$ = (s, r = document) => Array.from(r.querySelectorAll(s));
  const NS = 'http://www.w3.org/2000/svg';
  function icone(nome, cls) {
    const s = document.createElementNS(NS, 'svg');
    s.setAttribute('class', 'ic' + (cls ? ' ' + cls : ''));
    s.setAttribute('aria-hidden', 'true');
    s.setAttribute('focusable', 'false');
    const u = document.createElementNS(NS, 'use');
    u.setAttribute('href', '#i-' + nome);
    s.appendChild(u);
    return s;
  }
  function el(tag, cls, texto) {
    const e = document.createElement(tag);
    if (cls) e.className = cls;
    if (texto != null) e.textContent = texto;
    return e;
  }

  const ESTADOS = {
    urgente: { rotulo: 'Urgente: precisa de pessoa', curto: 'Urgente', icone: 'triangle-exclamation-point' },
    aprovacao: { rotulo: 'Aguarda sua aprovação', curto: 'Aprovar', icone: 'file-pen-line' },
    documentos: { rotulo: 'Documentos novos', curto: 'Documentos', icone: 'file-plus' },
    triagem: { rotulo: 'Triagem com o assistente', curto: 'Triagem', icone: 'message-circle' },
    respondido: { rotulo: 'Respondido pelo assistente', curto: 'Respondido', icone: 'check' },
  };

  const FILA = [
    { id: 'rosa', nome: 'Rosa Helena (fictício)', caso: 'Aposentadoria por idade · benefício ativo', tempo: 'há 12 min', estado: 'urgente',
      resumo: 'Carta do INSS fala em corte do benefício no dia 5',
      msgs: [
        { de: 'cliente', hora: '09:02', texto: 'Bom dia. Chegou uma carta do INSS dizendo que meu benefício vai ser cortado dia 5. O que eu faço?' },
        { de: 'assistente', hora: '09:02', texto: 'Bom dia, Rosa. Recebi sua mensagem. Pode mandar uma foto da carta, frente e verso?' },
        { de: 'cliente', hora: '09:05', texto: '[Enviou 2 fotos: carta do INSS, frente e verso]' },
        { de: 'assistente', hora: '09:06', texto: 'Obrigado. Como a carta fala de prazo, vou passar agora para a equipe do escritório.' },
        { de: 'sistema', hora: '09:06', texto: 'Encaminhada para uma pessoa: o cliente citou um prazo (dia 5).' },
      ] },
    { id: 'jose', nome: 'José Ribamar (fictício)', caso: 'Auxílio por incapacidade · contratação', tempo: 'há 25 min', estado: 'aprovacao',
      resumo: 'Aceitou a proposta; pacote de contratação espera sua aprovação',
      msgs: [
        { de: 'cliente', hora: '08:31', texto: 'Li a proposta e está tudo certo. Pode mandar o contrato.' },
        { de: 'assistente', hora: '08:32', texto: 'Ótimo, José. A advogada confere o contrato e as procurações, e enviamos em seguida para assinatura digital.' },
        { de: 'sistema', hora: '08:32', texto: 'Pacote de contratação montado. Aguarda aprovação da advogada.' },
      ] },
    { id: 'antonio', nome: 'Antônio Carlos (fictício)', caso: 'Aposentadoria especial · documentação', tempo: 'há 40 min', estado: 'documentos',
      resumo: 'Enviou CNIS e comprovante de residência',
      msgs: [
        { de: 'cliente', hora: '08:10', texto: 'Mandei o CNIS e a conta de luz. O PPP a empresa ainda não entregou.' },
        { de: 'assistente', hora: '08:11', texto: 'Recebidos, Antônio. Falta o PPP e as páginas de contrato da carteira de trabalho. Avisaremos o que fazer se a empresa demorar.' },
      ] },
    { id: 'novo', nome: 'Contato novo (fictício)', caso: 'Sem caso aberto', tempo: 'há 1 h', estado: 'triagem',
      resumo: 'Quer saber se tem direito a aposentadoria',
      msgs: [
        { de: 'cliente', hora: '07:48', texto: 'Olá, trabalhei 28 anos registrado. Já posso me aposentar?' },
        { de: 'assistente', hora: '07:48', texto: 'Olá! Para responder com segurança, preciso de algumas informações. Qual a sua data de nascimento?' },
      ] },
    { id: 'lucia', nome: 'Lúcia Fernandes (fictício)', caso: 'BPC ao idoso · requerimento no INSS', tempo: 'ontem, 18:20', estado: 'respondido',
      resumo: 'Perguntou pelo andamento; rascunho de resposta nas sugestões',
      msgs: [
        { de: 'cliente', hora: '18:20', texto: 'Boa tarde. Tem alguma novidade do meu pedido?' },
        { de: 'assistente', hora: '18:21', texto: 'Boa tarde, Lúcia. Vou confirmar com a advogada e respondo amanhã cedo.' },
      ] },
  ];
  const AUTORES = { assistente: 'Assistente do escritório', equipe: 'Equipe', sistema: 'Registro do sistema' };

  function avisar(texto) {
    const aviso = $('dialog[open] [role="status"]') || $('#aviso');
    if (!aviso) return;
    aviso.textContent = '';
    window.clearTimeout(avisar.t);
    window.setTimeout(() => { aviso.textContent = texto; }, 30);
    avisar.t = window.setTimeout(() => { aviso.textContent = ''; }, 9000);
  }

  // ---------- Fila e conversa ----------
  let atual = null;
  function seloDe(estado) {
    const e = ESTADOS[estado];
    const s = el('span', 'selo selo-' + estado);
    s.appendChild(icone(e.icone, 'ic-p'));
    s.appendChild(el('span', null, C.seloCurto ? e.curto : e.rotulo));
    return s;
  }
  function desenharFila() {
    const lista = $('#fila');
    if (!lista) return;
    lista.textContent = '';
    for (const item of FILA) {
      const li = el('li', 'fila-li' + (item.estado === 'urgente' ? ' eh-urgente' : ''));
      const b = el('button', 'fila-item estado-' + item.estado);
      b.type = 'button';
      b.dataset.id = item.id;
      b.setAttribute('aria-pressed', 'false');
      const topo = el('span', 'fila-topo');
      topo.appendChild(el('span', 'fila-nome', item.nome));
      topo.appendChild(el('span', 'fila-tempo', item.tempo));
      b.appendChild(topo);
      b.appendChild(el('span', 'fila-resumo', item.resumo));
      b.appendChild(seloDe(item.estado));
      b.addEventListener('click', () => abrir(item.id, true));
      li.appendChild(b);
      lista.appendChild(li);
    }
  }
  function abrir(id, peloUsuario) {
    const item = FILA.find((f) => f.id === id);
    if (!item) return;
    atual = item;
    $$('#fila .fila-item').forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.id === id)));
    const t = $('#conversa-nome'); if (t) t.textContent = item.nome;
    const caso = $('#conversa-caso'); if (caso) caso.textContent = item.caso;
    const est = $('#conversa-estado');
    if (est) { est.textContent = ''; est.appendChild(seloDe(item.estado)); }
    const ol = $('#conversa');
    if (ol) {
      ol.textContent = '';
      for (const m of item.msgs) {
        const li = el('li', 'msg msg-' + m.de);
        const autor = m.de === 'cliente' ? item.nome : AUTORES[m.de];
        li.appendChild(el('p', 'msg-autor', autor + ' · ' + m.hora));
        li.appendChild(el('p', 'msg-texto', m.texto));
        ol.appendChild(li);
      }
    }
    const assumir = $('#btn-assumir');
    if (assumir) assumir.hidden = item.estado === 'respondido';
    if (peloUsuario && typeof C.aoAbrirConversa === 'function') C.aoAbrirConversa(item);
  }
  const bAssumir = $('#btn-assumir');
  if (bAssumir) bAssumir.addEventListener('click', () => avisar(`Você assumiu a conversa com ${atual ? atual.nome : 'o cliente'}. O assistente para de responder; continue pelo WhatsApp do escritório.`));
  const bDevolver = $('#btn-devolver');
  if (bDevolver) bDevolver.addEventListener('click', () => avisar(`Conversa com ${atual ? atual.nome : 'o cliente'} devolvida ao assistente (protótipo).`));

  // ---------- Aprovação do pacote ----------
  const bAprovar = $('#btn-aprovar-pacote');
  const caixa = $('#confirmar-pacote');
  if (bAprovar && caixa) {
    bAprovar.addEventListener('click', () => {
      caixa.hidden = false;
      bAprovar.setAttribute('aria-expanded', 'true');
      const foco = $('#confirmar-titulo'); if (foco) foco.focus();
    });
    $('#btn-cancelar-pacote').addEventListener('click', () => {
      caixa.hidden = true; bAprovar.setAttribute('aria-expanded', 'false'); bAprovar.focus();
    });
    $('#btn-confirmar-pacote').addEventListener('click', () => {
      caixa.hidden = true;
      $$('[data-acoes-pacote]').forEach((n) => { n.hidden = true; });
      const est = $('#estado-pacote');
      if (est) { est.hidden = false; est.focus(); }
      avisar('Pacote aprovado (protótipo). Liberado para envio ao cliente com o hash conferido.');
    });
  }
  $$('[data-ajuste]').forEach((b) => b.addEventListener('click', () => avisar('Pedido de ajuste registrado. O pacote volta para revisão e nada é enviado (protótipo).')));
  $$('[data-proposta]').forEach((b) => b.addEventListener('click', () => avisar('No painel real, abre o texto exato da proposta e o hash para aprovar (protótipo).')));
  $$('[data-copiar]').forEach((b) => b.addEventListener('click', async () => {
    const valor = b.getAttribute('data-copiar');
    try { await navigator.clipboard.writeText(valor); avisar('Hash copiado.'); }
    catch { avisar('Não foi possível copiar aqui. Selecione o hash e copie.'); }
  }));

  // ---------- Sugestões do Claude ----------
  $$('[data-sug]').forEach((b) => b.addEventListener('click', () => {
    const cartao = b.closest('.sugestao');
    const acao = b.getAttribute('data-sug');
    const titulo = cartao ? (cartao.querySelector('.sug-titulo') || {}).textContent : '';
    if (acao === 'editar') { avisar('No painel real, o rascunho abre para edição antes de aprovar (protótipo).'); return; }
    const final = acao === 'aprovar' ? 'Aprovado por você. Entra na fila de envio (protótipo).' : 'Descartado. Nada foi enviado.';
    const acoes = cartao && cartao.querySelector('.sug-acoes');
    if (acoes) {
      const p = el('p', 'sug-final ' + (acao === 'aprovar' ? 'ok-txt' : 'suave-txt'));
      p.setAttribute('tabindex', '-1');
      p.appendChild(icone(acao === 'aprovar' ? 'check' : 'x', 'ic-p'));
      p.appendChild(el('span', null, final));
      acoes.replaceWith(p);
      p.focus();
    }
    avisar((titulo ? titulo + ': ' : '') + final);
  }));

  // ---------- Alertas sonoros (Web Audio, sem arquivo) ----------
  const SOM = Object.assign({ timbre: 'sine', decaimento: 1, volume: 0.3, transpor: 1 }, C.som || {});
  const SONS = {
    ativar: [[880, 0, 0.22, 0.5], [1175, 0.12, 0.3, 0.45]],
    prazo: [[659, 0, 0.35, 0.9], [440, 0.3, 0.55, 0.9]],
    pessoa: [[784, 0, 0.25, 0.8], [988, 0.17, 0.25, 0.8], [1175, 0.34, 0.45, 0.8]],
    assinado: [[523, 0, 0.55, 0.5], [659, 0.07, 0.55, 0.5], [784, 0.14, 0.7, 0.5]],
    documento: [[1319, 0, 0.16, 0.4]],
  };
  let ctx = null;
  function garantirAudio() {
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return null;
    if (!ctx) ctx = new AC();
    if (ctx.state === 'suspended') ctx.resume();
    return ctx;
  }
  function tocar(nome) {
    const a = garantirAudio();
    if (!a) { avisar('Este navegador não toca sons gerados.'); return; }
    const t0 = a.currentTime + 0.02;
    for (const [freq, ini, dur, vol] of SONS[nome]) {
      const o = a.createOscillator();
      const g = a.createGain();
      o.type = SOM.timbre;
      o.frequency.value = freq * SOM.transpor;
      const fim = t0 + ini + dur * SOM.decaimento;
      g.gain.setValueAtTime(0.0001, t0 + ini);
      g.gain.exponentialRampToValueAtTime(Math.max(0.001, vol * SOM.volume), t0 + ini + 0.012);
      g.gain.exponentialRampToValueAtTime(0.0001, fim);
      o.connect(g); g.connect(a.destination);
      o.start(t0 + ini); o.stop(fim + 0.05);
    }
  }
  let ligados = false;
  function marcarAlertas() {
    $$('[data-alertas]').forEach((b) => {
      const r = b.querySelector('.rotulo');
      if (r) r.textContent = ligados ? (b.dataset.rotuloLigado || 'Desativar alertas') : (b.dataset.rotuloDesligado || 'Ativar alertas');
      const ic = b.querySelector('use');
      if (ic) ic.setAttribute('href', ligados ? '#i-bell-ring' : '#i-bell');
    });
    $$('[data-estado-alertas]').forEach((n) => { n.textContent = ligados ? 'Alertas sonoros ligados' : 'Alertas sonoros desligados'; });
    document.documentElement.classList.toggle('alertas-ligados', ligados);
  }
  $$('[data-alertas]').forEach((b) => b.addEventListener('click', () => {
    ligados = !ligados;
    if (ligados) tocar('ativar');
    marcarAlertas();
    avisar(ligados ? 'Alertas sonoros ligados. Use “Ouvir” para conhecer o som de cada aviso.' : 'Alertas sonoros desligados.');
  }));
  $$('[data-som]').forEach((b) => b.addEventListener('click', () => tocar(b.getAttribute('data-som'))));

  // ---------- Tema ----------
  const raiz = document.documentElement;
  const escuroSistema = window.matchMedia ? window.matchMedia('(prefers-color-scheme: dark)') : null;
  function temaAtual() { return raiz.dataset.tema || (escuroSistema && escuroSistema.matches ? 'escuro' : 'claro'); }
  function marcarTema() {
    const escuro = temaAtual() === 'escuro';
    $$('[data-tema]').forEach((b) => {
      if (b === raiz) return;
      b.setAttribute('aria-pressed', String(escuro));
    });
  }
  $$('button[data-tema]').forEach((b) => b.addEventListener('click', () => {
    raiz.dataset.tema = temaAtual() === 'escuro' ? 'claro' : 'escuro';
    marcarTema();
  }));
  marcarTema();

  // ---------- Menu móvel ----------
  const bMenu = $('#btn-menu');
  const menu = bMenu ? document.getElementById(bMenu.getAttribute('aria-controls')) : null;
  if (bMenu && menu) {
    const fechar = (devolver) => {
      bMenu.setAttribute('aria-expanded', 'false'); menu.classList.remove('aberto');
      const r = bMenu.querySelector('.rotulo'); if (r) r.textContent = 'Menu';
      bMenu.setAttribute('aria-label', 'Abrir menu');
      if (devolver) bMenu.focus();
    };
    bMenu.addEventListener('click', () => {
      const abrirMenu = bMenu.getAttribute('aria-expanded') !== 'true';
      if (!abrirMenu) { fechar(false); return; }
      bMenu.setAttribute('aria-expanded', 'true'); menu.classList.add('aberto');
      bMenu.setAttribute('aria-label', 'Fechar menu');
      const p = menu.querySelector('a,button'); if (p) p.focus();
    });
    document.addEventListener('keydown', (e) => { if (e.key === 'Escape' && bMenu.getAttribute('aria-expanded') === 'true') fechar(true); });
    menu.addEventListener('click', (e) => { if (e.target.closest('a')) fechar(false); });
  }

  desenharFila();
  abrir(FILA[0].id, false);
  if (typeof C.depois === 'function') C.depois({ $, $$, icone, el, abrir, avisar, tocar });
})();
