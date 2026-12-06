(() => {
  'use strict';
  // Painel web do ADV. Dois modos com o mesmo código:
  //   protótipo (fase 0): window.ADV traz dados fictícios embutidos; os botões só mostram o comando; nada é gravado;
  //   servidor (fases 1 e 2): lê /api/painel, /api/conversa e /api/caso e grava por /api/acao (sempre um comando adv).
  // Texto de cliente é dado hostil: tudo entra por textContent, nunca como HTML.
  const MODO_API = !(window.ADV && window.ADV.dados);
  let D = MODO_API ? null : window.ADV.dados;
  let N = MODO_API ? null : window.ADV.nomes;
  let HOJE = D ? D.hoje : '';
  let SESSAO = null;
  let VERSAO = '';
  /** Executor da equipe no servidor (claude -p): { ligado, orcamento_usd, tempo_maximo_min, rodando, fila } ou null. */
  let EXECUTOR = null;
  const raiz = document.getElementById('app');
  const { NAO_NO_PAINEL, SO_ADVOGADA, SEMANA, SVG, curta, curtoHash, emDias, abrirPergunta, rotuloDoCampo, minuscula, comFalta, aspas, NOMES_CAMPOS, CAMPOS_DATA_TELA, CAMPOS_SIM_NAO, BEN_INFO, hhmm, STATUS_CONTA, semPrefixo, NOME_MODELO, NOME_ESFORCO, FERRAMENTAS, quandoFoi, DICA_VERSAO, tamanhoTexto, URL_ESTADO, codFiltros, decFiltros, SUBPAGINAS_CASOS, LARGURA_MIN, LARGURA_MAX, textoDoValor, operadorDoFiltro, valorDoFiltro, fraseDosFiltros, ICONES_VISAO, NOMES_ICONE, copiaFiltros, mesmosFiltros, AGREGADOS, reaisCurto, arrastarParaRolar, ABAS_RELATORIO, ATALHOS_PERIODO, somaDias, pct, reais, semNumero, CORES_PESSOA, FILTROS_WA, DIA_MS, desde, ICONE_PILULA, ABAS_REL_WA, NOTAS, quandoCurtoWA, MEDIDAS_TEMPO, TIPOS_EVENTO, LOTE_WA, isoLocal, comNotas, desdeDe, VARIAVEIS, EMOJIS, DEGRAUS_ASSISTENTE, MOTIVOS_HANDOFF, NOME_AGENTE_ARQ, quandoArq, tamanhoArq, iconeArq, rotuloJson, ABAS_CASO, METODOS_EQUIPE, NOMES_AGENTE, nomeAgente, AGENTES_EQUIPE, NOMES_METODO, NOMES_ESPECIALISTA, ORIGEM_PEDIDO, PEDIDO_CANCELADO, PEDIDO_FEITO, EST_EXEC, DICA_EXEC, DICA_HASH, usd, dataBR, ORIGEM_DOC, NOME_ITEM, STATUS_ZAPSIGN, TIPOS_LINHA, resumoValor, avisoDevido, FILTROS_PRAZO, DESCRICOES_TELA, PASSOS_DO_ESCRITORIO, QUEM_AGE, GLOSSARIO, CMD_COPIADO, comandoEscritorio, comandoAtendimento, DIAS_SEMANA, CAMPOS_CONTRATADO, CAMPOS_DADOS_ESC, PODE_PAPEL, SONS, diasSemana, AREAS_ROTEIRO, CHAVES_WHATSAPP, CHAVES_EVOLUTION, PAPEL_CANAL, PEDIDOS_MCP, ORIGEM_CURTA, FILTROS_EXEC, ORIGEM_MODELO, GRUPOS_MODELO, PALAVRAS_MODELO, nomeGrupoModelo, nomeModelo, PALAVRA_CAMPO, capitalizar, ASSINANTES, segsDoNo, mdDoNo, itensDaLista, blocosDaFolha, MARGENS_TIMBRADO, MARGEM_TIMBRADO_MAX, ROTULO_MARGEM, DICA_MARGEM, POSICOES_TIMBRADO, TAMANHOS_TIMBRADO, urlTimbrado, posicaoTimbrado, larguraTimbrado, folhaParaImprimir, DOCS_PACOTE, NOME_CAMPO_CONTRATO, GRUPOS_MSG, grupoMsg, nomeMsg, ONDE_ENTRA_MSG, AJUDA, ATALHOS, DESTINOS_G, LIA_DITADO_MAX_S, ID_CONTATO_LIA, tamanhoLia, iconeAnexo, LIA_MIN, LIA_MAX, LIA_PADRAO, segLia, plural, diaLocal, horaLia, grupoLia, PASSOS_MKT, SITUACOES_MKT, ICONES_TEMAS, reaisC, nAnuncio, urlMidia, resumoMkt, camposEd, novoEd, mudancasEd, sujoEd, ariaErro, ACEITA_MIDIA, FIM_EXECUCAO, ICONE_TAREFA, atualizarEquipe, ultimaDaTarefa, trecho, foraDaJanela, janelaModal } = AdvUtil;

  // ---------- utilidades ----------
  // MASCARA:INICIO
  /** Mascara dados sensíveis no texto da tela (LGPD; item 1 da revisão da página Conversas, 06/12/2026). Só troca o texto
   *  mostrado: não grava nada e não muda o que foi enviado. CPF (fica o final), telefone (fica o final), e-mail (fica a
   *  primeira letra e o domínio) e valor depois de "senha", "password", "pwd" ou "pin". Pode errar para mais: é
   *  preferível mascarar de menos a deixar passar. */
  function mascararDadosSensiveis(texto) {
    let t = String(texto ?? '');
    t = t.replace(/\b\d{3}\.?\d{3}\.?\d{3}-?(\d{2})\b/g, '***.***.***-$1');
    t = t.replace(/(\+?\d{2,3}\s?)?\(?\d{2}\)?\s?9?\d{4}[-\s]?\d{4}\b/g, (m) => '••••' + m.replace(/\D/g, '').slice(-4));
    t = t.replace(/\b([A-Za-z0-9._+-])[A-Za-z0-9._+-]*@([A-Za-z0-9-]+\.[A-Za-z0-9.-]+)/g, '$1•••@$2');
    t = t.replace(/\b(senha|password|pwd|pin)\b([^\n:=]{0,20}?)(\s*[:=]\s*|\s+(?:é|e)\s+)(\S+)/gi, (m, k, meio, sep) => `${k}${meio}${sep}••••`);
    return t;
  }
  /** Nó da bolha. Com a máscara ligada o servidor já manda o texto mascarado; se houver marca de máscara, "Mostrar dados"
   *  pede a conversa inteira sem máscara (um clique, só nesta tela; some ao atualizar o painel). */
  function textoDaMensagem(texto, contatoId) {
    const t = String(texto ?? '');
    if (!E.lgpdMascarar || !contatoId || !/\*\*\*|••••|•••@/.test(t)) return document.createTextNode(t);
    const botao = el('button', { type: 'button', class: 'peq', style: 'margin-left:6px;text-decoration:underline;background:none;border:0;color:inherit;cursor:pointer' }, 'Mostrar dados');
    botao.addEventListener('click', async () => {
      botao.disabled = true;
      try {
        // Primeiro o registro de quem revelou (LGPD); só depois a conversa sem máscara.
        await fazer(`adv whatsapp revelar --contato ${contatoId} --por "${D.usuario.nome}"`, { acao: 'whatsapp_revelar', contato: contatoId });
        REVELADOS.add(contatoId);
        const r = await api(urlConversa(contatoId));
        const c = contato(contatoId);
        if (c) c.mensagens = r.mensagens;
        conteudo(rota());
      } catch (e) { avisar(e.message, null, null, true); botao.disabled = false; }
    });
    return el('span', {}, t, botao);
  }
  // MASCARA:FIM
  /** Parâmetro que pede ao servidor o dado mascarado (interruptor ligado) ou inteiro (desligado). LGPD, 06/12/2026. */
  const parametroMascara = () => `mascara=${E.lgpdMascarar ? 1 : 0}`;
  /** Conversa revelada nesta tela ("Mostrar dados"): fica sem máscara até recarregar a página ou mudar o interruptor. */
  const REVELADOS = new Set();
  const urlConversa = (id) => `/api/conversa?contato=${encodeURIComponent(id)}&mascara=${E.lgpdMascarar && !REVELADOS.has(id) ? 1 : 0}`;

  function el(tag, attrs, ...filhos) {
    const e = document.createElement(tag);
    for (const [k, v] of Object.entries(attrs || {})) {
      if (v == null || v === false) continue;
      if (k === 'slot') e.dataset.slot = v;
      else if (k === 'class') e.className = v;
      else if (k === 'text') e.textContent = v;
      else if (k === 'on') for (const [ev, fn] of Object.entries(v)) e.addEventListener(ev, fn);
      else if (k.startsWith('data-') || k.startsWith('aria-') || ['href', 'type', 'role', 'id', 'title', 'tabindex', 'placeholder', 'value', 'name', 'for', 'min', 'rows', 'maxlength'].includes(k)) e.setAttribute(k, v === true ? '' : v);
      else e[k] = v;
    }
    for (const f of filhos.flat(Infinity)) if (f != null && f !== false) e.append(f instanceof Node ? f : document.createTextNode(String(f)));
    return e;
  }
  function icone(nome, cls) {
    const s = document.createElementNS(SVG, 'svg');
    s.setAttribute('class', 'ic' + (cls ? ' ' + cls : ''));
    s.setAttribute('aria-hidden', 'true');
    s.setAttribute('focusable', 'false');
    const u = document.createElementNS(SVG, 'use');
    u.setAttribute('href', '#i-' + nome);
    s.append(u);
    return s;
  }
  /**
   * Botão. `escrita: true` marca o que grava. No servidor, `naoNoPainel` (sem rota ainda) e `advogada` (papel) desligam o
   * botão com o motivo no título; no protótipo, tudo fica ligado e só mostra o comando.
   */
  /** Drawer do caso ampliado (ocupa a tela, menos o trilho): escolha da pessoa, guardada no navegador. */
  /** Coluna do menu da seção recolhida em faixa de ícones (pedido do dono, 04/12/2026); guardada neste navegador. */
  // Lia aberta em tela média (auditoria de UX, 05/12/2026): a coluna recolhe enquanto ela estiver aberta, sem gravar.
  let colunaPelaLia = false;
  const colunaRecolhida = () => { if (colunaPelaLia) return true; try { return localStorage.getItem('adv-coluna-recolhida') === '1'; } catch { return false; } };
  /** Recolhe ou abre a coluna sem redesenhar a tela (o conteúdo, o foco e a rolagem ficam). */
  function alternarColuna(v = !colunaRecolhida(), { gravar = true } = {}) {
    if (gravar) colunaPelaLia = false;
    if (gravar) try { localStorage.setItem('adv-coluna-recolhida', v ? '1' : '0'); } catch { /* sem armazenamento: vale até recarregar */ }
    const frame = document.querySelector('[data-slot="app-frame"]');
    if (!frame) return;
    frame.toggleAttribute('data-coluna-recolhida', v);
    for (const a of frame.querySelectorAll('[data-slot="section-item"]')) { if (v) a.title = a.dataset.nome || ''; else a.removeAttribute('title'); }
    const b = frame.querySelector('[data-slot="section-recolher"]');
    if (b) b.replaceWith(botaoRecolherColuna());
  }
  const botaoRecolherColuna = () => {
    const v = colunaRecolhida();
    return el('button', { type: 'button', slot: 'section-recolher', 'aria-expanded': String(!v), 'aria-label': v ? 'Abrir menu' : 'Recolher menu', title: `${v ? 'Abrir' : 'Recolher'} o menu ( [ )`, on: { click: () => alternarColuna() } },
      icone(v ? 'panel-left-open' : 'panel-left-close'), el('span', { text: 'Recolher menu' }));
  };
  const folhaAmpliada = () => { try { return localStorage.getItem('adv-folha-ampliada') === '1'; } catch { return false; } };
  function botaoAmpliar() {
    const sim0 = folhaAmpliada();
    const b = botao(sim0 ? 'Reduzir o painel do caso' : 'Ampliar o painel do caso', { variante: 'fantasma', soIcone: true, icone: sim0 ? 'minimize-2' : 'maximize-2', on: { click: () => {
      const sim = !folhaAmpliada();
      try { sim ? localStorage.setItem('adv-folha-ampliada', '1') : localStorage.removeItem('adv-folha-ampliada'); } catch { /* só nesta aba */ }
      document.documentElement.toggleAttribute('data-folha-ampliada', sim);
      const novo = botaoAmpliar(); b.replaceWith(novo); novo.focus();
    } } });
    b.dataset.ampliar = sim0 ? 'reduzir' : 'ampliar';
    b.title = sim0 ? 'Reduzir: volta o painel do caso ao tamanho normal' : 'Ampliar: o painel do caso ocupa a tela toda, menos o trilho';
    return b;
  }
  if (folhaAmpliada()) document.documentElement.setAttribute('data-folha-ampliada', '');
  function botao(rotulo, opts = {}) {
    const motivo = !MODO_API || !opts.escrita ? '' : opts.naoNoPainel ? NAO_NO_PAINEL : opts.advogada && SESSAO?.papel !== 'advogada' ? (typeof opts.advogada === 'string' ? opts.advogada : SO_ADVOGADA(rotulo)) : (opts.motivo || '');
    return el('button', { slot: 'button', type: 'button', 'data-variante': opts.variante || 'contorno', 'data-icone': opts.soIcone || null, 'data-escrita': opts.escrita || null, 'aria-label': opts.soIcone || opts.compacto ? rotulo : null,
      title: motivo || (opts.soIcone ? rotulo : null), disabled: opts.disabled || Boolean(motivo) || (opts.escrita && E.gravando), on: motivo ? null : opts.on }, opts.icone ? icone(opts.icone) : null, opts.soIcone ? null : opts.compacto ? el('span', { class: 'rotulo-largo' }, rotulo) : rotulo);
  }
  const selo = (texto, estado, ic) => el('span', { slot: 'badge', 'data-estado': estado || null }, ic ? icone(ic) : null, texto);
  /** Selo de texto curto com o nome inteiro na dica (title) e no leitor de tela (aria-label). */
  const seloCurto = (curto, completo, estado, ic) => el('span', { slot: 'badge', 'data-estado': estado || null, title: completo, 'aria-label': completo }, ic ? icone(ic) : null, curto);
  const contagem = (n, estado) => el('span', { slot: 'contagem', 'data-estado': estado || null, 'aria-label': `${n}` }, String(n));
  const fict = (nome) => { const m = /^(.*?)\s*(\((?:fictício|teste)\))$/.exec(nome || ''); return m ? [m[1], ' ', el('span', { class: 'fict', text: m[2] })] : [nome]; };
  const semFict = (nome) => (nome || '').replace(/\s*\((?:fictício|teste)\)$/, '');
  const iniciais = (nome) => { const p = semFict(nome).split(/\s+/).filter(Boolean); return (p.length > 1 ? p[0][0] + p[1][0] : (p[0] || '?').slice(0, 2)).toUpperCase(); };
  const avatar = (nome, opts = {}) => el('span', { slot: 'avatar', 'data-tamanho': opts.p ? 'p' : opts.g ? 'g' : null, 'data-ia': opts.ia || null, 'data-pessoa': !opts.ia && D?.equipe?.includes(nome) ? nome : null, title: opts.titulo || semFict(nome), 'aria-hidden': 'true' }, opts.ia ? icone('bot') : iniciais(nome));
  const diasAte = (iso) => Math.round((Date.parse(`${iso}T12:00:00Z`) - Date.parse(`${HOJE}T12:00:00Z`)) / 86_400_000);
  function quando(iso) {
    if (!iso) return '';
    const d = diasAte(iso);
    if (d === 0) return 'hoje';
    if (d === 1) return 'amanhã';
    if (d === -1) return 'venceu ontem';
    if (d < 0) return `venceu há ${-d} dias`;
    if (d < 7) return `${SEMANA[new Date(`${iso}T12:00:00Z`).getUTCDay()]} ${curta(iso)}`;
    return curta(iso);
  }
  const caso = (id) => D.casos.find((c) => c.id === id);
  const contato = (id) => D.contatos.find((c) => c.id === id);
  const aprovacao = (id) => D.aprovacoes.find((a) => a.id === id);
  const nomeEtapa = (e) => N.ETAPAS[e] || e;
  const nomeBeneficio = (b) => N.BENEFICIOS[b] || b;
  const acaoVencida = (c) => c.proxima_acao?.data && diasAte(c.proxima_acao.data) < 0;
  const ativos = () => D.casos.filter((c) => c.etapa !== 'encerrado');
  /** Acima da meta de dias da etapa (adv producao); sem meta (protótipo), o limite fixo dos dados. */
  const acimaDaMeta = (c) => (c.meta != null ? c.parado_dias > c.meta : D.limite_parado_dias != null && c.parado_dias >= D.limite_parado_dias);
  function atencao(c) {
    if (c.etapa === 'encerrado') return null;
    // A data não entra aqui: fica na coluna Prazo (evita repetir a mesma informação na mesma linha).
    if (c.prazo?.nivel === 'urgente') return { texto: 'Prazo urgente', estado: 'urgente', icone: 'hourglass', ordem: 0 };
    if (acaoVencida(c)) return { texto: 'Ação vencida', estado: 'urgente', icone: 'triangle-exclamation-point', ordem: 1 };
    if (c.aprovacao && pendentes().some((a) => a.id === c.aprovacao)) return { texto: aguardaQuem(), estado: 'pendente', icone: 'stamp', ordem: 2 };
    // Portão sem o arquivo da etapa: não está com a advogada; falta a equipe preparar (auditoria de UX, 05/12/2026).
    if (c.espera_arquivo) return { texto: 'Falta preparar a etapa', estado: 'pendente', icone: 'file-pen-line', ordem: 2 };
    if (c.documento_novo) return { texto: `${c.documento_novo} doc. novo${c.documento_novo > 1 ? 's' : ''}`, estado: 'novo', icone: 'file-plus', ordem: 3 };
    if (c.documentos_pendentes?.length) return { texto: `Falta ${c.documentos_pendentes.length} doc.`, estado: null, icone: 'files', ordem: 4 };
    if (acimaDaMeta(c)) return { texto: `${emDias(c.parado_dias)} na etapa`, estado: 'pendente', icone: 'calendar-clock', ordem: 5 };
    if (!c.proxima_acao?.descricao) return { texto: 'Sem próxima ação', estado: 'pendente', icone: 'circle-dashed', ordem: 6 };
    return null;
  }
  const seloAtencao = (c) => { const a = atencao(c); return a ? selo(a.texto, a.estado, a.icone) : null; };
  /** Marca quem rola na horizontal sem barra visível (abas no celular, lista de casos) quando há conteúdo escondido; o CSS desenha o degradê. */
  function marcarRolagem(barra) {
    if (!barra) return;
    const ajustar = () => {
      barra.toggleAttribute('data-rola-esq', barra.scrollLeft > 4);
      barra.toggleAttribute('data-rola-dir', barra.scrollLeft + barra.clientWidth < barra.scrollWidth - 4);
    };
    barra.addEventListener('scroll', ajustar, { passive: true });
    // Também mede quando a barra muda de tamanho (primeira pintura, giro do celular).
    new ResizeObserver(ajustar).observe(barra);
  }
  /** Ordem padrão da Lista: o mais grave primeiro, depois o que vence antes; encerrados por último. */
  const ordemDeUrgencia = (c) => `${c.etapa === 'encerrado' ? 9 : atencao(c)?.ordem ?? 8}|${[c.prazo?.data, c.proxima_acao?.data].filter(Boolean).sort()[0] || '9999'}`;
  function estadoCaso(c) {
    if (c.prazo?.nivel === 'urgente' || acaoVencida(c)) return 'urgente';
    if (c.aprovacao && pendentes().some((a) => a.id === c.aprovacao)) return 'pendente';
    if (c.documento_novo) return 'novo';
    return null;
  }

  // ---------- estado da página (só memória; nada é gravado) ----------
  const E = {
    visao: 'kanban', filtros: {}, busca: '', visaoSalva: null,
    recolhidos: null,
    marcados: new Set(), filtroWA: 'pessoa', abaWA: 'sugestao', painelAberto: false,
    listaWAOculta: (() => { try { return localStorage.getItem('adv-inbox-lista-oculta') === '1'; } catch { return false; } })(),
    painelWAOculto: (() => { try { return localStorage.getItem('adv-inbox-painel-oculto') === '1'; } catch { return false; } })(),
    assinarWA: (() => { try { return localStorage.getItem('adv-wa-assinar') === '1'; } catch { return false; } })(),
    lgpdBorrar: (() => { try { return localStorage.getItem('adv-lgpd-borrar') === '1'; } catch { return false; } })(),
    lgpdMascarar: (() => { try { return localStorage.getItem('adv-lgpd-mascarar') === '1'; } catch { return false; } })(),
    reveladosDoc: new Set(),
    aprovados: new Map(), confirmando: null, alertas: false,
    periodo: '30', periodoBase: 'entrada', periodoDe: '', periodoAte: '',
    agregado: 'contagem', fundo: null, testeIntegracao: {},
  };
  const larguraPainelWA = () => { try { const n = Number(localStorage.getItem('adv-inbox-painel-largura')); return Number.isFinite(n) && n >= 300 && n <= 560 ? n : 340; } catch { return 340; } };
  const pendentes = () => D.aprovacoes.filter((a) => !E.aprovados.has(a.id));

  // ---------- aviso flutuante e diálogo ----------
  let avisoTimer;
  /** Aviso flutuante. `acao` = [rótulo, função] mostra um botão (ex.: Desfazer), como o aviso do LíderHub. */
  function avisar(texto, comando, acao, erro) {
    document.querySelector('[data-slot="toast"]')?.remove();
    clearTimeout(avisoTimer);
    const t = el('div', { slot: 'toast', role: erro ? 'alert' : 'status', 'data-estado': erro ? 'urgente' : null }, icone(erro ? 'triangle-exclamation-point' : 'info'), el('div', {}, el('div', { text: texto }), comando ? el('div', { class: 'mono peq', style: 'opacity:.8;margin-top:4px;overflow-wrap:anywhere', text: comando }) : null),
      acao ? el('button', { type: 'button', slot: 'toast-acao', on: { click: () => { t.remove(); acao[1](); } } }, acao[0]) : null);
    (document.querySelector('dialog[data-slot="sheet"][open]') || document.body).append(t);
    avisoTimer = setTimeout(() => t.remove(), 6500);
  }
  function chaveNova() {
    const b = new Uint8Array(16);
    crypto.getRandomValues(b);
    return [...b].map((x) => x.toString(16).padStart(2, '0')).join('');
  }
  /** Grava pelo servidor (fase 2). Uma chave por clique: o pedido repetido não grava duas vezes. Depois, relê o painel. */
  const postarAcao = (pedido) => api('/api/acao', { method: 'POST', headers: { 'Content-Type': 'application/json', 'X-CSRF': SESSAO?.csrf || '', 'Idempotency-Key': chaveNova() }, body: JSON.stringify(pedido) });
  async function gravar(pedido) {
    E.gravando = true;
    try {
      const r = await postarAcao(pedido);
      E.gravando = false;
      avisar(r.mensagem || 'Gravado no escritório. O painel já releu os dados.');
      await atualizar(true);
      return r;
    } catch (e) {
      E.gravando = false;
      avisar(`Não gravou: ${e.message}`, null, null, true);
      await atualizar(true);
      throw e;
    }
  }
  /** No servidor grava; no protótipo só mostra o comando que a fase 2 roda. */
  function fazer(comando, pedido) {
    if (MODO_API) return pedido ? gravar(pedido) : Promise.reject(new Error(NAO_NO_PAINEL));
    avisar('Protótipo: nada foi gravado. Na fase 2, isto roda:', comando);
    return Promise.resolve(null);
  }
  /**
   * Diálogo que grava. Do LíderHub (Marketing e editor de agente): o botão desligado diz embaixo a primeira pendência
   * (item 109); o selo "Alterações não salvas" aparece quando algo foi escrito (125); com `rascunho` (uma chave), sair
   * com texto oferece guardar o rascunho nesta aba, sair sem guardar ou continuar (114). O rascunho fica no
   * sessionStorage: some ao fechar a aba e nunca vai ao servidor.
   */
  function dialogo({ titulo, descricao, campos, confirmar, comando, pedido, checar, perigo, rascunho, depois }) {
    const d = el('dialog', { slot: 'dialog', 'aria-labelledby': 'dlg-t' });
    const form = el('form', { method: 'dialog' });
    const naoSalvo = el('span', { slot: 'nao-salvo', hidden: true }, icone('pencil'), 'Alterações não salvas');
    const recuperado = el('p', { slot: 'rascunho-aviso', hidden: true });
    const corpo = el('div', { slot: 'dialog-corpo' }, el('div', { slot: 'dialog-cabeca' }, el('h2', { id: 'dlg-t', text: titulo }), naoSalvo), recuperado, descricao ? el('p', { class: 'suave', text: descricao }) : null, ...campos);
    const ok = el('button', { slot: 'button', 'data-variante': perigo ? 'perigo' : 'primario', type: 'submit', value: 'ok' }, confirmar);
    const falta = el('span', { slot: 'pendencia', 'aria-live': 'polite' });
    const textos = () => [...form.querySelectorAll('textarea')];
    const inicial = () => d._inicial || [];
    const sujo = () => textos().some((t, i) => t.value.trim() && t.value !== inicial()[i]);
    const sair = () => (rascunho && sujo() ? perguntarSaida() : d.close());
    // checar(): devolve a mensagem de um erro que impede o envio. Com erro, o clique em Gravar é cancelado e a caixa fica aberta (com o texto digitado).
    if (checar) ok.addEventListener('click', (e) => { const m = checar(); d._erroEnvio = m; if (m) { e.preventDefault(); falta.textContent = m; } });
    const pe = el('div', { slot: 'dialog-pe' }, falta,
      el('button', { slot: 'button', 'data-variante': 'contorno', type: 'button', on: { click: sair } }, 'Cancelar'), ok);
    form.append(corpo, pe);
    d.append(form);
    const conferir = () => {
      const inval = form.querySelector(':invalid');
      ok.disabled = Boolean(inval) || (MODO_API && E.gravando);
      falta.textContent = inval ? `Falta: ${minuscula(rotuloDoCampo(inval))}` : (MODO_API && E.gravando ? 'Gravando…' : (d._erroEnvio || ''));
      naoSalvo.hidden = !sujo();
    };
    form.addEventListener('input', () => { d._erroEnvio = ''; conferir(); }); form.addEventListener('change', conferir); form.addEventListener('click', () => setTimeout(conferir));
    const perguntarSaida = () => {
      const q = el('dialog', { slot: 'dialog', 'data-estreito': true, role: 'alertdialog', 'aria-labelledby': 'dlg-r' }, el('form', { method: 'dialog' },
        el('div', { slot: 'dialog-corpo' }, el('h2', { id: 'dlg-r', text: 'Guardar o rascunho?' }), el('p', { class: 'suave', text: 'O texto ainda não foi gravado. Guardado, ele volta quando você abrir isto de novo nesta aba; fechar a aba apaga.' })),
        el('div', { slot: 'dialog-pe', 'data-empilhado': true },
          el('button', { slot: 'button', 'data-variante': 'primario', type: 'submit', value: 'guardar' }, icone('file-pen-line'), 'Guardar rascunho'),
          el('button', { slot: 'button', 'data-variante': 'contorno', type: 'submit', value: 'sair' }, 'Sair sem guardar'),
          el('button', { slot: 'button', 'data-variante': 'fantasma', type: 'submit', value: 'ficar' }, 'Continuar escrevendo'))));
      q.addEventListener('close', () => {
        const v = q.returnValue; q.remove();
        if (v === 'guardar') { gravarRascunho(rascunho, textos().map((t) => t.value)); d.close(); avisar('Rascunho guardado nesta aba. Ele volta quando você abrir isto de novo.'); }
        else if (v === 'sair') { apagarRascunho(rascunho); d.close(); }
        else textos()[0]?.focus();
      });
      document.body.append(q); abrirPergunta(q, 'ficar');
    };
    d.addEventListener('cancel', (e) => { if (rascunho && sujo()) { e.preventDefault(); perguntarSaida(); } });
    d.addEventListener('close', () => {
      if (d.returnValue === 'ok') {
        const guardado = textos().map((t) => t.value);
        if (rascunho) apagarRascunho(rascunho);
        let ped = null;
        try { ped = pedido ? pedido() : null; } catch (e) { avisar(e.message, null, null, true); const volta = d._volta; d.remove(); volta?.focus?.(); return; }
        fazer(comando(), ped).then((r) => { if (r && depois) depois(r); }).catch(() => { if (rascunho) gravarRascunho(rascunho, guardado); });
      }
      const volta = d._volta; d.remove(); volta?.focus?.();
    });
    d._volta = document.activeElement;
    document.body.append(d);
    d.showModal();
    d._inicial = textos().map((t) => t.value);
    const salvo = rascunho ? lerRascunho(rascunho) : null;
    if (salvo) {
      textos().forEach((t, i) => { if (salvo[i] != null) t.value = salvo[i]; t.dispatchEvent(new Event('input', { bubbles: true })); });
      recuperado.hidden = false;
      recuperado.replaceChildren(icone('rotate-ccw'), el('span', { text: 'Rascunho recuperado desta aba.' }), el('button', { type: 'button', slot: 'link', on: { click: () => { apagarRascunho(rascunho); textos().forEach((t, i) => { t.value = d._inicial[i] || ''; t.dispatchEvent(new Event('input', { bubbles: true })); }); recuperado.hidden = true; } } }, 'Descartar o rascunho'));
    }
    conferir();
  }
  /** Rascunhos dos diálogos (item 114): só nesta aba (sessionStorage), por pessoa; nada vai ao servidor. */
  const chaveRascunho = (k) => `adv-rascunho:${D.usuario?.login || 'demo'}:${k}`;
  function lerRascunho(k) { try { const v = JSON.parse(sessionStorage.getItem(chaveRascunho(k)) || 'null'); return Array.isArray(v) ? v : null; } catch { return null; } }
  function gravarRascunho(k, v) { try { sessionStorage.setItem(chaveRascunho(k), JSON.stringify(v)); } catch { /* sem armazenamento: o texto se perde ao fechar */ } }
  function apagarRascunho(k) { try { sessionStorage.removeItem(chaveRascunho(k)); } catch { /* nada */ } }
  /** Item de menu em duas linhas (item 121; LíderHub: "Adicionar base", "Adicionar bloco"): título e o que acontece. */
  function itemMenu(ic, titulo, desc, alvo, fechar) {
    const texto = el('span', { slot: 'menu-item-texto' }, el('span', { text: titulo }), el('span', { class: 'peq suave', text: desc }));
    return typeof alvo === 'string'
      ? el('a', { slot: 'menu-item', 'data-duas-linhas': true, href: alvo, on: { click: fechar } }, icone(ic), texto)
      : el('button', { type: 'button', slot: 'menu-item', 'data-duas-linhas': true, on: { click: () => { fechar(); alvo(); } } }, icone(ic), texto);
  }
  const campo = (rotulo, input) => el('label', {}, rotulo, input);
  /** Os casos do diálogo, em fichas (LíderHub: "vincular" da Nova atividade). Até 4 nomes, depois "+N". */
  const fichasDeCasos = (casos) => el('div', { slot: 'dialogo-casos', 'aria-label': 'Casos' }, casos.slice(0, 4).map((c) => el('span', { slot: 'badge' }, icone('folder-open'), semFict(c.apelido))),
    casos.length > 4 ? el('span', { slot: 'badge', text: `+${casos.length - 4}` }) : null);
  /** Remarcar a próxima ação (padrão "Nova atividade": o que fazer, atalhos de data e o calendário). */
  /** Dica da ação curta: verbo e objeto ("Conferir PPP"); até 60 caracteres aparecem inteiros no cartão. O detalhe vai na anotação. */
  function contadorCurto(campoTexto) {
    const n = el('span', { slot: 'contador' });
    const atual = () => { const k = campoTexto.value.length; n.textContent = `${k} / 60`; n.dataset.estado = k > 60 ? 'pendente' : ''; };
    campoTexto.addEventListener('input', atual); atual();
    return el('div', { slot: 'ajuda-curta', class: 'peq suave' }, el('span', { text: 'Curta, verbo e objeto: "Conferir PPP", "Ligar para a cliente". Até 60 caracteres aparecem inteiros no cartão; o detalhe vai na anotação.' }), n);
  }
  function remarcar(casos) {
    const um = casos.length === 1 ? casos[0] : null;
    const data = el('input', { type: 'date', required: true, 'data-rotulo': 'A data', value: um?.proxima_acao?.data && um.proxima_acao.data >= HOJE ? um.proxima_acao.data : '', min: HOJE });
    const desc = um ? el('input', { required: !um.proxima_acao?.descricao, maxlength: 200, value: um.proxima_acao?.descricao || '', placeholder: 'O que precisa ser feito' }) : null;
    const dow = (iso) => (new Date(`${iso}T12:00:00Z`).getUTCDay() + 6) % 7;
    const atalhos = [['Hoje', HOJE], ['Amanhã', somaDias(HOJE, 1)], ['Em 3 dias', somaDias(HOJE, 3)], ['Segunda', somaDias(HOJE, 7 - dow(HOJE))], ['Em 1 semana', somaDias(HOJE, 7)]];
    const grupo = el('div', { slot: 'toggle-group', role: 'group', 'aria-label': 'Atalhos de data' });
    const marcar = () => { for (const b of grupo.children) b.setAttribute('aria-pressed', String(b.dataset.data === data.value)); };
    for (const [t, d] of atalhos) grupo.append(el('button', { type: 'button', 'data-data': d, 'aria-pressed': 'false', title: dataBR(d), on: { click: () => { data.value = d; marcar(); } } }, t));
    data.addEventListener('input', marcar);
    marcar();
    dialogo({
      titulo: um ? 'Remarcar ação' : `Remarcar ação de ${casos.length} casos`,
      descricao: um ? null : 'A descrição de cada caso continua a mesma; muda só a data. Caso sem próxima ação fica de fora.',
      campos: [fichasDeCasos(casos), desc ? campo('O que fazer', desc) : null, desc ? contadorCurto(desc) : null, el('div', { style: 'display:grid;gap:6px' }, el('span', { style: 'font-weight:500', text: 'Quando' }), grupo, data)].filter(Boolean), confirmar: 'Remarcar',
      comando: () => um ? `adv caso proxima --caso casos/${um.id} --descricao "${desc?.value || um.proxima_acao?.descricao || ''}" --data ${data.value}` : `adv caso proxima … --data ${data.value} (em ${casos.length} casos)`,
      pedido: () => ({ acao: 'remarcar', casos: casos.map((c) => c.id), data: data.value, ...(desc && desc.value.trim() && desc.value !== um.proxima_acao?.descricao ? { descricao: desc.value.trim() } : !um?.proxima_acao?.descricao && desc ? { descricao: desc.value } : {}) }),
    });
  }
  /**
   * Ligar a um caso a intimação que a vigia achou SEM CASO (auditoria de UX, 05/12/2026). O adv vincula o processo e abre o
   * prazo PROVISÓRIO, como a vigia faria; depois a intimação sai da lista de sem caso.
   */
  function ligarIntimacao(aviso) {
    const sel = el('select', { slot: 'select', required: true, style: 'width:100%' }, el('option', { value: '', text: 'Escolha o caso' }),
      ativos().slice().sort((a, b) => semFict(a.apelido).localeCompare(semFict(b.apelido), 'pt-BR')).map((k) => el('option', { value: k.id, text: `${semFict(k.apelido)} · ${nomeBeneficio(k.beneficio)}` })));
    dialogo({
      titulo: 'Ligar a intimação a um caso',
      descricao: 'O número do processo fica no caso (as próximas intimações já chegam ligadas) e abre o prazo PROVISÓRIO, para conferir na publicação.',
      campos: [el('p', { class: 'peq', text: String(aviso.texto || '').replace(/\s*Ligue a um caso ou crie o caso\.?|\s*Ligue ao caso \([^)]*\) ou crie o caso\.?/, '') }), campo('Caso', sel)],
      confirmar: 'Ligar ao caso',
      comando: () => `adv vigia ligar --intimacao ${aviso.intimacao_id} --caso casos/${sel.value || '<caso>'}`,
      pedido: () => ({ acao: 'intimacao_ligar', intimacao: aviso.intimacao_id, caso: sel.value }),
    });
  }
  function anotar(casos, inicial = '') {
    const t = el('textarea', { rows: 5, required: true, maxlength: 500, placeholder: 'O que aconteceu ou o que a equipe precisa saber', value: inicial.slice(0, 500) });
    const conta = el('span', { class: 'peq suave', style: 'justify-self:end', text: `${inicial.slice(0, 500).length}/500`, 'aria-live': 'polite' });
    t.addEventListener('input', () => { conta.textContent = `${t.value.length}/500`; });
    dialogo({
      titulo: casos.length === 1 ? 'Nova anotação' : `Nova anotação em ${casos.length} casos`,
      descricao: `Fica na linha do tempo do caso, com o seu nome (${semFict(D.usuario.nome)}) e a data de hoje.`,
      campos: [fichasDeCasos(casos), campo('Anotação', t), conta], confirmar: 'Anotar',
      comando: () => casos.length === 1 ? `adv caso anotar --caso casos/${casos[0].id} --texto "…" --por "${D.usuario.nome}"` : `adv caso anotar … (em ${casos.length} casos)`,
      pedido: () => ({ acao: 'anotar', casos: casos.map((c) => c.id), texto: t.value }),
      rascunho: `anotar:${casos.map((c) => c.id).join(',')}`,
    });
  }
  /**
   * Mover o caso de etapa (item 102): pelo arraste no Kanban ou por "Mover para…". Antes de gravar mostra o que o adv
   * diz (`caso exigencias`): o portão que bloqueia (só a advogada libera), as etapas puladas (pedem motivo) e os
   * arquivos que faltam. Voltar pede nota. Encerrar não é aqui: é pelo desfecho. Depois de mover, o aviso traz Desfazer.
   */
  /** Registrar desfecho e encerrar o caso pela interface (sem precisar ir ao terminal). */
  function registrarDesfechoModal(c) {
    const resSel = el('select', { slot: 'select', required: true },
      Object.entries(N.DESFECHOS).map(([k, v]) => el('option', { value: k, text: `${v.nome} (${v.tipo === 'favoravel' ? 'favorável' : v.tipo === 'desfavoravel' ? 'desfavorável' : v.tipo})` })));
    const emInp = el('input', { type: 'date', value: HOJE });
    const valInp = el('input', { type: 'text', inputmode: 'decimal', maxlength: '20', placeholder: 'Opcional (ex.: 45000.00)' });
    const notaInp = el('textarea', { rows: 2, maxlength: '300', placeholder: 'Resumo do resultado, RPV/precatório ou acordo' });
    dialogo({
      titulo: 'Registrar desfecho e encerrar',
      descricao: 'Registra o resultado jurídico e move o caso para Encerrado.',
      campos: [fichasDeCasos([c]), el('div', { style: 'display:grid;grid-template-columns:1fr 1fr;gap:10px' }, campo('Resultado', resSel), campo('Data', emInp)),
        campo('Valor recuperado (R$)', valInp), campo('Observação', notaInp)],
      confirmar: 'Encerrar caso',
      comando: () => `adv caso desfecho --caso casos/${c.id} --resultado ${resSel.value} --em ${emInp.value || HOJE}${valInp.value.trim() ? ` --valor ${valInp.value.trim()}` : ''} --por "${D.usuario?.nome || ''}"`,
      pedido: () => ({ acao: 'desfecho', caso: c.id, resultado: resSel.value, em: emInp.value || HOJE, valor: valInp.value.trim(), nota: notaInp.value.trim(), encerrar: true }),
    });
  }
  function moverCaso(c, paraInicial) {
    if (c.etapa === 'encerrado') { avisar('O caso está encerrado: não muda de etapa.'); return; }
    if (paraInicial === 'encerrado') { registrarDesfechoModal(c); return; }
    if (paraInicial === c.etapa) return;
    const etapas = Object.keys(N.ETAPAS).filter((e) => e !== 'encerrado');
    const sel = el('select', { slot: 'select', required: true, style: 'width:100%;max-width:none' }, etapas.map((e) => el('option', { value: e, text: `${nomeEtapa(e)}${e === c.etapa ? ' (atual)' : ''}${N.PORTOES[e] ? ' · portão' : ''}`, selected: e === (paraInicial || ''), disabled: e === c.etapa })));
    if (!paraInicial) sel.value = etapas[Math.min(etapas.indexOf(c.etapa) + 1, etapas.length - 1)];
    const nota = el('textarea', { rows: 2, maxlength: 300, placeholder: 'Por que muda (vai para o histórico do caso)' });
    const motivo = el('input', { maxlength: 300, placeholder: 'Por que estas etapas não se aplicam' });
    const caixaMotivo = campo('Motivo para pular etapas', motivo);
    const conferencia = el('div', { slot: 'mover-conferencia', 'aria-live': 'polite' });
    const ok = el('button', { slot: 'button', 'data-variante': 'primario', type: 'submit', value: 'ok' }, 'Mover');
    const falta = el('span', { slot: 'pendencia', 'aria-live': 'polite' });
    /** Fecha o diálogo e leva para onde se resolve (item 115: "Antes de criar", cada item com onde resolver). */
    const resolverEm = (rotulo, rota) => el('button', { type: 'button', slot: 'link', on: { click: () => { d.close(); ir(rota); } } }, rotulo, icone('arrow-right'));
    let estado = { bloqueio: null, puladas: [] };
    const cabMover = () => (volta() ? `Pronto para voltar a ${nomeEtapa(sel.value)}?` : `Pronto para ir a ${nomeEtapa(sel.value)}?`);
    const volta = () => etapas.indexOf(sel.value) < etapas.indexOf(c.etapa);
    const ajustar = () => {
      nota.required = volta();
      nota.placeholder = volta() ? 'Por que volta (obrigatório: vai para o histórico)' : 'Por que muda (opcional: vai para o histórico)';
      caixaMotivo.hidden = !estado.puladas.length; motivo.required = Boolean(estado.puladas.length);
      const pend = estado.bloqueio ? 'a decisão da advogada no portão' : motivo.required && !motivo.value.trim() ? 'o motivo para pular etapas' : nota.required && !nota.value.trim() ? 'a nota de por que volta' : '';
      falta.textContent = pend ? `Falta: ${pend}` : '';
      ok.disabled = Boolean(pend) || E.gravando;
      // LíderHub (referencia-ui/23): o botão desligado aponta o quadro que explica.
      ok.title = pend ? `Resolva o que falta em “${cabMover()}”.` : '';
      ok.textContent = volta() ? 'Voltar o caso' : 'Mover';
    };
    const local = () => {
      // Protótipo (sem servidor): estimativa pelos dados da tela; no servidor quem diz é o adv.
      const de = etapas.indexOf(c.etapa), para = etapas.indexOf(sel.value);
      const pend = para > de && N.PORTOES[c.etapa] && pendentes().some((a) => a.caso === c.id) ? `Não dá para sair de ${nomeEtapa(c.etapa)} sem a decisão da advogada (${N.PORTOES[c.etapa].nome}).` : null;
      const pulado = para > de ? etapas.slice(de + 1, para).find((e) => N.PORTOES[e]) : null;
      return { bloqueio: pend || (pulado ? `Pula o ${N.PORTOES[pulado].nome} (${nomeEtapa(pulado)}): o caso precisa passar por ele.` : null), puladas: para > de ? etapas.slice(de + 1, para) : [], faltam: [] };
    };
    let pedidoAtual = 0;
    const conferir = async () => {
      const n = ++pedidoAtual;
      conferencia.replaceChildren(el('p', { class: 'peq suave', text: 'Conferindo com o adv o que falta…' }));
      ok.disabled = true;
      let r;
      try { r = MODO_API ? await api(`/api/exigencias?caso=${encodeURIComponent(c.id)}&para=${encodeURIComponent(sel.value)}`) : local(); }
      catch (e) { r = { bloqueio: e.message, puladas: [], faltam: [] }; }
      if (n !== pedidoAtual) return;
      estado = r;
      const itens = [];
      const apDoCaso = pendentes().find((a) => a.caso === c.id);
      if (r.bloqueio) itens.push(el('div', { slot: 'mover-item', 'data-estado': 'urgente' }, icone('stamp'), el('div', {}, el('strong', { text: 'Portão: só a advogada libera' }), el('div', { class: 'peq', text: r.bloqueio }), apDoCaso ? resolverEm('Abrir a aprovação', `aprovacoes/pendentes/${apDoCaso.id}`) : null)));
      if (r.puladas?.length) itens.push(el('div', { slot: 'mover-item', 'data-estado': 'pendente' }, icone('skip-forward'), el('div', {}, el('strong', { text: `Pula ${r.puladas.map(nomeEtapa).join(', ')}` }), el('div', { class: 'peq', text: 'Diga o motivo abaixo: ele fica no histórico e as etapas deixam de ser cobradas.' }))));
      if (r.faltam?.length) itens.push(el('div', { slot: 'mover-item', 'data-estado': 'pendente' }, icone('file-exclamation-point'), el('div', {}, el('strong', { text: `Falta ${r.faltam.length === 1 ? 'um arquivo' : `${r.faltam.length} arquivos`} de etapas anteriores` }), el('ul', { class: 'peq' }, r.faltam.slice(0, 6).map((f) => el('li', { text: `${f.arquivo} (${nomeEtapa(f.etapa)})` }))), el('div', { class: 'peq suave', text: 'Não impede mover; a conferência do caso vai apontar.' }), resolverEm('Ver os documentos do caso', `casos/${encodeURIComponent(c.id)}/documentos`))));
      const nPend = itens.length;
      if (!itens.length) itens.push(el('div', { slot: 'mover-item', 'data-estado': 'assinado' }, icone('circle-check'), el('div', {}, el('strong', { text: volta() ? 'Pode voltar' : 'Nada impede' }), el('div', { class: 'peq', text: volta() ? 'Voltar não passa por portão. A nota é obrigatória.' : 'Os arquivos das etapas anteriores estão no caso.' }))));
      // LíderHub (referencia-ui/23, "Pronto para enviar?"): o quadro diz quantas pendências antes da lista.
      conferencia.replaceChildren(el('div', { slot: 'plan-readiness-cab' }, el('strong', { text: cabMover() }),
        nPend ? selo(`${nPend} pendente${nPend > 1 ? 's' : ''}`, r.bloqueio ? 'urgente' : 'pendente') : selo('Nada impede', 'assinado', 'circle-check')), ...itens);
      ajustar();
    };
    sel.addEventListener('change', conferir);
    nota.addEventListener('input', ajustar); motivo.addEventListener('input', ajustar);
    const d = el('dialog', { slot: 'dialog', 'aria-labelledby': 'dlg-t' });
    const form = el('form', { method: 'dialog' },
      el('div', { slot: 'dialog-corpo' }, el('h2', { id: 'dlg-t', text: 'Mover caso de etapa' }),
        fichasDeCasos([c]),
        el('p', { class: 'peq suave', text: `Agora em ${nomeEtapa(c.etapa)}. O portão (viabilidade, estratégia e revisão) só se passa depois da decisão da advogada.` }),
        campo('Para', sel), conferencia, caixaMotivo, campo('Nota', nota)),
      el('div', { slot: 'dialog-pe' }, falta, el('button', { slot: 'button', 'data-variante': 'contorno', type: 'button', on: { click: () => d.close() } }, 'Cancelar'), ok));
    d.append(form);
    d.addEventListener('close', async () => {
      const vol = d._volta; d.remove(); vol?.focus?.();
      if (d.returnValue !== 'ok') return;
      const de = c.etapa, para = sel.value;
      const cmd = `adv caso etapa ${para} --caso casos/${c.id} --por "${D.usuario?.nome || ''}"${nota.value.trim() ? ` --nota "${nota.value.trim()}"` : ''}${motivo.value.trim() ? ` --pular-motivo "${motivo.value.trim()}"` : ''}`;
      const r = await fazer(cmd, { acao: 'etapa', caso: c.id, para, nota: nota.value.trim(), pular_motivo: estado.puladas?.length ? motivo.value.trim() : '' }).catch(() => null);
      if (r && MODO_API) avisar(`${etapas.indexOf(para) < etapas.indexOf(de) ? 'Voltou' : 'Foi'} para ${nomeEtapa(para)}.`, null, ['Desfazer', () => fazer('', { acao: 'etapa', caso: c.id, para: de, nota: `Desfeito: tinha ido para ${nomeEtapa(para)} por engano` }).catch(() => {})]);
    });
    d._volta = document.activeElement;
    document.body.append(d);
    d.showModal();
    conferir();
  }
  /** Arraste no Kanban (item 102): o card leva o id; a coluna que recebe abre o "Mover caso" já com a etapa. */
  let arrastando = null;
  const alvoDeArraste = (etapa) => ({
    dragover: (e) => { if (!arrastando) return; e.preventDefault(); e.dataTransfer.dropEffect = 'move'; e.currentTarget.dataset.alvo = arrastando.etapa === etapa ? 'mesma' : 'sim'; },
    dragleave: (e) => { if (!e.currentTarget.contains(e.relatedTarget)) delete e.currentTarget.dataset.alvo; },
    drop: (e) => { e.preventDefault(); delete e.currentTarget.dataset.alvo; const c = arrastando; arrastando = null; if (c && c.etapa !== etapa) moverCaso(c, etapa); },
  });
  /**
   * Diálogo que monta um comando do adv (LíderHub: "Adicionar ao pipeline" e "Novo evento"). O painel não cria caso
   * nem compromisso: mostra o comando pronto, que atualiza a cada campo, para copiar e rodar no terminal.
   */
  /**
   * `rodar` (decisão do dono, 03/12/2026: "copiar comando" vira "rodar"): no servidor, o botão principal roda a ação da
   * lista fechada ({ rotulo, icone, pedido, aviso, mostrar(r) → nós para mostrar o resultado no diálogo, depois(r) }).
   * O comando continua à vista ("O que o painel roda"). Sem `rodar`, ou no protótipo, fica o Copiar.
   */
  function dialogoComando({ titulo, descricao, campos, montar, aviso, resumo, pendencia, rodar }) {
    const roda = Boolean(rodar && MODO_API);
    // Item 110 (LíderHub: Novo disparo com Prévia e Resumo ao lado): com `resumo`, a coluna da direita mostra o que foi
    // escolhido e o que falta; `pendencia` desliga o Copiar e diz embaixo a primeira coisa que falta (item 109).
    const d = el('dialog', { slot: 'dialog', 'data-largo': resumo ? true : null, 'aria-labelledby': 'dlg-t' });
    const cmd = el('code', { slot: 'comando-montado' });
    const lado = resumo ? el('aside', { slot: 'dialog-resumo', 'aria-label': 'Resumo' }) : null;
    const falta = el('span', { slot: 'pendencia', 'aria-live': 'polite' });
    const saida = el('div', { slot: 'dialog-resultado', 'aria-live': 'polite' });
    const copiarB = roda
      ? el('button', { slot: 'button', 'data-variante': 'primario', type: 'button', 'data-escrita': true, on: { click: async () => {
        copiarB.disabled = true; const rot = copiarB.lastChild.textContent; copiarB.lastChild.textContent = 'Rodando…';
        try {
          const r = await fazer(montar(), rodar.pedido());
          if (rodar.mostrar) saida.replaceChildren(...rodar.mostrar(r)); else d.close();
          rodar.depois?.(r);
        } catch { /* o aviso de erro já apareceu */ } finally { copiarB.lastChild.textContent = rot; if (d.open) atualizarCmd(); }
      } } }, icone(rodar.icone || 'play'), el('span', { text: rodar.rotulo }))
      : el('button', { slot: 'button', 'data-variante': 'primario', type: 'button', on: { click: () => copiar(montar(), CMD_COPIADO) } }, icone('copy'), 'Copiar comando');
    const atualizarCmd = () => {
      cmd.textContent = montar();
      const p = pendencia ? pendencia() : '';
      falta.textContent = p ? `Falta: ${p}` : '';
      copiarB.disabled = Boolean(p) || (roda && E.gravando);
      if (lado) lado.replaceChildren(el('h3', { text: 'Resumo' }), el('dl', {}, resumo().flatMap(([r, v]) => [el('dt', { text: r }), el('dd', { class: v ? null : 'suave', text: v || '—' })])),
        p ? el('p', { class: 'peq linha', 'data-estado': 'pendente' }, icone('circle-dashed'), `Falta: ${p}`) : el('p', { class: 'peq linha', 'data-estado': 'assinado' }, icone('circle-check'), roda ? 'Pronto' : 'Pronto para copiar'));
    };
    const avisoV = roda && rodar.aviso !== undefined ? rodar.aviso : aviso;
    const principal = [...campos.filter(Boolean), el('div', { style: 'display:grid;gap:6px' }, el('span', { style: 'font-weight:500', text: roda ? 'O que o painel roda' : 'Comando' }), cmd), avisoV ? el('p', { class: 'peq suave', text: avisoV }) : null, roda ? saida : null];
    const corpo = el('div', { slot: 'dialog-corpo' }, el('h2', { id: 'dlg-t', text: titulo }), descricao ? el('p', { class: 'suave', text: descricao }) : null,
      resumo ? el('div', { slot: 'dialog-com-resumo' }, el('div', { slot: 'dialog-campos' }, principal), lado) : principal);
    corpo.addEventListener('input', atualizarCmd); corpo.addEventListener('change', atualizarCmd); corpo.addEventListener('click', () => setTimeout(atualizarCmd));
    d.append(el('form', { method: 'dialog' }, corpo, el('div', { slot: 'dialog-pe' }, falta,
      el('button', { slot: 'button', 'data-variante': 'contorno', type: 'button', on: { click: () => d.close() } }, 'Fechar'), copiarB)));
    d.addEventListener('close', () => { const v = d._volta; d.remove(); v?.isConnected && v.focus(); });
    d._volta = document.activeElement;
    document.body.append(d); d.showModal(); atualizarCmd();
    d.querySelector('input, select, textarea')?.focus();
  }
  /**
   * Novo caso (item 35; decisão do dono, 03/12/2026): no servidor grava pela ação caso_novo (o adv recusa caso parecido,
   * mesmo nome ou telefone, sem "criar mesmo assim"); no protótipo monta o `adv caso novo`. A equipe abre até a Triagem;
   * depois do primeiro portão, só a advogada. Com `contato`, o caso nasce ligado à conversa do WhatsApp.
   */
  function novoCaso(etapaInicial = 'contato', { contato = null } = {}) {
    if (typeof etapaInicial !== 'string') etapaInicial = 'contato';
    if (MODO_API) return novoCasoNoPainel(etapaInicial, contato);
    let ben = 'aposentadoria';
    const ap = el('input', { maxlength: '40', placeholder: 'Ex.: Maria (BPC)' });
    const nome = el('input', { maxlength: '120', placeholder: 'Nome do beneficiário (só no comando)' });
    // Item 112 (LíderHub: cartões-rádio com ícone e linha de apoio): o benefício em cartões, com quando usar.
    const cartoes = el('div', { slot: 'beneficio-cartoes', role: 'radiogroup', 'aria-label': 'Benefício' }, Object.entries(N.BENEFICIOS).map(([k, v]) => el('button', { type: 'button', role: 'radio', 'aria-checked': String(k === ben), 'data-v': k,
      on: { click: () => { ben = k; for (const b of cartoes.children) b.setAttribute('aria-checked', String(b.dataset.v === k)); } } }, icone((BEN_INFO[k] || [])[0] || 'folder-open'), el('strong', { text: v }), el('span', { class: 'peq suave', text: (BEN_INFO[k] || [])[1] || '' }))));
    const FASES = [['administrativa', 'Administrativa'], ['judicial', 'Judicial'], ['planejamento', 'Planejamento']];
    const fase = el('select', { slot: 'select' }, FASES.map(([k, v]) => el('option', { value: k, text: v })));
    const etapa = el('select', { slot: 'select' }, Object.entries(N.ETAPAS).filter(([k]) => k !== 'encerrado').map(([k, v]) => el('option', { value: k, text: v, selected: k === (typeof etapaInicial === 'string' ? etapaInicial : 'contato') })));
    // Item 126 (LíderHub: ⓘ com explicação e um exemplo concreto).
    const comDica = (t, d) => el('span', { class: 'linha' }, t, dica(d));
    dialogoComando({
      titulo: 'Novo caso', descricao: 'Entra na etapa escolhida (padrão: Contato). Só o nome e o benefício são necessários.',
      campos: [campo(comDica('Nome do beneficiário', 'Vai só para o comando que você copia: o painel não guarda. O adv monta a pasta do caso com ele. Ex.: Maria Aparecida da Silva.'), nome),
        campo(comDica('Apelido', 'Como a equipe reconhece o caso no painel e nos avisos. Ex.: "Maria (BPC)". Nada de CPF nem de nome completo: o apelido aparece na tela de todos.'), ap),
        el('div', { style: 'display:grid;gap:6px' }, el('span', { style: 'font-weight:500', text: 'Benefício' }), cartoes),
        el('div', { style: 'display:grid;grid-template-columns:1fr 1fr;gap:10px' },
          campo(comDica('Fase', 'Administrativa: pedido no INSS. Judicial: ação na Justiça. Planejamento: só calcula, ainda sem pedido. Ex.: benefício negado e cliente quer entrar com ação = Judicial.'), fase),
          campo(comDica('Etapa', 'Onde o caso entra no funil. Ex.: cliente que já chegou com o contrato assinado pode entrar em Documentos.'), etapa))],
      montar: () => ['adv caso novo', nome.value.trim() ? `--nome ${aspas(nome.value.trim())}` : '--nome "<nome>"', `--beneficio ${ben}`, fase.value !== 'administrativa' ? `--fase ${fase.value}` : '', etapa.value !== 'contato' ? `--etapa ${etapa.value}` : '', ap.value.trim() ? `--apelido ${aspas(ap.value.trim())}` : ''].filter(Boolean).join(' '),
      resumo: () => [['Beneficiário', nome.value.trim()], ['Apelido', ap.value.trim() || (nome.value.trim() ? 'o adv escolhe pelo nome' : '')], ['Benefício', nomeBeneficio(ben)], ['Fase', FASES.find(([k]) => k === fase.value)[1]], ['Etapa', nomeEtapa(etapa.value)]],
      pendencia: () => (nome.value.trim() ? '' : 'o nome do beneficiário'),
      aviso: 'O painel não cria caso: rode o comando no terminal do escritório. O nome não fica guardado no navegador.',
    });
  }
  /** Novo caso gravado pelo painel (ação caso_novo). O nome vai ao adv e fica no caso; o navegador não guarda. */
  function novoCasoNoPainel(etapaInicial, contato, opts = {}) {
    const advogada = SESSAO?.papel === 'advogada';
    const permitidas = Object.keys(N.ETAPAS).filter((k) => k !== 'encerrado' && (advogada || Object.keys(N.ETAPAS).indexOf(k) < Object.keys(N.ETAPAS).findIndex((e) => N.PORTOES[e])));
    let ben = 'aposentadoria';
    const nome = el('input', { required: true, maxlength: '120', autocomplete: 'off', value: contato ? semFict(contato.nome || '') : '' });
    const ap = el('input', { maxlength: '40', placeholder: 'Ex.: Maria (BPC)' });
    const tel = contato ? null : el('input', { maxlength: '30', inputmode: 'tel', autocomplete: 'off', placeholder: 'Opcional: confere caso repetido' });
    const cartoes = el('div', { slot: 'beneficio-cartoes', role: 'radiogroup', 'aria-label': 'Benefício' }, Object.entries(N.BENEFICIOS).map(([k, v]) => el('button', { type: 'button', role: 'radio', 'aria-checked': String(k === ben), 'data-v': k,
      on: { click: () => { ben = k; for (const b of cartoes.children) b.setAttribute('aria-checked', String(b.dataset.v === k)); } } }, icone((BEN_INFO[k] || [])[0] || 'folder-open'), el('strong', { text: v }), el('span', { class: 'peq suave', text: (BEN_INFO[k] || [])[1] || '' }))));
    const FASES = [['administrativa', 'Administrativa'], ['judicial', 'Judicial'], ['planejamento', 'Planejamento']];
    const fase = el('select', { slot: 'select' }, FASES.map(([k, v]) => el('option', { value: k, text: v, selected: opts.numero ? k === 'judicial' : k === 'administrativa' })));
    const etapa = el('select', { slot: 'select' }, permitidas.map((k) => el('option', { value: k, text: nomeEtapa(k), selected: k === (permitidas.includes(etapaInicial) ? etapaInicial : 'contato') })));
    const mesmo = el('input', { type: 'checkbox' });
    dialogo({
      titulo: contato ? `Novo caso para ${semFict(contato.nome) || 'o contato'}` : 'Novo caso', confirmar: 'Criar caso',
      descricao: opts.numero ? `Ao criar, vincula automaticamente o processo ${opts.numero} ao caso.` : contato ? 'O caso nasce ligado a esta conversa: o telefone vem do contato.' : 'Entra na etapa escolhida (padrão: Contato). O adv avisa se já há caso com o mesmo nome ou telefone.',
      campos: [campo('Nome do beneficiário', nome), campo('Apelido (o que a equipe vê no painel)', ap), tel ? campo('Telefone', tel) : null,
        el('div', { style: 'display:grid;gap:6px' }, el('span', { style: 'font-weight:500', text: 'Benefício' }), cartoes),
        el('div', { style: 'display:grid;grid-template-columns:1fr 1fr;gap:10px' }, campo('Fase', fase), campo('Etapa', etapa)),
        advogada ? null : el('p', { class: 'peq suave', text: 'Depois da Triagem, só a advogada abre caso (pularia um portão).' }),
        el('label', { class: 'linha peq' }, mesmo, 'É outro caso da mesma pessoa: criar mesmo com caso parecido')],
      comando: () => 'adv caso novo',
      pedido: () => ({ acao: 'caso_novo', nome: nome.value.trim(), apelido: ap.value.trim(), beneficio: ben, fase: fase.value, etapa: etapa.value, telefone: tel ? tel.value.trim() : '', contato: contato?.id || null, mesmo_assim: mesmo.checked }),
      depois: opts.numero ? async (r) => {
        if (r?.resultado?.caso) await fazer('', { acao: 'caso_processo', caso: r.resultado.caso, tipo: 'judicial', numero: opts.numero }).catch(() => {});
      } : null,
    });
  }
  /** Máscara de digitação e regra de formato para CPF, telefone e e-mail (espelha ferramentas/lib/nucleo/validar.mjs;
   *  o servidor confere de novo e recusa). Item 1 da validação dos campos, 06/12/2026. */
  const MASCARAS_CAMPO = {
    cpf: (v) => { const d = String(v).replace(/\D/g, '').slice(0, 11); let s = d.slice(0, 3); if (d.length > 3) s += '.' + d.slice(3, 6); if (d.length > 6) s += '.' + d.slice(6, 9); if (d.length > 9) s += '-' + d.slice(9, 11); return s; },
    telefone: (v) => { const d = String(v).replace(/\D/g, '').slice(0, 11); if (d.length <= 2) return d; const corte = d.length > 10 ? 7 : 6; return d.length <= corte ? `(${d.slice(0, 2)}) ${d.slice(2)}` : `(${d.slice(0, 2)}) ${d.slice(2, corte)}-${d.slice(corte)}`; },
  };
  function cpfValidoTela(cpf) {
    const d = String(cpf || '').replace(/\D/g, '');
    if (d.length !== 11 || /^(\d)\1{10}$/.test(d)) return false;
    const dv = (n) => { let soma = 0; for (let i = 0; i < n; i++) soma += Number(d[i]) * (n + 1 - i); const r = (soma * 10) % 11; return r === 10 ? 0 : r; };
    return dv(9) === Number(d[9]) && dv(10) === Number(d[10]);
  }
  /** Motivo de recusa de um campo digitado, ou '' (vazio pode: é apagar). */
  function erroCampoTela(c, valor) {
    const t = String(valor ?? '').trim();
    if (!t) return '';
    if (c === 'cpf') { const d = t.replace(/\D/g, ''); return cpfValidoTela(t) ? '' : (d.length < 11 ? 'CPF incompleto' : 'CPF não confere (dígitos verificadores)'); }
    if (c === 'telefone') { let d = t.replace(/\D/g, ''); if ((d.length === 12 || d.length === 13) && d.startsWith('55')) d = d.slice(2); const ok = (d.length === 10 || d.length === 11) && Number(d.slice(0, 2)) >= 11 && (d.length === 10 || d[2] === '9') && !/^(\d)\1+$/.test(d); return ok ? '' : 'Telefone precisa de DDD e 10 ou 11 dígitos'; }
    if (c === 'email') return /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(t) && t.length <= 254 ? '' : 'E-mail sem formato válido (falta @ ou domínio)';
    return '';
  }
  /**
   * Editar os dados do caso (ação caso_campos). Só vai o que mudou. A advogada recebe e edita os campos pessoais (Lote B);
   * para a equipe, chegam como "preenchido" (ou com os 2 últimos dígitos): em branco, fica como está; escrito, substitui.
   * Contrato só a advogada.
   */
  function editarDados(k, grupo = 'cliente') {
    const x = k.detalhe || (MODO_API ? null : { dados: {}, contrato: null });
    if (!x?.dados) { avisar('Lendo o caso… tente de novo em um instante.'); return; }
    const atuais = x.dados[grupo] || {};
    const pessoal = (v) => typeof v === 'string' && (v === 'preenchido' || v.startsWith('•'));
    const entradas = Object.entries(NOMES_CAMPOS[grupo]).map(([c, rot]) => {
      const v = atuais[c];
      const inp = CAMPOS_SIM_NAO.includes(c)
        ? el('select', { slot: 'select', 'data-campo': c }, [['', '—'], ['sim', 'Sim'], ['não', 'Não']].map(([o, t]) => el('option', { value: o, text: t, selected: (v === true && o === 'sim') || (v === false && o === 'não') || (v !== true && v !== false && o === '') })))
        : el('input', { 'data-campo': c, maxlength: '300', autocomplete: 'off', type: CAMPOS_DATA_TELA.includes(c) ? 'date' : 'text', value: pessoal(v) ? '' : String(v ?? ''), placeholder: pessoal(v) ? `${v === 'preenchido' ? 'preenchido' : v} · em branco fica como está` : '' });
      inp._inicial = inp.value;
      if (MASCARAS_CAMPO[c] || c === 'email') {
        const aviso = el('span', { class: 'peq', 'data-estado': 'pendente', role: 'alert', hidden: true });
        const conferir = () => { const e = erroCampoTela(c, inp.value); inp.setAttribute('aria-invalid', String(Boolean(e))); aviso.textContent = e; aviso.hidden = !e; };
        if (MASCARAS_CAMPO[c]) inp.addEventListener('input', () => { inp.value = MASCARAS_CAMPO[c](inp.value); });
        inp.addEventListener('blur', conferir);
        return el('div', {}, campo(rot, inp), aviso);
      }
      return campo(rot, inp);
    });
    const ct = x.contrato || {};
    dialogo({
      titulo: `${{ cliente: 'Dados do cliente', beneficio: 'Dados do benefício', contrato: 'Dados do contrato' }[grupo]}: ${semFict(k.apelido)}`, confirmar: 'Gravar',
      descricao: 'Só o que você mudar é gravado; cada mudança fica no registro do caso (quem, quando, de e para).',
      campos: [
        grupo !== 'beneficio' && ct.pacote_aprovado_por && !ct.assinado_em ? el('p', { class: 'peq', 'data-estado': 'pendente', text: 'O pacote de contratação já foi aprovado: mudar nome, documentos, qualificação, modelo ou honorários derruba a aprovação, e o pacote precisa ser refeito.' }) : null,
        grupo === 'contrato' && ct.assinado_em ? el('p', { class: 'peq', 'data-estado': 'pendente', text: 'Contrato assinado: modelo e honorários não mudam mais (faça um aditivo).' }) : null,
        el('div', { style: 'display:grid;grid-template-columns:1fr 1fr;gap:10px' }, entradas)],
      comando: () => `adv caso ${grupo} --caso casos/${k.id} --<campo> <valor>`,
      checar: () => {
        const erros = [];
        for (const inp of document.querySelectorAll('dialog [data-campo]')) {
          const c = inp.dataset.campo;
          if (inp.value === inp._inicial || (inp.value === '' && pessoal(atuais[c]))) continue;
          if (grupo === 'cliente') { const e = erroCampoTela(c, inp.value); if (e) erros.push(e); }
        }
        return erros.length ? `Corrija antes de gravar: ${erros[0]}.` : '';
      },
      pedido: () => {
        const valores = {};
        for (const inp of document.querySelectorAll('dialog [data-campo]')) if (inp.value !== inp._inicial && !(inp.value === '' && pessoal(atuais[inp.dataset.campo]))) valores[inp.dataset.campo] = inp.value;
        if (!Object.keys(valores).length) throw new Error('Nada mudou.');
        return { acao: 'caso_campos', caso: k.id, grupo, valores };
      },
    });
  }
  /** Arquivar (com motivo) ou desarquivar: só a advogada; o adv recusa com prazo aberto ou compromisso por vir. */
  function arquivarCaso(k, desfazer = false) {
    if (desfazer) return fazer(`adv caso arquivar --caso casos/${k.id} --desfazer --por "<seu nome>"`, { acao: 'caso_arquivar', caso: k.id, desfazer: true }).catch(() => {});
    const motivo = el('input', { required: true, maxlength: '200', placeholder: 'Ex.: desistiu do pedido; sem direito por ora' });
    dialogo({
      titulo: `Arquivar ${semFict(k.apelido)}?`, confirmar: 'Arquivar',
      descricao: 'O caso sai do funil e das listas e fica em Casos › Arquivados, na mesma etapa. Dá para desarquivar. Com prazo aberto ou compromisso por vir, o adv não arquiva.',
      campos: [campo('Motivo', motivo)],
      comando: () => `adv caso arquivar --caso casos/${k.id} --motivo "…" --por "<seu nome>"`,
      pedido: () => ({ acao: 'caso_arquivar', caso: k.id, motivo: motivo.value.trim() }),
    });
  }
  /** Excluir caso (Lote B): vai inteiro para a lixeira (restaura em Gestão › Lixeira); a prévia do adv diz o que vai junto. */
  async function excluirCaso(k) {
    if (!MODO_API) return fazer(`adv caso excluir --caso casos/${k.id} --confirmar "${k.apelido}" --por "<seu nome>"`);
    let pr;
    try { pr = (await api('/api/acao', { method: 'POST', headers: { 'Content-Type': 'application/json', 'X-CSRF': SESSAO?.csrf || '', 'Idempotency-Key': chaveNova() }, body: JSON.stringify({ acao: 'caso_excluir', caso: k.id, previa: true }) })).resultado; }
    catch (e) { avisar(`Não consegui conferir o caso: ${e.message}`, null, null, true); return; }
    const conf = el('input', { required: true, maxlength: '60', autocomplete: 'off', placeholder: semFict(k.apelido) });
    const motivo = el('input', { maxlength: '300', placeholder: 'Ex.: duplicado; aberto no cliente errado' });
    dialogo({
      titulo: `Excluir ${semFict(k.apelido)}?`, perigo: true, confirmar: 'Mandar para a lixeira',
      descricao: 'O caso vai inteiro para a lixeira (pasta, documentos e histórico) e sai do funil. Dá para restaurar em Gestão › Lixeira; apagar de vez é lá, só a advogada.',
      campos: [(pr.avisos || []).length ? el('p', { class: 'peq', 'data-estado': 'pendente', text: `Atenção: ${pr.avisos.join('; ')}.` }) : null,
        campo('Motivo (opcional)', motivo), campo(`Para confirmar, digite o apelido: ${k.apelido}`, conf)].filter(Boolean),
      comando: () => `adv caso excluir --caso casos/${k.id} --confirmar "${k.apelido}" --por "<seu nome>"`,
      pedido: () => ({ acao: 'caso_excluir', caso: k.id, confirmacao: conf.value, ...(motivo.value.trim() ? { motivo: motivo.value.trim() } : {}) }),
    });
  }
  /** Casos arquivados (decisão de 03/12/2026): fora do funil, na mesma etapa; abrir ou desarquivar (só a advogada). */
  function telaArquivados() {
    const l = D.arquivados || [];
    return [el('div', { slot: 'toolbar' }, el('h1', {}, 'Arquivados', ' ', contagem(l.length))),
      l.length ? el('div', { slot: 'record-table-frame' }, el('table', { slot: 'record-table', 'data-compacta': true, 'data-cartoes': '' },
        el('thead', {}, el('tr', {}, ['Caso', 'Etapa', 'Arquivado', 'Motivo', ''].map((t) => el('th', { scope: 'col' }, t || el('span', { class: 'sr', text: 'Ações' }))))),
        el('tbody', {}, l.map((a) => el('tr', {},
          el('td', {}, el('strong', {}, ...fict(a.apelido)), el('span', { class: 'suave', text: ` · ${nomeBeneficio(a.beneficio)}` })),
          el('td', { text: nomeEtapa(a.etapa) }),
          el('td', { class: 'suave', text: `${dataBR(a.em)}${a.por ? ` · ${semFict(a.por).split(' ')[0]}` : ''}` }),
          el('td', { class: 'suave', text: a.motivo || '—' }),
          el('td', { style: 'text-align:right' }, botao('Desarquivar', { escrita: true, advogada: true, variante: 'fantasma', icone: 'archive-arrow-up', on: { click: () => arquivarCaso(a, true) } })))))))
        : vazio('Nenhum caso arquivado.', null, 'os casos que a advogada arquivou (adv caso arquivar): saem do funil, dos prazos e da agenda e voltam na mesma etapa ao desarquivar.')];
  }
  /**
   * Lançar prazo (item 113; LíderHub: predefinições + "Outra"): os prazos comuns (nomes.json PRAZOS = PRAZOS_COMUNS da
   * lib) em botões, e "Outro" com dias e contagem. Monta dois comandos: o adv prazo calcula o vencimento (dias úteis com
   * os feriados nacionais) e o adv caso prazo lança no caso. O painel não calcula nem lança.
   */
  function lancarPrazo(k) {
    const P = N.PRAZOS || {};
    let tipo = Object.keys(P)[0] || 'outro';
    const intim = el('input', { type: 'date', value: HOJE, max: HOJE });
    const venc = el('input', { type: 'date', min: HOJE });
    const dias = el('input', { type: 'number', min: '1', max: '365', value: '15' });
    const contagem = el('select', { slot: 'select' }, [['uteis', 'dias úteis'], ['corridos', 'dias corridos']].map(([v, t]) => el('option', { value: v, text: t })));
    const descOutro = el('input', { maxlength: '120', placeholder: 'Ex.: Manifestação sobre o laudo' });
    const outro = el('div', { style: 'display:grid;gap:10px', hidden: true }, campo('O que é', descOutro), el('div', { style: 'display:grid;grid-template-columns:110px 1fr;gap:10px' }, campo('Dias', dias), campo('Contagem', contagem)));
    const botoes = el('div', { slot: 'tipo-botoes', 'data-largo': true, role: 'radiogroup', 'aria-label': 'Prazo' }, [...Object.entries(P), ['outro', { nome: 'Outro' }]].map(([v, p]) => el('button', { type: 'button', role: 'radio', 'aria-checked': String(v === tipo), 'data-v': v, title: p.fonte || 'Dias e contagem à sua escolha',
      on: { click: () => { tipo = v; for (const b of botoes.children) b.setAttribute('aria-checked', String(b.dataset.v === v)); outro.hidden = v !== 'outro'; } } }, el('strong', { text: p.nome }), el('span', { class: 'peq suave', text: p.dias ? `${p.dias} dias ${p.contagem === 'uteis' ? 'úteis' : 'corridos'}` : 'dias à escolha' }))));
    const p = () => (tipo === 'outro' ? null : P[tipo]);
    const descricao = () => (p() ? p().nome : descOutro.value.trim());
    const justica = () => (p()?.justica ? ` --justica ${p().justica}` : '');
    dialogoComando({
      titulo: 'Lançar prazo', descricao: MODO_API ? `No caso ${semFict(k.apelido)}. O adv conta o vencimento e lança no caso, a conferir.` : `No caso ${semFict(k.apelido)}. Rode os dois comandos no terminal: o primeiro diz o vencimento, que você põe no campo para o segundo lançar no caso.`,
      campos: [el('div', { style: 'display:grid;gap:6px' }, el('span', { style: 'font-weight:500', text: 'Prazo' }), botoes), outro,
        MODO_API ? campo('Data da intimação', intim) : el('div', { style: 'display:grid;grid-template-columns:1fr 1fr;gap:10px' }, campo('Data da intimação', intim), campo('Vencimento (do 1º comando)', venc))],
      montar: () => [
        `adv prazo --intimacao ${intim.value || '<AAAA-MM-DD>'} ${p() ? `--tipo ${tipo}` : `--dias ${dias.value || 'N'} --contagem ${contagem.value}`}${justica()}`,
        `adv caso prazo --caso casos/${k.id} --descricao ${aspas(descricao() || '<o que é>')} --vencimento ${MODO_API ? '<o que o 1º comando contar>' : venc.value || '<vencimento>'}${justica()} --origem ${aspas(`intimação de ${dataBR(intim.value)}`)} --por ${aspas(D.usuario?.nome || '')}`,
      ].join('\n'),
      resumo: () => [['Prazo', descricao()], ['Conta', p() ? `${p().dias} dias ${p().contagem === 'uteis' ? 'úteis' : 'corridos'}` : `${dias.value || '?'} ${contagem.value === 'uteis' ? 'dias úteis' : 'dias corridos'}`], ['Fundamento', p()?.fonte || ''], ['Intimação', dataBR(intim.value)], ['Vencimento', venc.value ? dataBR(venc.value) : 'depois do 1º comando']],
      pendencia: () => (!intim.value ? 'a data da intimação' : !p() && !descOutro.value.trim() ? 'o que é o prazo' : ''),
      aviso: 'Prazo é estimativa até alguém conferir: feriado local e portaria de suspensão não entram na conta. O painel não lança: rode no terminal.',
      rodar: { rotulo: 'Lançar o prazo', icone: 'hourglass', aviso: 'Prazo é estimativa até alguém conferir: feriado local e portaria de suspensão não entram na conta.',
        pedido: () => ({ acao: 'prazo_lancar', caso: k.id, intimacao: intim.value, descricao: descricao(), ...(p() ? { tipo } : { dias: Number(dias.value), contagem: contagem.value }) }) },
    });
  }
  /** Novo compromisso (item 14): tipo em botões, data, hora e local; monta `adv agenda add`. */
  function novoCompromisso(data = HOJE, k = null) {
    let tipo = 'atendimento';
    const tipos = el('div', { slot: 'tipo-botoes', role: 'radiogroup', 'aria-label': 'Tipo' }, Object.entries(N.COMPROMISSOS).map(([v, t]) => el('button', { type: 'button', role: 'radio', 'aria-checked': String(v === tipo), on: { click: (e) => { tipo = v; for (const b of tipos.children) b.setAttribute('aria-checked', String(b === e.currentTarget)); } } },
      icone({ atendimento: 'users', retorno: 'rotate-ccw', pericia_medica: 'stamp', avaliacao_social: 'user-check', audiencia: 'gavel', entrevista_rural: 'landmark', outro: 'calendar' }[v] || 'calendar'), t)));
    const casoSel = el('select', { slot: 'select' }, ativos().map((c) => el('option', { value: c.id, text: semFict(c.apelido), selected: k?.id === c.id })));
    const dia = el('input', { type: 'date', value: data, min: HOJE });
    const hora = el('input', { type: 'time' });
    const local = el('input', { maxlength: '120', placeholder: 'Ex.: Justiça Federal, sala 2' });
    dialogoComando({
      titulo: 'Novo compromisso', descricao: 'Perícia, audiência, atendimento… O adv controla os avisos ao cliente (7 e 1 dia antes).',
      campos: [campo('Caso', casoSel), el('div', { style: 'display:grid;gap:6px' }, el('span', { style: 'font-weight:500', text: 'Tipo' }), tipos), el('div', { style: 'display:grid;grid-template-columns:1fr 1fr;gap:10px' }, campo('Data', dia), campo('Hora', hora)), campo('Local', local)],
      montar: () => ['adv agenda add', `--caso casos/${casoSel.value}`, `--tipo ${tipo}`, `--data ${dia.value || '<AAAA-MM-DD>'}`, hora.value ? `--hora ${hora.value}` : '', local.value.trim() ? `--local ${aspas(local.value.trim())}` : ''].filter(Boolean).join(' '),
      aviso: 'O painel não cria compromisso: rode no terminal. Depois, "Atualizar agora" traz para a Agenda.',
      pendencia: () => (!casoSel.value ? 'o caso' : !dia.value ? 'a data' : ''),
      rodar: { rotulo: 'Agendar', icone: 'calendar-plus', aviso: '',
        pedido: () => ({ acao: 'agenda_novo', caso: casoSel.value, tipo, data: dia.value, ...(hora.value ? { hora: hora.value } : {}), ...(local.value.trim() ? { local: local.value.trim() } : {}) }) },
    });
  }

  // ---------- navegação ----------
  // Rotinas, Execuções e Lixeira saíram de Ajustes para Operações (03/12/2026): o endereço antigo (favorito, aviso) troca de lugar.
  // Documentos, Modelos e Contratos saíram de Casos para a seção Documentos (03/12/2026): o mesmo vale para eles.
  const rota = () => {
    if (/^#\/config\/(rotinas|execucoes|lixeira|automacoes)\b/.test(location.hash)) history.replaceState(null, '', location.hash.replace('#/config/', '#/operacoes/'));
    // Equipe de IA (decisão do dono, 04/12/2026): especialistas, execuções e automações saíram de Gestão.
    if (/^#\/operacoes\/(especialistas|execucoes|automacoes)\b/.test(location.hash)) history.replaceState(null, '', location.hash.replace('#/operacoes/', '#/equipe/'));
    const v = /^#\/casos\/(documentos|contratos|modelos)(?=$|[/?])/.exec(location.hash);
    if (v) history.replaceState(null, '', location.hash.replace(`#/casos/${v[1]}`, v[1] === 'documentos' ? '#/documentos/faltando' : `#/documentos/${v[1]}`));
    return rota0();
  };
  const rota0 = () => (location.hash.replace(/^#\/?/, '').split('?')[0] || 'escritorio/hoje').split('/').map((p) => { try { return decodeURIComponent(p); } catch { return ''; } });
  const ir = (r) => { location.hash = '#/' + r; };

  function secoes() {
    const urg = ativos().filter((c) => estadoCaso(c) === 'urgente').length;
    const naFila = D.contatos.filter((c) => c.estado === 'pessoa');
    const ag = dadosAgenda();
    const prazosUrg = ag.prazos.filter((p) => p.nivel === 'urgente').length;
    const semConf = ag.prazos.filter((p) => !p.conferido).length;
    const pendAgenda = ag.agenda.filter((e) => e.a_confirmar || avisoDevido(e)).length;
    return [
      { id: 'escritorio', nome: 'Início', icone: 'layout-dashboard', grupos: [{ itens: [
        { id: 'hoje', nome: 'Hoje', icone: 'sun' },
        { id: 'como-funciona', nome: 'Como funciona', icone: 'workflow' },
        ...(passosPendentes().length ? [{ id: 'primeiros-passos', nome: 'Primeiros passos', icone: 'milestone', n: passosPendentes().length, estado: 'novo', linha: `${passos().length - passosPendentes().length} de ${passos().length} feitos` }] : []),
      ] }] },
      { id: 'atendimento', nome: 'Conversas', curto: 'Conversas', /* 04/12/2026: um nome só (o cabeçalho dizia Atendimento; o trilho e a página, Conversas) */ icone: 'message-circle', n: naFila.length, estado: naFila.some((c) => c.urgente) ? 'urgente' : (naFila.length ? 'pendente' : null), grupos: [{ itens: [
        { id: 'todas', nome: 'Caixa de conversas', icone: 'inbox' },
        { id: 'contatos', nome: 'Contatos', icone: 'users' },
        { id: 'mensagens', nome: 'Mensagens prontas', icone: 'message-square-text' },
        { id: 'agendadas', nome: 'Agendadas', icone: 'calendar-clock' },
      ] }] },
      { id: 'casos', nome: 'Casos', icone: 'folder-open', grupos: [
        { itens: [{ id: 'todos', nome: 'Casos ativos', icone: 'list', n: ativos().length },
        { id: 'funil', nome: 'Funil dos casos', icone: 'square-kanban', n: ativos().length, rota: 'escritorio/funil' },
        ...lerVisoes().map((v) => ({ id: `funil/v/${v.id}`, rota: `escritorio/funil/v/${v.id}`, nome: v.nome, icone: ICONES_VISAO.includes(v.icone) ? v.icone : 'list', sub: true, visao: v.id })),
        ] },
        { nome: 'Pedem atenção', itens: [
          { id: 'aguarda', nome: aguardandoQuem(), icone: 'stamp', n: ativos().filter((c) => atencao(c)?.ordem === 2).length || null, estado: ativos().some((c) => atencao(c)?.ordem === 2) ? 'pendente' : null },
          { id: 'urgentes', nome: 'Urgentes', icone: 'triangle-exclamation-point', n: urg, estado: urg ? 'urgente' : null },
          { id: 'parados', nome: 'Acima da meta da etapa', icone: 'hourglass', n: ativos().filter(acimaDaMeta).length || null },
          { id: 'sem-acao', nome: 'Sem próxima ação', icone: 'circle-dashed', n: ativos().filter((c) => !c.proxima_acao?.descricao).length || null },
        ] },
        { nome: 'Fora do funil', itens: [
          { id: 'encerrados', nome: 'Encerrados', icone: 'circle-check', n: D.casos.filter((c) => c.etapa === 'encerrado').length || null },
          { id: 'arquivados', nome: 'Arquivados', icone: 'archive', n: (D.arquivados || []).length || null },
        ] },
      ] },
      // Documentos (decisão do dono, 03/12/2026): seção própria, logo depois de Casos. O número é o que chegou e falta
      // organizar; Modelos de peças e Contratos vieram de Casos.
      { id: 'documentos', nome: 'Documentos', icone: 'files', n: docsAOrganizar() || null, estado: docsAOrganizar() ? 'novo' : null, grupos: [
        { itens: [
          { id: 'organizar', nome: 'A organizar', icone: 'inbox', n: docsAOrganizar() || null, estado: docsAOrganizar() ? 'novo' : null, linha: docsAOrganizar() ? `${ativos().filter((c) => c.documento_novo).length} caso(s)` : 'nada chegou' },
          { id: 'faltando', nome: 'Faltando', icone: 'file-exclamation-point', n: ativos().filter((c) => c.documentos_pendentes?.length).length || null, linha: 'o que pedir ao cliente' },
          { id: 'todos', nome: 'Todos os documentos', icone: 'search' },
        ] },
        { nome: 'Peças e contratos', itens: [
          { id: 'modelos', nome: 'Modelos de peças', icone: 'layout-dashboard' },
          { id: 'contratos', nome: 'Contratos', icone: 'signature' },
        ] },
      ] },
      { id: 'prazos', nome: 'Prazos', icone: 'calendar-clock', n: prazosUrg, estado: prazosUrg ? 'urgente' : null, grupos: [{ itens: [
        { id: 'agenda', nome: 'Agenda (14 dias)', icone: 'calendar', n: pendAgenda || null, estado: pendAgenda ? 'pendente' : null, linha: pendAgenda ? `${pendAgenda} a confirmar ou avisar` : `${ag.agenda.length} compromisso${ag.agenda.length === 1 ? '' : 's'}, em dia` },
        { id: 'sem-conferencia', nome: 'Sem conferência', icone: 'shield', n: semConf || null, estado: semConf ? 'pendente' : null, linha: semConf ? 'confira feriado e portaria' : 'tudo conferido' },
        { id: 'intimacoes', nome: 'Intimações (DJEN)', icone: 'scale', n: intimacoesPendentes() || null, estado: intimacoesPendentes() ? 'urgente' : null, linha: linhaIntimacoes() },
      ] }] },
      { id: 'aprovacoes', nome: 'Aprovações', icone: 'stamp', n: pendentes().length, estado: pendentes().length ? 'pendente' : null, grupos: [{ itens: [
        { id: 'pendentes', nome: 'Pendentes', icone: 'file-pen-line', n: pendentes().length, estado: pendentes().length ? 'pendente' : null, linha: pendentes().length ? (ehAdvogada() ? 'esperando a sua decisão' : 'esperando a advogada') : (ehAdvogada() ? 'nada esperando você' : 'nada esperando a advogada') },
        { id: 'registro', nome: 'Registro', icone: 'scroll-text', n: E.aprovados.size || null },
      ] }] },
      // Marketing (decisão do dono, 02/12/2026): campanhas de anúncio do escritório; o pacote vai para a conta claude publicar.
      { id: 'marketing', nome: 'Marketing', icone: 'megaphone', grupos: [{ itens: [
        { id: 'anuncios', nome: 'Anúncios', icone: 'target', n: E.mkt?.lista?.filter((c) => c.estado === 'rascunho').length || null, linha: 'Facebook e Instagram, conversa no WhatsApp' },
      ] }] },
      // Gestão (decisão do dono, 04/12/2026; era Operações): os números e a central do escritório. O que está no ar, as rotinas com "Rodar agora",
      // o que a equipe de IA rodou e a lixeira (saíram de Ajustes › Acompanhar). Só a advogada roda; a equipe vê.
      // Equipe de IA (decisão do dono, 04/12/2026; como a seção Agentes do LíderHub): quem trabalha e o que rodou.
      { id: 'equipe', nome: 'Equipe de IA', curto: 'Equipe', icone: 'bot', grupos: [{ itens: [
        { id: 'especialistas', nome: 'Especialistas', icone: 'users' },
        { id: 'execucoes', nome: 'Execuções', icone: 'list-checks' },
        { id: 'automacoes', nome: 'Automações', icone: 'repeat' },
      ] }] },
      // No celular, Gestão sai da barra de baixo e fica no menu da conta.
      { id: 'operacoes', nome: 'Gestão', soLargo: true, icone: 'activity', n: problemasDeOperacao().length || null, estado: problemasDeOperacao().some((p) => p.estado === 'urgente') ? 'urgente' : problemasDeOperacao().length ? 'pendente' : null, grupos: [{ nome: 'Operação', itens: [
        { id: 'agora', nome: 'Agora', icone: 'activity', n: problemasDeOperacao().length || null, estado: problemasDeOperacao().length ? 'pendente' : null, linha: problemasDeOperacao()[0]?.t || 'tudo em ordem' },
        { id: 'rotinas', nome: 'Rotinas', icone: 'timer' },
        { id: 'lixeira', nome: 'Lixeira', icone: 'trash' },
      ] }, { nome: 'Números', itens: [
        { id: 'producao', nome: 'Produção', icone: 'gauge', rota: 'escritorio/producao' },
        { id: 'relatorio', nome: 'Atendimento', icone: 'chart-column', rota: 'atendimento/relatorio' },
        { id: 'ia', nome: 'Uso de IA', icone: 'cpu', rota: 'escritorio/ia' },
      ] }] },
      { id: 'config', nome: 'Ajustes', curto: 'Ajustes', /* 04/12/2026: um nome só (era Configurações no submenu) */ icone: 'settings', soLargo: true, grupos: [
        // Item 188 (LíderHub: trilho com rótulos de grupo e o avançado à parte): configurar, acompanhar e, embaixo, o técnico.
        { nome: 'Minha conta', itens: [{ id: 'conta', nome: 'Minha conta', icone: 'user' }, { id: 'alertas', nome: 'Alertas e sons', icone: 'volume-2' }] },
        { nome: 'Escritório', itens: [{ id: 'escritorio', nome: 'Escritório', icone: 'briefcase' }, { id: 'pessoas', nome: 'Pessoas e papéis', icone: 'users' }, { id: 'metas', nome: 'Metas e limites', icone: 'gauge' }] },
        { nome: 'Atendimento', itens: [{ id: 'atendimento', nome: 'Atendimento (WhatsApp)', icone: 'message-square-text' }, { id: 'lia', nome: 'Lia do painel', icone: 'sparkles' }] },
        { nome: 'Técnico', itens: [{ id: 'integracoes', nome: 'Integrações e chaves', icone: 'blocks' }, { id: 'mcp', nome: 'MCP', icone: 'plug' }, { id: 'sobre', nome: 'Sobre o painel', icone: 'info' }] },
      ] },
    ];
  }

  // ---------- casca ----------
  function estadoDaLeitura() {
    if (!D.atualizado_em) return { texto: '', estado: null, dica: '' };
    const velho = Date.now() - new Date(D.atualizado_em).getTime() > 120_000;
    if (E.falhaLeitura) return { texto: `sem atualizar desde ${hhmm(D.atualizado_em)}`, estado: 'pendente', dica: `A última leitura falhou (${E.falhaLeitura}). Os dados são de ${hhmm(D.atualizado_em)}; clique em Atualizar agora.` };
    if (velho && MODO_API) return { texto: `dados de ${hhmm(D.atualizado_em)}`, estado: 'pendente', dica: 'O painel relê a cada 30 segundos, e a última leitura já passou de 2 minutos. Clique em Atualizar agora.' };
    return { texto: `atualizado ${hhmm(D.atualizado_em)}`, estado: null, dica: `Dados lidos às ${hhmm(D.atualizado_em)}. O painel relê sozinho a cada 30 segundos.` };
  }
  function dataDoCabecalho() {
    const l = estadoDaLeitura();
    return el('span', { slot: 'header-data', class: 'suave peq', title: l.dica || null },
      `${SEMANA[new Date(`${HOJE}T12:00:00Z`).getUTCDay()]}, ${curta(HOJE)}`,
      l.texto ? el('span', { slot: 'header-leitura', 'data-estado': l.estado, text: ` · ${l.texto}` }) : null);
  }
  // Sem redesenhar: a hora e o estado mudam no lugar (a releitura sem novidade não redesenha a tela).
  setInterval(() => { const x = document.querySelector('[data-slot="header-data"]'); if (x && D) x.replaceWith(dataDoCabecalho()); }, 30_000);
  const lerUltimaRotaSecao = (id) => { try { return sessionStorage.getItem(`adv-trilho:${id}`) || ''; } catch { return ''; } };
  const guardarRotaSecao = (id, rotaStr) => { try { if (id && rotaStr) sessionStorage.setItem(`adv-trilho:${id}`, rotaStr); } catch { /* sem armazenamento */ } };
  const lerGruposRecolhidos = () => { try { const l = JSON.parse(localStorage.getItem('adv-grupos-menu') || '[]'); return new Set(Array.isArray(l) ? l : []); } catch { return new Set(); } };
  const gravarGruposRecolhidos = (conj) => { try { localStorage.setItem('adv-grupos-menu', JSON.stringify([...conj])); } catch { /* sem armazenamento */ } };
  function alternarGrupoMenu(chave, grupoEl, btnEl) {
    const conj = lerGruposRecolhidos();
    const recolher = !conj.has(chave);
    if (recolher) conj.add(chave); else conj.delete(chave);
    gravarGruposRecolhidos(conj);
    grupoEl?.toggleAttribute('data-recolhido', recolher);
    btnEl?.setAttribute('aria-expanded', String(!recolher));
    const ic = btnEl?.querySelector('.ic');
    if (ic) ic.replaceWith(icone(recolher ? 'chevron-right' : 'chevron-down'));
  }
  function casca(r) {
    const S = secoes();
    // Gestão (04/12/2026): o item diz onde mora (`rota`); os endereços antigos continuam valendo.
    const endereco = r.join('/');
    const rotaDe = (sc, i) => i.rota || `${sc.id}/${i.id}`;
    const [achada, achado] = S.flatMap((sc) => sc.grupos.flatMap((g) => g.itens).map((i) => [sc, i]))
      .filter(([sc, i]) => endereco === rotaDe(sc, i) || endereco.startsWith(`${rotaDe(sc, i)}/`))
      .sort((x, y) => rotaDe(...y).length - rotaDe(...x).length)[0] || [];
    const sec = achada || S.find((s) => s.id === r[0]) || S[0];
    // Uma conversa aberta (atendimento/<escopo>/<contato>) continua sendo a caixa.
    const item = achado || (sec.id === 'atendimento' ? sec.grupos[0].itens[0] : undefined);
    const rolTrilho = document.querySelector('[data-slot="app-rail"]')?.scrollTop || 0;
    const rolColuna = E.secAnterior === sec.id ? (document.querySelector('[data-slot="section-column"]')?.scrollTop || 0) : 0;
    E.secAnterior = sec.id;
    if (!casoDaRota(r) && r[0] !== 'lia') guardarRotaSecao(sec.id, r.map(encodeURIComponent).join('/'));
    const destinoTrilho = (s) => {
      if (s.id === sec.id) return `#/${s.id}`;
      const salva = lerUltimaRotaSecao(s.id);
      if (salva && (salva === s.id || salva.startsWith(`${s.id}/`) || s.grupos.some((g) => g.itens.some((i) => { const rt = rotaDe(s, i); return salva === rt || salva.startsWith(`${rt}/`); })))) return `#/${salva}`;
      return `#/${s.id}`;
    };

    const trilho = el('nav', { slot: 'app-rail', 'aria-label': 'Seções' },
      el('div', { slot: 'rail-marca', title: 'Marca provisória (a identidade virá do EDM)' }, 'ADV'),
      S.map((s) => el('a', { slot: 'rail-item', href: destinoTrilho(s), title: s.nome, 'aria-current': s.id === sec.id ? 'page' : null, 'data-so-largo': s.soLargo || null },
        icone(s.icone), s.curto || s.nome,
        s.curto && s.curto !== s.nome ? el('span', { class: 'sr', text: ` (${s.nome})` }) : null,
        s.n ? [el('span', { class: 'sr', text: ', ' }), contagem(s.n, s.estado)] : null)),
      el('div', { slot: 'rail-footer' },
        el('button', { type: 'button', slot: 'conta-botao', 'aria-haspopup': 'menu', 'aria-label': `${iniciais(D.usuario.nome)} — Conta: ${semFict(D.usuario.nome)}`, title: `${semFict(D.usuario.nome)} · ${D.usuario.papel}`, on: { click: (e) => abrirConta(e.currentTarget) } }, avatar(D.usuario.nome))));

    // A seção da trilha leva ao começo dela (auditoria do cabeçalho, 04/12/2026: antes era só texto).
    // A caixa é o começo de Conversas: sem trilha (com ela o cabeçalho passava da tela em 768 px).
    const noTitulo = sec.id === 'atendimento' && item?.id === 'todas' ? undefined : item;
    const naTrilha = noTitulo || (r[0] === 'casos' && r[1]);
    const titulo = el('div', { slot: 'header-titulo' }, naTrilha ? el('a', { 'data-trilha': '', href: `#/${sec.id}`, title: `Voltar ao começo de ${sec.nome}` }, sec.nome) : el('span', {}, sec.nome), noTitulo || r[0] === 'casos' && r[1] && !noTitulo ? el('span', { class: 'suave', 'data-trilha': '' }, ' › ') : null,
      noTitulo ? el('span', {}, noTitulo.nome) : (r[0] === 'casos' && caso(r[1]) ? el('span', {}, ...fict(caso(r[1]).apelido)) : null));
    const busca = el('input', { type: 'search', placeholder: 'Buscar caso pelo apelido', 'aria-label': 'Buscar caso pelo apelido', 'aria-keyshortcuts': '/', value: E.busca,
      on: {
        // Busca do cabeçalho (item 90): mostra resultados agrupados enquanto digita; Enter filtra o Funil.
        input: (ev) => { E.busca = ev.target.value; resultadosBusca(ev.target); },
        keydown: (ev) => {
          if (ev.key === 'Enter') { document.querySelector('[data-slot="busca-resultados"]')?.remove(); if (!(r[0] === 'escritorio' && r[1] === 'funil') && !(r[0] === 'casos' && !caso(r[1]))) ir('escritorio/funil'); else conteudo(rota()); }
          if (ev.key === 'Escape') { document.querySelector('[data-slot="busca-resultados"]')?.remove(); ev.target.blur(); }
          if (ev.key === 'ArrowDown') { const a = document.querySelector('[data-slot="busca-resultados"] a'); if (a) { ev.preventDefault(); a.focus(); } }
        },
        blur: () => setTimeout(() => { if (!document.activeElement?.closest('[data-slot="busca-resultados"]')) document.querySelector('[data-slot="busca-resultados"]')?.remove(); }, 150),
      } });
    // Auditoria de UX (05/12/2026): avisos num lugar só, o sino. Primeiros passos e avisos do painel entram nele.
    const cab = el('header', { slot: 'app-header' }, titulo,
      el('div', { slot: 'header-busca' }, icone('search'), busca, el('kbd', { slot: 'atalho', 'aria-hidden': 'true', title: 'Atalho: / ou Ctrl+K' }, '/')),
      el('div', { slot: 'header-acoes' },
        (() => { const b = botao('Buscar caso, contato ou modelo', { variante: 'fantasma', soIcone: true, icone: 'search', on: { click: abrirBuscaCelular } }); b.classList.add('so-celular'); return b; })(),
        botaoLia(),
        dataDoCabecalho(),
        MODO_API ? (() => { const b = botao(E.lendo ? 'Lendo…' : 'Atualizar agora', { variante: 'fantasma', soIcone: true, icone: 'rotate-ccw', disabled: E.lendo, on: { click: () => atualizar(true) } }); b.classList.add('so-largo'); return b; })() : null,
        pendentes().length ? el('a', { slot: 'button', class: 'so-celular', 'data-variante': 'contorno', href: '#/aprovacoes/pendentes', 'aria-label': `${pendentes().length} aprovações pendentes` }, icone('stamp'), el('span', { class: 'sr' }, 'Aprovações'), contagem(pendentes().length, 'pendente')) : null,
        botaoAjuda(r),
        botaoNotificacoes(),
        // No celular (auditoria de 03/12/2026): um botão só, o da conta, no lugar de Tema, Configurações e Sair (o menu tem os três).
        el('button', { slot: 'button', type: 'button', 'data-variante': 'fantasma', 'data-icone': true, class: 'so-celular', 'aria-label': `${iniciais(D.usuario.nome)} — Conta, tema e sair`, title: 'Conta', 'aria-haspopup': 'menu', on: { click: (e) => abrirConta(e.currentTarget) } }, avatar(D.usuario.nome, { p: true }))));

    const recolhidosG = lerGruposRecolhidos();
    const coluna = el('nav', { slot: 'section-column', 'aria-label': sec.nome }, el('div', { slot: 'section-titulo', text: sec.nome }),
      sec.grupos.filter((g) => g.itens.length).map((g) => {
        const chaveG = g.nome ? `${sec.id}:${g.nome}` : '';
        const temAtivo = g.itens.some((i) => item?.id === i.id);
        const recolhido = Boolean(chaveG && !temAtivo && recolhidosG.has(chaveG));
        return el('div', { slot: 'section-grupo', 'data-recolhido': recolhido || null },
          g.nome ? el('button', { type: 'button', slot: 'section-grupo-nome', 'aria-expanded': String(!recolhido),
            on: { click: (ev) => { const bt = ev.currentTarget; alternarGrupoMenu(chaveG, bt.closest('[data-slot="section-grupo"]'), bt); } } },
            el('span', { text: g.nome }), icone(recolhido ? 'chevron-right' : 'chevron-down')) : null,
          g.itens.map((i) => {
            const a = el('a', { slot: 'section-item', href: `#/${rotaDe(sec, i)}`, 'aria-current': item?.id === i.id ? 'page' : null, 'data-fase-futura': i.fase ? true : null, 'data-sub': i.sub || null, 'data-nome': i.nome, 'data-sem-icone': i.icone ? null : true, title: colunaRecolhida() ? i.nome : null },
              i.icone ? icone(i.icone) : null, i.icone ? null : el('span', { slot: 'section-item-letra', 'aria-hidden': 'true', text: i.nome.slice(0, 1).toUpperCase() }), i.linha ? el('span', { slot: 'section-item-texto' }, el('span', { text: i.nome }), el('span', { slot: 'section-item-linha', text: i.linha })) : el('span', { slot: 'section-item-nome', text: i.nome }), i.n ? contagem(i.n, i.estado) : (i.fase ? el('span', { slot: 'contagem', title: `Entra na fase ${i.fase}` }, `F${i.fase}`) : null));
            // Visão salva na coluna (item 129; LíderHub: alça grip-vertical "Reordenar <nome>"): arrastar ou setas.
            return i.visao ? alcaVisao(a, i) : a;
          }));
      }), botaoRecolherColuna());
    const abas = el('nav', { slot: 'tabs-secao', 'aria-label': `${sec.nome} (atalhos)` },
      sec.grupos.flatMap((g) => g.itens).map((i) => el('a', { href: `#/${rotaDe(sec, i)}`, 'aria-current': item?.id === i.id ? 'page' : null }, i.nome, i.n ? contagem(i.n, i.estado) : null)));
    const frame = el('div', { slot: 'app-frame', 'data-sem-coluna': sec.semColuna || null, 'data-coluna-recolhida': colunaRecolhida() || null, 'data-conversa': sec.id === 'atendimento' && item?.id === 'todas' && r[2] ? true : null, 'data-tem-abas': sec.grupos.length && r[0] !== 'casos' ? true : null },
      trilho, cab, coluna, sec.grupos.length ? abas : null, el('main', { slot: 'conteudo', id: 'conteudo', tabindex: '-1' }));
    // Auditoria de UX (04/12/2026): quem usa o teclado pula o trilho e a coluna (aparece só com o foco).
    const pular = el('a', { slot: 'pular-conteudo', href: '#conteudo', on: { click: (e) => { e.preventDefault(); document.getElementById('conteudo')?.focus(); } } }, 'Pular para o conteúdo');
    raiz.replaceChildren(pular, frame);
    frame.querySelector('[data-slot="app-rail"]').scrollTop = rolTrilho;
    if (rolColuna) frame.querySelector('[data-slot="section-column"]').scrollTop = rolColuna;
    const rolarAtivo = (barra, sel) => {
      const ativo = barra?.querySelector(sel);
      if (!ativo || barra.scrollWidth <= barra.clientWidth) return;
      const alvo = ativo.offsetLeft - (barra.clientWidth - ativo.offsetWidth) / 2;
      barra.scrollLeft = Math.max(0, Math.min(barra.scrollWidth - barra.clientWidth, alvo));
    };
    const barraBaixo = frame.querySelector('[data-slot="app-rail"]');
    const abasTopo = frame.querySelector('[data-slot="tabs-secao"]');
    marcarRolagem(abasTopo);
    marcarRolagem(barraBaixo);
    requestAnimationFrame(() => {
      rolarAtivo(abasTopo, 'a[aria-current="page"]');
      rolarAtivo(barraBaixo, '[data-slot="rail-item"][aria-current="page"]');
    });
  }
  function trocarTema(escolha) {
    const novo = typeof escolha === 'string' ? escolha : document.documentElement.dataset.tema === 'escuro' ? 'claro' : 'escuro';
    try { if (novo === 'sistema') localStorage.removeItem('adv-tema'); else localStorage.setItem('adv-tema', novo); } catch { /* sem armazenamento: só nesta aba */ }
    document.documentElement.dataset.tema = novo === 'sistema' ? (matchMedia('(prefers-color-scheme: dark)').matches ? 'escuro' : 'claro') : novo;
    desenhar();
  }
  const temaEscolhido = () => { try { return localStorage.getItem('adv-tema') || 'sistema'; } catch { return 'sistema'; } };
  /** Popover genérico ancorado num botão (fecha com Esc ou clique fora; devolve o foco ao botão). */
  function popoverEm(ancora, slot, rotulo, montar, largura = 320) {
    document.querySelector('[data-slot="filter-popover"],[data-slot="menu-popover"]')?.remove();
    const pop = el('div', { slot: 'menu-popover', popover: 'auto', role: 'dialog', 'aria-label': rotulo, 'data-tipo': slot, style: `width:${largura}px` });
    const redesenhar = () => pop.replaceChildren(...[montar(redesenhar, () => pop.hidePopover())].flat(Infinity).filter(Boolean));
    // Dentro da folha do caso (diálogo modal), o menu precisa nascer nela: no corpo da página ficava sem clique.
    (ancora.closest('dialog') || document.body).append(pop);
    redesenhar();
    const r = ancora.getBoundingClientRect();
    const esquerda = r.left + largura > innerWidth - 8 ? r.right - largura : r.left;
    pop.style.left = `${Math.round(Math.max(8, esquerda))}px`;
    if (r.top > innerHeight / 2) pop.style.bottom = `${Math.round(innerHeight - r.top + 4)}px`; else pop.style.top = `${Math.round(r.bottom + 4)}px`;
    pop.addEventListener('toggle', (e) => {
      if (e.newState !== 'closed') return;
      pop.remove();
      // Se a casca foi redesenhada (ex.: troca de tema), devolve o foco ao botão equivalente.
      const alvo = ancora.isConnected ? ancora : slot === 'conta' ? document.querySelector('[data-slot="conta-botao"]') : document.querySelector('[data-slot="header-acoes"] [aria-label^="Notificações"]');
      alvo?.focus();
    });
    pop.showPopover();
    // Cabe na tela: o menu alto (ações da conversa, ~480 px) aberto da metade de baixo saía pelo topo, e da de cima pelo
    // pé (auditoria de 06/12/2026). Limita a altura à janela e empurra para dentro, sem trocar o lado escolhido.
    const margem = 8;
    pop.style.maxHeight = `${innerHeight - 2 * margem}px`;
    const caixa = pop.getBoundingClientRect();
    if (caixa.top < margem || caixa.bottom > innerHeight - margem) {
      pop.style.bottom = 'auto';
      pop.style.top = `${Math.round(Math.min(Math.max(margem, caixa.top), innerHeight - margem - caixa.height))}px`;
    }
    pop.querySelector('button, a')?.focus();
  }
  const chavePresenca = () => `adv-presenca:${D.usuario?.login || semFict(D.usuario?.nome) || 'demo'}`;
  function presencaEscolhida() { try { const v = localStorage.getItem(chavePresenca()); return STATUS_CONTA.some(([k]) => k === v) ? v : 'disponivel'; } catch { return 'disponivel'; } }
  function gravarPresenca(v) { try { localStorage.setItem(chavePresenca(), v); } catch { /* sem armazenamento: vale só nesta aba */ } }

  /** Menu da conta (LíderHub: caixa de 213 px, status, Configurações, Tema em 3 botões e Sair). */
  function abrirConta(ancora) {
    popoverEm(ancora, 'conta', 'Conta', (redesenhar, fechar) => {
      const t = temaEscolhido();
      const p = presencaEscolhida();
      return [
        el('div', { slot: 'menu-cabecalho' }, avatar(D.usuario.nome), el('div', {}, el('strong', {}, ...fict(D.usuario.nome)), el('div', { class: 'peq suave', text: D.usuario.papel === 'advogada' ? 'Advogada' : 'Equipe' }))),
        el('div', { slot: 'menu-grupo', role: 'group', 'aria-label': 'Status' }, STATUS_CONTA.map(([v, n, ic]) =>
          el('button', { type: 'button', slot: 'menu-item', role: 'menuitemradio', 'aria-checked': String(p === v), on: { click: () => { gravarPresenca(v); redesenhar(); } } }, icone(ic), n, p === v ? icone('check') : null))),
        el('div', { slot: 'menu-separador' }),
        el('a', { slot: 'menu-item', href: '#/config/conta', on: { click: fechar } }, icone('user'), 'Minha conta'),
        el('a', { slot: 'menu-item', href: '#/config/alertas', on: { click: fechar } }, icone('volume-2'), 'Alertas e sons'),
        el('a', { slot: 'menu-item', href: '#/operacoes', on: { click: fechar } }, icone('activity'), 'Gestão'),
        el('a', { slot: 'menu-item', href: '#/config/escritorio', on: { click: fechar } }, icone('settings'), 'Ajustes'),
        el('a', { slot: 'menu-item', href: '#/escritorio/primeiros-passos', on: { click: fechar } }, icone('milestone'), 'Primeiros passos'),
        el('div', { slot: 'menu-separador' }),
        el('div', { slot: 'toggle-group', role: 'group', 'aria-label': 'Tema' }, [['escuro', 'Escuro', 'moon'], ['claro', 'Claro', 'sun'], ['sistema', 'Sistema', 'monitor']].map(([v, n, ic]) =>
          el('button', { type: 'button', 'aria-pressed': String(t === v), 'aria-label': n, title: n, on: { click: () => { trocarTema(v); redesenhar(); } } }, icone(ic)))),
        MODO_API ? el('div', { slot: 'menu-separador' }) : null,
        MODO_API ? el('button', { type: 'button', slot: 'menu-item', on: { click: sair } }, icone('log-out'), 'Sair') : null,
      ];
    }, 213);
  }

  // ---------- Notificações (LíderHub: sino com popover de 380, grupos por dia, marcar como lida) ----------
  // Guardam só o tipo, a referência (caso, contato ou aprovação) e a hora; o texto sai do escritório na hora de mostrar.
  const chaveNotif = () => `adv-notificacoes:${D.usuario?.login || semFict(D.usuario?.nome) || 'demo'}`;
  function lerNotif() { try { const v = JSON.parse(localStorage.getItem(chaveNotif()) || '[]'); return Array.isArray(v) ? v : []; } catch { return []; } }
  function gravarNotif(l) { try { localStorage.setItem(chaveNotif(), JSON.stringify(l.slice(0, 60))); } catch { /* sem armazenamento */ } }
  function textoNotif(n) {
    const k = n.caso ? caso(n.caso) : null;
    if (n.tipo === 'prazo') return [`Prazo urgente${k?.prazo ? `: ${k.prazo.descricao}` : ''}`, k ? semFict(k.apelido) : '', n.caso ? `#/casos/${encodeURIComponent(n.caso)}/prazos` : '#/prazos/urgentes'];
    if (n.tipo === 'intimacao') return ['Intimação nova da vigia', k ? semFict(k.apelido) : 'sem caso ligado', '#/prazos/intimacoes'];
    if (n.tipo === 'pessoa') { const c = contato(n.contato); if (c?.motivo === 'preparar_contrato') return ['Preparar contrato', semFict(c.nome) || '', `#/atendimento/pessoa/${encodeURIComponent(n.contato)}`]; return ['Conversa precisa de pessoa', c ? semFict(c.nome) : '', n.contato ? `#/atendimento/pessoa/${encodeURIComponent(n.contato)}` : '#/atendimento/pessoa']; }
    if (n.tipo === 'aprovacao') { const a = aprovacao(n.aprovacao); return [`Aprovação esperando você${a ? `: ${a.titulo}` : ''}`, a ? semFict(a.quem) : '', n.aprovacao ? `#/aprovacoes/pendentes/${encodeURIComponent(n.aprovacao)}` : '#/aprovacoes/pendentes']; }
    if (n.tipo === 'pedido') { const p = (D.pedidos || []).find((x) => x.id === n.pedido); return [`Pedido para você${p?.texto ? `: ${p.texto}` : ''}`, k ? semFict(k.apelido) : '', n.caso ? `#/casos/${encodeURIComponent(n.caso)}/equipe` : '#/escritorio/hoje']; }
    if (n.tipo === 'automacao') return ['Automação pausada', n.motivo || 'teto de gasto atingido', '#/equipe/automacoes'];
    return ['Documento novo', k ? semFict(k.apelido) : '', n.caso ? `#/casos/${encodeURIComponent(n.caso)}/documentos` : '#/escritorio/hoje'];
  }
  const ICONE_NOTIF = { prazo: 'hourglass', intimacao: 'scale', pessoa: 'message-circle', aprovacao: 'stamp', documento: 'file-plus', pedido: 'hand', automacao: 'bot' };
  function botaoNotificacoes() {
    const nl = lerNotif().filter((x) => !x.lida).length;
    const av = avisosDoPainel().length;
    const n = nl + av;
    const rot = ['Notificações e avisos', nl ? `${nl} não lida${nl > 1 ? 's' : ''}` : '', av ? `${av} aviso${av > 1 ? 's' : ''}` : ''].filter(Boolean).join(', ');
    const b = el('button', { type: 'button', slot: 'button', 'data-variante': 'fantasma', 'data-icone': true, 'aria-haspopup': 'dialog', 'aria-label': rot, title: 'Notificações e avisos', on: { click: (e) => abrirNotificacoes(e.currentTarget) } },
      icone(n ? 'bell-dot' : 'bell'), n ? el('span', { slot: 'contagem', 'data-estado': 'urgente', class: 'sino-contagem', 'aria-hidden': 'true', text: String(n > 9 ? '9+' : n) }) : null);
    return b;
  }
  function abrirNotificacoes(ancora) {
    popoverEm(ancora, 'notificacoes', 'Notificações', (redesenhar, fechar) => {
      const l = lerNotif();
      const grupos = [];
      for (const n of l) {
        const d = n.em.slice(0, 10);
        const nome = d === HOJE ? 'Hoje' : d === somaDias(HOJE, -1) ? 'Ontem' : `${SEMANA[new Date(`${d}T12:00:00Z`).getUTCDay()]}, ${curta(d)}`;
        (grupos.find((g) => g.nome === nome) || grupos[grupos.push({ nome, l: [] }) - 1]).l.push(n);
      }
      const marcar = (fn) => { gravarNotif(lerNotif().map((x) => (fn(x) ? { ...x, lida: true } : x))); redesenhar(); desenharSino(); };
      return [
        ...secaoAvisosNoSino(fechar),
        el('div', { slot: 'menu-cabecalho', 'data-titulo': true }, el('strong', { text: 'Notificações' }),
          l.some((x) => !x.lida) ? el('button', { type: 'button', slot: 'menu-acao', on: { click: () => marcar(() => true) } }, icone('check-check'), 'Marcar todas como lidas') : null),
        l.length ? el('div', { slot: 'notif-lista' }, grupos.map((g) => el('section', { 'aria-label': g.nome }, el('h3', { slot: 'notif-grupo', text: g.nome }),
          g.l.map((n) => {
            const [t, sub, href] = textoNotif(n);
            return el('div', { slot: 'notif-item', 'data-lida': n.lida || null },
              el('span', { slot: 'report-stat-icone' }, icone(ICONE_NOTIF[n.tipo] || 'bell')),
              el('a', { href, on: { click: () => { marcar((x) => x.id === n.id); fechar(); } } }, el('div', { text: t }), el('div', { class: 'peq suave', text: [sub, new Date(n.em).toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' })].filter(Boolean).join(' · ') })),
              n.lida ? null : el('button', { type: 'button', 'aria-label': 'Marcar como lida', title: 'Marcar como lida', on: { click: () => marcar((x) => x.id === n.id) } }, icone('check')));
          }))))
          : el('p', { class: 'peq suave', style: 'padding:16px 12px', text: 'Nada por aqui. O painel anota cada evento novo que aparece ao reler o escritório (a cada 30 s), mesmo com os sons desligados.' }),
        el('div', { slot: 'menu-separador' }),
        el('a', { slot: 'menu-item', href: '#/notificacoes', on: { click: fechar } }, icone('list'), 'Ver todas as notificações'),
        el('a', { slot: 'menu-item', href: '#/config/alertas', on: { click: fechar } }, icone('settings'), 'Alertas e sons'),
      ];
    }, 380);
  }
  function desenharSino() { const velho = document.querySelector('[data-slot="header-acoes"] [aria-label^="Notificações"]'); if (velho) velho.replaceWith(botaoNotificacoes()); }
  /** Avisos do painel (o que precisa de atenção agora) e o próximo dos primeiros passos, no topo do sino. */
  function secaoAvisosNoSino(fechar) {
    const l = avisosDoPainel(); const pend = passosPendentes();
    if (!l.length && !pend.length) return [];
    return [
      l.length ? el('div', { slot: 'menu-cabecalho', 'data-titulo': true }, el('strong', { text: 'Precisa de atenção' })) : null,
      ...l.map((a) => itemAviso(a, fechar)),
      pend.length ? el('a', { slot: 'menu-item', href: '#/escritorio/primeiros-passos', on: { click: fechar } }, icone('milestone'),
        `Primeiros passos: ${passos().length - pend.length} de ${passos().length} · próximo: ${pend[0].nome}`) : null,
      el('div', { slot: 'menu-separador' }),
    ].filter(Boolean);
  }

  // ---------- conteúdo ----------
  /** O caso da rota (casos/<id>), ou nada. */
  const casoDaRota = (r) => (r[0] === 'casos' && r[1] ? caso(r[1]) : null);
  /** A tela que fica atrás do caso aberto: a última rota que não era caso (padrão: o funil). */
  const fundo = () => E.fundo || ['escritorio', 'funil'];
  function conteudo(r) {
    const main = document.getElementById('conteudo');
    const k = casoDaRota(r);
    const anterior = document.querySelector('dialog[data-slot="sheet"]');
    const rolagem = k && anterior?.dataset.caso === k.id ? anterior.querySelector('[data-slot="sheet-principal"]')?.scrollTop : null;
    // Gaveta do atendimento (item 136): continua aberta, na mesma rolagem, quando a tela de trás se atualiza.
    if (k) E.gavetaWA = null;
    const rolagemWA = !k && E.gavetaWA && anterior?.dataset.gaveta === E.gavetaWA.id ? anterior.querySelector('[data-slot="sheet-principal"]')?.scrollTop : null;
    const aviso = anterior?.querySelector('[data-slot="toast"]');
    if (anterior) { anterior._trocando = true; anterior.remove(); }
    if (aviso && !k) document.body.append(aviso);
    // Ajustes: a releitura (a cada 30 s ou depois de salvar) mantém a página onde a pessoa estava, sem voltar ao topo.
    const ajusteAntes = main.querySelector('[data-slot="settings-page"]');
    const rolagemAjuste = ajusteAntes && main.dataset.rota === r.join('/') ? ajusteAntes.scrollTop : 0;
    // Lista de casos: marcar um caso, abrir ou fechar a gaveta e a releitura redesenham a tela de trás; a rolagem do quadro
    // (para baixo e para o lado) fica onde estava, em vez de voltar ao começo.
    const tela = (k ? fundo() : r).join('/');
    const quadroAntes = main.dataset.tela === tela ? main.querySelector('[data-slot="record-table-frame"]:has(> table[data-lista-casos])') : null;
    const guardada = E.rolagemLista?.tela === tela ? E.rolagemLista.pos : null; // a casca refez o #conteudo (abrir ou fechar a gaveta)
    E.rolagemLista = null;
    const rolagemLista = quadroAntes ? [quadroAntes.scrollLeft, quadroAntes.scrollTop] : guardada;
    E.sequenciaCasos = null;
    main.replaceChildren(...[].concat(telaDa(k ? fundo() : r)).filter(Boolean));
    main.dataset.rota = r.join('/');
    main.dataset.tela = tela;
    if (rolagemAjuste) { const pag = main.querySelector('[data-slot="settings-page"]'); if (pag) pag.scrollTop = rolagemAjuste; }
    if (rolagemLista) { const q = main.querySelector('[data-slot="record-table-frame"]:has(> table[data-lista-casos])'); if (q) [q.scrollLeft, q.scrollTop] = rolagemLista; }
    rotularCartoes(main);
    ajustarColunas(main, tela);
    main.inert = Boolean(k);
    if (!k) gravarNaUrl(r);
    document.querySelector('[data-slot="app-frame"]').toggleAttribute('data-com-marcados', E.marcados.size > 0);
    if (!k) { mostrarGavetaWA(rolagemWA); return; }
    const folha = telaCaso(k, r[2] || 'resumo');
    if (rolagem == null) folha.dataset.entrando = '';
    document.body.append(folha);
    ajustarColunas(folha, `caso:${r[2] || 'resumo'}`);
    colapsavelNaGaveta(folha);
    folha.showModal();
    if (aviso) folha.append(aviso);
    if (rolagem != null) folha.querySelector('[data-slot="sheet-principal"]').scrollTop = rolagem;
    else folha._foco.focus({ preventScroll: true });
  }
  // ---------- Equipe de IA (pedido do dono, 04/12/2026: a experiência da página de agentes do LíderHub) ----------
  const EQUIPE = () => (MODO_API ? E.equipe : window.ADV?.equipe) || null;
  // Servidor iniciado antes desta tela (o app.js novo vem do disco, a rota não): explica em vez de repetir "Não encontrado".
  const carregarFichas = () => {
    if (!MODO_API || E.equipe !== undefined || emLeitura.has('equipe')) return;
    emLeitura.add('equipe');
    api('/api/equipe').then((r) => { E.equipe = r; E.equipeErro = ''; }).catch((e) => { E.equipe = null; E.equipeErro = e.message; })
      .finally(() => { emLeitura.delete('equipe'); redesenharNoLugar('conteudo'); });
  };
  const semEquipe = () => (E.equipeErro
    ? vazio('Não consegui ler a equipe.', botao('Tentar de novo', { icone: 'rotate-ccw', on: { click: () => { E.equipe = undefined; E.equipeErro = ''; conteudo(rota()); } } }),
      /404|n[ãa]o encontrad/i.test(E.equipeErro) ? 'o servidor do painel foi iniciado antes desta tela existir: reinicie o painel (pare e rode de novo o mesmo comando) e recarregue a página.' : E.equipeErro)
    : esqueleto('Lendo a equipe…', 6));
  const carregarExecucoes = () => { if (MODO_API && E.execTodas === undefined) carregar('execucoes:todas', '/api/execucoes/todas', (r) => { E.execTodas = r.execucoes; if (r.executor) EXECUTOR = r.executor; }); };
  const fichaDe = (id) => EQUIPE()?.fichas.find((f) => f.id === id) || null;
  function dadosEspecialista(id) {
    const execs = (E.execTodas || []).filter((x) => semPrefixo(x.agente) === id);
    const pedidos = (D.pedidos || []).filter((p) => semPrefixo(p.agente) === id);
    const ia = (D.producao?.ia?.por_agente || []).find((a) => semPrefixo(a.agente) === id) || null;
    const correcoes = (D.producao?.retrabalho?.por_agente || []).find((a) => semPrefixo(a.agente) === id) || null;
    const rodando = execs.some((x) => ['na_fila', 'rodando'].includes(x.estado));
    const problema = execs.filter((x) => ['erro', 'interrompida'].includes(x.estado));
    const ultima = execs.map((x) => x.criada_em).filter(Boolean).sort().pop() || '';
    const situacao = rodando ? ['Rodando', 'rodando'] : pedidos.length ? ['Com pedido', 'pedido'] : ['Disponível', 'livre'];
    return { execs, pedidos, ia, correcoes, problema, ultima, situacao };
  }
  const avatarAgente = (f, g) => el('span', { slot: 'agent-avatar', 'data-cor': f?.cor || null, 'data-tamanho': g ? 'g' : null, 'aria-hidden': 'true' }, icone('bot'));
  const pilulaAgente = ([t, e]) => el('span', { slot: 'agent-pill', 'data-situacao': e, text: t });
  const pilulaVersao = () => el('span', { slot: 'agent-version-pill' }, el('i', { 'aria-hidden': 'true' }), `v${EQUIPE()?.versao || '—'}`);
  /** Estado de cada tópico em uma linha (como no LíderHub): o resumo vai no item do trilho; o grave pinta a linha. */
  function topicosDoEspecialista(f, a) {
    const metodos = f.ativacao.metodos.length;
    const auto = f.ativacao.automacao_etapas;
    const corr = a.correcoes?.correcoes || 0;
    return [
      { grupo: 'Configurar', id: 'testar', ic: 'message-square', t: 'Testar', linha: !MODO_API ? 'só no servidor' : EXECUTOR?.ligado ? 'Converse com ele num caso' : 'Executor desligado' },
      { grupo: 'Configurar', id: 'respostas', ic: 'audio-lines', t: 'Respostas', linha: `${(f.modelo || '—').replace(/^./, (x) => x.toUpperCase())} · esforço ${NOME_ESFORCO[f.esforco] || f.esforco || '—'}` },
      { grupo: 'Configurar', id: 'modelos', ic: 'message-square-text', t: 'Modelos e mensagens', linha: f.modelos.length ? `${f.modelos.length} modelo${f.modelos.length > 1 ? 's' : ''} do plugin` : 'Nenhum modelo', ok: f.modelos.length > 0 },
      { grupo: 'Configurar', id: 'integracoes', ic: 'plug', t: 'Integrações', linha: FERRAMENTAS.filter(([ks]) => ks.some((k) => f.ferramentas.includes(k))).map(([, , t]) => t.split(' ')[0]).join(' · ') || 'Nenhuma' },
      { grupo: 'Acompanhar', id: 'ativacao', ic: 'circle-play', t: 'Ativação', linha: metodos || auto.length ? [metodos ? `${metodos} método${metodos > 1 ? 's' : ''}` : '', auto.length ? `${auto.length} etapa${auto.length > 1 ? 's' : ''} automática${auto.length > 1 ? 's' : ''}` : ''].filter(Boolean).join(' · ') : 'Nenhum método chama', estado: metodos || auto.length ? null : 'urgente' },
      { grupo: 'Acompanhar', id: 'execucoes', ic: 'rotate-ccw', t: 'Execuções e feedback', linha: a.problema.length ? `${a.problema.length} com problema` : a.execs.length || corr || a.pedidos.length ? [a.execs.length ? `${a.execs.length} execuç${a.execs.length > 1 ? 'ões' : 'ão'}` : '', a.pedidos.length ? `${a.pedidos.length} pedido${a.pedidos.length > 1 ? 's' : ''}` : '', corr ? `${corr} correç${corr > 1 ? 'ões' : 'ão'}` : ''].filter(Boolean).join(' · ') : 'Nada por tratar', estado: a.problema.length ? 'pendente' : null },
    ];
  }
  function menuDoEspecialista(ancora, f) {
    popoverEm(ancora, 'agente', `Ações de ${nomeAgente(f.id)}`, (_, fechar) => [
      itemMenu('pencil', 'Abrir', 'a ficha do especialista', `#/equipe/especialistas/${f.id}`, fechar),
      itemMenu('rotate-ccw', 'Ver execuções', 'o que ele rodou e o que o revisor corrigiu', `#/equipe/especialistas/${f.id}/execucoes`, fechar),
      itemMenu('sparkles', 'Pedir em um caso', 'o pedido fica na fila do caso', () => pedirNoCaso(f.id), fechar),
    ], 260);
  }
  function pedirNoCaso(id) {
    const l = ativos();
    if (!l.length) return avisar('Não há caso ativo.');
    const sel = el('select', { slot: 'select', 'aria-label': 'Caso', style: 'width:100%;max-width:none' }, l.map((k) => el('option', { value: k.id, text: semFict(k.apelido) })));
    const d = el('dialog', { slot: 'dialog', 'data-estreito': true, 'aria-labelledby': 'pc-t' }, el('form', { method: 'dialog' },
      el('div', { slot: 'dialog-corpo' }, el('div', { slot: 'dialog-cabeca' }, el('h2', { id: 'pc-t', text: `Pedir em um caso · ${nomeAgente(id)}` })), el('p', { class: 'suave', text: 'Em qual caso? O pedido fica na fila dele até alguém rodar.' }), campo('Caso', sel)),
      el('div', { slot: 'dialog-pe' }, el('button', { slot: 'button', 'data-variante': 'contorno', type: 'submit', value: 'cancelar' }, 'Cancelar'), el('button', { slot: 'button', 'data-variante': 'primario', type: 'submit', value: 'ok' }, 'Continuar'))));
    d.addEventListener('close', () => { d.remove(); if (d.returnValue === 'ok') { const k = caso(sel.value); if (k) pedirEquipe(k, undefined, id, { modo: 'agente' }); } });
    document.body.append(d); d.showModal();
  }
  /** Texto do plugin (referência ou modelo) em leitura, no diálogo largo. */
  function lerTextoDoPlugin(titulo, carregarTexto) {
    const corpo = el('div', { slot: 'agent-texto' }, esqueleto('Lendo…', 6));
    const d = el('dialog', { slot: 'dialog', 'data-largo': true, 'aria-labelledby': 'tp-t' }, el('form', { method: 'dialog' },
      el('div', { slot: 'dialog-corpo' }, el('div', { slot: 'dialog-cabeca' }, el('h2', { id: 'tp-t', text: titulo }), selo('Só leitura', null, 'eye')), corpo),
      el('div', { slot: 'dialog-pe' }, el('span', { class: 'peq suave', text: 'Muda pelo Claude Code, com os testes do plugin.' }), el('button', { slot: 'button', 'data-variante': 'contorno', type: 'submit' }, 'Fechar'))));
    d.addEventListener('close', () => d.remove());
    document.body.append(d); d.showModal();
    Promise.resolve(carregarTexto()).then((t) => corpo.replaceChildren(t == null ? el('p', { class: 'suave', text: 'A demonstração estática não traz este texto: abra no servidor do painel.' }) : markdownLia(t)))
      .catch((err) => corpo.replaceChildren(el('p', { text: `Não consegui ler: ${err.message}` })));
  }
  // --- lista ---
  /** Descrição do agente sem os comandos do terminal ("(adv rural)", "; adv bpc)"): a tela é para quem decide, não para quem roda. */
  const semComandos = (t) => String(t || '').replace(/\s*\((?:adv|via adv) [^)]*\)/g, '').replace(/;\s*adv [^)]*\)/g, ')').replace(/\bo adv\b/g, 'o sistema').replace(/\s{2,}/g, ' ');
  function telaEspecialistas() {
    carregarFichas(); carregarExecucoes();
    if (!EQUIPE()) return semEquipe();
    const todos = AGENTES_EQUIPE.map(([id, nome]) => ({ id, nome, f: fichaDe(id), ...dadosEspecialista(id) })).filter((a) => a.f);
    const comAtividade = todos.filter((a) => a.execs.length || a.pedidos.length || a.ia);
    const comPedido = todos.filter((a) => a.pedidos.length);
    const filtro = E.filtroAgentes || 'todos';
    const busca = (E.buscaAgentes || '').trim().toLowerCase();
    const vis = (filtro === 'atividade' ? comAtividade : filtro === 'pedido' ? comPedido : todos)
      .filter((a) => !busca || `${a.nome} ${a.f.descricao} ${a.f.frente?.nome || ''}`.toLowerCase().includes(busca));
    const alternar = el('div', { slot: 'toggle-group', role: 'group', 'aria-label': 'Quais especialistas' }, [['todos', 'Todos', todos.length], ['atividade', 'Com atividade', comAtividade.length], ['pedido', 'Com pedido', comPedido.length]].map(([v, t, n]) =>
      el('button', { type: 'button', 'aria-pressed': String(filtro === v), on: { click: () => { E.filtroAgentes = v; conteudo(rota()); } } }, t, ' ', el('span', { slot: 'agent-view-tab-count', text: String(n) }))));
    const caixa = el('input', { slot: 'input', type: 'search', placeholder: 'Buscar especialista', 'aria-label': 'Buscar especialista', value: E.buscaAgentes || '' });
    caixa.addEventListener('input', () => { E.buscaAgentes = caixa.value; const pos = caixa.selectionStart; conteudo(rota()); const n = document.querySelector('[data-slot="agents-busca"] input'); if (n) { n.focus(); n.setSelectionRange(pos, pos); } });
    const colSit = new Set(vis.map((a) => a.situacao)).size > 1;
    const colUlt = vis.some((a) => a.ultima);
    return [el('div', { slot: 'agents-cabeca' },
      el('div', {}, el('h1', { text: 'Especialistas' }), el('p', { class: 'suave', text: 'A equipe de IA do ADV: cada especialista cuida de uma frente do caso e entrega para a advogada decidir.' })),
      botao('Pedir em um caso', { variante: 'primario', icone: 'sparkles', on: { click: () => pedirNoCaso('triagem') } })),
    el('div', { slot: 'agents-linha2' }, el('h2', { text: 'Sua equipe' }), comDica(pilulaVersao(), DICA_VERSAO), el('span', { class: 'espaco' }), el('label', { slot: 'agents-busca' }, icone('search'), caixa), alternar),
    vis.length ? el('div', { slot: 'record-table-frame' }, el('table', { slot: 'record-table', 'data-cartoes': true, 'data-agentes': true },
      // Auditoria de UX (05/12/2026): a versão é a mesma para todos (vai uma vez, no título); Situação e Última execução
      // só aparecem quando dizem algo (alguém fora do "Disponível", alguém que já rodou).
      el('thead', {}, el('tr', {}, el('th', { text: 'Especialista' }), el('th', { text: 'Frente' }), el('th', { text: 'Processos' }), el('th', { text: 'Modelo' }),
        colSit ? el('th', { text: 'Situação' }) : null, colUlt ? el('th', { text: 'Última execução' }) : null, el('th', { scope: 'col' }, el('span', { class: 'sr', text: 'Ações' })))),
      el('tbody', {}, vis.map((a) => el('tr', {},
        el('td', {}, el('a', { slot: 'agent-nome', href: `#/equipe/especialistas/${a.id}` }, avatarAgente(a.f), el('span', {}, el('strong', { text: a.nome }), el('span', { class: 'peq suave', text: semComandos(a.f.descricao) })))),
        el('td', { text: a.f.frente?.nome || '—' }), el('td', { text: String(a.f.processos.length) }), el('td', { text: (a.f.modelo || '—').replace(/^./, (x) => x.toUpperCase()) }),
        colSit ? el('td', {}, pilulaAgente(a.situacao)) : null, colUlt ? el('td', { text: quandoFoi(a.ultima) }) : null,
        el('td', {}, el('button', { type: 'button', slot: 'button', 'data-variante': 'fantasma', 'data-icone': true, 'aria-label': `Ações de ${a.nome}`, title: 'Ações', on: { click: (e) => menuDoEspecialista(e.currentTarget, a.f) } }, icone('ellipsis')))))))) : vazio(busca ? 'Nenhum especialista com esse nome.' : 'Nenhum especialista nesta visão.')];
  }

  // --- tela de um especialista ---
  function telaEspecialista(id, topico, aba) {
    carregarFichas(); carregarExecucoes();
    if (!EQUIPE()) return semEquipe();
    const f = fichaDe(id);
    if (!f) return telaEspecialistas();
    const a = dadosEspecialista(id);
    const nome = nomeAgente(id);
    const topicos = topicosDoEspecialista(f, a);
    const atual = topico === 'avancado' || topicos.some((t) => t.id === topico) ? topico : 'testar';
    const base = `#/equipe/especialistas/${id}`;
    const linkTopico = (t) => el('a', { slot: 'agent-topic-row', href: `${base}/${t.id}`, 'aria-current': atual === t.id ? 'page' : null, 'data-estado': t.estado || null, title: `${t.t}: ${t.linha}` },
      icone(t.ic), el('span', {}, el('strong', { text: t.t }), el('span', { slot: 'agent-topic-linha', 'data-ok': t.ok || null }, t.ok ? icone('circle-check') : t.estado ? icone('info') : null, t.linha)));
    const trilho = el('nav', { slot: 'agent-topic-rail', 'aria-label': `Tópicos de ${nome}` },
      ['Configurar', 'Acompanhar'].map((g) => [el('h2', { text: g }), topicos.filter((t) => t.grupo === g).map(linkTopico)]),
      el('span', { class: 'espaco' }),
      el('a', { slot: 'agent-topic-row', 'data-rodape': true, href: `${base}/avancado`, 'aria-current': atual === 'avancado' ? 'page' : null, title: 'Avançado' }, icone('waypoints'), el('span', {}, el('strong', { text: 'Avançado' }))),
      botaoRecolherTopicos());
    const versao = el('button', { type: 'button', slot: 'agent-version-status', 'aria-label': `v${EQUIPE().versao} no ar. Sobre a versão`, title: 'Sobre a versão', on: { click: (e) => popoverEm(e.currentTarget, 'versao', 'Versão', () => [
      el('div', { slot: 'agent-versao-item', 'data-atual': true }, el('strong', { text: `Versão ${EQUIPE().versao}` }), el('span', { class: 'peq suave', text: 'No ar · a instalada neste computador' })),
      el('p', { class: 'peq suave', style: 'margin:8px 12px', text: DICA_VERSAO }),
      el('p', { class: 'peq suave', style: 'margin:0 12px 10px', text: 'Mudar as instruções: pelo Claude Code, com os testes do plugin. O painel só mostra.' })], 320) } }, icone('rotate-ccw'), el('span', { text: `v${EQUIPE().versao}` }));
    const topo = el('div', { slot: 'studio-top-bar' },
      el('a', { slot: 'button', 'data-variante': 'fantasma', href: '#/equipe/especialistas' }, icone('arrow-left'), 'Voltar'),
      el('span', { slot: 'agent-topo-nome' }, avatarAgente(f), el('h1', { text: nome }), pilulaAgente(a.situacao)),
      el('span', { class: 'espaco' }), versao,
      botao('Pedir ao especialista', { variante: 'primario', icone: 'sparkles', on: { click: () => pedirNoCaso(id) } }));
    // No celular o trilho vira faixa rolável: o tópico aberto fica à vista.
    requestAnimationFrame(() => { const r = trilho.querySelector('[aria-current="page"]'); if (r && trilho.scrollWidth > trilho.clientWidth) trilho.scrollLeft = r.offsetLeft - 8; });
    const corpo = atual === 'avancado' ? avancadoDoEspecialista(f, aba, base) : ({ testar: testarEspecialista, respostas: respostasDoEspecialista, modelos: modelosDoEspecialista, integracoes: integracoesDoEspecialista, ativacao: ativacaoDoEspecialista, execucoes: execucoesDoEspecialista }[atual])(f, a, aba, base);
    return [topo, el('div', { slot: 'agent-shell', 'data-topicos-recolhidos': topicosRecolhidos() || null }, trilho, el('div', { slot: 'agent-corpo' }, corpo), painelAtencao(f, a, topicos, base))];
  }
  /** Coluna da direita: o que pede atenção (como o "Vamos terminar este agente" do LíderHub) e perguntas à Lia. */
  function painelAtencao(f, a, topicos, base) {
    const itens = [
      ...topicos.filter((t) => t.estado).map((t) => [t.estado, `${t.t}: ${t.linha}`, `${base}/${t.id}`]),
      ...(a.pedidos.length ? [['pendente', `${a.pedidos.length} pedido${a.pedidos.length > 1 ? 's' : ''} na fila`, `${base}/execucoes/pedidos`]] : []),
      ...(a.correcoes?.correcoes ? [['pendente', `O revisor corrigiu ${a.correcoes.correcoes} vez${a.correcoes.correcoes > 1 ? 'es' : ''}`, `${base}/execucoes/feedback`]] : []),
    ];
    const nome = nomeAgente(f.id);
    return el('aside', { slot: 'agent-assistente', 'aria-label': 'Atenção e perguntas' },
      el('div', { slot: 'agent-assistente-cab' }, el('strong', { text: 'Lia' }), el('span', { class: 'peq suave', text: `Sobre o especialista ${nome}` })),
      el('div', { slot: 'agent-assistente-corpo' },
        el('h3', { text: itens.length ? 'O que pede atenção' : 'Tudo em ordem' }),
        itens.length ? itens.map(([est, t, href]) => el('a', { slot: 'agent-tarefa', 'data-estado': est, href }, icone(est === 'urgente' ? 'circle-exclamation-point' : 'info'), el('span', { text: t }), icone('arrow-right'))) : el('p', { class: 'peq suave', text: 'Nenhum pedido parado, nenhuma execução com problema.' }),
        el('h3', { text: 'Pergunte à Lia' }),
        [`Especialista ${nome}: o que faz e quando a equipe o chama?`, `Em quais casos o especialista ${nome} está trabalhando agora?`, `O que o revisor mais corrige no trabalho do especialista ${nome}?`].map((q) =>
          el('button', { type: 'button', slot: 'agent-sugestao', on: { click: () => { abrirLia(); setTimeout(() => { if (!LIA.caixa) return; LIA.caixa.value = q; LIA.caixa.dispatchEvent(new Event('input')); LIA.caixa.focus(); }, 60); } } }, icone('sparkles'), q))));
  }
  /** Trilho de tópicos recolhível (como o menu da seção): só os ícones, o nome e o estado na dica. */
  const topicosRecolhidos = () => { try { return localStorage.getItem('adv-topicos-recolhidos') === '1'; } catch { return false; } };
  const botaoRecolherTopicos = () => {
    const v = topicosRecolhidos();
    return el('button', { type: 'button', slot: 'section-recolher', 'aria-expanded': String(!v), 'aria-label': v ? 'Abrir tópicos' : 'Recolher tópicos', title: v ? 'Abrir os tópicos' : 'Recolher os tópicos',
      on: { click: (e) => {
        const nv = !topicosRecolhidos();
        try { localStorage.setItem('adv-topicos-recolhidos', nv ? '1' : '0'); } catch { /* vale até recarregar */ }
        e.currentTarget.closest('[data-slot="agent-shell"]')?.toggleAttribute('data-topicos-recolhidos', nv);
        e.currentTarget.replaceWith(botaoRecolherTopicos());
      } } }, icone(v ? 'panel-left-open' : 'panel-left-close'), el('span', { text: 'Recolher tópicos' }));
  };
  const cabecaTopico = (titulo, sub, extra) => el('div', { slot: 'agent-topico-cab' }, el('div', {}, el('h2', { class: 'linha' }, titulo, extra || null), sub ? el('p', { class: 'suave', text: sub }) : null));

  // Testar (com a visão Mapa, como no LíderHub)
  function testarEspecialista(f) {
    const visao = E.espVisao === 'mapa' ? 'mapa' : 'testar';
    const barra = el('div', { slot: 'agent-workbench-center-bar' }, el('span', { class: 'espaco' }), el('div', { slot: 'toggle-group', role: 'group', 'aria-label': 'O que mostrar' },
      [['testar', 'Testar'], ['mapa', 'Mapa']].map(([v, t]) => el('button', { type: 'button', 'aria-pressed': String(visao === v), on: { click: () => { E.espVisao = v; conteudo(rota()); } } }, t))));
    if (visao === 'mapa') return [barra, mapaDoEspecialista(f)];
    const l = ativos();
    if (!l.length) return [barra, vazio('Não há caso ativo para testar.', null, 'o especialista sempre trabalha sobre um caso: ele lê a pasta do caso e responde.')];
    E.espCaso = l.some((k) => k.id === E.espCaso) ? E.espCaso : l[0].id;
    const sel = el('select', { slot: 'select', 'aria-label': 'Caso do teste', on: { change: () => { E.espCaso = sel.value; conteudo(rota()); } } }, l.map((k) => el('option', { value: k.id, text: semFict(k.apelido), selected: k.id === E.espCaso })));
    const k = caso(E.espCaso);
    return [barra, el('section', { slot: 'agent-test-panel' },
      el('div', { slot: 'agent-test-start' }, avatarAgente(f, true), el('h2', { text: `Conversar com ${nomeAgente(f.id)}` }),
        el('p', { class: 'suave', text: 'Ele lê o caso escolhido e responde. Não grava nada no caso; o que precisar virar trabalho vai para a fila com "Pôr na fila".' }),
        el('label', { slot: 'agent-test-caso' }, el('span', { class: 'peq suave', text: 'Caso' }), sel)),
      conversaEspecialista(k, null, f.id))];
  }
  function mapaDoEspecialista(f) {
    const no = (tipo, ic, titulo, n, linhas, mais) => el('div', { slot: 'agent-map-node', 'data-tipo': tipo },
      el('div', { slot: 'agent-map-node-cab' }, icone(ic), el('span', { text: titulo }), n != null ? el('span', { slot: 'agent-view-tab-count', text: String(n) }) : null),
      el('ul', {}, linhas.slice(0, 6).map((t) => el('li', { text: t }))), linhas.length > 6 ? el('span', { class: 'peq suave', text: `e mais ${linhas.length - 6}${mais ? ` ${mais}` : ''}` }) : null);
    const primeira = f.instrucoes.replace(/[*`#]/g, '').split('\n').find((x) => x.trim()) || '';
    return el('div', { slot: 'agent-map' },
      el('div', { slot: 'agent-map-col' }, el('span', { slot: 'agent-map-rotulo', text: 'Quem chama' }),
        no('ativacao', 'circle-play', 'Métodos', f.ativacao.metodos.length, f.ativacao.metodos.map((m) => `/adv:${m.id}`), 'métodos'),
        f.ativacao.automacao_etapas.length ? no('ativacao', 'bot', 'Automações', null, f.ativacao.automacao_etapas.map((e) => `etapa ${nomeEtapa(e)}`)) : null),
      el('div', { slot: 'agent-map-col' }, el('span', { slot: 'agent-map-rotulo', text: 'O especialista' }),
        el('div', { slot: 'agent-map-node', 'data-tipo': 'agente' }, el('div', { slot: 'agent-map-node-cab' }, avatarAgente(f), el('strong', { text: nomeAgente(f.id) })),
          el('p', { class: 'peq', text: f.descricao }), el('p', { class: 'peq suave', text: primeira.slice(0, 180) }),
          el('p', { class: 'peq suave', text: `${f.processos.length} processos · ${f.conhecimento.length} referências · ${f.modelo}` })),
        no('regras', 'shield-check', 'Regras da equipe', null, ['protocolo-adv: fonte, comando e conferência em cada número', 'nada sai do escritório sem a advogada']),
        no('dados', 'file-search', 'Lê', f.le.length, f.le, 'arquivos')),
      el('div', { slot: 'agent-map-col' }, el('span', { slot: 'agent-map-rotulo', text: 'Processos' }),
        f.processos.map((p) => el('a', { slot: 'agent-map-node', 'data-tipo': 'processo', href: `#/equipe/especialistas/${f.id}/avancado/processos/${encodeURIComponent(p.nome)}` },
          el('div', { slot: 'agent-map-node-cab' }, icone('list-checks'), el('span', { text: 'Processo' }), p.etapas ? el('span', { class: 'peq suave', text: `${p.etapas} etapas` }) : null),
          el('strong', { text: p.nome }), el('p', { class: 'peq suave', text: p.texto.replace(/[*`#]/g, '').slice(0, 110) })))),
      el('div', { slot: 'agent-map-col' }, el('span', { slot: 'agent-map-rotulo', text: 'Entrega' }),
        no('acoes', 'file-pen-line', 'Grava', f.grava.length, f.grava, 'arquivos'),
        f.frente ? no('acoes', 'users', `Frente ${f.frente.nome}`, null, [`etapas: ${f.frente.etapas.map(nomeEtapa).join(', ')}`, ...(f.frente.colegas.length ? [`com: ${f.frente.colegas.map(nomeAgente).join(', ')}`] : [])]) : null,
        no('acoes', 'stamp', 'Depois', null, ['o revisor confere (quando é peça ou parecer)', 'a advogada decide nos portões'])),
      el('p', { slot: 'agent-map-legenda', class: 'peq suave', text: 'Da esquerda para a direita: quem chama → o especialista e o que ele lê → os processos que segue → o que ele grava. Clique num processo para ler as etapas.' }));
  }
  function respostasDoEspecialista(f) {
    const grupo = (rotulo, opcoes, atual) => el('div', { slot: 'toggle-group', role: 'group', 'aria-label': rotulo, 'data-leitura': true },
      opcoes.map(([v, t]) => el('button', { type: 'button', 'aria-pressed': String(atual === v), disabled: atual !== v, text: t })));
    return [cabecaTopico('Respostas', 'Qual modelo de IA ele usa, quanto pensa antes de responder e o tamanho da entrega.'),
      el('section', { slot: 'agent-card' }, el('h3', { class: 'linha' }, icone('cpu'), 'Modelo'), el('p', { class: 'peq suave', text: 'Haiku para mensagens simples, Sonnet para o trabalho do dia e Opus onde há julgamento jurídico (estratégia, pesquisa, peça e revisão).' }),
        grupo('Modelo', [['haiku', 'Haiku'], ['sonnet', 'Sonnet'], ['opus', 'Opus']], f.modelo), el('p', { class: 'peq', text: NOME_MODELO[f.modelo] || f.modelo })),
      el('section', { slot: 'agent-card' }, el('h3', { class: 'linha' }, icone('gauge'), 'Esforço'), el('p', { class: 'peq suave', text: 'Quanto ele raciocina antes de responder. Mais esforço, mais tempo e mais custo.' }),
        grupo('Esforço', [['low', 'Baixo'], ['medium', 'Médio'], ['high', 'Alto']], f.esforco)),
      el('section', { slot: 'agent-card' }, el('h3', { class: 'linha' }, icone('file-text'), 'Tamanho da entrega'), el('p', { text: f.tamanho_maximo || 'Sem limite escrito nas instruções.' })),
      el('p', { slot: 'agent-aviso', class: 'peq' }, icone('info'), ' Só leitura. O roteamento entre modelos está em referencias/roteamento.md; mudar pede o Claude Code e os testes do plugin.')];
  }
  function modelosDoEspecialista(f, _a, aba) {
    if (!f.modelos.length) return [cabecaTopico('Modelos e mensagens', 'Os modelos do plugin que ele preenche: mensagens ao cliente, documentos e peças.'), vazio('Este especialista não usa modelo pronto.', null, 'os modelos de mensagem, documento e peça que o especialista cita nas instruções.')];
    const atual = f.modelos.find((m) => m.caminho === decodeURIComponent(aba || '')) || f.modelos[0];
    const texto = EQUIPE().modelos_texto?.[atual.caminho] || '';
    const GRUPO = { mensagens: 'Mensagem', documentos: 'Documento', pecas: 'Peça' };
    return [cabecaTopico('Modelos e mensagens', 'Os modelos do plugin que ele preenche: mensagens ao cliente, documentos e peças.', el('span', { slot: 'agent-topic-status', 'data-ok': true }, icone('circle-check'), 'Tudo do plugin')),
      el('div', { slot: 'agent-dupla' },
        el('div', { slot: 'agent-dupla-lista' }, el('h3', { class: 'linha' }, 'Usados', el('span', { slot: 'agent-view-tab-count', text: String(f.modelos.length) })),
          f.modelos.map((m) => el('a', { slot: 'agent-quick-message-item', href: `#/equipe/especialistas/${f.id}/modelos/${encodeURIComponent(m.caminho)}`, 'aria-current': m === atual ? 'true' : null, title: `modelos/${m.caminho}` },
            el('strong', { text: `${nomeModelo(`x/${m.arquivo.replace(/\.md$/, '')}`)}${m.area ? ` (${m.area === 'bpc' ? 'BPC' : m.area})` : ''}` }), el('span', { class: 'peq suave', text: m.area ? `${GRUPO[m.grupo]} · ${m.area === 'bpc' ? 'BPC' : m.area.replace(/^./, (x) => x.toUpperCase())}` : GRUPO[m.grupo] || m.grupo })))),
        el('div', { slot: 'agent-dupla-detalhe' },
          atual.grupo === 'mensagens' ? el('div', { slot: 'agent-whats' }, el('span', { slot: 'agent-whats-dia', text: 'Prévia' }), el('div', { slot: 'agent-whats-balao' }, markdownLia(texto))) : el('div', { slot: 'agent-texto' }, markdownLia(texto)),
          el('p', { class: 'peq suave', text: 'Os [campos] e lacunas são preenchidos com os dados do caso; o texto sai só depois de alguém conferir.' })))];
  }
  function integracoesDoEspecialista(f) {
    const usadas = FERRAMENTAS.filter(([ks]) => ks.some((k) => f.ferramentas.includes(k)));
    return [cabecaTopico('Integrações', 'O que ele consegue fazer no computador do escritório.'),
      usadas.length ? el('div', { slot: 'agent-lista-cartoes' }, usadas.map(([ks, ic, t, d]) => el('div', { slot: 'agent-card', 'data-linha': true }, el('span', { slot: 'agent-card-icone' }, icone(ic)),
        el('div', {}, el('strong', { text: t }), el('p', { class: 'peq suave', text: d }), el('code', { class: 'peq', text: ks.filter((k) => f.ferramentas.includes(k)).join(', ') })), selo('Ligada', 'assinado', 'circle-check')))) : vazio('Nenhuma integração.'),
      f.skills.length ? el('section', { slot: 'agent-card' }, el('h3', { text: 'Habilidades carregadas' }), el('p', { class: 'peq suave', text: f.skills.join(', ') })) : null,
      el('a', { slot: 'button', 'data-variante': 'contorno', href: '#/config/integracoes', style: 'justify-self:start' }, icone('arrow-up-right'), 'Ver integrações do escritório')];
  }
  function ativacaoDoEspecialista(f) {
    const at = f.ativacao;
    const ativo = at.metodos.length || at.automacao_etapas.length;
    return [cabecaTopico('Ativação', 'Quem passa trabalho para este especialista.', ativo ? null : el('span', { slot: 'agent-topic-status', 'data-estado': 'urgente' }, icone('circle-exclamation-point'), 'Nenhum método chama')),
      el('section', { slot: 'agent-card', 'data-estado': ativo ? null : 'urgente' }, el('div', { class: 'linha', style: 'justify-content:space-between;gap:12px' },
        el('div', {}, el('strong', { class: 'linha' }, el('i', { slot: 'agent-ponto', 'data-ok': ativo ? true : null }), ativo ? 'Atende pelos métodos da equipe' : 'Só é chamado avulso'),
          el('p', { class: 'peq suave', text: ativo ? 'O coordenador chama este especialista quando segue um dos métodos abaixo; com as automações ligadas, ele também entra sozinho nas etapas indicadas.' : 'Nenhum método da equipe o chama: ele só trabalha quando alguém pede direto, num caso.' })),
        botao('Pedir em um caso', { variante: 'primario', icone: 'sparkles', on: { click: () => pedirNoCaso(f.id) } }))),
      el('section', { slot: 'agent-secao' }, el('h3', { class: 'linha' }, 'Métodos', el('span', { slot: 'agent-view-tab-count', text: String(at.metodos.length) })),
        at.metodos.length ? el('ul', { slot: 'agent-linhas' }, at.metodos.map((m) => el('li', {}, icone('workflow'), el('div', {}, el('strong', { text: m.titulo }), el('span', { class: 'peq suave', text: m.descricao || `/adv:${m.id}` })), el('code', { class: 'peq', text: `/adv:${m.id}` })))) : el('p', { class: 'peq suave', text: 'Nenhum método passa trabalho para ele.' })),
      el('section', { slot: 'agent-secao' }, el('h3', { class: 'linha' }, 'Automações', el('span', { slot: 'agent-view-tab-count', text: String(at.automacao_etapas.length) })),
        at.automacao_etapas.length ? el('p', { class: 'peq', text: `Com as automações ligadas, entra sozinho quando o caso chega em: ${at.automacao_etapas.map(nomeEtapa).join(', ')}.` }) : el('p', { class: 'peq suave', text: 'As automações não o chamam sozinhas.' }),
        el('a', { href: '#/equipe/automacoes', class: 'peq' }, 'Ver as automações')),
      el('section', { slot: 'agent-secao' }, el('h3', { class: 'linha' }, 'Especialistas que passam para ele', el('span', { slot: 'agent-view-tab-count', text: String(at.agentes.length) })),
        at.agentes.length ? el('p', { class: 'peq', text: at.agentes.map(nomeAgente).join(', ') }) : el('p', { class: 'peq suave', text: 'Nenhum outro especialista passa trabalho direto para ele: quem distribui é o coordenador.' }))];
  }
  function execucoesDoEspecialista(f, a, aba, base) {
    const atual = ['execucoes', 'feedback', 'pedidos'].includes(aba) ? aba : 'execucoes';
    const corr = a.correcoes?.correcoes || 0;
    const abas = el('div', { slot: 'agent-abas', role: 'tablist' }, [['execucoes', 'Execuções', a.execs.length], ['pedidos', 'Pedidos', a.pedidos.length], ['feedback', 'Feedback do revisor', corr]].map(([v, t, n]) =>
      el('a', { role: 'tab', href: `${base}/execucoes/${v}`, 'aria-selected': String(atual === v) }, t, el('span', { slot: 'agent-view-tab-count', text: String(n) }))));
    const linkCaso = (cid) => { const k = cid ? caso(cid) : null; return k ? el('a', { href: `#/casos/${encodeURIComponent(k.id)}` }, ...fict(k.apelido)) : el('span', { class: 'suave', text: '—' }); };
    let corpo;
    if (atual === 'execucoes') corpo = !MODO_API ? vazio('A demonstração estática não roda a equipe.', null, 'cada vez que ele rodou: em qual caso, quem pediu, o estado e o passo a passo.') : E.execTodas === undefined ? esqueleto('Lendo as execuções…', 4)
      : a.execs.length ? el('ul', { slot: 'agent-linhas' }, a.execs.map((x) => el('li', {}, seloExec(x, true), el('div', {}, linkCaso(x.caso), el('span', { class: 'peq suave', text: `${semFict(x.por || '')} · ${quandoFoi(x.criada_em)}${x.custo_usd != null ? ` · ${usd(x.custo_usd)}` : ''}` })),
        botao('Passo a passo', { variante: 'fantasma', compacto: true, icone: 'list', on: { click: () => andamento(x.id) } }))))
        : vazio('Nenhuma execução ainda.', botao('Pedir em um caso', { variante: 'contorno', icone: 'sparkles', on: { click: () => pedirNoCaso(f.id) } }), 'cada vez que ele rodou: em qual caso, quem pediu, o estado e o passo a passo.');
    else if (atual === 'pedidos') corpo = a.pedidos.length ? el('ul', { slot: 'agent-linhas' }, a.pedidos.map((p) => el('li', {}, icone('clipboard-list'), el('div', {}, linkCaso(p.caso), el('span', { class: 'peq', text: p.texto || 'sem descrição' }),
      el('span', { class: 'peq suave', text: `pedido por ${semFict(p.por || '')} · ${quandoFoi(p.em)}` }))))) : vazio('Nenhum pedido na fila para ele.');
    else corpo = corr ? el('div', { slot: 'agent-card' }, el('strong', { text: `${corr} correç${corr > 1 ? 'ões' : 'ão'} pedidas pelo revisor no período` }),
      el('p', { class: 'peq suave', text: 'Cada revisão reprovada aponta quem deve refazer. Veja os critérios em Gestão › Produção.' }), el('a', { href: '#/escritorio/producao', class: 'peq' }, 'Abrir a Produção'))
      : vazio('Nenhum feedback do revisor.', null, 'quantas vezes o revisor pediu para este especialista refazer.');
    return [cabecaTopico('Execuções e feedback', null), abas, corpo];
  }
  function avancadoDoEspecialista(f, aba, base) {
    const [abaAtual, item] = String(aba || 'geral').split('/');
    const atual = ['geral', 'processos', 'conhecimento', 'propriedades'].includes(abaAtual) ? abaAtual : 'geral';
    const abas = el('div', { slot: 'agent-abas', role: 'tablist' }, [['geral', 'Geral'], ['processos', 'Processos'], ['conhecimento', 'Conhecimento'], ['propriedades', 'Propriedades']].map(([v, t]) =>
      el('a', { role: 'tab', href: `${base}/avancado/${v}`, 'aria-selected': String(atual === v) }, t)));
    const secao = (titulo, explica, conteudo, extra) => el('section', { slot: 'agent-secao' }, el('div', { slot: 'compact-section-heading' }, comDica(el('h3', { text: titulo }), explica), extra || null), conteudo);
    let corpo;
    if (atual === 'geral') corpo = [
      secao('Instruções gerais', 'Quem o especialista é, o que lê, o que grava e como trabalha. Vale em todo processo.', el('div', { slot: 'agent-texto' }, markdownLia(f.instrucoes || '—'))),
      secao('Regras da equipe', 'O que todo especialista do ADV cumpre sempre (protocolo-adv): fonte, comando e conferência em cada número, e nada sai sem a advogada.',
        el('details', { slot: 'agent-detalhes' }, el('summary', { text: `Ver as regras (${tamanhoTexto(EQUIPE().protocolo.length)})` }), el('div', { slot: 'agent-texto' }, markdownLia(EQUIPE().protocolo)))),
      secao('Lê e grava', 'Os arquivos da pasta do caso que ele lê antes de começar e os que entrega.', el('dl', { slot: 'agent-dados' },
        el('dt', { text: 'Lê' }), el('dd', {}, f.le.length ? f.le.map((x) => el('code', { text: x })) : '—'),
        el('dt', { text: 'Grava' }), el('dd', {}, f.grava.length ? f.grava.map((x) => el('code', { text: x })) : '—'),
        el('dt', { text: 'Tamanho' }), el('dd', { text: f.tamanho_maximo || '—' })))];
    else if (atual === 'processos') {
      const p = f.processos.find((x) => x.nome === decodeURIComponent(item || '')) || f.processos[0];
      corpo = f.processos.length ? el('div', { slot: 'agent-dupla' },
        el('div', { slot: 'agent-dupla-lista' }, el('h3', { class: 'linha' }, comDica(el('span', { text: 'Processos' }), 'Como ele conduz cada parte do trabalho, em etapas.'), el('span', { slot: 'agent-view-tab-count', text: String(f.processos.length) })),
          f.processos.map((x, i) => el('a', { slot: 'ai-process-item', href: `${base}/avancado/processos/${encodeURIComponent(x.nome)}`, 'aria-current': x === p ? 'true' : null },
            el('span', { slot: 'ai-process-num', text: String(i + 1) }), el('span', {}, el('strong', { text: x.nome }), el('span', { class: 'peq suave', text: x.etapas ? `${x.etapas} etapas` : 'texto corrido' }))))),
        el('article', { slot: 'agent-dupla-detalhe' }, el('h3', { text: p.nome }), el('div', { slot: 'agent-texto' }, markdownLia(p.texto || '—')))) : vazio('Sem processos separados: tudo está nas instruções gerais.');
    } else if (atual === 'conhecimento') {
      const total = f.conhecimento.reduce((t, r) => t + r.caracteres, 0);
      const abrir = (r) => lerTextoDoPlugin(r.titulo, () => (MODO_API ? api(`/api/equipe/referencia?arquivo=${encodeURIComponent(r.arquivo)}`).then((x) => x.texto) : null));
      corpo = [el('div', { slot: 'agent-topico-cab' }, el('h3', { class: 'linha' }, comDica(el('span', { text: 'Base de conhecimento' }), 'As referências do plugin que ele consulta: regras do INSS, cálculos, prazos e modelos de raciocínio. Ele lê só as que as instruções citam.'))),
        el('div', { slot: 'agent-medidor' }, el('span', { slot: 'agent-medidor-anel', style: `--p:${Math.min(100, Math.round((total / 60000) * 100))}` }),
          el('div', {}, el('strong', { text: `${tamanhoTexto(total)} em ${f.conhecimento.length} referência${f.conhecimento.length === 1 ? '' : 's'}` }), el('p', { class: 'peq suave', text: 'Ele abre a referência quando a etapa pede; não lê tudo antes de cada resposta.' }))),
        f.conhecimento.length ? el('ul', { slot: 'agent-linhas' }, f.conhecimento.map((r) => el('li', {}, icone('book-open-text'),
          el('div', {}, el('button', { type: 'button', slot: 'agent-link', on: { click: () => abrir(r) } }, r.titulo),
            el('span', { class: 'peq suave', text: `Referência · ${tamanhoTexto(r.caracteres)} · atualizada em ${dataBR(r.alterado_em)}` })),
          botao('Ler', { variante: 'fantasma', compacto: true, icone: 'eye', on: { click: () => abrir(r) } })))) : vazio('Nenhuma referência citada.')];
    } else corpo = [el('div', { slot: 'agent-topico-cab' }, el('h3', { class: 'linha' }, 'Propriedades', el('span', { slot: 'agent-topic-status', 'data-ok': true }, icone('circle-check'), 'Tudo do plugin')),
      el('p', { class: 'peq suave', text: 'O que ele usa do escritório e do funil.' })),
      [['Frente e etapas do funil', 'kanban', f.frente ? [[`Frente ${f.frente.nome}`, f.frente.etapas.map(nomeEtapa).join(', ')]] : []],
        ['Entregas da frente', 'file-pen-line', (f.frente?.entregas || []).map((x) => [x, 'arquivo do caso'])],
        ['Trabalha junto com', 'users', (f.frente?.colegas || []).map((c) => [nomeAgente(c), 'mesma frente'])],
        ['Ferramentas', 'wrench', f.ferramentas.map((x) => [x, ''])]].map(([t, ic, linhas]) => el('section', { slot: 'agent-secao' },
        el('h3', { slot: 'agent-grupo-cab', class: 'linha' }, icone(ic), `${t} (${linhas.length})`),
        linhas.length ? el('ul', { slot: 'agent-linhas' }, linhas.map(([a1, b1]) => el('li', {}, el('strong', { text: a1 }), b1 ? el('span', { class: 'peq suave', text: b1 }) : null))) : el('p', { class: 'peq suave', text: 'Nenhum.' })))];
    return [cabecaTopico('Avançado', null), abas, corpo];
  }

  function telaDa(r) {
    let tela;
    if (r[0] === 'escritorio' && (!r[1] || r[1] === 'hoje')) tela = telaHoje();
    else if (r[0] === 'escritorio' && r[1] === 'funil') {
      // Sub-item da coluna (#/escritorio/funil/v/<id>): aplica a visualização uma vez, ao chegar.
      if (r[2] === 'v' && r[3] && E._visaoAplicada !== r[3]) { const v = lerVisoes().find((x) => x.id === r[3]); if (v) { E.visaoSalva = v.id; E.filtros = copiaFiltros(v.filtros || {}); if (v.visao) E.visao = v.visao; } E._visaoAplicada = r[3]; }
      if (r[2] !== 'v') E._visaoAplicada = null;
      tela = telaFunil({});
    }
    else if (r[0] === 'documentos' && r[1] === 'modelos' && r[2] === 'editar' && r[3] && r[4]) tela = telaEditorModelo(`${r[3]}/${r[4]}`);
    else if (r[0] === 'documentos' && r[1] === 'modelos') tela = telaModelos();
    else if (r[0] === 'documentos' && r[1] === 'contratos' && r[2] === 'novo') tela = telaNovoContrato();
    else if (r[0] === 'documentos' && r[1] === 'contratos') tela = telaContratos();
    else if (r[0] === 'documentos' && r[1] === 'faltando') tela = telaDocsFaltando();
    else if (r[0] === 'documentos' && r[1] === 'todos') tela = telaDocsTodos();
    else if (r[0] === 'documentos') tela = telaDocsOrganizar();
    else if (r[0] === 'casos' && r[1] === 'arquivados') tela = telaArquivados();
    else if (r[0] === 'escritorio' && r[1] === 'ia') tela = telaUsoIA();
    else if (r[0] === 'atendimento' && r[1] === 'contatos') tela = telaContatos();
    else if (r[0] === 'atendimento' && r[1] === 'mensagens') tela = telaMensagens();
    else if (r[0] === 'atendimento' && r[1] === 'agendadas') tela = telaAgendadas();
    else if (r[0] === 'casos' && r[1] && !SUBPAGINAS_CASOS.includes(r[1])) tela = telaCasoNaoEncontrado(r[1]);
    else if (r[0] === 'casos') tela = telaFunil(filtroCasos(r));
    else if (r[0] === 'notificacoes') tela = telaNotificacoes();
    else if (r[0] === 'escritorio' && r[1] === 'primeiros-passos') tela = telaPrimeirosPassos();
    else if (r[0] === 'escritorio' && r[1] === 'como-funciona') tela = telaComoFunciona();
    else if (r[0] === 'atendimento' && r[1] === 'relatorio') tela = telaRelatorioAtendimento();
    else if (r[0] === 'atendimento') tela = telaAtendimento(r[1], r[2]);
    else if (r[0] === 'aprovacoes' && r[1] === 'registro') tela = telaRegistro();
    else if (r[0] === 'prazos' && r[1] === 'intimacoes') tela = telaIntimacoes();
    else if (r[0] === 'prazos') tela = telaAgenda(r[1] || 'agenda');
    else if (r[0] === 'equipe') tela = r[1] === 'execucoes' ? telaConfigExecucoes() : r[1] === 'automacoes' ? telaConfigAutomacoes() : r[2] ? telaEspecialista(r[2], r[3], r.slice(4).join('/')) : telaEspecialistas();
    else if (r[0] === 'operacoes') tela = { rotinas: telaConfigRotinas, lixeira: telaConfigLixeira }[r[1]]?.() || telaOperacoes();
    else if (r[0] === 'config' && TELAS_CONFIG[r[1] || 'escritorio']) tela = TELAS_CONFIG[r[1] || 'escritorio']();
    else if (r[0] === 'escritorio' && r[1] === 'producao') tela = telaProducao();
    else if (r[0] === 'aprovacoes') tela = telaAprovacoes(r[2]);
    else if (r[0] === 'marketing' && r[2]) tela = telaCampanha(r[2]);
    else if (r[0] === 'marketing') tela = telaAnuncios();
    else tela = telaNaoEncontrada();
    return tela;
  }
  // ---------- filtros na URL (item 119; LíderHub: ?situacao=drafts) ----------
  function lerDaUrl() {
    const i = location.hash.indexOf('?');
    if (i < 0) return;
    const q = new URLSearchParams(location.hash.slice(i + 1));
    if (['kanban', 'lista', 'relatorio'].includes(q.get('v'))) E.visao = q.get('v');
    for (const [p, ch] of Object.entries(URL_ESTADO)) E[ch] = q.has(p) ? decFiltros(q.get(p)) : {};
  }
  function gravarNaUrl(r) {
    const q = new URLSearchParams();
    const funil = (r[0] === 'escritorio' && r[1] === 'funil') || r[0] === 'casos';
    if (funil) { if (E.visao !== 'kanban') q.set('v', E.visao); if (codFiltros(E.filtros)) q.set('f', codFiltros(E.filtros)); }
    if (r[0] === 'prazos' && r[1] === 'intimacoes' && codFiltros(E.filtrosInt)) q.set('fi', codFiltros(E.filtrosInt));
    if (r[0] === 'aprovacoes' && codFiltros(E.filtrosAprov)) q.set('fa', codFiltros(E.filtrosAprov));
    if (r[0] === 'marketing') { const antes = qMkt(); for (const k of ['passo', 'situacao']) if (antes.get(k)) q.set(k, antes.get(k)); }
    const base = location.hash.split('?')[0] || '#/';
    const novo = q.toString() ? `${base}?${q}` : base;
    if (novo !== (location.hash || '#/')) { history.replaceState(null, '', novo); rotaAtual = location.hash; }
  }
  function filtroCasos(r) {
    if (r[1] === 'beneficio') return { titulo: nomeBeneficio(r[2]), fixo: (c) => c.beneficio === r[2], visao: 'lista' };
    if (r[1] === 'urgentes') return { titulo: 'Casos urgentes', fixo: (c) => estadoCaso(c) === 'urgente', visao: 'lista' };
    if (r[1] === 'parados') return { titulo: 'Acima da meta da etapa', fixo: acimaDaMeta, visao: 'lista' };
    if (r[1] === 'sem-acao') return { titulo: 'Sem próxima ação', fixo: (c) => c.etapa !== 'encerrado' && !c.proxima_acao?.descricao, visao: 'lista' };
    if (r[1] === 'aguarda') return { titulo: aguardandoQuem(), fixo: (c) => atencao(c)?.ordem === 2, visao: 'lista' };
    if (r[1] === 'encerrados') return { titulo: 'Encerrados', fixo: (c) => c.etapa === 'encerrado', visao: 'lista' };
    return { titulo: 'Casos ativos', fixo: (c) => c.etapa !== 'encerrado', visao: 'lista' };
  }
  /**
   * Caso que não está no painel (link de aviso antigo, caso arquivado ou excluído). Auditoria de 05/12/2026: antes caía
   * na lista de casos ativos sem dizer nada.
   */
  function telaCasoNaoEncontrado(id) {
    const arquivado = (D.arquivados || []).find((a) => a.id === id);
    return [
      el('div', { slot: 'toolbar' }, el('h1', { text: arquivado ? 'Caso arquivado' : 'Caso não encontrado' })),
      arquivado
        ? vazio(`${semFict(arquivado.apelido)} está arquivado: saiu do funil e fica na lista de arquivados.`, el('a', { slot: 'button', 'data-variante': 'contorno', href: '#/casos/arquivados' }, icone('archive'), 'Ver os arquivados'))
        : vazio(`Não há caso ${id} no painel. Ele pode ter sido excluído (veja a Lixeira) ou o link é antigo.`, el('a', { slot: 'button', 'data-variante': 'contorno', href: '#/casos/todos' }, icone('list'), 'Ver os casos ativos')),
    ];
  }

  /** Esqueleto de carregamento (LíderHub: skeleton): linhas cinzas que pulsam enquanto o adv lê. */
  const esqueleto = (rotulo = 'Lendo…', linhas = 4) => el('div', { slot: 'skeleton', role: 'status', 'aria-label': rotulo }, Array.from({ length: linhas }, (_, i) => el('i', { style: `width:${[92, 76, 88, 60, 82][i % 5]}%` })), el('span', { class: 'sr', text: rotulo }));
  function ajustarColunas(raiz, tela) {
    const tabelas = [...raiz.querySelectorAll('table[data-slot="record-table"]:not([data-lista-casos]):not([data-ajustavel])')]
      .filter((t) => !t.closest('[data-slot="arquivo-conteudo"], [data-slot="lia-md"]'));
    tabelas.forEach((t, i) => {
      const ths = [...(t.tHead?.rows[0]?.cells || [])];
      if (ths.length < 3) return;
      t.dataset.ajustavel = '';
      // O quadro em volta recebe a moldura (estilo.css) e, quando a tabela passa da largura, rola arrastando com o mouse.
      const quadro = t.parentElement?.dataset.slot === 'record-table-frame' ? t.parentElement : null;
      if (quadro && !quadro._rolagem) { quadro._rolagem = true; quadro.tabIndex = 0; quadro.setAttribute('aria-label', quadro.getAttribute('aria-label') || 'Tabela rolável'); arrastarParaRolar(quadro); marcarRolagem(quadro); }
      const nomes = ths.map((th) => th.textContent.trim());
      const chave = `adv-colunas-tabela:${D.usuario?.login || 'demo'}:${tela}:${i}:${nomes.join('|')}`;
      const ler = () => { try { const l = JSON.parse(localStorage.getItem(chave)); return Array.isArray(l) && l.length === ths.length ? l : null; } catch { return null; } };
      const aplicar = (l) => {
        if (!l) { delete t.dataset.largurasFixas; t.style.removeProperty('--largura-tabela'); for (const th of ths) th.style.removeProperty('width'); return; }
        ths.forEach((th, j) => { th.style.width = `${l[j]}px`; });
        t.style.setProperty('--largura-tabela', `${l.reduce((a, b) => a + b, 0)}px`);
        t.dataset.largurasFixas = '';
        quadro?.dispatchEvent(new Event('scroll')); // a tabela mudou de largura: remede se há colunas escondidas
      };
      aplicar(ler());
      ths.forEach((th, j) => {
        if (!nomes[j] || th.querySelector('input')) return; // seleção e coluna de menu sem nome ficam como estão
        const alca = el('span', { slot: 'record-table-resize-handle', role: 'separator', 'aria-orientation': 'vertical', 'aria-label': `Redimensionar coluna ${nomes[j]}`,
          'aria-valuemin': String(LARGURA_MIN), 'aria-valuemax': String(LARGURA_MAX), 'aria-valuenow': String(ler()?.[j] || Math.round(th.getBoundingClientRect().width) || 160), tabindex: '0', title: 'Arraste para ajustar a largura. Clique duas vezes para voltar ao automático.' });
        alca.addEventListener('focus', () => alca.setAttribute('aria-valuenow', String(Math.round(th.getBoundingClientRect().width) || 160)));
        const medidas = () => ler() || ths.map((h) => Math.round(h.getBoundingClientRect().width));
        const limitar = (w) => Math.max(LARGURA_MIN, Math.min(LARGURA_MAX, Math.round(w)));
        const guardar = (l) => { try { localStorage.setItem(chave, JSON.stringify(l)); } catch { /* só nesta aba */ } aplicar(l); alca.setAttribute('aria-valuenow', String(l[j])); };
        alca.addEventListener('click', (e) => e.stopPropagation());
        alca.addEventListener('pointerdown', (e) => {
          e.preventDefault(); e.stopPropagation(); alca.setPointerCapture(e.pointerId);
          const l = medidas(); const x0 = e.clientX; const w0 = l[j];
          t.dataset.redimensionando = '';
          const mover = (ev) => { l[j] = limitar(w0 + ev.clientX - x0); aplicar(l); };
          const soltar = () => { alca.removeEventListener('pointermove', mover); alca.removeEventListener('pointerup', soltar); alca.removeEventListener('pointercancel', soltar); delete t.dataset.redimensionando; guardar(l); };
          alca.addEventListener('pointermove', mover); alca.addEventListener('pointerup', soltar); alca.addEventListener('pointercancel', soltar);
        });
        alca.addEventListener('keydown', (e) => {
          if (e.key !== 'ArrowLeft' && e.key !== 'ArrowRight') return;
          e.preventDefault(); const l = medidas(); l[j] = limitar(l[j] + (e.key === 'ArrowRight' ? 16 : -16)); guardar(l);
        });
        alca.addEventListener('dblclick', (e) => {
          e.stopPropagation();
          try { localStorage.removeItem(chave); } catch { /* nada */ }
          aplicar(null); avisar('As colunas desta tabela voltaram à largura automática.');
        });
        alca.addEventListener('focus', () => alca.setAttribute('aria-valuenow', String(Math.round(th.getBoundingClientRect().width))));
        th.append(alca);
      });
    });
  }
  function rotularCartoes(raiz = document) {
    for (const t of raiz.querySelectorAll('table[data-cartoes]')) {
      const nomes = [...t.querySelectorAll('thead th')].map((th) => th.textContent.trim());
      for (const tr of t.querySelectorAll('tbody tr')) [...tr.children].forEach((td, i) => {
        if (!nomes[i] || td.dataset.rotulo) return;
        td.dataset.rotulo = nomes[i];
        if (['—', '–', ''].includes(td.textContent.trim()) && !td.querySelector('input, button, select')) td.dataset.semValor = '';
        // A primeira coluna de texto (Caso, Contato, Nome…) vira o título do cartão, sem rótulo ao lado (auditoria de 03/12/2026).
        if (nomes.findIndex(Boolean) === i) td.dataset.titulo = '';
        // vários pedaços (hora · texto) viram um bloco só, para o rótulo ficar ao lado de tudo
        if (td.childNodes.length > 1) td.replaceChildren(el('span', { slot: 'celula-valor' }, ...td.childNodes));
      });
    }
  }
  /**
   * Item 190 (LíderHub: vazio com "Criar com o assistente — Recomendado" e "Criar manualmente"): a Lia vem primeiro,
   * com a pergunta já escrita na caixa (a pessoa confere e envia); a ação manual fica ao lado.
   */
  function pedirALia(pergunta, manual) {
    const bt = botao('Pedir à Lia', { variante: 'primario', icone: 'sparkles', on: { click: () => { abrirLia(); setTimeout(() => { if (!LIA.caixa) return; LIA.caixa.value = pergunta; LIA.caixa.dispatchEvent(new Event('input')); LIA.caixa.focus(); }, 50); } } });
    return el('div', { slot: 'acao-recomendada' }, el('span', { class: 'linha', style: 'gap:6px' }, bt, selo('Recomendado', 'novo', 'sparkles')), manual || null);
  }
  function vazio(texto, acao, explica) {
    return el('div', { slot: 'empty-state' },
      el('span', { slot: 'empty-icone', 'aria-hidden': 'true' }, icone('inbox')),
      el('p', { text: texto }), explica ? el('p', { slot: 'empty-explica' }, el('strong', { text: 'O que aparece aqui: ' }), explica) : null, acao || null);
  }
  /**
   * Endereço que o painel não conhece (favorito, aviso ou link antigo): diz que não existe e leva ao Hoje.
   * Auditoria de 05/12/2026: antes mostrava o texto do protótipo ("Esta tela entra na fase 1…").
   */
  function telaNaoEncontrada() {
    const endereco = location.hash.split('?')[0] || '#/';
    return [
      el('div', { slot: 'toolbar' }, el('h1', { text: 'Página não encontrada' })),
      vazio(`O endereço ${endereco} não existe no painel. Pode ser de um favorito ou de um aviso antigo.`, el('a', { slot: 'button', 'data-variante': 'contorno', href: '#/escritorio/hoje' }, icone('sun'), 'Ir para o Hoje')),
    ];
  }

  // ---------- T1: funil ----------
  function casosFiltrados(fixo) {
    const b = E.busca.trim().toLowerCase();
    return D.casos.filter((c) => (!fixo || fixo(c))
      && CAMPOS_FILTRO.every((f) => !E.filtros[f.id]?.length || E.filtros[f.id].some((v) => f.casa(c, v)))
      && (E.visao === 'relatorio' || noPeriodoFunil(c))
      && (!b || `${c.apelido} ${nomeBeneficio(c.beneficio)} ${c.id}`.toLowerCase().includes(b)));
  }
  function telaFunil(f) {
    // A subpágina (Todos, benefício, urgentes…) abre na visão dela até a pessoa escolher outra ali (antes, o Kanban não
    // trocava nada nas subpáginas).
    const chaveVisao = location.hash.split('?')[0];
    const visao = f.visao && E.visaoDe !== chaveVisao ? f.visao : E.visao;
    const lista = casosFiltrados(f.fixo);
    // No celular (auditoria de UX, 05/12/2026), a barra fica numa linha só, com rolagem lateral e ícones (ocupava 165 px).
    const barra = el('div', { slot: 'toolbar', 'data-uma-linha': '' },
      // Auditoria de 05/12/2026: o título contava os encerrados (20) e o menu só os ativos (16). Agora conta como o menu;
      // os encerrados têm o bloco próprio no Kanban e vão na dica do número.
      (() => { const enc = lista.filter((c) => c.etapa === 'encerrado').length; const misto = enc && enc < lista.length;
        const n = contagem(misto ? lista.length - enc : lista.length);
        if (misto) { n.title = `${lista.length - enc} ativos; mais ${enc} encerrado${enc > 1 ? 's' : ''} no bloco Encerrado`; n.setAttribute('aria-label', n.title); }
        return el('h1', {}, f.titulo || 'Funil dos casos', ' ', n); })(),
      sobreTela('funil'),
      el('div', { slot: 'toggle-group', role: 'group', 'aria-label': 'Visão' },
        [['kanban', 'Kanban', 'square-kanban'], ['lista', 'Lista', 'list'], ['relatorio', 'Relatório', 'chart-column']].map(([v, t, ic]) =>
          el('button', { type: 'button', 'aria-pressed': String(visao === v), 'aria-label': t, title: t, on: { click: () => { E.visao = v; E.visaoDe = chaveVisao; conteudo(rota()); } } }, icone(ic), el('span', { class: 'rotulo-largo' }, t)))),
      barraDeFiltros(),
      visao !== 'relatorio' ? (() => {
        const p = PF();
        const rot = p.periodo === 'tudo' ? 'Todo o período' : p.periodo === 'personalizado' ? (([de, ate]) => `${dataBR(de).slice(0, 5)} a ${dataBR(ate).slice(0, 5)}`)(intervaloDoPeriodo('personalizado', p.de, p.ate)) : (ATALHOS_PERIODO.find(([v]) => v === p.periodo) || [0, ''])[1];
        const b = botao(rot, { variante: p.periodo === 'tudo' ? 'fantasma' : 'contorno', icone: 'calendar', compacto: true, on: { click: (e) => abrirPeriodo(e.currentTarget, 'funil') } });
        b.setAttribute('aria-haspopup', 'dialog'); b.setAttribute('aria-label', `Período por ${p.base}: ${rot}`);
        return b;
      })() : null,
      el('span', { class: 'espaco' }),
      visao === 'kanban' ? botao(E.recolhidos?.size >= N.BLOCOS.length ? 'Expandir todos' : 'Recolher todos', { variante: 'fantasma', compacto: true, icone: E.recolhidos?.size >= N.BLOCOS.length ? 'chevron-down' : 'chevron-right', on: { click: () => { E.recolhidos = E.recolhidos?.size >= N.BLOCOS.length ? new Set() : new Set(N.BLOCOS.map((b) => b.id)); conteudo(rota()); } } }) : null,
      visao === 'lista' ? botao('Exportar', { variante: 'fantasma', soIcone: true, icone: 'download', on: { click: () => exportarCsv(lista, 'casos') } }) : null,
      visao === 'lista' ? botao('Colunas', { variante: 'fantasma', soIcone: true, icone: 'table', on: { click: (e) => abrirColunas(e.currentTarget) } }) : null,
      lerVisoes().length ? null : botao('Salvar visão', { variante: 'fantasma', soIcone: true, icone: 'bookmark-plus', on: { click: novaVisao } }),
      botao('Novo caso', { variante: 'primario', icone: 'plus', compacto: true, on: { click: () => novoCaso() } }));
    const corpo = !lista.length
      ? vazio('Nenhum caso com esses filtros.', botao('Limpar filtros', { on: { click: () => { Object.assign(E, { filtros: {}, busca: '' }); desenhar(); } } }), 'os casos da pasta casos/ do escritório, pelos filtros acima, pela busca do topo e pelo período. Caso novo entra pelo comando adv caso novo.')
      : visao === 'lista' ? tabelaCasos(lista) : visao === 'relatorio' ? relatorio(lista) : kanban(lista);
    // As abas de visões salvas só ocupam uma faixa quando existe alguma (senão, "Salvar visão" fica na barra).
    return [barra, lerVisoes().length ? abasDeVisoes() : null, corpo, barraEmMassa()];
  }

  // ---------- filtros em 2 níveis e visões salvas (padrão do LíderHub: popover de filtro e abas de visualizações) ----------
  /** Cada campo: rótulo, ícone, opções [valor, texto] e se o caso casa com um valor. Dentro do campo é OU; entre campos, E. */
  const CAMPOS_FILTRO = [
    { id: 'beneficio', nome: 'Benefício', icone: 'briefcase', opcoes: () => Object.entries(N.BENEFICIOS), casa: (c, v) => c.beneficio === v },
    { id: 'etapa', nome: 'Etapa', icone: 'kanban', opcoes: () => Object.entries(N.ETAPAS), casa: (c, v) => c.etapa === v },
    { id: 'responsavel', nome: 'Responsável', icone: 'user', opcoes: () => [...D.equipe.map((p) => [p, semFict(p)]), ['', 'Sem responsável']],
      casa: (c, v) => (v ? c.responsavel === v || c.proxima_acao?.responsavel === v : !c.responsavel) },
    { id: 'fase', nome: 'Fase', icone: 'gavel', opcoes: () => [['administrativa', 'Administrativa'], ['judicial', 'Judicial']], casa: (c, v) => (c.fase === 'judicial' ? 'judicial' : 'administrativa') === v },
    { id: 'situacao', nome: 'Situação', icone: 'circle-dashed', opcoes: () => [['urgente', 'Urgente'], ['aguarda', aguardaQuem()], ['novo', 'Documento novo'], ['acima', 'Acima da meta da etapa'], ['sem-acao', 'Sem próxima ação']],
      casa: (c, v) => ({ urgente: () => estadoCaso(c) === 'urgente', aguarda: () => Boolean(c.aprovacao && pendentes().some((a) => a.id === c.aprovacao)), novo: () => Boolean(c.documento_novo), acima: () => acimaDaMeta(c), 'sem-acao': () => c.etapa !== 'encerrado' && !c.proxima_acao?.descricao })[v]?.() },
  ];
  /** Botão "Filtrar" e a frase de chips (clicar no valor reabre o campo; o x tira a regra). */
  function barraDeFiltros(CAMPOS = CAMPOS_FILTRO, chave = 'filtros', rotulo = 'Filtrar casos', { semBotao = false } = {}) {
    E[chave] ||= {};
    const ativos = CAMPOS.filter((f) => E[chave][f.id]?.length);
    if (semBotao && !ativos.length) return null;
    const filtrar = semBotao ? null : botao(ativos.length ? `Filtrar (${ativos.length})` : 'Filtrar', { icone: 'funnel', on: { click: (e) => abrirFiltro(e.currentTarget, undefined, CAMPOS, chave, rotulo) } });
    filtrar?.setAttribute('aria-haspopup', 'dialog');
    const faltam = CAMPOS.filter((f) => !E[chave][f.id]?.length);
    return el('div', { slot: 'filter-bar', role: 'group', 'aria-label': ativos.length ? `Filtros: ${fraseDosFiltros(CAMPOS, E[chave])}` : rotulo }, filtrar,
      ativos.map((f, i) => {
        const v = E[chave][f.id];
        return [i ? el('span', { slot: 'filter-e', 'aria-hidden': 'true', text: 'e' }) : null, el('span', { slot: 'filter-chip', 'data-frase': '' },
          el('span', { slot: 'filter-campo' }, icone(f.icone), f.nome),
          el('span', { slot: 'filter-operador', text: operadorDoFiltro(f, v) }),
          el('button', { type: 'button', slot: 'filter-valor', 'aria-haspopup': 'dialog', 'aria-label': `${f.nome} ${operadorDoFiltro(f, v)} ${valorDoFiltro(f, v)}. Trocar`, title: v.map((x) => textoDoValor(f, x)).join(', '), on: { click: (e) => abrirFiltro(e.currentTarget.parentElement, f.id, CAMPOS, chave, rotulo) } }, valorDoFiltro(f, v), icone('chevron-down')),
          el('button', { type: 'button', 'aria-label': `Tirar a regra ${f.nome}`, title: `Tirar a regra ${f.nome}`, on: { click: () => { delete E[chave][f.id]; conteudo(rota()); } } }, icone('x')))];
      }),
      ativos.length && faltam.length ? el('button', { type: 'button', slot: 'filter-mais', 'aria-haspopup': 'dialog', on: { click: (e) => abrirFiltro(e.currentTarget, undefined, CAMPOS, chave, rotulo) } }, icone('plus'), 'E mais uma regra') : null,
      ativos.length > 1 ? botao('Limpar', { variante: 'fantasma', on: { click: () => { E[chave] = {}; conteudo(rota()); } } }) : null);
  }
  /** Filtros de Intimações e Aprovações (item 111): o mesmo popover multisseleção do Funil. */
  const CAMPOS_INT = [{ id: 'situacao', nome: 'Situação', icone: 'circle-dashed', opcoes: () => [['sem-caso', 'Intimação sem caso'], ['sem-conferencia', 'Prazo sem conferência'], ['urgente', 'Vence em até 3 dias']] }];
  const CAMPOS_APROV = [{ id: 'tipo', nome: 'Tipo', icone: 'stamp', opcoes: () => [['portao', 'Portões'], ['contrato', 'Contratos'], ['proposta', 'Propostas']], casa: (a, v) => a.tipo === v }];
  /** Popover de filtro (240 px): nível 1 lista os campos com busca; nível 2, [← Voltar], busca e valores com marca múltipla. */
  function abrirFiltro(ancora, campoInicial, CAMPOS = CAMPOS_FILTRO, chave = 'filtros', rotulo = 'Filtrar casos') {
    E[chave] ||= {};
    document.querySelector('[data-slot="filter-popover"]')?.remove();
    const pop = el('div', { slot: 'filter-popover', popover: 'auto', role: 'dialog', 'aria-label': rotulo });
    let campo = campoInicial || null;
    const desenharPop = (focarBusca) => {
      const f = CAMPOS.find((x) => x.id === campo);
      const busca = el('input', { type: 'search', slot: 'filter-busca', placeholder: f ? `Buscar em ${f.nome.toLowerCase()}…` : 'Buscar filtro…', 'aria-label': f ? `Buscar em ${f.nome}` : 'Buscar filtro' });
      const lista = el('div', { slot: 'filter-opcoes', role: 'listbox', 'aria-multiselectable': f ? 'true' : null, 'aria-label': f ? f.nome : 'Campos' });
      const preencher = () => {
        const q = busca.value.trim().toLowerCase();
        if (!f) {
          lista.replaceChildren(...CAMPOS.filter((x) => x.nome.toLowerCase().includes(q)).map((x) =>
            el('button', { type: 'button', role: 'option', slot: 'filter-opcao', 'aria-selected': 'false', on: { click: () => { campo = x.id; desenharPop(true); } } },
              icone(x.icone), el('span', { text: x.nome }), E[chave][x.id]?.length ? contagem(E[chave][x.id].length) : icone('chevron-right'))));
          return;
        }
        const marcados = E[chave][f.id] || [];
        lista.replaceChildren(...f.opcoes().filter(([, t]) => t.toLowerCase().includes(q)).map(([v, t]) => {
          const sim = marcados.includes(v);
          return el('button', { type: 'button', role: 'option', slot: 'filter-opcao', 'aria-selected': String(sim), on: { click: () => {
            const atual = new Set(E[chave][f.id] || []);
            sim ? atual.delete(v) : atual.add(v);
            if (atual.size) E[chave][f.id] = [...atual]; else delete E[chave][f.id];
            conteudo(rota()); preencher();
            lista.querySelector(`[data-valor="${CSS.escape(v)}"]`)?.focus();
          } }, 'data-valor': v }, el('span', { slot: 'filter-marca', 'aria-hidden': 'true' }, sim ? icone('check') : null), el('span', { text: t }));
        }));
        if (!lista.children.length) lista.append(el('p', { class: 'peq suave', style: 'padding:6px 8px', text: 'Nada com esse nome.' }));
      };
      busca.addEventListener('input', preencher);
      busca.addEventListener('keydown', (e) => { if (e.key === 'ArrowDown') { e.preventDefault(); lista.querySelector('button')?.focus(); } });
      lista.addEventListener('keydown', (e) => {
        const bs = [...lista.querySelectorAll('button')]; const i = bs.indexOf(document.activeElement);
        if (e.key === 'ArrowDown' && i < bs.length - 1) { e.preventDefault(); bs[i + 1].focus(); }
        if (e.key === 'ArrowUp') { e.preventDefault(); (i > 0 ? bs[i - 1] : busca).focus(); }
      });
      preencher();
      pop.replaceChildren(...[
        f ? el('button', { type: 'button', slot: 'filter-voltar', on: { click: () => { campo = null; desenharPop(true); } } }, icone('arrow-left'), f.nome)
          : el('div', { slot: 'filter-voltar', 'data-titulo': true, text: 'Filtrar por' }),
        busca, lista,
        f && E[chave][f.id]?.length ? el('button', { type: 'button', slot: 'filter-limpar', on: { click: () => { delete E[chave][f.id]; conteudo(rota()); desenharPop(true); } } }, `Limpar ${f.nome.toLowerCase()}`) : null].filter(Boolean));
      if (focarBusca) busca.focus();
    };
    (ancora.closest('dialog') || document.body).append(pop);
    desenharPop(false);
    const r = ancora.getBoundingClientRect();
    pop.style.top = `${Math.round(r.bottom + 4)}px`;
    pop.style.left = `${Math.round(Math.max(8, Math.min(r.left, innerWidth - 248)))}px`;
    pop.addEventListener('toggle', (e) => { if (e.newState === 'closed') { pop.remove(); document.querySelector('[data-slot="filter-bar"] button')?.focus(); } });
    pop.showPopover();
    pop.querySelector('input').focus();
  }

  const chaveVisoes = () => `adv-visoes:${D.usuario?.login || semFict(D.usuario?.nome) || 'demo'}`;
  function lerVisoes() { try { const v = JSON.parse(localStorage.getItem(chaveVisoes()) || '[]'); return Array.isArray(v) ? v : []; } catch { return []; } }
  function gravarVisoes(v) { try { localStorage.setItem(chaveVisoes(), JSON.stringify(v)); return true; } catch { avisar('Este navegador não deixou guardar a visualização.'); return false; } }
  /** Move a visão salva `id` para a posição `para` (na coluna e nas abas, que seguem a mesma ordem). */
  function moverVisao(id, para) {
    const l = lerVisoes();
    const de = l.findIndex((v) => v.id === id);
    if (de < 0 || para < 0 || para >= l.length || de === para) return false;
    const [v] = l.splice(de, 1);
    l.splice(para, 0, v);
    if (!gravarVisoes(l)) return false;
    desenhar();
    document.querySelector(`[data-slot="section-grip"][data-visao="${id}"]`)?.focus();
    return true;
  }
  /** Item de visão salva na coluna com a alça (20×20) para reordenar: arrastar, ou focar a alça e usar ↑ ↓. */
  function alcaVisao(a, i) {
    const caixa = el('div', { slot: 'section-sub', 'data-visao': i.visao });
    const alca = el('button', { type: 'button', slot: 'section-grip', 'data-visao': i.visao, draggable: 'true', 'aria-label': `Reordenar ${i.nome}`, title: 'Arraste, ou use as setas ↑ ↓',
      on: {
        keydown: (e) => {
          if (e.key !== 'ArrowUp' && e.key !== 'ArrowDown') return;
          e.preventDefault();
          const pos = lerVisoes().findIndex((v) => v.id === i.visao);
          if (moverVisao(i.visao, pos + (e.key === 'ArrowUp' ? -1 : 1))) avisar(`"${i.nome}" na posição ${pos + (e.key === 'ArrowUp' ? 0 : 2)}.`);
        },
        dragstart: (e) => { e.dataTransfer.setData('text/x-adv-visao', i.visao); e.dataTransfer.effectAllowed = 'move'; caixa.dataset.arrastando = ''; },
        dragend: () => delete caixa.dataset.arrastando,
      } }, icone('grip-vertical'));
    caixa.addEventListener('dragover', (e) => { if (e.dataTransfer.types.includes('text/x-adv-visao')) { e.preventDefault(); caixa.dataset.alvo = ''; } });
    caixa.addEventListener('dragleave', () => delete caixa.dataset.alvo);
    caixa.addEventListener('drop', (e) => {
      e.preventDefault(); delete caixa.dataset.alvo;
      const id = e.dataTransfer.getData('text/x-adv-visao');
      if (id && id !== i.visao) moverVisao(id, lerVisoes().findIndex((v) => v.id === i.visao));
    });
    caixa.append(a, alca);
    return caixa;
  }
  function aplicarVisao(v) {
    E.visaoSalva = v ? v.id : null;
    E.filtros = v ? copiaFiltros(v.filtros || {}) : {};
    if (v?.visao) E.visao = v.visao;
    conteudo(rota());
  }
  function abasDeVisoes() {
    const visoes = lerVisoes();
    const ativa = visoes.find((v) => v.id === E.visaoSalva) || null;
    const mudou = ativa && (!mesmosFiltros(ativa.filtros || {}, E.filtros) || ativa.visao !== E.visao);
    const aba = (v, nome, ic) => el('button', { type: 'button', slot: 'saved-view', 'aria-pressed': String((v?.id || null) === (ativa?.id || null)),
      title: v ? 'Só você vê, neste navegador. Botão direito: mais opções.' : 'Todos os casos, sem filtro salvo',
      on: { click: () => aplicarVisao(v), contextmenu: v ? (e) => { e.preventDefault(); menuVisao(e.currentTarget, v); } : null } }, icone(ic), nome,
      // Quantos filtros a visão guarda (LíderHub: "10 filtros ativos").
      v && Object.values(v.filtros || {}).filter((x) => x?.length).length ? el('span', { class: 'peq suave', 'aria-label': `${Object.values(v.filtros).filter((x) => x?.length).length} filtros`, text: ` · ${Object.values(v.filtros).filter((x) => x?.length).length} filtro${Object.values(v.filtros).filter((x) => x?.length).length > 1 ? 's' : ''}` }) : null);
    return el('nav', { slot: 'saved-views-tabs', 'aria-label': 'Visualizações salvas' },
      botao('Nova visualização', { variante: 'fantasma', soIcone: true, icone: 'plus', on: { click: novaVisao } }),
      aba(null, 'Todos', 'layout-dashboard'),
      visoes.map((v) => aba(v, v.nome, ICONES_VISAO.includes(v.icone) ? v.icone : 'list')),
      mudou ? botao('Atualizar visualização', { variante: 'fantasma', icone: 'check', on: { click: () => { gravarVisoes(visoes.map((v) => (v.id === ativa.id ? { ...v, filtros: copiaFiltros(E.filtros), visao: E.visao } : v))); avisar(`Visualização "${ativa.nome}" atualizada neste navegador.`); conteudo(rota()); } } }) : null,
      ativa ? botao(`Excluir a visualização ${ativa.nome}`, { variante: 'fantasma', soIcone: true, icone: 'x', on: { click: () => { gravarVisoes(visoes.filter((v) => v.id !== ativa.id)); avisar(`Visualização "${ativa.nome}" excluída deste navegador.`, null, ['Desfazer', () => { gravarVisoes(visoes); E.visaoSalva = ativa.id; desenhar(); }]); aplicarVisao(null); desenhar(); } } }) : null);
  }
  /** Menu da visualização (LíderHub: botão direito na aba): renomear, trocar o ícone, excluir. */
  function menuVisao(ancora, v) {
    popoverEm(ancora, 'visao', `Visualização ${v.nome}`, (redesenhar, fechar) => {
      const nome = el('input', { value: v.nome, maxlength: '40', 'aria-label': 'Nome da visualização' });
      const salvar = (mud) => { gravarVisoes(lerVisoes().map((x) => (x.id === v.id ? { ...x, ...mud } : x))); Object.assign(v, mud); conteudo(rota()); };
      return [
        el('div', { slot: 'menu-cabecalho', 'data-titulo': true }, el('strong', { text: 'Visualização' }), el('span', { class: 'peq suave', text: 'só você vê' })),
        el('label', { slot: 'menu-item', style: 'display:grid;gap:4px;padding:6px 8px' }, el('span', { class: 'peq suave', text: 'Nome' }), nome),
        el('button', { type: 'button', slot: 'menu-item', on: { click: () => { const n = nome.value.trim(); if (n) { salvar({ nome: n.slice(0, 40) }); avisar('Visualização renomeada.'); } fechar(); } } }, icone('check'), 'Salvar o nome'),
        el('div', { slot: 'icon-picker', style: 'padding:4px 8px' }, ICONES_VISAO.map((ic) => el('button', { type: 'button', role: 'radio', 'aria-checked': String(v.icone === ic), 'aria-label': NOMES_ICONE[ic], title: NOMES_ICONE[ic], on: { click: () => { salvar({ icone: ic }); redesenhar(); } } }, icone(ic)))),
        el('div', { slot: 'menu-separador' }),
        el('button', { type: 'button', slot: 'menu-item', on: { click: () => { const l = lerVisoes(); const nova = { ...v, id: `v${Date.now().toString(36)}`, nome: `${v.nome} (cópia)`.slice(0, 40), filtros: copiaFiltros(v.filtros || {}) }; l.splice(l.findIndex((x) => x.id === v.id) + 1, 0, nova); if (gravarVisoes(l)) { fechar(); aplicarVisao(nova); avisar('Visualização duplicada.'); } } } }, icone('copy'), 'Duplicar'),
        ...[[-1, 'arrow-left', 'Mover para a esquerda'], [1, 'arrow-right', 'Mover para a direita']].map(([d, ic, t]) => {
          const l = lerVisoes(); const k = l.findIndex((x) => x.id === v.id); const ok = k + d >= 0 && k + d < l.length;
          return el('button', { type: 'button', slot: 'menu-item', disabled: !ok, on: { click: () => { const m = lerVisoes(); [m[k], m[k + d]] = [m[k + d], m[k]]; gravarVisoes(m); fechar(); conteudo(rota()); } } }, icone(ic), t);
        }),
        el('div', { slot: 'menu-separador' }),
        el('button', { type: 'button', slot: 'menu-item', on: { click: () => { const antes = lerVisoes(); gravarVisoes(antes.filter((x) => x.id !== v.id)); if (E.visaoSalva === v.id) aplicarVisao(null); else conteudo(rota()); avisar(`Visualização "${v.nome}" excluída deste navegador.`, null, ['Desfazer', () => { gravarVisoes(antes); desenhar(); }]); fechar(); desenhar(); } } }, icone('x'), 'Excluir'),
      ];
    }, 272);
  }
  /** Diálogo "Salvar visualização" (448 px): nome e ícone; guarda os filtros e a visão de agora. */
  function novaVisao() {
    const d = el('dialog', { slot: 'dialog', 'aria-labelledby': 'dlg-t' });
    const nome = el('input', { name: 'nome', required: true, maxlength: '40', placeholder: 'Minha visualização', autocomplete: 'off' });
    let escolhido = ICONES_VISAO[0];
    const icones = el('div', { slot: 'icon-picker', role: 'radiogroup', 'aria-label': 'Ícone' }, ICONES_VISAO.map((ic, i) =>
      el('button', { type: 'button', role: 'radio', 'aria-checked': String(i === 0), 'aria-label': NOMES_ICONE[ic], title: NOMES_ICONE[ic], tabindex: i === 0 ? '0' : '-1', on: { click: (e) => {
        escolhido = ic; for (const b of icones.children) { const sim = b === e.currentTarget; b.setAttribute('aria-checked', String(sim)); b.tabIndex = sim ? 0 : -1; }
      }, keydown: (e) => {
        const bs = [...icones.children]; const i2 = bs.indexOf(e.currentTarget);
        const prox = e.key === 'ArrowRight' || e.key === 'ArrowDown' ? bs[(i2 + 1) % bs.length] : e.key === 'ArrowLeft' || e.key === 'ArrowUp' ? bs[(i2 - 1 + bs.length) % bs.length] : null;
        if (prox) { e.preventDefault(); prox.click(); prox.focus(); }
      } } }, icone(ic))));
    const resumo = CAMPOS_FILTRO.filter((f) => E.filtros[f.id]?.length).map((f) => `${f.nome}: ${E.filtros[f.id].map((v) => textoDoValor(f, v)).join(', ')}`);
    const form = el('form', { method: 'dialog' },
      el('div', { slot: 'dialog-corpo' }, el('h2', { id: 'dlg-t', text: 'Salvar visualização' }),
        el('p', { class: 'suave', text: `Guarda a visão (${{ kanban: 'Kanban', lista: 'Lista', relatorio: 'Relatório' }[E.visao]}) e ${resumo.length ? `os filtros: ${resumo.join('; ')}` : 'nenhum filtro'}.` }),
        campo('Nome', nome),
        el('div', { style: 'display:grid;gap:6px' }, el('span', { style: 'font-weight:500', text: 'Ícone' }), icones),
        el('p', { class: 'peq suave', text: 'Só você vê, e só neste navegador.' })),
      el('div', { slot: 'dialog-pe' },
        el('button', { slot: 'button', 'data-variante': 'contorno', type: 'button', on: { click: () => d.close() } }, 'Cancelar'),
        el('button', { slot: 'button', 'data-variante': 'primario', type: 'submit', value: 'ok' }, 'Salvar visualização')));
    d.append(form);
    d.addEventListener('close', () => {
      if (d.returnValue === 'ok' && nome.value.trim()) {
        const v = { id: chaveNova().slice(0, 12), nome: nome.value.trim().slice(0, 40), icone: escolhido, visao: E.visao, filtros: copiaFiltros(E.filtros) };
        if (gravarVisoes([...lerVisoes(), v])) { E.visaoSalva = v.id; avisar(`Visualização "${v.nome}" salva neste navegador.`); }
      }
      const volta = d._volta; d.remove(); conteudo(rota()); volta?.isConnected && volta.focus();
    });
    d._volta = document.activeElement;
    document.body.append(d);
    d.showModal();
    nome.focus();
  }
  function kanban(lista) {
    // Item 194 (LíderHub: a visão recorta as etapas): com o filtro de etapa, só as colunas escolhidas aparecem.
    const recorte = E.filtros.etapa?.length ? E.filtros.etapa : null;
    return el('div', { slot: 'kanban-board' }, N.BLOCOS.filter((b) => !recorte || b.etapas.some((e) => recorte.includes(e))).map((b) => {
      const doBloco = lista.filter((c) => b.etapas.includes(c.etapa));
      const recolhido = E.recolhidos.has(b.id);
      const alternar = () => { recolhido ? E.recolhidos.delete(b.id) : E.recolhidos.add(b.id); conteudo(rota()); };
      return el('section', { slot: 'kanban-bloco', 'aria-label': `${b.nome}: ${doBloco.length} casos` },
        el('div', { slot: 'kanban-bloco-cabecalho' }, el('button', { type: 'button', 'aria-expanded': String(!recolhido), on: { click: alternar } }, icone(recolhido ? 'chevron-right' : 'chevron-down'), b.nome), contagem(doBloco.length)),
        recolhido
          ? el('div', { slot: 'kanban-column', 'data-recolhida': true, role: 'button', tabindex: '0', on: { click: alternar, keydown: (e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); alternar(); } } } }, contagem(doBloco.length), ' ', el('span', { class: 'vertical', text: b.nome }), el('span', { class: 'sr', text: ' — Abrir' }))
          : el('div', { slot: 'kanban-bloco-colunas' }, b.etapas.filter((et) => !recorte || recorte.includes(et)).map((et) => coluna(et, doBloco.filter((c) => c.etapa === et)))));
    }));
  }
  function coluna(etapa, casos) {
    const portao = N.PORTOES[etapa];
    if (!casos.length) {
      return el('div', { slot: 'kanban-column', 'data-vazia': true, 'data-portao': portao ? true : null, 'data-etapa': etapa, title: `${nomeEtapa(etapa)}: nenhum caso`, on: alvoDeArraste(etapa) },
        contagem(0), portao ? icone('stamp') : null, el('span', { class: 'vertical', text: nomeEtapa(etapa) }));
    }
    return el('section', { slot: 'kanban-column', 'data-portao': portao ? true : null, 'data-etapa': etapa, 'aria-label': `${nomeEtapa(etapa)}: ${casos.length} casos`, on: alvoDeArraste(etapa) },
      el('header', { slot: 'kanban-column-cabecalho' }, el('h2', { text: nomeEtapa(etapa) }), contagem(casos.length),
        etapa !== 'encerrado' ? el('button', { type: 'button', slot: 'coluna-menu', 'aria-label': `Novo caso em ${nomeEtapa(etapa)}`, title: `Novo caso em ${nomeEtapa(etapa)}`, on: { click: () => novoCaso(etapa) } }, icone('plus')) : null,
        el('button', { type: 'button', slot: 'coluna-menu', 'aria-label': `Ações da etapa ${nomeEtapa(etapa)}`, title: 'Ações da etapa', 'aria-haspopup': 'menu', on: { click: (e) => menuEtapa(e.currentTarget, etapa) } }, icone('ellipsis'))),
      portao ? el('div', { slot: 'kanban-column-portao' }, seloCurto(portao.nome, `${portao.nome}: ${portao.o_que}`, null, 'stamp'), dica(`${portao.nome}: ${portao.o_que}. O caso só segue depois da decisão, que fica em Aprovações.`)) : null,
      el('div', { slot: 'kanban-column-lista' }, casos.map(cartao)),
      rodapeColuna(casos));
  }
  /** Menu `…` da etapa (LíderHub: Ações da etapa). */
  function menuEtapa(ancora, etapa) {
    popoverEm(ancora, 'etapa', `Ações da etapa ${nomeEtapa(etapa)}`, (r, fechar) => [
      el('div', { slot: 'menu-cabecalho', 'data-titulo': true }, el('strong', { text: nomeEtapa(etapa) }), N.PORTOES[etapa] ? selo(N.PORTOES[etapa].nome, 'pendente', 'stamp') : null),
      itemMenu('list', 'Ver os casos na Lista', 'Filtra a Lista por esta etapa', () => { E.filtros = { etapa: [etapa] }; E.visao = 'lista'; E.visaoSalva = null; conteudo(rota()); }, fechar),
      itemMenu('gauge', 'Meta e limite da etapa', 'Quantos dias o caso pode ficar aqui', '#/config/metas', fechar),
      itemMenu('plus', 'Novo caso nesta etapa', MODO_API ? 'Cria o caso já nesta etapa' : 'Monta o comando adv caso novo', () => novoCaso(etapa), fechar),
      el('div', { slot: 'menu-separador' }),
      el('button', { type: 'button', slot: 'menu-item', on: { click: () => { fechar(); copiar(nomeEtapa(etapa)); } } }, icone('copy'), 'Copiar o nome'),
    ], 288);
  }
  function rodapeColuna(casos) {
    const media = Math.round(casos.reduce((t, c) => t + (c.parado_dias || 0), 0) / casos.length);
    const acima = casos.filter(acimaDaMeta).length;
    const comH = casos.filter((c) => c.honorarios?.valor);
    const soma = comH.reduce((t, c) => t + c.honorarios.valor, 0);
    const valor = E.agregado === 'media' ? `${emDias(media)} na etapa` : E.agregado === 'acima' ? `${acima} acima da meta`
      : E.agregado === 'honorarios' ? (comH.length ? `${reaisCurto(soma)}${comH.length < casos.length ? ` (${comH.length}/${casos.length})` : ''}` : 'sem estimativa') : `${casos.length} caso${casos.length > 1 ? 's' : ''}`;
    return el('footer', { slot: 'kanban-column-pe' },
      el('select', { slot: 'select', 'data-tamanho': 'p', 'aria-label': 'Agregado do rodapé das colunas', on: { change: (e) => { E.agregado = e.target.value; conteudo(rota()); } } },
        AGREGADOS.map(([v, t]) => el('option', { value: v, text: t, selected: E.agregado === v }))),
      el('strong', { 'data-estado': E.agregado === 'acima' && acima ? 'pendente' : null, text: valor }));
  }
  /** Régua do card: um segmento por etapa (feito, atual, futuro), como a régua de progresso do card do LíderHub. */
  function reguaDoCaso(c) {
    const etapas = Object.keys(N.ETAPAS);
    const pos = etapas.indexOf(c.etapa);
    return el('div', { slot: 'case-card-regua', title: `Etapa ${pos + 1} de ${etapas.length}: ${nomeEtapa(c.etapa)}`, 'aria-hidden': 'true' },
      etapas.map((e, i) => el('i', { 'data-passo': i < pos ? 'feito' : i === pos ? 'atual' : 'futuro', 'data-portao': N.PORTOES[e] ? true : null })));
  }
  /**
   * Prontidão (item 116; LíderHub: "Falta a imagem ou o vídeo" / "Pronto para enviar"): a primeira coisa que falta para o
   * caso seguir, pelo que o adv já diz no caso (documentos_pendentes e a aprovação que espera a advogada), ou
   * "Pronto para protocolar" na etapa Protocolo sem nada faltando. Não inventa: sem pendência registrada, não mostra nada.
   */
  function prontidao(c, comAprovacao) {
    if (c.etapa === 'encerrado') return null;
    if (comAprovacao && c.aprovacao && pendentes().some((a) => a.id === c.aprovacao)) return { texto: 'Falta: decisão da advogada', curto: 'Falta decisão', estado: 'pendente', titulo: 'Falta: decisão da advogada' };
    if (c.espera_arquivo) return { texto: `Falta: preparar ${nomeEtapa(c.espera_arquivo.etapa).toLowerCase()} para a advogada`, curto: 'Falta preparar', estado: 'pendente', titulo: `O arquivo da etapa (${c.espera_arquivo.arquivo}) ainda não existe: sem ele não há o que a advogada aprovar.` };
    const docs = c.documentos_pendentes || [];
    if (docs.length) return { texto: `Falta: ${docs[0]}${docs.length > 1 ? ` +${docs.length - 1}` : ''}`, curto: `Falta ${docs.length} documento${docs.length > 1 ? 's' : ''}`, estado: 'pendente', titulo: `Falta: ${docs.join('; ')}` };
    if (c.etapa === 'protocolo' && !(c.aprovacao && pendentes().some((a) => a.id === c.aprovacao))) return { texto: 'Pronto para protocolar', curto: 'Pode protocolar', estado: 'assinado', titulo: 'Pronto para protocolar' };
    return null;
  }
  const chipProntidao = (c, comAprovacao, curto) => { const p = prontidao(c, comAprovacao); if (p && curto && p.curto) p.texto = p.curto; return p ? el('span', { slot: 'prontidao', 'data-estado': p.estado, title: p.titulo || p.texto }, icone(p.estado === 'assinado' ? 'circle-check' : 'circle-dashed'), el('span', { text: p.texto })) : null; };
  function marcar(c, sim) { sim ? E.marcados.add(c.id) : E.marcados.delete(c.id); conteudo(rota()); }
  function cartao(c) {
    const est = estadoCaso(c);
    const pa = c.proxima_acao || {};
    const acaoEst = !pa.descricao ? 'pendente' : acaoVencida(c) ? 'urgente' : (diasAte(pa.data) === 0 ? 'pendente' : null);
    // Um selo só no cartão (redesenho de 03/12/2026): o mais grave, como na Lista; o resto está no caso aberto.
    const selos = [atencao(c)?.ordem === 6 ? null : seloAtencao(c)].filter(Boolean); // "sem próxima ação" já aparece na linha da ação
    const parado = acimaDaMeta(c);
    const arrastavel = c.etapa !== 'encerrado' && (!MODO_API || !E.gravando);
    return el('article', { slot: 'case-card', 'data-estado': est, 'data-marcado': E.marcados.has(c.id) || null, draggable: arrastavel ? 'true' : null, title: arrastavel ? 'Arraste para outra etapa' : null,
      on: arrastavel ? {
        dragstart: (e) => { arrastando = c; e.dataTransfer.effectAllowed = 'move'; e.dataTransfer.setData('text/plain', c.id); e.currentTarget.dataset.arrastando = 'true'; document.querySelector('[data-slot="kanban-board"]')?.setAttribute('data-arrastando', 'true'); },
        dragend: (e) => { delete e.currentTarget.dataset.arrastando; document.querySelector('[data-slot="kanban-board"]')?.removeAttribute('data-arrastando'); document.querySelectorAll('[data-alvo]').forEach((x) => delete x.dataset.alvo); setTimeout(() => { arrastando = null; }, 0); },
      } : null },
      el('input', { type: 'checkbox', checked: E.marcados.has(c.id), 'aria-label': `Marcar ${semFict(c.apelido)}`, on: { change: (e) => marcar(c, e.target.checked), click: (e) => e.stopPropagation() } }),
      el('div', { slot: 'case-card-titulo' }, el('a', { href: `#/casos/${encodeURIComponent(c.id)}` }, ...fict(c.apelido))),
      el('div', { slot: 'case-card-botoes' },
        c.contato ? el('a', { href: `#/atendimento/todas/${encodeURIComponent(c.contato)}`, 'aria-label': `Abrir a conversa de ${semFict(c.apelido)}`, title: 'Abrir a conversa' }, icone('message-circle')) : null,
        el('button', { type: 'button', 'aria-label': `Mais ações de ${semFict(c.apelido)}`, title: 'Mais ações', 'aria-haspopup': 'menu', on: { click: (e) => { e.stopPropagation(); popoverEm(e.currentTarget, 'card', 'Mais ações', (r, fechar) => [
          itemMenu('folder-open', 'Abrir o caso', 'Resumo, documentos, prazos e linha do tempo', `#/casos/${encodeURIComponent(c.id)}`, fechar),
          itemMenu('calendar', 'Remarcar ação', 'Muda a data da próxima ação; fica no histórico', () => remarcar([c]), fechar),
          itemMenu('sticky-note', 'Nova anotação', 'Vai para a linha do tempo, com o seu nome', () => anotar([c]), fechar),
          c.etapa !== 'encerrado' ? itemMenu('move-right', 'Mover para…', 'Confere antes o portão e o que falta', () => moverCaso(c), fechar) : null,
          c.etapa !== 'encerrado' ? itemMenu('scale', 'Registrar desfecho e encerrar', 'Grava resultado e encerra o caso', () => registrarDesfechoModal(c), fechar) : null,
          el('div', { slot: 'menu-separador' }),
          el('button', { type: 'button', slot: 'menu-item', on: { click: () => { fechar(); copiar(c.id); } } }, icone('copy'), 'Copiar o ID do caso'),
        ], 288); } } }, icone('ellipsis'))),
      el('div', { class: 'peq suave', text: `${nomeBeneficio(c.beneficio)} · ${c.fase}` }),
      c.etapa === 'encerrado' ? null : el('div', { slot: 'case-card-acao', 'data-estado': acaoEst, title: pa.descricao ? `${pa.descricao} · ${quando(pa.data)}` : null }, icone(acaoVencida(c) ? 'triangle-exclamation-point' : 'clock'),
        el('span', { slot: 'case-card-acao-texto', text: pa.descricao || 'Sem próxima ação' }),
        pa.descricao && pa.data ? el('span', { slot: 'case-card-acao-data', text: quando(pa.data) }) : null),
      selos.length ? el('div', { slot: 'case-card-selos' }, selos) : null,
      // Cartão enxuto (redesenho de 03/12/2026): a coluna já diz a etapa; prontidão e régua ficam no caso aberto.
      c.etapa === 'encerrado' ? null : el('div', { slot: 'case-card-pe' },
        c.parado_dias ? el('span', { class: 'linha', 'data-estado': parado ? 'pendente' : null, title: c.meta != null ? `meta da etapa: ${c.meta} dias` : null }, icone('hourglass'), `${c.parado_dias} dia${c.parado_dias > 1 ? 's' : ''} na etapa${parado ? ' (acima da meta)' : ''}`) : el('span', { text: 'entrou hoje na etapa' }),
        c.responsavel ? avatar(c.responsavel, { p: true }) : el('span', { slot: 'avatar', 'data-tamanho': 'p', title: 'Sem responsável' }, '–')));
  }
  /** Colunas da Lista (LíderHub: [Colunas visíveis] com Restaurar padrão). "Caso" não sai. */
  const COLUNAS_LISTA = [
    { id: 'atencao', nome: 'Atenção', td: (c) => el('td', {}, seloAtencao(c) || selo('Em dia', 'assinado', 'circle-check')) },
    { id: 'beneficio', nome: 'Benefício', padrao: false, td: (c) => el('td', { text: nomeBeneficio(c.beneficio) }) },
    // O carimbo marca etapa com portão (decisão da advogada): o nome do portão vai na dica e no leitor de tela.
    { id: 'etapa', nome: 'Etapa', td: (c) => {
      const portao = N.PORTOES[c.etapa];
      const valor = el('span', { class: 'linha', title: portao ? `Etapa com decisão da advogada: ${portao.nome}` : null }, nomeEtapa(c.etapa), portao ? icone('stamp') : null, portao ? el('span', { class: 'sr', text: `(decisão da advogada: ${portao.nome})` }) : null);
      return el('td', {}, c.etapa === 'encerrado' ? valor : celulaEditavel(`Mudar a etapa de ${semFict(c.apelido)} (hoje: ${nomeEtapa(c.etapa)})`, valor, (b) => editarEtapaNaCelula(c, b)));
    } },
    { id: 'fase', nome: 'Fase', padrao: false, td: (c) => el('td', { text: c.fase === 'judicial' ? 'Judicial' : 'Administrativa' }) },
    { id: 'acao', nome: 'Próxima ação', td: (c) => {
      const pa = c.proxima_acao;
      const valor = pa?.descricao
        ? el('span', { slot: 'acao-celula' }, el('span', { slot: 'acao-data', 'data-estado': acaoVencida(c) ? 'urgente' : null, text: quando(pa.data) }), el('span', { slot: 'acao-texto', text: pa.descricao }))
        : el('span', { class: 'suave', text: c.etapa === 'encerrado' ? '—' : 'Definir ação' });
      return el('td', { title: pa?.descricao || null }, c.etapa === 'encerrado' ? valor : celulaEditavel(`Editar a próxima ação de ${semFict(c.apelido)}${pa?.descricao ? `: ${pa.descricao}, ${quando(pa.data)}` : ''}`, valor, (b) => editarAcaoNaCelula(c, b)));
    } },
    { id: 'prontidao', nome: 'Prontidão', padrao: false, td: (c) => el('td', {}, chipProntidao(c, true, true) || el('span', { class: 'suave', text: '—' })) },
    { id: 'prazo', nome: 'Prazo', td: (c) => el('td', { title: c.prazo ? `${c.prazo.descricao}${c.prazo.conferido ? '' : ' (estimado: confira)'}` : null }, c.prazo ? el('span', { 'data-estado': c.prazo.nivel === 'urgente' ? 'urgente' : null, text: `${quando(c.prazo.data)}${c.prazo.conferido ? '' : ' ~'}` }) : el('span', { class: 'suave', text: '—' })) },
    { id: 'dias', nome: 'Dias / meta', padrao: false, td: (c) => el('td', { class: acimaDaMeta(c) ? '' : 'suave', style: acimaDaMeta(c) ? 'color:var(--pendente-ink);font-weight:600' : null, text: `${emDias(c.parado_dias)}${c.meta != null ? ` / ${c.meta}` : ''}` }) },
    { id: 'responsavel', nome: 'Responsável', td: (c) => {
      const valor = c.responsavel ? el('span', { class: 'linha' }, avatar(c.responsavel, { p: true }), semFict(c.responsavel).split(' ')[0]) : el('span', { class: 'suave', text: '—' });
      return el('td', { title: semFict(c.responsavel) || 'Sem responsável' }, c.etapa === 'encerrado' ? valor : celulaEditavel(`Mudar o responsável por ${semFict(c.apelido)} (hoje: ${semFict(c.responsavel) || 'ninguém'})`, valor, (b) => editarResponsavelNaCelula(c, b)));
    } },
    { id: 'contrato', nome: 'Contrato', padrao: false, td: (c) => el('td', {}, c.assinatura === 'assinado' ? selo('Assinado', 'assinado', 'signature') : '—') },
    { id: 'criado', nome: 'Criado em', padrao: false, td: (c) => el('td', { class: 'suave', text: c.criado_em ? dataBR(c.criado_em) : '—' }) },
    { id: 'jornada', nome: 'Jornada', padrao: false, td: (c) => el('td', { style: 'min-width:120px' }, reguaDoCaso(c)) },
    { id: 'desfecho', nome: 'Desfecho', padrao: false, td: (c) => el('td', {}, c.desfecho ? selo(N.DESFECHOS?.[c.desfecho.resultado]?.nome || c.desfecho.resultado, { favoravel: 'assinado', desfavoravel: 'urgente', parcial: 'novo' }[tipoDesfecho(c)] || null) : '—') },
  ];
  /** Chave de ordenação de cada coluna (item 4) e o texto de cada célula no CSV (item 5). */
  const ORDEM_COLUNA = {
    caso: (c) => semFict(c.apelido).toLowerCase(), atencao: (c) => ordemDeUrgencia(c), beneficio: (c) => nomeBeneficio(c.beneficio), etapa: (c) => Object.keys(N.ETAPAS).indexOf(c.etapa),
    fase: (c) => c.fase, acao: (c) => c.proxima_acao?.data || '9999', prontidao: (c) => prontidao(c, true)?.texto || '~', prazo: (c) => c.prazo?.data || '9999', dias: (c) => c.parado_dias || 0,
    responsavel: (c) => semFict(c.responsavel || '~'), contrato: (c) => (c.assinatura === 'assinado' ? 0 : 1), criado: (c) => c.criado_em || '', desfecho: (c) => c.desfecho?.resultado || '~', jornada: (c) => Object.keys(N.ETAPAS).indexOf(c.etapa),
  };
  const CSV_COLUNA = {
    caso: (c) => semFict(c.apelido), atencao: (c) => atencao(c)?.texto || '', beneficio: (c) => nomeBeneficio(c.beneficio), etapa: (c) => nomeEtapa(c.etapa), fase: (c) => (c.fase === 'judicial' ? 'Judicial' : 'Administrativa'),
    acao: (c) => (c.proxima_acao?.descricao ? `${c.proxima_acao.descricao} (${c.proxima_acao.data})` : ''), prazo: (c) => (c.prazo ? `${c.prazo.descricao} (${c.prazo.data})` : ''),
    dias: (c) => `${c.parado_dias}${c.meta != null ? `/${c.meta}` : ''}`, responsavel: (c) => semFict(c.responsavel), contrato: (c) => (c.assinatura === 'assinado' ? 'assinado' : ''),
    criado: (c) => c.criado_em || '', prontidao: (c) => prontidao(c, true)?.texto || '', desfecho: (c) => N.DESFECHOS?.[c.desfecho?.resultado]?.nome || '', jornada: (c) => `${Object.keys(N.ETAPAS).indexOf(c.etapa) + 1}/${Object.keys(N.ETAPAS).length}`,
  };
  /** CSV genérico (item 56): cabeçalho e linhas de texto; separador ;, UTF-8 com BOM. */
  function baixarCsv(nome, cab, linhas) {
    const esc = (v) => `"${String(v ?? '').replace(/"/g, '""')}"`;
    const csv = '\ufeff' + [cab.map(esc).join(';'), ...linhas.map((l) => l.map(esc).join(';'))].join('\r\n');
    const a = el('a', { href: URL.createObjectURL(new Blob([csv], { type: 'text/csv;charset=utf-8' })), download: `${nome}-${HOJE}.csv` });
    document.body.append(a); a.click(); setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 500);
    avisar(`Planilha baixada (${nome}-${HOJE}.csv).`);
  }
  /** Exporta a lista como CSV (separador ;, UTF-8 com BOM para o Excel). Só o que está na tela: apelido, sem dado do cliente. */
  function exportarCsv(lista, nome) {
    const cols = ['caso', ...colunasVisiveis()];
    const cab = ['Caso', ...colunasVisiveis().map((id) => COLUNAS_LISTA.find((k) => k.id === id).nome)];
    const esc = (v) => `"${String(v ?? '').replace(/"/g, '""')}"`;
    const csv = '\ufeff' + [cab.map(esc).join(';'), ...lista.map((c) => cols.map((k) => esc(CSV_COLUNA[k](c))).join(';'))].join('\r\n');
    const a = el('a', { href: URL.createObjectURL(new Blob([csv], { type: 'text/csv;charset=utf-8' })), download: `${nome}-${HOJE}.csv` });
    document.body.append(a); a.click(); setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 500);
    avisar(`Planilha com ${lista.length} caso${lista.length === 1 ? '' : 's'} baixada (${nome}-${HOJE}.csv).`);
  }
  const larguras = () => { try { return JSON.parse(localStorage.getItem(`adv-larguras:${D.usuario?.login || 'demo'}`) || '{}'); } catch { return {}; } };
  const colunasPadrao = () => COLUNAS_LISTA.filter((k) => k.padrao !== false).map((k) => k.id);
  function colunasVisiveis() {
    try { const v = JSON.parse(localStorage.getItem(`adv-colunas:${D.usuario?.login || 'demo'}`) || 'null'); if (Array.isArray(v)) return v.filter((id) => COLUNAS_LISTA.some((k) => k.id === id)); } catch { /* padrão */ }
    return colunasPadrao();
  }
  /** Densidade da Lista: compacta (padrão) ou confortável. Guardada neste navegador, por pessoa. */
  const densidadeLista = () => { try { return localStorage.getItem(`adv-densidade:${D.usuario?.login || 'demo'}`) === 'confortavel' ? 'confortavel' : 'compacta'; } catch { return 'compacta'; } };
  const gravarDensidade = (v) => { try { localStorage.setItem(`adv-densidade:${D.usuario?.login || 'demo'}`, v); } catch { /* só nesta aba */ } };
  function abrirColunas(ancora) {
    popoverEm(ancora, 'colunas', 'Colunas visíveis', (redesenhar) => {
      const vis = colunasVisiveis();
      const salvar = (l) => { try { localStorage.setItem(`adv-colunas:${D.usuario?.login || 'demo'}`, JSON.stringify(l)); } catch { /* só nesta aba */ } conteudo(rota()); redesenhar(); };
      return [el('div', { slot: 'menu-cabecalho', 'data-titulo': true }, el('strong', { text: 'Colunas visíveis' })),
        // Densidade logo no topo (antes ficava no fim da lista e só aparecia rolando o menu).
        el('div', { slot: 'menu-grupo', style: 'padding:2px 6px 8px' }, el('div', { class: 'peq suave', text: 'Densidade da lista' }),
          el('div', { slot: 'toggle-group', role: 'group', 'aria-label': 'Densidade da lista', style: 'margin-top:4px' }, [['compacta', 'Compacta'], ['confortavel', 'Confortável']].map(([v, n]) =>
            el('button', { type: 'button', 'aria-pressed': String(densidadeLista() === v), on: { click: () => { gravarDensidade(v); conteudo(rota()); redesenhar(); } } }, n)))),
        el('div', { slot: 'menu-item', 'aria-disabled': 'true', class: 'suave' }, icone('lock'), 'Caso (sempre)'),
        COLUNAS_LISTA.map((k) => el('label', { slot: 'menu-item' }, el('input', { type: 'checkbox', checked: vis.includes(k.id), on: { change: (e) => salvar(e.target.checked ? COLUNAS_LISTA.map((x) => x.id).filter((id) => id === k.id || vis.includes(id)) : vis.filter((id) => id !== k.id)) } }), k.nome)),
        el('div', { slot: 'menu-separador' }),
        el('button', { type: 'button', slot: 'menu-item', on: { click: () => { try { localStorage.removeItem(`adv-colunas:${D.usuario?.login || 'demo'}`); } catch { /* nada */ } conteudo(rota()); redesenhar(); } } }, icone('rotate-ccw'), 'Restaurar padrão')];
    }, 240);
  }
  /* ---------- Edição na célula da Lista: o próprio valor é o botão; grava pelas mesmas ações da ficha ---------- */
  const celulaEditavel = (rotulo, valor, abrir) => {
    const valorTexto = typeof valor === 'string' ? valor : (valor?.textContent || '').trim();
    return el('button', { type: 'button', slot: 'celula-editar', 'aria-haspopup': 'dialog', 'aria-label': valorTexto ? `${valorTexto} — ${rotulo}` : rotulo, title: rotulo, disabled: MODO_API && E.gravando, on: { click: (e) => { e.stopPropagation(); abrir(e.currentTarget); } } }, valor, icone('pencil'));
  };
  const itemDeCelula = (texto, atual, escolher) => el('button', { type: 'button', slot: 'menu-item', 'aria-current': atual ? 'true' : null, on: { click: escolher } }, el('span', { text: texto }), atual ? icone('check') : null);
  function editarAcaoNaCelula(c, ancora) {
    popoverEm(ancora, 'celula', `Próxima ação de ${semFict(c.apelido)}`, (_, fechar) => {
      const atual = c.proxima_acao || {};
      const desc = el('input', { required: true, maxlength: 200, value: atual.descricao || '', placeholder: 'O que precisa ser feito', 'aria-label': 'O que fazer' });
      const data = el('input', { type: 'date', required: true, min: HOJE, value: atual.data && atual.data >= HOJE ? atual.data : '', 'aria-label': 'Quando' });
      const form = el('form', { slot: 'celula-form', on: { submit: (e) => {
        e.preventDefault();
        const d = desc.value.trim();
        if (!d) { desc.focus(); return; }
        fechar();
        fazer(`adv caso proxima --caso casos/${c.id} --descricao "${d}" --data ${data.value}`, { acao: 'remarcar', casos: [c.id], data: data.value, descricao: d }).catch(() => {});
      } } }, desc, data, el('button', { slot: 'button', type: 'submit', 'data-variante': 'primario' }, 'Salvar'));
      setTimeout(() => desc.focus(), 0);
      return form;
    }, 300);
  }
  function editarEtapaNaCelula(c, ancora) {
    popoverEm(ancora, 'celula', `Etapa de ${semFict(c.apelido)}`, (_, fechar) => Object.keys(N.ETAPAS).filter((e) => e !== 'encerrado').map((e) => itemDeCelula(nomeEtapa(e), e === c.etapa, () => { fechar(); moverCaso(c, e); })), 220);
  }
  function editarResponsavelNaCelula(c, ancora) {
    popoverEm(ancora, 'celula', `Responsável por ${semFict(c.apelido)}`, (_, fechar) => [...pessoasDaEquipe(), ''].map((p) => itemDeCelula(p ? semFict(p) : 'Sem responsável', (c.responsavel || '') === p, () => {
      fechar();
      if ((c.responsavel || '') !== p) fazer(`adv caso responsavel --caso casos/${c.id} --nome "${p}"`, { acao: 'caso_responsavel', caso: c.id, nome: p }).catch(() => {});
    })), 220);
  }
  function tabelaCasos(lista) {
    const cols = colunasVisiveis().map((id) => COLUNAS_LISTA.find((k) => k.id === id));
    const ord = E.ordemLista || null;
    if (!ord) lista = [...lista].sort((a, b) => ordemDeUrgencia(a).localeCompare(ordemDeUrgencia(b)));
    if (ord && ORDEM_COLUNA[ord.col]) {
      const f = ORDEM_COLUNA[ord.col];
      lista = [...lista].sort((a, b) => { const x = f(a); const y = f(b); return (x < y ? -1 : x > y ? 1 : 0) * (ord.dir === 'desc' ? -1 : 1); });
    }
    const W = larguras();
    // Com uma coluna redimensionada a tabela passa a largura fixa: as outras precisam de largura própria, senão espremem.
    const PADRAO = { caso: 240, atencao: 165, beneficio: 180, etapa: 150, fase: 130, acao: 400, prontidao: 165, prazo: 110, dias: 120, responsavel: 150, contrato: 120, criado: 120, jornada: 140, desfecho: 140 };
    const fixas = Object.keys(W).length > 0;
    // A Próxima ação tem largura padrão mesmo sem coluna redimensionada (04/12/2026: 280 → 400, para a frase caber).
    const largura = (id) => W[id] || (fixas ? PADRAO[id] || 140 : id === 'acao' ? PADRAO.acao : null);
    // A última coluna reserva 44 px à direita para o Abrir, que flutua por cima: a reserva soma à largura escolhida,
    // senão o conteúdo dela (o selo do contrato, por exemplo) fica cortado debaixo dos botões.
    const ultima = cols.length ? cols.at(-1).id : 'caso';
    const reserva = (id) => (id === ultima ? 44 : 0);
    const total = fixas ? ['caso', ...cols.map((k) => k.id)].reduce((s, id) => s + largura(id) + reserva(id), 40) : 0; // 40: a seleção (o Abrir flutua, largura 0)
    const cabecalho = (id, nome) => {
      const ativo = ord?.col === id;
      const th = el('th', { scope: 'col', 'aria-sort': ativo ? (ord.dir === 'desc' ? 'descending' : 'ascending') : null, style: largura(id) ? `width:${largura(id) + reserva(id)}px${fixas ? '' : `;min-width:${largura(id) + reserva(id)}px`}` : null },
        el('button', { type: 'button', slot: 'ordenar', title: `Ordenar por ${nome}`, on: { click: () => { E.ordemLista = ativo && ord.dir === 'asc' ? { col: id, dir: 'desc' } : ativo && ord.dir === 'desc' ? null : { col: id, dir: 'asc' }; conteudo(rota()); } } },
          nome, icone(ativo ? (ord.dir === 'desc' ? 'chevron-down' : 'chevron-up') : 'chevrons-up-down')));
      // Alça para redimensionar (item 3): arrasta e guarda a largura no navegador.
      // Limites e largura atual anunciados ao leitor de tela (LíderHub: aria-valuenow/min/max na alça; referencia-ui/22).
      const alca = el('span', { slot: 'record-table-resize-handle', role: 'separator', 'aria-orientation': 'vertical', 'aria-label': `Redimensionar coluna ${nome}`, 'aria-valuemin': '70', 'aria-valuemax': '600', 'aria-valuenow': String(largura(id) || 160), tabindex: '0',
        on: { focus: () => alca.setAttribute('aria-valuenow', String(Math.round(th.getBoundingClientRect().width) - reserva(id))) } });
      const guardar = (w) => { const l = larguras(); l[id] = Math.max(70, Math.min(600, Math.round(w - reserva(id)))); try { localStorage.setItem(`adv-larguras:${D.usuario?.login || 'demo'}`, JSON.stringify(l)); } catch { /* só nesta aba */ } th.style.width = `${l[id] + reserva(id)}px`; alca.setAttribute('aria-valuenow', String(l[id])); };
      alca.addEventListener('pointerdown', (e) => {
        e.preventDefault(); alca.setPointerCapture(e.pointerId);
        const x0 = e.clientX; const w0 = th.getBoundingClientRect().width;
        const mover = (ev) => { th.style.width = `${Math.max(70 + reserva(id), w0 + ev.clientX - x0)}px`; };
        const soltar = (ev) => { alca.removeEventListener('pointermove', mover); alca.removeEventListener('pointerup', soltar); guardar(w0 + ev.clientX - x0); };
        alca.addEventListener('pointermove', mover); alca.addEventListener('pointerup', soltar);
      });
      alca.addEventListener('keydown', (e) => { if (e.key === 'ArrowLeft' || e.key === 'ArrowRight') { e.preventDefault(); guardar(th.getBoundingClientRect().width + (e.key === 'ArrowRight' ? 16 : -16)); } });
      th.append(alca);
      return th;
    };
    E.sequenciaCasos = lista.map((c) => c.id); // a gaveta do caso anda nesta ordem (anterior e próximo)
    // Teclado (LíderHub, referencia-ui/22): ↑ ↓ andam entre as linhas, Home e End vão à primeira e à última, Enter abre.
    const andarNaLista = (e) => {
      const tr = e.currentTarget;
      const alvo = { ArrowDown: tr.nextElementSibling, ArrowUp: tr.previousElementSibling, Home: tr.parentElement.firstElementChild, End: tr.parentElement.lastElementChild }[e.key];
      if (!alvo) return;
      e.preventDefault();
      focarLinha(alvo);
    };
    const linhas = lista.map((c) => el('tr', { 'data-estado': estadoCaso(c), 'data-id': c.id, tabindex: '0', on: { click: (e) => { if (e.target.type !== 'checkbox') ir(`casos/${encodeURIComponent(c.id)}`); }, keydown: (e) => { if (e.target !== e.currentTarget) return; if (e.key === 'Enter') ir(`casos/${encodeURIComponent(c.id)}`); else andarNaLista(e); } } },
      // A célula inteira marca (auditoria de UX, 04/12/2026): a caixa sozinha tem 16 px.
      el('td', { on: { click: (e) => { if (e.target !== e.currentTarget) return; e.stopPropagation(); e.currentTarget.firstChild.click(); } } }, el('input', { type: 'checkbox', checked: E.marcados.has(c.id), 'aria-label': `Marcar ${semFict(c.apelido)}`, on: { change: (e) => marcar(c, e.target.checked) } })),
      // LíderHub (referencia-ui/23): o que falta vai na linha de apoio, sob o nome, quando a coluna Prontidão não está à mostra.
      (() => {
        const comBen = !cols.some((k) => k.id === 'beneficio');
        const p = cols.some((k) => k.id === 'prontidao') ? null : prontidao(c, true);
        // A pendência vem primeiro: se a linha não cabe, a reticência corta o benefício, não o que falta.
        const apoio = [p ? el('span', { slot: 'caso-pendencia', 'data-estado': p.estado, title: p.titulo || p.texto, text: p.curto || p.texto }) : null, comBen ? nomeBeneficio(c.beneficio) : null].filter(Boolean);
        return el('td', { title: [semFict(c.apelido), nomeBeneficio(c.beneficio), p?.titulo || p?.texto].filter(Boolean).join(' · ') }, el('strong', { slot: 'caso-nome' }, ...fict(c.apelido)),
          apoio.length ? el('span', { slot: 'caso-beneficio' }, ...apoio.flatMap((x, i) => (i ? [' · ', x] : [x]))) : null);
      })(),
      cols.map((k) => k.td(c)),
      // Ações na linha (aparecem ao passar o mouse ou com o foco na linha): o mais usado sem abrir o caso.
      el('td', { slot: 'abrir-celula' }, el('span', { slot: 'acoes-linha' },
        c.etapa !== 'encerrado' ? el('button', { type: 'button', title: 'Remarcar ação', 'aria-label': `Remarcar a ação de ${semFict(c.apelido)}`, disabled: MODO_API && E.gravando, on: { click: (e) => { e.stopPropagation(); remarcar([c]); } } }, icone('calendar')) : null,
        el('button', { type: 'button', title: 'Nova anotação', 'aria-label': `Anotar em ${semFict(c.apelido)}`, on: { click: (e) => { e.stopPropagation(); anotar([c]); } } }, icone('sticky-note')),
        c.contato ? el('a', { href: `#/atendimento/todas/${encodeURIComponent(c.contato)}`, title: 'Abrir a conversa', 'aria-label': `Abrir a conversa de ${semFict(c.apelido)}`, on: { click: (e) => e.stopPropagation() } }, icone('message-circle')) : null,
        el('a', { href: `#/casos/${encodeURIComponent(c.id)}`, 'aria-label': `Abrir ${semFict(c.apelido)}`, title: 'Abrir', tabindex: '-1' }, icone('maximize-2'))))));
    const todos = lista.length && lista.every((c) => E.marcados.has(c.id));
    const quadro = el('div', { slot: 'record-table-frame' },
      el('table', { slot: 'record-table', 'data-cartoes': '', 'data-lista-casos': '', 'data-compacta': true, 'data-confortavel': densidadeLista() === 'confortavel' ? true : null, 'data-larguras': fixas ? true : null, style: fixas ? `min-width:${total}px` : null },
        el('thead', {}, el('tr', {}, el('th', { scope: 'col', style: fixas ? 'width:40px' : null }, el('input', { type: 'checkbox', checked: Boolean(todos), 'aria-label': 'Marcar todos da lista', on: { change: (e) => { for (const c of lista) e.target.checked ? E.marcados.add(c.id) : E.marcados.delete(c.id); conteudo(rota()); } } })),
          cabecalho('caso', 'Caso'), cols.map((k) => cabecalho(k.id, k.nome)), el('th', { scope: 'col', slot: 'abrir-celula' }, el('span', { class: 'sr', text: 'Abrir' })))),
        el('tbody', {}, linhas)));
    arrastarParaRolar(quadro);
    marcarRolagem(quadro); // sem barra visível: o degradê na borda direita mostra que há mais colunas
    return quadro;
  }


  // ---------- Relatório (padrão do LíderHub: abas Visão geral · Equipe · Perda, cartões com dica e minigráfico, funil clicável) ----------
  /** Período do Funil (Kanban e Lista): o mesmo popover do Relatório, com estado próprio e "Todo o período" por padrão. */
  const PF = () => ({ periodo: E.periodoFunil || 'tudo', base: E.baseFunil || 'entrada', de: E.deFunil || '', ate: E.ateFunil || '' });
  function noPeriodoFunil(c) {
    const p = PF();
    if (p.periodo === 'tudo') return true;
    const [de, ate] = intervaloDoPeriodo(p.periodo, p.de, p.ate);
    const d = p.base === 'encerramento' ? c.encerrado_em : c.criado_em;
    return Boolean(d) && d >= de && d <= ate;
  }
  /** Intervalo [de, até] do período escolhido (datas ISO, até hoje). */
  function intervaloDoPeriodo(p = E.periodo, pDe = E.periodoDe, pAte = E.periodoAte) {
    if (p === 'tudo') return ['0000-01-01', HOJE];
    if (p === 'hoje') return [HOJE, HOJE];
    if (p === 'semana') return [somaDias(HOJE, -((new Date(`${HOJE}T12:00:00Z`).getUTCDay() + 6) % 7)), HOJE];
    if (p === 'mes') return [`${HOJE.slice(0, 7)}-01`, HOJE];
    if (p === 'personalizado') return [pDe || somaDias(HOJE, -29), pAte || HOJE];
    return [somaDias(HOJE, -(Number(p) - 1)), HOJE];
  }
  const rotuloPeriodo = () => (E.periodo === 'personalizado' ? (([de, ate]) => `${dataBR(de).slice(0, 5)} a ${dataBR(ate).slice(0, 5)}`)(intervaloDoPeriodo()) : (ATALHOS_PERIODO.find(([v]) => v === E.periodo) || [0, 'Últimos 30 dias'])[1]);
  const noPeriodo = (iso) => { const [de, ate] = intervaloDoPeriodo(); return Boolean(iso) && iso >= de && iso <= ate; };
  const tipoDesfecho = (c) => N.DESFECHOS?.[c.desfecho?.resultado]?.tipo || null;
  /** Dica no ícone de informação: aparece ao passar o mouse ou ao focar (Tab), como o rich tooltip do LíderHub. */
  function dica(texto) {
    const id = `dica-${Math.random().toString(36).slice(2, 9)}`;
    // Perto da borda direita, o balão abre para a esquerda (auditoria de 03/12/2026: passava da tela e era cortado).
    const lado = (e) => { const s = e.currentTarget; const t = s.querySelector('[role="tooltip"]'); const r = s.getBoundingClientRect(); s.toggleAttribute('data-a-esquerda', r.left + Math.min(288, t.offsetWidth || 288) > innerWidth - 8); };
    return el('span', { slot: 'dica', on: { mouseenter: lado, focusin: lado } }, el('button', { type: 'button', 'aria-describedby': id, 'aria-label': 'O que é isto' }, icone('info')), el('span', { role: 'tooltip', id, text: texto }));
  }
  /** Minigráfico (80×16) de contagem por dia, ou por semana se o período passa de 45 dias. */
  function minigrafico(datas) {
    const [de, ate] = intervaloDoPeriodo();
    const n = Math.max(1, Math.round((Date.parse(`${ate}T12:00:00Z`) - Date.parse(`${de}T12:00:00Z`)) / 86_400_000) + 1);
    const passo = n > 45 ? 7 : 1;
    const baldes = Array(Math.ceil(n / passo)).fill(0);
    for (const d of datas) { const k = Math.floor((Date.parse(`${d}T12:00:00Z`) - Date.parse(`${de}T12:00:00Z`)) / 86_400_000 / passo); if (k >= 0 && k < baldes.length) baldes[k]++; }
    const max = Math.max(1, ...baldes);
    const svg = document.createElementNS(SVG, 'svg');
    svg.setAttribute('viewBox', '0 0 80 16'); svg.setAttribute('aria-hidden', 'true'); svg.dataset.slot = 'report-sparkline';
    const pl = document.createElementNS(SVG, 'polyline');
    pl.setAttribute('points', baldes.map((v, i) => `${baldes.length > 1 ? (i / (baldes.length - 1)) * 80 : 40},${15 - (v / max) * 14}`).join(' '));
    svg.append(pl);
    return svg;
  }
  const cartaoNumero = ({ ic, rotulo, valor, apoio, texto, datas, estado, semDado }) => el('div', { slot: 'report-stat-card', 'data-estado': semNumero(valor) ? null : estado || null, 'data-vazio': semNumero(valor) || null },
    el('div', { slot: 'report-stat-topo' }, el('span', { slot: 'report-stat-icone' }, icone(ic)), el('span', { text: rotulo }), dica(texto)),
    el('strong', { text: semNumero(valor) ? '—' : String(valor) }),
    el('div', { slot: 'report-stat-pe' }, el('span', { class: 'peq suave', text: semNumero(valor) && semDado ? semDado : apoio }), datas && !semNumero(valor) ? minigrafico(datas) : null));
  const cabecaSecao = (titulo, texto) => el('div', { slot: 'report-section-head' }, el('h2', { text: titulo }), dica(texto));
  /** Leva para a Lista com um filtro (clique numa etapa, benefício ou pessoa do relatório). */
  const irParaLista = (campo, valor) => () => { E.filtros = { [campo]: [valor] }; E.visao = 'lista'; E.visaoSalva = null; conteudo(rota()); };

  function relatorio(lista) {
    const aba = ABAS_RELATORIO.some(([a]) => a === E.abaRelatorio) ? E.abaRelatorio : 'geral';
    const abas = el('div', { slot: 'tabs', role: 'tablist', 'aria-label': 'Partes do relatório' }, ABAS_RELATORIO.map(([a, t]) =>
      el('button', { type: 'button', role: 'tab', 'aria-selected': String(a === aba), id: `rel-${a}`, 'aria-controls': 'rel-painel', on: { click: () => { E.abaRelatorio = a; conteudo(rota()); } } }, t)));
    const periodo = botao(rotuloPeriodo(), { icone: 'calendar', on: { click: (e) => abrirPeriodo(e.currentTarget) } });
    periodo.setAttribute('aria-haspopup', 'dialog');
    periodo.setAttribute('aria-label', `Período por ${E.periodoBase === 'encerramento' ? 'encerramento' : 'entrada'}: ${rotuloPeriodo()}`);
    // Sem caso que entrou nem encerrou no período (item 197): a prévia esmaecida e o atalho para os últimos 90 dias.
    const semDado = !lista.some((c) => noPeriodo(c.criado_em) || noPeriodo(c.encerrado_em));
    const [pde, pate] = intervaloDoPeriodo();
    const corpo = semDado && aba !== 'equipe'
      ? relatorioVazio(`Nenhum caso entrou nem encerrou de ${dataBR(pde)} a ${dataBR(pate)}`, 'Os números vêm dos casos da pasta casos/ do escritório, pelo dia em que cada um foi criado e encerrado (o histórico de etapas de cada caso).',
        E.periodo !== '90' && E.periodo !== 'tudo' ? botao('Ver últimos 90 dias', { icone: 'calendar', on: { click: () => { E.periodo = '90'; conteudo(rota()); } } }) : null)
      : { geral: relatorioGeral, equipe: relatorioEquipe, desfechos: relatorioDesfechos }[aba](lista);
    return el('div', { slot: 'report-shell' },
      el('div', { slot: 'report-toolbar' }, abas, el('span', { class: 'espaco' }), el('span', { class: 'peq suave', text: E.periodoBase === 'encerramento' ? 'por encerramento' : 'por entrada' }), periodo),
      el('div', { slot: 'report-corpo', role: 'tabpanel', id: 'rel-painel', 'aria-labelledby': `rel-${aba}` }, corpo,
        MODO_API ? null : el('p', { class: 'peq suave', text: 'Protótipo: a demonstração estática não tem as datas de entrada; no servidor os números do período aparecem.' })));
  }
  /**
   * Relatório sem dado (item 197; LíderHub: Ligações vazia): a prévia esmaecida do que vai aparecer, a frase de onde
   * vêm os dados e, quando há período, o atalho para ampliar.
   */
  function relatorioVazio(texto, deOnde, ampliar) {
    const previa = el('div', { slot: 'report-previa', 'aria-hidden': 'true' },
      el('div', { slot: 'report-stat-row' }, [1, 2, 3, 4].map(() => el('div', { slot: 'report-stat-card' }, el('i'), el('b'), el('i')))),
      el('div', { slot: 'report-card' }, [70, 45, 85, 30, 60].map((w) => el('i', { style: `width:${w}%` }))));
    return el('div', { slot: 'report-vazio' }, previa,
      el('div', { slot: 'report-vazio-msg', role: 'status' }, el('span', { slot: 'empty-icone', 'aria-hidden': 'true' }, icone('chart-column')),
        el('strong', { text: texto }), el('p', { class: 'peq suave', text: deOnde }), ampliar || null));
  }
  /** Popover de período: alternador Entrada | Encerramento, atalhos e, em Personalizado, as datas de e até. */
  function abrirPeriodo(ancora, alvo = 'rel') {
    const K = alvo === 'funil' ? { p: 'periodoFunil', b: 'baseFunil', de: 'deFunil', ate: 'ateFunil', padrao: 'tudo' } : { p: 'periodo', b: 'periodoBase', de: 'periodoDe', ate: 'periodoAte', padrao: '30' };
    const atual = () => E[K.p] || K.padrao;
    document.querySelector('[data-slot="filter-popover"]')?.remove();
    const pop = el('div', { slot: 'filter-popover', 'data-largo': true, 'data-unico': true, popover: 'auto', role: 'dialog', 'aria-label': 'Período do relatório' });
    const desenharPop = () => {
      const base = el('div', { slot: 'toggle-group', role: 'group', 'aria-label': 'Contar pela data de' }, [['entrada', 'Entrada'], ['encerramento', 'Encerramento']].map(([v, t]) =>
        el('button', { type: 'button', 'aria-pressed': String((E[K.b] || 'entrada') === v), on: { click: () => { E[K.b] = v; conteudo(rota()); desenharPop(); } } }, t)));
      const lista = alvo === 'funil' ? [['tudo', 'Todo o período'], ...ATALHOS_PERIODO] : ATALHOS_PERIODO;
      const atalhos = el('div', { slot: 'filter-opcoes', role: 'listbox', 'aria-label': 'Atalhos' }, lista.map(([v, t]) =>
        el('button', { type: 'button', role: 'option', slot: 'filter-opcao', 'aria-selected': String(atual() === v), on: { click: () => {
          E[K.p] = v; conteudo(rota());
          if (v === 'personalizado') desenharPop(); else pop.hidePopover();
        } } }, el('span', { slot: 'filter-marca', 'aria-hidden': 'true' }, atual() === v ? icone('check') : null), el('span', { text: t }))));
      const [de, ate] = intervaloDoPeriodo(atual(), E[K.de], E[K.ate]);
      const datas = atual() === 'personalizado' ? el('div', { slot: 'periodo-datas' },
        el('label', {}, 'De', el('input', { slot: 'input', type: 'date', value: de, max: HOJE, on: { change: (e) => { E[K.de] = e.target.value; conteudo(rota()); } } })),
        el('label', {}, 'Até', el('input', { slot: 'input', type: 'date', value: ate, max: HOJE, on: { change: (e) => { E[K.ate] = e.target.value; conteudo(rota()); } } })),
        el('button', { type: 'button', slot: 'filter-limpar', on: { click: () => { E[K.p] = K.padrao; E[K.de] = ''; E[K.ate] = ''; conteudo(rota()); pop.hidePopover(); } } }, 'Limpar período')) : null;
      pop.replaceChildren(...[base, atalhos, datas].filter(Boolean));
    };
    (ancora.closest('dialog') || document.body).append(pop);
    desenharPop();
    const r = ancora.getBoundingClientRect();
    pop.style.top = `${Math.round(r.bottom + 4)}px`;
    pop.style.left = `${Math.round(Math.max(8, Math.min(r.right - 280, innerWidth - 288)))}px`;
    pop.addEventListener('toggle', (e) => { if (e.newState === 'closed') { pop.remove(); document.querySelector('[data-slot="report-toolbar"] button[aria-haspopup]')?.focus(); } });
    pop.showPopover();
    pop.querySelector('[aria-selected="true"]')?.focus();
  }

  function relatorioGeral(lista) {
    const entraram = lista.filter((c) => noPeriodo(c.criado_em));
    const encerraram = lista.filter((c) => noPeriodo(c.encerrado_em));
    const comDesfecho = encerraram.filter((c) => tipoDesfecho(c) && tipoDesfecho(c) !== 'neutro');
    const exito = comDesfecho.filter((c) => tipoDesfecho(c) === 'favoravel').length;
    const ativos = lista.filter((c) => c.etapa !== 'encerrado');
    // Variação contra o período anterior de mesmo tamanho (item 88).
    const [pde, pate] = intervaloDoPeriodo();
    const dur = Math.round((Date.parse(`${pate}T12:00:00Z`) - Date.parse(`${pde}T12:00:00Z`)) / 86_400_000) + 1;
    const antDe = somaDias(pde, -dur); const antAte = somaDias(pde, -1);
    const noAnt = (d) => Boolean(d) && d >= antDe && d <= antAte;
    const variacao = (agora, antes) => (E.periodo === 'tudo' ? '' : antes ? ` · ${agora >= antes ? '+' : ''}${Math.round(((agora - antes) / antes) * 100)}% vs. anterior` : agora ? ' · novo no período' : '');
    const entAnt = lista.filter((c) => noAnt(c.criado_em)).length;
    const encAnt = lista.filter((c) => noAnt(c.encerrado_em)).length;
    const numeros = el('div', { slot: 'report-stat-row' },
      cartaoNumero({ ic: 'plus', rotulo: 'Entraram', valor: entraram.length, apoio: `caso${entraram.length === 1 ? '' : 's'} aberto${entraram.length === 1 ? '' : 's'}${variacao(entraram.length, entAnt)}`, datas: entraram.map((c) => c.criado_em),
        texto: 'Casos abertos dentro do período, contados pelo dia em que o caso foi criado. É o único número que fala da safra que chegou, e não do desfecho dela; por isso não bate com Encerrados.' }),
      cartaoNumero({ ic: 'circle-check', rotulo: 'Encerrados', valor: encerraram.length, apoio: `chegaram em Encerrado${variacao(encerraram.length, encAnt)}`, datas: encerraram.map((c) => c.encerrado_em),
        texto: 'Casos que chegaram em Encerrado dentro do período, contados pelo dia em que encerraram, com ou sem êxito. Um caso aberto em maio e encerrado hoje conta hoje, não em maio.' }),
      cartaoNumero({ ic: 'trending-up', rotulo: 'Taxa de êxito', valor: pct(exito, comDesfecho.length), apoio: comDesfecho.length ? `${exito} de ${comDesfecho.length} com desfecho` : 'sem desfecho registrado', estado: comDesfecho.length && exito / comDesfecho.length < 0.5 ? 'pendente' : null,
        texto: 'Dos encerrados no período (pelo dia em que encerraram) com desfecho registrado, quantos terminaram a favor do cliente. Desistência e arquivamento não entram na conta. Com poucos desfechos, diz pouco.' }),
      cartaoNumero({ ic: 'activity', rotulo: 'Em andamento', valor: ativos.length, apoio: `foto de agora, em ${Object.keys(N.ETAPAS).length - 1} etapas`,
        texto: 'Casos abertos agora, em qualquer etapa antes de Encerrado. É uma foto de hoje: o período não recorta este número, porque não existe "em andamento de 30 dias atrás" gravado.' }),
      cartaoNumero({ ic: 'hourglass', rotulo: 'Acima da meta', valor: ativos.filter(acimaDaMeta).length, apoio: 'parados além da meta da etapa', estado: ativos.some(acimaDaMeta) ? 'pendente' : null,
        texto: 'Casos em andamento parados há mais dias do que a meta da etapa (adv producao). Foto de hoje, sem período. Cair é bom. Para ver quais são: Casos › Acima da meta da etapa.' }));
    return [numeros,
      cabecaSecao('Funil', 'A jornada dos casos que entraram no período: quantos chegaram a cada etapa, a conversão de uma etapa para a seguinte e a média de dias dos que estão parados nela agora. Clique numa etapa para ver os casos.'),
      funilDoPeriodo(entraram),
      cabecaSecao('Benefício', 'Os casos do período por benefício: quantos entraram, quantos encerraram e quantos terminaram com êxito. Clique numa linha para ver os casos.'),
      tabelaPorBeneficio(lista)];
  }
  function funilDoPeriodo(coorte) {
    const etapas = Object.keys(N.ETAPAS);
    if (!coorte.length) return el('div', { slot: 'report-card' }, el('p', { class: 'suave', text: `Nenhum caso entrou de ${dataBR(intervaloDoPeriodo()[0])} a ${dataBR(intervaloDoPeriodo()[1])}.` }));
    // Item 192 (LíderHub: o funil lê o histórico de movimentações): chegou = passou pela etapa (caso.historico), não
    // "está numa etapa depois dela"; quem pulou aparece como "N pulou" no lugar da conversão. Sem histórico (protótipo),
    // a etapa de hoje.
    const passouPor = (c, e) => (Array.isArray(c.passou) ? c.passou.includes(e) : etapas.indexOf(c.etapa) >= etapas.indexOf(e));
    const chegou = etapas.map((e) => coorte.filter((c) => passouPor(c, e)).length);
    const pulou = etapas.map((e) => coorte.filter((c) => (c.puladas || []).includes(e)).length);
    const media = (e) => { const l = coorte.filter((c) => c.etapa === e && e !== 'encerrado'); return l.length ? Math.round(l.reduce((t, c) => t + (c.parado_dias || 0), 0) / l.length) : null; };
    return el('div', { slot: 'report-card' },
      el('div', { slot: 'report-card-cabecalho' }, el('h3', { text: 'Funil do período' }), el('span', { class: 'peq suave', text: `${coorte.length} caso${coorte.length > 1 ? 's' : ''} que entraram · pelas passagens de etapa · clique numa etapa para ver os casos` })),
      desenhoDoFunil(etapas, chegou, pulou, media, coorte.length));
  }
  /**
   * Item 192, desenho (LíderHub, referencia-ui/20: "O gráfico de funil, por dentro"): uma coluna de 139 por etapa com
   * bolinha, nome, N casos, selo "N% do topo" e selo de tempo; embaixo, a faixa que afina da primeira etapa para as
   * seguintes e, entre as etapas, a pílula da passagem (conversão) ou o aviso âmbar "↑ N pulou". Rola na horizontal.
   */
  function desenhoDoFunil(etapas, chegou, pulou, media, total) {
    const L = 139; const A = 96; const n = etapas.length; const topo = Math.max(1, chegou[0] || total);
    // Altura de cada etapa proporcional ao topo, com um fio mínimo para a etapa vazia continuar visível.
    const alt = chegou.map((v) => Math.max(v ? 6 : 2, (v / topo) * A));
    let d = `M0 ${(A - alt[0]) / 2}`;
    for (let i = 0; i < n; i++) {
      const x0 = i * L; const y = (A - alt[i]) / 2;
      if (i) { const yAnt = (A - alt[i - 1]) / 2; d += ` C${x0 - L * 0.35} ${yAnt} ${x0 - L * 0.15} ${y} ${x0} ${y}`; }
      d += ` L${x0 + L * 0.6} ${y}`;
    }
    d += ` L${n * L} ${(A - alt[n - 1]) / 2} L${n * L} ${(A + alt[n - 1]) / 2}`;
    for (let i = n - 1; i >= 0; i--) {
      const x0 = i * L; const y = (A + alt[i]) / 2;
      d += ` L${x0 + L * 0.6} ${y} L${x0} ${y}`;
      if (i) { const yAnt = (A + alt[i - 1]) / 2; d += ` C${x0 - L * 0.15} ${y} ${x0 - L * 0.35} ${yAnt} ${x0 - L * 0.4} ${yAnt}`; }
    }
    d += ' Z';
    const NS = 'http://www.w3.org/2000/svg';
    const svg = document.createElementNS(NS, 'svg');
    svg.setAttribute('viewBox', `0 0 ${n * L} ${A}`); svg.setAttribute('width', String(n * L)); svg.setAttribute('height', String(A)); svg.setAttribute('aria-hidden', 'true');
    svg.setAttribute('data-slot', 'report-funnel-faixa');
    const area = document.createElementNS(NS, 'path'); area.setAttribute('d', d); svg.append(area);
    for (let i = 1; i < n; i++) { const linha = document.createElementNS(NS, 'line'); Object.entries({ x1: i * L, x2: i * L, y1: 0, y2: A }).forEach(([k, v]) => linha.setAttribute(k, String(v))); svg.append(linha); }
    const tempo = (m) => (m == null ? '—' : m < 1 ? '<1 dia' : `${m} dia${m > 1 ? 's' : ''}`);
    return el('div', { slot: 'report-funnel', style: `--etapas:${n};--coluna:${L}px` },
      el('div', { slot: 'report-funnel-colunas' }, etapas.map((e, i) => {
        const m = media(e);
        return el('button', { type: 'button', slot: 'report-funnel-stage', 'data-portao': N.PORTOES[e] ? true : null,
          'aria-label': `${nomeEtapa(e)}: ${chegou[i]} casos, ${pct(chegou[i], topo)} do topo${pulou[i] ? `, ${pulou[i]} pularam esta etapa` : i ? `, ${pct(chegou[i], chegou[i - 1])} da etapa anterior` : ''}${m != null ? `, ${m} dias em média` : ''}. Ver os casos na etapa.`,
          on: { click: irParaLista('etapa', e) } },
          el('span', { slot: 'report-funnel-nome' }, el('i', { slot: 'report-funnel-ponto', 'aria-hidden': 'true' }), el('span', { text: nomeEtapa(e) })),
          el('span', { slot: 'report-funnel-numero' }, el('strong', { text: String(chegou[i]) }), el('span', { class: 'peq suave', text: chegou[i] === 1 ? 'caso' : 'casos' })),
          el('span', { slot: 'report-funnel-selos' }, selo(`${pct(chegou[i], topo)} do topo`, null, 'percent'), selo(tempo(m), null, 'clock')));
      })),
      el('div', { slot: 'report-funnel-desenho' }, svg,
        etapas.slice(1).map((e, j) => { const i = j + 1;
          return el('span', { slot: 'report-funnel-passagem', 'data-pulou': pulou[i] ? '' : null, style: `left:${i * L}px`, 'aria-hidden': 'true', title: pulou[i] ? `${pulou[i]} caso(s) pularam ${nomeEtapa(e)}` : `De ${nomeEtapa(etapas[i - 1])} para ${nomeEtapa(e)}` },
            pulou[i] ? `↑ ${pulou[i]} pulou` : pct(chegou[i], chegou[i - 1])); })));
  }
  function tabelaPorBeneficio(lista) {
    const linhas = Object.keys(N.BENEFICIOS).map((b) => {
      const l = lista.filter((c) => c.beneficio === b);
      const ent = l.filter((c) => noPeriodo(c.criado_em)).length;
      const enc = l.filter((c) => noPeriodo(c.encerrado_em));
      const comD = enc.filter((c) => tipoDesfecho(c) && tipoDesfecho(c) !== 'neutro');
      return { b, ent, enc: enc.length, exito: comD.filter((c) => tipoDesfecho(c) === 'favoravel').length, comD: comD.length, ativos: l.filter((c) => c.etapa !== 'encerrado').length };
    }).filter((x) => x.ent || x.enc || x.ativos).sort((a, b) => b.ativos + b.ent - (a.ativos + a.ent));
    if (!linhas.length) return el('div', { slot: 'report-card' }, el('p', { class: 'suave', text: 'Nenhum caso.' }));
    const totalAtivos = linhas.reduce((t, x) => t + x.ativos, 0);
    const max = Math.max(1, ...linhas.map((x) => x.ativos));
    const cores = ['var(--primaria)', 'var(--assinado-ink)', 'var(--novo-ink)', 'var(--pendente-ink)', 'var(--urgente-ink)', 'var(--texto-suave)'];
    const csvBen = () => baixarCsv('relatorio-beneficio', ['Benefício', 'Em andamento', 'Entraram', 'Encerrados', 'Com êxito', 'Com desfecho'], linhas.map((x) => [nomeBeneficio(x.b), x.ativos, x.ent, x.enc, x.exito, x.comD]));
    return el('div', { slot: 'report-card' },
      el('div', { style: 'display:flex;justify-content:flex-end' }, botao('Exportar planilha', { variante: 'fantasma', icone: 'download', on: { click: csvBen } })),
      el('div', { slot: 'report-share-bar', role: 'img', 'aria-label': `Em andamento por benefício: ${linhas.filter((x) => x.ativos).map((x) => `${nomeBeneficio(x.b)} ${x.ativos}`).join(', ')}` },
        linhas.filter((x) => x.ativos).map((x, i) => el('i', { title: `${nomeBeneficio(x.b)}: ${x.ativos}`, style: `flex:${x.ativos};background:${cores[i % cores.length]}` }))),
      el('div', { slot: 'record-table-frame' }, el('table', { slot: 'record-table' },
        el('thead', {}, el('tr', {}, ['Benefício', 'Em andamento', 'Entraram', 'Encerrados', 'Êxito'].map((t) => el('th', { scope: 'col', text: t })))),
        el('tbody', {}, linhas.map((x, i) => el('tr', { tabindex: '0', on: { click: irParaLista('beneficio', x.b), keydown: (e) => { if (e.key === 'Enter') irParaLista('beneficio', x.b)(); } } },
          el('td', {}, el('span', { class: 'linha' }, el('i', { slot: 'report-cor', style: x.ativos ? `background:${cores[linhas.filter((y) => y.ativos).indexOf(x) % cores.length]}` : null }), nomeBeneficio(x.b))),
          el('td', {}, el('span', { slot: 'report-in-cell' }, el('span', { text: String(x.ativos) }), el('i', { style: `width:${(x.ativos / max) * 100}%` }))),
          el('td', { text: String(x.ent) }), el('td', { text: String(x.enc) }), el('td', { text: x.comD ? `${pct(x.exito, x.comD)} (${x.exito}/${x.comD})` : '—' })))),
        el('tfoot', {}, el('tr', {}, el('th', { scope: 'row', text: `Total · ${linhas.length} benefício${linhas.length > 1 ? 's' : ''}` }), el('td', { text: String(totalAtivos) }),
          el('td', { text: String(linhas.reduce((t, x) => t + x.ent, 0)) }), el('td', { text: String(linhas.reduce((t, x) => t + x.enc, 0)) }),
          el('td', { text: pct(linhas.reduce((t, x) => t + x.exito, 0), linhas.reduce((t, x) => t + x.comD, 0)) }))))));
  }
  function relatorioEquipe(lista) {
    const pessoas = [...new Set([...D.equipe, ...lista.map((c) => c.responsavel || '')])];
    const linhas = pessoas.map((p) => {
      const l = lista.filter((c) => (c.responsavel || '') === p);
      const at = l.filter((c) => c.etapa !== 'encerrado');
      const enc = l.filter((c) => noPeriodo(c.encerrado_em));
      const comD = enc.filter((c) => tipoDesfecho(c) && tipoDesfecho(c) !== 'neutro');
      const media = at.length ? Math.round(at.reduce((t, c) => t + (c.parado_dias || 0), 0) / at.length) : null;
      return { p, at: at.length, urg: at.filter((c) => estadoCaso(c) === 'urgente').length, acima: at.filter(acimaDaMeta).length, sem: at.filter((c) => !c.proxima_acao?.descricao).length,
        ent: l.filter((c) => noPeriodo(c.criado_em)).length, enc: enc.length, exito: comD.filter((c) => tipoDesfecho(c) === 'favoravel').length, comD: comD.length, media };
    }).filter((x) => x.at || x.ent || x.enc);
    const n = (v, est) => el('td', { 'data-estado': v && est ? est : null, text: String(v) });
    // Cores contra a média do escritório (item 55): até a média verde, até 1,5× âmbar, acima disso vermelho.
    const comMedia = linhas.filter((x) => x.media != null);
    const mediaGeral = comMedia.length ? comMedia.reduce((t, x) => t + x.media, 0) / comMedia.length : null;
    const corMedia = (m) => (m == null || mediaGeral == null ? null : m <= mediaGeral ? 'assinado' : m <= mediaGeral * 1.5 ? 'pendente' : 'urgente');
    const csvEq = () => baixarCsv('relatorio-equipe', ['Responsável', 'Em andamento', 'Urgentes', 'Acima da meta', 'Sem próxima ação', 'Dias na etapa (média)', 'Entraram', 'Encerrados', 'Com êxito', 'Com desfecho'], linhas.map((x) => [semFict(x.p) || 'Sem responsável', x.at, x.urg, x.acima, x.sem, x.media ?? '', x.ent, x.enc, x.exito, x.comD]));
    return [el('div', { style: 'display:flex;justify-content:flex-end' }, botao('Exportar planilha', { variante: 'fantasma', icone: 'download', on: { click: csvEq } })),
      cabecaSecao('Por responsável', 'Carga e resultado de cada pessoa: casos em andamento agora (com urgentes, acima da meta e sem próxima ação) e, no período, quantos entraram e encerraram e a taxa de êxito. Clique numa linha para ver os casos da pessoa.'),
      el('div', { slot: 'record-table-frame' }, el('table', { slot: 'record-table', 'aria-label': 'Resultado por responsável' },
        el('thead', {}, el('tr', {}, ['Responsável', 'Em andamento', 'Urgentes', 'Acima da meta', 'Sem próxima ação', 'Dias na etapa (média)', 'Entraram', 'Encerrados', 'Êxito'].map((t) => el('th', { scope: 'col', text: t })))),
        el('tbody', {}, linhas.map((x) => el('tr', { tabindex: '0', on: { click: irParaLista('responsavel', x.p), keydown: (e) => { if (e.key === 'Enter') irParaLista('responsavel', x.p)(); } } },
          el('td', {}, x.p ? el('span', { class: 'linha' }, avatar(x.p, { p: true }), semFict(x.p)) : el('span', { class: 'suave', text: 'Sem responsável' })),
          n(x.at), n(x.urg, 'urgente'), n(x.acima, 'pendente'), n(x.sem, 'pendente'), el('td', { 'data-estado': corMedia(x.media), title: mediaGeral != null ? `média do escritório: ${emDias(Math.round(mediaGeral))}` : null, text: x.media == null ? '—' : `${emDias(x.media)}` }),
          n(x.ent), n(x.enc), el('td', { text: x.comD ? `${pct(x.exito, x.comD)} (${x.exito}/${x.comD})` : '—' })))))),
      el('div', { slot: 'report-chart-row' }, cargaDaEquipe(linhas), destaquesDaEquipe(linhas)),
      el('p', { class: 'peq suave', text: `A pessoa conta pelo responsável do caso. Dias na etapa: verde até a média do escritório (${mediaGeral != null ? emDias(Math.round(mediaGeral)) : '—'}), âmbar até 1,5×, vermelho acima.` })];
  }
  /**
   * Distribuição da carga (item 131; LíderHub: "Quanto cada pessoa puxou do período"): os casos em andamento por
   * responsável, total no centro, "Sem responsável" à parte e cada linha leva à Lista filtrada.
   */
  function cargaDaEquipe(linhas) {
    const com = linhas.filter((x) => x.p && x.at).sort((a, b) => b.at - a.at);
    const sem = linhas.find((x) => !x.p)?.at || 0;
    const total = com.reduce((t, x) => t + x.at, 0) + sem;
    const cab = el('div', { slot: 'report-card-cabecalho' }, el('span', { slot: 'report-stat-icone' }, icone('users')), el('div', { style: 'margin-right:auto' }, el('h3', { text: 'Distribuição da carga' }), el('div', { class: 'peq suave', text: 'Quanto cada pessoa tem em andamento agora' })));
    if (!total) return el('section', { slot: 'report-chart-card' }, cab, el('p', { class: 'peq suave', text: '— Ninguém com casos: nenhum caso em andamento agora.' }));
    let acc = 0;
    const grau = (q) => (q / total) * 360;
    const fatias = [...com.map((x, i) => [x.at, CORES_PESSOA[i % CORES_PESSOA.length]]), ...(sem ? [[sem, 'var(--borda-forte)']] : [])].map(([q, cor]) => { const a = acc; acc += q; return `${cor} ${grau(a)}deg ${grau(acc)}deg`; });
    const linhaLegenda = (nome, q, cor, alvo) => el('li', {}, el('button', { type: 'button', slot: 'report-legenda-botao', 'aria-label': `${nome}: ${q} caso${q > 1 ? 's' : ''} (${pct(q, total)}). Ver na Lista.`, on: { click: irParaLista('responsavel', alvo) } },
      el('i', { style: `background:${cor}` }), el('span', { text: nome }), el('strong', { text: String(q) }), el('span', { class: 'peq suave', text: pct(q, total) })));
    return el('section', { slot: 'report-chart-card' }, cab,
      el('div', { slot: 'report-donut-area' },
        el('div', { slot: 'report-donut-centro' },
          el('div', { slot: 'report-donut', role: 'img', 'aria-label': `${total} casos em andamento: ${com.map((x) => `${semFict(x.p)} ${x.at}`).concat(sem ? [`sem responsável ${sem}`] : []).join(', ')}`, style: `background:conic-gradient(${fatias.join(', ')})` }),
          el('span', { 'aria-hidden': 'true' }, el('strong', { text: String(total) }), el('small', { text: total === 1 ? 'caso' : 'casos' }))),
        el('ul', { slot: 'report-donut-legend' }, com.map((x, i) => linhaLegenda(semFict(x.p), x.at, CORES_PESSOA[i % CORES_PESSOA.length], x.p)),
          sem ? linhaLegenda('Sem responsável', sem, 'var(--borda-forte)', '') : null)),
      el('div', { slot: 'report-card-pe' }, el('span', { class: 'peq suave', text: `${total} caso${total > 1 ? 's' : ''} em andamento, de toda a equipe` }),
        el('button', { type: 'button', slot: 'link-seta', on: { click: () => { E.filtros = {}; E.visao = 'lista'; E.visaoSalva = null; conteudo(rota()); } } }, 'Ver na Lista', icone('arrow-up-right'))));
  }
  /**
   * Destaques do período (item 132; LíderHub: "Quem se destacou em cada métrica"): pelo que o adv mede. Sem quem
   * destacar, "— Ninguém em destaque" e o motivo.
   */
  function destaquesDaEquipe(linhas) {
    const pessoas = linhas.filter((x) => x.p);
    const melhor = (l, v) => l.reduce((m, x) => (m == null || v(x) > v(m) ? x : m), null);
    const item = (ic, titulo, x, valor, vazio) => el('li', { slot: 'destaque' }, el('span', { slot: 'report-stat-icone' }, icone(ic)),
      el('div', {}, el('div', { class: 'peq suave', text: titulo }),
        x ? el('div', { class: 'linha' }, avatar(x.p, { p: true }), el('strong', { text: semFict(x.p) })) : el('div', { class: 'suave', text: '— Ninguém em destaque' }),
        el('div', { class: 'peq suave', text: x ? valor : vazio })));
    const enc = melhor(pessoas.filter((x) => x.enc), (x) => x.enc);
    const totEnc = pessoas.reduce((t, x) => t + x.enc, 0);
    const exito = melhor(pessoas.filter((x) => x.comD >= 3), (x) => x.exito / x.comD + x.comD / 1e4);
    const agil = melhor(pessoas.filter((x) => x.media != null && x.at >= 2), (x) => -x.media);
    const ent = melhor(pessoas.filter((x) => x.ent), (x) => x.ent);
    const totEnt = pessoas.reduce((t, x) => t + x.ent, 0);
    return el('section', { slot: 'report-chart-card' },
      el('div', { slot: 'report-card-cabecalho' }, el('span', { slot: 'report-stat-icone' }, icone('trophy')), el('div', { style: 'margin-right:auto' }, el('h3', { text: 'Destaques do período' }), el('div', { class: 'peq suave', text: 'Quem se destacou em cada medida' }))),
      el('ul', { slot: 'destaques' },
        item('circle-check', 'Encerrou mais', enc, enc && `${enc.enc} caso${enc.enc > 1 ? 's' : ''} · ${pct(enc.enc, totEnc)} do que a equipe encerrou`, 'nenhum caso encerrado no período'),
        item('trending-up', 'Maior taxa de êxito', exito, exito && `${pct(exito.exito, exito.comD)} (${exito.exito} de ${exito.comD} com desfecho)`, 'ninguém com 3 ou mais desfechos registrados no período'),
        item('hourglass', 'Menos dias parados', agil, agil && `${emDias(agil.media)} na etapa, em média, com ${agil.at} casos`, 'ninguém com 2 ou mais casos em andamento'),
        item('plus', 'Recebeu mais casos', ent, ent && `${ent.ent} caso${ent.ent > 1 ? 's' : ''} · ${pct(ent.ent, totEnt)} dos que entraram`, 'nenhum caso entrou no período com responsável')));
  }
  function relatorioDesfechos(lista) {
    const enc = lista.filter((c) => noPeriodo(c.encerrado_em));
    const por = (t) => enc.filter((c) => tipoDesfecho(c) === t);
    const fav = por('favoravel'), parc = por('parcial'), desf = por('desfavoravel'), neutro = por('neutro');
    const sem = enc.filter((c) => !c.desfecho);
    const base = fav.length + parc.length + desf.length;
    const valor = enc.reduce((t, c) => t + (Number.isFinite(c.desfecho?.valor) ? c.desfecho.valor : 0), 0);
    const contagem = Object.entries(N.DESFECHOS).map(([k, v]) => [k, v, enc.filter((c) => c.desfecho?.resultado === k).length]).filter(([, , q]) => q);
    const corTipo = { favoravel: 'var(--assinado-ink)', parcial: 'var(--novo-ink)', desfavoravel: 'var(--urgente-ink)', neutro: 'var(--texto-suave)' };
    let acc = 0;
    const grau = (q) => (q / Math.max(1, enc.length)) * 360;
    const fatias = contagem.map(([, v, q]) => { const a = acc; acc += q; return `${corTipo[v.tipo]} ${grau(a)}deg ${grau(acc)}deg`; });
    const semDesf = sem.length ? `${fatias.length ? ', ' : ''}var(--borda-forte) ${grau(acc)}deg 360deg` : '';
    const porBeneficio = Object.keys(N.BENEFICIOS).map((b) => { const l = enc.filter((c) => c.beneficio === b && tipoDesfecho(c) && tipoDesfecho(c) !== 'neutro'); return [b, l.filter((c) => tipoDesfecho(c) === 'favoravel').length, l.length]; }).filter(([, , t]) => t);
    return [cabecaSecao('Desfechos', 'Como terminaram os casos encerrados no período, pelo desfecho registrado com adv caso desfecho. Desistência e arquivamento ficam fora da taxa de êxito.'),
      el('div', { slot: 'report-stat-row', 'data-colunas': 4 },
        cartaoNumero({ ic: 'trending-up', rotulo: 'Com êxito', valor: fav.length, apoio: valor ? `${reais(valor)} recuperados` : 'concedido, procedente ou acordo', texto: 'Concedido, procedente ou acordo, pelo dia do encerramento dentro do período. O valor recuperado soma só o que foi registrado no desfecho.' }),
        cartaoNumero({ ic: 'trending-down', rotulo: 'Sem êxito', valor: desf.length, apoio: parc.length ? `e ${parc.length} parcial${parc.length > 1 ? 'is' : ''}` : 'indeferido ou improcedente', estado: desf.length ? 'urgente' : null, texto: 'Indeferido ou improcedente, pelo dia do encerramento dentro do período. Cair é bom. Vale olhar a nota do desfecho e se cabe recurso ou novo pedido.' }),
        cartaoNumero({ ic: 'percent', rotulo: 'Taxa de êxito', valor: pct(fav.length, base), apoio: base ? `${fav.length} de ${base}${base < 5 ? ' (amostra pequena)' : ''}` : 'sem desfecho no período', texto: 'Com êxito dividido por (com êxito + parcial + sem êxito). Desistência e arquivamento ficam fora, por isso a soma dos cartões não bate com Encerrados. É a mesma conta do adv producao.' }),
        cartaoNumero({ ic: 'circle-question-mark', rotulo: 'Sem desfecho', valor: sem.length, apoio: 'encerrados sem resultado registrado', estado: sem.length ? 'pendente' : null, texto: 'Casos encerrados no período sem o resultado registrado. Cair é bom: quanto maior, menos dá para confiar na taxa. Registre com adv caso desfecho.' })),
      cabecaSecao('Resultado e benefício', 'Duas leituras dos mesmos encerramentos: o resultado registrado, em fatias, e a taxa de êxito por benefício.'),
      el('div', { slot: 'report-chart-row' },
        el('section', { slot: 'report-chart-card' }, el('div', { slot: 'report-card-cabecalho' }, el('span', { slot: 'report-stat-icone' }, icone('scale')), el('h3', { text: 'Resultados' }), el('span', { class: 'peq suave', text: `${enc.length} encerrado${enc.length === 1 ? '' : 's'}` })),
          enc.length ? el('div', { slot: 'report-donut-area' },
            el('div', { slot: 'report-donut', role: 'img', 'aria-label': contagem.map(([, v, q]) => `${v.nome} ${q}`).concat(sem.length ? [`sem desfecho ${sem.length}`] : []).join(', '), style: `background:conic-gradient(${fatias.join(', ')}${semDesf})` }),
            el('ul', { slot: 'report-donut-legend' }, contagem.map(([, v, q]) => el('li', {}, el('i', { style: `background:${corTipo[v.tipo]}` }), el('span', { text: v.nome }), el('strong', { text: String(q) }))),
              sem.length ? el('li', {}, el('i', { style: 'background:var(--borda-forte)' }), el('span', { text: 'Sem desfecho' }), el('strong', { text: String(sem.length) })) : null))
            : el('p', { class: 'suave', text: 'Nenhum caso encerrou no período.' })),
        // Onde termina sem êxito (item 54): a etapa em que o caso estava antes de ir para Encerrado.
        el('section', { slot: 'report-chart-card' }, el('div', { slot: 'report-card-cabecalho' }, el('span', { slot: 'report-stat-icone' }, icone('kanban')), el('h3', { text: 'Onde termina sem êxito' }), el('span', { class: 'peq suave', text: 'etapa antes do encerramento' })),
          desf.length ? Object.entries(desf.reduce((t, c) => { const e = c.etapa_antes_encerrar || '?'; t[e] = (t[e] || 0) + 1; return t; }, {})).sort((a, b) => b[1] - a[1]).map(([e, q]) => el('div', { slot: 'report-barra', 'data-estado': 'urgente' }, el('span', { text: e === '?' ? 'sem registro' : nomeEtapa(e) }), el('i', { style: `width:${(q / desf.length) * 100}%` }), el('span', { text: String(q) })))
            : el('p', { class: 'suave', text: 'Nenhum caso sem êxito no período.' })),
        el('section', { slot: 'report-chart-card' }, el('div', { slot: 'report-card-cabecalho' }, el('span', { slot: 'report-stat-icone' }, icone('briefcase')), el('h3', { text: 'Êxito por benefício' }), el('span', { class: 'peq suave', text: 'com desfecho' })),
          porBeneficio.length ? porBeneficio.map(([b, f, t]) => el('div', { slot: 'report-barra', 'data-estado': f / t < 0.5 ? 'pendente' : null }, el('span', { text: nomeBeneficio(b) }), el('i', { style: `width:${(f / t) * 100}%` }), el('span', { text: `${f}/${t}` })))
            : el('p', { class: 'suave', text: 'Sem desfecho registrado no período.' }))),
      neutro.length ? el('p', { class: 'peq suave', text: `${neutro.length} desistência${neutro.length > 1 ? 's' : ''} ou arquivamento${neutro.length > 1 ? 's' : ''} no período, fora da taxa.` }) : null];
  }
  function barraEmMassa() {
    if (!E.marcados.size) return null;
    const sel = D.casos.filter((c) => E.marcados.has(c.id));
    const lote = (acaoLote) => () => fazer(`adv lote ${acaoLote} --casos ${sel.map((c) => c.id).join(',')}`, { acao: 'lote', sub: acaoLote, casos: sel.map((c) => c.id) });
    return el('div', { slot: 'bulk-actions-bar', role: 'toolbar', 'aria-label': 'Ações nos casos marcados' },
      el('strong', { text: `${sel.length} marcado${sel.length > 1 ? 's' : ''}` }),
      botao('Remarcar ação', { escrita: true, icone: 'calendar', on: { click: () => remarcar(sel) } }),
      botao('Nova anotação', { escrita: true, icone: 'sticky-note', on: { click: () => anotar(sel) } }),
      botao('Conferir documentos', { escrita: true, icone: 'files', on: { click: lote('documentos') } }),
      botao('Gerar resumo', { escrita: true, icone: 'file-text', on: { click: lote('resumo') } }),
      botao('Exportar marcados', { icone: 'download', on: { click: () => exportarCsv(sel, 'casos-marcados') } }),
      E.visao !== 'lista' ? botao('Ver na Lista', { icone: 'list', on: { click: () => { E.visao = 'lista'; conteudo(rota()); } } }) : null,
      botao('Desmarcar todos', { variante: 'fantasma', soIcone: true, icone: 'x', on: { click: () => { E.marcados.clear(); conteudo(rota()); } } }));
  }

  // ---------- T2: atendimento ----------
  /**
   * Lida/não lida e fixadas (itens 153 e 155; LíderHub: "Marcar como lida", "Fixar"): de cada pessoa, só neste navegador.
   * O escritório não grava quem leu: a conversa é não lida quando a pessoa escreveu depois da última leitura daqui.
   */
  const chaveLocalWA = (k) => `adv-wa-${k}:${D.usuario?.login || 'demo'}`;
  const lerLocalWA = (k) => { try { return JSON.parse(localStorage.getItem(chaveLocalWA(k)) || '{}') || {}; } catch { return {}; } };
  const gravarLocalWA = (k, v) => { try { localStorage.setItem(chaveLocalWA(k), JSON.stringify(v)); } catch { /* sem armazenamento: vale só agora */ } };
  function naoLida(c) {
    const lido = lerLocalWA('lidas')[c.id];
    if (lido === '0') return true;
    const ent = c.ultima_entrada || '';
    if (lido) return ent > lido;
    return ent ? ent > (c.ultima_saida || '') : Boolean(c.nao_lidas);
  }
  function marcarLida(c, lida = true) { const l = lerLocalWA('lidas'); l[c.id] = lida ? (c.ultima_entrada || new Date().toISOString()) : '0'; gravarLocalWA('lidas', l); }
  const fixada = (c) => Boolean(lerLocalWA('fixadas')[c.id]);
  function fixar(c) { const l = lerLocalWA('fixadas'); if (l[c.id]) delete l[c.id]; else l[c.id] = new Date().toISOString(); gravarLocalWA('fixadas', l); }
  /** Filtro das Conversas em 2 níveis (LíderHub: Filtrar conversas): fase, motivo, caso ligado e não lidas. */
  const CAMPOS_WA = [
    { id: 'fase', nome: 'Fase', icone: 'milestone', opcoes: () => Object.entries(N.FASES_WA), casa: (c, v) => c.fase === v },
    { id: 'motivo', nome: 'Motivo da passagem', icone: 'hand', opcoes: () => Object.entries(N.MOTIVOS), casa: (c, v) => c.motivo === v },
    { id: 'caso', nome: 'Caso', icone: 'folder-open', opcoes: () => [['com', 'Com caso aberto'], ['sem', 'Sem caso']], casa: (c, v) => (v === 'com' ? Boolean(c.caso) : !c.caso) },
    { id: 'lidas', nome: 'Leitura', icone: 'check-check', opcoes: () => [['nao_lidas', 'Com mensagem não lida'], ['urgente', 'Urgentes'], ['fixadas', 'Fixadas por você'], ['soneca', 'Em soneca']],
      casa: (c, v) => (v === 'nao_lidas' ? naoLida(c) : v === 'fixadas' ? fixada(c) : v === 'soneca' ? Boolean(c.soneca) : Boolean(c.urgente)) },
    // Item 154 (LíderHub: filtro de 2 níveis): inatividade do cliente, data de criação e quem falou por último.
    { id: 'inatividade', nome: 'Inatividade do cliente', icone: 'clock', operador: () => 'é de', opcoes: () => [['1', 'Sem escrever há 24 h ou mais'], ['3', 'Há 3 dias ou mais'], ['7', 'Há 7 dias ou mais'], ['30', 'Há 30 dias ou mais']],
      casa: (c, v) => desde(c.ultima_entrada) >= Number(v) * DIA_MS },
    { id: 'criacao', nome: 'Data de criação', icone: 'calendar-plus', operador: () => 'está', opcoes: () => [['1', 'Nas últimas 24 h'], ['7', 'Nos últimos 7 dias'], ['30', 'Nos últimos 30 dias'], ['90', 'Nos últimos 90 dias']],
      casa: (c, v) => desde(c.criado_em) < Number(v) * DIA_MS },
    { id: 'interacao', nome: 'Interação', icone: 'message-square', opcoes: () => [['cliente', 'O cliente escreveu por último'], ['escritorio', 'O escritório respondeu por último'], ['nunca', 'O escritório ainda não respondeu']],
      casa: (c, v) => { const e = c.ultima_entrada || '', s2 = c.ultima_saida || ''; return v === 'cliente' ? e > s2 : v === 'escritorio' ? Boolean(s2) && s2 >= e : !s2; } },
    // Itens 133 e 138: as linhas do relatório levam às conversas com estes filtros.
    { id: 'avaliacao', nome: 'Avaliação', icone: 'star', opcoes: () => [['5', '5 estrelas'], ['4', '4 estrelas'], ['3', '3 estrelas'], ['2', '2 estrelas'], ['1', '1 estrela'], ['sem', 'Sem avaliação']],
      casa: (c, v) => (v === 'sem' ? !(c.avaliacoes || []).length : (c.avaliacoes || []).some((a) => String(a.nota) === v)) },
    { id: 'fechamento', nome: 'Motivo de fechamento', icone: 'circle-check', opcoes: () => [...Object.entries(N.MOTIVOS_FECHAMENTO || {}).map(([k, m]) => [k, m.nome]), ['sem', 'Resolvida sem motivo']],
      casa: (c, v) => { const r = (c.resolucoes || []).at(-1); return Boolean(r) && (v === 'sem' ? !r.motivo : r.motivo === v); } },
  ];
  const chaveFiltrosWA = () => `adv-filtros-wa:${D.usuario?.login || 'demo'}`;
  function lerFiltrosWA() { try { const v = JSON.parse(localStorage.getItem(chaveFiltrosWA()) || '[]'); return Array.isArray(v) ? v : []; } catch { return []; } }
  /** Filtros salvos das Conversas (LíderHub: "Salvar filtro atual"): pílula, escopo, ordem, busca e filtros, com nome. */
  function abrirFiltrosSalvosWA(ancora) {
    popoverEm(ancora, 'filtros-wa', 'Filtros salvos', (redesenhar, fechar) => {
      const l = lerFiltrosWA();
      const aplicar = (f) => { Object.assign(E, { escopoWA: f.escopo, ordemWA: f.ordem, buscaWA: f.busca, filtrosWA: copiaFiltros(f.filtros || {}) }); fechar(); ir(`atendimento/${f.pilula || 'todas'}`); conteudo(rota()); };
      return [
        el('div', { slot: 'menu-cabecalho', 'data-titulo': true }, el('strong', { text: 'Filtros salvos' }), el('span', { class: 'peq suave', text: 'só você vê' })),
        l.length ? l.map((f) => el('div', { slot: 'menu-item', style: 'display:grid;grid-template-columns:1fr 24px' },
          el('button', { type: 'button', style: 'text-align:left', on: { click: () => aplicar(f) } }, el('span', { text: f.nome }), fraseDosFiltros(CAMPOS_WA, f.filtros) ? el('span', { class: 'peq suave', style: 'display:block', text: fraseDosFiltros(CAMPOS_WA, f.filtros) }) : null),
          el('button', { type: 'button', 'aria-label': `Excluir o filtro ${f.nome}`, title: 'Excluir', on: { click: () => { try { localStorage.setItem(chaveFiltrosWA(), JSON.stringify(lerFiltrosWA().filter((x) => x.id !== f.id))); } catch { /* nada */ } redesenhar(); } } }, icone('x'))))
          : el('p', { class: 'peq suave', style: 'padding:6px 8px', text: 'Nenhum filtro salvo ainda.' }),
        el('div', { slot: 'menu-separador' }),
        el('button', { type: 'button', slot: 'menu-item', on: { click: () => { fechar(); salvarFiltroWA(); } } }, icone('plus'), 'Salvar filtro atual'),
      ];
    }, 260);
  }
  function salvarFiltroWA() {
    const nome = el('input', { required: true, maxlength: '40', placeholder: 'Ex.: Prazo correndo sem caso' });
    const resumo = [FILTROS_WA.find(([f]) => f === E.filtroWA)?.[1], E.escopoWA === 'minhas' ? 'minhas' : null, fraseDosFiltros(CAMPOS_WA, E.filtrosWA) || null, E.buscaWA ? `busca "${E.buscaWA}"` : null].filter(Boolean).join(' · ');
    const d = el('dialog', { slot: 'dialog', 'aria-labelledby': 'dlg-t' });
    d.append(el('form', { method: 'dialog' },
      el('div', { slot: 'dialog-corpo' }, el('h2', { id: 'dlg-t', text: 'Salvar filtro' }), el('p', { class: 'suave', text: resumo }), campo('Nome', nome), el('p', { class: 'peq suave', text: 'Só você vê, e só neste navegador.' })),
      el('div', { slot: 'dialog-pe' }, el('button', { slot: 'button', 'data-variante': 'contorno', type: 'button', on: { click: () => d.close() } }, 'Cancelar'), el('button', { slot: 'button', 'data-variante': 'primario', type: 'submit', value: 'ok' }, 'Salvar filtro'))));
    d.addEventListener('close', () => {
      if (d.returnValue === 'ok' && nome.value.trim()) {
        try { localStorage.setItem(chaveFiltrosWA(), JSON.stringify([...lerFiltrosWA(), { id: chaveNova().slice(0, 10), nome: nome.value.trim().slice(0, 40), pilula: E.filtroWA, escopo: E.escopoWA || 'todas', ordem: E.ordemWA || 'recentes', busca: E.buscaWA || '', filtros: copiaFiltros(E.filtrosWA || {}) }])); avisar('Filtro salvo neste navegador.'); } catch { avisar('Este navegador não deixou guardar.'); }
      }
      d.remove();
    });
    document.body.append(d); d.showModal(); nome.focus();
  }
  /** Relatório do atendimento (LíderHub: Atendimentos › Relatório), com o que o adv tem: estado, fase, motivo e espera. */
  /** Avaliação do atendimento (item 96): média, quantas, distribuição de 1 a 5 e os últimos comentários. */
  // ---------- Relatório do atendimento (itens 133 a 138; LíderHub: Atendimentos › Relatório, abas Visão geral · Satisfação · Motivos) ----------
  const relWA = () => D.relatorio_atendimento || { dias: 30, voltou_horas: 24, chegadas: Array.from({ length: 7 }, () => Array(24).fill(0)), resolucoes: [], eventos: {} };
  const nomeFechamento = (m) => (m ? N.MOTIVOS_FECHAMENTO?.[m]?.nome || m : 'Sem motivo');
  const categoriaDe = (m) => (m ? N.MOTIVOS_FECHAMENTO?.[m]?.categoria || null : null);
  const estrelas = (n) => el('span', { slot: 'estrelas', 'aria-label': `${n} de 5`, title: `${n} de 5` }, ...[1, 2, 3, 4, 5].map((i) => el('i', { 'data-cheia': i <= n || null, 'aria-hidden': 'true' }, icone('star'))));
  /** Leva às Conversas com um filtro (o mesmo do botão Filtrar conversas). */
  const irConversasCom = (campo, valores) => () => { E.filtrosWA = { [campo]: valores }; E.escopoWA = 'todas'; E.buscaWA = ''; ir('atendimento/todas'); };
  /** Barra clicável (LíderHub: linha de distribuição com N e %, leva à lista filtrada); desligada quando é 0. */
  const barraClicavel = (texto, n, total, max, acao, estado) => el('button', { type: 'button', slot: 'report-barra', 'data-clicavel': true, 'data-estado': estado || null, disabled: !n || null,
    'aria-label': `${texto}: ${n}${total ? ` (${pct(n, total)})` : ''}${n ? '. Ver as conversas.' : ''}`, on: { click: acao } },
    el('span', { text: texto }), el('i', { style: `width:${(n / Math.max(1, max)) * 100}%` }), el('span', { text: String(n) }), el('span', { class: 'peq suave', text: total ? pct(n, total) : '' }));
  const cartaoGrafico = (ic, titulo, sub, ...filhos) => el('section', { slot: 'report-chart-card' },
    el('div', { slot: 'report-card-cabecalho' }, el('span', { slot: 'report-stat-icone' }, icone(ic)), el('div', { style: 'margin-right:auto' }, el('h3', { text: titulo }), sub ? el('div', { class: 'peq suave', text: sub }) : null)), ...filhos);

  function telaRelatorioAtendimento() {
    const aba = ABAS_REL_WA.some(([a]) => a === E.abaRelWA) ? E.abaRelWA : 'geral';
    const R = relWA();
    const abas = el('div', { slot: 'tabs', role: 'tablist', 'aria-label': 'Partes do relatório do atendimento' }, ABAS_REL_WA.map(([a, t]) =>
      el('button', { type: 'button', role: 'tab', 'aria-selected': String(a === aba), id: `relwa-${a}`, 'aria-controls': 'relwa-painel', on: { click: () => { E.abaRelWA = a; conteudo(rota()); } } }, t)));
    const corpo = !D.contatos.length && !(R.resolucoes || []).length
      ? relatorioVazio(`Nenhuma conversa do WhatsApp nos últimos ${R.dias} dias`, 'Os números vêm do atendimento do escritório (atendimento/ do adv): mensagens, passagens para a equipe, resoluções e avaliações. Aparecem quando a primeira conversa chegar.')
      : { geral: relWAGeral, satisfacao: relWASatisfacao, motivos: relWAMotivos }[aba](R);
    return [el('div', { slot: 'toolbar' }, el('h1', { text: 'Relatório do atendimento' }), el('span', { class: 'espaco' }), botao('Testar a assistente', { icone: 'bot', on: { click: testarAssistente } })),
      el('div', { slot: 'report-shell' },
        el('div', { slot: 'report-toolbar' }, abas, el('span', { class: 'espaco' }), el('span', { class: 'peq suave', text: aba === 'geral' ? `agora e últimos ${R.dias} dias` : aba === 'motivos' ? `últimos ${R.dias} dias` : 'todas as notas' })),
        el('div', { slot: 'report-corpo', role: 'tabpanel', id: 'relwa-painel', 'aria-labelledby': `relwa-${aba}` }, corpo))];
  }
  function relWAGeral(R) {
    const abertas = D.contatos.filter((c) => c.fase !== 'encerrado');
    const naFila = abertas.filter((c) => c.estado === 'pessoa');
    // Sem a data da última mensagem não há espera (antes: "NaN d" no cartão e na fila).
    const espera = (c) => { const t = Date.parse(c.ultima_em || ''); return Number.isFinite(t) ? Math.max(0, Math.round((Date.now() - t) / 60000)) : null; };
    const fmt = (m) => (m == null ? '—' : m < 60 ? `${m} min` : m < 1440 ? `${Math.round(m / 60)} h` : `${emDias(Math.round(m / 1440))}`);
    const esperas = naFila.map(espera).filter((m) => m != null);
    const maior = esperas.length ? Math.max(...esperas) : null;
    const barras = (pares) => { const max = Math.max(1, ...pares.map(([, n]) => n)); return pares.length ? pares.map(([t, n]) => el('div', { slot: 'report-barra' }, el('span', { text: t }), el('i', { style: `width:${(n / max) * 100}%` }), el('span', { text: String(n) }))) : [el('p', { class: 'suave peq', text: 'Nada agora.' })]; };
    const contar = (l, chave, nomes) => Object.entries(l.reduce((t, c) => (c[chave] ? { ...t, [c[chave]]: (t[c[chave]] || 0) + 1 } : t), {})).sort((a, b) => b[1] - a[1]).map(([k, n]) => [nomes[k] || k, n]);
    const notas = D.contatos.flatMap((c) => c.avaliacoes || []);
    const media = notas.length ? notas.reduce((t, a) => t + a.nota, 0) / notas.length : null;
    const res = R.resolucoes;
    const fechou = res.filter((r) => r.voltou != null);
    // Duas faixas (item 134; LíderHub: report-hero-kpis com 3 e report-secondary-kpis com 4).
    return [
      el('div', { slot: 'report-stat-row', 'data-nivel': 'principal' },
        cartaoNumero({ ic: 'message-circle', rotulo: 'Conversas abertas', valor: abertas.length, apoio: 'não encerradas', texto: 'Contatos do WhatsApp em qualquer fase antes de Encerrado. Foto de agora: o período não recorta este número.' }),
        cartaoNumero({ ic: 'hand', rotulo: 'Esperando uma pessoa', valor: naFila.length, apoio: naFila.filter((c) => c.urgente).length ? `${naFila.filter((c) => c.urgente).length} urgente(s)` : 'nenhuma urgente', estado: naFila.length ? 'pendente' : null, texto: 'A assistente passou para a equipe e ninguém assumiu ainda. Foto de agora. Cair é bom.' }),
        cartaoNumero({ ic: 'star', rotulo: 'Satisfação', valor: media == null ? null : media.toLocaleString('pt-BR', { maximumFractionDigits: 1 }), apoio: `média de ${notas.length} nota${notas.length === 1 ? '' : 's'} (1 a 5)`, semDado: D.atendimento?.avaliacao ? 'nenhuma avaliação recebida ainda' : 'avaliação desligada (Ajustes › Atendimento)', texto: 'Média das notas de 1 a 5, pelo dia em que a nota chegou dentro do período. Só conta quem foi convidado a avaliar ao resolver; uma média alta de poucas notas diz pouco.' })),
      el('div', { slot: 'report-stat-row', 'data-nivel': 'secundario' },
        cartaoNumero({ ic: 'bot', rotulo: 'Com a assistente', valor: abertas.filter((c) => c.estado === 'ia').length, apoio: 'respondendo sozinha agora', texto: 'Conversas que a assistente conduz agora, dentro do que pode fazer. Foto de agora.' }),
        cartaoNumero({ ic: 'user-check', rotulo: 'Com a equipe', valor: abertas.filter((c) => c.estado === 'equipe').length, apoio: `${abertas.filter((c) => c.nao_lidas).length} com não lidas`, texto: 'Conversas assumidas por alguém da equipe agora. Foto de agora: somada a Com a assistente e Esperando, dá Conversas abertas.' }),
        cartaoNumero({ ic: 'circle-check', rotulo: 'Resolvidas', valor: res.length || null, apoio: fechou.length ? `${pct(fechou.filter((r) => r.voltou).length, fechou.length)} voltaram em ${R.voltou_horas} h` : `nos últimos ${R.dias} dias`, semDado: `nenhuma conversa resolvida nos últimos ${R.dias} dias`, texto: `Conversas resolvidas por alguém da equipe nos últimos ${R.dias} dias, pelo dia em que foram resolvidas. "Voltaram": a pessoa escreveu de novo até ${R.voltou_horas} horas depois; cair é bom.` }),
        cartaoNumero({ ic: 'hourglass', rotulo: 'Maior espera', valor: maior == null ? null : fmt(maior), apoio: 'desde a última mensagem', semDado: naFila.length ? 'sem a data da última mensagem' : 'ninguém esperando agora', estado: maior != null && maior > 120 ? 'urgente' : null, texto: 'Há quanto tempo a conversa mais antiga da fila espera, contado da última mensagem da pessoa. Foto de agora. Cair é bom.' })),
      faixaDeTempos(R, fmt),
      el('div', { slot: 'report-chart-row' },
        cartaoGrafico('milestone', 'Por fase', 'conversas abertas agora', ...barras(contar(abertas, 'fase', N.FASES_WA))),
        cartaoGrafico('hand', 'Por que passou para pessoa', 'na fila ou com a equipe', ...barras(contar(abertas.filter((c) => c.estado !== 'ia'), 'motivo', N.MOTIVOS)))),
      el('div', { slot: 'report-chart-row' },
        cartaoGrafico('megaphone', 'Por origem', 'de onde a pessoa veio', ...barras(contar(abertas, 'origem', {}))),
        // Faixas de espera (item 80): quanto tempo a fila espera, clicável para a fila.
        cartaoGrafico('timer', 'Faixas de espera da fila', `${naFila.length} esperando agora`,
          ...[['até 30 min', 0, 30], ['30 min a 2 h', 30, 120], ['2 h a 8 h', 120, 480], ['mais de 8 h', 480, Infinity]].map(([t, a, b]) => { const n = naFila.filter((c) => espera(c) != null && espera(c) >= a && espera(c) < b).length;
            return el('a', { slot: 'faixa', href: '#/atendimento/pessoa', 'data-estado': n && a >= 120 ? 'urgente' : n && a >= 30 ? 'pendente' : null }, el('span', { text: t }), el('strong', { text: String(n) }), el('span', { class: 'peq suave', text: naFila.length ? pct(n, naFila.length) : '—' }), icone('arrow-up-right')); }))),
      mapaDeChegadas(R),
      naFila.length ? cartaoGrafico('clock', 'Fila: quem espera há mais tempo', 'clique para ver o atendimento',
        el('ul', { slot: 'lista-linhas' }, [...naFila].sort((a, b) => (espera(b) ?? -1) - (espera(a) ?? -1)).map((c) => el('li', {}, icone(c.urgente ? 'triangle-exclamation-point' : 'hand'),
          el('button', { type: 'button', slot: 'link-linha', on: { click: (e) => abrirGavetaWA(c.id, 'eventos', e.currentTarget) } }, ...fict(c.nome)), espera(c) == null ? null : selo(fmt(espera(c)), c.urgente ? 'urgente' : 'pendente'))))) : null,
    ];
  }
  function faixaDeTempos(R, fmt) {
    const med = MEDIDAS_TEMPO.some(([k]) => k === E.medidaWA) ? E.medidaWA : 'p50';
    const nome = MEDIDAS_TEMPO.find(([k]) => k === med)[1];
    const T = R.tempos || {};
    const cartao = (k, ic, rotulo, texto, vazio) => { const t = T[k] || { n: 0, pendentes: 0 };
      const v = t[med];
      const espera = k === 'resolucao' ? 'em aberto' : 'esperando';
      return cartaoNumero({ ic, rotulo, valor: v == null ? null : fmt(v), texto,
        apoio: `${med === 'media' ? 'média' : med.toUpperCase()} de ${t.n} · ${t.pendentes ? `${t.pendentes} ${espera}` : k === 'resolucao' ? 'nenhuma em aberto' : 'ninguém esperando'}`,
        semDado: t.pendentes ? `${t.pendentes} ${espera}, nenhuma concluída nos últimos ${R.dias} dias` : vazio,
        estado: k === 'resposta_pessoa' && v != null && v > 120 ? 'pendente' : null }); };
    return el('div', { slot: 'report-tempos' },
      el('div', { slot: 'report-section-head' }, el('h2', { text: 'Tempos' }), dica(`Em minutos, horas ou dias, nos últimos ${R.dias} dias, pelas horas das mensagens. Média: soma dividida pelo total, puxada por quem esperou muito. P50: metade esperou até isso. P90: 9 em cada 10 esperaram até isso. O adv arredonda sempre para cima.`),
        el('span', { class: 'espaco' }),
        el('label', { class: 'peq suave linha' }, 'Medida', el('select', { slot: 'select', 'data-tamanho': 'm', 'aria-label': 'Medida dos tempos: média ou percentil', on: { change: (e) => { E.medidaWA = e.target.value; conteudo(rota()); } } },
          MEDIDAS_TEMPO.map(([v, t]) => el('option', { value: v, text: t, selected: v === med }))))),
      el('div', { slot: 'report-stat-row', 'data-nivel': 'principal', 'aria-label': `Tempos (${nome})` },
        cartao('primeira_resposta', 'message-circle-reply', 'Primeira resposta', 'Da mensagem da pessoa que abre a espera até a próxima mensagem do escritório (da assistente ou da equipe), pelas esperas que começaram no período. Na mediana, um atendimento esquecido não distorce o número como na média. Quem ainda espera não entra: fica em "esperando". Cair é bom.', `nenhuma mensagem recebida nos últimos ${R.dias} dias`),
        cartao('resposta_pessoa', 'user-check', 'Resposta de uma pessoa', 'De quando a conversa passou para a equipe até a primeira mensagem de alguém da equipe pelo painel, pelas passagens do período. É maior que a Primeira resposta de propósito: a assistente responde na hora. Cair é bom.', `nada passou para a equipe nos últimos ${R.dias} dias`),
        cartao('resolucao', 'circle-check', 'Resolução', 'Da primeira mensagem do episódio até alguém resolver a conversa (Resolver, no painel), pelas resolvidas no período. As em aberto não entram, por isso o número não bate com Conversas abertas. Cair é bom.', `nenhuma conversa resolvida nos últimos ${R.dias} dias`)));
  }
  /** Quando as mensagens chegam (item 135; LíderHub: "Quando os atendimentos entram"): dia da semana × hora. */
  function mapaDeChegadas(R) {
    const ORDEM = [1, 2, 3, 4, 5, 6, 0];
    const NOME = ['Domingo', 'Segunda', 'Terça', 'Quarta', 'Quinta', 'Sexta', 'Sábado'];
    const m = R.chegadas || [];
    const total = m.flat().reduce((t, n) => t + n, 0);
    const sub = `Mensagens das pessoas nos últimos ${R.dias} dias, por dia e hora (horário de Brasília)`;
    if (!total) return cartaoGrafico('calendar-clock', 'Quando as mensagens chegam', sub, el('p', { class: 'peq suave', text: `— Sem dado: nenhuma mensagem recebida nos últimos ${R.dias} dias.` }));
    const max = Math.max(...m.flat());
    let pico = [0, 0];
    for (const d of ORDEM) for (let h = 0; h < 24; h++) if (m[d][h] > m[pico[0]][pico[1]]) pico = [d, h];
    const porDia = ORDEM.map((d) => [d, m[d].reduce((t, n) => t + n, 0)]).sort((a, b) => b[1] - a[1]);
    const resumo = `Pico: ${NOME[pico[0]].toLowerCase()}, ${pico[1]} h (${m[pico[0]][pico[1]]} mensagem${m[pico[0]][pico[1]] > 1 ? 's' : ''}). Dia mais movimentado: ${NOME[porDia[0][0]].toLowerCase()} (${pct(porDia[0][1], total)}).`;
    const grade = el('div', { slot: 'report-heatmap', role: 'img', 'aria-label': `${total} mensagens. ${resumo}` },
      el('span', { 'aria-hidden': 'true' }), ...Array.from({ length: 24 }, (_, h) => el('span', { slot: 'heatmap-hora', 'aria-hidden': 'true', text: h % 3 === 0 ? String(h) : '' })),
      ...ORDEM.flatMap((d) => [el('span', { slot: 'heatmap-dia', 'aria-hidden': 'true', text: NOME[d].slice(0, 3) }),
        ...m[d].map((n, h) => el('i', { 'aria-hidden': 'true', style: `--n:${n ? 0.15 + (n / max) * 0.85 : 0}`, title: `${NOME[d]}, ${h} h: ${n} mensage${n === 1 ? 'm' : 'ns'}` }))]));
    return cartaoGrafico('calendar-clock', 'Quando as mensagens chegam', sub, grade,
      el('div', { slot: 'report-card-pe' }, el('span', { class: 'peq suave', text: resumo }),
        el('span', { slot: 'heatmap-legenda', 'aria-hidden': 'true' }, 'Menos', ...[0.15, 0.4, 0.65, 1].map((n) => el('i', { style: `--n:${n}` })), 'Mais')));
  }
  /** Satisfação (item 133; LíderHub: Distribuição das notas + Evolução + Avaliações recebidas). */
  function relWASatisfacao() {
    const notas = D.contatos.flatMap((c) => (c.avaliacoes || []).map((a) => ({ ...a, c }))).sort((a, b) => (b.em || '').localeCompare(a.em || ''));
    const n = notas.length;
    const ligada = Boolean(D.atendimento?.avaliacao);
    const porque = ligada ? 'nenhuma avaliação recebida ainda' : 'avaliação desligada (Ajustes › Atendimento)';
    const media = n ? notas.reduce((t, a) => t + a.nota, 0) / n : null;
    const satisfeitos = notas.filter((a) => a.nota >= 4).length;
    const qtd = (k) => notas.filter((a) => a.nota === k).length;
    const max = Math.max(1, ...NOTAS.map(([k]) => qtd(k)));
    return [
      el('div', { slot: 'report-stat-row', 'data-nivel': 'principal' },
        cartaoNumero({ ic: 'star', rotulo: 'Nota média', valor: media == null ? null : media.toLocaleString('pt-BR', { maximumFractionDigits: 1 }), apoio: 'de 1 a 5', semDado: porque, texto: 'Média das notas de 1 a 5 que chegaram no período (pelo dia da nota). Com poucas avaliações, diz pouco: olhe o cartão do lado.' }),
        cartaoNumero({ ic: 'message-square', rotulo: 'Avaliações recebidas', valor: n || null, apoio: `${notas.filter((a) => a.comentario).length} com comentário`, semDado: porque, texto: 'Quantas notas chegaram no período, pelo dia da nota. A nota é pedida ao resolver a conversa, só com a janela de 24 horas aberta, e vale por 3 dias; por isso não bate com Resolvidas.' }),
        cartaoNumero({ ic: 'thumbs-up', rotulo: 'Pessoas satisfeitas', valor: n ? pct(satisfeitos, n) : null, apoio: `${satisfeitos} de ${n} deram 4 ou 5`, semDado: porque, estado: n && satisfeitos / n < 0.7 ? 'pendente' : null, texto: 'Notas 4 e 5 sobre o total de notas do período (é o CSAT). Períodos sem nota ficam em branco, não viram zero.' })),
      cartaoGrafico('star', 'Distribuição das notas', n ? 'clique numa nota para ver as conversas' : porque,
        ...NOTAS.map(([k, t]) => barraClicavel(`${k} · ${t}`, qtd(k), n, max, irConversasCom('avaliacao', [String(k)]), k <= 2 && qtd(k) ? 'urgente' : null)),
        n ? el('div', { slot: 'report-card-pe' }, el('span', { class: 'peq suave', text: `${n} avaliaç${n === 1 ? 'ão' : 'ões'} no total` }), el('button', { type: 'button', slot: 'link-seta', on: { click: irConversasCom('avaliacao', ['5', '4', '3', '2', '1']) } }, 'Ver nas conversas', icone('arrow-up-right'))) : null),
      cabecaSecao('Avaliações recebidas', 'Cada nota com o comentário, quem pediu a avaliação ao resolver e quando chegou. Clique numa linha para ver o atendimento.'),
      n ? el('div', { slot: 'record-table-frame' }, el('table', { slot: 'record-table', 'aria-label': 'Avaliações recebidas' },
        el('thead', {}, el('tr', {}, ['Contato', 'Avaliação', 'Comentário', 'Quem atendeu', 'Quando'].map((t) => el('th', { scope: 'col', text: t })))),
        el('tbody', {}, notas.map((a) => el('tr', { tabindex: '0', on: { click: (e) => abrirGavetaWA(a.c.id, 'eventos', e.currentTarget), keydown: (e) => { if (e.key === 'Enter') abrirGavetaWA(a.c.id, 'eventos', e.currentTarget); } } },
          el('td', {}, el('span', { class: 'linha' }, avatar(a.c.nome, { p: true }), ...fict(a.c.nome))), el('td', {}, estrelas(a.nota)),
          el('td', { class: a.comentario ? null : 'suave', text: a.comentario || 'sem comentário' }), el('td', { text: semFict(a.por) || '—' }), el('td', { class: 'suave', text: quandoCurtoWA(a.em) }))))))
        : el('div', { slot: 'report-card' }, el('p', { class: 'suave', text: ligada ? 'Nenhuma avaliação ainda. Ao resolver uma conversa com a janela de 24 h aberta, marque "Pedir a avaliação".' : 'A avaliação está desligada. Ligue em Ajustes › Atendimento para pedir a nota ao resolver uma conversa.' }))];
  }
  /** Motivos (item 138; LíderHub: fechados com e sem motivo, voltou em N h, categoria que mais volta, por categoria e pessoa). */
  function relWAMotivos(R) {
    const res = R.resolucoes;
    const total = res.length;
    const comMotivo = res.filter((r) => r.motivo);
    const fechou = res.filter((r) => r.voltou != null);
    const voltou = fechou.filter((r) => r.voltou);
    const conta = (l, f) => Object.entries(l.reduce((t, r) => { const k = f(r); if (k != null) t[k] = (t[k] || 0) + 1; return t; }, {})).sort((a, b) => b[1] - a[1]);
    const porMotivo = conta(comMotivo, (r) => r.motivo);
    const porCat = Object.keys(N.CATEGORIAS_FECHAMENTO || {}).map((k) => [k, comMotivo.filter((r) => categoriaDe(r.motivo) === k).length]).filter(([, q]) => q).sort((a, b) => b[1] - a[1]);
    const voltaCat = Object.keys(N.CATEGORIAS_FECHAMENTO || {}).map((k) => { const l = fechou.filter((r) => categoriaDe(r.motivo) === k); return [k, l.filter((r) => r.voltou).length, l.length]; }).filter(([, , t]) => t >= 2).sort((a, b) => b[1] / b[2] - a[1] / a[2]);
    const sem = `nenhuma conversa resolvida nos últimos ${R.dias} dias`;
    const destaque = (ic, titulo, valor, linha, vazio) => el('li', { slot: 'destaque' }, el('span', { slot: 'report-stat-icone' }, icone(ic)),
      el('div', {}, el('div', { class: 'peq suave', text: titulo }), valor ? el('strong', { text: valor }) : el('div', { class: 'suave', text: '— Sem destaque' }), el('div', { class: 'peq suave', text: valor ? linha : vazio })));
    const vc = voltaCat[0];
    const pessoas = conta(res, (r) => r.por || '').map(([p, q]) => { const l = res.filter((r) => (r.por || '') === p); const f = l.filter((r) => r.voltou != null); return { p, q, com: l.filter((r) => r.motivo).length, volt: f.filter((r) => r.voltou).length, fech: f.length }; });
    const voltaram = conta(voltou, (r) => r.contato).slice(0, 5);
    const motivosDaCat = (k) => Object.entries(N.MOTIVOS_FECHAMENTO || {}).filter(([, m]) => m.categoria === k).map(([id]) => id);
    return [
      el('div', { slot: 'report-stat-row', 'data-nivel': 'secundario' },
        cartaoNumero({ ic: 'circle-check', rotulo: 'Resolvidas', valor: total || null, apoio: `nos últimos ${R.dias} dias`, semDado: sem, texto: 'Conversas resolvidas por alguém da equipe no período, pelo dia em que foram resolvidas (Resolver, no painel). Uma conversa que voltou e foi resolvida de novo conta duas vezes.' }),
        cartaoNumero({ ic: 'tag', rotulo: 'Com motivo', valor: total ? pct(comMotivo.length, total) : null, apoio: `${total - comMotivo.length} resolvida${total - comMotivo.length === 1 ? '' : 's'} sem motivo`, estado: total && comMotivo.length / total < 0.7 ? 'pendente' : null, semDado: sem, texto: 'Resolvidas no período com o motivo escolhido na lista fechada. Quanto menor em relação a Resolvidas, menos confiável fica o gráfico de motivos.' }),
        cartaoNumero({ ic: 'rotate-ccw', rotulo: `Voltaram em ${R.voltou_horas} h`, valor: fechou.length ? pct(voltou.length, fechou.length) : null, apoio: `${voltou.length} de ${fechou.length} resolvidas`, estado: fechou.length && voltou.length / fechou.length > 0.3 ? 'pendente' : null, semDado: total ? `as resolvidas ainda estão dentro das ${R.voltou_horas} h` : sem, texto: `A pessoa escreveu de novo até ${R.voltou_horas} horas depois de resolvida. Pode ser dúvida que ficou ou assunto novo.` }),
        cartaoNumero({ ic: 'list', rotulo: 'Motivo mais comum', valor: porMotivo[0] ? nomeFechamento(porMotivo[0][0]) : null, apoio: porMotivo[0] ? `${porMotivo[0][1]} vez${porMotivo[0][1] > 1 ? 'es' : ''} (${pct(porMotivo[0][1], comMotivo.length)})${porMotivo[1]?.[1] === porMotivo[0][1] ? ', empatado com outros' : ''}` : '', semDado: total ? 'nenhuma resolvida com motivo' : sem, texto: 'O motivo de fechamento que mais aparece entre as resolvidas do período que têm motivo (as sem motivo não entram).' })),
      el('div', { slot: 'report-chart-row' },
        cartaoGrafico('trophy', 'Destaques do período', 'o que pede atenção nos motivos',
          el('ul', { slot: 'destaques' },
            destaque('rotate-ccw', 'Categoria que mais volta', vc && vc[1] ? N.CATEGORIAS_FECHAMENTO[vc[0]] : null, vc && `${vc[1]} de ${vc[2]} voltaram em ${R.voltou_horas} h`, comMotivo.length ? `nenhuma categoria com 2 ou mais resolvidas fora das ${R.voltou_horas} h e alguém que voltou` : 'nenhuma resolvida tem motivo com categoria'),
            destaque('layers', 'Categoria mais comum', porCat[0] ? N.CATEGORIAS_FECHAMENTO[porCat[0][0]] : null, porCat[0] && `${porCat[0][1]} resolvida${porCat[0][1] > 1 ? 's' : ''} (${pct(porCat[0][1], comMotivo.length)})`, 'nenhuma resolvida tem motivo com categoria'))),
        cartaoGrafico('layers', 'Motivos por categoria', comMotivo.length ? 'clique para ver as conversas' : 'nenhuma resolvida com motivo',
          ...porCat.map(([k, q]) => barraClicavel(N.CATEGORIAS_FECHAMENTO[k], q, comMotivo.length, porCat[0][1], irConversasCom('fechamento', motivosDaCat(k)))))),
      el('div', { slot: 'report-chart-row' },
        cartaoGrafico('tag', 'Por motivo', total ? 'sobre todas as resolvidas; clique para ver as conversas' : sem,
          ...porMotivo.map(([k, q]) => barraClicavel(nomeFechamento(k), q, total, Math.max(porMotivo[0][1], total - comMotivo.length), irConversasCom('fechamento', [k]))),
          total > comMotivo.length ? barraClicavel('Sem motivo', total - comMotivo.length, total, Math.max(porMotivo[0]?.[1] || 0, total - comMotivo.length), irConversasCom('fechamento', ['sem']), 'pendente') : null),
        cartaoGrafico('repeat', 'Quem mais voltou', `escreveu de novo até ${R.voltou_horas} h depois de resolvida`,
          voltaram.length ? el('ul', { slot: 'lista-linhas' }, voltaram.map(([id, q]) => { const c = contato(id); return el('li', {}, icone('rotate-ccw'),
            el('button', { type: 'button', slot: 'link-linha', on: { click: (e) => abrirGavetaWA(id, 'eventos', e.currentTarget) } }, ...fict(c?.nome || 'Contato')), selo(`${q} vez${q > 1 ? 'es' : ''}`, q > 1 ? 'pendente' : null)); }))
            : el('p', { class: 'peq suave', text: fechou.length ? '— Ninguém voltou a escrever.' : `— Sem dado: ${total ? `as resolvidas ainda estão dentro das ${R.voltou_horas} h` : sem}.` }))),
      cabecaSecao('Por pessoa', 'Quem resolveu, quantas vezes escolheu o motivo e quantas pessoas voltaram a escrever depois.'),
      pessoas.length ? el('div', { slot: 'record-table-frame' }, el('table', { slot: 'record-table', 'aria-label': 'Resolvidas por pessoa' },
        el('thead', {}, el('tr', {}, ['Pessoa', 'Resolvidas', 'Com motivo', `Voltaram em ${R.voltou_horas} h`].map((t) => el('th', { scope: 'col', text: t })))),
        el('tbody', {}, pessoas.map((x) => el('tr', {},
          el('td', {}, x.p ? el('span', { class: 'linha' }, avatar(x.p, { p: true }), semFict(x.p)) : el('span', { class: 'suave', text: 'Sem registro de quem' })),
          el('td', { text: String(x.q) }), el('td', { 'data-estado': x.com < x.q ? 'pendente' : null, text: `${pct(x.com, x.q)} (${x.com})` }),
          el('td', { text: x.fech ? `${pct(x.volt, x.fech)} (${x.volt} de ${x.fech})` : '—' }))))))
        : el('div', { slot: 'report-card' }, el('p', { class: 'suave', text: `— Sem dado: ${sem}.` }))];
  }

  // ---------- Detalhe do atendimento (item 136; LíderHub: gaveta 880 com Eventos · Mensagens, ficha e as saídas no pé) ----------
  /** Abre a gaveta do atendimento por cima da tela atual (fica aberta enquanto a tela de trás se atualiza). */
  /* Item 1 (gavetas, 0.124.0): em telas até 1024 px os dados ficam depois das abas, recolhidos por padrão, com um botão. */
  function colapsavelNaGaveta(folha) {
    const aside = folha?.querySelector('[data-slot="sheet-campos"]');
    if (!aside || aside.querySelector(':scope > [data-slot="sheet-campos-alternar"]')) return;
    const b = el('button', { type: 'button', slot: 'sheet-campos-alternar', 'aria-expanded': 'false' }, el('span', {}, aside.getAttribute('aria-label') || 'Dados'), icone('chevron-down'));
    b.addEventListener('click', () => {
      const recolhido = aside.hasAttribute('data-recolhido');
      aside.toggleAttribute('data-recolhido', !recolhido);
      b.setAttribute('aria-expanded', String(recolhido));
      b.lastElementChild.replaceWith(icone(recolhido ? 'chevron-up' : 'chevron-down'));
    });
    aside.toggleAttribute('data-recolhido', true);
    aside.prepend(b);
  }
  function abrirGavetaWA(id, aba = 'eventos', origem = null) { E.gavetaWA = { id, aba }; E._origemGaveta = origem; conteudo(rota()); }
  function fecharGavetaWA() {
    E.gavetaWA = null;
    document.querySelector('dialog[data-gaveta]')?.remove();
    const o = E._origemGaveta; E._origemGaveta = null;
    (o?.isConnected ? o : document.getElementById('conteudo'))?.focus({ preventScroll: true });
  }
  function mostrarGavetaWA(rolagem) {
    const g = E.gavetaWA;
    const c = g && contato(g.id);
    if (!c) { E.gavetaWA = null; return; }
    const folha = gavetaAtendimento(c, g.aba);
    if (rolagem == null) folha.dataset.entrando = '';
    document.body.append(folha);
    colapsavelNaGaveta(folha);
    folha.showModal();
    if (rolagem != null) folha.querySelector('[data-slot="sheet-principal"]').scrollTop = rolagem;
    else folha._foco.focus({ preventScroll: true });
  }
  function gavetaAtendimento(c, aba) {
    if (!['eventos', 'atendimentos', 'arquivos', 'mensagens'].includes(aba)) aba = 'eventos';
    if ((aba === 'mensagens' || aba === 'arquivos') && !c.mensagens && MODO_API) carregar(`conversa:${c.id}`, urlConversa(c.id), (r) => { c.mensagens = r.mensagens; });
    const arquivos = (c.mensagens || []).filter((m) => m.documento);
    const ev = (relWA().eventos || {})[c.id] || [];
    const ult = (c.resolucoes || []).at(-1);
    const nota = (c.avaliacoes || []).at(-1);
    const titulo = el('h2', { id: 'gaveta-t', tabindex: '-1' }, ...fict(c.nome));
    const situacao = c.estado === 'ia' ? selo('Com a assistente', null, 'bot') : c.estado === 'equipe' ? selo(comQuem(c), donoDe(c) ? 'pendente' : null, 'user-check') : selo('Esperando uma pessoa', c.urgente ? 'urgente' : 'pendente', 'hand');
    const cab = el('header', { slot: 'sheet-cabecalho' },
      avatar(c.nome, { g: true }),
      el('div', { slot: 'sheet-titulo' },
        el('div', { style: 'display:flex;gap:6px;flex-wrap:wrap' }, selo('WhatsApp', null, 'message-circle'), selo(N.FASES_WA[c.fase] || c.fase, null, 'milestone'), situacao,
          ult && c.estado !== 'pessoa' ? selo(`Resolvida · ${nomeFechamento(ult.motivo).toLowerCase()}`, ult.motivo ? 'assinado' : null, 'circle-check') : null),
        titulo,
        el('div', { class: 'peq suave', text: [c.criado_em ? `desde ${dataBR(c.criado_em.slice(0, 10))}` : '', c.ultima ? `última mensagem ${c.ultima}` : '', c.caso ? `caso ${c.caso}` : 'sem caso'].filter(Boolean).join(' · ') })),
      botao('Fechar', { variante: 'fantasma', soIcone: true, icone: 'x', on: { click: fecharGavetaWA } }));
    const trocar = (a) => () => { E.gavetaWA = { ...E.gavetaWA, aba: a }; conteudo(rota()); };
    const abas = el('div', { slot: 'tabs', role: 'tablist', 'aria-label': 'Partes do atendimento' },
      [['eventos', 'Log', ev.length], ['atendimentos', 'Atendimentos', (c.resolucoes || []).length], ['arquivos', 'Arquivos', c.mensagens ? arquivos.length : null], ['mensagens', 'Mensagens', c.mensagens ? c.mensagens.filter((m) => m.tipo !== 'dia' && m.tipo !== 'sistema').length : null]].map(([a, t, n]) =>
        el('button', { type: 'button', role: 'tab', 'aria-selected': String(a === aba), id: `gav-${a}`, 'aria-controls': 'gav-painel', on: { click: trocar(a) } }, t, n ? el('span', {}, ' ', contagem(n)) : null)));
    let corpo;
    if (aba === 'eventos') {
      corpo = ev.length ? el('ol', { slot: 'timeline', 'aria-label': 'Eventos do atendimento' }, [...ev].reverse().map((x) => {
        const [ic, est] = TIPOS_EVENTO[x.tipo] || ['circle-dot', null];
        const detalhe = x.tipo === 'passou' ? `${N.MOTIVOS[x.motivo] || x.motivo || ''}${x.urgente ? ' · urgente' : ''}`
          : x.tipo === 'resolvida' ? `${nomeFechamento(x.motivo)}${x.por ? ` · por ${semFict(x.por)}` : ''}`
            : x.tipo === 'resposta' && x.por ? `por ${semFict(x.por)}` : '';
        return el('li', { slot: 'timeline-item', 'data-estado': x.urgente ? 'urgente' : est },
          el('span', { class: 'peq suave', text: quandoCurtoWA(x.em) }), el('b', { 'aria-hidden': 'true' }),
          el('div', {}, el('div', { class: 'linha' }, icone(ic), el('strong', { text: x.texto })), x.tipo === 'avaliacao' && x.nota ? estrelas(x.nota) : null, detalhe ? el('div', { class: 'peq suave', text: detalhe }) : null));
      })) : el('div', { style: 'padding:16px' }, vazio(MODO_API ? 'Sem eventos registrados para este contato.' : 'A demonstração estática traz eventos só de alguns contatos.'));
    } else if (aba === 'atendimentos') {
      // Item 159 (LíderHub: aba Atendimentos da gaveta): cada vez que alguém resolveu, com a nota e o tempo desde a passagem.
      const res = [...(c.resolucoes || [])].reverse();
      const notas = (c.avaliacoes || []).map((a) => Number(a.nota)).filter((n) => n >= 1);
      const csat = notas.length ? Math.round((100 * notas.filter((n) => n >= 4).length) / notas.length) : null;
      const inicioDe = (r) => [...ev].filter((x) => (x.tipo === 'passou' || x.tipo === 'assumida') && x.em && x.em < r.em).map((x) => x.em).sort().at(-1);
      const duracoes = res.map((r) => { const i = inicioDe(r); return i ? Date.parse(r.em) - Date.parse(i) : null; }).filter((x) => x != null && x >= 0);
      const mediana = duracoes.length ? [...duracoes].sort((a, b) => a - b)[Math.floor(duracoes.length / 2)] : null;
      const tempo = (ms) => (ms < 3_600_000 ? `${Math.max(1, Math.round(ms / 60_000))} min` : ms < DIA_MS ? `${Math.round(ms / 3_600_000)} h` : `${emDias(Math.round(ms / DIA_MS))}`);
      corpo = el('div', { style: 'padding:12px 16px;display:grid;gap:12px' },
        el('div', { slot: 'resumo-atendimentos' },
          el('span', {}, el('strong', { text: String(res.length) }), ` atendimento${res.length === 1 ? '' : 's'} resolvido${res.length === 1 ? '' : 's'}`),
          el('span', {}, 'CSAT ', el('strong', { text: csat == null ? '—' : `${csat}%` }), dica(`Parte das notas que foram 4 ou 5. Base: ${notas.length} avaliaç${notas.length === 1 ? 'ão' : 'ões'} deste contato; com poucas notas, o número diz pouco.`)),
          el('span', {}, 'Tempo ', el('strong', { text: mediana == null ? '—' : tempo(mediana) }), dica('A mediana entre a passagem para uma pessoa e o resolver. Sem passagem registrada antes, o atendimento fica de fora da conta.'))),
        res.length ? el('ol', { slot: 'timeline', 'aria-label': 'Atendimentos resolvidos' }, res.map((r) => {
          const i = inicioDe(r);
          const av = (c.avaliacoes || []).find((a) => a.em && a.em >= r.em);
          return el('li', { slot: 'timeline-item', 'data-estado': r.motivo ? 'assinado' : null },
            el('span', { class: 'peq suave', text: quandoCurtoWA(r.em) }), el('b', { 'aria-hidden': 'true' }),
            el('div', {}, el('div', { class: 'linha' }, icone('circle-check'), el('strong', { text: nomeFechamento(r.motivo) })),
              el('div', { class: 'peq suave', text: [r.por ? `por ${semFict(r.por)}` : '', i ? `levou ${tempo(Date.parse(r.em) - Date.parse(i))}` : '', r.voltou ? 'a pessoa voltou a escrever' : ''].filter(Boolean).join(' · ') }),
              av ? estrelas(av.nota) : null));
        })) : vazio('Nenhum atendimento resolvido ainda.', null, 'cada vez que alguém resolve a conversa, com o motivo, quem resolveu, quanto levou e a nota do cliente.'));
    } else if (aba === 'arquivos') {
      corpo = !c.mensagens ? (MODO_API ? esqueleto('Lendo a conversa…', 3) : el('div', { style: 'padding:16px' }, vazio('Abra a conversa para ver os arquivos.')))
        : arquivos.length ? el('ul', { slot: 'lista-arquivos-wa' }, arquivos.map((m) => el('li', {}, icone(m.documento.tipo === 'PDF' ? 'file-text' : 'image'),
          el('span', { text: m.documento.nome }), el('span', { class: 'peq suave', text: `${m.documento.tipo} · ${m.hora}` }))))
          : el('div', { style: 'padding:16px' }, vazio('Nenhum arquivo nesta conversa.', null, 'o que a pessoa mandou pelo WhatsApp. Depois de organizados, ficam em Documentos do caso, com a origem "WhatsApp".'));
      if (arquivos.length && c.caso) corpo = [corpo, el('p', { class: 'peq suave', style: 'padding:0 16px 12px' }, 'Para juntar ao caso, organize em ', el('a', { href: `#/casos/${encodeURIComponent(c.caso)}/documentos`, on: { click: () => { E.gavetaWA = null; } } }, 'Documentos do caso'), '.')];
    } else {
      corpo = el('div', { slot: 'conversation-thread-messages', role: 'log', 'aria-label': 'Mensagens', 'aria-busy': c.mensagens || !MODO_API ? null : 'true', style: 'padding:12px 16px' },
        c.mensagens ? (c.mensagens.length ? c.mensagens.map((m) => mensagem(m, c)) : el('div', { slot: 'message-log', text: 'Sem mensagens registradas.' })) : MODO_API ? esqueleto('Lendo a conversa…', 5) : el('div', { slot: 'message-log', text: 'Abra a conversa para ler as mensagens.' }));
    }
    // Item 163: cada campo diz de onde vem o dado.
    const DE_ONDE = {
      Fase: 'A fase do contato no funil do WhatsApp; a assistente muda quando avança, e a equipe pode mudar à mão.',
      Com: 'Quem responde agora: a assistente, até alguém assumir; depois, quem assumiu.',
      'Passou porque': 'O motivo que a assistente registrou ao passar para uma pessoa (lista fechada de referencias/whatsapp.md).',
      Caso: 'O caso ligado ao contato. Sem caso, nada da conversa entra numa pasta de cliente.',
      Origem: 'De onde o contato veio, quando o anúncio ou o link trazem essa informação.',
      'Início': 'Quando o contato escreveu pela primeira vez ao número do escritório.',
      'Última mensagem': 'A mais recente, do cliente ou do escritório.',
      Resolvida: 'A última vez que alguém resolveu. Resolver tira da fila; não apaga nada.',
      Motivo: 'O motivo de fechamento escolhido por quem resolveu. Sem motivo, o relatório não sabe por que fechou.',
      'Avaliação': 'A nota de 1 a 5 que a pessoa deu depois de resolvida, quando o escritório pede.',
    };
    const linha = (ic, rotulo, ...valor) => el('div', { slot: 'panel-row' }, el('dt', {}, icone(ic), rotulo, DE_ONDE[rotulo] ? dica(DE_ONDE[rotulo]) : null), el('dd', {}, ...valor));
    const suave = (t) => el('span', { class: 'suave', text: t });
    const k = c.caso ? caso(c.caso) : null;
    const campos = el('aside', { slot: 'sheet-campos', 'aria-label': 'Dados do atendimento' },
      c.estado !== 'ia' ? el('div', { slot: 'sheet-campos-acoes' }, botao('Resolver…', { escrita: true, icone: 'circle-check', on: { click: () => resolverConversa(c) } })) : null,
      el('dl', {},
        linha('milestone', 'Fase', N.FASES_WA[c.fase] || c.fase),
        linha(c.estado === 'ia' ? 'bot' : c.estado === 'equipe' ? 'user-check' : 'hand', 'Com', c.estado === 'ia' ? 'a assistente' : c.estado === 'equipe' ? el('span', { class: 'linha' }, avatar(c.com, { p: true }), semFict(c.com)) : el('span', { 'data-estado': c.urgente ? 'urgente' : 'pendente', text: 'esperando uma pessoa' })),
        c.motivo && c.estado !== 'ia' ? linha('hand', 'Passou porque', N.MOTIVOS[c.motivo] || c.motivo) : null,
        linha('folder-open', 'Caso', k ? el('a', { href: `#/casos/${encodeURIComponent(k.id)}`, on: { click: () => { E.gavetaWA = null; } } }, ...fict(k.apelido)) : suave('sem caso')),
        c.origem ? linha('megaphone', 'Origem', c.origem) : null,
        linha('calendar-plus', 'Início', c.criado_em ? quandoCurtoWA(c.criado_em) : suave('—')),
        linha('clock', 'Última mensagem', c.ultima || suave('—')),
        linha('calendar-check', 'Resolvida', ult ? `${quandoCurtoWA(ult.em)}${ult.por ? ` · ${semFict(ult.por)}` : ''}` : suave('não resolvida')),
        linha('circle-check', 'Motivo', ult ? (ult.motivo ? nomeFechamento(ult.motivo) : el('span', { 'data-estado': 'pendente', text: 'sem motivo' })) : suave('—')),
        linha('star', 'Avaliação', nota ? estrelas(nota.nota) : suave(c.avaliacao_pendente ? 'pedida, sem resposta' : 'sem avaliação'))));
    const rodape = el('footer', { slot: 'sheet-rodape' },
      el('a', { slot: 'button', 'data-variante': 'contorno', href: `#/atendimento/todas/${encodeURIComponent(c.id)}`, on: { click: () => { E.gavetaWA = null; } } }, icone('message-square'), 'Abrir conversa'),
      k ? el('a', { slot: 'button', 'data-variante': 'contorno', href: `#/casos/${encodeURIComponent(k.id)}`, on: { click: () => { E.gavetaWA = null; } } }, icone('folder-open'), 'Ver caso') : null);
    const d = el('dialog', { slot: 'sheet', 'data-gaveta': c.id, 'aria-labelledby': 'gaveta-t' },
      cab,
      el('div', { slot: 'sheet-corpo' }, el('div', { slot: 'sheet-principal' }, abas, el('div', { role: 'tabpanel', id: 'gav-painel', 'aria-labelledby': `gav-${aba}` }, corpo)), campos),
      rodape);
    d.addEventListener('cancel', (e) => { e.preventDefault(); fecharGavetaWA(); });
    d._foco = titulo;
    return d;
  }
  function telaAtendimento(filtro, id) {
    if (FILTROS_WA.some(([f]) => f === filtro)) E.filtroWA = filtro;
    const [, , teste] = FILTROS_WA.find(([f]) => f === E.filtroWA);
    // Layout do LíderHub (Caixa de entrada, 03/12/2026): faixa de escopo de 48 em cima de tudo (busca e botão quadrado
    // sobre a coluna; escopos com contagem à direita) e a coluna de 280 com abas segmentadas, filtro com ordem, pílulas
    // de estado coloridas e a lista.
    const eu = semFict(D.usuario?.nome || '');
    const minha = (c) => c.estado === 'equipe' && semFict(c.com || '') === eu;
    const semAtendente = (c) => c.estado !== 'equipe';
    // Item 160: Menções são as conversas com nota interna que cita você com @.
    const mencionou = (c) => (c.notas || []).some((n) => (n.mencoes || []).some((m) => semFict(m) === eu));
    const ESCOPOS_WA = [['todas', 'Todas', 'inbox', () => true], ['minhas', 'Minhas', 'user', minha], ['sem', 'Sem atendente', 'user-minus', semAtendente], ['mencoes', 'Menções', 'at-sign', mencionou]];
    const escopo = ESCOPOS_WA.some(([v]) => v === E.escopoWA) ? E.escopoWA : 'todas';
    const noEscopo = ESCOPOS_WA.find(([v]) => v === escopo)[3];
    const q = (E.buscaWA || '').trim().toLowerCase();
    const ordem = E.ordemWA || 'recentes';
    const ORDENS_WA = [['recentes', 'Mais recentes'], ['antigos', 'Mais antigos'], ['espera', 'Maior espera'], ['parado', 'Cliente parado'], ['criacao', 'Criadas por último']];
    const fWA = E.filtrosWA || {};
    // Soneca (item 155): some da lista até a hora ou até a pessoa escrever; o filtro "Em soneca" mostra só elas.
    const verSoneca = Boolean(fWA.lidas?.includes('soneca'));
    const emSoneca = D.contatos.filter(teste).filter((c) => c.soneca).length;
    const lista = D.contatos.filter(teste).filter(noEscopo).filter((c) => verSoneca || !c.soneca).filter((c) => CAMPOS_WA.every((f) => !fWA[f.id]?.length || fWA[f.id].some((v) => f.casa(c, v)))).filter((c) => !q || `${c.nome} ${c.previa}`.toLowerCase().includes(q))
      .sort((a, b) => (Number(fixada(b)) - Number(fixada(a))) || (ordem === 'antigos' ? (a.ultima_em || '').localeCompare(b.ultima_em || '')
        : ordem === 'espera' ? (Number(b.urgente) - Number(a.urgente)) || (Number(b.estado === 'pessoa') - Number(a.estado === 'pessoa')) || (a.ultima_em || '').localeCompare(b.ultima_em || '')
          : ordem === 'parado' ? (a.ultima_entrada || '9').localeCompare(b.ultima_entrada || '9')
            : ordem === 'criacao' ? (b.criado_em || '').localeCompare(a.criado_em || '')
              : (b.ultima_em || '').localeCompare(a.ultima_em || '')));
    const atual = contato(id);
    // Abrir marca como lida (item 153), menos no modo sombra: ver sem marcar.
    if (atual && !E.sombraWA && naoLida(atual)) marcarLida(atual);
    const redesenharBusca = (e) => { E.buscaWA = e.target.value; const pos = e.target.selectionStart; conteudo(rota()); const novo = document.querySelector('[data-slot="conversation-search-trigger"] input'); if (novo) { novo.focus(); novo.setSelectionRange(pos, pos); } };
    // Faixa de escopo.
    const busca = el('label', { slot: 'conversation-search-trigger', title: 'Buscar conversas (atalho /)' }, icone('search'),
      el('input', { type: 'search', placeholder: 'Buscar conversas…', 'aria-label': 'Buscar conversas pelo nome ou pela prévia (atalho /)', value: E.buscaWA || '', on: { input: redesenharBusca } }),
      E.buscaWA ? null : el('kbd', { 'aria-hidden': 'true', text: '/' }));
    const topo = el('div', { slot: 'conversation-list-topbar' }, busca,
      el('button', { type: 'button', slot: 'button', 'data-variante': 'primario', 'data-icone': true, 'aria-label': 'Nova conversa de teste com a assistente', title: 'Nova conversa de teste com a assistente', on: { click: testarAssistente } }, icone('plus')));
    const escopoBt = ([v, t, ic, fn]) => { const n = D.contatos.filter(teste).filter(fn).length; return el('button', { type: 'button', slot: 'inbox-scope', 'aria-pressed': String(escopo === v), on: { click: () => { E.escopoWA = v; conteudo(rota()); } } }, icone(ic), el('span', { text: t }), el('span', { slot: 'inbox-scope-n', text: String(n) })); };
    const faixa = el('div', { slot: 'inbox-scope-row' }, topo,
      el('div', { slot: 'inbox-scopes', role: 'group', 'aria-label': 'Escopo' },
        ESCOPOS_WA.map(escopoBt),
        sobreTela('conversas', 'inbox-scope'),
        el('button', { type: 'button', slot: 'inbox-scope', 'aria-haspopup': 'dialog', on: { click: (e) => abrirFiltrosSalvosWA(e.currentTarget) } }, icone('bookmark'), el('span', { text: 'Salvos' })),
        el('button', { type: 'button', slot: 'inbox-scope', 'aria-pressed': String(Boolean(E.sombraWA)), title: 'Modo sombra: abrir uma conversa não a marca como lida',
          on: { click: () => { E.sombraWA = !E.sombraWA; avisar(E.sombraWA ? 'Modo sombra: abrir conversas não as marca como lidas.' : 'Modo sombra desligado.'); conteudo(rota()); } } }, icone(E.sombraWA ? 'eye-off' : 'eye'), el('span', { text: 'Sombra' }))));
    // Coluna: abas segmentadas + filtro (com a ordem dentro).
    const nf = CAMPOS_WA.filter((f) => fWA[f.id]?.length).length;
    const nomeOrdem = ORDENS_WA.find(([v]) => v === ordem)[1];
    const filtroBt = el('button', { type: 'button', slot: 'conversation-filter', 'aria-haspopup': 'dialog', 'aria-pressed': String(nf > 0),
      'aria-label': `Filtrar conversas. Ordem: ${nomeOrdem}${nf ? `. ${nf} filtro${nf > 1 ? 's' : ''} ativo${nf > 1 ? 's' : ''}` : ''}`, title: 'Filtrar conversas',
      on: { click: (e) => { const ancora = e.currentTarget; popoverEm(ancora, 'filtro-wa', 'Filtrar conversas', (redesenhar, fechar) => [
        el('div', { slot: 'menu-cabecalho' }, el('strong', { text: 'Ordem' })),
        ...ORDENS_WA.map(([v, t]) => el('button', { type: 'button', slot: 'menu-item', role: 'menuitemradio', 'aria-checked': String(ordem === v), on: { click: () => { E.ordemWA = v; fechar(); conteudo(rota()); } } }, ordem === v ? icone('check') : el('span', { class: 'ic', 'aria-hidden': 'true' }), t)),
        el('div', { slot: 'menu-separador' }),
        el('button', { type: 'button', slot: 'menu-item', on: { click: () => { fechar(); abrirFiltro(ancora, null, CAMPOS_WA, 'filtrosWA', 'Filtrar conversas'); } } }, icone('list-filter'), nf ? `Filtros (${nf} ativo${nf > 1 ? 's' : ''})` : 'Filtrar por fase, motivo, caso…'),
        nf ? el('button', { type: 'button', slot: 'menu-item', on: { click: () => { E.filtrosWA = {}; fechar(); conteudo(rota()); } } }, icone('x'), 'Limpar filtros') : null,
      ], 240); } } },
      icone('list-filter'), el('span', { slot: 'conversation-filter-ordem', text: nomeOrdem }), nf ? el('span', { slot: 'inbox-scope-n', text: String(nf) }) : icone('chevron-down'));
    // Auditoria de UX (05/12/2026): saiu a aba Conversas/Contatos (Contatos já está no menu); a linha diz quantas e ordena.
    const abas = el('div', { slot: 'conversation-list-tabs-row' },
      el('span', { class: 'peq suave', 'aria-live': 'polite', text: `${lista.length} conversa${lista.length === 1 ? '' : 's'}` }),
      el('span', { class: 'espaco' }), filtroBt);
    // Pílulas de estado (LíderHub: IA · Abertos · Pendentes · Fechados), cor própria e só o número; o nome vai na dica.
    const PILULAS_WA = [['ia', 'bot', 'ia'], ['equipe', 'circle-dot', 'equipe'], ['pessoa', 'clock', 'pessoa'], ['encerradas', 'circle-check', 'encerradas']];
    const pills = el('div', { slot: 'conversation-status-pills', role: 'group', 'aria-label': 'Estado das conversas' },
      PILULAS_WA.map(([f, ic, cor]) => { const [, t, fn] = FILTROS_WA.find(([x]) => x === f); const n = D.contatos.filter(fn).length; const on = E.filtroWA === f;
        return el('button', { type: 'button', 'data-cor': cor, 'aria-pressed': String(on), 'aria-label': `${t}: ${n} conversa${n === 1 ? '' : 's'}${on ? ' (clique de novo para ver todas)' : ''}`, title: t, on: { click: () => ir(`atendimento/${on ? 'todas' : f}`) } }, icone(ic), String(n)); }));
    const sel = E.selWA instanceof Set ? E.selWA : null;
    const itens = lista.map((c) => {
      const est = c.urgente ? 'urgente' : (c.estado === 'pessoa' ? 'pendente' : null);
      const nl = naoLida(c);
      const marcado = Boolean(sel?.has(c.id));
      const menuBt = el('button', { type: 'button', slot: 'conversation-item-menu', 'aria-label': `Ações da conversa com ${semFict(c.nome)}`, title: 'Ações da conversa (ou botão direito)', 'aria-haspopup': 'menu', on: { click: (e) => menuConversa(e.currentTarget, c) } }, icone('ellipsis'));
      const bt = el('button', { slot: 'conversation-item', type: 'button', 'data-estado': est, 'aria-current': atual?.id === c.id ? 'true' : null, 'data-nao-lida': nl ? '' : null, 'aria-pressed': sel ? String(marcado) : null,
        on: { click: () => (sel ? alternarSelWA(c.id) : ir(`atendimento/${E.filtroWA}/${c.id}`)), contextmenu: (e) => { if (sel) return; e.preventDefault(); menuConversa(menuBt, c); } } },
        el('span', { slot: 'conversation-item-avatar' }, sel ? el('span', { slot: 'conversation-item-check', 'aria-hidden': 'true' }, icone(marcado ? 'square-check' : 'square')) : avatar(c.nome),
          sel ? null : el('span', { slot: 'platform-badge', role: 'img', 'aria-label': 'WhatsApp' }, icone('message-circle'))),
        el('span', { slot: 'conversation-item-nome' }, fixada(c) ? el('span', { class: 'ic-fixa', title: 'Fixada por você' }, icone('pin'), el('span', { class: 'sr', text: 'Fixada. ' })) : null, ...fict(c.nome)),
        el('span', { slot: 'conversation-item-meta', text: c.ultima || '' }),
        el('span', { slot: 'conversation-item-previa', text: E.lgpdMascarar ? mascararDadosSensiveis(c.previa) : c.previa }),
        nl ? el('span', { slot: 'conversation-item-badge', 'data-estado': est, 'data-ponto': c.nao_lidas ? null : '', 'aria-label': 'Não lida', text: c.nao_lidas ? String(c.nao_lidas) : '' }) : el('span'),
        el('span', { slot: 'conversation-item-selos' }, selo(N.FASES_WA[c.fase] || c.fase),
          c.motivo && c.estado !== 'ia' ? selo(N.MOTIVOS[c.motivo] || c.motivo, est, c.urgente ? 'triangle-exclamation-point' : (c.estado === 'equipe' ? 'user-check' : 'hand')) : null,
          c.soneca ? selo(`Soneca até ${quandoCurtoWA(c.soneca.ate)}`, null, 'alarm-clock') : null));
      return el('div', { slot: 'conversation-item-linha', 'data-selecao': sel ? '' : null }, bt, sel ? null : menuBt);
    });
    // Ações em lote (item 156): até 50; assumir e resolver passam pelas mesmas ações de uma conversa; nada vai ao cliente.
    const barraSel = sel ? el('div', { slot: 'conversation-bulk-bar', role: 'region', 'aria-label': 'Conversas selecionadas' },
      el('strong', { 'aria-live': 'polite', text: `${sel.size} selecionada${sel.size === 1 ? '' : 's'}` }),
      botao(`Todas as ${Math.min(lista.length, LOTE_WA)}`, { variante: 'fantasma', compacto: true, icone: 'list-checks', on: { click: () => { E.selWA = new Set(lista.slice(0, LOTE_WA).map((c) => c.id)); conteudo(rota()); } } }),
      el('span', { class: 'espaco' }),
      botao('Assumir', { escrita: true, compacto: true, icone: 'user-plus', motivo: sel.size ? '' : 'Marque ao menos uma conversa.', on: { click: () => emLoteWA('assumir') } }),
      botao('Resolver', { escrita: true, compacto: true, icone: 'circle-check', motivo: sel.size ? '' : 'Marque ao menos uma conversa.', on: { click: () => emLoteWA('resolver') } }),
      botao('Marcar como lidas', { compacto: true, icone: 'mail-open', motivo: sel.size ? '' : 'Marque ao menos uma conversa.', on: { click: () => { for (const x of sel) { const c = contato(x); if (c) marcarLida(c); } E.selWA = null; avisar('Marcadas como lidas neste navegador.'); conteudo(rota()); } } }),
      botao('Sair da seleção', { variante: 'fantasma', soIcone: true, icone: 'x', on: { click: () => { E.selWA = null; conteudo(rota()); } } })) : null;
    // Vazios que dizem o próximo passo (item 157).
    const limparTudo = () => { E.buscaWA = ''; E.filtrosWA = {}; E.escopoWA = 'todas'; conteudo(rota()); };
    const vazioLista = q ? vazio('Nenhuma conversa com esse nome.', botao('Limpar a busca', { variante: 'contorno', icone: 'x', on: { click: () => { E.buscaWA = ''; conteudo(rota()); } } }), 'a busca olha o nome do contato e a prévia da última mensagem.')
      : nf ? vazio('Nenhuma conversa com esses filtros.', botao('Limpar filtros', { variante: 'contorno', icone: 'x', on: { click: () => { E.filtrosWA = {}; conteudo(rota()); } } }), `${nf} filtro${nf > 1 ? 's' : ''} ligado${nf > 1 ? 's' : ''} em cima de "${(FILTROS_WA.find(([f]) => f === E.filtroWA) || [])[1] || 'todas'}".`)
        : escopo === 'minhas' ? vazio('Nenhuma conversa com você agora.', el('a', { slot: 'button', 'data-variante': 'contorno', href: '#/atendimento/pessoa', on: { click: () => { E.escopoWA = 'todas'; } } }, icone('hand'), 'Ver quem espera uma pessoa'), 'as conversas que você assumir.')
          : escopo === 'mencoes' ? vazio('Ninguém mencionou você em nota.', null, `as conversas com nota interna que cita @${eu || 'seu nome'}. Escreva @ numa nota para chamar alguém da equipe.`)
            : E.filtroWA === 'encerradas' ? vazio('Nenhuma conversa encerrada nos últimos 30 dias.', botao('Ver todas', { variante: 'contorno', on: { click: limparTudo } }), 'as conversas resolvidas, com o motivo de fechamento.')
              : vazio('Ninguém esperando aqui agora.', botao('Testar a assistente', { variante: 'contorno', icone: 'bot', on: { click: testarAssistente } }), 'a assistente atende quem escreve e passa para uma pessoa quando precisa (prazo correndo, pedido de pessoa, mérito, valores).');
    const rodapeSoneca = emSoneca && !verSoneca ? el('button', { type: 'button', slot: 'link', class: 'peq', style: 'margin:8px 16px', on: { click: () => { E.filtrosWA = { ...fWA, lidas: ['soneca'] }; conteudo(rota()); } } }, icone('alarm-clock'), `${emSoneca} em soneca`) : null;
    const painelLista = el('section', { slot: 'conversation-list-pane', 'aria-label': 'Conversas' }, abas,
      el('div', { slot: 'conversation-list-controls' }, el('div', { slot: 'conversation-status' }, pills,
        // Auditoria de UX (04/12/2026): o nome de cada pílula à vista, não só na dica.
        el('div', { slot: 'conversation-status-legenda', 'aria-hidden': 'true' }, ['Assistente', 'Equipe', 'Pessoa', 'Encerradas'].map((t) => el('span', { text: t })))), barraDeFiltros(CAMPOS_WA, 'filtrosWA', 'Filtrar conversas', { semBotao: true })),
      el('div', { slot: 'conversation-list', 'aria-multiselectable': sel ? 'true' : null }, itens.length ? itens : vazioLista, rodapeSoneca), barraSel);
    const shell = el('div', { slot: 'inbox-shell', 'data-vista': atual ? (E.painelAberto ? 'painel' : 'conversa') : 'lista',
      'data-painel-aberto': E.painelAberto || null,
      'data-lista-oculta': (atual && E.listaWAOculta) || null,
      'data-painel-oculto': (atual && E.painelWAOculto) || null,
      style: atual && !E.painelWAOculto ? `--painel-wa:${larguraPainelWA()}px` : null }, faixa, painelLista);
    if (atual) shell.append(conversa(atual), painelContato(atual));
    else { shell.dataset.semConversa = ''; shell.append(el('section', { slot: 'conversation-thread' }, vazio('Escolha uma conversa na lista.', null, 'a conversa com as notas internas. Botão direito numa conversa abre as ações (fixar, soneca, marcar como lida); Esc volta à lista.'))); }
    return [el('h1', { class: 'sr-only', text: 'Conversas do WhatsApp' }), shell];
  }
  function alternarSelWA(id) {
    const sel = E.selWA instanceof Set ? E.selWA : new Set();
    if (sel.has(id)) sel.delete(id); else if (sel.size >= LOTE_WA) { avisar(`Até ${LOTE_WA} conversas de uma vez.`); return; } else sel.add(id);
    E.selWA = sel; conteudo(rota());
  }
  function sonecaWA(c, ate) {
    return fazer(ate ? `adv whatsapp soneca --contato ${c.id} --ate ${ate} --por "${D.usuario.nome}"` : `adv whatsapp soneca --contato ${c.id} --limpar --por "${D.usuario.nome}"`,
      { acao: 'whatsapp_soneca', contato: c.id, ate: ate || '' }).catch(() => {});
  }
  /** Menu "…" e botão direito de cada conversa (item 155; LíderHub: menu do item da caixa de entrada). */
  function menuConversa(ancora, c) {
    const nl = naoLida(c); const fx = fixada(c);
    const abrir = `atendimento/${E.filtroWA}/${c.id}`;
    const item = (ic, t, fn) => el('button', { type: 'button', slot: 'menu-item', role: 'menuitem', on: { click: fn } }, icone(ic), t);
    const amanha8 = () => { const d = new Date(); d.setDate(d.getDate() + 1); d.setHours(8, 0, 0, 0); return d; };
    const daqui = (h) => new Date(Date.now() + h * 3_600_000 + 60_000);
    popoverEm(ancora, 'conversa', `Ações da conversa com ${semFict(c.nome)}`, (r, fechar) => [
      item('message-square', 'Abrir', () => { fechar(); ir(abrir); }),
      item('eye-off', 'Abrir sem marcar como lida', () => { fechar(); E.sombraWA = true; avisar('Modo sombra ligado: abrir conversas não as marca como lidas.'); ir(abrir); }),
      item('square-check', 'Selecionar', () => { fechar(); E.selWA = new Set([c.id]); conteudo(rota()); }),
      item(fx ? 'pin-off' : 'pin', fx ? 'Desafixar' : 'Fixar no topo', () => { fechar(); fixar(c); conteudo(rota()); }),
      item(nl ? 'mail-open' : 'mail', nl ? 'Marcar como lida' : 'Marcar como não lida', () => { fechar(); marcarLida(c, nl); conteudo(rota()); }),
      el('div', { slot: 'menu-separador' }),
      el('div', { slot: 'menu-cabecalho', 'data-titulo': true }, el('strong', { text: c.soneca ? `Em soneca até ${quandoCurtoWA(c.soneca.ate)}` : 'Soneca' }), el('span', { class: 'peq suave', text: 'some da lista; volta na hora ou quando a pessoa escrever' })),
      c.soneca ? item('alarm-clock-off', 'Tirar a soneca', () => { fechar(); sonecaWA(c, ''); })
        : [['Por 1 hora', () => daqui(1)], ['Até amanhã às 8h', amanha8], ['Por 3 dias', () => daqui(72)], ['Por 7 dias', () => daqui(168)]].map(([t, d]) => item('alarm-clock', t, () => { fechar(); sonecaWA(c, isoLocal(d())); })),
      el('div', { slot: 'menu-separador' }),
      item('copy', 'Copiar ID', () => { fechar(); copiar(c.id, 'ID da conversa copiado.'); }),
      el('p', { class: 'peq suave', style: 'margin:6px 10px', text: 'Fixar e lida valem só para você, neste navegador.' }),
    ], 270);
  }
  /** Assumir ou resolver em lote: uma ação por conversa, a mesma de quando se faz uma a uma. */
  function emLoteWA(sub) {
    const todas = [...(E.selWA || [])].map(contato).filter(Boolean);
    const cabe = todas.filter((c) => (sub === 'assumir' ? c.estado !== 'equipe' : c.estado !== 'ia' && !donoDe(c)));
    const fora = todas.length - cabe.length;
    if (!cabe.length) { avisar(sub === 'assumir' ? 'Todas as marcadas já estão com a equipe.' : 'Só dá para resolver o que está com uma pessoa ou esperando uma.'); return; }
    const q = el('dialog', { slot: 'dialog', 'data-estreito': true, role: 'alertdialog', 'aria-labelledby': 'lote-t' }, el('form', { method: 'dialog' },
      el('div', { slot: 'dialog-corpo' }, el('h2', { id: 'lote-t', text: `${sub === 'assumir' ? 'Assumir' : 'Resolver'} ${cabe.length} conversa${cabe.length > 1 ? 's' : ''}?` }),
        el('p', { class: 'suave', text: sub === 'assumir' ? 'A assistente para de responder nelas até alguém devolver. Nada é enviado ao cliente.' : 'Saem da fila, sem motivo de fechamento e sem pedir avaliação. Nada é enviado ao cliente.' }),
        fora ? el('p', { class: 'peq', text: `${fora} das marcadas fica${fora > 1 ? 'm' : ''} de fora (${sub === 'assumir' ? 'já com a equipe' : 'com a assistente'}).` }) : null),
      el('div', { slot: 'dialog-pe' }, el('button', { slot: 'button', 'data-variante': 'contorno', type: 'submit', value: 'nao' }, 'Cancelar'),
        el('button', { slot: 'button', 'data-variante': 'primario', type: 'submit', value: 'ok' }, sub === 'assumir' ? 'Assumir' : 'Resolver'))));
    q.addEventListener('close', async () => {
      const v = q.returnValue; q.remove();
      if (v !== 'ok') return;
      if (!MODO_API) { avisar(`Protótipo: nada foi gravado. Na fase 2, isto roda ${cabe.length}× o comando:`, `adv whatsapp ${sub} --contato <id> --por "${D.usuario.nome}"`); return; }
      E.gravando = true; let ok = 0; const erros = [];
      for (const c of cabe) { try { await postarAcao({ acao: 'whatsapp', sub, contato: c.id }); ok++; } catch (e) { erros.push(`${semFict(c.nome)}: ${e.message}`); } }
      E.gravando = false; E.selWA = null;
      avisar(`${ok} de ${cabe.length} ${sub === 'assumir' ? 'assumida' : 'resolvida'}${ok === 1 ? '' : 's'}.${erros.length ? ` Não foram: ${erros.slice(0, 3).join('; ')}${erros.length > 3 ? '…' : ''}` : ''}`, null, null, Boolean(erros.length));
      await atualizar(true);
    });
    document.body.append(q); abrirPergunta(q, 'nao');
  }
  function conversa(c) {
    const situacao = c.estado === 'ia' ? selo('Com a assistente', null, 'bot') : c.estado === 'equipe' ? selo(comQuem(c), donoDe(c) ? 'pendente' : null, 'user-check') : selo('Esperando uma pessoa', c.urgente ? 'urgente' : 'pendente', 'hand');
    const acoes = donoDe(c) ? [botaoTomar(c)]
      : c.estado === 'equipe'
      ? [botao('Devolver à assistente', { escrita: true, icone: 'undo-2', on: { click: whats(c, 'devolver') } }),
        botao('Resolver', { escrita: true, icone: 'circle-check', on: { click: () => resolverConversa(c) } })]
      // Sem ninguém na conversa, o único "Assumir" fica no lugar de escrever (compositor), não repetido aqui.
      : [];
    const cab = el('header', { slot: 'conversation-thread-header' },
      el('a', { slot: 'voltar', class: '', href: `#/atendimento/${E.filtroWA}`, 'aria-label': 'Voltar à lista', 'data-variante': 'fantasma', 'data-icone': true, style: 'min-height:var(--alvo);width:var(--alvo);align-items:center;justify-content:center' }, icone('chevron-left')),
      el('button', { slot: 'button', type: 'button', 'data-variante': 'fantasma', 'data-icone': true, 'data-alternar-lista-wa': true,
        'aria-label': E.listaWAOculta ? 'Mostrar lista de conversas' : 'Ocultar lista de conversas',
        title: E.listaWAOculta ? 'Mostrar conversas' : 'Ocultar conversas',
        'aria-pressed': String(Boolean(E.listaWAOculta)),
        on: { click: () => { E.listaWAOculta = !E.listaWAOculta; try { E.listaWAOculta ? localStorage.setItem('adv-inbox-lista-oculta', '1') : localStorage.removeItem('adv-inbox-lista-oculta'); } catch {} conteudo(rota()); } } },
        icone(E.listaWAOculta ? 'panel-left-open' : 'panel-left-close')),
      avatar(c.nome), el('h2', {}, ...fict(c.nome)), selo(N.FASES_WA[c.fase] || c.fase), situacao,
      el('span', { class: 'espaco' }),
      (() => {
        const k = c.caso ? caso(c.caso) : null;
        if (!k) return null;
        const portao = Boolean(N.PORTOES[k.etapa]);
        const apCaso = k.aprovacao ? pendentes().find((a) => a.id === k.aprovacao) : null;
        return [
          el('a', { slot: 'button', 'data-variante': 'contorno', 'data-compacto': true, href: `#/casos/${encodeURIComponent(k.id)}`, title: `Abrir caso: ${semFict(k.apelido)}` }, icone('folder-open'), el('span', { class: 'rotulo-largo' }, semFict(k.apelido))),
          k.etapa !== 'encerrado' ? el('button', { slot: 'button', type: 'button', 'data-variante': 'contorno', 'data-compacto': true, 'data-estado': portao ? 'pendente' : null,
            title: apCaso ? `Aguarda decisão no portão: ${nomeEtapa(k.etapa)}` : `Etapa atual do caso: ${nomeEtapa(k.etapa)} (clique para mover)`,
            on: { click: () => (apCaso ? ir(`aprovacoes/pendentes/${encodeURIComponent(apCaso.id)}`) : moverCaso(k)) } },
            icone(portao ? 'stamp' : 'kanban'), el('span', { class: 'rotulo-largo' }, `${nomeEtapa(k.etapa)}${portao ? ' · portão' : ''}`)) : null,
        ];
      })(),
      el('button', { slot: 'button', type: 'button', 'data-variante': 'fantasma', 'data-icone': true, 'aria-label': 'Buscar nesta conversa', title: 'Buscar nesta conversa', 'aria-pressed': String(Boolean(E.buscaNaConversa)), on: { click: () => { E.buscaNaConversa = E.buscaNaConversa ? null : { q: '' }; conteudo(rota()); setTimeout(() => document.querySelector('[data-slot="busca-conversa"] input')?.focus()); } } }, icone('search')),
      ...acoes,
      el('button', { slot: 'button', type: 'button', 'data-variante': 'fantasma', 'data-icone': true, 'aria-label': 'Detalhes do atendimento', title: 'Detalhes do atendimento (eventos e ficha)', 'aria-haspopup': 'dialog', on: { click: (e) => abrirGavetaWA(c.id, 'eventos', e.currentTarget) } }, icone('ticket')),
      el('button', { slot: 'button', type: 'button', 'data-variante': 'fantasma', 'data-icone': true, 'data-botao-painel': true, 'aria-label': 'Resumo do caso', title: 'Resumo do caso',
        'aria-pressed': String(window.innerWidth <= 1280 ? E.painelAberto : !E.painelWAOculto),
        on: { click: () => {
          if (window.innerWidth <= 1280) { E.painelAberto = !E.painelAberto; }
          else { E.painelWAOculto = !E.painelWAOculto; try { E.painelWAOculto ? localStorage.setItem('adv-inbox-painel-oculto', '1') : localStorage.removeItem('adv-inbox-painel-oculto'); } catch {} }
          conteudo(rota());
        } } }, icone('panel-right')));
    if (!c.mensagens) carregar(`conversa:${c.id}`, urlConversa(c.id), (r) => { c.mensagens = r.mensagens; });
    const msgs = el('div', { slot: 'conversation-thread-messages', role: 'log', 'aria-label': 'Mensagens', 'aria-busy': c.mensagens ? null : 'true' },
      c.mensagens ? (c.mensagens.length || c.notas?.length ? comNotas(c.mensagens, c.notas).map((m) => mensagem(m, c)) : el('div', { slot: 'message-log', text: 'Sem mensagens registradas.' })) : esqueleto('Lendo a conversa…', 5));
    const comp = compositor(c);
    // Busca dentro da conversa (item 51): destaca os trechos e vai de um a outro.
    let barraBusca = null;
    if (E.buscaNaConversa) {
      const info = el('span', { class: 'peq suave' });
      let atual = -1;
      const destacar = (q) => {
        for (const mk of msgs.querySelectorAll('mark[data-slot="achado"]')) mk.replaceWith(document.createTextNode(mk.textContent));
        msgs.normalize();
        if (q.length < 2) { info.textContent = ''; return []; }
        const achados = [];
        const andar = document.createTreeWalker(msgs, NodeFilter.SHOW_TEXT);
        const nos = []; while (andar.nextNode()) nos.push(andar.currentNode);
        for (const n of nos) {
          const t = n.textContent; const low = t.toLowerCase(); let i = low.indexOf(q); if (i < 0) continue;
          const frag = document.createDocumentFragment(); let pos = 0;
          while (i >= 0) { frag.append(t.slice(pos, i)); const mk = el('mark', { slot: 'achado', text: t.slice(i, i + q.length) }); frag.append(mk); achados.push(mk); pos = i + q.length; i = low.indexOf(q, pos); }
          frag.append(t.slice(pos)); n.replaceWith(frag);
        }
        info.textContent = achados.length ? `${achados.length} achado${achados.length > 1 ? 's' : ''}` : 'nada';
        return achados;
      };
      let achados = [];
      const ir2 = (d) => { if (!achados.length) return; achados[atual]?.removeAttribute('data-atual'); atual = (atual + d + achados.length) % achados.length; achados[atual].dataset.atual = ''; achados[atual].scrollIntoView({ block: 'center' }); info.textContent = `${atual + 1} de ${achados.length}`; };
      const inp = el('input', { type: 'search', placeholder: 'Buscar nas mensagens', 'aria-label': 'Buscar nas mensagens desta conversa', value: E.buscaNaConversa.q,
        on: { input: (e) => { E.buscaNaConversa.q = e.target.value; achados = destacar(e.target.value.trim().toLowerCase()); atual = -1; ir2(1); }, keydown: (e) => { if (e.key === 'Enter') { e.preventDefault(); ir2(e.shiftKey ? -1 : 1); } if (e.key === 'Escape') { E.buscaNaConversa = null; conteudo(rota()); } } } });
      barraBusca = el('div', { slot: 'busca-conversa' }, el('label', { slot: 'conversation-busca', style: 'margin:0;flex:1' }, icone('search'), inp), info,
        botao('Anterior', { variante: 'fantasma', soIcone: true, icone: 'chevron-up', on: { click: () => ir2(-1) } }), botao('Próximo', { variante: 'fantasma', soIcone: true, icone: 'chevron-down', on: { click: () => ir2(1) } }),
        botao('Fechar a busca', { variante: 'fantasma', soIcone: true, icone: 'x', on: { click: () => { E.buscaNaConversa = null; conteudo(rota()); } } }));
      if (E.buscaNaConversa.q) requestAnimationFrame(() => { achados = destacar(E.buscaNaConversa.q.trim().toLowerCase()); ir2(1); });
    }
    const sombra = E.sombraWA ? el('div', { slot: 'aviso-sombra', role: 'status' }, icone('eye-off'), el('span', { text: 'Modo sombra: você está vendo sem marcar como lida.' }),
      el('button', { type: 'button', slot: 'link', on: { click: () => { E.sombraWA = false; marcarLida(c); conteudo(rota()); } } }, 'Desligar e marcar como lida')) : null;
    const t = el('section', { slot: 'conversation-thread', 'aria-label': `Conversa com ${semFict(c.nome)}` }, cab, sombra, barraBusca, msgs, comp);
    requestAnimationFrame(() => { msgs.scrollTop = msgs.scrollHeight; });
    return t;
  }
  const whats = (c, sub) => () => fazer(`adv whatsapp ${sub} --contato ${c.id} --por "${D.usuario.nome}"`, { acao: 'whatsapp', sub, contato: c.id }).catch(() => {});
  const assumir = (c) => whats(c, 'assumir');
  /**
   * Dono da conversa (05/12/2026): assumida por outra pessoa, só ela responde, devolve e resolve; a advogada pode tomar.
   * Devolve o nome de quem está com a conversa quando não é você (vazio se é sua, se ninguém assumiu ou se é antiga).
   */
  const donoDe = (c) => (c.estado === 'equipe' && c.com_dono && semFict(c.com) !== semFict(D.usuario?.nome || '') ? c.com : '');
  const comQuem = (c) => `Com ${semFict(c.com)}${c.com_dono && desdeDe(c) ? ` desde ${desdeDe(c)}` : ''}`;
  function tomarConversa(c) {
    dialogo({ titulo: 'Tomar a conversa?', perigo: false, campos: [], confirmar: 'Tomar a conversa',
      descricao: `Está com ${semFict(c.com)}${desdeDe(c) ? ` desde ${desdeDe(c)}` : ''}. Depois de tomar, só você responde, devolve ou resolve; ${semFict(c.com)} vê que passou para você. Avise ${semFict(c.com)} antes, se der.`,
      comando: () => `adv whatsapp assumir --contato ${c.id} --por "${D.usuario?.nome || ''}" --forcar`,
      pedido: () => ({ acao: 'whatsapp', sub: 'assumir', contato: c.id, forcar: true }) });
  }
  const botaoTomar = (c) => (SESSAO?.papel === 'advogada' ? botao('Tomar a conversa', { escrita: true, variante: 'contorno', icone: 'hand', on: { click: () => tomarConversa(c) } }) : null);
  /**
   * Resolver (tira da fila). Com a avaliação ligada no escritório e a janela de 24 h aberta, quem resolve escolhe pedir a
   * nota de 1 a 5 (item 96). Sem isso, resolve direto, como antes.
   */
  /**
   * Resolver (item 137; LíderHub: "Selecionar motivo do atendimento"): o motivo de fechamento da lista fechada do adv,
   * ou nenhum; e, se der, pedir a avaliação.
   */
  function resolverConversa(c) {
    const aberta = c.janela_ate && new Date(c.janela_ate) > new Date();
    const podeAvaliar = D.atendimento?.avaliacao && aberta && !c.parou && !c.avaliacao_pendente;
    const motivo = el('select', { slot: 'select', 'aria-describedby': 'motivo-ajuda' }, el('option', { value: '', text: 'Sem motivo' }),
      Object.entries(N.CATEGORIAS_FECHAMENTO || {}).map(([cat, nome]) => el('optgroup', { label: nome },
        Object.entries(N.MOTIVOS_FECHAMENTO || {}).filter(([, m]) => m.categoria === cat).map(([k, m]) => el('option', { value: k, text: m.nome })))));
    const marca = podeAvaliar ? el('input', { type: 'checkbox', checked: true }) : null;
    dialogo({
      titulo: `Resolver a conversa de ${semFict(c.nome)}`,
      descricao: 'Tira da fila e registra quando, quem e o motivo; a conversa segue com quem está.',
      campos: [el('label', {}, 'Motivo do fechamento', motivo, el('span', { id: 'motivo-ajuda', class: 'peq suave', style: 'font-weight:400', text: 'Aparece no relatório (aba Motivos). Se a pessoa escrever de novo em 24 h, conta como "voltou".' })),
        marca ? el('label', { slot: 'checkbox-rotulo' }, marca, 'Pedir a avaliação do atendimento (nota de 1 a 5)') : null].filter(Boolean),
      confirmar: 'Resolver',
      comando: () => `adv whatsapp resolver --contato ${c.id}${motivo.value ? ` --motivo ${motivo.value}` : ''}${marca?.checked ? ` && adv whatsapp avaliar --contato ${c.id} --por "${D.usuario?.nome || ''}"` : ''}`,
      pedido: () => ({ acao: 'whatsapp', sub: 'resolver', contato: c.id, ...(motivo.value ? { motivo: motivo.value } : {}), avaliar: Boolean(marca?.checked) }),
    });
  }
  function mensagem(m, c) {
    if (m.tipo === 'dia') return el('div', { slot: 'message-day-divider', text: m.texto });
    if (m.tipo === 'sistema') return el('div', { slot: 'message-log' }, icone('info'), el('span', { text: `${m.texto} · ${m.hora}` }));
    const saida = m.tipo !== 'cliente';
    const origem = { cliente: 'smartphone', assistente: 'bot', equipe: 'user', nota: 'sticky-note' }[m.tipo];
    const origemDica = {
      cliente: 'Recebida do cliente pelo WhatsApp',
      assistente: 'Respondida automaticamente pela assistente (IA)',
      equipe: 'Enviada pela equipe pelo painel',
      nota: 'Nota interna (visível só para a equipe)',
    }[m.tipo] || '';
    const docSensivel = m.documento && E.lgpdBorrar;
    const conteudoMsg = m.documento
      ? el('div', { slot: 'message-document', 'data-borrado': docSensivel || null, title: docSensivel ? 'Privacidade ativa (LGPD): abra o caso para revelar se precisar' : null }, icone(m.documento.tipo === 'PDF' ? 'file-text' : 'image'), el('span', { text: m.documento.nome }), el('small', { class: 'suave', text: m.documento.tipo }))
      : m.audio ? el('div', { slot: 'message-audio' }, icone('play'), el('i', { 'aria-hidden': 'true' }), el('span', { class: 'peq suave', text: m.audio }), el('span', { class: 'sr', text: 'Áudio sem transcrição' }))
        : textoDaMensagem(m.texto, c?.id);
    const meta = el('div', { slot: 'message-meta' }, el('span', { class: 'sr', text: { cliente: 'Cliente', assistente: 'Assistente', equipe: 'Equipe', nota: 'Nota interna' }[m.tipo] }),
      el('span', { class: 'linha', title: origemDica }, icone(origem)), m.hora,
      saida && m.tipo !== 'nota' && 'lida' in m ? el('span', { 'data-lida': m.lida || null, class: 'linha', title: m.lida ? 'Lida no WhatsApp' : 'Entregue ao WhatsApp' }, icone(m.lida ? 'check-check' : 'check'), el('span', { class: 'sr', text: m.lida ? 'lida' : 'entregue' })) : null);
    const autor = m.tipo === 'nota' ? `Nota interna · ${semFict(m.autor)} (só a equipe vê)${m.mencoes?.length ? ` · para ${m.mencoes.map(semFict).join(', ')}` : ''}` : m.tipo === 'equipe' ? semFict(m.autor) : (m.autor || null);
    return el('div', { slot: 'message-row', 'data-lado': saida ? 'saida' : 'entrada', 'data-nota': m.tipo === 'nota' || null },
      m.tipo === 'cliente' ? null : avatar(m.tipo === 'assistente' ? 'IA' : m.autor || '', { p: true, ia: m.tipo === 'assistente', titulo: m.tipo === 'assistente' ? 'Assistente (IA)' : semFict(m.autor) }),
      el('div', { slot: 'message-bubble' }, autor ? el('span', { slot: 'message-autor', text: autor }) : null, conteudoMsg, meta,
        m.texto && !m.documento && !m.audio ? el('button', { type: 'button', slot: 'message-menu', 'aria-label': 'Ações da mensagem', title: 'Ações da mensagem', 'aria-haspopup': 'menu', on: { click: (e) => menuMensagem(e.currentTarget, m) } }, icone('ellipsis')) : null));
  }
  /** Menu da mensagem (LíderHub: message-menu): copiar o texto e anotar no caso (ação "anotar", que já existe). */
  function menuMensagem(ancora, m) {
    const c = contato(rota()[2]);
    const k = c?.caso ? caso(c.caso) : null;
    popoverEm(ancora, 'mensagem', 'Ações da mensagem', (r, fechar) => [
      el('button', { type: 'button', slot: 'menu-item', on: { click: () => { fechar(); copiar(m.texto, 'Texto copiado.'); } } }, icone('copy'), 'Copiar o texto'),
      m.id ? el('button', { type: 'button', slot: 'menu-item', title: 'Para achar esta mensagem no registro da conversa (conversa.jsonl)', on: { click: () => { fechar(); copiar(m.id, 'ID da mensagem copiado.'); } } }, icone('hash'), 'Copiar ID') : null,
      k ? el('button', { type: 'button', slot: 'menu-item', on: { click: () => { fechar(); anotar([k], `Mensagem de ${m.hora}: "${m.texto.slice(0, 400)}"`); } } }, icone('sticky-note'), 'Anotar no caso') : el('div', { slot: 'menu-item', class: 'suave', 'aria-disabled': 'true' }, icone('folder-open'), 'Sem caso para anotar'),
    ], 220);
  }
  /** Troca {{…}} pelo que o painel sabe do contato e do caso; o que não sabe vira [campo] para a pessoa completar. */
  function resolverVariaveis(texto, c) {
    const k = c?.caso ? caso(c.caso) : null;
    const ag = k?.agenda || null;
    const mapa = {
      'cliente.nome': c ? semFict(c.nome).split(' ')[0] : '', 'caso.beneficio': k ? nomeBeneficio(k.beneficio) : '',
      'agenda.tipo': ag?.tipo || '', 'agenda.data': ag?.data ? dataBR(ag.data) : '', 'agenda.hora': '', 'agenda.local': '',
      'escritorio.advogada': semFict(D.config?.advogado || ''), 'escritorio.horario': D.atendimento?.horario?.texto || '',
    };
    return String(texto || '').replace(/\{\{\s*([^}]+?)\s*\}\}/g, (m, v) => mapa[v] || `[${v}]`);
  }
  /** Balão do WhatsApp (prévia no celular, item 47): só textContent; *negrito* vira <b>. */
  function bolhaWhatsApp(texto) {
    const corpo = el('div', { slot: 'celular-bolha' });
    // Markdown dos modelos (**negrito**) vira o negrito do WhatsApp (*negrito*).
    for (const linha of String(texto || '').replace(/\*\*([^*\n]+)\*\*/g, '*$1*').split('\n')) {
      const p = el('div', {});
      for (const pedaco of linha.split(/(\*[^*\n]+\*|\[lacuna[^\]]*\]|\[[a-z_.]+\])/)) {
        if (/^\*[^*]+\*$/.test(pedaco)) p.append(el('b', { text: pedaco.slice(1, -1) }));
        else if (/^\[(lacuna[^\]]*|[a-z_.]+)\]$/.test(pedaco)) p.append(el('mark', { slot: 'lacuna', title: 'Falta completar antes de enviar', text: pedaco }));
        else p.append(document.createTextNode(pedaco));
      }
      corpo.append(p.childNodes.length ? p : el('div', {}, '\u00a0'));
    }
    return el('div', { slot: 'celular-tela' }, el('div', { slot: 'celular-topo' }, icone('chevron-left'), el('span', { text: 'WhatsApp' })), corpo, el('div', { slot: 'celular-hora', text: new Date().toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' }) }));
  }
  /** "/" no compositor (item 48): lista as mensagens do escritório e troca o "/termo" pelo texto preenchido. */
  function atalhoBarra(ta, c, depois) {
    document.querySelector('[data-slot="barra-mensagens"]')?.remove();
    const antes = ta.value.slice(0, ta.selectionStart);
    const m = /(^|\s)\/([\w-]*)$/.exec(antes);
    if (!m || !(D.mensagens || []).length) return;
    const termo = m[2].toLowerCase();
    const lista = (D.mensagens || []).filter((x) => x.nome.includes(termo) || x.quando.toLowerCase().includes(termo)).slice(0, 8);
    const inserir = (x) => {
      const ini = ta.selectionStart - m[2].length - 1;
      ta.setRangeText(resolverVariaveis(x.texto, c), ini, ta.selectionStart, 'end');
      document.querySelector('[data-slot="barra-mensagens"]')?.remove(); ta.focus(); depois();
    };
    const caixa = el('div', { slot: 'barra-mensagens', role: 'listbox', 'aria-label': 'Mensagens do escritório' },
      el('div', { slot: 'busca-grupo', text: lista.length ? `Mensagens do escritório · /${termo}` : 'Nenhuma mensagem com esse nome' }),
      lista.map((x) => el('button', { type: 'button', slot: 'busca-item', role: 'option', on: { click: () => inserir(x), keydown: (e) => {
        const l = [...caixa.querySelectorAll('button')]; const i = l.indexOf(e.currentTarget);
        if (e.key === 'ArrowDown' && l[i + 1]) { e.preventDefault(); l[i + 1].focus(); } if (e.key === 'ArrowUp') { e.preventDefault(); (l[i - 1] || ta).focus(); } if (e.key === 'Escape') { caixa.remove(); ta.focus(); }
      } } }, icone('message-square-text'), el('span', { text: `/${x.nome}` }), el('span', { class: 'peq suave', text: x.quando.slice(0, 60) }))));
    ta.addEventListener('keydown', function primeira(e) { if (e.key === 'ArrowDown' && caixa.isConnected) { e.preventDefault(); caixa.querySelector('button')?.focus(); } ta.removeEventListener('keydown', primeira); });
    ta.parentElement.insertBefore(caixa, ta);
  }
  /** Barra de sugestões ao digitar um gatilho no texto ('$' campos, '@' pessoas); a mesma caixa do '/'. */
  function sugestoesNoTexto(ta, re, titulo, itens, inserir) {
    const antes = ta.value.slice(0, ta.selectionStart);
    const m = re.exec(antes);
    if (!m) return;
    const lista = itens(m[2].toLowerCase()).slice(0, 8);
    const caixa = el('div', { slot: 'barra-mensagens', role: 'listbox', 'aria-label': titulo },
      el('div', { slot: 'busca-grupo', text: lista.length ? titulo : 'Nada com esse nome' }),
      lista.map((x) => el('button', { type: 'button', slot: 'busca-item', role: 'option', on: { click: () => { ta.setRangeText(inserir(x), ta.selectionStart - m[2].length - 1, ta.selectionStart, 'end'); caixa.remove(); ta.focus(); ta.dispatchEvent(new Event('input')); }, keydown: (e) => {
        const l = [...caixa.querySelectorAll('button')]; const i = l.indexOf(e.currentTarget);
        if (e.key === 'ArrowDown' && l[i + 1]) { e.preventDefault(); l[i + 1].focus(); } if (e.key === 'ArrowUp') { e.preventDefault(); (l[i - 1] || ta).focus(); } if (e.key === 'Escape') { caixa.remove(); ta.focus(); }
      } } }, icone(x.ic), el('span', { text: x.rotulo }), el('span', { class: 'peq suave', text: x.desc || '' }))));
    ta.addEventListener('keydown', function primeira(e) { if (e.key === 'ArrowDown' && caixa.isConnected) { e.preventDefault(); caixa.querySelector('button')?.focus(); } ta.removeEventListener('keydown', primeira); });
    ta.parentElement.insertBefore(caixa, ta);
  }
  /** Item 161: '$' abre os campos ({{cliente.nome}}…), que o painel preenche com o contato. */
  const atalhoCampo = (ta) => sugestoesNoTexto(ta, /(^|\s)\$([\w.]*)$/, 'Campos · o painel preenche com o contato',
    (t) => VARIAVEIS.filter(([v, d]) => v.includes(t) || d.includes(t)).map(([v, d]) => ({ ic: 'braces', rotulo: `{{${v}}}`, desc: d, v })), (x) => `{{${x.v}}}`);
  /** Pessoas que dá para citar numa nota: a equipe do escritório e quem está logado. */
  const pessoasDaEquipe = () => [...new Set([...(D.equipe || []), D.usuario?.nome].filter(Boolean))];
  const atalhoMencao = (ta) => sugestoesNoTexto(ta, /(^|\s)@([\p{L}\w-]*)$/u, 'Chamar alguém da equipe',
    (t) => pessoasDaEquipe().filter((p) => semFict(p).toLowerCase().includes(t)).map((p) => ({ ic: 'at-sign', rotulo: semFict(p), desc: 'vê em Menções', p })), (x) => `@${semFict(x.p)} `);
  function escolherEmoji(ancora, ta, depois) {
    popoverEm(ancora, 'emoji', 'Emoji', (r, fechar) => [
      el('div', { slot: 'menu-cabecalho' }, el('strong', { text: 'Emoji' })),
      el('div', { slot: 'emoji-grade', role: 'group', 'aria-label': 'Emojis' }, EMOJIS.map((x) => el('button', { type: 'button', 'aria-label': `Inserir ${x}`, text: x, on: { click: () => { fechar(); ta.focus(); ta.setRangeText(x, ta.selectionStart, ta.selectionEnd, 'end'); depois(); } } }))),
    ], 236);
  }
  /**
   * Escolher mensagem (item 124; LíderHub: "Escolher mensagem rápida", 896 px): busca por atalho ou nome, grupos, lista
   * e a prévia já preenchida com o contato; [Usar esta] põe o texto na caixa de resposta. Nada é enviado daqui.
   */
  function escolherMensagem(c, ta, depois) {
    const l = D.mensagens || [];
    if (!l.length) { avisar(MODO_API ? 'Nenhuma mensagem em modelos/mensagens do plugin.' : 'A demonstração estática não traz as mensagens. Veja no servidor.'); return; }
    let grupo = ''; let escolhida = l[0];
    const busca = el('input', { type: 'search', placeholder: 'Buscar por atalho ou nome', 'aria-label': 'Buscar mensagem' });
    const lista = el('div', { slot: 'escolher-lista', role: 'listbox', 'aria-label': 'Mensagens do escritório' });
    const previa = el('div', { slot: 'escolher-previa', 'aria-live': 'polite' });
    const grupos = el('div', { slot: 'toggle-group', role: 'group', 'aria-label': 'Grupo' });
    const usar = el('button', { slot: 'button', 'data-variante': 'primario', type: 'submit', value: 'ok' }, icone('check'), 'Usar esta');
    const d = el('dialog', { slot: 'dialog', 'data-largo': true, 'aria-labelledby': 'dlg-t' });
    const desenharL = (focar) => {
      const q = busca.value.trim().toLowerCase();
      const vis = l.filter((m) => (!grupo || grupoMsg(m) === grupo) && (!q || `${m.nome} ${nomeMsg(m)} ${m.quando}`.toLowerCase().includes(q)));
      if (!vis.includes(escolhida)) escolhida = vis[0] || null;
      lista.replaceChildren(...(vis.length ? vis.map((m) => el('button', { type: 'button', role: 'option', slot: 'escolher-item', 'aria-selected': String(m === escolhida),
        on: { click: () => { escolhida = m; desenharL(true); }, dblclick: () => { escolhida = m; d.close('ok'); } } }, icone('message-square-text'), el('span', {}, el('code', { text: `/${m.nome}` }), el('span', { class: 'peq suave', text: m.quando || nomeMsg(m) }))))
        : [el('p', { class: 'peq suave', style: 'padding:8px', text: 'Nenhuma mensagem com esse nome.' })]));
      previa.replaceChildren(...(escolhida ? [el('strong', { text: nomeMsg(escolhida) }), el('div', { slot: 'celular' }, bolhaWhatsApp(resolverVariaveis(escolhida.texto, c))),
        el('p', { class: 'peq suave', text: 'Preenchida com o contato. O que estiver entre [colchetes] falta completar antes de enviar.' })] : [el('p', { class: 'suave', text: 'Escolha uma mensagem.' })]));
      usar.disabled = !escolhida;
      if (focar) lista.querySelector('[aria-selected="true"]')?.focus();
    };
    lista.addEventListener('keydown', (e) => {
      const bs = [...lista.querySelectorAll('button')]; const i = bs.indexOf(document.activeElement);
      if (e.key === 'ArrowDown' && bs[i + 1]) { e.preventDefault(); bs[i + 1].click(); }
      if (e.key === 'ArrowUp') { e.preventDefault(); if (i > 0) bs[i - 1].click(); else busca.focus(); }
    });
    for (const [v, t] of GRUPOS_MSG) grupos.append(el('button', { type: 'button', 'aria-pressed': String(v === grupo), 'data-v': v, on: { click: () => { grupo = v; for (const b of grupos.children) b.setAttribute('aria-pressed', String(b.dataset.v === v)); desenharL(); } } }, t));
    busca.addEventListener('input', () => desenharL());
    busca.addEventListener('keydown', (e) => { if (e.key === 'ArrowDown') { e.preventDefault(); lista.querySelector('button')?.focus(); } });
    d.append(el('form', { method: 'dialog' },
      el('div', { slot: 'dialog-corpo' }, el('h2', { id: 'dlg-t', text: 'Escolher mensagem' }), el('p', { class: 'peq suave', text: `Para a resposta a ${semFict(c.nome)}. Nada é enviado: o texto vai para a caixa de resposta.` }),
        el('div', { slot: 'escolher-filtros' }, el('label', { slot: 'conversation-busca', style: 'margin:0;flex:1' }, icone('search'), busca), grupos),
        el('div', { slot: 'escolher-corpo' }, lista, previa)),
      el('div', { slot: 'dialog-pe' }, el('button', { slot: 'button', 'data-variante': 'fantasma', type: 'button', style: 'margin-right:auto', on: { click: () => { d.close(); ir('atendimento/mensagens'); } } }, icone('list'), 'Ver todas'),
        el('button', { slot: 'button', 'data-variante': 'contorno', type: 'submit', value: 'cancelar' }, 'Cancelar'), usar)));
    d.addEventListener('close', () => {
      const vol = d._volta; d.remove();
      if (d.returnValue === 'ok' && escolhida) { ta.focus(); ta.setRangeText(resolverVariaveis(escolhida.texto, c), ta.selectionStart, ta.selectionEnd, 'end'); depois(); } else vol?.focus?.();
    });
    d._volta = document.activeElement;
    document.body.append(d); d.showModal(); desenharL(); busca.focus();
  }
  /** Janela de 24 h da Meta: aberta (resposta sai em 1 minuto) ou fechada (o serviço manda o convite antes). */
  function situacaoJanela(c) {
    if (c.parou) return el('span', { class: 'peq linha', 'data-estado': 'urgente' }, icone('ban'), 'Pediu para parar: não envie.');
    const ate = c.janela_ate ? new Date(c.janela_ate) : null;
    const aberta = ate && ate > new Date();
    return el('span', { class: 'peq suave linha', title: 'Regra da Meta: resposta livre só até 24 h depois da última mensagem da pessoa; fora disso, só modelo aprovado.' }, icone(aberta ? 'clock' : 'clock-fading'),
      aberta ? `Janela aberta até ${ate.toLocaleString('pt-BR', { weekday: 'short', hour: '2-digit', minute: '2-digit' })}` : 'Janela de 24 h fechada: o serviço manda o convite antes da resposta');
  }
  /** O que está na fila do serviço para este contato (a resposta da equipe ainda se cancela). */
  function filaDeEnvio(c) {
    const l = c.envios || [];
    if (!l.length) return null;
    return el('div', { slot: 'fila-envio', 'aria-label': 'Na fila de envio' }, l.map((x) => el('div', {},
      icone(x.agendada ? 'calendar-clock' : x.tipo === 'avaliacao' ? 'star' : 'send'), el('div', {}, el('strong', { text: x.agendada ? `Agendada para ${new Date(x.liberar_em).toLocaleString('pt-BR', { weekday: 'short', day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' })}` : x.tipo === 'avaliacao' ? 'Pedido de avaliação na fila de envio' : x.tipo === 'resposta' ? 'Resposta na fila de envio' : `${x.tipo === 'contrato' ? 'Contrato' : 'Proposta'} aprovada, esperando a janela` }),
        x.texto ? el('div', { class: 'peq', text: x.texto.length > 140 ? `${x.texto.slice(0, 140)}…` : x.texto }) : null,
        el('div', { class: 'peq suave', text: `${semFict(x.por)}${x.em ? ` · ${new Date(x.em).toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' })}` : ''}` })),
      x.tipo === 'resposta' ? botao(x.agendada ? 'Cancelar o agendamento' : 'Cancelar', { variante: 'fantasma', escrita: true, on: { click: () => cancelarEnvio(c, x.id, x.texto) } }) : el('span'))));
  }
  /**
   * Tira uma resposta da fila (Desfazer do aviso ou Cancelar da fila) e devolve o texto à caixa de resposta, para
   * corrigir e enviar de novo (achado do teste 8.2, 02/12/2026: o texto sumia). O texto volta na próxima vez que a
   * conversa desenha o compositor; se a caixa já tiver outro texto, não o sobrescreve.
   */
  function cancelarEnvio(c, id, texto) {
    E.textoDeVolta = texto ? { contato: c.id, texto } : null;
    return fazer(`adv whatsapp cancelar-envio --contato ${c.id} --id ${id}`, { acao: 'enviar_cancelar', contato: c.id, id }).catch(() => { E.textoDeVolta = null; });
  }
  /**
   * Enviar a resposta (decisão do dono, 02/12/2026): prévia no celular, a janela e a confirmação. Uma pessoa, um contato.
   * O servidor põe na fila do serviço do WhatsApp; o aviso traz Desfazer (vale até o serviço pegar, 1 minuto).
   */
  function comAssinaturaWA(texto) {
    const corpo = String(texto || '').trim();
    const quem = semFict(D.usuario?.nome || '');
    if (!E.assinarWA || !quem || !corpo) return corpo;
    const prefixo = `*${quem}:*`;
    return corpo.startsWith(prefixo) ? corpo : `${prefixo}\n${corpo}`;
  }
  function enviarResposta(c, ta) {
    const original = ta.value;
    const texto = comAssinaturaWA(resolverVariaveis(original, c));
    if (!texto) { avisar('Escreva a resposta primeiro.'); ta.focus(); return; }
    const falta = texto.match(/\[(?:lacuna[^\]]*|[a-z_.]+)\]/);
    if (falta) { avisar(`Falta completar ${falta[0]} antes de enviar.`); ta.focus(); return; }
    const d = el('dialog', { slot: 'dialog', 'aria-labelledby': 'dlg-t' });
    const ok = el('button', { slot: 'button', 'data-variante': 'primario', type: 'submit', value: 'ok' }, icone('send'), 'Enviar');
    // Agendar (item 30): de 5 minutos a 30 dias. Fora da janela na hora marcada, vai antes o convite aprovado pela Meta.
    const local = (dt) => new Date(dt.getTime() - dt.getTimezoneOffset() * 60_000).toISOString().slice(0, 16);
    const hora = el('input', { type: 'datetime-local', min: local(new Date(Date.now() + 5 * 60_000)), max: local(new Date(Date.now() + 30 * 86_400_000)), value: local(new Date(Date.now() + 86_400_000)), 'aria-label': 'Quando enviar', hidden: true, required: false });
    const modo = el('div', { slot: 'toggle-group', role: 'group', 'aria-label': 'Quando' });
    const notaAgenda = el('p', { class: 'peq suave', hidden: true, text: 'Na hora marcada, se a janela de 24 h estiver fechada, o serviço manda antes o convite aprovado pela Meta (rotina das 9h) e a mensagem sai quando a pessoa responder.' });
    const janelaAgora = situacaoJanela(c);
    const notaAgora = el('p', { class: 'peq suave', text: `Sai pelo WhatsApp do escritório, com o seu nome no registro (${semFict(D.usuario?.nome || '')}). Dá para desfazer por 1 minuto; depois de enviada, não volta.` });
    const escolher = (agendar) => { for (const b of modo.children) b.setAttribute('aria-pressed', String((b.dataset.v === 'agendar') === agendar)); hora.hidden = !agendar; hora.required = agendar; notaAgenda.hidden = !agendar; janelaAgora.hidden = agendar; notaAgora.textContent = agendar ? `Fica na conversa como agendada, com o seu nome (${semFict(D.usuario?.nome || '')}); até a hora marcada dá para cancelar.` : `Sai pelo WhatsApp do escritório, com o seu nome no registro (${semFict(D.usuario?.nome || '')}). Dá para desfazer por 1 minuto; depois de enviada, não volta.`; ok.lastChild.textContent = agendar ? 'Agendar' : 'Enviar'; };
    for (const [v, t] of [['agora', 'Enviar agora'], ['agendar', 'Agendar']]) modo.append(el('button', { type: 'button', 'data-v': v, 'aria-pressed': String(v === 'agora'), on: { click: () => escolher(v === 'agendar') } }, icone(v === 'agora' ? 'send' : 'calendar-clock'), t));
    d.append(el('form', { method: 'dialog' },
      el('div', { slot: 'dialog-corpo' }, el('h2', { id: 'dlg-t', text: `Enviar para ${semFict(c.nome)}?` }),
        el('div', { slot: 'celular' }, bolhaWhatsApp(texto)), modo, hora, notaAgenda, janelaAgora, notaAgora),
      el('div', { slot: 'dialog-pe' }, el('button', { slot: 'button', 'data-variante': 'contorno', type: 'button', on: { click: () => d.close() } }, 'Revisar'), ok)));
    d.addEventListener('close', async () => {
      const vol = d._volta; d.remove(); vol?.focus?.();
      if (d.returnValue !== 'ok') return;
      const quando = !hora.hidden && hora.value ? new Date(hora.value).toISOString() : '';
      const r = await fazer(`adv whatsapp enviar --contato ${c.id} --texto "…" --por "${D.usuario?.nome || ''}"${quando ? ` --quando ${quando}` : ''}`, { acao: 'enviar', contato: c.id, texto, ...(quando ? { quando } : {}) }).catch(() => null);
      if (r) apagarRascunho(`resposta:${c.id}`);
      if (r && MODO_API && r.resultado?.id) avisar(r.mensagem, null, ['Desfazer', () => cancelarEnvio(c, r.resultado.id, original)]);
    });
    d._volta = document.activeElement;
    document.body.append(d);
    d.showModal();
    ok.focus();
  }
  function compositor(c) {
    const nota = E.abaWA === 'nota';
    // Auditoria de UX (05/12/2026): sem assumir, a resposta não sai. Em vez do compositor desligado (7 controles apagados
    // e o aviso por cima do texto), um bloco só: o que acontece, Assumir e a nota interna (que não pede assumir).
    if (donoDe(c) && !nota) {
      return el('div', { slot: 'chat-input', 'data-portao': '' },
        el('div', { slot: 'chat-status-gate' },
          el('span', { class: 'suave', text: `${comQuem(c)}: só ${semFict(c.com)} responde nesta conversa.${SESSAO?.papel === 'advogada' ? '' : ` Para atender, combine com ${semFict(c.com)}.`}` }),
          botaoTomar(c),
          botao('Escrever nota interna', { variante: 'fantasma', icone: 'sticky-note', on: { click: () => { E.abaWA = 'nota'; conteudo(rota()); } } })));
    }
    if (c.estado !== 'equipe' && !nota) {
      return el('div', { slot: 'chat-input', 'data-portao': '' },
        el('div', { slot: 'chat-status-gate' },
          el('span', { class: 'suave', text: `${c.estado === 'ia' ? 'A assistente está atendendo.' : 'Esperando uma pessoa.'} Assuma para responder${c.sugestao ? ': a sugestão da assistente já vem no texto' : ''}.` }),
          botao('Assumir', { escrita: true, variante: 'primario', icone: 'user-plus', on: { click: assumir(c) } }),
          botao('Escrever nota interna', { variante: 'fantasma', icone: 'sticky-note', on: { click: () => { E.abaWA = 'nota'; conteudo(rota()); } } })));
    }
    const ta = el('textarea', { slot: 'chat-input-textarea', 'data-nota': nota || null, rows: 2, 'aria-label': nota ? 'Nota interna' : 'Resposta ao cliente',
      placeholder: nota ? 'Só a equipe vê. Ex.: cliente prefere ligação à tarde.' : 'Escreva a resposta. Enviar põe na fila do serviço do WhatsApp (sai em 1 minuto; dá para desfazer). Ou guarde como sugestão.' });
    if (!nota && E.textoDeVolta?.contato === c.id) { ta.value = E.textoDeVolta.texto; E.textoDeVolta = null; } else if (!nota && c.sugestao) ta.value = c.sugestao;
    // Item 114: o que se escreve fica nesta aba (sessionStorage) até gravar ou enviar; a releitura a cada 30 s não apaga.
    const chaveR = `${nota ? 'nota' : 'resposta'}:${c.id}`;
    const guardado = lerRascunho(chaveR)?.[0];
    if (guardado && guardado !== ta.value) ta.value = guardado;
    const naoSalvo = el('span', { slot: 'nao-salvo', hidden: !guardado, title: 'Fica só nesta aba até você gravar ou enviar; fechar a aba apaga.' }, icone('pencil'), 'Rascunho nesta aba');
    ta.addEventListener('input', () => { if (ta.value.trim() && ta.value !== (nota ? '' : c.sugestao || '')) { gravarRascunho(chaveR, [ta.value]); naoSalvo.hidden = false; } else { apagarRascunho(chaveR); naoSalvo.hidden = true; } });
    // Itens 48–50 e 47: atalho "/" para mensagem do escritório, variáveis, contador (4.096) e prévia no celular.
    const LIMITE = 4096;
    const conta = el('span', { class: 'peq suave', 'aria-live': 'polite' });
    const previa = el('div', { slot: 'celular', hidden: true });
    const atualizarCompositor = () => {
      const txt = comAssinaturaWA(resolverVariaveis(ta.value, c));
      conta.textContent = `${txt.length.toLocaleString('pt-BR')}/${LIMITE.toLocaleString('pt-BR')}`;
      conta.dataset.estado = txt.length > LIMITE ? 'urgente' : txt.length > LIMITE * 0.9 ? 'pendente' : '';
      if (!previa.hidden) previa.replaceChildren(bolhaWhatsApp(txt || '…'));
    };
    ta.addEventListener('input', () => { atualizarCompositor(); atalhoBarra(ta, c, atualizarCompositor); if (nota) atalhoMencao(ta); else atalhoCampo(ta, atualizarCompositor); });
    ta.addEventListener('keydown', (e) => { if (e.key === 'Escape') document.querySelector('[data-slot="barra-mensagens"]')?.remove(); });
    setTimeout(atualizarCompositor);
    const assinarToggle = nota || !semFict(D.usuario?.nome || '') ? null : el('button', { type: 'button', 'aria-pressed': String(Boolean(E.assinarWA)),
      title: `Prefixa *${semFict(D.usuario.nome)}:* ao enviar`,
      on: { click: (e) => { E.assinarWA = !E.assinarWA; try { E.assinarWA ? localStorage.setItem('adv-wa-assinar', '1') : localStorage.removeItem('adv-wa-assinar'); } catch {} e.currentTarget.setAttribute('aria-pressed', String(Boolean(E.assinarWA))); atualizarCompositor(); } } },
      icone('signature'), 'Assinar');
    const ferramentas = nota ? null : el('div', { slot: 'chat-input-ferramentas' },
      el('button', { type: 'button', title: 'Mensagens do escritório (ou digite / no texto)', 'aria-haspopup': 'dialog', on: { click: () => escolherMensagem(c, ta, () => ta.dispatchEvent(new Event('input'))) } }, icone('message-square-text'), 'Mensagens'),
      el('button', { type: 'button', title: 'Adicionar variável', 'aria-haspopup': 'menu', on: { click: (e) => popoverEm(e.currentTarget, 'variaveis', 'Variáveis', (r, fechar) => [
        el('div', { slot: 'menu-cabecalho', 'data-titulo': true }, el('strong', { text: 'Variáveis' }), el('span', { class: 'peq suave', text: 'o painel preenche com o contato' })),
        VARIAVEIS.map(([v, t]) => el('button', { type: 'button', slot: 'menu-item', on: { click: () => { fechar(); ta.focus(); ta.setRangeText(`{{${v}}}`, ta.selectionStart, ta.selectionEnd, 'end'); atualizarCompositor(); } } }, el('code', { text: `{{${v}}}` }), el('span', { class: 'peq suave', text: t }))),
      ], 300) } }, icone('braces'), 'Variável'),
      el('button', { type: 'button', title: 'Emoji', 'aria-haspopup': 'dialog', on: { click: (e) => escolherEmoji(e.currentTarget, ta, atualizarCompositor) } }, icone('sticker'), 'Emoji'),
      el('button', { type: 'button', 'aria-pressed': 'false', title: 'Prévia no celular', on: { click: (e) => { previa.hidden = !previa.hidden; e.currentTarget.setAttribute('aria-pressed', String(!previa.hidden)); atualizarCompositor(); } } }, icone('smartphone'), 'Prévia'),
      assinarToggle,
      el('span', { class: 'espaco' }), naoSalvo, conta);
    const comp = el('div', { slot: 'chat-input' },
      el('div', { slot: 'chat-input-abas', role: 'group', 'aria-label': 'Tipo de texto' },
        [['sugestao', 'Resposta'], ['nota', 'Nota interna']].map(([v, t]) => el('button', { type: 'button', 'aria-pressed': String(E.abaWA === v), on: { click: () => { E.abaWA = v; conteudo(rota()); } } }, t))),
      ta, ferramentas || (nota ? el('div', { slot: 'chat-input-ferramentas' }, el('span', { class: 'peq suave', text: 'Digite @ para chamar alguém da equipe: a conversa aparece em Menções para essa pessoa.' })) : null), previa,
      nota ? null : filaDeEnvio(c),
      el('div', { slot: 'chat-input-pe' }, nota ? el('span', { class: 'peq suave linha' }, icone('lock'), 'Nota interna: nunca vai ao cliente.') : situacaoJanela(c),
        el('span', { class: 'espaco' }),
        nota ? null : el('span', { slot: 'pendencia', 'aria-live': 'polite', text: c.parou ? 'Cliente pediu para parar.' : c.estado !== 'equipe' ? 'Assuma a conversa para enviar.' : '' }),
        nota ? null : botao('Enviar…', { escrita: true, variante: 'primario', icone: 'send', motivo: c.parou ? 'A pessoa pediu para não receber mais mensagens.' : c.estado !== 'equipe' ? 'Assuma a conversa para enviar.' : '', on: { click: () => enviarResposta(c, ta) } }),
        botao(nota ? 'Guardar nota' : 'Guardar sugestão', { escrita: true, variante: nota ? 'primario' : 'contorno', icone: nota ? 'sticky-note' : 'file-pen-line', on: { click: () => {
          if (!ta.value.trim()) { avisar('Escreva o texto primeiro.'); ta.focus(); return; }
          // Item 160: a nota fica na conversa (só a equipe vê); quem foi citado com @ a vê em Menções.
          const mencoes = nota ? pessoasDaEquipe().filter((p) => ta.value.includes(`@${semFict(p)}`)) : [];
          fazer(nota ? `adv whatsapp nota --contato ${c.id} --texto "…" --por "${D.usuario.nome}"${mencoes.length ? ` --mencoes "${mencoes.map(semFict).join(',')}"` : ''}` : `adv whatsapp sugestao --contato ${c.id} --texto "…"`,
            nota ? { acao: 'whatsapp_nota', contato: c.id, texto: ta.value, mencoes } : { acao: 'sugestao', contato: c.id, texto: ta.value }).then(() => apagarRascunho(chaveR)).catch(() => {});
        } } })));
    return comp;
  }
  function reguaAssistente(c) {
    const pos = DEGRAUS_ASSISTENTE.findIndex((d) => d.fases.includes(c.fase));
    const quem = { ia: ['bot', 'a assistente faz'], aprovacao: ['stamp', 'só com aprovação'], pessoa: ['user', 'fica com a equipe'] };
    return el('section', { slot: 'panel-section' }, el('h3', { slot: 'panel-section-titulo', text: 'Até onde a assistente vai' }),
      c.estado !== 'ia' && c.fase !== 'encerrado' ? el('p', { class: 'peq', style: 'color:var(--pendente-ink)', text: 'Agora com a equipe: a assistente não responde nesta conversa até alguém devolver.' }) : null,
      el('ol', { slot: 'assistente-regua', 'aria-label': `Fase ${pos + 1} de ${DEGRAUS_ASSISTENTE.length}` }, DEGRAUS_ASSISTENTE.map((d, i) =>
        el('li', { 'data-passo': i < pos ? 'feito' : i === pos ? 'atual' : 'futuro', 'data-quem': d.quem, 'aria-current': i === pos ? 'step' : null },
          el('span', { slot: 'assistente-marca', 'aria-hidden': 'true' }, icone(i < pos ? 'check' : quem[d.quem][0])),
          el('div', {}, el('div', { text: d.nome }), el('div', { class: 'peq suave', text: [quem[d.quem][1], d.nota].filter(Boolean).join(' · ') }))))),
      el('details', { slot: 'assistente-handoff' }, el('summary', { class: 'peq' }, 'Passa para uma pessoa quando…'),
        el('ul', {}, MOTIVOS_HANDOFF.map((m) => el('li', { class: 'peq', 'data-atual': c.motivo === m || null }, N.MOTIVOS[m] || m))),
        el('p', { class: 'peq suave', text: 'Lista fechada (referencias/whatsapp.md). Nunca manda a primeira mensagem, não diz se há direito e não fala de valores fora da proposta aprovada.' })));
  }
  function painelContato(c) {
    const k = caso(c.caso);
    const linha = (rot, ic, valor) => el('div', { slot: 'panel-row' }, el('span', {}, icone(ic), rot), el('span', {}, valor));
    const alcaWA = el('div', { slot: 'inbox-painel-alca', role: 'separator', 'aria-orientation': 'vertical', 'aria-label': 'Ajustar largura do resumo do caso', title: 'Arraste para ajustar a largura · Clique duplo volta ao padrão (340 px)',
      on: {
        dblclick: () => { try { localStorage.removeItem('adv-inbox-painel-largura'); } catch {} p.closest('[data-slot="inbox-shell"]')?.style.setProperty('--painel-wa', '340px'); },
        pointerdown: (e) => {
          e.preventDefault();
          const sh = p.closest('[data-slot="inbox-shell"]');
          if (!sh) return;
          const iniX = e.clientX;
          const iniW = p.getBoundingClientRect().width || larguraPainelWA();
          let ult = iniW;
          document.documentElement.setAttribute('data-lia-arrastando', '');
          const mover = (ev) => { ult = Math.max(300, Math.min(560, Math.round(iniW + (iniX - ev.clientX)))); sh.style.setProperty('--painel-wa', `${ult}px`); };
          const soltar = () => {
            document.documentElement.removeAttribute('data-lia-arrastando');
            window.removeEventListener('pointermove', mover); window.removeEventListener('pointerup', soltar);
            try { localStorage.setItem('adv-inbox-painel-largura', String(ult)); } catch {}
          };
          window.addEventListener('pointermove', mover); window.addEventListener('pointerup', soltar);
        },
      } });
    const p = el('aside', { slot: 'contact-panel', 'aria-label': 'Resumo do caso' },
      alcaWA,
      el('div', { slot: 'panel-header' }, avatar(c.nome), el('div', {}, el('strong', {}, ...fict(c.nome)), el('div', { class: 'peq suave', text: k ? k.id : 'sem caso aberto' })),
        el('span', { class: 'espaco' }), botao('Fechar resumo', { variante: 'fantasma', soIcone: true, icone: 'x', on: { click: () => {
          if (window.innerWidth <= 1280) E.painelAberto = false;
          else { E.painelWAOculto = true; try { localStorage.setItem('adv-inbox-painel-oculto', '1'); } catch {} }
          conteudo(rota());
        } } })),
      el('section', { slot: 'panel-section' }, el('h3', { slot: 'panel-section-titulo', text: 'Atendimento' }),
        linha('Fase', 'milestone', N.FASES_WA[c.fase] || c.fase),
        linha('Situação', 'user-check', c.estado === 'ia' ? 'com a assistente' : c.estado === 'equipe' ? `com ${semFict(c.com)}` : 'esperando uma pessoa'),
        c.motivo ? linha('Motivo', 'hand', N.MOTIVOS[c.motivo] || c.motivo) : null,
        linha('Origem', 'megaphone', c.origem || 'WhatsApp do escritório'),
        linha('Última', 'clock', c.ultima)),
      reguaAssistente(c), secaoFechamento(c));
    if (k) {
      p.append(el('section', { slot: 'panel-section' }, el('h3', { slot: 'panel-section-titulo', text: 'Caso' }),
        linha('Benefício', 'briefcase', nomeBeneficio(k.beneficio)),
        linha('Etapa', 'square-kanban', `${nomeEtapa(k.etapa)} · ${k.fase}`),
        linha('Próxima ação', 'clock', k.proxima_acao?.descricao ? `${k.proxima_acao.descricao} (${quando(k.proxima_acao.data)})` : '—'),
        k.prazo ? linha('Prazo', 'hourglass', selo(`${quando(k.prazo.data)}: ${k.prazo.descricao}`, k.prazo.nivel === 'urgente' ? 'urgente' : null)) : null,
        k.documentos_pendentes?.length ? linha('Faltam', 'files', k.documentos_pendentes.join('; ')) : null,
        k.documento_novo ? linha('Chegaram', 'file-plus', selo(`${k.documento_novo} documento${k.documento_novo > 1 ? 's' : ''} para organizar`, 'novo')) : null,
        el('a', { slot: 'button', 'data-variante': 'fantasma', href: `#/casos/${encodeURIComponent(k.id)}/documentos`, style: 'justify-self:start' }, icone('files'), 'Documentos do caso'),
        el('a', { slot: 'button', 'data-variante': 'contorno', href: `#/casos/${encodeURIComponent(k.id)}`, style: 'justify-self:start' }, icone('folder-open'), 'Abrir caso')),
      el('section', { slot: 'panel-section' }, el('h3', { slot: 'panel-section-titulo', text: 'Resumo' }),
        el('p', { class: 'peq', text: resumo(k) })));
    } else {
      p.append(el('section', { slot: 'panel-section' }, el('h3', { slot: 'panel-section-titulo', text: 'Caso' }),
        el('p', { class: 'peq suave', text: 'Ainda sem caso. Abra quando a consulta confirmar o benefício.' }),
        botao('Novo caso', { escrita: true, icone: 'plus', on: { click: () => novoCaso('contato', { contato: c }) } })));
    }
    // Abas do resumo do contato (itens 52 e 53, LíderHub: Contexto · Histórico · Log): Atendimento · Caso · Registro.
    const secoesP = [...p.children].filter((x) => x.matches('section'));
    const grupos = { atendimento: secoesP.slice(0, 3), caso: secoesP.slice(3) }; // Atendimento, régua e Fechamento (Lote 4)
    const registro = (c.mensagens || []).filter((m) => m.tipo === 'sistema' || m.tipo === 'nota');
    const abaP = ['atendimento', 'caso', 'registro'].includes(E.abaContato) ? E.abaContato : 'atendimento';
    const abasP = el('div', { slot: 'tabs', role: 'tablist', 'aria-label': 'Partes do resumo', style: 'position:static;padding:0 8px' }, [['atendimento', 'Atendimento'], ['caso', 'Caso'], ['registro', 'Registro']].map(([a, t]) =>
      el('button', { type: 'button', role: 'tab', 'aria-selected': String(a === abaP), on: { click: () => { E.abaContato = a; conteudo(rota()); } } }, t, a === 'registro' && registro.length ? el('span', {}, ' ', contagem(registro.length)) : null)));
    for (const [g, l] of Object.entries(grupos)) for (const x of l) x.hidden = g !== abaP;
    p.children[0].after(abasP);
    // Apagar a pedido da pessoa (LGPD; decisão do dono, 03/12/2026): só a advogada; o caso, se existe, fica.
    if (abaP === 'atendimento') p.append(el('section', { slot: 'panel-section' }, el('h3', { slot: 'panel-section-titulo', text: 'Privacidade' }),
      el('p', { class: 'peq suave', text: 'Se a pessoa pedir para apagar os dados, apague aqui: conversa, ficha e documentos recebidos.' }),
      botao('Apagar contato…', { escrita: true, advogada: true, variante: 'fantasma', icone: 'trash', on: { click: () => apagarContato(c, k) } })));
    if (abaP === 'registro') {
      p.append(el('section', { slot: 'panel-section' }, el('h3', { slot: 'panel-section-titulo', text: 'Registro do atendimento' }),
        !c.mensagens ? esqueleto('Lendo a conversa…', 3)
          : registro.length ? el('ol', { slot: 'timeline' }, [...registro].reverse().map((m) => el('li', { slot: 'timeline-item' }, el('span', { class: 'peq suave', text: m.hora }), el('b', { 'aria-hidden': 'true' }),
            el('div', {}, el('div', { class: 'linha' }, icone(m.tipo === 'nota' ? 'sticky-note' : 'info'), m.tipo === 'nota' ? 'Nota interna' : m.texto), m.tipo === 'nota' ? el('div', { class: 'peq suave', text: `${semFict(m.autor)}` }) : null))))
            : el('p', { class: 'peq suave', text: 'Sem passagens, notas nem eventos registrados nesta conversa.' })));
    }
    return p;
  }
  /**
   * Fechamento pela conversa (Lote 4 do plano dos dois WhatsApps): mudar a fase (equipe e advogada) e, só a advogada,
   * aprovar a proposta individual ou a mensagem do contrato. Duas etapas: o servidor mostra o texto e o hash; a
   * aprovação vai com esse hash. O serviço envia com a janela de 24 h aberta; o painel não envia.
   */
  function secaoFechamento(c) {
    const fase = () => {
      const sel = el('select', { required: true }, Object.entries(N.FASES_WA).map(([v, n]) => el('option', { value: v, selected: v === c.fase || null }, n)));
      dialogo({ titulo: 'Mudar a fase da conversa', descricao: 'A fase muda o que a assistente faz (por exemplo, "cliente": conta o andamento pelo caso). Fica registrado quem mudou.',
        campos: [campo('Fase', sel)], confirmar: 'Mudar fase',
        comando: () => `adv whatsapp fase --contato ${c.id} --fase ${sel.value} --por "<seu nome>"`,
        pedido: () => ({ acao: 'whatsapp_fase', contato: c.id, fase: sel.value }) });
    };
    const aprovar = (tipo) => {
      const nome = tipo === 'proposta' ? 'proposta' : 'mensagem do contrato';
      const ta = el('textarea', { required: true, rows: 9, maxlength: 4000, placeholder: tipo === 'proposta' ? 'Honorários e condições, como o cliente vai ler.' : 'Ex.: o contrato chegou no link de assinatura; confira os dados e assine pelo celular.' });
      dialogo({ titulo: tipo === 'proposta' ? 'Proposta para esta pessoa' : 'Mensagem do contrato', rascunho: `aprovar:${tipo}:${c.id}`,
        descricao: `A assistente repete a ${nome} sem mudar uma palavra. Sem promessa de resultado nem de prazo (o adv recusa).`,
        campos: [campo('Texto', ta)], confirmar: 'Conferir…',
        comando: () => `adv whatsapp aprovar --contato ${c.id} --${tipo} - --por "<seu nome>"`,
        pedido: () => ({ acao: 'whatsapp_aprovar', contato: c.id, tipo, texto: ta.value, previa: true }),
        depois: (r) => {
          const pr = r?.resultado;
          if (!pr?.previa) return;
          dialogo({ titulo: `Aprovar a ${nome}?`, confirmar: 'Aprovar e pôr na fila',
            descricao: 'É este texto, exatamente, que vai ao cliente quando a janela de 24 h estiver aberta. Mudou alguma coisa? Cancele e escreva de novo.',
            campos: [el('pre', { class: 'peq', style: 'white-space:pre-wrap;max-height:40vh;overflow:auto', text: pr.texto }), el('p', { class: 'peq suave', text: `SHA-256 ${pr.sha256.slice(0, 12)}…` })],
            comando: () => `adv whatsapp aprovar --contato ${c.id} --${tipo} - --hash ${pr.sha256} --por "<seu nome>"`,
            pedido: () => ({ acao: 'whatsapp_aprovar', contato: c.id, tipo, texto: pr.texto, hash: pr.sha256 }) });
        } });
    };
    return el('section', { slot: 'panel-section' }, el('h3', { slot: 'panel-section-titulo', text: 'Fechamento' }),
      c.motivo === 'preparar_contrato' ? el('p', { class: 'peq', 'data-estado': 'pendente', text: 'Aceitou a proposta e mandou os dados: preparar o contrato (pacote na ficha do caso).' }) : null,
      el('div', { class: 'linha', style: 'flex-wrap:wrap;gap:6px' },
        botao('Mudar fase…', { escrita: true, variante: 'contorno', icone: 'milestone', on: { click: fase } }),
        botao('Proposta…', { escrita: true, advogada: true, variante: 'contorno', icone: 'file-pen-line', on: { click: () => aprovar('proposta') } }),
        botao('Mensagem do contrato…', { escrita: true, advogada: true, variante: 'contorno', icone: 'stamp', on: { click: () => aprovar('contrato') } })));
  }
  /**
   * Apagar um contato a pedido (referencias/whatsapp.md, "Apagar um contato"): primeiro a prévia do que sai (o adv conta),
   * depois a palavra APAGAR digitada. Não há desfazer; o caso, se existe, fica com uma anotação.
   */
  async function apagarContato(c, k) {
    if (!MODO_API) return fazer(`adv whatsapp apagar --contato ${c.id} --confirmar --por "<seu nome>"`);
    let pr;
    try { pr = (await api('/api/acao', { method: 'POST', headers: { 'Content-Type': 'application/json', 'X-CSRF': SESSAO?.csrf || '', 'Idempotency-Key': chaveNova() }, body: JSON.stringify({ acao: 'contato_apagar', contato: c.id, previa: true }) })).resultado; }
    catch (e) { avisar(`Não consegui ler o contato: ${e.message}`, null, null, true); return; }
    const conf = el('input', { required: true, pattern: '[Aa][Pp][Aa][Gg][Aa][Rr]', autocomplete: 'off', placeholder: 'APAGAR', 'aria-describedby': 'apagar-ajuda' });
    const n = (x, um, varios) => `${x} ${x === 1 ? um : varios}`;
    dialogo({
      titulo: `Apagar ${semFict(c.nome) || 'o contato'}?`, perigo: true, confirmar: 'Apagar de vez',
      descricao: 'Use quando a pessoa pedir para apagar os dados dela (LGPD). Não tem desfazer.',
      campos: [
        el('ul', { class: 'peq', style: 'display:grid;gap:4px;padding-left:18px;list-style:disc' },
          el('li', { text: `${n(pr.mensagens, 'mensagem', 'mensagens')} da conversa e a ficha do atendimento` }),
          el('li', { text: `${n(pr.documentos, 'documento recebido', 'documentos recebidos')} antes de existir caso` }),
          pr.envios_pendentes ? el('li', { text: `${n(pr.envios_pendentes, 'mensagem na fila', 'mensagens na fila')} de envio (não sai mais)` }) : null,
          pr.na_fila ? el('li', { text: 'a entrada na fila de atendimento' }) : null),
        pr.caso_mantido ? el('p', { class: 'peq', 'data-estado': 'pendente', text: `O caso ${k ? semFict(k.apelido) : ''} fica: a guarda do caso é obrigação do escritório. Ele ganha uma anotação do pedido.` }) : null,
        el('p', { class: 'peq suave', text: 'Depois, apague também a conversa no aplicativo do WhatsApp do escritório: o painel não mexe no celular.' }),
        campo('Para confirmar, digite APAGAR', conf),
        el('span', { id: 'apagar-ajuda', class: 'sr', text: 'Digite a palavra APAGAR para liberar o botão.' })],
      comando: () => `adv whatsapp apagar --contato ${c.id} --confirmar --por "<seu nome>"`,
      pedido: () => ({ acao: 'contato_apagar', contato: c.id, confirmacao: conf.value }),
    });
  }
  function resumo(k) {
    const partes = [`${nomeBeneficio(k.beneficio)}, fase ${k.fase}, etapa ${nomeEtapa(k.etapa).toLowerCase()}.`];
    if (k.prazo) partes.push(`Prazo: ${k.prazo.descricao}, ${quando(k.prazo.data)}${k.prazo.conferido ? '' : ' (estimativa, conferir)'}.`);
    if (k.documentos_pendentes?.length) partes.push(`Faltam: ${k.documentos_pendentes.join('; ')}.`);
    if (k.proxima_acao?.descricao) partes.push(`Próximo passo: ${k.proxima_acao.descricao}.`);
    return partes.join(' ');
  }

  /**
   * Resumo e "O que o adv conferiu" em tópicos (pedido do dono, 03/12/2026: o parágrafo era difícil de ler). Cada tópico
   * é uma linha curta; o que tem detalhe abre (details/summary, teclado e leitor de tela de graça).
   */
  // Os abertos ficam guardados (caso + tópico): a releitura de 30 s redesenha a tela e não pode fechar o que a pessoa abriu.
  const TOPICOS_ABERTOS = new Set();
  function topico(ic, titulo, detalhes, estado, chave) {
    const itens = [].concat(detalhes || []).filter(Boolean);
    const cab = [icone(ic), el('span', { slot: 'topico-titulo', text: titulo }), itens.length ? icone('chevron-down') : null];
    if (!itens.length) return el('li', { slot: 'topico', 'data-estado': estado || null }, el('div', { slot: 'topico-linha' }, ...cab));
    const det = el('details', { open: Boolean(chave && TOPICOS_ABERTOS.has(chave)) }, el('summary', {}, ...cab), el('ul', { slot: 'topico-detalhes' }, itens.map((t) => el('li', {}, t))));
    if (chave) det.addEventListener('toggle', () => { if (det.open) TOPICOS_ABERTOS.add(chave); else TOPICOS_ABERTOS.delete(chave); });
    return el('li', { slot: 'topico', 'data-estado': estado || null }, det);
  }
  const listaDeTopicos = (topicos) => el('ul', { slot: 'topicos' }, topicos.filter(Boolean));
  /** O Resumo não repete os cartões de cima (auditoria de UX, 04/12/2026): prazo, documentos e próxima ação ficam só neles. */
  function topicosDoResumo(k, semRepetir) {
    const docs = k.documentos_pendentes || [];
    return [
      topico('briefcase', `${nomeBeneficio(k.beneficio)}, fase ${k.fase}`, [
        `Benefício: ${nomeBeneficio(k.beneficio)}.`, `Fase: ${k.fase === 'judicial' ? 'judicial (processo na Justiça)' : 'administrativa (no INSS)'}.`,
        k.contrato?.situacao ? `Contrato: ${String(k.contrato.situacao).toLowerCase()}.` : null], null, `${k.id}|beneficio`),
      topico('kanban', `Etapa: ${nomeEtapa(k.etapa)}`, k.etapa === 'encerrado' ? null : [
        `Há ${k.parado_dias || 0} dia${k.parado_dias === 1 ? '' : 's'} nesta etapa${k.meta != null ? `, meta de ${k.meta} dias` : ''}.`,
        acimaDaMeta(k) ? 'Acima da meta: vale ver o que segura o caso.' : null], acimaDaMeta(k) ? 'pendente' : null, `${k.id}|etapa`),
      k.prazo && !semRepetir ? topico('hourglass', `Prazo ${quando(k.prazo.data)}: ${k.prazo.descricao}`, [
        `Data: ${curta(k.prazo.data)}.`,
        k.prazo.conferido ? 'Conferido por uma pessoa.' : 'Estimativa do adv prazo: confira feriado local e portaria de suspensão antes de contar com esta data.'],
        k.prazo.nivel === 'urgente' ? 'urgente' : !k.prazo.conferido ? 'pendente' : null, `${k.id}|prazo`) : null,
      docs.length && !semRepetir ? topico('files', docs.length > 1 ? `Faltam ${docs.length} documentos` : 'Falta 1 documento', docs.map((d) => `${d}.`), 'pendente', `${k.id}|documentos`) : null,
      semRepetir ? null : k.proxima_acao?.descricao ? topico('clock', `Próximo passo: ${k.proxima_acao.descricao}`, [
        k.proxima_acao.data ? `Quando: ${quando(k.proxima_acao.data)} (${curta(k.proxima_acao.data)}).` : null,
        k.proxima_acao.responsavel ? `Quem: ${semFict(k.proxima_acao.responsavel)}.` : null], acaoVencida(k) ? 'urgente' : null, `${k.id}|proximo`) : topico('circle-dashed', 'Sem próximo passo definido', null, 'pendente'),
    ];
  }
  /** Erro ou aviso do adv ("rótulo: a; b; c") vira tópico com o rótulo e, ao abrir, um item por parte. */
  function topicoConferencia(texto, erro, caso) {
    const t = String(texto || '');
    const i = t.indexOf(':');
    const rotulo = i > 0 && i < 60 ? t.slice(0, i) : null;
    const partes = rotulo ? t.slice(i + 1).split(/;\s*/).map((x) => x.trim()).filter(Boolean) : [];
    const titulo = rotulo ? `${rotulo.charAt(0).toUpperCase()}${rotulo.slice(1)}${partes.length > 1 ? ` (${partes.length})` : ''}` : t;
    return topico(erro ? 'triangle-exclamation-point' : 'info', titulo, partes.length ? partes : null, erro ? 'urgente' : null, `${caso}|conferiu|${rotulo || t}`);
  }

  /**
   * Aba Arquivos (pedido do dono, 03/12/2026): o que a equipe escreveu em adv/, para ler sem sair do painel. Só leitura e
   * só a lista fechada do adv (adv caso arquivos / adv caso ler): .md, .json e .txt de adv/, adv/pecas/ e adv/contratos/;
   * nunca documentos/ (originais do cliente) nem caso.json. O arquivo aberto e o texto lido ficam guardados por caso:
   * a releitura de 30 s redesenha a aba sem fechar o que a pessoa está lendo.
   */
  const ARQ_ABERTO = new Map(); // caso → { arquivo, visao }
  const ARQ_LIDO = new Map();   // `${caso}|${arquivo}|${sha}` → resposta do servidor
  const nomeArq = (a) => a.replace(/^adv\//, '');
  function abrirArquivoDoCaso(k, arquivo) { ARQ_ABERTO.set(k.id, { arquivo, visao: 'legivel' }); ir(`casos/${encodeURIComponent(k.id)}/arquivos`); if (rota()[2] === 'arquivos') conteudo(rota()); }
  function arquivosDoCaso(k, x) {
    if (!MODO_API) return vazio('No protótipo não há arquivos.', null, 'no servidor, o que a equipe escreveu em adv/ do caso (triagem, cálculo, estratégia, pesquisa, peças, revisão…), para ler sem sair do painel.');
    const aberto = ARQ_ABERTO.get(k.id);
    if (aberto) return leitorDeArquivo(k, x, aberto);
    const grupos = x?.arquivos || [];
    if (!grupos.length) return vazio('Nenhum arquivo de trabalho ainda.', pedirALia(`O que a equipe já produziu no caso ${k.id} e o que falta?`, botao('Pedir à equipe…', { variante: 'contorno', icone: 'users', on: { click: () => pedirEquipe(k, 'caso-completo') } })),
      'o que a equipe escreve em adv/ do caso: triagem, cálculo, estratégia, pesquisa, peças, revisão. Os documentos do cliente ficam na aba Documentos.');
    return el('div', { slot: 'arquivos-caso' },
      el('p', { class: 'peq suave', text: 'O que a equipe escreveu em adv/ deste caso, pela frente que produz cada arquivo. Só leitura: para mudar, peça à equipe. Os documentos do cliente ficam na aba Documentos.' }),
      grupos.map((g) => el('section', { slot: 'arquivos-grupo', 'aria-label': g.grupo },
        el('h3', { text: g.grupo }),
        el('ul', {}, g.arquivos.map((a) => el('li', {},
          el('button', { type: 'button', slot: 'arquivo-linha', on: { click: () => abrirArquivoDoCaso(k, a.arquivo) } },
            icone(iconeArq(a.arquivo)),
            el('span', { slot: 'arquivo-nome' }, el('span', { class: 'mono', text: nomeArq(a.arquivo) }),
              el('span', { class: 'peq suave', text: [a.agentes.length ? a.agentes.map(NOME_AGENTE_ARQ).join(', ') : null, quandoArq(a.alterado_em), tamanhoArq(a.bytes)].filter(Boolean).join(' · ') })),
            a.aprovado ? selo('Aprovado', 'assinado', 'stamp') : null,
            icone('chevron-right')))))))); 
  }
  function leitorDeArquivo(k, x, aberto) {
    const meta = (x?.arquivos || []).flatMap((g) => g.arquivos).find((a) => a.arquivo === aberto.arquivo);
    const voltar = botao('Arquivos', { variante: 'fantasma', icone: 'arrow-left', on: { click: () => { ARQ_ABERTO.delete(k.id); conteudo(rota()); } } });
    if (!meta) { ARQ_ABERTO.delete(k.id); return el('div', { slot: 'arquivo-leitor' }, voltar, vazio('Este arquivo não está mais no caso.')); }
    const chave = `${k.id}|${meta.arquivo}|${meta.sha256}`;
    const lido = ARQ_LIDO.get(chave);
    if (!lido) carregar(`arquivo:${chave}`, `/api/caso/arquivo?caso=${encodeURIComponent(k.id)}&arquivo=${encodeURIComponent(meta.arquivo)}`, (r) => { ARQ_LIDO.set(chave, r); });
    const ehJson = meta.arquivo.endsWith('.json');
    const trocaVisao = ehJson && lido?.dados != null ? el('div', { slot: 'toggle-group', role: 'group', 'aria-label': 'Como mostrar' },
      [['legivel', 'Legível'], ['original', 'Original']].map(([v, t]) => el('button', { type: 'button', 'aria-pressed': String((aberto.visao || 'legivel') === v), on: { click: () => { aberto.visao = v; conteudo(rota()); } } }, t))) : null;
    const corpo = !lido ? esqueleto('Lendo o arquivo…', 8)
      : ehJson && lido.dados != null && aberto.visao !== 'original' ? el('div', { slot: 'arquivo-json' }, jsonLegivel(lido.dados, 0))
        : meta.arquivo.endsWith('.md') ? markdownLia(lido.texto) : el('pre', { slot: 'arquivo-texto' }, lido.texto);
    return el('div', { slot: 'arquivo-leitor' },
      el('div', { slot: 'arquivo-barra' }, voltar,
        el('div', { slot: 'arquivo-titulo' }, icone(iconeArq(meta.arquivo)), el('strong', { class: 'mono', text: nomeArq(meta.arquivo) }), meta.aprovado ? selo(`Aprovado · ${meta.aprovado.tipo}`, 'assinado', 'stamp') : null),
        el('div', { class: 'linha' }, trocaVisao, lido && meta.arquivo.endsWith('.md') ? botao('Imprimir', { variante: 'fantasma', icone: 'printer', on: { click: () => imprimirFolha(markdownLia(lido.texto), { timbrado: /^adv\/(pecas|contratos)\//.test(meta.arquivo), titulo: nomeArq(meta.arquivo).replace(/\.md$/, '') }) } }) : null, lido ? botao('Copiar', { variante: 'fantasma', icone: 'copy', on: { click: () => copiar(lido.texto, 'Texto copiado.') } }) : null)),
      el('p', { class: 'peq suave', slot: 'arquivo-meta', title: `Impressão digital (SHA-256): ${meta.sha256}` }, [meta.agentes.length ? `Frente ${(x.arquivos.find((g) => g.arquivos.includes(meta)) || {}).grupo} · ${meta.agentes.map(NOME_AGENTE_ARQ).join(', ')}` : null,
        `alterado ${quandoArq(meta.alterado_em)}`, tamanhoArq(meta.bytes),
        meta.aprovado ? `aprovado por ${semFict(meta.aprovado.por)}${meta.aprovado.em ? ` em ${dataBR(String(meta.aprovado.em).slice(0, 10))}` : ''}` : 'não aprovado (ou mudou depois da aprovação)'].filter(Boolean).join(' · ')),
      lido?.cortado ? el('p', { slot: 'settings-nota' }, icone('scissors'), 'O arquivo passa de 512 KB: aqui aparece só o começo. O inteiro está na pasta do caso.') : null,
      el('div', { slot: 'arquivo-conteudo' }, corpo));
  }
  function valorJson(v) {
    if (v == null || v === '') return el('span', { class: 'suave', text: '—' });
    if (typeof v === 'boolean') return document.createTextNode(v ? 'Sim' : 'Não');
    if (typeof v === 'number') return document.createTextNode(Number.isInteger(v) ? v.toLocaleString('pt-BR') : v.toLocaleString('pt-BR', { maximumFractionDigits: 4 }));
    const t = String(v);
    return document.createTextNode(/^\d{4}-\d{2}-\d{2}$/.test(t) ? t.split('-').reverse().join('/') : t);
  }
  function jsonLegivel(v, nivel) {
    if (v == null || typeof v !== 'object') return el('span', {}, valorJson(v));
    if (nivel > 5) return el('code', { text: JSON.stringify(v).slice(0, 300) });
    if (Array.isArray(v)) {
      if (!v.length) return el('span', { class: 'suave', text: 'nenhum' });
      const registros = v.every((x) => x && typeof x === 'object' && !Array.isArray(x));
      if (registros) {
        const cols = [...new Set(v.flatMap((x) => Object.keys(x)))].slice(0, 10);
        const simples = cols.every((c) => v.every((x) => x[c] == null || typeof x[c] !== 'object'));
        if (simples) return el('div', { slot: 'record-table-frame' }, el('table', { slot: 'record-table' },
          el('thead', {}, el('tr', {}, cols.map((c) => el('th', { scope: 'col', text: rotuloJson(c) })))),
          el('tbody', {}, v.slice(0, 300).map((x) => el('tr', {}, cols.map((c) => el('td', {}, valorJson(x[c]))))))),
          v.length > 300 ? el('p', { class: 'peq suave', text: `Mostrando 300 de ${v.length}. Use Original para ver tudo.` }) : null);
        return el('ol', { slot: 'json-lista' }, v.slice(0, 100).map((x) => el('li', {}, jsonLegivel(x, nivel + 1))));
      }
      return el('ul', { slot: 'json-lista' }, v.slice(0, 300).map((x) => el('li', {}, jsonLegivel(x, nivel + 1))));
    }
    return el('dl', { slot: 'json-campos' }, Object.entries(v).flatMap(([c, x]) => {
      const composto = x && typeof x === 'object' && (Array.isArray(x) ? x.length : Object.keys(x).length);
      return [el('dt', { text: rotuloJson(c) }), el('dd', {}, composto && nivel >= 1 ? el('details', {}, el('summary', { text: Array.isArray(x) ? `${x.length} ${x.length === 1 ? 'item' : 'itens'}` : `${Object.keys(x).length} campos` }), jsonLegivel(x, nivel + 1)) : jsonLegivel(x, nivel + 1))];
    }));
  }

  // ---------- T3: caso ----------
  /**
   * Caso aberto em painel lateral (880 px, como o card aberto do LíderHub): a tela de onde veio fica visível e inerte atrás.
   * À esquerda as abas; à direita a coluna de campos (rótulo com ícone + valor). Esc ou [x] voltam para a tela de trás.
   */
  /**
   * Anterior e próximo na gaveta do caso (LíderHub: olhar vários seguidos sem voltar à lista). Anda na ordem da Lista
   * que está por trás, com os filtros e a ordenação dela; abre na mesma aba. Teclas J (próximo) e K (anterior).
   */
  function navegarNaGaveta(k, aba) {
    const seq = E.sequenciaCasos || [];
    const i = seq.indexOf(k.id);
    if (i < 0 || seq.length < 2) return null;
    const ir2 = (d) => { const id = seq[i + d]; if (id) ir(`casos/${encodeURIComponent(id)}/${aba}`); };
    return el('div', { slot: 'gaveta-navegar', role: 'group', 'aria-label': 'Outros casos da lista' },
      botao('Caso anterior (K)', { variante: 'fantasma', soIcone: true, icone: 'chevron-up', disabled: i === 0, on: { click: () => ir2(-1) } }),
      el('span', { class: 'peq suave', 'aria-live': 'polite', text: `${i + 1} de ${seq.length}` }),
      botao('Próximo caso (J)', { variante: 'fantasma', soIcone: true, icone: 'chevron-down', disabled: i === seq.length - 1, on: { click: () => ir2(1) } }));
  }
  document.addEventListener('keydown', (e) => {
    if (e.altKey || e.ctrlKey || e.metaKey || !['j', 'k'].includes(e.key.toLowerCase())) return;
    if (e.target.closest?.('input, textarea, select, [contenteditable="true"]') || document.querySelector('[data-slot="menu-popover"]:popover-open')) return;
    const folha = document.querySelector('dialog[data-slot="sheet"][data-caso]');
    const b = folha?.querySelector(`[data-slot="gaveta-navegar"] button[aria-label^="${e.key.toLowerCase() === 'j' ? 'Próximo' : 'Caso anterior'}"]`);
    if (b && !b.disabled) { e.preventDefault(); b.click(); }
  });
  function telaCaso(k, aba) {
    if (!ABAS_CASO.some(([a]) => a === aba)) aba = 'resumo';
    const etapas = Object.keys(N.ETAPAS);
    const pos = etapas.indexOf(k.etapa);
    const ct = D.contatos.find((c) => c.caso === k.id);
    const fechar = () => ir((fundo()).map(encodeURIComponent).join('/'));
    const titulo = el('h2', { id: 'folha-t', tabindex: '-1' }, ...fict(k.apelido));
    const cab = el('header', { slot: 'sheet-cabecalho' },
      avatar(k.apelido, { g: true }),
      el('div', { slot: 'sheet-titulo' },
        el('div', { slot: 'sheet-selos', style: 'display:flex;gap:6px;flex-wrap:wrap' },
          selo(nomeEtapa(k.etapa), N.PORTOES[k.etapa] ? 'pendente' : null, N.PORTOES[k.etapa] ? 'stamp' : 'kanban'),
          estadoCaso(k) === 'urgente' ? selo('Urgente', 'urgente', 'triangle-exclamation-point') : null,
          k.assinatura === 'assinado' ? selo('Contrato assinado', 'assinado', 'signature') : null,
          k.assumido ? comDica(selo(`Com ${semFict(k.assumido.por) || 'a advogada'}`, 'pendente', 'hand'), 'A advogada assumiu esta etapa no portão: a automação não mexe nela até a próxima decisão.') : null,
          k.desfecho ? selo(N.DESFECHOS?.[k.desfecho.resultado]?.nome || k.desfecho.resultado, { favoravel: 'assinado', desfavoravel: 'urgente', parcial: 'novo' }[tipoDesfecho(k)] || null, 'scale') : null),
        titulo,
        el('div', { class: 'peq suave', text: `${nomeBeneficio(k.beneficio)} · ${k.fase === 'judicial' ? 'judicial' : 'administrativa'} · ${k.id}` })),
      navegarNaGaveta(k, aba),
      botaoAmpliar(),
      botao('Fechar', { variante: 'fantasma', soIcone: true, icone: 'x', on: { click: fechar } }));
    const regua = el('ol', { slot: 'stage-ruler', tabindex: '0', 'aria-label': `Etapa ${pos + 1} de ${etapas.length}: ${nomeEtapa(k.etapa)}` }, etapas.map((e, i) =>
      el('li', { slot: 'stage-step', title: nomeEtapa(e), 'data-passo': i < pos ? 'feito' : i === pos ? 'atual' : 'futuro', 'aria-current': i === pos ? 'step' : null },
        el('i', { 'aria-hidden': 'true' }), el('span', {}, N.PORTOES[e] ? icone('stamp') : null, nomeEtapa(e), N.PORTOES[e] ? el('span', { class: 'sr', text: ` (${N.PORTOES[e].nome})` }) : null))));
    // A etapa atual sempre à vista (auditoria de UX, 05/12/2026): no celular, a régua rola até ela.
    requestAnimationFrame(() => { const a = regua.querySelector('[aria-current]'); if (a && regua.scrollWidth > regua.clientWidth) regua.scrollLeft = a.offsetLeft - (regua.clientWidth - a.offsetWidth) / 2; });
    // Contadores nas abas (LíderHub: "Histórico N"): o que pede atenção em cada parte.
    const x = k.detalhe;
    const n = {
      documentos: (x ? x.documentos.faltam.length + x.documentos.a_organizar.length : (k.documentos_pendentes?.length || 0) + (k.documento_novo || 0)) || null,
      prazos: (x ? x.prazos.filter((p) => !p.cumprido).length + x.agenda.filter((e) => !e.realizado).length : Number(Boolean(k.prazo)) + Number(Boolean(k.agenda))) || null,
      contrato: pendentes().some((a) => a.caso === k.id && a.tipo === 'contrato') ? 1 : null,
      linha: x ? (x.historico.length + x.anotacoes.length) || null : null,
    };
    const abaBotao = ([a, t]) => el('button', { type: 'button', role: 'tab', 'aria-selected': String(a === aba), id: `aba-${a}`, 'aria-controls': 'painel-aba', on: { click: () => ir(`casos/${encodeURIComponent(k.id)}/${a}`) } }, t, n[a] ? el('span', {}, ' ', contagem(n[a], a === 'contrato' ? 'pendente' : null)) : null);
    // 05/12/2026 (pedido do dono): todas as abas numa faixa só, com rolagem horizontal, no lugar do menu "Mais".
    // A aba aberta é centralizada; a sombra de cada lado aparece só quando há aba escondida daquele lado; a roda do
    // mouse rola a faixa para o lado; as setas do teclado andam entre as abas.
    const abas = el('div', { slot: 'tabs', role: 'tablist', 'aria-label': 'Partes do caso', 'data-rola': '' }, ABAS_CASO.map(abaBotao));
    const sombras = () => { abas.toggleAttribute('data-mais-esq', abas.scrollLeft > 2); abas.toggleAttribute('data-mais-dir', abas.scrollLeft + abas.clientWidth < abas.scrollWidth - 2); };
    abas.addEventListener('scroll', sombras, { passive: true });
    abas.addEventListener('wheel', (e) => { if (Math.abs(e.deltaY) > Math.abs(e.deltaX) && abas.scrollWidth > abas.clientWidth) { e.preventDefault(); abas.scrollLeft += e.deltaY; } }, { passive: false });
    abas.addEventListener('keydown', (e) => {
      if (!['ArrowLeft', 'ArrowRight', 'Home', 'End'].includes(e.key)) return;
      const bs = [...abas.querySelectorAll('[role="tab"]')]; const i0 = bs.indexOf(document.activeElement); if (i0 < 0) return;
      const i1 = e.key === 'Home' ? 0 : e.key === 'End' ? bs.length - 1 : (i0 + (e.key === 'ArrowRight' ? 1 : -1) + bs.length) % bs.length;
      e.preventDefault(); bs[i1].focus(); bs[i1].scrollIntoView({ block: 'nearest', inline: 'nearest' });
    });
    requestAnimationFrame(() => { const a = abas.querySelector('[aria-selected="true"]'); if (a && abas.scrollWidth > abas.clientWidth) abas.scrollLeft = a.offsetLeft - (abas.clientWidth - a.offsetWidth) / 2; sombras(); });
    if (MODO_API && !k.detalhe) carregar(`caso:${k.id}`, `/api/caso?id=${encodeURIComponent(k.id)}`, (r) => { k.detalhe = r; });
    const corpo = aba !== 'resumo' && MODO_API && !k.detalhe ? el('div', { style: 'padding:16px' }, esqueleto('Lendo o caso…', 6))
      : MODO_API && aba !== 'resumo' ? { documentos: documentosReais, prazos: prazosReais, contrato: contratoDoCaso, decisoes: decisoesReais, equipe: equipeDoCaso, arquivos: arquivosDoCaso, linha: linhaReal }[aba](k, k.detalhe)
        : { resumo: casoResumo, documentos: casoDocumentos, prazos: casoPrazos, contrato: (x) => contratoDoCaso(x, null), decisoes: casoDecisoes, equipe: (x) => equipeDoCaso(x, null), arquivos: (x) => arquivosDoCaso(x, null), linha: casoLinha }[aba](k);
    const d = el('dialog', { slot: 'sheet', 'aria-labelledby': 'folha-t', 'data-caso': k.id },
      cab, regua,
      el('div', { slot: 'sheet-corpo' },
        el('div', { slot: 'sheet-principal' }, abas, el('div', { role: 'tabpanel', id: 'painel-aba', 'aria-labelledby': `aba-${aba}` }, corpo)),
        aba === 'contrato' ? camposDoContrato(k) : camposDoCaso(k, ct, aba)));
    d.addEventListener('cancel', (e) => { e.preventDefault(); fechar(); });
    d._foco = titulo;
    return d;
  }
  /**
   * Pedir à equipe (item 101 B): o pedido fica no caso até rodar ([Rodar agora] com o executor ligado, ou colado no
   * Claude Code). Quem pede escolhe a equipe inteira (um método, coordenado) ou um especialista só.
   */
  function pedirEquipe(k, metodoPadrao, agentePadrao, { modo: modoInicial = 'equipe', texto: textoInicial = '' } = {}) {
    let modo = modoInicial;
    const selMetodo = el('select', { slot: 'select', style: 'width:100%;max-width:none' }, METODOS_EQUIPE.map(([m, t]) => el('option', { value: m, text: `${t} · /adv:${m}`, selected: m === metodoPadrao })));
    const selAgente = el('select', { slot: 'select', style: 'width:100%;max-width:none' }, AGENTES_EQUIPE.map(([a, t, o]) => el('option', { value: a, text: `${t}: ${o}`, selected: a === agentePadrao })));
    const texto = el('textarea', { rows: 3, maxlength: 400, placeholder: 'O que precisa ser feito (ex.: refazer o cálculo com a DER de hoje)' });
    texto.value = String(textoInicial).slice(0, 400);
    const extra = () => (texto.value.trim() ? ` — ${texto.value.trim().replace(/\s+/g, ' ')}` : '');
    const montar = () => (modo === 'equipe' ? `/adv:${selMetodo.value} caso ${k.id}${extra()}` : `ADV, chame só o especialista adv:${selAgente.value} no caso ${k.id}${extra()}`);
    const cmd = el('code', { slot: 'comando-montado', text: montar() });
    const campoMetodo = campo('Método', selMetodo);
    const campoAgente = campo('Especialista', selAgente);
    const ajuda = el('p', { class: 'peq suave' });
    const grupo = el('div', { slot: 'toggle-group', role: 'group', 'aria-label': 'Quem faz' });
    const desenhar = () => {
      grupo.replaceChildren(...[['equipe', 'A equipe', 'users'], ['agente', 'Um especialista', 'user']].map(([v, t, ic]) =>
        el('button', { type: 'button', 'aria-pressed': String(modo === v), on: { click: () => { modo = v; desenhar(); } } }, icone(ic), t)));
      campoMetodo.hidden = modo !== 'equipe'; campoAgente.hidden = modo === 'equipe';
      ajuda.textContent = modo === 'equipe' ? 'O coordenador segue o método e chama os especialistas que ele indica, com revisão. Sugerido: o da etapa.'
        : 'Só esse especialista trabalha, sem chamar os outros. Mais rápido e mais barato; a revisão fica para quando você pedir.';
      cmd.textContent = montar();
    };
    selMetodo.addEventListener('change', desenhar); selAgente.addEventListener('change', desenhar); texto.addEventListener('input', () => { cmd.textContent = montar(); });
    desenhar();
    dialogo({
      titulo: 'Pedir à equipe',
      descricao: `${EXECUTOR?.ligado ? 'O pedido fica na fila do caso; na aba Equipe, a advogada manda rodar agora (Claude CLI no computador do escritório) ou alguém cola no Claude Code.' : 'O pedido fica na fila do caso, e alguém cola no Claude Code para rodar.'}`,
      campos: [fichasDeCasos([k]), el('div', { style: 'display:grid;gap:6px' }, el('span', { style: 'font-weight:500', text: 'Quem faz' }), grupo, ajuda), campoMetodo, campoAgente, campo('Pedido (opcional)', texto),
        el('div', { style: 'display:grid;gap:6px' }, el('span', { style: 'font-weight:500', text: 'Ou cole agora no Claude Code' }),
          el('div', { style: 'display:flex;gap:6px;align-items:center' }, cmd, botao('Copiar', { icone: 'copy', on: { click: () => copiar(montar(), 'Pedido copiado.') } })))],
      confirmar: 'Pôr na fila',
      comando: () => `adv caso pedir --caso casos/${k.id} ${modo === 'equipe' ? `--metodo ${selMetodo.value}` : `--agente ${selAgente.value}`}${texto.value.trim() ? ` --texto "${texto.value.trim()}"` : ''} --por "${D.usuario?.nome || ''}"`,
      pedido: () => ({ acao: 'pedido', caso: k.id, ...(modo === 'equipe' ? { metodo: selMetodo.value } : { agente: selAgente.value }), texto: texto.value.trim() }),
    });
  }
  const nomePedido = (p) => `${p.pessoa ? `Para ${semFict(p.pessoa)}` : p.agente ? `Especialista: ${NOMES_ESPECIALISTA[p.agente] || p.agente}` : NOMES_METODO[p.metodo] || p.metodo}${ORIGEM_PEDIDO[p.origem] ? ` (${ORIGEM_PEDIDO[p.origem]})` : ''}`;
  function fecharPedido(k, p, estado) {
    fazer(`adv caso pedido --caso casos/${k.id || k} --id ${p.id} --${estado === 'feito' ? 'feito' : 'cancelar'} --por "${D.usuario?.nome || ''}"`, { acao: 'pedido_fechar', caso: k.id || k, id: p.id, estado })
      .then(() => { if (k.detalhe) k.detalhe = null; }).catch(() => {});
  }
  const comDica = (no, texto) => el('span', { class: 'com-dica' }, no, dica(texto));
  const seloExec0 = (x, explicar = false) => { const [t, e, i] = EST_EXEC[x.estado] || [x.estado, null, null]; return explicar && DICA_EXEC[x.estado] ? comDica(selo(t, e, i), DICA_EXEC[x.estado]) : selo(t, e, i); };
  // Lote C: a execução automática leva o selo "Automática" ao lado do estado.
  const seloExec = (x, explicar = false) => (x.automatico ? el('span', { class: 'linha', style: 'gap:6px' }, seloExec0(x, explicar), comDica(selo('Automática', null, 'bot'), 'Rodou sozinha, pelas automações (Gestão › Automações). Conta no teto de gasto do dia.')) : seloExec0(x, explicar));
  // Item 170: o que roda no modelo maior (opus) gasta mais por pedido.
  const SELO_CREDITOS = () => comDica(selo('Usa mais créditos', 'pendente', 'coins'), 'Roda no modelo maior (opus), o de julgamento jurídico: custa mais por pedido. O limite de gasto por pedido vale do mesmo jeito.');
  const usaOpus = (agente) => EXECUTOR?.modelos?.[String(agente || '').replace(/^adv:/, '')] === 'opus';
  function botaoRodar(k, p) {
    if (p.pessoa) return null;   // pedido para uma pessoa: ela faz e fecha
    if (!MODO_API) return botao('Rodar agora', { icone: 'play', on: { click: () => avisar('Protótipo: nada roda. No servidor ligado com --executor, a advogada manda rodar e isto acontece no computador do escritório:', `claude -p "ADV, pedido do painel web … ${p.agente ? `só o especialista adv:${p.agente}` : `método ${p.metodo}`} no caso casos/${k.id}" --plugin-dir <plugin> --permission-mode dontAsk --max-budget-usd 5`) } });
    const motivo = !EXECUTOR?.ligado ? 'A equipe de IA está desligada: o painel foi ligado sem ela. Quem cuida do computador do escritório liga de novo com a equipe de IA.' : SESSAO?.papel !== 'advogada' ? 'Só a advogada manda a equipe rodar.' : '';
    const ocupada = (k.execucoes || []).some((x) => x.pedido === p.id && ['na_fila', 'rodando'].includes(x.estado));
    return el('button', { slot: 'button', type: 'button', 'data-variante': 'primario', disabled: Boolean(motivo) || ocupada, title: motivo || (ocupada ? 'Já está rodando' : `Roda agora, até ${usd(EXECUTOR.orcamento_usd)} e ${EXECUTOR.tempo_maximo_min} min`),
      on: { click: () => rodarPedido(k, p) } }, icone('play'), ocupada ? 'Rodando…' : 'Rodar agora');
  }
  /** Botão de rodar com o selo de custo quando o especialista do pedido roda em opus (item 170). */
  const botaoRodarComCusto = (k, p) => (usaOpus(p.agente) ? el('span', { class: 'linha', style: 'gap:6px' }, botaoRodar(k, p), SELO_CREDITOS()) : botaoRodar(k, p));
  function rodarPedido(k, p) {
    const nota = el('p', { class: 'suave', text: `Roda no computador do escritório com o Claude CLI e o plugin ADV, um pedido por vez. Limites: ${usd(EXECUTOR.orcamento_usd)} e ${EXECUTOR.tempo_maximo_min} minutos. A equipe lê o escritório, grava só na pasta do caso e usa o adv; não protocola, não envia mensagem e não aprova portão.` });
    const d = el('dialog', { slot: 'dialog', 'aria-labelledby': 'rodar-t' },
      el('div', { slot: 'dialog-corpo' }, el('h2', { id: 'rodar-t', text: `Rodar: ${nomePedido(p)}` }), fichasDeCasos([k]), p.texto ? el('p', { text: p.texto }) : null, nota),
      el('div', { slot: 'dialog-pe' },
        el('button', { slot: 'button', type: 'button', 'data-variante': 'contorno', on: { click: () => d.close() } }, 'Cancelar'),
        el('button', { slot: 'button', type: 'button', 'data-variante': 'primario', on: { click: async (e) => {
          e.currentTarget.disabled = true;
          try {
            const r = await api('/api/executar', { method: 'POST', headers: { 'Content-Type': 'application/json', 'X-CSRF': SESSAO?.csrf || '' }, body: JSON.stringify({ caso: k.id, pedido: p.id }) });
            d.close();
            k.execucoes = [r.execucao, ...(k.execucoes || [])];
            andamento(r.execucao.id);
          } catch (err) { d.close(); avisar(`Não rodou: ${err.message}`, null, null, true); }
        } } }, icone('play'), 'Rodar agora')));
    d.addEventListener('close', () => d.remove());
    document.body.append(d); d.showModal();
  }
  /** Andamento de uma execução: estado, custo e a lista do que a equipe fez; relê enquanto roda. */
  function andamento(id) {
    let x = null;
    const lista = el('ol', { slot: 'exec-log', 'aria-live': 'polite' });
    const topo = el('div', { slot: 'exec-topo' });
    // Item 180 (LíderHub: passo a passo em grupos com título-resumo): Recebeu · Leu · Fez · Terminou, com "N falhou".
    const grupos = el('ol', { slot: 'exec-grupos', 'aria-label': 'Resumo do passo a passo' });
    const todos = [];
    const LEITURA = ['Read', 'Grep', 'Glob', 'WebFetch', 'WebSearch'];
    const resumirGrupos = (r) => {
      const f = todos.filter((e) => e.tipo === 'ferramenta');
      const leu = f.filter((e) => LEITURA.includes(e.nome)).length; const fez = f.length - leu; const falhou = todos.filter((e) => e.tipo === 'recusa').length;
      const fim = todos.find((e) => e.tipo === 'fim');
      const passo = (ic, t, sub, feito, est) => el('li', { 'data-feito': feito ? '' : null, 'data-estado': est || null }, icone(ic), el('div', {}, el('strong', { text: t }), el('div', { class: 'peq suave', text: sub })));
      grupos.replaceChildren(
        passo('inbox', 'Recebeu', todos.some((e) => e.tipo === 'inicio') ? 'o pedido e as regras da execução' : 'esperando a vez', todos.some((e) => e.tipo === 'inicio')),
        passo('search', 'Leu', leu ? `${leu} leitura${leu > 1 ? 's' : ''} (caso, referências, documentos)` : 'nada ainda', leu > 0),
        passo('pencil', 'Fez', fez || falhou ? `${fez} ação${fez === 1 ? '' : 'ões'} (gravar, adv, especialistas)${falhou ? ` · ${falhou} falhou` : ''}` : 'nada ainda', fez > 0, falhou ? 'pendente' : null),
        passo(fim ? (fim.ok ? 'circle-check' : 'circle-x') : 'circle-dashed', 'Terminou', fim ? `${fim.ok ? 'concluída' : 'parou'}${fim.turnos ? ` em ${fim.turnos} passos` : ''}${fim.custo_usd ? ` · ${usd(fim.custo_usd)}` : ''}` : (r && ['na_fila', 'rodando'].includes(r.estado) ? 'ainda não' : EST_EXEC[r?.estado]?.[0] || '—'), Boolean(fim), fim && !fim.ok ? 'urgente' : null));
    };
    const resumo = el('div', { slot: 'exec-resumo' });
    const btCancelar = el('button', { slot: 'button', type: 'button', 'data-variante': 'perigo', hidden: true, on: { click: async () => {
      btCancelar.disabled = true;
      try { await api('/api/executar/cancelar', { method: 'POST', headers: { 'Content-Type': 'application/json', 'X-CSRF': SESSAO?.csrf || '' }, body: JSON.stringify({ id }) }); } catch (err) { avisar(`Não cancelou: ${err.message}`, null, null, true); }
    } } }, 'Parar');
    const d = el('dialog', { slot: 'dialog', 'data-largo': true, 'aria-labelledby': 'exec-t' },
      el('div', { slot: 'dialog-corpo' }, el('h2', { id: 'exec-t', text: 'Andamento da equipe' }), topo, grupos, resumo,
        el('details', { slot: 'exec-detalhe', open: true }, el('summary', { class: 'peq' }, 'Cada passo, na ordem'), lista)),
      el('div', { slot: 'dialog-pe' }, btCancelar, el('button', { slot: 'button', type: 'button', 'data-variante': 'contorno', on: { click: () => d.close() } }, 'Fechar')));
    const linha = (ev) => {
      const hora = new Date(ev.em).toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit', second: '2-digit' });
      const [ic, txt] = ev.tipo === 'inicio' ? ['play', `Começou${ev.modelo ? ` (${ev.modelo})` : ''}`]
        : ev.tipo === 'ferramenta' ? [ev.nome === 'Agent' || ev.nome === 'Task' ? 'users' : ev.nome === 'Bash' ? 'square-terminal' : ['Write', 'Edit'].includes(ev.nome) ? 'pencil' : 'search', `${ev.nome}${ev.resumo ? `: ${ev.resumo}` : ''}`]
          : ev.tipo === 'recusa' ? ['circle-x', `Recusado: ${ev.texto}`]
            : ev.tipo === 'fim' ? [ev.ok ? 'circle-check' : 'circle-x', `Terminou${ev.turnos ? ` em ${ev.turnos} passos` : ''}${ev.custo_usd ? ` · ${usd(ev.custo_usd)}` : ''}`]
              : ['message-square-text', ev.texto];
      return el('li', { 'data-tipo': ev.tipo, 'data-sub': ev.sub || null }, el('span', { class: 'mono suave', text: hora }), icone(ic), el('span', { text: txt }));
    };
    let timer = null;
    let terminou = null;
    const ler = async () => {
      try {
        const r = await api(`/api/execucao?id=${encodeURIComponent(id)}&desde=${x ? x.total : 0}`);
        lista.append(...r.eventos.map(linha));
        todos.push(...r.eventos); resumirGrupos(r);
        x = { ...r, total: (x ? x.total : 0) + r.eventos.length };
        topo.replaceChildren(seloExec(r, true), el('span', { class: 'peq suave', text: `${nomePedido(r)} · ${semFict(caso(r.caso)?.apelido || r.caso)} · pedido por ${semFict(r.por)}${r.custo_usd != null ? ` · ${usd(r.custo_usd)}` : ''}` }));
        resumo.replaceChildren(...(r.erro ? [el('p', { 'data-estado': 'urgente', text: r.erro })] : []), ...(r.estado === 'concluida' && r.resumo ? [el('div', { slot: 'exec-final' }, el('strong', { text: 'Resumo da equipe' }), el('p', { text: r.resumo }))] : []));
        btCancelar.hidden = !(['na_fila', 'rodando'].includes(r.estado) && SESSAO?.papel === 'advogada');
        lista.lastElementChild?.scrollIntoView({ block: 'nearest' });
        if (['na_fila', 'rodando'].includes(r.estado) && d.open) timer = setTimeout(ler, 1500);
        else terminou = r.caso;
      } catch (err) { lista.append(el('li', { 'data-tipo': 'recusa' }, icone('circle-x'), el('span', { text: `Não consegui ler o andamento: ${err.message}` }))); }
    };
    // Ao fechar: relê o caso e o painel (no meio, o redesenho cobriria o diálogo).
    d.addEventListener('close', () => {
      clearTimeout(timer); d.remove();
      const k = caso(x?.caso || terminou || '');
      if (k) { k.execucoes = undefined; k.detalhe = null; }
      atualizar(true);
    });
    document.body.append(d); d.showModal();
    ler();
  }
  /** Execuções deste caso (as 20 últimas), com o estado e o atalho para o andamento. */
  function blocoExecucoes(k) {
    if (!MODO_API) return null;
    if (k.execucoes === undefined) { carregar(`execucoes:${k.id}`, `/api/execucoes?caso=${encodeURIComponent(k.id)}`, (r) => { k.execucoes = r.execucoes; }); return null; }
    if (!k.execucoes.length) return null;
    const dt = (iso) => new Date(iso).toLocaleString('pt-BR', { day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' });
    return el('section', { slot: 'equipe-pedidos', 'aria-label': 'Execuções da equipe' }, el('h3', { text: 'Execuções da equipe' }),
      el('ul', {}, k.execucoes.map((x) => el('li', {}, seloExec(x, true),
        el('div', {}, el('strong', { text: nomePedido(x) }),
          el('div', { class: 'peq suave', text: `${semFict(x.por)} · ${dt(x.criada_em)}${x.custo_usd != null ? ` · ${usd(x.custo_usd)}` : ''}${x.erro ? ` · ${x.erro}` : ''}` })),
        botao('Ver andamento', { variante: 'fantasma', icone: 'list', on: { click: () => andamento(x.id) } })))));
  }
  /** Aba Equipe do caso: por frente, quem trabalha, o que já entregou e quando, as chamadas e o veredito da revisão. */
  function equipeDoCaso(k, x) {
    const eq = x?.equipe;
    const topo = el('div', { slot: 'equipe-topo' },
      el('div', {}, el('strong', { text: 'Equipe do ADV neste caso' }), el('div', { class: 'peq suave', text: EXECUTOR?.ligado ? 'Quem trabalha em cada frente e o que já entregou. Um pedido na fila roda aqui com [Rodar agora] (só a advogada), pelo Claude CLI do escritório.' : 'Quem trabalha em cada frente e o que já entregou. Os agentes rodam no Claude Code; o painel mostra e monta o pedido.' })),
      botao('Pedir à equipe…', { variante: 'primario', icone: 'sparkles', on: { click: () => pedirEquipe(k, eq?.metodo || 'caso-completo', eq?.frentes?.find((f) => f.situacao === 'agora')?.agentes[0]) } }));
    if (!eq) return el('div', { slot: 'equipe' }, topo, vazio(MODO_API ? 'Sem dados da equipe para este caso.' : 'No protótipo a aba mostra só o pedido; no servidor vêm as entregas e as chamadas do caso.'));
    const dt = (iso) => (iso ? new Date(iso).toLocaleDateString('pt-BR', { day: '2-digit', month: '2-digit' }) : '');
    const rev = eq.revisao?.veredito ? el('div', { slot: 'equipe-revisao', 'data-estado': eq.revisao.veredito === 'APROVADO' ? 'assinado' : 'urgente' }, icone(eq.revisao.veredito === 'APROVADO' ? 'circle-check' : 'circle-x'),
      el('div', {}, el('strong', { text: `Revisor: ${eq.revisao.veredito}` }),
        Object.keys(eq.revisao.correcoes_por_agente).length ? el('div', { class: 'peq', text: `Correções: ${Object.entries(eq.revisao.correcoes_por_agente).map(([a, n]) => `${a === 'nao_informado' ? 'sem agente' : nomeAgente(a)} ${n}`).join(' · ')}` }) : null)) : null;
    const SIT = { agora: ['Agora', 'pendente'], passou: ['Feita', 'assinado'], adiante: ['Adiante', null] };
    const frentes = eq.frentes.map((f) => {
      const feitas = f.entregas.filter((e) => e.existe).length;
      const [rot, est] = f.situacao === 'passou' && !feitas ? ['Sem entrega', 'pendente'] : SIT[f.situacao] || ['', null];
      return el('section', { slot: 'equipe-frente', 'data-situacao': f.situacao, 'aria-label': f.frente },
        el('header', {}, el('h3', { text: f.frente }), selo(rot, est), el('span', { class: 'peq suave', text: f.etapas.map(nomeEtapa).join(' · ') })),
        el('div', { class: 'peq', text: f.agentes.map(nomeAgente).join(', ') }),
        el('ul', { slot: 'equipe-entregas' }, f.entregas.map((e) => el('li', { 'data-existe': e.existe || null, title: e.existe && e.alterado_em ? `alterado em ${new Date(e.alterado_em).toLocaleString('pt-BR')}` : 'ainda não existe' },
          icone(e.existe ? 'circle-check' : 'circle-dashed'), e.existe && /\.(md|json|txt)$/.test(e.arquivo) && MODO_API
            ? el('button', { type: 'button', slot: 'link-arquivo', class: 'mono', title: 'Ler na aba Arquivos', on: { click: () => abrirArquivoDoCaso(k, e.arquivo) } }, e.arquivo.replace(/^adv\//, ''))
            : el('span', { class: 'mono', text: e.arquivo.replace(/^adv\//, '') }), e.itens != null ? el('span', { class: 'suave', text: ` (${e.itens})` }) : null, e.existe ? el('span', { class: 'suave', text: ` · ${dt(e.alterado_em)}` }) : null))),
        el('div', { class: 'peq suave', text: f.chamadas ? `${f.chamadas} chamada${f.chamadas > 1 ? 's' : ''} · última: ${nomeAgente(f.ultima.agente)} (${f.ultima.modelo}) em ${dt(f.ultima.em)}` : 'nenhuma chamada registrada' }));
    });
    const peds = eq.pedidos || [];
    const ESTP = { aberto: ['Na fila', 'pendente'], feito: ['Feito', 'assinado'], cancelado: ['Cancelado', null] };
    const blocoPedidos = peds.length ? el('section', { slot: 'equipe-pedidos', 'aria-label': 'Pedidos à equipe' }, el('h3', { text: 'Pedidos à equipe' }),
      el('ul', {}, peds.map((p) => el('li', {}, selo(...ESTP[p.estado] || [p.estado, null]),
        el('div', {}, el('strong', { text: nomePedido(p) }), p.texto ? el('div', { class: 'peq', text: p.texto }) : null,
          el('div', { class: 'peq suave', text: `${semFict(p.por)} · ${dt(p.em)}${p.estado !== 'aberto' && p.fechado_em ? ` · ${p.estado} em ${dt(p.fechado_em)}${p.fechado_por ? ` por ${semFict(p.fechado_por)}` : ''}` : ''}` })),
        p.estado === 'aberto' ? el('div', { class: 'linha' }, p.pessoa ? botao('Feito', { escrita: true, icone: 'check', on: { click: () => fecharPedido(k, p, PEDIDO_FEITO) } }) : botaoRodarComCusto(k, p), botao('Cancelar', { variante: 'fantasma', escrita: true, on: { click: () => fecharPedido(k, p, PEDIDO_CANCELADO) } })) : el('span'))))) : null;
    return el('div', { slot: 'equipe' }, topo, conversaEspecialista(k, eq), rev, blocoPedidos, blocoExecucoes(k), el('div', { slot: 'equipe-frentes' }, frentes));
  }
  /**
   * Conversa com um especialista (pedido do dono, 02/12/2026), no padrão do painel do assistente do LíderHub: escolher o
   * especialista, [Nova conversa], [Histórico], resposta com [Copiar] e "Pensou por … · N consultas" recolhível, e a
   * confirmação antes de mudar algo: o especialista só consulta; o que precisar ser feito volta como "Proposta de pedido",
   * e a advogada põe na fila. O bloco guarda o próprio estado (o redesenho do caso não apaga o que está sendo escrito).
   */
  const CHATS = new Map();
  function conversaEspecialista(k, eq, agenteFixo = '') {
    // Guardado por caso (o painel relido troca os objetos dos casos; a conversa e o texto digitado continuam).
    // Da Equipe de IA vem com o especialista escolhido: guardado à parte, com ele já selecionado.
    const chave = agenteFixo ? `${k.id}|${agenteFixo}` : k.id;
    if (CHATS.has(chave)) return CHATS.get(chave);
    const st = { conversa: null, agente: agenteFixo || eq?.frentes?.find((f) => f.situacao === 'agora')?.agentes[0] || 'triagem', timer: null, historico: null };
    const no = el('section', { slot: 'esp-chat', 'aria-label': 'Conversar com um especialista' });
    CHATS.set(chave, no);
    const podeFalar = MODO_API && EXECUTOR?.ligado && SESSAO?.papel === 'advogada';
    const motivo = !MODO_API ? 'No protótipo nada roda. No servidor ligado com --executor, a advogada conversa com o especialista aqui.'
      : !EXECUTOR?.ligado ? 'A equipe de IA está desligada: o painel foi ligado sem ela. Quem cuida do computador do escritório liga de novo com a equipe de IA.'
        : SESSAO?.papel !== 'advogada' ? 'Só a advogada conversa com a equipe (gasta). Você vê o histórico.' : '';
    const seg = (ms) => (ms == null ? '' : ms < 60000 ? `${(ms / 1000).toFixed(1).replace('.', ',')} s` : `${Math.round(ms / 60000)} min`);
    const proposta = (txt) => (String(txt).match(/Proposta de pedido:\s*(.+)$/im) || [])[1]?.trim() || '';
    const caixa = el('textarea', { rows: 2, maxlength: 2000, placeholder: `Pergunte ao especialista sobre ${agenteFixo ? `o caso de ${semFict(k.apelido)}` : 'este caso'} (Enter envia, Shift+Enter quebra a linha)`, 'aria-label': `Pergunta ao especialista sobre o caso de ${semFict(k.apelido)}`, disabled: !podeFalar,
      on: { keydown: (e) => { if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); enviar(); } } } });
    const btEnviar = el('button', { slot: 'button', type: 'button', 'data-variante': 'primario', disabled: !podeFalar, title: motivo || 'Enviar', on: { click: () => enviar() } }, icone('send'), 'Enviar');
    const seletor = el('select', { slot: 'select', 'aria-label': 'Especialista', on: { change: (e) => { st.agente = e.target.value; } } },
      AGENTES_EQUIPE.map(([a, t, o]) => el('option', { value: a, text: `${t}: ${o}`, selected: a === st.agente })));
    const fio = el('div', { slot: 'esp-fio', 'aria-live': 'polite' });
    const cab = el('header', { slot: 'esp-cab' });
    const turno = (t) => {
      const rodando = ['na_fila', 'rodando'].includes(t.estado);
      const prop = t.resposta ? proposta(t.resposta) : '';
      return el('div', { slot: 'esp-turno' },
        el('div', { slot: 'esp-pergunta' }, el('p', { text: t.pergunta })),
        el('div', { slot: 'esp-resposta', 'data-estado': t.estado },
          rodando ? el('p', { class: 'suave' }, icone('loader-circle'), t.estado === 'na_fila' ? ' Na fila…' : ` Pensando… ${t.consultas ? `${t.consultas} consulta${t.consultas > 1 ? 's' : ''}` : ''}`)
            : t.resposta ? el('div', { slot: 'esp-texto', text: prop ? t.resposta.replace(/\n*\s*Proposta de pedido:[\s\S]*$/i, '').trim() : t.resposta })
              : el('p', { 'data-estado': 'urgente', text: t.erro || 'Sem resposta.' }),
          !rodando ? el('div', { slot: 'esp-rodape' },
            el('button', { type: 'button', slot: 'esp-pensou', 'aria-expanded': 'false', on: { click: (e) => detalhes(e.currentTarget, t.execucao) } }, icone('chevron-right'),
              `Pensou por ${seg(t.duracao_ms) || '—'} · ${t.consultas} consulta${t.consultas === 1 ? '' : 's'}${t.custo_usd != null ? ` · ${usd(t.custo_usd)}` : ''}`),
            el('span', { class: 'espaco' }),
            t.resposta ? botao('Copiar', { variante: 'fantasma', icone: 'copy', on: { click: () => copiar(t.resposta, 'Resposta copiada (Markdown).') } }) : null) : null,
          prop ? el('div', { slot: 'esp-proposta' }, el('div', {}, el('strong', { text: 'Proposta de pedido' }), el('p', { text: prop })),
            botao('Pôr na fila…', { variante: 'primario', icone: 'list-plus', on: { click: () => pedirEquipe(k, eq?.metodo || 'caso-completo', st.conversa?.agente, { modo: 'agente', texto: prop }) } })) : null));
    };
    async function detalhes(bt, id) {
      const aberto = bt.getAttribute('aria-expanded') === 'true';
      bt.setAttribute('aria-expanded', String(!aberto));
      const velho = bt.parentElement.querySelector('[data-slot="esp-passos"]');
      if (velho) velho.remove();
      if (aberto) return;
      try {
        const r = await api(`/api/execucao?id=${encodeURIComponent(id)}`);
        const passos = r.eventos.filter((e) => e.tipo === 'ferramenta' || e.tipo === 'recusa').map((e) => el('li', { 'data-tipo': e.tipo }, e.tipo === 'recusa' ? `Recusado: ${e.texto}` : `${e.nome}${e.resumo ? `: ${e.resumo}` : ''}`));
        bt.parentElement.append(el('ol', { slot: 'esp-passos' }, passos.length ? passos : [el('li', { text: 'Respondeu sem consultar nada.' })]));
      } catch (err) { avisar(`Não consegui ler: ${err.message}`, null, null, true); }
    }
    function desenhar() {
      const c = st.conversa;
      // replaceChildren (nativo) escreveria "null" na tela; el() é quem ignora null.
      cab.replaceChildren(...[
        el('div', {}, el('h3', { text: agenteFixo ? (c ? 'Conversa' : 'Pergunte sobre o caso') : 'Conversar com um especialista' }),
          el('div', { class: 'peq suave', text: c ? `${NOMES_ESPECIALISTA[c.agente] || c.agente} · ${c.turnos.length} pergunta${c.turnos.length === 1 ? '' : 's'}` : agenteFixo ? 'A resposta aparece aqui.' : 'Ele lê o caso e responde; não grava nada. O que precisar ser feito volta como proposta de pedido.' })),
        el('span', { class: 'espaco' }),
        c ? botao('Nova conversa', { variante: 'fantasma', icone: 'plus', on: { click: () => { pararLeitura(); st.conversa = null; desenhar(); } } }) : null,
        MODO_API ? botao('Histórico', { variante: 'fantasma', icone: 'list', on: { click: (e) => historico(e.currentTarget) } }) : null].filter(Boolean));
      fio.replaceChildren(...(c ? c.turnos.map(turno) : agenteFixo ? [] : [el('label', { slot: 'esp-escolha' }, el('span', { text: 'Especialista' }), seletor)]));
      const rodando = c?.turnos.some((t) => ['na_fila', 'rodando'].includes(t.estado));
      caixa.disabled = !podeFalar || rodando; btEnviar.disabled = !podeFalar || rodando;
      fio.lastElementChild?.scrollIntoView?.({ block: 'nearest' });
    }
    const pararLeitura = () => { clearTimeout(st.timer); st.timer = null; };
    async function ler(id) {
      pararLeitura();
      try {
        st.conversa = await api(`/api/especialista/conversa?id=${encodeURIComponent(id)}`);
        desenhar();
        if (st.conversa.turnos.some((t) => ['na_fila', 'rodando'].includes(t.estado)) && no.isConnected) st.timer = setTimeout(() => ler(id), 1500);
      } catch (err) { avisar(`Não consegui ler a conversa: ${err.message}`, null, null, true); }
    }
    async function enviar() {
      const msg = caixa.value.trim();
      if (!msg || !podeFalar) return;
      caixa.disabled = true; btEnviar.disabled = true;
      try {
        const r = await api('/api/especialista/perguntar', { method: 'POST', headers: { 'Content-Type': 'application/json', 'X-CSRF': SESSAO?.csrf || '' },
          body: JSON.stringify(st.conversa ? { conversa: st.conversa.id, mensagem: msg } : { caso: k.id, agente: st.agente, mensagem: msg }) });
        caixa.value = '';
        st.conversa = r.conversa; desenhar(); ler(r.conversa.id);
      } catch (err) { avisar(`Não enviou: ${err.message}`, null, null, true); caixa.disabled = false; btEnviar.disabled = false; }
    }
    async function historico(bt) {
      document.querySelector('[data-slot="esp-historico"]')?.remove();
      const pop = el('div', { slot: 'esp-historico', popover: 'auto', role: 'dialog', 'aria-label': 'Conversas deste caso' });
      // Dentro do painel do caso: fora dele (diálogo modal) a lista não receberia clique.
      (no.closest('dialog') || document.body).append(pop);
      try {
        const r = await api(`/api/especialista/conversas?caso=${encodeURIComponent(k.id)}`);
        const dt = (iso) => new Date(iso).toLocaleString('pt-BR', { day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' });
        pop.replaceChildren(el('strong', { text: 'Conversas deste caso' }), r.conversas.length ? el('ul', {}, r.conversas.map((c) => el('li', {},
          el('button', { type: 'button', on: { click: () => { pop.hidePopover(); ler(c.id); } } },
            el('strong', { text: NOMES_ESPECIALISTA[c.agente] || c.agente }), el('span', { class: 'peq', text: c.primeira }),
            el('span', { class: 'peq suave', text: `${semFict(c.por)} · ${dt(c.criada_em)} · ${c.perguntas} pergunta${c.perguntas === 1 ? '' : 's'}` }))))) : el('p', { class: 'peq suave', text: 'Nenhuma conversa ainda.' }));
      } catch (err) { pop.replaceChildren(el('p', { text: `Não consegui ler: ${err.message}` })); }
      const r = bt.getBoundingClientRect();
      Object.assign(pop.style, { position: 'fixed', top: `${r.bottom + 4}px`, left: `${Math.max(8, r.right - 360)}px`, margin: 0 });
      pop.showPopover();
    }
    no.append(cab, fio, el('div', { slot: 'esp-composer' }, caixa, btEnviar), ...(motivo ? [el('p', { class: 'peq suave', text: motivo })] : []));
    desenhar();
    return no;
  }
  /** Coluna de campos do caso aberto (296 px): ações no topo e uma linha por campo, rótulo com ícone à esquerda. */
  /** Na gaveta, o valor vira o mesmo botão da célula da Lista (caso encerrado não muda). */
  const editavelNaFolha = (k, rotulo, valor, abrir) => (k.etapa === 'encerrado' ? valor : celulaEditavel(rotulo, valor, abrir));
  function camposDoCaso(k, ct, aba) {
    const pa = k.proxima_acao || {};
    const linha = (ic, rotulo, ...valor) => el('div', { slot: 'panel-row', 'data-campo-caso': rotulo }, el('dt', {}, icone(ic), rotulo), el('dd', {}, ...valor));
    return el('aside', { slot: 'sheet-campos', 'aria-label': 'Dados do caso', 'data-aba': aba },
      el('div', { slot: 'sheet-campos-acoes' },
        ct ? el('a', { slot: 'button', 'data-variante': 'contorno', href: `#/atendimento/todas/${ct.id}` }, icone('message-circle'), 'Abrir conversa') : null,
        botao('Nova anotação', { escrita: true, icone: 'sticky-note', on: { click: () => anotar([k]) } }),
        // 04/12/2026 (auditoria de UX): sem o Remarcar ação daqui; ele fica no cartão Próxima ação e a linha abaixo é editável.
        botao('Editar dados', { escrita: true, icone: 'pencil', on: { click: (e) => popoverEm(e.currentTarget, 'dados', 'Editar dados do caso', (r, fechar) => [
          itemMenu('user', 'Dados do cliente', 'Qualificação, contato e consentimento', () => editarDados(k, 'cliente'), fechar),
          itemMenu('briefcase', 'Dados do benefício', 'NB, espécie, DER, DIB e datas', () => editarDados(k, 'beneficio'), fechar),
          SESSAO?.papel === 'advogada' || !MODO_API ? itemMenu('signature', 'Dados do contrato', 'Modelo, honorários e assinatura', () => editarDados(k, 'contrato'), fechar) : null,
          SESSAO?.papel === 'advogada' || !MODO_API ? el('div', { slot: 'menu-separador' }) : null,
          SESSAO?.papel === 'advogada' || !MODO_API ? itemMenu('archive', 'Arquivar caso…', 'Sai do funil; dá para desarquivar', () => arquivarCaso(k), fechar) : null,
          SESSAO?.papel === 'advogada' || !MODO_API ? itemMenu('trash', 'Excluir caso…', 'Vai para a lixeira (restaura depois)', () => excluirCaso(k), fechar) : null,
        ], 300) } }),
        botao('Mais ações', { variante: 'fantasma', icone: 'ellipsis', on: { click: (e) => popoverEm(e.currentTarget, 'mais-caso', 'Mais ações do caso', (r, fechar) => [
          itemMenu('copy', 'Copiar resumo', 'Texto curto do caso', () => copiar(`${semFict(k.apelido)} (${k.id})\n${resumo(k)}`, 'Resumo copiado.'), fechar),
          itemMenu('printer', 'Imprimir', 'A folha do caso', () => { document.body.dataset.imprimindo = 'caso'; window.print(); setTimeout(() => delete document.body.dataset.imprimindo, 500); }, fechar),
        ], 260) } })),
      el('dl', {},
        linha('briefcase', 'Benefício', nomeBeneficio(k.beneficio)),
        linha(k.fase === 'judicial' ? 'gavel' : 'landmark', 'Fase', k.fase === 'judicial' ? 'Judicial' : 'Administrativa'),
        linha('kanban', 'Etapa', editavelNaFolha(k, `Mudar a etapa (hoje: ${nomeEtapa(k.etapa)})`, el('span', {}, nomeEtapa(k.etapa), N.PORTOES[k.etapa] ? el('span', { class: 'peq suave', text: `\u00a0· ${N.PORTOES[k.etapa].nome}` }) : null), (b) => editarEtapaNaCelula(k, b))),
        linha('user', 'Responsável', editavelNaFolha(k, `Mudar o responsável (hoje: ${semFict(k.responsavel) || 'ninguém'})`, k.responsavel ? el('span', { class: 'linha' }, avatar(k.responsavel, { p: true }), semFict(k.responsavel)) : el('span', { class: 'suave', text: 'Sem responsável' }), (b) => editarResponsavelNaCelula(k, b))),
        k.etapa === 'encerrado' ? null : linha('clock', 'Próxima ação', editavelNaFolha(k, 'Editar a próxima ação', pa.descricao ? el('span', { 'data-estado': acaoVencida(k) ? 'urgente' : null, text: `${pa.descricao} · ${quando(pa.data)}` }) : el('span', { 'data-estado': 'pendente', text: 'Sem próxima ação' }), (b) => editarAcaoNaCelula(k, b))),
        linha('hourglass', 'Prazo', k.prazo ? el('span', { 'data-estado': k.prazo.nivel === 'urgente' ? 'urgente' : null, text: `${quando(k.prazo.data)}${k.prazo.conferido ? '' : ' (estimado)'}` }) : el('span', { class: 'suave', text: '—' })),
        k.etapa === 'encerrado' ? null : linha('calendar-clock', 'Na etapa', el('span', { 'data-estado': acimaDaMeta(k) ? 'pendente' : null, text: `${emDias(k.parado_dias || 0)}${k.meta != null ? ` · meta ${emDias(k.meta)}` : ''}` })),
        k.agenda ? linha('calendar', 'Compromisso', `${k.agenda.tipo} ${quando(k.agenda.data)}`) : null,
        linha('signature', 'Contrato', k.assinatura === 'assinado' ? 'Assinado' : k.assinatura ? String(k.assinatura) : el('span', { class: 'suave', text: '—' })),
        // Honorários estimados (item 44): do cálculo de atrasados gravado no caso; sem cálculo, diz como fazer.
        linha('scale', 'Honorários', k.honorarios ? el('span', { title: `Atrasados corrigidos: ${reais(k.honorarios.corrigido || 0)} · ${k.honorarios.requisicao}`, text: `${reais(k.honorarios.valor)} (${k.honorarios.percentual ?? '?'}%)` }) : el('span', { class: 'suave', title: 'adv atrasados --caso … --gravar', text: 'sem estimativa' })),
        k.documento_novo ? linha('file-plus', 'Documentos', el('span', { 'data-estado': 'novo', text: `${k.documento_novo} novo${k.documento_novo > 1 ? 's' : ''}` })) : null,
      ),
      // Item 193 (LíderHub: seções FUNIL · DATAS · MOTIVO DA PERDA com título em caixa alta; rodapé com o estado).
      el('h3', { slot: 'sheet-secao-titulo', text: 'Datas' }),
      el('dl', {},
        linha('calendar-days', 'Criado', k.criado_em ? dataBR(k.criado_em) : el('span', { class: 'suave', text: '—' })),
        k.etapa !== 'encerrado' ? linha('calendar-clock', 'Na etapa desde', k.parado_dias != null ? dataBR(somaDias(HOJE, -(k.parado_dias || 0))) : '—') : null,
        k.contrato?.assinado_em ? linha('signature', 'Assinado', dataBR(k.contrato.assinado_em)) : null,
        k.encerrado_em ? linha('circle-check', 'Encerrado', dataBR(k.encerrado_em)) : null),
      k.desfecho ? [el('h3', { slot: 'sheet-secao-titulo', text: 'Desfecho' }),
        el('div', { slot: 'sheet-desfecho' },
          selo(N.DESFECHOS?.[k.desfecho.resultado]?.nome || k.desfecho.resultado, { favoravel: 'assinado', desfavoravel: 'urgente', parcial: 'novo' }[tipoDesfecho(k)] || null, 'scale'),
          k.desfecho.nota ? el('blockquote', { text: `“${k.desfecho.nota}”` }) : el('p', { class: 'peq suave', text: 'Sem a nota que explica o desfecho (adv caso desfecho --nota).' }),
          el('p', { class: 'peq suave', text: [k.desfecho.em ? dataBR(k.desfecho.em) : '', k.desfecho.por ? semFict(k.desfecho.por) : '', Number.isFinite(k.desfecho.valor) ? `${reais(k.desfecho.valor)} recuperados` : ''].filter(Boolean).join(' · ') }))] : null,
      el('footer', { slot: 'sheet-pe-estado' },
        el('span', { class: 'peq suave', text: k.etapa === 'encerrado' ? `Caso encerrado${k.encerrado_em ? ` em ${dataBR(k.encerrado_em)}` : ''}.` : `Em andamento: ${nomeEtapa(k.etapa)}${acimaDaMeta(k) ? ', acima da meta da etapa' : ''}.` }),
        k.etapa === 'encerrado' ? botao('Reabrir caso', { escrita: true, icone: 'rotate-ccw', on: { click: () => moverCaso(k) } }) : botao('Registrar desfecho e encerrar…', { escrita: true, icone: 'scale', on: { click: () => registrarDesfechoModal(k) } })),
      // Detalhes (LíderHub: ID com copiar e criada em, no pé dos painéis laterais).
      el('section', { slot: 'sheet-detalhes', 'aria-label': 'Detalhes' }, el('h3', { class: 'peq suave', text: 'Detalhes' }),
        el('div', { class: 'peq linha' }, el('span', { class: 'suave', text: 'ID' }), el('code', { text: k.id }), el('button', { type: 'button', slot: 'copiar-pequeno', 'aria-label': `Copiar o ID ${k.id}`, title: 'Copiar o ID', on: { click: () => copiar(k.id) } }, icone('copy'))),
        el('div', { class: 'peq linha' }, el('span', { class: 'suave', text: 'Pasta' }), el('code', { text: `casos/${k.id}` }), el('button', { type: 'button', slot: 'copiar-pequeno', 'aria-label': 'Copiar a pasta', title: 'Copiar a pasta', on: { click: () => copiar(`casos/${k.id}`) } }, icone('copy')))));
  }
  const cartaoCaso = (titulo, ic, estado, ...filhos) => el('section', { slot: 'card', 'data-estado': estado || null }, el('div', { slot: 'card-titulo' }, icone(ic), el('h2', { text: titulo })), ...filhos);
  /** Resumo do caso (06/12/2026): "Próxima ação" e "Prazo" viram um card só quando não há decisão pendente; o card do Resumo
   *  pode ser recolhido e lembra a escolha da pessoa enquanto a gaveta estiver aberta. */
  function casoResumo(k) {
    const pa = k.proxima_acao || {};
    const ap = pendentes().find((a) => a.id === k.aprovacao);
    const encerrado = k.etapa === 'encerrado';
    const av = (k.avisos || []).filter((t) => !/^próxima ação atrasada/i.test(t));
    const conferenciaErro = k.erros?.length ? [cartaoCaso('Conferência automática', 'shield', 'urgente',
      listaDeTopicos([...(k.erros || []).map((t) => topicoConferencia(t, true, k.id)), ...av.map((t) => topicoConferencia(t, false, k.id))]))] : [];
    const conferenciaAviso = (!k.erros?.length && av.length) ? [cartaoCaso('Conferência automática', 'shield', null,
      listaDeTopicos(av.map((t) => topicoConferencia(t, false, k.id))))] : [];
    const prazoBloco = k.prazo ? [
      el('p', {}, el('strong', { text: `${quando(k.prazo.data)} (${curta(k.prazo.data)})` }), ` · ${k.prazo.descricao}`),
      el('p', { class: 'peq suave', text: k.prazo.conferido ? 'Conferido por uma pessoa.' : 'Estimativa: confira feriado local e portaria de suspensão antes de contar com esta data.' })] : [];
    const prazoCard = k.prazo ? cartaoCaso('Prazo', 'hourglass', k.prazo.nivel === 'urgente' ? 'urgente' : null, ...prazoBloco) : null;
    const documentosCard = k.documentos_pendentes?.length || k.documento_novo ? cartaoCaso('Documentos', 'files', k.documento_novo ? 'novo' : null,
      k.documento_novo ? el('p', { style: 'color:var(--novo-ink);font-weight:500', text: `${k.documento_novo} documento${k.documento_novo > 1 ? 's' : ''} novo${k.documento_novo > 1 ? 's' : ''} para organizar.` }) : null,
      k.documentos_pendentes?.length ? el('ul', { slot: 'lista-linhas' }, k.documentos_pendentes.map((d) => el('li', {}, icone('circle-dashed'), el('div', { text: `Falta: ${d}` })))) : null,
      el('a', { slot: 'button', 'data-variante': 'contorno', href: `#/casos/${encodeURIComponent(k.id)}/documentos`, style: 'justify-self:start' }, 'Ver documentos')) : null;
    let principal;
    if (encerrado) principal = cartaoCaso('Caso encerrado', 'circle-check', null, el('p', { class: 'suave', text: 'Sem ações pendentes.' }));
    else if (ap) principal = cartaoCaso(`${aguardaQuem()}: ${ap.titulo}`, 'stamp', acaoVencida(k) ? 'urgente' : 'pendente',
      el('p', { text: ap.portao ? `${N.PORTOES[k.etapa]?.nome || 'Portão'}: ${N.PORTOES[k.etapa]?.o_que || ''}.` : ehAdvogada() ? 'Precisa da sua aprovação antes de seguir.' : 'Precisa da aprovação da advogada antes de seguir.' }),
      pa.descricao ? el('p', { class: 'peq', style: acaoVencida(k) ? 'color:var(--urgente-ink)' : null, text: `Próxima ação: ${pa.descricao} · ${quando(pa.data)} · ${semFict(pa.responsavel) || 'sem responsável'}` }) : null,
      el('div', { class: 'linha', style: 'gap:8px' }, el('a', { slot: 'button', 'data-variante': 'primario', href: `#/aprovacoes/pendentes/${ap.id}` }, icone('file-pen-line'), ehAdvogada() ? 'Ver e decidir' : 'Ver'),
        botao('Remarcar ação', { escrita: true, variante: 'fantasma', icone: 'calendar', on: { click: () => remarcar([k]) } })));
    else {
      // Próxima ação e prazo num card só: a mesma pergunta ("o que vence e quando?"), com o prazo embaixo.
      const estado = (acaoVencida(k) || k.prazo?.nivel === 'urgente') ? 'urgente' : (!pa.descricao ? 'pendente' : null);
      principal = cartaoCaso(k.prazo ? 'Próxima ação e prazo' : 'Próxima ação', 'clock', estado,
        el('p', { text: pa.descricao || 'Nenhuma próxima ação definida.' }),
        pa.descricao ? el('p', { class: 'peq', style: acaoVencida(k) ? 'color:var(--urgente-ink);font-weight:600' : null, text: `${quando(pa.data)} · ${semFict(pa.responsavel) || 'sem responsável'}` }) : null,
        k.espera_arquivo ? el('p', { class: 'peq', style: 'color:var(--pendente-ink)', text: `Antes da advogada decidir, falta preparar o arquivo da etapa (${nomeEtapa(k.espera_arquivo.etapa).toLowerCase()}).` }) : null,
        el('div', {}, botao('Remarcar ação', { escrita: true, icone: 'calendar', on: { click: () => remarcar([k]) } })),
        k.prazo ? el('div', { slot: 'card-bloco' }, el('span', { class: 'peq suave', text: 'Prazo' }), ...prazoBloco) : null);
    }
    // Com decisão pendente ou caso encerrado, o prazo segue num card próprio; sem isso ele já está dentro de "Próxima ação e prazo".
    const prazoSeparado = (ap || encerrado) ? prazoCard : null;
    return el('div', { slot: 'case-grid' }, principal, ...conferenciaErro, prazoSeparado, documentosCard, ...conferenciaAviso, resumoRecolhivel(k));
  }

  /** Card do Resumo recolhível (nativo, com teclado). Fica aberto por padrão; a escolha da pessoa vale até trocar de caso. */
  function resumoRecolhivel(k) {
    E.resumoFechado ??= new Set();
    const d = el('details', { slot: 'card-recolhivel', open: !E.resumoFechado.has(k.id) },
      el('summary', { slot: 'card-titulo' }, icone('file-text'), el('h2', { text: 'Resumo' }), icone('chevron-down')),
      el('div', { slot: 'card-corpo' }, listaDeTopicos(topicosDoResumo(k, true))));
    d.addEventListener('toggle', () => { if (d.open) E.resumoFechado.delete(k.id); else E.resumoFechado.add(k.id); });
    return d;
  }

  function documentosReais(k, x) {
    const d = x.documentos;
    const todos = [...d.a_organizar.map((a) => ({ ...a, novo: true, titulo: a.arquivo.split('/').pop() })), ...d.organizados.map((o) => ({ ...o, titulo: o.nome }))];
    const sel = todos.find((t) => t.arquivo === E.docSel) || null;
    const escolher = (t) => { E.docSel = t.arquivo === E.docSel ? null : t.arquivo; conteudo(rota()); };
    const item = (t, ic, sub, seloFim) => el('li', { 'data-selecionado': sel?.arquivo === t.arquivo || null },
      el('button', { type: 'button', 'aria-pressed': String(sel?.arquivo === t.arquivo), style: 'display:flex;align-items:center;gap:10px;width:100%;text-align:left',
        on: { click: () => escolher(t) } }, icone(ic), el('div', { style: 'flex:1;min-width:0' }, el('div', { text: t.titulo }), el('div', { class: 'peq suave', text: sub })), seloFim));
    const linhas = [
      ...todos.filter((t) => t.novo).map((a) => item(a, 'file-plus', a.duplicado ? 'parece duplicado' : `${(ORIGEM_DOC[a.origem] || ['', 'chegou'])[1].toLowerCase()}${a.chegou_em ? ` · ${dataBR(a.chegou_em)}` : ''} · falta organizar`, selo('Novo', 'novo', 'file-plus'))),
      ...todos.filter((t) => !t.novo).map((o) => item(o, 'file-text', [o.data ? dataBR(o.data) : '', o.titular].filter(Boolean).join(' · '), !o.legivel ? selo('Ilegível', 'urgente') : o.duplicado ? selo('Duplicado') : null)),
    ];
    // Painel de detalhe do arquivo (LíderHub: "de onde veio e se tem link"); aqui nunca há link público.
    const og = sel ? ORIGEM_DOC[sel.origem] || ['file', 'Origem não registrada'] : null;
    const ehImg = sel && /\.(png|jpe?g|webp)$/i.test(sel.arquivo || '');
    const chaveRev = sel ? `${k.id}:${sel.arquivo}` : '';
    const revelada = E.reveladosDoc.has(chaveRev);
    const imgPrevia = sel && ehImg && MODO_API ? el('div', { slot: 'doc-previa-wrap' },
      el('img', { slot: 'doc-previa-img', 'data-borrado': (E.lgpdBorrar && !revelada) || null, alt: sel.titulo,
        src: `/api/caso/documento?caso=${encodeURIComponent(k.id)}&arquivo=${encodeURIComponent(String(sel.arquivo).startsWith('documentos/') ? sel.arquivo : `documentos/${sel.arquivo}`)}` }),
      E.lgpdBorrar ? botao(revelada ? 'Ocultar imagem' : 'Revelar imagem', { variante: 'contorno', icone: revelada ? 'eye-off' : 'eye',
        on: { click: () => { if (revelada) E.reveladosDoc.delete(chaveRev); else E.reveladosDoc.add(chaveRev); conteudo(rota()); } } }) : null) : null;
    const detalhe = cartaoCaso('Detalhe do arquivo', 'info', null, sel ? el('dl', { slot: 'detalhe-doc' },
      el('dt', { text: 'Arquivo' }), el('dd', {}, el('code', { text: sel.arquivo })),
      el('dt', { text: 'De onde veio' }), el('dd', { class: 'linha' }, icone(og[0]), `${og[1]}${sel.por ? ` por ${semFict(sel.por)}` : ''}`),
      el('dt', { text: 'Chegou em' }), el('dd', { text: sel.chegou_em ? dataBR(sel.chegou_em) : '—' }),
      sel.novo ? null : [el('dt', { text: 'Organizado em' }), el('dd', { text: sel.organizado_em ? dataBR(sel.organizado_em) : '—' }),
        el('dt', { text: 'Data do documento' }), el('dd', { text: sel.data ? dataBR(sel.data) : '—' }), el('dt', { text: 'Titular' }), el('dd', { text: sel.titular || '—' })],
      el('dt', { text: 'Link' }), el('dd', { class: 'suave', text: 'Nenhum: o arquivo fica só na pasta do caso.' }))
      : el('p', { class: 'suave', text: 'Nenhum arquivo selecionado. Clique num arquivo para ver de onde veio e quando chegou.' }), imgPrevia, sel ? acoesDoDocumento(k, sel) : null);
    const faltas = [...d.faltam.map((n) => [n, 'Falta']), ...d.vencidos.map((v) => [`${v.nome} (o de ${dataBR(v.data)} venceu)`, 'Vencido']), ...d.ilegiveis.map((n) => [`${n} legível`, 'Reenviar']),
      ...(k.documentos_pendentes || []).filter((n) => !d.faltam.includes(n)).map((n) => [n, 'Pedido'])];
    const inputDoc = MODO_API ? el('input', { type: 'file', hidden: true, accept: '.pdf,.png,.jpg,.jpeg,.webp,.txt,.md,.csv', on: { change: async (e) => {
      const arq = e.target.files?.[0];
      e.target.value = '';
      if (!arq) return;
      avisar(`Enviando ${arq.name}…`);
      try {
        const res = await fetch(`/api/caso/documento?caso=${encodeURIComponent(k.id)}&nome=${encodeURIComponent(arq.name)}`, {
          method: 'POST',
          headers: { 'X-CSRF': SESSAO?.csrf || '', 'Content-Type': arq.type || 'application/octet-stream' },
          body: arq,
        });
        const j = await res.json().catch(() => ({}));
        if (!res.ok) throw new Error(j.message || `Erro ${res.status}`);
        k.detalhe = null;
        avisar(j.mensagem || 'Documento enviado.');
        await atualizar(true);
      } catch (err) {
        avisar(err.message, null, null, true);
      }
    } } }) : null;
    return el('div', { slot: 'case-grid' },
      cartaoCaso('Na pasta do caso', 'folder-open', d.a_organizar.length ? 'novo' : null,
        linhas.length ? el('ul', { slot: 'lista-linhas' }, linhas) : el('p', { class: 'suave', text: 'Nenhum documento ainda.' }),
        MODO_API ? el('div', { class: 'linha', style: 'margin-top:8px' }, inputDoc, botao('Enviar documento…', { variante: 'contorno', escrita: true, icone: 'upload', on: { click: () => inputDoc.click() } })) : null),
      linhas.length ? detalhe : null,
      cartaoCaso('Faltam', 'files', null, faltas.length ? el('ul', { slot: 'lista-linhas' }, faltas.map(([t, rot]) => el('li', {}, icone('circle-dashed'), el('div', { text: t }), selo(rot)))) : el('p', { class: 'suave', text: 'Nada pendente pela lista do benefício.' }),
        d.a_organizar.length ? botao('Organizar os novos', { escrita: true, icone: 'files', on: { click: () => fazer('adv organizar', { acao: 'organizar' }) } }) : null),
      cartaoVersoes(x));
  }
  /**
   * Peças e versões (item 181; LíderHub: seletor de versões com a "no ar" marcada): cada peça com as versões, quem e quando,
   * de qual modelo partiu e a aprovada pela advogada (o SHA-256 confere). Versão nova é um arquivo novo; nada é apagado.
   */
  function cartaoVersoes(x) {
    const l = x?.pecas || [];
    if (!l.length) return cartaoCaso('Peças e versões', 'files', null, el('p', { class: 'suave', text: 'Nenhuma peça ainda. O redator da equipe de IA cria a peça a partir de um modelo do escritório.' }),
      x?.id ? pedirALia(`Qual peça o caso ${x.id} precisa agora e de qual modelo?`, el('a', { slot: 'button', 'data-variante': 'contorno', href: '#/documentos/modelos' }, icone('file-text'), 'Ver os modelos')) : null);
    const dt = (iso) => (iso ? new Date(iso).toLocaleString('pt-BR', { day: '2-digit', month: '2-digit', year: '2-digit', hour: '2-digit', minute: '2-digit' }) : '—');
    return cartaoCaso('Peças e versões', 'files', null, el('ul', { slot: 'lista-versoes' }, l.map((p) => {
      const ap = p.versoes.find((v) => v.aprovada);
      const atual = p.versoes[0];
      return el('li', {}, el('details', { open: p.versoes.length > 1 && atual !== ap ? true : null },
        el('summary', {}, icone(p.tipo === 'contratacao' ? 'signature' : 'file-text'), el('strong', { text: p.peca.replace(/-/g, ' ') }),
          el('span', { class: 'peq suave', text: `${p.versoes.length} versã${p.versoes.length === 1 ? 'o' : 'ões'}` }),
          ap ? comDica(selo(ap === atual ? `Aprovada · v${ap.numero}` : `Aprovada é a v${ap.numero}`, ap === atual ? 'assinado' : 'pendente', 'stamp'), `${DICA_HASH} Aprovada por ${semFict(ap.aprovada.por)} (${ap.aprovada.tipo}).`)
            : selo('Sem aprovação', null, 'circle-dashed')),
        el('ol', { reversed: true }, p.versoes.map((v) => el('li', { 'data-aprovada': v.aprovada ? '' : null },
          el('strong', { text: `v${v.numero}` }), v === atual ? selo('a mais nova', 'novo') : null, v.aprovada ? selo('aprovada', 'assinado', 'stamp') : null,
          el('span', { class: 'peq suave', text: [`gravada ${dt(v.alterado_em)}`, v.modelo ? `do modelo ${v.modelo}` : '', v.aprovada ? `aprovada por ${semFict(v.aprovada.por)}` : ''].filter(Boolean).join(' · ') }),
          el('code', { class: 'peq suave', title: `Impressão digital (SHA-256): ${v.sha256}`, text: v.arquivo.split('/').pop() }))))));
    })));
  }
  function excluirItemTela(k, ref) {
    const motivo = el('input', { maxlength: '300', placeholder: 'Opcional' });
    dialogo({ titulo: `Excluir ${NOME_ITEM[ref.lista]}?`, descricao: 'Vai para a lixeira: dá para restaurar em Gestão › Lixeira. Fica no histórico do caso.', confirmar: 'Mandar para a lixeira',
      campos: [campo('Motivo', motivo)],
      comando: () => `adv caso excluir-item --caso casos/${k.id} --lista ${ref.lista} --indice ${ref.indice} --chave ${ref.chave} --por "<seu nome>"`,
      pedido: () => ({ acao: 'item_excluir', caso: k.id, ...ref, ...(motivo.value.trim() ? { motivo: motivo.value.trim() } : {}) }) });
  }
  /** `campos`: [[campo, rótulo, valor, tipo ('text'|'date'|'time'|'textarea'|'select'), opções]]. Só vai o que mudou. */
  function editarItemTela(k, ref, campos, aviso = '') {
    const entradas = campos.map(([c, rot, v, tipo, opcoes]) => {
      const inp = tipo === 'select' ? el('select', { 'data-item': c }, opcoes.map(([o, t]) => el('option', { value: o, text: t, selected: o === v })))
        : tipo === 'textarea' ? el('textarea', { 'data-item': c, rows: 4, maxlength: 500 }, String(v ?? ''))
          : el('input', { 'data-item': c, type: tipo || 'text', value: String(v ?? ''), maxlength: 300 });
      inp._inicial = inp.value;
      return campo(rot, inp);
    });
    dialogo({ titulo: `Editar ${NOME_ITEM[ref.lista]}`, descricao: 'Só o que você mudar é gravado; a mudança fica no histórico do caso (quem, quando, de e para).', confirmar: 'Gravar',
      campos: [aviso ? el('p', { class: 'peq', 'data-estado': 'pendente', text: aviso }) : null, ...entradas].filter(Boolean),
      comando: () => `adv caso editar --caso casos/${k.id} --lista ${ref.lista} --indice ${ref.indice} --chave ${ref.chave} --campos '{…}' --por "<seu nome>"`,
      pedido: () => {
        const mud = {};
        for (const inp of document.querySelectorAll('dialog [data-item]')) if (inp.value !== inp._inicial) mud[inp.dataset.item] = inp.value;
        if (!Object.keys(mud).length) throw new Error('Nada mudou.');
        return { acao: 'item_editar', caso: k.id, ...ref, campos: mud };
      } });
  }
  const acoesDoItem = (k, ref, editar) => (MODO_API && ref ? el('span', { class: 'linha', style: 'gap:2px' },
    botao(`Editar ${NOME_ITEM[ref.lista]}`, { variante: 'fantasma', soIcone: true, icone: 'pencil', escrita: true, on: { click: editar } }),
    botao(`Excluir ${NOME_ITEM[ref.lista]}`, { variante: 'fantasma', soIcone: true, icone: 'trash', escrita: true, on: { click: () => excluirItemTela(k, ref) } })) : null);
  const editarPrazo = (k, p) => editarItemTela(k, p.item, [['descricao', 'Descrição', p.descricao], ['vencimento', 'Fatal', p.vencimento, 'date'], ['origem', 'Origem', p.origem],
    ['justica', 'Calendário', p.justica || 'federal', 'select', [['federal', 'Justiça Federal'], ['estadual', 'Justiça Estadual']]]], 'Mudou a data ou o calendário: o prazo interno é recalculado e a conferência cai (alguém confere de novo).');
  const editarCompromisso = (k, e) => editarItemTela(k, e.item, [['tipo', 'Tipo', e.tipo_id, 'select', Object.entries(N.COMPROMISSOS || {}).map(([v, t]) => [v, t])], ['data', 'Data', e.data, 'date'], ['hora', 'Hora', e.hora, 'time'],
    ['local', 'Local', e.local], ['descricao', 'Descrição', e.descricao]], 'Mudou a data ou a hora: os avisos ao cliente (7 e 1 dia antes) voltam a valer.');
  const editarAnotacao = (k, a) => editarItemTela(k, a.item, [['texto', 'Texto', a.texto, 'textarea']]);
  /** Documento do caso (Lote B + Onda 3): abrir, baixar, renomear, mover para outro caso ou mandar para a lixeira. */
  function acoesDoDocumento(k, doc) {
    if (!MODO_API || !doc?.arquivo) return null;
    const arqRel = String(doc.arquivo).startsWith('documentos/') ? doc.arquivo : `documentos/${doc.arquivo}`;
    const nomeAtual = arqRel.split('/').pop();
    const urlDoc = `/api/caso/documento?caso=${encodeURIComponent(k.id)}&arquivo=${encodeURIComponent(arqRel)}`;
    return el('div', { class: 'linha', style: 'gap:6px;flex-wrap:wrap;margin-top:8px' },
      el('a', { slot: 'button', 'data-variante': 'contorno', href: urlDoc, target: '_blank', rel: 'noopener' }, icone('eye'), 'Abrir'),
      el('a', { slot: 'button', 'data-variante': 'contorno', href: `${urlDoc}&baixar=1`, download: nomeAtual }, icone('download'), 'Baixar'),
      botao('Renomear', { icone: 'pencil', escrita: true, on: { click: () => {
        const nome = el('input', { required: true, maxlength: '120', value: nomeAtual.replace(/\.[^.]+$/, '') });
        dialogo({ titulo: 'Renomear documento', descricao: 'A extensão fica. Fica no histórico do caso.', confirmar: 'Renomear', campos: [campo('Nome novo', nome)],
          comando: () => `adv documentos renomear --caso casos/${k.id} --arquivo "${arqRel}" --nome "${nome.value}"`,
          pedido: () => ({ acao: 'documento', op: 'renomear', caso: k.id, arquivo: arqRel, nome: nome.value.trim() }) });
      } } }),
      botao('Mover para outro caso', { icone: 'folder-open', escrita: true, on: { click: () => {
        const para = el('select', { required: true }, el('option', { value: '', text: 'Escolha o caso' }), ativos().filter((c) => c.id !== k.id).map((c) => el('option', { value: c.id, text: `${semFict(c.apelido)} · ${c.id}` })));
        dialogo({ titulo: 'Mover documento', descricao: 'Vai para documentos/00-recebidos do outro caso; o organizador classifica de novo.', confirmar: 'Mover', campos: [campo('Para o caso', para)],
          comando: () => `adv documentos mover --caso casos/${k.id} --arquivo "${arqRel}" --para ${para.value || '<caso>'}`,
          pedido: () => { if (!para.value) throw new Error('Escolha o caso.'); return { acao: 'documento', op: 'mover', caso: k.id, arquivo: arqRel, para: para.value }; } });
      } } }),
      botao('Excluir', { icone: 'trash', escrita: true, variante: 'fantasma', on: { click: () => {
        const motivo = el('input', { maxlength: '300', placeholder: 'Opcional' });
        dialogo({ titulo: `Excluir ${nomeAtual}?`, descricao: 'Vai para a lixeira: dá para restaurar em Gestão › Lixeira.', confirmar: 'Mandar para a lixeira', campos: [campo('Motivo', motivo)],
          comando: () => `adv documentos excluir --caso casos/${k.id} --arquivo "${arqRel}"`,
          pedido: () => ({ acao: 'documento', op: 'excluir', caso: k.id, arquivo: arqRel, ...(motivo.value.trim() ? { motivo: motivo.value.trim() } : {}) }) });
      } } }));
  }
  function prazosReais(k, x) {
    const prazos = x.prazos.filter((p) => !p.cumprido).sort((a, b) => a.vencimento.localeCompare(b.vencimento));
    const agenda = x.agenda.filter((e) => !e.realizado).sort((a, b) => `${a.data}${a.hora}`.localeCompare(`${b.data}${b.hora}`));
    const itens = [
      ...prazos.map((p) => el('li', {}, icone('hourglass'), el('div', {}, el('div', { text: p.descricao }), el('div', { class: 'peq suave', text: [`fatal ${dataBR(p.vencimento)}`, p.interno ? `interno ${dataBR(p.interno)}` : '', p.conferido ? 'conferido' : 'estimado, sem conferência', p.origem].filter(Boolean).join(' · ') })),
        selo(quando(p.vencimento), diasAte(p.vencimento) <= 3 ? 'urgente' : null), acoesDoItem(k, p.item, () => editarPrazo(k, p)))),
      ...agenda.map((e) => el('li', {}, icone('calendar'), el('div', {}, el('div', { text: e.tipo + (e.a_confirmar ? ' (a confirmar)' : '') }), el('div', { class: 'peq suave', text: [dataBR(e.data), e.hora, e.local].filter(Boolean).join(' · ') })), selo(quando(e.data)), acoesDoItem(k, e.item, () => editarCompromisso(k, e)))),
    ];
    if (k.proxima_acao?.descricao) itens.push(el('li', {}, icone('clock'), el('div', {}, el('div', { text: `Próxima ação: ${k.proxima_acao.descricao}` }), el('div', { class: 'peq suave', text: semFict(k.proxima_acao.responsavel) })), selo(quando(k.proxima_acao.data), acaoVencida(k) ? 'urgente' : null)));
    const cumpridos = x.prazos.filter((p) => p.cumprido).length;
    if (!itens.length) return vazio(cumpridos ? `Nenhum prazo aberto (${cumpridos} cumprido${cumpridos > 1 ? 's' : ''}).` : 'Nenhum prazo nem compromisso neste caso.', botao('Lançar prazo', { variante: 'primario', icone: 'hourglass', on: { click: () => lancarPrazo(k) } }), 'os prazos lançados no caso, os compromissos da agenda e a próxima ação, do mais próximo ao mais distante.');
    return el('div', { slot: 'case-grid' }, cartaoCaso('Prazos, compromissos e ações', 'calendar-clock', null, el('ul', { slot: 'lista-linhas' }, itens),
      el('p', { class: 'peq suave', text: `Prazo é estimativa até alguém conferir: feriado local e portaria de suspensão não entram na conta.${cumpridos ? ` ${cumpridos} prazo${cumpridos > 1 ? 's' : ''} já cumprido${cumpridos > 1 ? 's' : ''}.` : ''}` }),
      el('div', {}, botao('Lançar prazo', { icone: 'hourglass', on: { click: () => lancarPrazo(k) } }))));
  }
  function decisoesReais(k, x) {
    const etapas = Object.keys(N.ETAPAS);
    const pos = etapas.indexOf(k.etapa);
    const passou = (e) => x.historico.find((h) => h.de === e);
    return el('div', { slot: 'case-grid' }, Object.entries(N.PORTOES).map(([e, p]) => {
      const i = etapas.indexOf(e);
      const agora = pos === i;
      const dv = e === 'viabilidade' ? x.decisao_viabilidade : null;
      const h = passou(e);
      const feito = dv || (pos > i && h);
      return cartaoCaso(`${p.nome}: ${nomeEtapa(e)}`, 'stamp', agora && k.aprovacao ? 'pendente' : null,
        el('p', { class: 'suave', text: `Quem decide: ${p.o_que}.` }),
        dv ? el('p', {}, selo('Decidido', 'assinado', 'check'), ` ${dv.decisao} · ${dataBR(dv.data)} · ${semFict(dv.por)}`)
          : feito ? el('p', {}, selo('Passou', 'assinado', 'check'), ` em ${dataBR(h.data)}${h.nota ? ` · ${h.nota}` : ''}`)
            : agora && k.aprovacao ? el('a', { slot: 'button', 'data-variante': 'primario', href: `#/aprovacoes/pendentes/${encodeURIComponent(k.aprovacao)}`, style: 'justify-self:start' }, icone('file-pen-line'), 'Ver')
              : agora && k.espera_arquivo ? el('p', {}, selo('Falta preparar', 'pendente', 'file-pen-line'), ` o arquivo da etapa (${k.espera_arquivo.arquivo}) ainda não existe: só depois dele vai para a advogada decidir.`)
              : el('p', { class: 'peq suave', text: pos > i ? 'Etapa pulada ou sem registro.' : 'Ainda não chegou nesta etapa.' }));
    }));
  }
  function contratoDoCaso(k, x) {
    const ct = x?.contrato || (k.assinatura === 'assinado' ? { assinado_em: 'sim' } : null) || {};
    const ap = pendentes().find((a) => a.caso === k.id && a.tipo === 'contrato');
    const envios = ct.assinatura || [];
    const faltam = envios.filter((a) => a.status !== 'signed');
    const situacao = ct.assinado_em ? ['Contrato assinado', 'assinado', 'signature']
      : envios.length ? [faltam.some((a) => a.status === 'refused') ? 'Recusado pelo cliente' : 'Aguardando o cliente assinar', faltam.some((a) => a.status === 'refused') ? 'urgente' : 'pendente', 'clock']
        : ct.pacote_aprovado_em ? ['Pacote aprovado, falta enviar', 'novo', 'stamp']
          : ap ? ['Pacote pronto, aguarda a advogada', 'pendente', 'stamp'] : ['Sem pacote de contratação', null, 'circle-dashed'];
    // No servidor, gerar e ver a prévia rodam pelo painel; enviar e atualizar (ZapSign, com chave) ficam no terminal.
    const rodaLinha = (rot, rotulo, ic, fn, opts = {}) => el('div', { slot: 'settings-row' }, el('div', { slot: 'settings-row-rotulo' }, icone(ic), rot), el('div', { slot: 'settings-row-valor', class: 'suave', text: opts.texto || 'pelo painel' }),
      el('div', { slot: 'settings-row-controle' }, botao(rotulo, { variante: opts.variante || 'contorno', icone: ic, escrita: true, advogada: Boolean(opts.advogada), on: { click: fn } })));
    const cmd = (rot, c, motivo = 'pelo terminal') => el('div', { slot: 'settings-row' }, el('div', { slot: 'settings-row-rotulo' }, icone('hash'), rot), el('div', { slot: 'settings-row-valor', class: 'suave', text: motivo }),
      el('div', { slot: 'settings-row-comando', 'data-sempre': '' }, el('code', { text: c }), el('button', { type: 'button', 'aria-label': `Copiar o comando: ${c}`, title: 'Copiar o comando', on: { click: () => copiar(c, CMD_COPIADO) } }, icone('copy'))));
    const pasta = `casos/${k.id}`;
    const hist = [
      ct.pacote_aprovado_em ? { d: ct.pacote_aprovado_em, t: `Pacote aprovado por ${semFict(ct.pacote_aprovado_por)}`, sub: ct.pacote_hash ? 'versão exata registrada' : '', ic: 'stamp' } : null,
      ...[...new Set(envios.map((a) => a.criado_em))].filter(Boolean).map((d) => ({ d, t: `Enviado ao ZapSign${envios.some((a) => a.sandbox) ? ' (sandbox, sem validade jurídica)' : ''}`, sub: `${envios.filter((a) => a.criado_em === d).length} documento(s)`, ic: 'send' })),
      ct.assinado_em && ct.assinado_em !== 'sim' ? { d: ct.assinado_em, t: 'Assinado', sub: ct.meio_assinatura || '', ic: 'signature' } : null,
    ].filter(Boolean).sort((a, b) => b.d.localeCompare(a.d));
    const folha = el('section', { slot: 'contrato-folha', 'aria-label': 'Texto do contrato' },
      ...folhaContrato(k, () => { if (rota()[0] === 'casos' && rota()[2] === 'contrato') conteudo(rota()); },
        ct.pacote_documentos?.length ? 'O modelo de hoje com o cadastro do caso. O texto que vale é o do pacote aprovado, na pasta do caso.' : 'Como o contrato sai com o cadastro de hoje.'));
    return el('div', { slot: 'case-grid', 'data-contrato': true },
      cartaoCaso('Situação', situacao[2], situacao[1],
        el('p', {}, selo(situacao[0], situacao[1], situacao[2])),
        ap ? el('a', { slot: 'button', 'data-variante': 'primario', href: `#/aprovacoes/pendentes/${encodeURIComponent(ap.id)}`, style: 'justify-self:start' }, icone('file-pen-line'), 'Ver o pacote e decidir') : null,
        !ap && !ct.pacote_aprovado_em && !ct.assinado_em ? botao('Gerar o pacote de contratação…', { icone: 'files', on: { click: () => gerarPacote(k) } }) : null,
        ct.pacote_aprovado_em && !envios.length && !ct.assinado_em ? botao('Enviar para assinatura…', { variante: 'primario', escrita: true, advogada: true, icone: 'send', on: { click: () => enviarAssinaturaModal(k) } }) : null,
        !x && MODO_API ? el('p', { class: 'peq suave', text: 'Lendo o caso…' }) : null),
      folha,
      envios.length ? cartaoCaso('Quem falta assinar', 'users', faltam.length ? 'pendente' : null,
        el('ul', { slot: 'lista-linhas' }, envios.map((a) => {
          const [t, est, ic] = STATUS_ZAPSIGN[a.status] || [a.status || 'sem status', null, 'circle-dashed'];
          return el('li', {}, icone('file-text'), el('div', {}, el('div', { text: a.documento.replace(/\.md$/, '').replace(/-/g, ' ') }),
            el('div', { class: 'peq suave', text: [`enviado ${dataBR(a.criado_em)}`, a.assinado_em ? `assinado ${dataBR(a.assinado_em)}` : '', a.sandbox ? 'sandbox' : 'produção', a.arquivo_assinado ? 'PDF assinado na pasta' : ''].filter(Boolean).join(' · ') })), selo(t, est, ic));
        })),
        MODO_API ? botao('Atualizar status e baixar PDF', { variante: 'contorno', escrita: true, icone: 'refresh-cw', on: { click: () => fazer(`adv assinatura status --caso ${pasta} --baixar`, { acao: 'assinatura_status', caso: k.id }) } }) : null,
        el('p', { class: 'peq suave', text: 'Quem assina é o cliente (e a advogada, quando o modelo pede). Use "Atualizar status" para conferir a assinatura e baixar o PDF assinado.' })) : null,
      ct.pacote_documentos?.length ? cartaoCaso('Documentos do pacote', 'files', null,
        el('ul', { slot: 'lista-linhas' }, ct.pacote_documentos.map((d) => el('li', {}, icone('file-text'), el('div', { text: d.replace(/\.md$/, '').replace(/-/g, ' ') })))),
        ct.pacote_hash ? el('p', {}, comDica(el('span', { slot: 'hash', title: ct.pacote_hash, text: `Pacote: SHA-256 ${curtoHash(ct.pacote_hash)}` }), DICA_HASH)) : null) : null,
      hist.length ? cartaoCaso('Histórico', 'timeline', null, el('ol', { slot: 'timeline' }, hist.map((h) => el('li', { slot: 'timeline-item' }, el('span', { class: 'peq suave', text: dataBR(h.d) }), el('b', { 'aria-hidden': 'true' }),
        el('div', {}, el('div', { class: 'linha' }, icone(h.ic), h.t), h.sub ? el('div', { class: 'peq suave', text: h.sub }) : null))))) : null,
      cartaoCaso(MODO_API ? 'Rodar' : 'Pelo terminal', MODO_API ? 'play' : 'lock', null,
        ((linhas) => (linhas.length ? el('div', { slot: 'settings-section-content' }, linhas) : el('p', { class: 'peq suave', text: 'Nada a rodar agora: o pacote espera a decisão da advogada nas Aprovações.' })))([
          !ct.pacote_aprovado_em && !ap ? (MODO_API ? rodaLinha('Gerar o pacote', 'Gerar…', 'file-plus', () => gerarPacote(k)) : cmd('Gerar o pacote', `adv peca contratacao --caso ${pasta}`)) : null,
          ct.pacote_aprovado_em && !envios.length ? (MODO_API ? rodaLinha('Ver o que sairia', 'Ver a prévia', 'eye', () => previaAssinatura(k)) : cmd('Ver o que sairia', `adv assinatura preparar --caso ${pasta}`)) : null,
          ct.pacote_aprovado_em && !envios.length ? (MODO_API ? rodaLinha('Enviar ao ZapSign', 'Enviar…', 'send', () => enviarAssinaturaModal(k), { advogada: true, texto: 'só a advogada' }) : cmd('Enviar (advogada)', `adv assinatura enviar --caso ${pasta} --confirmar`, 'pelo terminal')) : null,
          envios.length ? (MODO_API ? rodaLinha('Atualizar o status', 'Atualizar', 'refresh-cw', () => fazer(`adv assinatura status --caso ${pasta} --baixar`, { acao: 'assinatura_status', caso: k.id })) : cmd('Atualizar o status', `adv assinatura status --caso ${pasta} --baixar`, 'pelo terminal')) : null].filter(Boolean)),
        el('p', { class: 'peq suave', text: 'O envio faz o ZapSign mandar o link ao cliente: exige confirmação da advogada (sandbox por padrão, salvo ZAPSIGN_AMBIENTE=producao).' })));
  }
  function enviarAssinaturaModal(k) {
    const conf = el('input', { type: 'checkbox', required: true });
    const prod = el('input', { type: 'checkbox' });
    dialogo({
      titulo: 'Enviar pacote para assinatura (ZapSign)',
      descricao: 'O ZapSign enviará os links de assinatura ao cliente (WhatsApp ou e-mail) e à advogada. Requer ZAPSIGN_API_TOKEN configurado.',
      campos: [fichasDeCasos([k]),
        el('label', { class: 'linha' }, conf, 'Confirmo o envio do pacote aprovado para assinatura no ZapSign'),
        el('label', { class: 'linha peq suave' }, prod, 'Forçar ambiente de PRODUÇÃO (validade jurídica; desmarcado usa ZAPSIGN_AMBIENTE / sandbox)')],
      confirmar: 'Enviar ao ZapSign',
      comando: () => `adv assinatura enviar --caso casos/${k.id} --confirmar${prod.checked ? ' --producao' : ''}`,
      pedido: () => ({ acao: 'assinatura_enviar', caso: k.id, confirmar: conf.checked, producao: prod.checked }),
    });
  }
  /** Prévia do que iria ao ZapSign: documentos, quantas pessoas assinam e avisos (sem nomes; nada é enviado). */
  async function previaAssinatura(k) {
    let r;
    try { r = await fazer(`adv assinatura preparar --caso casos/${k.id}`, { acao: 'assinatura_preparar', caso: k.id }); } catch { return; }
    if (!r) return;
    const x = r.resultado || {};
    const d = el('dialog', { slot: 'dialog', 'aria-labelledby': 'dlg-t' }, el('form', { method: 'dialog' },
      el('div', { slot: 'dialog-corpo' }, el('h2', { id: 'dlg-t', text: 'O que iria para assinatura' }), el('p', { class: 'suave', text: `${semFict(k.apelido)}. Nada foi enviado: o envio é da advogada, no terminal.` }),
        el('ul', { slot: 'lista-linhas' }, (x.documentos || []).map((doc) => el('li', {}, icone('file-text'), el('div', {}, el('strong', { text: doc.nome }), el('div', { class: 'peq suave', text: `${doc.assinantes} pessoa${doc.assinantes === 1 ? '' : 's'} assina${doc.assinantes === 1 ? '' : 'm'}` }))))),
        ...(x.avisos || []).map((a) => el('p', { class: 'peq linha', 'data-estado': 'pendente' }, icone('triangle-exclamation-point'), a))),
      el('div', { slot: 'dialog-pe' }, el('button', { slot: 'button', 'data-variante': 'primario', type: 'submit' }, 'Fechar'))));
    d.addEventListener('close', () => d.remove());
    document.body.append(d); d.showModal();
  }
  /** "Gerar o pacote de contratação" (item 65): no servidor gera pela ação contratacao_gerar; no protótipo, o comando. */
  function gerarPacote(k) {
    const jud = el('input', { type: 'checkbox', checked: k.fase === 'judicial' });
    const data = el('input', { type: 'date', value: HOJE });
    dialogoComando({ titulo: 'Gerar o pacote de contratação', descricao: `${semFict(k.apelido)}: contrato, procuração do INSS, hipossuficiência e termo LGPD${k.fase === 'judicial' ? ', e a procuração judicial' : ''}.`,
      campos: [el('label', { slot: 'checkbox-rotulo' }, jud, 'Incluir a procuração judicial'), campo('Data do pacote', data)],
      montar: () => ['adv peca contratacao', `--caso casos/${k.id}`, jud.checked ? '--judicial' : '', data.value && data.value !== HOJE ? `--data ${data.value}` : ''].filter(Boolean).join(' '),
      aviso: 'Depois, o pacote aparece nas Aprovações para a advogada ler e aprovar. Lacunas ficam marcadas.',
      rodar: { rotulo: 'Gerar o pacote', icone: 'file-plus', pedido: () => ({ acao: 'contratacao_gerar', caso: k.id, ...(jud.checked ? { judicial: true } : {}), ...(data.value && data.value !== HOJE ? { data: data.value } : {}) }) } });
  }
  const ACAO_HISTORICO = { editar: 'Editou', campo: 'Mudou o cadastro', excluir: 'Mandou para a lixeira', restaurar: 'Restaurou', renomear: 'Renomeou', mover: 'Moveu', apagar: 'Apagou de vez' };
  function linhaReal(k, x) {
    const itens = [
      ...x.historico.map((h) => ({ data: h.data, tipo: 'etapa', ic: 'kanban', t: `Passou de ${nomeEtapa(h.de).toLowerCase()} para ${nomeEtapa(h.para).toLowerCase()}`, sub: h.nota })),
      ...x.anotacoes.map((a) => ({ data: a.data, tipo: ['prazo', 'agenda'].includes(a.tipo) ? 'prazo' : ['intimacao', 'movimento', 'aviso'].includes(a.tipo) ? 'vigia' : 'nota', ic: { prazo: 'hourglass', agenda: 'calendar', intimacao: 'scale', movimento: 'gavel', aviso: 'bell', documento: 'file-plus' }[a.tipo] || 'sticky-note', t: a.texto, sub: [a.tipo !== 'nota' ? a.tipo : '', semFict(a.por)].filter(Boolean).join(' · '), acoes: acoesDoItem(k, a.item, () => editarAnotacao(k, a)) })),
      // Lote B: edições, exclusões e restaurações (historico.jsonl do caso), com de e para.
      ...(x.edicoes || []).map((h) => ({ data: h.em, tipo: 'edicao', ic: { editar: 'pencil', campo: 'pencil', excluir: 'trash', restaurar: 'undo-2', renomear: 'pencil', mover: 'folder-open', apagar: 'trash' }[h.acao] || 'pencil',
        t: `${ACAO_HISTORICO[h.acao] || h.acao}: ${h.alvo}${h.campo ? ` · ${h.campo}` : ''}`, sub: [h.de !== undefined && h.para !== undefined ? `de “${resumoValor(h.de)}” para “${resumoValor(h.para)}”` : h.para !== undefined ? resumoValor(h.para) : '', h.motivo, semFict(h.por)].filter(Boolean).join(' · ') })),
      ...(x.criado_em ? [{ data: x.criado_em, tipo: 'etapa', ic: 'folder-open', t: 'Caso aberto', sub: '' }] : []),
    ].sort((a, b) => String(b.data).localeCompare(String(a.data)));
    if (!itens.length) return vazio('Sem histórico registrado.');
    const f = E.tipoLinha || '';
    const vis = itens.filter((i) => !f || i.tipo === f);
    return el('div', { style: 'padding:12px 16px;display:grid;grid-template-columns:minmax(0,1fr);gap:10px' },
      el('div', { slot: 'toggle-group', 'data-quebra': true, role: 'group', 'aria-label': 'Filtrar a linha do tempo' }, TIPOS_LINHA.map(([v, t]) => { const n = v ? itens.filter((i) => i.tipo === v).length : itens.length;
        return el('button', { type: 'button', 'aria-pressed': String(f === v), disabled: !n, on: { click: () => { E.tipoLinha = v; conteudo(rota()); } } }, t, ' ', contagem(n)); })),
      el('ol', { slot: 'timeline', 'aria-label': 'Linha do tempo' }, vis.map((i) => el('li', { slot: 'timeline-item' }, el('span', { class: 'peq suave', text: dataBR(i.data) }), el('b', { 'aria-hidden': 'true' }),
        el('div', {}, el('div', { class: 'linha' }, icone(i.ic), el('span', { text: i.t }), i.acoes || null), i.sub ? el('div', { class: 'peq suave', text: i.sub }) : null)))));
  }
  function casoDocumentos(k) {
    const base = [['Documento de identidade', 'documento', '18/11'], ['CNIS', 'documento', '20/11'], ['Comprovante de residência', 'documento', '20/11']];
    if (['contratacao', 'contato', 'triagem', 'viabilidade'].includes(k.etapa)) base.length = 1;
    if (k.assinatura === 'assinado') base.push(['Contrato de honorários (assinado)', 'contrato', '24/11']);
    const novos = Array.from({ length: k.documento_novo || 0 }, (_, i) => [i ? 'Conta de luz' : 'CNIS atualizado', 'novo', 'hoje']);
    const linhas = [...novos, ...base].map(([n, t, d]) => el('li', {}, icone(t === 'contrato' ? 'signature' : 'file-text'), el('div', {}, el('div', { text: n }), el('div', { class: 'peq suave', text: `recebido ${d}` })),
      t === 'novo' ? selo('Novo', 'novo', 'file-plus') : t === 'contrato' ? selo('Assinado', 'assinado', 'check') : null));
    const faltas = (k.documentos_pendentes || []).map((n) => el('li', {}, icone('circle-dashed'), el('div', {}, el('div', { text: n }), el('div', { class: 'peq suave', text: 'pedido ao cliente' })), selo('Falta')));
    return el('div', { slot: 'case-grid' },
      cartaoCaso('Na pasta do caso', 'folder-open', null, el('ul', { slot: 'lista-linhas' }, linhas), el('p', { class: 'peq suave', text: MODO_API ? 'Os arquivos ficam guardados só na pasta do caso (acesso protegido pela sessão).' : 'No servidor, envie, abra ou baixe cada arquivo diretamente pela pasta do caso.' })),
      cartaoCaso('Faltam', 'files', null, faltas.length ? el('ul', { slot: 'lista-linhas' }, faltas) : el('p', { class: 'suave', text: 'Nada pendente.' }),
        k.documento_novo ? botao('Organizar os novos', { escrita: true, icone: 'files', on: { click: () => fazer('adv organizar', { acao: 'organizar' }) } }) : null));
  }
  function casoPrazos(k) {
    const itens = [];
    if (k.prazo) itens.push(el('li', {}, icone('hourglass'), el('div', {}, el('div', { text: k.prazo.descricao }), el('div', { class: 'peq suave', text: `${curta(k.prazo.data)} · ${k.prazo.conferido ? 'conferido' : 'estimado, sem conferência'}` })), selo(quando(k.prazo.data), k.prazo.nivel === 'urgente' ? 'urgente' : null)));
    if (k.agenda) itens.push(el('li', {}, icone('calendar'), el('div', {}, el('div', { text: k.agenda.tipo }), el('div', { class: 'peq suave', text: curta(k.agenda.data) })), selo(quando(k.agenda.data))));
    if (k.proxima_acao?.descricao) itens.push(el('li', {}, icone('clock'), el('div', {}, el('div', { text: `Próxima ação: ${k.proxima_acao.descricao}` }), el('div', { class: 'peq suave', text: semFict(k.proxima_acao.responsavel) })), selo(quando(k.proxima_acao.data), acaoVencida(k) ? 'urgente' : null)));
    if (!itens.length) return vazio('Nenhum prazo nem compromisso neste caso.', pedirALia(`Quais prazos, compromissos e próxima ação o caso @${semFict(k.apelido).replace(/\s+/g, '-')} deveria ter agora?`, el('div', { class: 'linha' }, botao('Lançar prazo', { variante: 'contorno', icone: 'hourglass', on: { click: () => lancarPrazo(k) } }), botao('Remarcar ação', { escrita: true, icone: 'calendar', on: { click: () => remarcar([k]) } }))), 'os prazos lançados no caso, os compromissos da agenda e a próxima ação, do mais próximo ao mais distante.');
    return el('div', { slot: 'case-grid' }, cartaoCaso('Prazos, compromissos e ações', 'calendar-clock', null, el('ul', { slot: 'lista-linhas' }, itens),
      el('p', { class: 'peq suave', text: 'Prazo é estimativa até alguém conferir: feriado local e portaria de suspensão não entram na conta.' }),
      el('div', {}, botao('Lançar prazo', { icone: 'hourglass', on: { click: () => lancarPrazo(k) } }))));
  }
  function casoDecisoes(k) {
    const etapas = Object.keys(N.ETAPAS);
    const pos = etapas.indexOf(k.etapa);
    return el('div', { slot: 'case-grid' }, Object.entries(N.PORTOES).map(([e, p]) => {
      const i = etapas.indexOf(e);
      const feito = pos > i;
      const agora = pos === i;
      return cartaoCaso(`${p.nome}: ${nomeEtapa(e)}`, 'stamp', agora && k.aprovacao ? 'pendente' : null,
        el('p', { class: 'suave', text: `Quem decide: ${p.o_que}.` }),
        feito ? el('p', {}, selo('Decidido', 'assinado', 'check'), ` ${e === 'viabilidade' ? 'aceitar · ' : ''}por ${semFict(k.responsavel) || 'advogada'}`)
          : agora ? el('a', { slot: 'button', 'data-variante': 'primario', href: `#/aprovacoes/pendentes/${k.aprovacao}`, style: 'justify-self:start' }, icone('file-pen-line'), 'Ver e decidir')
            : el('p', { class: 'peq suave', text: 'Ainda não chegou nesta etapa.' }));
    }));
  }
  function casoLinha(k) {
    const etapas = Object.keys(N.ETAPAS);
    const pos = etapas.indexOf(k.etapa);
    const itens = [];
    for (let i = pos; i >= 0; i--) {
      const d = new Date(Date.parse(`${HOJE}T12:00:00Z`) - ((pos - i) * 4 + (k.parado_dias || 0)) * 86_400_000).toISOString().slice(0, 10);
      itens.push(el('li', { slot: 'timeline-item' }, el('span', { class: 'peq suave', text: curta(d) }), el('b', { 'aria-hidden': 'true' }),
        el('div', {}, el('div', { text: i === 0 ? 'Caso aberto (contato)' : `Passou para ${nomeEtapa(etapas[i]).toLowerCase()}` }), N.PORTOES[etapas[i - 1]] ? el('div', { class: 'peq suave', text: `${N.PORTOES[etapas[i - 1]].nome} decidido pela advogada` }) : null)));
    }
    return el('ol', { slot: 'timeline', 'aria-label': 'Linha do tempo' }, el('li', { slot: 'timeline-item' }, el('span', { class: 'peq suave', text: 'fase 1' }), el('b', { 'aria-hidden': 'true' }), el('div', { class: 'suave', text: 'Datas de exemplo; na fase 1 vêm do histórico do caso.json.' })), itens);
  }

  // ---------- Hoje ----------
  /** O dia da advogada: números, até 3 coisas que pedem ela agora e o resto em cartões; o que está vazio vira "Em dia". */
  /**
   * Hoje (item 103, pedido do dono): prático e limpo. Ordem de leitura: números → "Faça agora" (lista única por
   * prioridade, no máximo 5) → duas colunas (o dia e os próximos dias | WhatsApp, aprovações, vigia) → rotina recolhida.
   * Nada aparece duas vezes: o que está em "Faça agora" sai dos blocos de baixo.
   */
  function telaHoje() {
    const ag0 = dadosAgenda();
    const advogada = !MODO_API || SESSAO?.papel === 'advogada';
    const eu = semFict(D.usuario?.nome || '');
    const so = Boolean(E.soMinhas);
    const meuCaso = (id) => { const k = caso(id); return !so || (k && (semFict(k.responsavel) === eu || semFict(k.proxima_acao?.responsavel || '') === eu)); };
    const ag = { prazos: ag0.prazos.filter((p) => meuCaso(p.caso)), agenda: ag0.agenda.filter((e) => meuCaso(e.caso)) };
    const casosVis = ativos().filter((c) => meuCaso(c.id));
    const urgentes = ag.prazos.filter((p) => p.nivel === 'urgente').sort((a, b) => a.vencimento.localeCompare(b.vencimento));
    const naFila = D.contatos.filter((c) => c.estado === 'pessoa' || (so && c.estado === 'equipe' && semFict(c.com || '') === eu)).sort((a, b) => Number(b.urgente) - Number(a.urgente));
    const compHoje = ag.agenda.filter((e) => e.data === HOJE);
    const vencidas = casosVis.filter(acaoVencida);
    const aprov = pendentes().filter((a) => !so || meuCaso(a.caso));
    const vigia = D.dia?.vigia || [];
    const dia = D.dia || {};

    // 1. Faça agora: o que tem consequência hoje, em ordem (prazo urgente, cliente urgente, decisão da advogada, ação vencida, data a confirmar).
    const agora = [
      ...urgentes.map((p) => ({ chave: `p|${p.caso}|${p.descricao}`, ic: 'hourglass', est: 'urgente', t: p.descricao, sub: semFict(p.apelido), quando: quando(p.vencimento), href: `#/casos/${encodeURIComponent(p.caso)}/prazos` })),
      ...naFila.filter((c) => c.urgente).map((c) => ({ chave: `c|${c.id}`, ic: 'message-circle', est: 'urgente', t: `${semFict(c.nome)} espera uma pessoa`, sub: N.MOTIVOS[c.motivo] || c.motivo || '', quando: c.ultima, href: `#/atendimento/pessoa/${c.id}` })),
      ...(advogada ? aprov.map((a) => ({ chave: `a|${a.id}`, ic: 'stamp', est: 'pendente', t: a.portao ? `Decidir o portão ${a.portao}: ${a.titulo.toLowerCase()}` : `Decidir: ${a.titulo.toLowerCase()}`, sub: semFict(a.quem), quando: a.desde, href: `#/aprovacoes/pendentes/${encodeURIComponent(a.id)}` })) : []),
      ...vencidas.map((c) => ({ chave: `v|${c.id}`, ic: 'clock', est: 'urgente', t: c.proxima_acao.descricao, sub: semFict(c.apelido), quando: quando(c.proxima_acao.data), href: `#/casos/${encodeURIComponent(c.id)}` })),
      ...ag.agenda.filter((e) => e.a_confirmar).map((e) => ({ chave: `d|${e.caso}|${e.data}`, ic: 'calendar', est: 'pendente', t: `Confirmar a data: ${e.tipo}`, sub: semFict(e.apelido), quando: quando(e.data), href: '#/prazos/agenda' })),
    ];
    const MAX = 5;
    const mostrados = E.agoraTudo ? agora : agora.slice(0, MAX);
    const vistos = new Set(mostrados.map((x) => x.chave));

    const numero = (n, t, href, est) => el('a', { slot: 'hoje-numero', href, 'data-estado': n && est ? est : null }, el('strong', { text: String(n) }), el('span', { text: t }));
    // `noAgora`: quantos deste tipo já estão em "Faça agora" e por isso saem do cartão; o cabeçalho diz, para o número
    // bater com o do topo (auditoria de 05/12/2026: o topo dizia 4 aguardam e o cartão, 3).
    const bloco = (titulo, ic, itens, { href, vazioTexto, n, noAgora } = {}) => el('section', { slot: 'hoje-bloco', 'aria-label': titulo },
      el('header', {}, icone(ic), el('h2', { text: titulo }), n ? contagem(n) : null, noAgora ? el('span', { class: 'peq suave', text: `+ ${noAgora} em Faça agora` }) : null, href && itens.length ? el('a', { href, class: 'peq link-caso' }, 'ver tudo') : null),
      itens.length ? el('ul', { slot: 'hoje-itens' }, itens) : el('p', { class: 'peq suave', text: vazioTexto || 'Nada por aqui.' }));
    const item = ({ ic, est, t, sub, href, direita }) => el('li', { 'data-estado': est || null }, el('a', { href },
      el('span', { slot: 'hoje-item-icone' }, icone(ic)), el('span', { slot: 'hoje-item-texto' }, el('span', { text: t }), sub ? el('span', { class: 'peq suave', text: sub }) : null),
      direita ? el('span', { slot: 'hoje-item-direita', text: direita }) : null));

    // 2. O dia, hora a hora (compromissos, prazos e ações de hoje).
    const doDia = [
      ...compHoje.map((e) => ({ h: e.hora || '', ic: 'calendar', t: `${e.tipo}${e.local ? ` · ${e.local}` : ''}`, sub: semFict(e.apelido), est: e.a_confirmar ? 'pendente' : null, href: '#/prazos/agenda' })),
      ...ag.prazos.filter((p) => p.vencimento === HOJE).map((p) => ({ h: '', ic: 'hourglass', t: `Prazo: ${p.descricao}`, sub: semFict(p.apelido), est: 'urgente', href: `#/casos/${encodeURIComponent(p.caso)}/prazos` })),
      ...casosVis.filter((c) => c.proxima_acao?.data === HOJE).map((c) => ({ h: '', ic: 'clock', t: c.proxima_acao.descricao, sub: `${semFict(c.apelido)} · ${semFict(c.proxima_acao.responsavel) || 'sem responsável'}`, est: null, href: `#/casos/${encodeURIComponent(c.id)}` })),
    ].sort((a, b) => (a.h || '99').localeCompare(b.h || '99'));
    const linhaDoDia = doDia.length ? el('ol', { slot: 'hoje-linha' }, doDia.map((x, i) => el('li', { 'data-estado': x.est }, el('span', { slot: 'hoje-hora', text: x.h || (i && !doDia[i - 1].h ? '' : 'dia todo') }), el('b', { 'aria-hidden': 'true' }),
      el('div', {}, el('a', { href: x.href, class: 'link-caso' }, x.t), el('div', { class: 'peq suave', text: x.sub }))))) : null;

    // 3. Próximos 7 dias (sem hoje e sem o que já está em "Faça agora").
    const ate7 = somaDias(HOJE, 7);
    const proximos = [
      ...ag.prazos.filter((p) => p.vencimento > HOJE && p.vencimento <= ate7 && !vistos.has(`p|${p.caso}|${p.descricao}`)).map((p) => ({ d: p.vencimento, ic: 'hourglass', est: !p.conferido ? 'pendente' : null, t: p.descricao, sub: `${semFict(p.apelido)}${p.conferido ? '' : ' · sem conferência'}`, href: `#/casos/${encodeURIComponent(p.caso)}/prazos` })),
      ...ag.agenda.filter((e) => e.data > HOJE && e.data <= ate7 && !e.a_confirmar).map((e) => ({ d: e.data, ic: 'calendar', est: avisoDevido(e) ? 'pendente' : null, t: `${e.tipo}${e.hora ? ` às ${e.hora}` : ''}`, sub: `${semFict(e.apelido)}${avisoDevido(e) ? ` · avisar o cliente (${avisoDevido(e) === '7d' ? '7 dias' : '1 dia'})` : ''}`, href: '#/prazos/agenda' })),
    ].sort((a, b) => a.d.localeCompare(b.d));

    // Coluna da direita: WhatsApp, aprovações, vigia (sem repetir o que já está em "Faça agora").
    const fila = naFila.filter((c) => !vistos.has(`c|${c.id}`));
    const aprovRest = aprov.filter((a) => !(advogada && vistos.has(`a|${a.id}`)));
    const acima = casosVis.filter(acimaDaMeta);
    const semAcao = casosVis.filter((c) => !c.proxima_acao?.descricao);

    const rotina = acima.length + semAcao.length;
    // A Vigia entra na coluna que tiver menos linhas.
    const linhasEsquerda = doDia.length + Math.min(proximos.length, 7);
    const linhasDireita = Math.min(fila.length, 4) + Math.min(aprovRest.length, 4) + Math.min((D.pedidos || []).length, 4);
    const vigiaNaDireita = linhasDireita < linhasEsquerda;
    const blocoVigia = bloco('Vigia (24 h)', 'scale', vigia.slice(0, 4).map((a) => item({ ic: a.tipo === 'intimacao' ? 'scale' : 'info', est: a.nivel === 'alto' ? 'pendente' : null, t: String(a.texto).replace(/\s*\((?:rode )?adv [^)]*\)/g, ''), sub: { intimacao: 'Intimação', movimento: 'Movimento', prazo: 'Prazo', direito: 'Direito', backup: 'Backup' }[a.tipo] || a.tipo, href: a.caso ? `#/casos/${encodeURIComponent(a.caso)}` : '#/prazos/intimacoes', direita: new Date(a.em).toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' }) })), { href: '#/prazos/intimacoes', n: vigia.length, vazioTexto: 'Sem novidade da vigia.' });
    return el('div', { slot: 'hoje' },
      el('header', { slot: 'hoje-cabecalho' },
        el('div', {}, el('h1', { text: `${dia.saudacao || 'Olá'}${dia.advogado ? `, ${semFict(dia.advogado)}` : D.usuario?.nome ? `, ${semFict(D.usuario.nome)}` : ''}` }),
          el('p', { class: 'suave linha' }, `${dia.extenso || curta(HOJE)}${dia.dia_util === false ? ` · não é dia útil${dia.motivo_nao_util ? ` (${dia.motivo_nao_util})` : ''}` : ''}`, sobreTela('hoje'))),
        el('div', { slot: 'toggle-group', role: 'group', 'aria-label': 'Mostrar' }, [[false, 'Escritório'], [true, 'Só as minhas']].map(([v, t]) =>
          el('button', { type: 'button', 'aria-pressed': String(so === v), on: { click: () => { E.soMinhas = v; conteudo(rota()); } } }, icone(v ? 'user' : 'users'), t)))),
      el('nav', { slot: 'hoje-numeros', 'aria-label': 'Resumo' },
        numero(urgentes.length, 'prazos urgentes', '#/prazos/urgentes', 'urgente'),
        numero(vencidas.length, 'ações vencidas', '#/casos/urgentes', 'urgente'),
        numero(aprov.length, advogada ? 'aguardam você' : 'aguardam a advogada', '#/aprovacoes/pendentes', 'pendente'),
        numero(naFila.length, 'no WhatsApp', '#/atendimento/pessoa', naFila.some((c) => c.urgente) ? 'urgente' : 'pendente'),
        numero(compHoje.length, 'compromissos hoje', '#/prazos/agenda', null)),
      el('section', { slot: 'hoje-agora', 'aria-label': 'Faça agora' },
        el('header', {}, el('h2', { text: 'Faça agora' }), agora.length ? el('span', { class: 'peq suave', text: agora.length > MAX ? `${mostrados.length} de ${agora.length}, por prioridade` : 'por prioridade' }) : null),
        agora.length ? el('ol', { slot: 'hoje-itens', 'data-destaque': true }, mostrados.map((x) => item({ ...x, direita: x.quando })))
          : el('p', { slot: 'hoje-tudo-certo' }, icone('circle-check'), 'Nada urgente agora.'),
        agora.length > MAX ? botao(E.agoraTudo ? 'Mostrar só os 5 primeiros' : `Ver mais ${agora.length - MAX}`, { variante: 'fantasma', compacto: true, icone: E.agoraTudo ? 'chevron-up' : 'chevron-down', on: { click: () => { E.agoraTudo = !E.agoraTudo; conteudo(rota()); } } }) : null),
      el('div', { slot: 'hoje-colunas' },
        el('div', { slot: 'hoje-coluna' },
          el('section', { slot: 'hoje-bloco', 'aria-label': 'Hoje, hora a hora' },
            el('header', {}, icone('calendar-clock'), el('h2', { text: 'Hoje, hora a hora' }), doDia.length ? contagem(doDia.length) : null, el('a', { href: '#/prazos/agenda', class: 'peq link-caso' }, 'agenda')),
            linhaDoDia || el('p', { class: 'peq suave', text: 'Nada marcado para hoje.' })),
          bloco('Próximos 7 dias', 'calendar-days', proximos.slice(0, 7).map((x) => item({ ...x, direita: quando(x.d) })), { href: '#/prazos/agenda', n: proximos.length, vazioTexto: 'Nada nos próximos 7 dias.' }),
          vigiaNaDireita ? null : blocoVigia),
        el('div', { slot: 'hoje-coluna' },
          bloco('WhatsApp', 'message-circle', fila.slice(0, 4).map((c) => item({ ic: 'message-circle', est: c.urgente ? 'urgente' : null, t: semFict(c.nome), sub: N.MOTIVOS[c.motivo] || c.previa || '', href: `#/atendimento/pessoa/${c.id}`, direita: c.ultima })), { href: '#/atendimento/pessoa', n: fila.length, noAgora: naFila.length - fila.length, vazioTexto: 'Ninguém mais esperando.' }),
          bloco(advogada ? 'Aguardam você' : 'Aguardam a advogada', 'stamp', aprovRest.slice(0, 4).map((a) => item({ ic: 'stamp', est: null, t: a.portao ? `Portão ${a.portao}: ${a.titulo}` : a.titulo, sub: semFict(a.quem), href: `#/aprovacoes/pendentes/${encodeURIComponent(a.id)}`, direita: a.desde })), { href: '#/aprovacoes/pendentes', n: aprovRest.length, noAgora: aprov.length - aprovRest.length, vazioTexto: advogada && aprov.length ? 'As decisões estão em "Faça agora".' : 'Nada esperando.' }),
          (D.pedidos || []).length ? bloco('Pedidos à equipe', 'sparkles', D.pedidos.slice(0, 4).map((p) => item({ ic: 'sparkles', est: null, t: `${nomePedido(p).replace(/^Especialista: /, '')}${p.texto ? `: ${p.texto}` : ''}`, sub: `${semFict(p.apelido)} · pedido por ${semFict(p.por)}`, href: `#/casos/${encodeURIComponent(p.caso)}/equipe`, direita: new Date(p.em).toLocaleDateString('pt-BR', { day: '2-digit', month: '2-digit' }) })), { n: D.pedidos.length }) : null,
          vigiaNaDireita ? blocoVigia : null)),
      rotina ? el('details', { slot: 'hoje-rotina' }, el('summary', {}, icone('list'), `Rotina: ${acima.length} acima da meta da etapa · ${semAcao.length} sem próxima ação`),
        el('div', { slot: 'hoje-colunas' },
          bloco('Acima da meta da etapa', 'hourglass', acima.slice(0, 6).map((c) => item({ ic: 'hourglass', est: 'pendente', t: semFict(c.apelido), sub: `${nomeEtapa(c.etapa)} · meta ${emDias(c.meta ?? '—')}`, href: `#/casos/${encodeURIComponent(c.id)}`, direita: `${emDias(c.parado_dias)}` })), { href: '#/casos/parados', n: acima.length }),
          bloco('Sem próxima ação', 'circle-dashed', semAcao.slice(0, 6).map((c) => item({ ic: 'circle-dashed', t: semFict(c.apelido), sub: `${nomeBeneficio(c.beneficio)} · ${nomeEtapa(c.etapa)}`, href: `#/casos/${encodeURIComponent(c.id)}` })), { href: '#/casos/sem-acao', n: semAcao.length }))) : null,
      MODO_API && dia.intimacoes_lidas === false ? el('p', { class: 'peq suave', text: 'Intimações do DJEN: o painel não consulta a rede. Elas entram quando a rotina de intimações roda (Gestão › Rotinas).' }) : null);
  }

  // ---------- Agenda e prazos ----------
  /** Agenda e prazos da janela de 14 dias. No protótipo (sem essas listas), saem dos casos. */
  function dadosAgenda() {
    if (D.agenda && D.prazos) return { agenda: D.agenda, prazos: D.prazos };
    return {
      agenda: D.casos.filter((c) => c.agenda).map((c) => ({ caso: c.id, apelido: c.apelido, tipo: c.agenda.tipo, tipo_id: 'outro', data: c.agenda.data, hora: '', local: '', a_confirmar: false, avisado_7d: diasAte(c.agenda.data) > 7, avisado_1d: false, faltam: diasAte(c.agenda.data) })),
      prazos: D.casos.filter((c) => c.prazo).map((c) => ({ caso: c.id, apelido: c.apelido, descricao: c.prazo.descricao, vencimento: c.prazo.data, interno: '', origem: '', conferido: c.prazo.conferido, faltam: diasAte(c.prazo.data), nivel: c.prazo.nivel })),
    };
  }
  function telaAgenda(filtro) {
    const f = FILTROS_PRAZO[filtro] || FILTROS_PRAZO.agenda;
    const ag = dadosAgenda();
    const limite = new Date(Date.parse(`${HOJE}T12:00:00Z`) + 14 * 86_400_000).toISOString().slice(0, 10);
    let itens = [
      ...ag.agenda.map((e) => ({ tipo: 'compromisso', data: e.data, ordem: e.hora || '99', e })),
      ...ag.prazos.map((p) => ({ tipo: 'prazo', data: p.vencimento, ordem: '00', p })),
      ...(filtro === 'agenda' ? D.casos.filter((c) => c.etapa !== 'encerrado' && c.proxima_acao?.descricao && c.proxima_acao.data && c.proxima_acao.data <= limite).map((c) => ({ tipo: 'acao', data: c.proxima_acao.data, ordem: '50', c })) : []),
    ].filter(f.fn);
    // Um filtro só (redesenho de 03/12/2026): chips de tipo com contagem e a pessoa. O tipo de compromisso só aparece
    // com "Compromissos" escolhido.
    const pessoa = filtro === 'agenda' ? (E.pessoaAgenda || '') : '';
    if (pessoa) itens = itens.filter((i) => respDoItem(i) === pessoa);
    const contaTipo = (t) => itens.filter((i) => t === 'tudo' || i.tipo === t).length;
    const so = filtro === 'agenda' ? (E.filtroAgenda || 'tudo') : 'tudo';
    if (so !== 'tudo') itens = itens.filter((i) => i.tipo === so);
    const tipoAg = filtro === 'agenda' && so === 'compromisso' ? (E.tipoAgenda || '') : '';
    if (tipoAg) itens = itens.filter((i) => i.tipo === 'compromisso' && i.e.tipo_id === tipoAg);
    const visao = filtro === 'agenda' ? (E.agendaVisao || 'lista') : 'lista';
    itens.sort((a, b) => a.data.localeCompare(b.data) || a.ordem.localeCompare(b.ordem));
    // Grupos: Vencidos · Hoje · Amanhã · Esta semana · Depois; as próximas ações internas que não venceram vão para
    // "Ações da equipe", recolhido no começo (o prazo processual e o compromisso vêm antes).
    const fimSemana = somaDias(HOJE, 6 - ((new Date(`${HOJE}T12:00:00Z`).getUTCDay() + 6) % 7));
    const grupoDe = (i) => (i.data < HOJE ? 'vencidos' : i.tipo === 'acao' && so === 'tudo' ? 'acoes' : i.data === HOJE ? 'hoje' : diasAte(i.data) === 1 ? 'amanha' : i.data <= fimSemana ? 'semana' : 'depois');
    const ORDEM_GRUPOS = ['vencidos', 'hoje', 'amanha', 'semana', 'depois', 'acoes'];
    const grupos = ORDEM_GRUPOS.map((chave) => ({ chave, itens: itens.filter((i) => grupoDe(i) === chave) })).filter((g) => g.itens.length);
    const tituloGrupo = (k) => ({ vencidos: 'Vencidos', hoje: 'Hoje', amanha: 'Amanhã', semana: 'Esta semana', depois: 'Depois', acoes: 'Ações da equipe' })[k];
    const chip = (v, t) => el('button', { type: 'button', slot: 'filter-pill', 'aria-pressed': String(so === v), on: { click: () => { E.filtroAgenda = v; conteudo(rota()); } } }, t, ' ', contagem(contaTipo(v)));
    const barra = el('div', { slot: 'toolbar' }, el('h1', { text: filtro === 'agenda' ? 'Agenda' : f.titulo }),
      filtro !== 'agenda' ? el('div', { slot: 'filter-pills' }, el('a', { slot: 'filter-pill', href: '#/prazos/agenda', title: 'Limpar filtro e ver toda a agenda (14 dias)' }, icone('arrow-left'), 'Toda a agenda')) : null,
      filtro === 'agenda' ? el('div', { slot: 'filter-pills', role: 'group', 'aria-label': 'Mostrar' }, chip('tudo', 'Tudo'), chip('prazo', 'Prazos'), chip('compromisso', 'Compromissos'), chip('acao', 'Ações')) : null,
      so === 'compromisso' ? el('select', { slot: 'select', 'data-tamanho': 'm', 'aria-label': 'Tipo de compromisso', on: { change: (e) => { E.tipoAgenda = e.target.value; conteudo(rota()); } } },
        [['', 'Todos os tipos'], ...Object.entries(N.COMPROMISSOS)].map(([v, t]) => el('option', { value: v, text: t, selected: (E.tipoAgenda || '') === v }))) : null,
      filtro === 'agenda' ? el('select', { slot: 'select', 'data-tamanho': 'm', 'aria-label': 'Pessoa', on: { change: (e) => { E.pessoaAgenda = e.target.value; conteudo(rota()); } } },
        [['', 'Toda a equipe'], ...D.equipe.map((p) => [p, semFict(p)])].map(([v, t]) => el('option', { value: v, text: t, selected: pessoa === v }))) : null,
      el('span', { class: 'espaco' }),
      filtro === 'agenda' ? el('div', { slot: 'toggle-group', role: 'group', 'aria-label': 'Visão da agenda' },
        [['lista', 'Lista', 'list'], ['semana', 'Semana', 'calendar-days'], ['mes', 'Mês', 'calendar']].map(([v, t, ic]) => el('button', { type: 'button', 'aria-pressed': String(visao === v), 'aria-label': t, title: t, on: { click: () => { E.agendaVisao = v; conteudo(rota()); } } }, icone(ic), el('span', { class: 'rotulo-largo' }, t)))) : null,
      filtro === 'agenda' ? botao('Google Agenda', { escrita: true, variante: 'fantasma', icone: 'calendar-days', compacto: true, on: { click: previaGoogle } }) : null,
      botao('Novo compromisso', { variante: 'primario', icone: 'plus', compacto: true, on: { click: () => novoCompromisso() } }));
    E.agendaRecolhidos ||= new Set(['acoes']);
    E.grupoAgenda = null;
    const lista = grupos.length ? el('div', { slot: 'agenda-lista' }, grupos.map((g) => { const fechado = E.agendaRecolhidos.has(g.chave);
      return el('section', { slot: 'agenda-dia', 'aria-label': tituloGrupo(g.chave), 'data-fechado': fechado || null },
        el('h2', { slot: 'agenda-dia-titulo', 'data-estado': g.chave === 'vencidos' ? 'urgente' : null }, el('button', { type: 'button', 'aria-expanded': String(!fechado), on: { click: () => { fechado ? E.agendaRecolhidos.delete(g.chave) : E.agendaRecolhidos.add(g.chave); conteudo(rota()); } } }, icone(fechado ? 'chevron-right' : 'chevron-down'), tituloGrupo(g.chave)), contagem(g.itens.length, g.chave === 'vencidos' ? 'urgente' : null)),
        fechado ? null : el('ul', { slot: 'agenda-linhas' }, g.itens.map((i) => itemAgenda(i, g.chave)))); }))
      : vazio(filtro === 'agenda' ? 'Nada marcado para os próximos 14 dias.' : 'Nenhum prazo nesta lista.');
    if (visao !== 'lista') return [barra, E.googlePlano ? cartaoGoogle() : null, gradeAgenda(itens, visao)];
    return [barra, E.googlePlano && filtro === 'agenda' ? cartaoGoogle() : null, el('div', { slot: 'agenda-frame' }, lista,
      el('p', { class: 'peq suave', style: 'padding:0 16px 24px', text: 'Prazo é estimativa até alguém conferir: feriado local e portaria de suspensão não entram na conta. Intimações novas entram pela rotina de intimações (Gestão › Rotinas).' }))];
  }
  /** Quem responde pelo item: o responsável do caso (ação: quem tem a próxima ação). */
  const respDoItem = (i) => (i.tipo === 'acao' ? i.c.proxima_acao?.responsavel || i.c.responsavel : caso(i.tipo === 'prazo' ? i.p.caso : i.e.caso)?.responsavel) || '';
  /** Grade Semana/Mês (LíderHub: Tarefas em grade). Os dados vêm da janela de 14 dias do adv painel; o resto fica esmaecido. */
  function gradeAgenda(itens, visao) {
    const ref = E.agendaRef || HOJE;
    const dow = (iso) => (new Date(`${iso}T12:00:00Z`).getUTCDay() + 6) % 7; // segunda = 0
    const inicio = visao === 'semana' ? somaDias(ref, -dow(ref)) : (() => { const p = `${ref.slice(0, 7)}-01`; return somaDias(p, -dow(p)); })();
    const fimMes = visao === 'mes' ? (() => { const [a, m] = ref.split('-').map(Number); return new Date(Date.UTC(a, m, 0, 12)).toISOString().slice(0, 10); })() : null;
    const nDias = visao === 'semana' ? 7 : Math.ceil((Math.round((Date.parse(`${fimMes}T12:00:00Z`) - Date.parse(`${inicio}T12:00:00Z`)) / 86_400_000) + 1) / 7) * 7;
    const limiteDados = somaDias(HOJE, 14);
    const porDia = new Map();
    for (const i of itens) (porDia.get(i.data) || porDia.set(i.data, []).get(i.data)).push(i);
    const MESES = ['janeiro', 'fevereiro', 'março', 'abril', 'maio', 'junho', 'julho', 'agosto', 'setembro', 'outubro', 'novembro', 'dezembro'];
    const titulo = visao === 'semana' ? `${curta(inicio)} a ${curta(somaDias(inicio, 6))}` : `${MESES[Number(ref.slice(5, 7)) - 1].replace(/^./, (l) => l.toUpperCase())} de ${ref.slice(0, 4)}`;
    const mover = (n) => () => { E.agendaRef = visao === 'semana' ? somaDias(ref, 7 * n) : (() => { const [a, m] = ref.split('-').map(Number); return new Date(Date.UTC(a, m - 1 + n, 1, 12)).toISOString().slice(0, 10); })(); conteudo(rota()); };
    const chip = (i) => {
      const [ic, est, txt, href] = i.tipo === 'prazo' ? ['hourglass', i.p.nivel === 'urgente' ? 'urgente' : !i.p.conferido ? 'pendente' : null, `${i.p.descricao}`, i.p.caso]
        : i.tipo === 'compromisso' ? ['calendar', i.e.a_confirmar || avisoDevido(i.e) ? 'pendente' : null, `${i.e.hora ? `${i.e.hora} ` : ''}${i.e.tipo}`, i.e.caso]
          : ['clock', acaoVencida(i.c) ? 'urgente' : null, i.c.proxima_acao.descricao, i.c.id];
      const ap = i.tipo === 'acao' ? i.c.apelido : caso(href)?.apelido || (i.p || i.e).apelido;
      return el('a', { slot: 'agenda-chip', 'data-estado': est, href: `#/casos/${encodeURIComponent(href)}${i.tipo === 'prazo' ? '/prazos' : ''}`, title: `${txt} · ${semFict(ap)}` }, icone(ic), el('span', { text: `${txt} · ${semFict(ap)}` }));
    };
    const max = visao === 'mes' ? 3 : 99;
    const cabecalho = el('div', { slot: 'agenda-grade-cabecalho' },
      el('div', { slot: 'toggle-group', role: 'group', 'aria-label': 'Navegar' },
        el('button', { type: 'button', 'aria-label': visao === 'semana' ? 'Semana anterior' : 'Mês anterior', on: { click: mover(-1) } }, icone('chevron-left')),
        el('button', { type: 'button', on: { click: () => { E.agendaRef = HOJE; conteudo(rota()); } } }, 'Hoje'),
        el('button', { type: 'button', 'aria-label': visao === 'semana' ? 'Próxima semana' : 'Próximo mês', on: { click: mover(1) } }, icone('chevron-right'))),
      el('h2', { text: titulo }),
      el('span', { class: 'peq suave', text: `O painel lê ${curta(HOJE)} a ${curta(limiteDados)} (janela do adv painel); dias fora dela ficam esmaecidos.` }));
    const dias = Array.from({ length: nDias }, (_, k) => somaDias(inicio, k));
    const grade = el('div', { slot: 'agenda-grade', 'data-visao': visao, role: 'grid', 'aria-label': titulo },
      el('div', { slot: 'agenda-grade-semana', role: 'row' }, ['seg', 'ter', 'qua', 'qui', 'sex', 'sáb', 'dom'].map((d) => el('div', { role: 'columnheader', text: d }))),
      ...Array.from({ length: nDias / 7 }, (_, w) => el('div', { slot: 'agenda-grade-linha', role: 'row' }, dias.slice(w * 7, w * 7 + 7).map((d) => {
        const l = porDia.get(d) || [];
        const fora = d > limiteDados || (visao === 'mes' && d.slice(0, 7) !== ref.slice(0, 7));
        return el('div', { slot: 'agenda-celula', role: 'gridcell', 'data-hoje': d === HOJE || null, 'data-fora': fora || null, 'data-passado': d < HOJE || null, 'aria-label': `${curta(d)}: ${l.length} ${l.length === 1 ? 'item' : 'itens'}` },
          el('div', { slot: 'agenda-celula-dia' }, el('span', { text: String(Number(d.slice(8, 10))) }),
            d >= HOJE ? el('button', { type: 'button', slot: 'agenda-mais-dia', 'aria-label': `Novo compromisso em ${curta(d)}`, title: 'Novo compromisso neste dia', on: { click: () => novoCompromisso(d) } }, icone('plus')) : null,
            l.length ? contagem(l.length, l.some((i) => (i.tipo === 'prazo' && i.p.nivel === 'urgente') || (i.tipo === 'acao' && acaoVencida(i.c))) ? 'urgente' : null) : null),
          l.slice(0, max).map(chip),
          l.length > max ? el('button', { type: 'button', slot: 'agenda-mais', on: { click: () => { E.agendaVisao = 'semana'; E.agendaRef = d; conteudo(rota()); } } }, `+${l.length - max} mais`) : null);
      }))));
    return el('div', { slot: 'agenda-frame' }, cabecalho, grade);
  }
  const linkCaso = (id, apelido) => el('a', { href: `#/casos/${encodeURIComponent(id)}`, class: 'link-caso' }, ...fict(apelido));
  /**
   * Linha da agenda (redesenho de 03/12/2026): ícone do tipo · quando (só onde informa: hora hoje e amanhã, data nos
   * outros grupos) · o quê e o caso · o que está pendente (selo pequeno) · responsável · ações ao passar o mouse.
   * O prazo processual vem em negrito com "Prazo"; a próxima ação interna, em texto normal.
   */
  function itemAgenda(i, grupo = '') {
    const diaCurto = (d) => (grupo === 'vencidos' ? (diasAte(d) === -1 ? 'ontem' : `há ${emDias(-diasAte(d))}`) : ['hoje', 'amanha'].includes(grupo) ? '' : `${SEMANA[new Date(`${d}T12:00:00Z`).getUTCDay()].slice(0, 3)} ${curta(d)}`);
    const acao = (ic, t, fn, ad) => botao(t, { escrita: true, variante: 'fantasma', soIcone: true, icone: ic, advogada: ad, on: { click: (ev) => { ev.stopPropagation(); fn(); } } });
    const resp = respDoItem(i);
    const linha = (estado, ic, quandoTxt, titulo, sub, pend, acoes) => el('li', { slot: 'agenda-linha', 'data-estado': estado || null, 'data-tipo': i.tipo },
      icone(ic), el('span', { slot: 'agenda-quando', text: quandoTxt }),
      el('div', { slot: 'agenda-texto', title: [titulo.textContent || '', sub].filter(Boolean).join(' · ') }, titulo, sub ? el('span', { class: 'suave', text: ` · ${sub}` }) : null),
      el('span', { slot: 'agenda-pend' }, pend),
      resp ? el('span', { title: semFict(resp) }, avatar(resp, { p: true })) : el('span'),
      el('span', { slot: 'acoes-linha' }, acoes));
    if (i.tipo === 'compromisso') {
      const e = i.e;
      const aviso = avisoDevido(e);
      return linha(e.a_confirmar || aviso ? 'pendente' : null, 'calendar', e.hora || diaCurto(e.data),
        el('span', {}, el('strong', { text: e.tipo }), ' · ', linkCaso(e.caso, e.apelido)), [e.hora && diaCurto(e.data) ? diaCurto(e.data) : '', e.local].filter(Boolean).join(' · '),
        [e.a_confirmar ? selo('A confirmar', 'pendente', 'circle-dashed') : null, aviso ? selo(`Avisar (${aviso === '7d' ? '7 dias' : '1 dia'})`, 'pendente', 'bell') : null],
        [e.a_confirmar ? acao('check', 'Confirmar data', () => agendaFazer(e, 'confirmar')) : null,
          aviso ? acao('bell', aviso === '7d' ? 'Aviso de 7 dias enviado' : 'Aviso de 1 dia enviado', () => agendaFazer(e, 'avisado', aviso)) : null,
          acao('circle-check', 'Realizado', () => agendaFazer(e, 'feito'))]);
    }
    if (i.tipo === 'prazo') {
      const p = i.p;
      return linha(p.nivel === 'urgente' ? 'urgente' : null, 'hourglass', diaCurto(p.vencimento),
        el('span', {}, el('strong', { text: `Prazo: ${p.descricao}` }), ' · ', linkCaso(p.caso, p.apelido)), [p.interno ? `interno ${curta(p.interno)}` : '', p.origem].filter(Boolean).join(' · '),
        !p.conferido ? selo('Estimado: conferir', 'pendente', 'shield') : null,
        [!p.conferido ? acao('shield-check', 'Conferi o prazo', () => fazer(`adv caso conferir --caso casos/${p.caso} --descricao "${p.descricao}" --por "${D.usuario.nome}"`, { acao: 'prazo', sub: 'conferir', caso: p.caso, descricao: p.descricao }).catch(() => {})) : null,
          acao('circle-check', 'Cumprido', () => prazoCumprido(p))]);
    }
    const c = i.c;
    return linha(acaoVencida(c) ? 'urgente' : null, 'clock', diaCurto(c.proxima_acao.data),
      el('span', {}, c.proxima_acao.descricao, ' · ', linkCaso(c.id, c.apelido)), '', null,
      [acao('calendar', 'Remarcar ação', () => remarcar([c]))]);
  }
  const agendaFazer = (e, sub, quando7 = '') => fazer(`adv agenda ${sub} --caso casos/${e.caso} --data ${e.data} --tipo ${e.tipo_id}${sub === 'avisado' ? ` --quando ${quando7}` : ''}`,
    { acao: 'agenda', sub, caso: e.caso, data: e.data, tipo: e.tipo_id, ...(sub === 'avisado' ? { quando: quando7 } : {}) }).catch(() => {});
  function prazoCumprido(p) {
    const prot = el('input', { maxlength: 80, placeholder: 'Número do protocolo, se houver' });
    dialogo({ titulo: 'Prazo cumprido', descricao: `${p.descricao} · ${semFict(p.apelido)}`, campos: [campo('Protocolo (opcional)', prot)], confirmar: 'Marcar cumprido',
      comando: () => `adv caso cumprir --caso casos/${p.caso} --descricao "${p.descricao}"${prot.value ? ` --protocolo "${prot.value}"` : ''} --por "${D.usuario.nome}"`,
      pedido: () => ({ acao: 'prazo', sub: 'cumprir', caso: p.caso, descricao: p.descricao, protocolo: prot.value }) });
  }
  function previaGoogle() {
    if (!MODO_API) { avisar('Protótipo: nada foi gravado. Na fase 2, isto roda:', 'adv agenda google enviar (prévia; --confirmar envia)'); return; }
    gravar({ acao: 'google', sub: 'previa' }).then((r) => { E.googlePlano = r.resultado; conteudo(rota()); }).catch(() => {});
  }
  function cartaoGoogle() {
    const g = E.googlePlano;
    return el('section', { slot: 'card', style: 'margin:12px 16px 0', 'data-estado': g.plano.length ? 'novo' : null },
      el('div', { slot: 'card-titulo' }, icone('calendar-days'), el('h2', { text: g.confirmado ? 'Enviado ao Google Agenda' : 'Google Agenda: o que mudaria' }), botao('Fechar', { variante: 'fantasma', soIcone: true, icone: 'x', on: { click: () => { E.googlePlano = null; conteudo(rota()); } } })),
      g.plano.length ? el('ul', { slot: 'lista-linhas' }, g.plano.map((x) => el('li', {}, selo(x.acao === 'criar' ? 'Criar' : 'Atualizar', 'novo'), el('div', { text: `${curta(x.data)}${x.hora ? ` ${x.hora}` : ''} · ${x.titulo}` })))) : el('p', { class: 'suave', text: 'Nada a enviar: já está igual.' }),
      el('p', { class: 'peq suave', text: 'Vai para o Google só o tipo, o apelido e o local, em evento privado. Nada é apagado lá.' }),
      g.plano.length && !g.confirmado ? botao('Enviar ao Google Agenda', { escrita: true, advogada: true, variante: 'primario', icone: 'check', on: { click: () => dialogo({
        titulo: 'Enviar ao Google Agenda', descricao: `${g.plano.length} compromisso(s) da prévia. Só tipo, apelido e local; nada é apagado.`, campos: [], confirmar: 'Enviar',
        comando: () => 'adv agenda google enviar --confirmar', pedido: () => ({ acao: 'google', sub: 'enviar' }) }) } }) : null);
  }

  // ---------- Produção ----------
  function telaProducao() {
    const p = D.producao;
    const barra = el('div', { slot: 'toolbar' }, el('h1', { text: 'Produção' }), p ? el('span', { class: 'peq suave', text: `últimos ${p.janela} dias, desde ${curta(p.desde)}` }) : null,
      el('span', { class: 'espaco' }),
      p ? el('label', { class: 'peq suave linha' }, 'Tempo na etapa', el('select', { slot: 'select', 'data-tamanho': 'm', 'aria-label': 'Tempo na etapa: média ou percentil', title: 'A média esconde o caso que travou; o P90 mostra (9 em cada 10 passagens levaram até isso).', on: { change: (e) => { E.tempoProducao = e.target.value; conteudo(rota()); } } },
        [['media', 'Média'], ['p50', 'Mediana (P50)'], ['p90', 'P90']].map(([v, t]) => el('option', { value: v, text: t, selected: (E.tempoProducao || 'media') === v })))) : null);
    if (!p) return [barra, vazio('A demonstração da fase 0 não tem os números de produção. Veja no servidor: node painel-web/servidor.mjs --demo.')];
    // Sem número, diz por quê (item 130): `semDado` vai embaixo do rótulo.
    // LíderHub (referencia-ui/23, cartões do Disparo): cada número diz de onde vem e o que não mede (ⓘ ao lado do rótulo).
    const DEF = {
      perdidos: 'Prazos que venceram no período e foram cumpridos depois do fatal, ou não foram cumpridos. A meta é zero.',
      no_interno: 'Prazos que venceram no período e foram cumpridos até o prazo interno. Prazo marcado como cumprido sem a data não entra.',
      no_fatal: 'Cumpridos depois do prazo interno, mas até o fatal. Não é perda, mas é aperto.',
      sem_conferencia: 'Prazos ainda abertos que ninguém da equipe conferiu. O prazo de intimação nasce provisório: confira na publicação.',
      taxa_exito: 'Favoráveis sobre favoráveis, parciais e desfavoráveis com desfecho no período. Desistência e arquivamento não entram.',
      base: 'Casos com desfecho registrado no período, sem desistência e arquivamento. É a base da taxa de êxito.',
      favoraveis: 'Desfechos favoráveis no período. Os parciais entram na base, mas não aqui.',
      sem_desfecho: 'Casos encerrados sem o desfecho registrado, de qualquer data (não só do período). É o que falta registrar.',
      protocolados: 'Casos que chegaram à etapa Protocolo no período, vindos de uma etapa anterior, pelo histórico do caso.',
      encerrados: 'Casos movidos para Encerrado no período, pelo histórico do caso.',
      por_semana: 'Protocolados no período divididos pelas semanas da janela.',
      reprovadas: 'Saídas da Revisão que voltaram a uma etapa anterior, sobre todas as saídas da Revisão no período.',
      ia: 'Chamadas de IA registradas nos casos no período. Chamada sem registro no caso não conta.',
      opus: 'Parte das chamadas registradas que usou o modelo maior (opus), o do julgamento jurídico.',
    };
    const num = (n, t, est, semDado, def) => el('div', { slot: 'report-numero', 'data-vazio': n == null || n === '—' || null }, el('strong', { style: est && n != null ? `color:var(--${est}-ink)` : null, text: n == null ? '—' : typeof n === 'number' ? n.toLocaleString('pt-BR') : String(n) }), el('span', { class: 'suave peq linha' }, t, def ? dica(DEF[def]) : null), (n == null || n === '—') && semDado ? el('span', { class: 'suave peq', text: semDado }) : null);
    const pct = (x) => (x == null ? '—' : `${Math.round(x * (x <= 1 ? 100 : 1))}%`);
    const linhas = p.etapas.filter((e) => e.etapa !== 'encerrado').map((e) => el('tr', { 'data-estado': e.acima_do_limite ? 'urgente' : e.acima_da_meta ? 'pendente' : null },
      el('td', {}, nomeEtapa(e.etapa), p.gargalo?.etapa === e.etapa ? el('span', {}, ' ', selo('gargalo', 'pendente')) : null),
      el('td', { text: String(e.em_andamento) }), el('td', { text: e.limite ?? '—' }), el('td', { text: e.meta != null ? `${emDias(e.meta)}` : '—' }),
      el('td', { text: e.acima_da_meta ? String(e.acima_da_meta) : '—', style: e.acima_da_meta ? 'color:var(--pendente-ink);font-weight:600' : null }),
      el('td', { text: e.em_andamento ? `${emDias(e.maior_idade)}` : '—' }), el('td', { title: e.passagens ? `${e.passagens} passagem(ns) no período` : null, text: e.passagens ? `${emDias({ media: e.tempo_medio, p50: e.tempo_p50, p90: e.tempo_p90 }[E.tempoProducao || 'media'] ?? '—')}` : '—' })));
    const pz = p.prazos || {};
    const df = p.desfechos || {};
    return [barra, el('div', { slot: 'report' },
      el('section', { slot: 'report-card', style: 'grid-column:1/-1' }, el('h2', { text: 'Linha de produção: casos por etapa' }),
        el('div', { tabindex: '0', 'aria-label': 'Tabela da linha de produção', style: 'overflow-x:auto' }, el('table', { slot: 'record-table' },
          el('thead', {}, el('tr', {}, ['Etapa', 'Na etapa', 'Limite', 'Meta', 'Acima da meta', 'Mais antigo', { media: 'Tempo médio', p50: 'Tempo (mediana)', p90: 'Tempo (P90)' }[E.tempoProducao || 'media']].map((t) => el('th', { scope: 'col', text: t })))),
          el('tbody', {}, linhas))),
        el('p', { class: 'peq suave', text: 'Limite: quantos casos cabem na etapa. Meta: dias na etapa. São a política do escritório: mudam no computador do escritório (Ajustes › Metas).' })),
      el('section', { slot: 'report-card' }, el('h2', { text: 'Atrasados (acima da meta)' }),
        p.atrasados.length ? el('ul', { slot: 'lista-linhas' }, p.atrasados.map((a) => el('li', {}, icone('hourglass'), el('div', {}, linkCaso(a.caso, a.apelido), el('div', { class: 'peq suave', text: `${nomeEtapa(a.etapa)} · ${a.dias} dias (meta ${a.meta}) · ${semFict(a.responsavel) || 'sem responsável'}` }))))) : el('p', { class: 'suave', text: 'Nenhum caso acima da meta.' })),
      el('section', { slot: 'report-card' }, el('h2', { text: 'Eficácia: prazos' }),
        el('div', { slot: 'report-numeros' }, num(pz.perdidos, `perdidos (meta ${pz.meta_perdidos ?? 0})`, pz.perdidos ? 'urgente' : null, null, 'perdidos'), num(pz.no_interno, 'cumpridos no prazo interno', null, null, 'no_interno'),
          num(pz.no_fatal, 'cumpridos só no fatal', pz.no_fatal ? 'pendente' : null, null, 'no_fatal'), num(pz.sem_conferencia, 'abertos sem conferência', pz.sem_conferencia ? 'pendente' : null, null, 'sem_conferencia')),
        el('p', { class: 'peq suave', text: pz.n ? `${pct(pz.taxa_no_prazo)} no prazo, ${pct(pz.taxa_no_interno)} no interno (${pz.n} cumpridos).` : 'Nenhum prazo cumprido na janela ainda.' })),
      el('section', { slot: 'report-card' }, el('h2', { text: 'Efetividade: desfechos' }),
        el('div', { slot: 'report-numeros' }, num(df.taxa_exito == null ? null : pct(df.taxa_exito), 'de êxito', null, 'nenhum caso com desfecho registrado', 'taxa_exito'), num(df.base, 'casos com desfecho', null, null, 'base'), num(df.favoraveis, 'favoráveis', null, null, 'favoraveis'), num(df.encerrados_sem_desfecho, 'encerrados sem desfecho', df.encerrados_sem_desfecho ? 'pendente' : null, null, 'sem_desfecho')),
        df.amostra_pequena ? el('p', { class: 'peq', style: 'color:var(--pendente-ink)', text: 'Amostra pequena (menos de 10 desfechos): a taxa ainda não diz muito.' }) : null),
      el('section', { slot: 'report-card' }, el('h2', { text: 'Eficiência: onde os casos esperam' }),
        ...(p.bola?.por_dono || []).map((b) => el('div', { slot: 'report-barra' }, el('span', { text: b.dono }), el('i', { style: `width:${b.pct}%` }), el('span', { text: `${b.pct}%` }))),
        p.bola?.parados_na_advogada?.length ? el('p', { class: 'peq', text: `Esperando a advogada: ${p.bola.parados_na_advogada.map((x) => `${semFict(x.apelido)} (${emDias(x.dias)})`).join(', ')}.` }) : null),
      el('section', { slot: 'report-card' }, el('h2', { text: 'Vazão e retrabalho' }),
        el('div', { slot: 'report-numeros' }, num(p.vazao.protocolados, 'protocolados', null, null, 'protocolados'), num(p.vazao.encerrados, 'encerrados', null, null, 'encerrados'), num(p.vazao.por_semana, 'protocolados por semana', null, null, 'por_semana'),
          num(p.retrabalho.revisoes ? `${p.retrabalho.reprovadas}/${p.retrabalho.revisoes}` : null, 'revisões reprovadas', p.retrabalho.reprovadas ? 'pendente' : null, 'nenhuma revisão no período', 'reprovadas'))),
      p.ia ? el('section', { slot: 'report-card' }, el('h2', { text: 'Chamadas de IA' }),
        el('div', { slot: 'report-numeros' }, num(p.ia.total, 'chamadas registradas', null, null, 'ia'), num(p.ia.pct_opus == null ? null : `${p.ia.pct_opus}%`, 'no modelo maior (opus)', null, null, 'opus'))) : null)];
  }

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
  function sobreTela(chave, slot = null) {
    const [titulo, texto] = DESCRICOES_TELA[chave];
    return el('button', { type: 'button', ...(slot ? { slot } : { slot: 'button', 'data-variante': 'fantasma', 'data-icone': true }), 'aria-label': `Sobre esta tela: ${titulo}`, title: 'Sobre esta tela', 'aria-haspopup': 'dialog',
      on: { click: (e) => { e.stopPropagation(); popoverEm(e.currentTarget, 'sobre-tela', titulo, (r, fechar) => [el('p', { class: 'peq', text: texto }),
        el('a', { href: '#/escritorio/como-funciona', class: 'peq', on: { click: fechar } }, 'Como funciona o escritório', icone('arrow-right'))]); } } },
      icone('info'), slot ? el('span', { text: 'Sobre' }) : null);
  }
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
  // ---------- Documentos (decisão do dono, 03/12/2026: seção própria; item 68, LíderHub: Arquivos) ----------
  const docsAOrganizar = () => ativos().reduce((t, c) => t + (c.documento_novo || 0), 0);
  const origemDoc = (o) => { const [ic, longo] = ORIGEM_DOC[o] || ['file', o || '—']; return el('span', { class: 'linha peq', title: longo }, icone(ic), ORIGEM_CURTA[o] || longo); };
  /** Pede ao Organizador documental (equipe de IA) que classifique o que chegou no caso; roda pelo executor da advogada. */
  const pedirOrganizar = (c) => botao('Pedir para organizar', { variante: 'contorno', compacto: true, icone: 'sparkles', escrita: true,
    on: { click: (e) => { e.stopPropagation(); const b = e.currentTarget; b.disabled = true; fazer(`adv caso pedir --caso casos/${c.id} --agente organizador-documental`, { acao: 'pedido', caso: c.id, agente: 'organizador-documental', texto: 'Organizar os documentos que chegaram (tipo, titular, data, legibilidade) e dizer o que falta.' }).catch(() => { b.disabled = false; }); } } });
  const abrirDocsDoCaso = (c) => el('a', { slot: 'button', 'data-variante': 'fantasma', href: `#/casos/${encodeURIComponent(c.id)}/documentos`, 'aria-label': `Abrir os documentos de ${semFict(c.apelido)}` }, icone('maximize-2'), el('span', { class: 'rotulo-largo', text: 'Abrir' }));
  /** Documentos › A organizar: o que chegou (WhatsApp, painel ou pasta) e ainda não foi classificado, por caso. */
  function telaDocsOrganizar() {
    const l = ativos().filter((c) => c.documento_novo).sort((a, b) => b.documento_novo - a.documento_novo);
    if (MODO_API && l.length && E.docsTodos === undefined) carregar('docs:todos', '/api/documentos/todos', (r) => { E.docsTodos = r.documentos; });
    const arquivos = (c) => (E.docsTodos || []).filter((d) => d.caso === c.id && !d.organizado);
    return [el('div', { slot: 'toolbar' }, el('h1', { text: 'A organizar' }), el('span', { class: 'peq suave', text: l.length ? `${docsAOrganizar()} arquivo(s) em ${l.length} caso(s)` : 'nada esperando' })),
      l.length ? el('div', { slot: 'record-table-frame' }, el('table', { slot: 'record-table', 'data-cartoes': true },
        el('thead', {}, el('tr', {}, ['Caso', 'Chegaram', 'De onde', 'Etapa', ''].map((t) => el('th', { scope: 'col' }, t || el('span', { class: 'sr', text: 'Ações' }))))),
        el('tbody', {}, l.map((c) => { const fs = arquivos(c); const origens = [...new Set(fs.map((d) => d.origem))];
          return el('tr', { tabindex: '0', on: { click: () => ir(`casos/${encodeURIComponent(c.id)}/documentos`), keydown: (e) => { if (e.key === 'Enter') ir(`casos/${encodeURIComponent(c.id)}/documentos`); } } },
            el('td', {}, el('strong', {}, ...fict(c.apelido)), el('div', { class: 'peq suave', text: nomeBeneficio(c.beneficio) })),
            el('td', {}, selo(`${c.documento_novo} arquivo${c.documento_novo > 1 ? 's' : ''}`, 'novo', 'file-plus'), fs.length ? el('div', { class: 'peq suave', text: fs.slice(0, 3).map((d) => d.arquivo.split('/').pop()).join(', ') + (fs.length > 3 ? '…' : '') }) : null),
            el('td', {}, origens.length ? el('div', { class: 'linha', style: 'gap:8px;flex-wrap:wrap' }, origens.map(origemDoc)) : '—'),
            el('td', { text: nomeEtapa(c.etapa) }),
            el('td', {}, el('div', { class: 'linha', style: 'gap:6px;justify-content:flex-end' }, pedirOrganizar(c), abrirDocsDoCaso(c))));
        })))) : vazio('Nada chegou para organizar.', null, 'os arquivos que chegam pelo WhatsApp, pelo painel ou direto na pasta do caso e ainda não foram classificados (tipo, titular, data). O Organizador documental classifica; você confere no caso.')];
  }
  /** Documentos › Faltando: o que pedir ao cliente, por caso, com a conversa do WhatsApp quando houver. */
  function telaDocsFaltando() {
    const l = ativos().filter((c) => c.documentos_pendentes?.length).sort((a, b) => b.documentos_pendentes.length - a.documentos_pendentes.length);
    const texto = (c) => `Olá! Para seguir com o seu caso, precisamos destes documentos: ${c.documentos_pendentes.join('; ')}. Pode mandar foto ou PDF por aqui mesmo.`;
    return [el('div', { slot: 'toolbar' }, el('h1', { text: 'Faltando' }), el('span', { class: 'peq suave', text: `${l.length} caso${l.length === 1 ? '' : 's'} esperando documento do cliente` })),
      l.length ? el('div', { slot: 'record-table-frame' }, el('table', { slot: 'record-table', 'data-cartoes': true },
        el('thead', {}, el('tr', {}, ['Caso', 'O que falta', 'Pedir ao cliente'].map((t) => el('th', { scope: 'col', text: t })))),
        // Auditoria de UX (05/12/2026): a lista do que falta saía cortada ("CTPS: páginas de c…") e "Copiar o pedido" ficava
        // fora da tela. Agora a lista vem inteira, um documento por linha, e as duas formas de pedir ficam juntas.
        el('tbody', {}, l.map((c) => el('tr', { tabindex: '0', on: { click: (e) => { if (!e.target.closest('a,button')) ir(`casos/${encodeURIComponent(c.id)}/documentos`); } } },
          el('td', {}, el('strong', {}, ...fict(c.apelido)), el('div', { class: 'peq suave', text: `${nomeBeneficio(c.beneficio)} · ${nomeEtapa(c.etapa)}` })),
          el('td', { 'data-quebra': '', style: 'min-width:260px' }, el('ul', { slot: 'docs-faltando' }, c.documentos_pendentes.map((d) => el('li', { text: d })))),
          // O painel não envia ao cliente: abre a conversa (quem assumiu responde) ou copia o pedido para mandar por fora.
          el('td', { 'data-quebra': '' }, el('div', { slot: 'docs-faltando-acoes' },
            botao('Copiar o pedido', { variante: c.contato ? 'contorno' : 'primario', icone: 'copy', on: { click: (e) => { e.stopPropagation(); copiar(texto(c), c.contato ? 'Pedido copiado: cole na conversa com o cliente.' : 'Pedido copiado: mande ao cliente por onde ele fala com o escritório.'); } } }),
            c.contato ? el('a', { slot: 'button', 'data-variante': 'primario', href: `#/atendimento/todas/${c.contato}` }, icone('message-circle'), 'Abrir a conversa') : el('span', { class: 'peq suave', text: 'Sem conversa no WhatsApp: copie e mande por outro meio.' }),
            abrirDocsDoCaso(c))))))))
        : vazio('Nenhum caso esperando documento.', pedirALia('Algum caso está parado esperando documento do cliente? Quais pedir primeiro?'), 'os casos com documento faltando, pelo que o adv confere em cada benefício (adv documentos conferir) e pelo que a equipe anotou.')];
  }
  /** Documentos › Todos: os documentos de todos os casos, com busca e filtro por tipo, origem e situação. */
  function telaDocsTodos() {
    if (!MODO_API) return [el('div', { slot: 'toolbar' }, el('h1', { text: 'Todos os documentos' })), vazio('A demonstração estática não lê as pastas dos casos.', null, 'no servidor, os documentos de todos os casos, com tipo, titular, data, de onde vieram e se estão vencidos ou ilegíveis.')];
    if (E.docsTodos === undefined) { carregar('docs:todos', '/api/documentos/todos', (r) => { E.docsTodos = r.documentos; }); return [el('div', { slot: 'toolbar' }, el('h1', { text: 'Todos os documentos' })), esqueleto('Lendo as pastas dos casos…', 8)]; }
    const todos = E.docsTodos || [];
    const q = (E.buscaDocs || '').toLowerCase(); const tipo = E.tipoDocs || ''; const sit = E.sitDocs || '';
    const SIT = [['', 'Todas as situações'], ['organizar', 'A organizar', (d) => !d.organizado], ['vencido', 'Vencidos', (d) => d.vencido], ['ilegivel', 'Ilegíveis', (d) => !d.legivel], ['duplicado', 'Duplicados', (d) => d.duplicado]];
    const tipos = [...new Set(todos.map((d) => d.nome))].sort((a, b) => a.localeCompare(b, 'pt-BR'));
    const l = todos.filter((d) => (!q || `${semFict(d.apelido)} ${d.nome} ${d.arquivo}`.toLowerCase().includes(q)) && (!tipo || d.nome === tipo) && (!sit || SIT.find((x) => x[0] === sit)[2](d)))
      .sort((a, b) => (b.em || '').localeCompare(a.em || ''));
    const situacao = (d) => (!d.organizado ? selo('A organizar', 'novo', 'inbox') : d.vencido ? selo('Vencido', 'pendente', 'clock') : !d.legivel ? selo('Ilegível', 'urgente', 'eye-off') : d.duplicado ? selo('Duplicado', null, 'copy') : selo('Em ordem', 'assinado', 'check'));
    return [el('div', { slot: 'toolbar' }, el('h1', { text: 'Todos os documentos' }), el('span', { class: 'peq suave', text: `${l.length} de ${todos.length}` }),
      el('select', { slot: 'select', 'data-tamanho': 'm', 'aria-label': 'Tipo', on: { change: (e) => { E.tipoDocs = e.target.value; conteudo(rota()); } } }, [['', 'Todos os tipos'], ...tipos.map((t) => [t, t])].map(([v, t]) => el('option', { value: v, text: t, selected: tipo === v }))),
      el('select', { slot: 'select', 'data-tamanho': 'm', 'aria-label': 'Situação', on: { change: (e) => { E.sitDocs = e.target.value; conteudo(rota()); } } }, SIT.map(([v, t, fn]) => el('option', { value: v, text: fn ? `${t} (${todos.filter(fn).length})` : t, selected: sit === v }))),
      botao('Atualizar', { variante: 'fantasma', icone: 'refresh-cw', on: { click: () => { E.docsTodos = undefined; conteudo(rota()); } } }),
      el('label', { slot: 'conversation-busca', style: 'margin:0;min-width:200px' }, icone('search'), el('input', { type: 'search', placeholder: 'Buscar caso ou documento', 'aria-label': 'Buscar documento', value: E.buscaDocs || '', on: { input: (e) => { E.buscaDocs = e.target.value; const pos = e.target.selectionStart; conteudo(rota()); const x = document.querySelector('[aria-label="Buscar documento"]'); x?.focus(); x?.setSelectionRange(pos, pos); } } }))),
      l.length ? el('div', { slot: 'record-table-frame' }, el('table', { slot: 'record-table', 'data-cartoes': true },
        el('thead', {}, el('tr', {}, ['Documento', 'Caso', 'Titular', 'Data', 'De onde', 'Situação', ''].map((t) => el('th', { scope: 'col', text: t })))),
        el('tbody', {}, l.slice(0, 500).map((d) => el('tr', { tabindex: '0', on: { click: () => ir(`casos/${encodeURIComponent(d.caso)}/documentos`), keydown: (e) => { if (e.key === 'Enter') ir(`casos/${encodeURIComponent(d.caso)}/documentos`); } } },
          el('td', {}, el('strong', { text: d.nome }), el('div', { class: 'peq suave mono', text: d.arquivo.split('/').pop() })),
          el('td', {}, ...fict(d.apelido)), el('td', { text: d.titular || '—' }), el('td', { text: d.data ? dataBR(d.data) : '—' }),
          el('td', {}, origemDoc(d.origem), d.em ? el('div', { class: 'peq suave', text: dataBR(d.em) }) : null), el('td', {}, situacao(d)),
          el('td', { slot: 'abrir-celula' }, el('a', { href: `#/casos/${encodeURIComponent(d.caso)}/documentos`, tabindex: '-1', 'aria-label': `Abrir no caso ${semFict(d.apelido)}` }, icone('maximize-2'))))))))
        : vazio(todos.length ? 'Nenhum documento com esse filtro.' : 'Nenhum documento nas pastas dos casos ainda.', todos.length ? botao('Limpar os filtros', { on: { click: () => { E.buscaDocs = ''; E.tipoDocs = ''; E.sitDocs = ''; conteudo(rota()); } } }) : null)];
  }
  const TIPO_EXEC = { pedido: ['Pedido do caso', 'clipboard-list'], conversa: ['Conversa com especialista', 'message-square'], lia: ['Lia', 'sparkles'], marketing: ['Equipe de marketing', 'megaphone'] };
  function telaConfigExecucoes() {
    if (!MODO_API) return paginaAjuste('Execuções', 'O que a equipe e as rotinas rodaram.', secaoAjuste('Na demonstração', null, vazio('A demonstração estática não roda a equipe.', null, 'no servidor ligado com --executor, cada pedido rodado, com o estado, o custo e o passo a passo; e quando cada rotina (vigia, backup) rodou.')));
    if (E.execTodas === undefined) { carregar('execucoes:todas', '/api/execucoes/todas', (r) => { E.execTodas = r.execucoes; if (r.executor) EXECUTOR = r.executor; }); return esqueleto('Lendo as execuções…', 6); }
    const lista = E.execTodas || [];
    const f = FILTROS_EXEC.find(([v]) => v === E.filtroExec) || FILTROS_EXEC[0];
    const vis = lista.filter(f[3]);
    const gasto = lista.reduce((t, x) => t + (x.custo_usd || 0), 0);
    const dt = (iso) => (iso ? new Date(iso).toLocaleString('pt-BR', { day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' }) : '—');
    const chips = el('div', { slot: 'filter-pills', role: 'group', 'aria-label': 'Estado' }, FILTROS_EXEC.map(([v, t, d, fn]) =>
      el('button', { type: 'button', slot: 'filter-pill', 'aria-pressed': String(f[0] === v), title: d, on: { click: () => { E.filtroExec = v; conteudo(rota()); } } }, t, ' ', contagem(lista.filter(fn).length, v === 'problema' && lista.some(fn) ? 'pendente' : null))));
    const trilho = (x) => el('span', { slot: 'exec-trilho' },
      seloCurto(`leu ${x.trilho?.leu || 0}`, `${x.trilho?.leu || 0} leituras (caso, referências, documentos)`, null, 'search'),
      seloCurto(`fez ${x.trilho?.fez || 0}`, `${x.trilho?.fez || 0} ações (gravar, adv, especialistas)`, null, 'pencil'),
      x.trilho?.recusas ? seloCurto(`${x.trilho.recusas} falhou`, `${x.trilho.recusas} ação(ões) recusada(s) pelas regras da execução`, 'pendente', 'circle-x') : null);
    const tabela = vis.length ? el('table', { slot: 'table', 'data-cartoes': true }, el('thead', {}, el('tr', {}, ['Estado', 'O quê', 'Caso', 'Quem pediu', 'Quando', 'Passo a passo', 'Custo', ''].map((t) => el('th', { text: t })))),
      el('tbody', {}, vis.map((x) => { const [tt, ti] = TIPO_EXEC[x.tipo] || TIPO_EXEC.pedido; const k = x.caso ? caso(x.caso) : null;
        return el('tr', {}, el('td', {}, seloExec(x, true)),
          el('td', {}, el('div', { class: 'linha' }, icone(ti), el('strong', { text: x.tipo === 'pedido' ? nomePedido(x) : x.agente && x.tipo === 'conversa' ? `Especialista: ${NOMES_ESPECIALISTA[x.agente] || x.agente}` : tt })), x.erro ? el('div', { class: 'peq', 'data-estado': 'urgente', text: x.erro }) : null, usaOpus(x.agente) ? SELO_CREDITOS() : null),
          el('td', {}, k ? el('a', { href: `#/casos/${encodeURIComponent(k.id)}` }, ...fict(k.apelido)) : el('span', { class: 'suave', text: x.campanha ? 'campanha' : '—' })),
          el('td', { text: semFict(x.por || '') }), el('td', { text: dt(x.criada_em) }), el('td', {}, trilho(x)), el('td', { text: x.custo_usd != null ? usd(x.custo_usd) : '—' }),
          el('td', {}, botao('Ver passo a passo', { variante: 'fantasma', compacto: true, icone: 'list', on: { click: () => andamento(x.id) } })));
      }))) : vazio(f[0] === 'todas' ? 'Nenhuma execução ainda.' : `Nenhuma execução "${f[1].toLowerCase()}".`, f[0] === 'todas' ? el('a', { slot: 'button', 'data-variante': 'contorno', href: '#/escritorio/hoje' }, icone('play'), 'Ver os pedidos de hoje') : null, f[2]);
    const r = D.rotinas || {};
    const rot = (r.execucoes || []).slice(0, 15);
    return paginaAjuste('Execuções', 'O que a equipe do ADV e as rotinas do escritório rodaram, com o estado explicado e o passo a passo. Só leitura.',
      el('div', { slot: 'report-numeros' },
        cartaoNumero({ ic: 'list-checks', rotulo: 'Execuções', valor: lista.length, apoio: 'as 100 mais recentes', texto: 'Pedidos dos casos, conversas com especialista, equipe do marketing e as suas perguntas à Lia.' }),
        cartaoNumero({ ic: 'circle-check', rotulo: 'Concluídas', valor: lista.filter(FILTROS_EXEC[1][3]).length, apoio: 'terminaram dentro dos limites', texto: FILTROS_EXEC[1][2] }),
        cartaoNumero({ ic: 'triangle-exclamation-point', rotulo: 'Com problema', valor: lista.filter(FILTROS_EXEC[2][3]).length, apoio: 'erro, interrupção ou ação recusada', estado: lista.some(FILTROS_EXEC[2][3]) ? 'pendente' : null, texto: FILTROS_EXEC[2][2] }),
        cartaoNumero({ ic: 'coins', rotulo: 'Gasto', valor: usd(gasto) || 'US$ 0,00', apoio: 'somado das execuções listadas', texto: 'O custo que o Claude CLI informa no fim de cada execução. O limite é de US$ 5 por pedido.' })),
      secaoAjuste('Equipe', f[2], chips, tabela),
      secaoAjuste('Rotinas', 'Vigia e backup, pelo estado gravado no escritório (cada rotina guarda as 60 últimas vezes).',
        rot.length ? el('ul', { slot: 'lista-simples' }, rot.map((x) => { const R = ROTINAS.find((y) => y.id === x.rotina); return el('li', { class: 'linha' }, icone(R?.ic || 'timer'), el('strong', { text: R?.nome || x.rotina }), el('span', { class: 'suave peq', text: dt(x.em) }), selo('rodou', 'assinado', 'check')); }))
          : vazio('Nenhuma rotina registrou execução ainda.', el('a', { slot: 'button', 'data-variante': 'contorno', href: '#/operacoes/rotinas' }, icone('timer'), 'Ver as rotinas'), 'cada vez que a vigia ou o backup rodam no computador do escritório.')));
  }
  /**
   * Rotinas (itens 172 e 191; LíderHub: lista de automações Quando · Então · Último uso · 7 dias e prévia antes de abrir).
   * O que dispara, o que faz e o que acontece depois repetem referencias/vigia.md; mudar é no agendamento do escritório.
   */
  /**
   * O que pede atenção na operação do escritório (selo de Gestão no trilho e a tela Agora): servidor fora do ar,
   * automação pausada, rotina atrasada e backup sem pasta. Só com os dados do /api/painel (nada de chave nem pid).
   */
  function problemasDeOperacao() {
    if (!D?.config) return [];
    const out = [];
    const sv = D.config.servidor;
    if (sv?.ligado_alguma_vez && !sv.no_ar) out.push({ t: 'Servidor do escritório fora do ar', estado: 'urgente' });
    for (const f of sv?.no_ar ? sv.fora || [] : []) out.push({ t: `${f.nome === 'lia' ? 'A Lia' : f.nome} desligada: ${f.motivo}`, estado: 'pendente' });
    if (D.config.automacoes?.pausado) out.push({ t: `Automações pausadas: ${D.config.automacoes.pausado.motivo}`, estado: 'pendente' });
    const r = D.rotinas || {};
    for (const R of ROTINAS) if (r[R.id] && (Date.now() - Date.parse(r[R.id])) / 86_400_000 > R.dias) out.push({ t: `Rotina atrasada: ${R.nome}`, estado: 'pendente' });
    if (!D.config.backup) out.push({ t: 'Backup sem pasta definida', estado: 'pendente' });
    return out;
  }
  /** Gestão › Agora: servidor, equipe de IA, automações, rotinas e backup, cada um com o atalho para a tela dele. */
  function telaOperacoes() {
    if (!MODO_API) return paginaAjuste('Agora', 'O estado do servidor do escritório, da equipe de IA e das rotinas.', secaoAjuste('Na demonstração', null, vazio('A demonstração estática não tem servidor nem rotinas.', null, 'no servidor do escritório, o que está no ar, a equipe de IA, as automações, as rotinas e o backup.')));
    if (E.execTodas === undefined) carregar('execucoes:todas', '/api/execucoes/todas', (r) => { E.execTodas = r.execucoes; if (r.executor) EXECUTOR = r.executor; });
    const c = D.config || {}; const sv = c.servidor || {}; const a = c.automacoes || {}; const r = D.rotinas || {};
    const probs = problemasDeOperacao();
    const hora = (iso) => (iso ? `${dataBR(iso)} ${new Date(iso).toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' })}` : '');
    // O painel está no ar (é ele que mostra esta tela), mesmo ligado à parte do adv servidor; a equipe de IA, pelo
    // executor que respondeu; a Lia, pelo estado do adv servidor.
    const lia = (sv.partes || []).find((x) => x.nome === 'lia'); const liaFora = (sv.fora || []).find((x) => x.nome === 'lia');
    const seloLia = sv.no_ar && lia?.no_ar ? selo(`No ar, porta ${lia.porta}`, 'assinado', 'circle-check') : liaFora ? selo('Desligada', 'pendente', 'circle-dashed') : selo(sv.ligado_alguma_vez ? 'Fora do ar' : 'Não ligada', sv.ligado_alguma_vez ? 'urgente' : null, sv.ligado_alguma_vez ? 'circle-x' : 'circle-dashed');
    const hoje = HOJE;
    const execHoje = (E.execTodas || []).filter((x) => (x.criada_em || '').slice(0, 10) === hoje);
    const gastoHoje = execHoje.reduce((t, x) => t + (x.custo_usd || 0), 0);
    const ir2 = (rot, href) => el('a', { slot: 'button', 'data-variante': 'fantasma', href }, rot, icone('chevron-right'));
    return paginaAjuste('Agora', 'O que está no ar, o que a equipe de IA rodou hoje, as automações, as rotinas e o backup. Só a advogada roda; a equipe vê.',
      probs.length ? el('div', { slot: 'operacoes-alertas' }, probs.map((p) => el('p', { class: 'linha', 'data-estado': p.estado }, icone(p.estado === 'urgente' ? 'circle-x' : 'triangle-exclamation-point'), p.t)))
        : el('p', { class: 'linha', 'data-estado': 'assinado', style: 'padding:0 0 8px' }, icone('circle-check'), 'Tudo em ordem.'),
      secaoAjuste('Servidor do escritório', sv.ligado_alguma_vez ? (sv.no_ar ? `No ar desde ${hora(sv.desde)}.` : 'Fora do ar: ligue de novo no computador do escritório (no Windows, basta entrar de novo).') : 'Nunca foi ligado: ligue no computador do escritório.',
        linhaValor('layout-dashboard', 'Painel', sv.no_ar ? 'pelo servidor do escritório' : 'ligado à parte (sem o servidor do escritório)', selo('No ar', 'assinado', 'circle-check')),
        linhaValor('bot', 'Equipe de IA', EXECUTOR?.ligado ? `${EXECUTOR.rodando ? 'rodando um pedido' : 'esperando pedido'}${EXECUTOR.modo ? ` (${EXECUTOR.modo === 'anthropic-api' ? 'API Anthropic' : 'Claude CLI'})` : ''}${EXECUTOR.fila ? ` · ${EXECUTOR.fila} na fila` : ''}` : 'desligada (o /adv liga o painel com ela; no Docker, ADV_EXECUTOR=1)',
          EXECUTOR?.ligado ? selo('Ligada', 'assinado', 'circle-check') : selo('Desligada', null, 'circle-dashed')),
        linhaValor('message-circle', 'Lia (WhatsApp)', liaFora ? liaFora.motivo : lia?.no_ar ? 'responde quem escreve' : 'liga com o servidor do escritório e as chaves do WhatsApp', seloLia),
        detalhesTecnicos(el('span', { class: 'peq suave', text: 'Para ligar no computador do escritório:' }), el('div', { slot: 'comando', text: 'adv servidor --fundo --executor' }))),
      secaoAjuste('Equipe de IA hoje', null,
        linhaValor('list-checks', 'Execuções', E.execTodas === undefined ? 'lendo…' : `${execHoje.length} hoje · ${execHoje.filter((x) => ['erro', 'interrompida', 'cancelada'].includes(x.estado)).length} com problema`, ir2('Ver', '#/equipe/execucoes')),
        linhaValor('coins', 'Gasto de hoje', E.execTodas === undefined ? 'lendo…' : usd(gastoHoje), null),
        linhaValor('bot', 'Automações', a.ligado ? (a.pausado ? `pausadas: ${a.pausado.motivo}` : `ligadas · ${usd(a.gasto_hoje_usd || 0)} de ${usd(a.teto_dia_usd || 0)} hoje`) : 'desligadas', ir2('Ajustar', '#/equipe/automacoes'))),
      secaoAjuste('Rotinas', null, ...ROTINAS.filter((R) => R.id !== 'backup').map((R) => linhaValor(R.ic, R.nome, el('span', { class: 'linha', style: 'gap:6px;flex-wrap:wrap' }, el('span', { class: 'peq', text: hora(r[R.id]) || '—' }), estadoRotina(R, r)), botaoRodarRotina(R.id))),
        el('div', { style: 'padding:8px 14px' }, ir2('Ver todas as rotinas', '#/operacoes/rotinas'))),
      secaoAjuste('Backup', c.backup ? null : 'Sem pasta de backup: defina no terminal do computador do escritório (adv config --backup <pasta>), em outro disco ou pasta sincronizada. As cópias guardadas ficam em Gestão › Rotinas.',
        linhaValor('cloud-check', 'Último backup', c.ultimo_backup ? dataBR(c.ultimo_backup) : 'nunca', c.backup ? botaoRodarRotina('backup') : null),
        linhaValor('trash', 'Lixeira', 'restaurar ou apagar de vez', ir2('Abrir', '#/operacoes/lixeira'))));
  }
  const ROTINAS = [
    { id: 'intimacoes', nome: 'Intimações (DJEN)', ic: 'scale', quando: 'Todo dia útil, no agendamento do computador do escritório', entao: 'Lê as comunicações do DJEN pelos números da OAB e lança prazos e avisos', depois: 'Prazo novo aparece em Prazos e no sino. Nada é protocolado.', cmd: 'adv vigia intimacoes', dias: 2 },
    { id: 'movimentos', nome: 'Movimentos (DataJud)', ic: 'gavel', quando: 'Uma vez por semana', entao: 'Lê os movimentos dos processos no DataJud', depois: 'Movimento relevante vira aviso no caso.', cmd: 'adv vigia movimentos', dias: 7 },
    { id: 'prazos', nome: 'Prazos', ic: 'hourglass', quando: 'Todo dia', entao: 'Confere os prazos que vencem e avisa com antecedência', depois: 'Aviso no sino e no Hoje, pela antecedência do escritório.', cmd: 'adv vigia prazos', dias: 2 },
    { id: 'direitos', nome: 'Direitos (datas do benefício)', ic: 'shield', quando: 'Uma vez por mês', entao: 'Confere as datas do direito (idade, carência, cessação)', depois: 'Aviso quando um cliente alcança um direito ou um benefício vai cessar.', cmd: 'adv vigia direitos', dias: 31 },
    { id: 'backup', nome: 'Backup', ic: 'cloud-check', quando: 'Uma vez por semana', entao: 'Copia o escritório para a pasta de backup', depois: 'Se atrasar, aviso no sino.', cmd: 'adv backup', dias: 7 },
  ];
  function estadoRotina(R, r) {
    const iso = r[R.id];
    if (!iso) return comDica(selo('Nunca rodou', null, 'circle-dashed'), 'Sem registro no estado da vigia. Confira o agendamento no computador do escritório.');
    return (Date.now() - Date.parse(iso)) / 86_400_000 > R.dias
      ? comDica(selo('Atrasada', 'pendente', 'clock'), `Devia rodar a cada ${R.dias} dia${R.dias > 1 ? 's' : ''} e passou disso. Confira o agendamento.`)
      : comDica(selo('Em dia', 'assinado', 'check'), `Rodou dentro do intervalo esperado (até ${R.dias} dia${R.dias > 1 ? 's' : ''}).`);
  }
  /** "Rodar agora" uma rotina (ação rotina_rodar, só a advogada): DJEN e DataJud podem levar até 3 minutos. */
  const botaoRodarRotina = (id, compacto = true) => (MODO_API ? botao('Rodar agora', { variante: 'contorno', compacto, icone: 'play', escrita: true, advogada: true,
    on: { click: (e) => { const b = e.currentTarget; b.disabled = true; avisar('Rodando… DJEN e DataJud podem levar alguns minutos.'); fazer('', { acao: 'rotina_rodar', rotina: id }).catch(() => {}).finally(() => { if (b.isConnected) b.disabled = false; }); } } }) : null);
  function previaRotina(R) {
    const r = D.rotinas || {};
    const no = (ic, t, sub) => el('li', {}, el('span', { slot: 'fluxo-icone', 'aria-hidden': 'true' }, icone(ic)), el('div', {}, el('strong', { text: t }), el('div', { class: 'peq suave', text: sub })));
    const d = el('dialog', { slot: 'dialog', 'aria-labelledby': 'rot-t' }, el('form', { method: 'dialog' },
      el('div', { slot: 'dialog-corpo' }, el('h2', { id: 'rot-t', text: R.nome }),
        el('ol', { slot: 'fluxo-rotina', 'aria-label': 'Como a rotina funciona' }, no('timer', 'Quando', R.quando), no(R.ic, 'Então', R.entao), no('bell', 'Depois', R.depois)),
        el('p', { class: 'linha' }, 'Última vez: ', el('strong', { text: r[R.id] ? new Date(r[R.id]).toLocaleString('pt-BR') : 'nunca' }), estadoRotina(R, r)),
        el('p', { class: 'peq suave', text: MODO_API ? 'O horário fica no agendador do computador do escritório. "Rodar agora" roda uma vez, fora do horário (só a advogada).' : 'Para mudar o horário ou rodar agora, use o terminal do computador do escritório. O painel não agenda nem roda rotinas.' }),
        el('div', { slot: 'settings-row-comando' }, el('code', { text: R.cmd }), el('button', { type: 'button', 'aria-label': `Copiar o comando: ${R.cmd}`, title: 'Copiar o comando', on: { click: () => copiar(R.cmd, CMD_COPIADO) } }, icone('copy')))),
      el('div', { slot: 'dialog-pe' }, botaoRodarRotina(R.id, false), el('button', { slot: 'button', 'data-variante': 'primario', type: 'submit' }, 'Fechar'))));
    d.addEventListener('close', () => d.remove());
    document.body.append(d); d.showModal();
  }
  /** Ajustes › Lia do painel (item 189): as respostas marcadas como útil ou não útil, para a advogada corrigir referencias/lia.md. */
  function telaConfigLia() {
    // Auditoria de UX (04/12/2026): sem jargão nem caminho de arquivo na abertura; o estado da Lia antes das avaliações;
    // números no topo; filtros só quando há o que filtrar (e com respiro dentro do quadro); cada avaliação copiável.
    const intro = 'A Lia é a assistente do painel: responde sobre os casos e o escritório só consultando, sem gravar nem enviar nada. Cada resposta tem Útil e Não útil, e o que foi marcado aparece aqui para você decidir o que ajustar.';
    const ajustar = 'As regras da Lia ficam no plugin, em referencias/lia.md. Para ajustar, copie a avaliação e peça a mudança no Antigravity.';
    const estado = () => secaoAjuste('Situação', null,
      linhaValor('sparkles', 'Lia', EXECUTOR?.ligado ? 'Respondendo. Só a advogada pergunta, uma pergunta por vez.' : 'Desligada: a Lia responde pela equipe de IA, e o painel foi ligado sem ela.',
        EXECUTOR?.ligado ? selo('Ligada', 'assinado', 'circle-check') : el('a', { slot: 'button', 'data-variante': 'contorno', href: '#/operacoes' }, 'Ver em Gestão', icone('chevron-right'))),
      linhaValor('scroll-text', 'Regras', el('span', { class: 'linha' }, 'referencias/lia.md, no plugin', dica(ajustar))));
    if (!MODO_API) return paginaAjuste('Lia do painel', intro, secaoAjuste('Avaliações', null, vazio('Nenhuma avaliação na demonstração.', null, 'as respostas da Lia que você marcou como útil ou não útil, com a pergunta.')));
    if (SESSAO?.papel !== 'advogada') return paginaAjuste('Lia do painel', intro, secaoAjuste('Avaliações', null, vazio('Só a advogada pergunta à Lia e vê as avaliações.')));
    if (E.liaAval === undefined) { carregar('lia:avaliacoes', '/api/lia/avaliacoes', (r) => { E.liaAval = r.avaliacoes; }); return esqueleto('Lendo as avaliações…', 4); }
    const l = E.liaAval || [];
    const nNao = l.filter((a) => a.avaliacao === 'nao_util').length; const nSim = l.length - nNao;
    const filtro = E.filtroLiaAval || (nNao ? 'nao_util' : 'todas');
    const vis = l.filter((a) => filtro === 'todas' || a.avaliacao === filtro);
    const chip = (v, t, n) => el('button', { type: 'button', slot: 'filter-pill', 'aria-pressed': String(filtro === v), on: { click: () => { E.filtroLiaAval = v; conteudo(rota()); } } }, t, ' ', contagem(n, v === 'nao_util' && n ? 'pendente' : null));
    const quando = (iso) => new Date(iso).toLocaleString('pt-BR', { day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' });
    const copiarAval = (a) => copiar(`Avaliação da Lia (${a.avaliacao === 'util' ? 'útil' : 'não útil'}, ${quando(a.em)})\n\nPergunta: ${a.pergunta}\n\nResposta: ${a.resposta || '(sem texto)'}`, 'Avaliação copiada. Cole no Antigravity junto com o ajuste que quer.');
    const itens = vis.map((a) => el('li', {},
      el('div', { class: 'linha' }, selo(a.avaliacao === 'util' ? 'Útil' : 'Não útil', a.avaliacao === 'util' ? 'assinado' : 'urgente', a.avaliacao === 'util' ? 'thumbs-up' : 'thumbs-down'),
        el('span', { class: 'peq suave', text: quando(a.em) }), el('span', { class: 'espaco' }),
        botao('Copiar pergunta e resposta', { variante: 'fantasma', compacto: true, icone: 'copy', on: { click: () => copiarAval(a) } })),
      el('p', {}, el('strong', { text: 'Pergunta: ' }), a.pergunta),
      a.resposta ? el('details', {}, el('summary', { class: 'peq' }, 'Resposta da Lia'), el('p', { class: 'peq', style: 'white-space:pre-wrap', text: a.resposta })) : null));
    return paginaAjuste('Lia do painel', intro,
      l.length ? el('div', { slot: 'report-numeros' },
        cartaoNumero({ ic: 'thumbs-down', rotulo: 'Não útil', valor: nNao, apoio: nNao ? 'comece por estas' : 'nenhuma por enquanto', estado: nNao ? 'pendente' : null, texto: 'Respostas que você marcou como não úteis. São as que mais ensinam o que ajustar nas regras.' }),
        cartaoNumero({ ic: 'thumbs-up', rotulo: 'Útil', valor: nSim, apoio: 'o que já funciona', texto: 'Respostas marcadas como úteis. Servem de exemplo do que manter.' })) : null,
      estado(),
      secaoAjuste('Avaliações', l.length ? 'As 200 mais recentes, da mais nova para a mais antiga.' : null,
        l.length ? el('div', { slot: 'filter-pills', role: 'group', 'aria-label': 'Avaliação' }, chip('nao_util', 'Não útil', nNao), chip('util', 'Útil', nSim), chip('todas', 'Todas', l.length)) : null,
        itens.length ? el('ul', { slot: 'lista-avaliacoes' }, itens)
          : vazio(l.length ? 'Nada com essa marca.' : 'Nenhuma avaliação ainda.', l.length ? null : EXECUTOR?.ligado ? botao('Perguntar à Lia', { variante: 'contorno', icone: 'sparkles', on: { click: () => abrirLia() } }) : null,
            'quando você marcar uma resposta da Lia como útil ou não útil, ela aparece aqui, com a pergunta.')));
  }
  const TELAS_CONFIG = { escritorio: telaConfigEscritorio, pessoas: telaConfigPessoas, metas: telaConfigMetas, alertas: telaConfigAlertas, atendimento: telaConfigAtendimento, integracoes: telaConfigIntegracoes, mcp: telaConfigMcp, rotinas: telaConfigRotinas, automacoes: telaConfigAutomacoes, lixeira: telaConfigLixeira, execucoes: telaConfigExecucoes, lia: telaConfigLia, conta: telaConfigConta, sobre: telaConfigSobre };

  function telaRegistro() {
    const reg = MODO_API
      ? (D.registro || []).map((r) => ({ ...r, quem: r.apelido, quando: `${r.data.split('-').reverse().join('/')}${r.em ? `, ${new Date(r.em).toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' })}` : ''}` }))
      : [...E.aprovados.values()].map((a) => ({ ...a, quando: `${curta(HOJE)}, agora (simulado)` }));
    const porR = E.porRegistro || '';
    const regTodos = reg;
    const regVis = regTodos.filter((a) => !porR || semFict(a.por) === porR);
    const pessoasR = [...new Set(regTodos.map((a) => semFict(a.por)).filter(Boolean))];
    const barra = el('div', { slot: 'toolbar' }, el('h1', { text: 'Registro de aprovações' }),
      // Filtro por pessoa e exportação (item 86).
      pessoasR.length > 1 ? el('select', { slot: 'select', 'data-tamanho': 'm', 'aria-label': 'Quem aprovou', on: { change: (e) => { E.porRegistro = e.target.value; conteudo(rota()); } } }, [['', 'Todas as pessoas'], ...pessoasR.map((x) => [x, x])].map(([v, t]) => el('option', { value: v, text: t, selected: porR === v }))) : null,
      el('span', { class: 'espaco' }),
      regTodos.length ? botao('Exportar planilha', { variante: 'fantasma', icone: 'download', on: { click: () => baixarCsv('registro-aprovacoes', ['O quê', 'Caso', 'Decisão', 'Por', 'Quando', 'SHA-256'], regVis.map((a) => [a.titulo, semFict(a.quem), a.decisao, semFict(a.por), a.quando, a.pacote || ''])) } }) : null);
    if (!reg.length) return [barra, vazio('Nenhuma aprovação registrada ainda. Cada aprovação aparece aqui com quem aprovou, quando e a versão exata do que foi aprovado.', el('a', { slot: 'button', 'data-variante': 'contorno', href: '#/aprovacoes/pendentes' }, icone('file-pen-line'), 'Ver pendentes'))];
    return [barra, el('div', { slot: 'record-table-frame' }, el('table', { slot: 'record-table' },
      el('thead', {}, el('tr', {}, ['O quê', 'Quem', 'Decisão', 'Por', 'Quando', 'Versão lida'].map((t) => el('th', { scope: 'col', text: t })))),
      el('tbody', {}, regVis.map((a) => el('tr', {}, el('td', { text: a.titulo && a.portao && !String(a.titulo).startsWith('Portão') ? `Portão ${a.portao}: ${a.titulo}` : a.titulo }), el('td', {}, ...fict(a.quem)),
        el('td', {}, a.decisao, a.motivo ? el('div', { class: 'peq suave', text: a.motivo }) : null),
        el('td', { text: semFict(a.por) }), el('td', { text: a.quando }), el('td', {}, a.pacote ? comDica(selo('Registrada', 'assinado', 'check'), `${DICA_HASH} (${curtoHash(a.pacote)})`) : '—'))))))];
  }

  // ---------- Página de notificações (item 16: abas Tudo e Não lidas, filtro por tipo, "Você chegou ao fim") ----------
  function telaNotificacoes() {
    const aba = E.abaNotif || 'tudo';
    const tipo = E.tipoNotif || '';
    const todas = lerNotif();
    const l = todas.filter((n) => (aba === 'tudo' || !n.lida) && (!tipo || n.tipo === tipo));
    const marcar = (fn) => { gravarNotif(lerNotif().map((x) => (fn(x) ? { ...x, lida: true } : x))); desenhar(); };
    return [el('div', { slot: 'toolbar' }, el('h1', { text: 'Notificações' }),
      el('div', { slot: 'tabs', role: 'tablist', 'aria-label': 'Notificações', style: 'border:0;padding:0;background:none;position:static' }, [['tudo', 'Tudo', todas.length], ['nao-lidas', 'Não lidas', todas.filter((n) => !n.lida).length]].map(([v, t, n]) =>
        el('button', { type: 'button', role: 'tab', 'aria-selected': String(aba === v), on: { click: () => { E.abaNotif = v; conteudo(rota()); } } }, t, ' ', contagem(n)))),
      el('select', { slot: 'select', 'data-tamanho': 'm', 'aria-label': 'Tipo', on: { change: (e) => { E.tipoNotif = e.target.value; conteudo(rota()); } } },
        [['', 'Todos os tipos'], ...EVENTOS_ALERTA.map((e) => [e.id, e.nome])].map(([v, t]) => el('option', { value: v, text: t, selected: tipo === v }))),
      el('span', { class: 'espaco' }),
      todas.some((n) => !n.lida) ? botao('Marcar todas como lidas', { variante: 'fantasma', icone: 'check-check', on: { click: () => marcar(() => true) } }) : null,
      todas.length ? botao('Limpar lidas', { variante: 'fantasma', icone: 'x', on: { click: () => { const antes = lerNotif(); gravarNotif(antes.filter((x) => !x.lida)); desenhar(); avisar('Notificações lidas removidas.', null, ['Desfazer', () => { gravarNotif(antes); desenhar(); }]); } } }) : null),
    el('div', { slot: 'report-corpo' }, l.length ? el('section', { slot: 'report-chart-card' }, l.map((n) => {
      const [t, sub, href] = textoNotif(n);
      return el('div', { slot: 'notif-item', 'data-lida': n.lida || null }, el('span', { slot: 'report-stat-icone' }, icone(ICONE_NOTIF[n.tipo] || 'bell')),
        el('a', { href, on: { click: () => marcar((x) => x.id === n.id) } }, el('div', { text: t }), el('div', { class: 'peq suave', text: [sub, `${dataBR(n.em)} ${new Date(n.em).toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' })}`].filter(Boolean).join(' · ') })),
        n.lida ? null : el('button', { type: 'button', 'aria-label': 'Marcar como lida', title: 'Marcar como lida', on: { click: () => marcar((x) => x.id === n.id) } }, icone('check')));
    }), el('p', { class: 'peq suave', style: 'text-align:center;padding:8px', text: 'Você chegou ao fim. O painel guarda as 60 mais recentes, só neste navegador.' }))
      : vazio(aba === 'tudo' ? 'Nenhuma notificação ainda.' : 'Nenhuma não lida.'))];
  }

  // ---------- Primeiros passos (itens 19 e 20: checklist com progresso, % e próximo passo) ----------
  function passos() {
    const c = D.config;
    const im = D.intimacoes;
    return [
      { id: 'advogada', nome: 'Advogada e OAB', desc: 'Identifica quem assina nos contratos, procurações e aprovações.', feito: Boolean(c?.advogado && c?.oabs?.length), acao: 'Configurar em Escritório', cmd: MODO_API ? null : 'adv config --advogado "Nome" --oab 123456/UF', href: '#/config/escritorio' },
      { id: 'usuarios', nome: 'Pessoas no painel (advogada e equipe)', desc: 'Cada pessoa entra com seu login, papel e senha própria.', feito: (D.usuarios || []).length >= 2, acao: 'Gerenciar pessoas', cmd: MODO_API ? null : 'node painel-web/servidor.mjs usuario novo <login> --nome "Nome" --papel equipe', href: '#/config/pessoas' },
      { id: 'vigia', nome: 'Vigia do DJEN lendo as intimações', desc: 'Monitora publicações oficiais e abre prazos automaticamente.', feito: Boolean(im?.ultima_leitura), acao: 'Ver intimações', cmd: MODO_API ? null : 'adv vigia', rodar: 'intimacoes', href: '#/prazos/intimacoes' },
      { id: 'backup', nome: 'Backup da pasta do escritório', desc: 'Cópias diárias dos casos e documentos em segurança.', feito: Boolean(c?.backup), acao: 'Ver em Escritório', cmd: MODO_API ? null : 'adv config --backup <pasta>', rodar: 'backup', href: '#/config/escritorio' },
      { id: 'metas', nome: 'Metas e limites conferidos', desc: 'Define prazos internos por etapa e alertas de processo parado.', feito: Boolean(c && Object.keys(c.metas || {}).length), acao: 'Ajustar metas', cmd: MODO_API ? null : 'adv config --meta <etapa>=<dias>,…', href: '#/config/metas' },
      ...passosDosCanais(),
      { id: 'alertas', nome: 'Alertas e sons deste navegador', desc: 'Avisa na tela e toca som quando chegam prazos ou mensagens.', feito: (() => { try { return Boolean(localStorage.getItem(chaveAlertas())); } catch { return false; } })(), acao: 'Configurar alertas', cmd: null, href: '#/config/alertas' },
    ];
  }
  /**
   * Passos dos canais e da IA (Lote 5 do plano dos dois WhatsApps). `feito: null` = ainda não conferido (as chaves, as
   * propostas e o executor vêm de leituras à parte): não conta como pendente na coluna, e a tela pede a leitura.
   */
  function passosDosCanais() {
    const ch = MODO_API ? E.chaves : null;
    const vars = ch ? (ch.apis || []).flatMap((a) => a.variaveis) : [];
    const tem = (n) => (ch ? Boolean(vars.find((v) => v.nome === n)?.preenchida) : null);
    const canais = ch?.canais_do_escritorio || [];
    const credOk = (c) => (c.provedor === 'evolution' ? ['EVOLUTION_API_URL', 'EVOLUTION_API_KEY'] : ['WHATSAPP_TOKEN', 'WHATSAPP_APP_SECRET', 'WHATSAPP_VERIFY_TOKEN']).every(tem);
    const advogada = !MODO_API || SESSAO?.papel === 'advogada';
    return [
      { id: 'claude', nome: 'Chave do Claude (API da Anthropic)', desc: 'Liga o atendente do WhatsApp, a Lia do painel e a equipe de IA. Sem ela, o resto do painel funciona.', feito: tem('ANTHROPIC_API_KEY'), acao: 'Abrir Integrações', cmd: MODO_API ? null : 'adv chaves --definir ANTHROPIC_API_KEY', href: '#/config/integracoes' },
      { id: 'wa-atendimento', nome: 'WhatsApp de atendimento', desc: 'O número que conversa com quem procura o escritório. No não oficial (Evolution), pareie pelo QR Code em Integrações; no oficial, confira as chaves da Meta.', feito: ch ? canais.some((c) => c.funcao === 'atendimento' && credOk(c)) : null, acao: 'Conectar em Integrações', cmd: MODO_API ? null : 'adv whatsapp canal --id atendimento --provedor evolution --funcao atendimento --instancia <nome>', href: '#/config/integracoes' },
      { id: 'wa-oficial', nome: 'WhatsApp oficial dos anúncios (opcional)', desc: 'Só se o escritório anuncia com o botão do WhatsApp: o número da API oficial da Meta, com a função marketing.', feito: ch ? canais.some((c) => c.funcao === 'marketing' && c.provedor === 'meta' && credOk(c)) : null, acao: 'Ver canais', cmd: MODO_API ? null : 'adv whatsapp canal --id marketing --provedor meta --funcao marketing --phone-number-id <id>', href: '#/config/integracoes' },
      { id: 'roteiros', nome: 'Atendimento e roteiros', desc: 'Horários, consultas e os assuntos que a assistente atende (roteiros ligados).', feito: Boolean(D.atendimento), acao: 'Ajustar o atendimento', cmd: MODO_API ? null : 'adv whatsapp config', href: '#/config/atendimento' },
      ...(advogada ? [{ id: 'proposta', nome: 'Proposta padrão aprovada', desc: 'O texto de honorários que a assistente pode apresentar sem esperar caso a caso. Só a advogada escreve e aprova.', feito: MODO_API && E.propostasPadrao ? E.propostasPadrao.some((p) => p.estado === 'aprovada') : null, acao: 'Escrever a proposta', cmd: MODO_API ? null : 'adv whatsapp proposta-padrao --roteiro <id> --modelo --por "<nome>"', href: '#/config/atendimento' }] : []),
      { id: 'zapsign', nome: 'ZapSign no sandbox', desc: 'Assinatura do pacote aprovado. Comece no sandbox (nada vale juridicamente) e troque para produção depois do teste.', feito: tem('ZAPSIGN_API_TOKEN'), acao: 'Configurar o ZapSign', cmd: MODO_API ? null : 'adv chaves --definir ZAPSIGN_API_TOKEN', href: '#/config/integracoes' },
      { id: 'executor', nome: 'Equipe de IA ligada (executor)', desc: 'Roda os pedidos da equipe de IA e as automações, um por vez, com teto de gasto. Liga com o painel pelo /adv.', feito: MODO_API && EXECUTOR ? Boolean(EXECUTOR.ligado) : null, acao: 'Ver a equipe de IA', cmd: MODO_API ? null : 'adv config --painel-executor sim', href: '#/equipe/execucoes' },
    ];
  }
  const passosPendentes = () => (D.config ? passos().filter((p) => p.feito === false) : []);

  function telaPrimeirosPassos() {
    // As leituras à parte que dizem se os passos dos canais estão feitos (Lote 5).
    if (MODO_API && !E.chaves) carregar('chaves', '/api/chaves', (r) => { E.chaves = r; });
    if (MODO_API && SESSAO?.papel === 'advogada' && E.propostasPadrao === undefined) carregar('propostas-padrao', '/api/propostas-padrao', (r) => { E.propostasPadrao = r.propostas; });
    if (MODO_API && !EXECUTOR) carregarExecucoes();
    const l = passos();
    const feitos = l.filter((p) => p.feito).length;
    const pctFeito = l.length ? Math.round((feitos / l.length) * 100) : 0;
    const prox = l.find((p) => !p.feito) || null;
    const resumo = el('div', { slot: 'passos-resumo' },
      el('div', { slot: 'passos-progresso' },
        el('div', { class: 'linha', style: 'justify-content:space-between;width:100%' },
          el('strong', { text: `${pctFeito}% concluído` }),
          el('span', { class: 'peq suave', text: `${feitos} de ${l.length} etapas prontas` })),
        el('div', { slot: 'case-card-regua', style: 'height:8px', role: 'progressbar', 'aria-label': 'Progresso dos primeiros passos', 'aria-valuemin': '0', 'aria-valuemax': '100', 'aria-valuenow': String(pctFeito) },
          l.map((p) => el('i', { 'data-passo': p.feito ? 'feito' : 'futuro' }))),
        el('div', { class: 'linha', style: 'gap:8px;flex-wrap:wrap;margin-top:4px' },
          el('a', { slot: 'button', 'data-variante': 'contorno', 'data-tamanho': 'm', href: '#/config/integracoes' }, icone('key-round'), 'Chaves e integrações'),
          el('a', { slot: 'button', 'data-variante': 'contorno', 'data-tamanho': 'm', href: '#/config/conta' }, icone('shield-check'), 'Minha conta e 2FA'))),
      prox ? el('div', { slot: 'passos-proximo' },
        el('span', { class: 'peq suave', text: 'Próximo passo recomendado' }),
        el('strong', { text: prox.nome }),
        el('p', { class: 'peq suave', text: prox.desc }),
        el('div', { class: 'linha', style: 'gap:8px;flex-wrap:wrap;margin-top:auto' },
          MODO_API && prox.rodar ? botaoRodarRotina(prox.rodar) : null,
          el('a', { slot: 'button', 'data-variante': 'primario', href: prox.href }, prox.acao, icone('arrow-right'))))
        : el('div', { slot: 'passos-proximo' },
          el('strong', { text: 'Escritório configurado!' }),
          el('p', { class: 'peq suave', text: 'Todos os passos iniciais estão concluídos. Confira também Integrações para WhatsApp e ZapSign.' }),
          el('a', { slot: 'button', 'data-variante': 'contorno', href: '#/escritorio/hoje' }, 'Ir para Hoje', icone('arrow-right'))));
    return [el('div', { slot: 'toolbar' }, el('h1', { text: 'Primeiros passos' }), el('span', { class: 'peq suave', text: `${feitos} de ${l.length} feitos · ${pctFeito}%` })),
      el('div', { slot: 'settings-page' },
        resumo,
        el('div', { slot: 'settings-section-content' }, l.map((p) => el('div', { slot: 'settings-row' },
          el('div', { slot: 'settings-row-rotulo' }, icone(p.feito ? 'circle-check' : 'circle-dashed'),
            el('div', {}, el('a', { href: p.href, text: p.nome }), el('div', { class: 'peq suave', style: 'font-weight:400', text: p.desc }))),
          el('div', { slot: 'settings-row-valor' }, selo(p.feito ? 'Feito' : p.feito === null ? (MODO_API ? 'Conferindo…' : 'No servidor') : 'Falta', p.feito ? 'assinado' : p.feito === null ? null : 'pendente')),
          MODO_API && p.rodar && !p.feito ? botaoRodarRotina(p.rodar)
            : p.cmd && !p.feito ? el('div', { slot: 'settings-row-comando', 'data-sempre': '' }, el('code', { text: p.cmd }), el('button', { type: 'button', 'aria-label': `Copiar o comando: ${p.cmd}`, title: 'Copiar o comando', on: { click: () => copiar(p.cmd, CMD_COPIADO) } }, icone('copy')))
              : !p.feito ? el('a', { slot: 'button', 'data-variante': 'contorno', href: p.href }, p.acao) : el('span')))),
        el('p', { class: 'peq suave', text: MODO_API ? 'Some da coluna quando tudo estiver feito. Tudo pode ser configurado pelo próprio painel (incluindo chaves e WhatsApp em Ajustes › Integrações).' : 'Some da coluna quando tudo estiver feito. No protótipo, os botões levam às telas de configuração.' }))];
  }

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

  // ---------- Ajuda (item 21: o [Docs] do LíderHub vira uma explicação curta de cada tela e a referência do adv) ----------
  function botaoAjuda(r) {
    const a = AJUDA[r[0]];
    if (!a) return null;
    return el('button', { type: 'button', slot: 'button', 'data-variante': 'fantasma', 'data-icone': true, 'aria-label': 'Ajuda desta tela', title: 'Ajuda desta tela', 'aria-haspopup': 'dialog', on: { click: (e) => popoverEm(e.currentTarget, 'ajuda', 'Ajuda', () => [
      el('div', { slot: 'menu-cabecalho', 'data-titulo': true }, el('strong', { text: 'Ajuda' })),
      el('p', { class: 'peq', style: 'padding:4px 8px', text: a[0] }),
      el('p', { class: 'peq suave', style: 'padding:0 8px 6px' }, 'No plugin: ', el('code', { text: a[1] })),
    ], 300) } }, icone('circle-question-mark'));
  }

  // ---------- Avisos do painel (item 32: chip com popover, como "Você está offline") ----------
  function avisosDoPainel() {
    const l = [];
    if (E.falhaLeitura) l.push({ t: 'O painel não conseguiu reler o escritório', d: E.falhaLeitura, acao: ['Tentar de novo', () => atualizar(true)] });
    const im = D.intimacoes;
    if (im && im.ultima_leitura && (Date.now() - Date.parse(im.ultima_leitura)) / 86_400_000 > 2) l.push({ t: 'A vigia do DJEN não roda há mais de 2 dias', d: `Última leitura: ${dataBR(im.ultima_leitura)}. Intimações novas podem estar fora do painel. Rode adv vigia no terminal.`, href: '#/prazos/intimacoes', rotulo: 'Ver as intimações' });
    const c = D.config;
    if (c?.backup && c.ultimo_backup && (Date.now() - Date.parse(c.ultimo_backup)) / 86_400_000 > 7) l.push({ t: 'Backup com mais de 7 dias', d: `Último: ${dataBR(c.ultimo_backup)}. Rode adv backup.`, href: '#/config/escritorio', rotulo: 'Ver o escritório' });
    const semAcao = ativos().filter((x) => !x.proxima_acao?.descricao).length;
    // Auditoria de UX (04/12/2026): um aviso que nunca sai deixa de ser visto. Este pode ser dispensado e volta quando o
    // número de casos sem próxima ação passa do que estava ao dispensar (guardado só neste navegador).
    const dispensado = Number(localStorage.getItem('adv-aviso-sem-acao') ?? -1);
    if (dispensado > semAcao) localStorage.setItem('adv-aviso-sem-acao', String(semAcao));
    if (semAcao && semAcao > dispensado) l.push({ t: `${semAcao} caso${semAcao > 1 ? 's' : ''} sem próxima ação`, d: 'Caso sem próxima ação some da rotina de todo mundo. Defina o que fazer e quando.', href: '#/casos/sem-acao', rotulo: 'Ver os casos', dispensar: () => localStorage.setItem('adv-aviso-sem-acao', String(semAcao)) });
    if (!E.alertas && lerNotif().some((n) => !n.lida && n.tipo === 'prazo')) l.push({ t: 'Sons desligados com prazo urgente não lido', d: 'Ligue os sons no trilho para ser avisada na hora.', acao: ['Ligar sons', () => { E.alertas = true; tocar('bip', 0.01); desenhar(); }] });
    return l;
  }
  /** Um aviso do painel, com a ação que resolve (vai no sino). */
  function itemAviso(a, fechar) {
    return el('div', { slot: 'notif-item', style: 'grid-template-columns:24px 1fr' }, el('span', { slot: 'report-stat-icone', style: 'color:var(--pendente-ink)' }, icone('triangle-exclamation-point')),
      el('div', {}, el('div', { style: 'font-weight:600', text: a.t }), el('div', { class: 'peq suave', text: a.d }),
        el('div', { class: 'linha', style: 'margin-top:6px;gap:6px' },
          a.acao ? el('button', { type: 'button', slot: 'button', 'data-variante': 'contorno', on: { click: () => { fechar(); a.acao[1](); } } }, a.acao[0]) : a.href ? el('a', { slot: 'button', 'data-variante': 'contorno', href: a.href, on: { click: fechar } }, a.rotulo || 'Ver', icone('arrow-right')) : null,
          a.dispensar ? el('button', { type: 'button', slot: 'button', 'data-variante': 'fantasma', title: 'Volta se aparecer mais um caso sem próxima ação', on: { click: () => { a.dispensar(); fechar(); desenhar(); } } }, 'Dispensar') : null)));
  }


  // ---------- Listas numa linha só (04/12/2026): a célula cortada com … mostra o texto inteiro na dica ----------
  document.addEventListener('mouseover', (e) => {
    const td = e.target.closest?.('[data-slot="record-table"] td');
    if (!td || td.hasAttribute('title') || td.dataset.dica) return;
    const cortada = [td, ...td.querySelectorAll('*')].some((x) => x.scrollWidth > x.clientWidth + 1 && getComputedStyle(x).textOverflow === 'ellipsis');
    if (!cortada) return;
    const copia = td.cloneNode(true);
    copia.querySelectorAll('div.peq, [data-slot="caso-beneficio"]').forEach((d) => d.prepend(' · ')); // o detalhe que segue na mesma linha
    copia.querySelectorAll('.sr').forEach((d) => d.remove());
    const texto = copia.textContent.replace(/\s+/g, ' ').trim();
    if (texto) { td.title = texto; td.dataset.dica = '1'; }
  });

  // ---------- Cartão da pessoa ao passar o mouse no avatar (item 33: LíderHub hover-card) ----------
  let cartaoPessoa = null;
  document.addEventListener('mouseover', (e) => {
    const a = e.target.closest?.('[data-pessoa]');
    if (!a) { cartaoPessoa?.remove(); cartaoPessoa = null; return; }
    if (cartaoPessoa?.dataset.para === a.dataset.pessoa) return;
    cartaoPessoa?.remove();
    const nome = a.dataset.pessoa;
    const meus = ativos().filter((c) => c.responsavel === nome);
    const u = (D.usuarios || []).find((x) => semFict(x.nome) === semFict(nome));
    const r = a.getBoundingClientRect();
    cartaoPessoa = el('div', { slot: 'hover-card', 'data-para': nome, role: 'tooltip', style: `left:${Math.round(Math.min(r.left, innerWidth - 260))}px;top:${Math.round(r.bottom + 6 > innerHeight - 120 ? r.top - 110 : r.bottom + 6)}px` },
      el('div', { class: 'linha' }, avatar(nome), el('div', {}, el('strong', {}, ...fict(nome)), el('div', { class: 'peq suave', text: u ? (u.papel === 'advogada' ? 'Advogada' : 'Equipe') : 'Equipe' }))),
      el('div', { class: 'peq', text: `${meus.length} caso${meus.length === 1 ? '' : 's'} em andamento · ${meus.filter((c) => estadoCaso(c) === 'urgente').length} urgente(s) · ${meus.filter(acimaDaMeta).length} acima da meta` }));
    document.body.append(cartaoPessoa);
  });

  // ---------- Busca agrupada (item 90) ----------
  function itensBusca(q, aoEscolher, aoSeta) {
    const casos = D.casos.filter((c) => `${semFict(c.apelido)} ${c.id}`.toLowerCase().includes(q)).slice(0, 5);
    const contatos = D.contatos.filter((c) => semFict(c.nome).toLowerCase().includes(q)).slice(0, 5);
    const modelos = (D.modelos || []).filter((m) => !detalheModelo(m).arquivado && m.includes(q.replace(/\s+/g, '-'))).slice(0, 4);
    const grupo = (titulo, itens) => (itens.length ? [el('div', { slot: 'busca-grupo', text: titulo }), ...itens] : []);
    const item = (href, ic, t, sub) => el('a', { href, slot: 'busca-item', on: { click: () => aoEscolher?.(), keydown: (e) => aoSeta?.(e) } }, icone(ic), el('span', { text: t }), sub ? el('span', { class: 'peq suave', text: sub }) : null);
    const nada = !casos.length && !contatos.length && !modelos.length;
    return [
      ...grupo('Casos', casos.map((c) => item(`#/casos/${encodeURIComponent(c.id)}`, 'folder-open', semFict(c.apelido), `${nomeBeneficio(c.beneficio)} · ${nomeEtapa(c.etapa)}`))),
      ...grupo('Contatos', contatos.map((c) => item(`#/atendimento/todas/${encodeURIComponent(c.id)}`, 'message-circle', semFict(c.nome), N.FASES_WA[c.fase] || c.fase))),
      ...grupo('Modelos', modelos.map((m) => item('#/documentos/modelos', 'file-text', m, ''))),
      nada ? el('p', { class: 'peq suave', style: 'padding:8px 10px', text: 'Nada com esse nome.' }) : el('p', { class: 'peq suave', style: 'padding:6px 10px', text: 'Enter: filtrar o Funil pelo texto.' }),
    ];
  }
  function resultadosBusca(input) {
    document.querySelector('[data-slot="busca-resultados"]')?.remove();
    const q = input.value.trim().toLowerCase();
    if (q.length < 2) return;
    const caixa = el('div', { slot: 'busca-resultados', role: 'region', 'aria-live': 'polite', 'aria-label': 'Resultados da busca' },
      ...itensBusca(q,
        () => { E.busca = ''; input.value = ''; document.querySelector('[data-slot="busca-resultados"]')?.remove(); },
        (e) => {
          const l = [...document.querySelectorAll('[data-slot="busca-item"]')]; const i = l.indexOf(e.currentTarget);
          if (e.key === 'ArrowDown' && l[i + 1]) { e.preventDefault(); l[i + 1].focus(); } if (e.key === 'ArrowUp') { e.preventDefault(); (l[i - 1] || input).focus(); } if (e.key === 'Escape') input.focus();
        }));
    input.closest('[data-slot="header-busca"]').append(caixa);
  }
  function abrirBuscaCelular() {
    const d = el('dialog', { slot: 'dialog', 'aria-labelledby': 'dlg-t' });
    const volta = document.activeElement;
    const lista = el('div', { slot: 'busca-celular-lista', role: 'region', 'aria-live': 'polite', 'aria-label': 'Resultados da busca' });
    const atualizarLista = () => {
      const q = inp.value.trim().toLowerCase();
      if (q.length < 2) { lista.replaceChildren(el('p', { class: 'peq suave', text: 'Digite ao menos 2 letras para buscar casos, contatos ou modelos.' })); return; }
      lista.replaceChildren(...itensBusca(q, () => { E.busca = ''; d.close(); }));
    };
    const inp = el('input', { type: 'search', placeholder: 'Buscar caso, contato ou modelo', 'aria-label': 'Buscar caso, contato ou modelo', value: E.busca,
      on: {
        input: () => { E.busca = inp.value; atualizarLista(); },
        keydown: (ev) => { if (ev.key === 'Enter') { ev.preventDefault(); d.close(); ir('escritorio/funil'); } },
      } });
    atualizarLista();
    d.append(el('form', { method: 'dialog' },
      el('div', { slot: 'dialog-corpo' },
        el('h2', { id: 'dlg-t', text: 'Buscar' }),
        inp, lista),
      el('div', { slot: 'dialog-pe' }, el('button', { slot: 'button', 'data-variante': 'contorno', type: 'button', on: { click: () => d.close() } }, 'Fechar'))));
    d.addEventListener('close', () => { d.remove(); volta?.focus?.(); });
    document.body.append(d);
    d.showModal();
    inp.focus();
  }

  // ---------- Atalhos de teclado (item 70) e setas nas tabelas (item 92) ----------
  let prefixoG = 0;
  document.addEventListener('keydown', (e) => {
    const alvo = e.target;
    if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
      if (alvo?.matches?.('tr[tabindex]')) { const prox = e.key === 'ArrowDown' ? alvo.nextElementSibling : alvo.previousElementSibling; if (prox?.matches('tr[tabindex]')) { e.preventDefault(); prox.focus(); } }
      return;
    }
    // Ctrl+I / ⌘+I abre a Lia (LíderHub); com ela aberta, leva à caixa ou fecha se o foco já está nela.
    if ((e.ctrlKey || e.metaKey) && !e.altKey && !e.shiftKey && e.key.toLowerCase() === 'i' && D && !document.querySelector('dialog[open][data-slot="dialog"]')) {
      e.preventDefault();
      if (!liaAberta()) abrirLia(); else if (LIA.no.contains(document.activeElement)) fecharLia(); else { lugarDaLia(); LIA.caixa.focus(); }
      return;
    }
    if ((e.ctrlKey || e.metaKey) && !e.altKey && !e.shiftKey && e.key.toLowerCase() === 'k' && D && !document.querySelector('dialog[open]:not([data-slot="sheet"])')) {
      e.preventDefault();
      const b = document.querySelector('[data-slot="header-busca"] input');
      if (b && b.offsetParent) { b.focus(); b.select(); } else abrirBuscaCelular();
      return;
    }
    if (e.ctrlKey || e.metaKey || e.altKey || alvo?.closest?.('input,textarea,select,[contenteditable]') || document.querySelector('dialog[open]:not([data-slot="sheet"])') || !D) return;
    // Item 158: Esc nas Conversas sai da seleção ou volta à lista (gaveta, diálogo e menu aberto fecham primeiro).
    if (e.key === 'Escape' && rota()[0] === 'atendimento' && !document.querySelector('dialog[open], :popover-open')) {
      if (E.selWA) { e.preventDefault(); E.selWA = null; conteudo(rota()); return; }
      if (rota()[2] && contato(rota()[2])) { e.preventDefault(); ir(`atendimento/${E.filtroWA || 'todas'}`); return; }
    }
    if (prefixoG && Date.now() - prefixoG < 1200 && DESTINOS_G[e.key]) { e.preventDefault(); prefixoG = 0; ir(DESTINOS_G[e.key]); return; }
    prefixoG = 0;
    if (e.key === 'g') { prefixoG = Date.now(); return; }
    if (e.key === '[' && innerWidth >= 768 && document.querySelector('[data-slot="section-column"]')?.offsetParent) { e.preventDefault(); alternarColuna(); return; }
    if (e.key === '/') { const c = document.querySelector('[data-slot="conversation-search-trigger"] input'); if (c && c.offsetParent) { e.preventDefault(); c.focus(); return; } const b = document.querySelector('[data-slot="header-busca"] input'); if (b && b.offsetParent) { e.preventDefault(); b.focus(); } return; }
    if (e.key === '?') {
      e.preventDefault();
      const d = el('dialog', { slot: 'dialog', 'aria-labelledby': 'dlg-t' }, el('form', { method: 'dialog' },
        el('div', { slot: 'dialog-corpo' }, el('h2', { id: 'dlg-t', text: 'Atalhos de teclado' }),
          el('dl', { slot: 'atalhos' }, ATALHOS.flatMap(([k, t]) => [el('dt', {}, ...k.split(' ').map((x) => el('kbd', { text: x }))), el('dd', { text: t })]))),
        el('div', { slot: 'dialog-pe' }, el('button', { slot: 'button', 'data-variante': 'primario', type: 'submit' }, 'Fechar'))));
      d.addEventListener('close', () => d.remove());
      document.body.append(d); d.showModal();
    }
  });

  // ---------- Lia, a assistente do painel (referencias/lia.md) ----------
  // Padrão do assistente do LíderHub (conhecendomike/referencia-ui/15-assistente-mike.md): doca à direita em qualquer
  // tela, alça de largura, Ctrl+I / ⌘+I e Esc, tela cheia em #/lia, início com o dia e sugestões da tela, raciocínio em
  // passos, propostas que a pessoa confirma (a confirmação é a ação comum do painel) e que expiram, histórico com busca.
  // A doca fica fora da casca (o redesenho do painel não apaga a conversa nem o que está sendo escrito).
  const LIA = { no: null, vista: 'inicio', conversa: null, timer: null, recentes: null, lista: null, busca: '', mencoes: new Map(), cheia: false, abertos: new Set(),
    anexos: [], gravacao: null, transcrevendo: false, ditado: null };
  /** Anexos (referencias/lia.md; LíderHub: até 5 por mensagem, 15 MB somados; o servidor confere o tipo pelo conteúdo). */
  const LIA_ANEXOS = { max: 5, total: 15 * 1024 * 1024, aceitos: '.pdf,.png,.jpg,.jpeg,.webp,.gif,.txt,.md,.csv,application/pdf,image/png,image/jpeg,image/webp,image/gif,text/plain,text/markdown,text/csv',
    limite: (nome) => (/\.pdf$/i.test(nome) ? 10 : /\.(txt|md|csv)$/i.test(nome) ? 0.2 : 3) * 1024 * 1024, dica: 'PDF (até 10 MB), imagem (até 3 MB) ou texto TXT, MD, CSV (até 200 KB). Até 5 por mensagem.' };
  const raizDoc = document.documentElement;
  const liaAberta = () => raizDoc.hasAttribute('data-lia-aberta');
  const liaLargura = () => { try { const v = Number(localStorage.getItem('adv-lia-largura')); return v >= LIA_MIN && v <= LIA_MAX ? v : LIA_PADRAO; } catch { return LIA_PADRAO; } };
  const podeFalarLia = () => MODO_API && EXECUTOR?.ligado && SESSAO?.papel === 'advogada';
  const motivoLia = () => (!MODO_API ? 'No protótipo a Lia não responde. No servidor ligado com --executor, a advogada conversa com ela aqui.'
    : !EXECUTOR?.ligado ? 'A Lia está desligada: o painel foi ligado sem a equipe de IA. Quem cuida do computador do escritório liga de novo com ela.'
      : SESSAO?.papel !== 'advogada' ? 'Só a advogada conversa com a Lia (cada resposta gasta).' : '');
  /** Avatar da Lia (CSS, sem imagem): parado ou pensando; para de animar com "reduzir movimento". */
  const liaPensando = () => Boolean(LIA.conversa?.turnos?.some((t) => ['na_fila', 'rodando'].includes(t.estado)));
  const avatarLia = (t = 18, estado = 'parado') => el('span', { slot: 'lia-avatar', 'data-estado': estado, 'aria-hidden': 'true', style: `--t:${t}px` }, el('span', { text: 'L' }));
  function botaoLia() {
    const p = liaPensando();
    return el('button', { type: 'button', slot: 'lia-botao', 'aria-expanded': String(liaAberta()), 'aria-keyshortcuts': 'Meta+I Control+I', title: p ? 'Lia pensando… (Ctrl+I)' : 'Pergunte à Lia (Ctrl+I)',
      'data-desligada': motivoLia() ? '' : null, 'aria-label': motivoLia() ? `Lia desligada: ${motivoLia()}` : null,
      on: { click: () => (liaAberta() ? fecharLia() : abrirLia()) } }, avatarLia(18, p ? 'pensando' : 'parado'), el('span', { text: !MODO_API ? 'Pergunte à Lia' : !EXECUTOR?.ligado ? 'Lia desligada' : SESSAO?.papel !== 'advogada' ? 'Lia (só a advogada)' : 'Pergunte à Lia' }));
  }
  const atualizarBotaoLia = () => {
    const p = liaPensando();
    document.querySelectorAll('[data-slot="lia-botao"]').forEach((b) => {
      b.setAttribute('aria-expanded', String(liaAberta()));
      b.title = p ? 'Lia pensando… (Ctrl+I)' : 'Pergunte à Lia (Ctrl+I)';
      b.querySelector('[data-slot="lia-avatar"]')?.setAttribute('data-estado', p ? 'pensando' : 'parado');
    });
  };
  /** Com o painel do caso (diálogo modal) aberto, a doca entra nele; senão fica no corpo da página. */
  function lugarDaLia() {
    if (!LIA.no) return;
    const alvo = document.querySelector('dialog[data-slot="sheet"][open]') || document.body;
    if (LIA.no.parentElement !== alvo) alvo.append(LIA.no);
  }
  function abrirLia({ cheia = false, focar = true } = {}) {
    if (!LIA.no) montarLia();
    const ja = liaAberta() && LIA.cheia === cheia;
    raizDoc.setAttribute('data-lia-aberta', '');
    if (!cheia && !colunaRecolhida() && matchMedia('(min-width: 48rem) and (max-width: 1279.98px)').matches) { colunaPelaLia = true; alternarColuna(true, { gravar: false }); }
    raizDoc.style.setProperty('--lia-w', `${liaLargura()}px`);
    LIA.cheia = cheia;
    raizDoc.toggleAttribute('data-lia-cheia', cheia);
    if (cheia && LIA.vista === 'historico') LIA.vista = LIA.conversa ? 'conversa' : 'inicio';
    lugarDaLia();
    if (!ja) { desenharLia(); if (MODO_API) lerListaLia(); }
    if (MODO_API && !LIA.ditado && SESSAO?.papel === 'advogada') api('/api/lia/ditado').then((r) => { LIA.ditado = r; atualizarEnviarLia(); }).catch(() => { LIA.ditado = { pronto: false, motivo: 'Não consegui conferir o ditado.' }; });
    atualizarBotaoLia();
    if (focar) LIA.caixa.focus();
  }
  // No celular a Lia cobre a tela: ao navegar (link, sino, menu), ela fecha e a tela nova aparece (auditoria de UX, 05/12/2026).
  window.addEventListener('hashchange', () => {
    if (liaAberta() && !LIA.cheia && rota()[0] !== 'lia' && matchMedia('(max-width: 47.99rem)').matches) fecharLia({ focarBotao: false });
  });
  function fecharLia({ focarBotao = true } = {}) {
    const cheia = LIA.cheia;
    if (colunaPelaLia) { colunaPelaLia = false; alternarColuna(colunaRecolhida(), { gravar: false }); }
    raizDoc.removeAttribute('data-lia-aberta');
    raizDoc.removeAttribute('data-lia-cheia');
    LIA.cheia = false;
    fecharMencoes();
    if (LIA.gravacao) pararDitado(false);
    atualizarBotaoLia();
    if (cheia && rota()[0] === 'lia') ir((E.fundo || ['escritorio', 'hoje']).map(encodeURIComponent).join('/'));
    if (focarBotao) setTimeout(() => document.querySelector('[data-slot="lia-botao"]')?.focus(), 0);
  }
  function telaCheiaLia() {
    if (LIA.cheia) { LIA.cheia = false; raizDoc.removeAttribute('data-lia-cheia'); if (rota()[0] === 'lia') ir((E.fundo || ['escritorio', 'hoje']).map(encodeURIComponent).join('/')); desenharLia(); return; }
    ir('lia');
  }
  function novaConversaLia() {
    clearTimeout(LIA.timer);
    LIA.conversa = null; LIA.vista = 'inicio'; LIA.mencoes.clear();
    desenharLia();
    if (MODO_API) lerListaLia();
    LIA.caixa.focus();
  }

  function montarLia() {
    const caixa = el('textarea', { rows: 1, maxlength: 2000, placeholder: 'Como posso ajudar hoje?', 'aria-label': 'Mensagem para a Lia',
      on: {
        input: () => { caixa.style.height = 'auto'; caixa.style.height = `${Math.min(caixa.scrollHeight, 180)}px`; atualizarEnviarLia(); olharMencao(); },
        paste: (e) => { const fs = [...(e.clipboardData?.files || [])]; if (fs.length) { e.preventDefault(); anexarLia(fs); } },
        keydown: (e) => {
          const menu = LIA.menu;
          if (menu && (e.key === 'ArrowDown' || e.key === 'Tab')) { e.preventDefault(); menu.querySelector('button')?.focus(); return; }
          if (menu && e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); fecharMencoes(); return; }
          if (e.key === 'Enter' && !e.shiftKey && !e.isComposing) { e.preventDefault(); if (menu) { menu.querySelector('button')?.click(); return; } enviarLia(); }
        },
      } });
    LIA.caixa = caixa;
    caixa.addEventListener('input', () => { if (LIA.mencoes.size || !LIA.chips.hidden) desenharChipsLia(); });
    LIA.enviar = el('button', { type: 'button', slot: 'lia-enviar', disabled: true, 'aria-label': 'Enviar', title: 'Enviar (Enter)', on: { click: () => enviarLia() } }, icone('arrow-up'));
    const citar = el('button', { type: 'button', slot: 'lia-icone', 'aria-label': 'Citar um caso', title: 'Citar um caso (ou digite @)', on: { click: () => {
      const p = caixa.selectionStart ?? caixa.value.length;
      const antes = caixa.value.slice(0, p);
      caixa.value = `${antes}${antes && !/\s$/.test(antes) ? ' ' : ''}@${caixa.value.slice(p)}`;
      caixa.focus();
      caixa.selectionStart = caixa.selectionEnd = caixa.value.indexOf('@', p) + 1;
      olharMencao();
    } } }, icone('at-sign'));
    // Anexar (clipe, arrastar ou colar) e Gravar áudio (ditado, transcrito neste computador). LíderHub: três ícones à esquerda.
    LIA.arquivo = el('input', { type: 'file', multiple: true, accept: LIA_ANEXOS.aceitos, hidden: true, tabindex: '-1', 'aria-hidden': 'true',
      on: { change: (e) => { anexarLia([...e.target.files]); e.target.value = ''; } } });
    const anexar = el('button', { type: 'button', slot: 'lia-icone', 'aria-label': 'Anexar arquivo', title: `Anexar arquivo: ${LIA_ANEXOS.dica}`,
      on: { click: () => { if (!podeFalarLia()) { avisar(motivoLia()); return; } LIA.arquivo.click(); } } }, icone('paperclip'));
    LIA.microfone = el('button', { type: 'button', slot: 'lia-icone', 'data-gravar': '', 'aria-label': 'Gravar áudio', title: 'Gravar áudio: dite a pergunta (transcrita neste computador)', 'aria-pressed': 'false',
      on: { click: () => alternarDitado() } }, icone('mic'));
    LIA.tempoDitado = el('span', { slot: 'lia-ditado-tempo', 'aria-hidden': 'true', hidden: true });
    LIA.vivo = el('span', { class: 'sr-only', 'aria-live': 'polite' });
    LIA.chips = el('div', { slot: 'lia-anexos', hidden: true, 'aria-label': 'Menções e anexos desta mensagem' });
    LIA.titulo = el('h2', { slot: 'lia-titulo', id: 'lia-titulo' });
    LIA.botoes = el('div', { slot: 'lia-botoes' });
    LIA.fio = el('div', { slot: 'lia-fio', 'aria-live': 'polite' });
    LIA.lateral = el('nav', { slot: 'lia-lateral', 'aria-label': 'Conversas com a Lia' });
    LIA.composer = el('div', { slot: 'lia-composer' },
      el('div', { slot: 'lia-caixa', on: {
        dragover: (e) => { if ([...(e.dataTransfer?.types || [])].includes('Files')) { e.preventDefault(); e.currentTarget.setAttribute('data-arrastando', ''); } },
        dragleave: (e) => e.currentTarget.removeAttribute('data-arrastando'),
        drop: (e) => { e.currentTarget.removeAttribute('data-arrastando'); const fs = [...(e.dataTransfer?.files || [])]; if (fs.length) { e.preventDefault(); anexarLia(fs); } },
      } }, LIA.chips, caixa, el('div', { slot: 'lia-caixa-pe' }, anexar, LIA.microfone, citar, LIA.tempoDitado, el('span', { class: 'espaco' }), LIA.enviar), LIA.arquivo, LIA.vivo),
      LIA.motivo = el('p', { slot: 'lia-motivo', class: 'peq' }),
      el('p', { slot: 'lia-aviso', text: 'A Lia pode errar. Confira os dados importantes.' }));
    LIA.histBusca = el('input', { type: 'search', placeholder: 'Buscar conversas', 'aria-label': 'Buscar conversas', on: { input: (e) => { LIA.busca = e.target.value; clearTimeout(LIA.tBusca); LIA.tBusca = setTimeout(lerListaLia, 250); } } });
    LIA.histLista = el('div', { slot: 'lia-hist-lista' });
    LIA.hist = el('div', { slot: 'lia-historico' }, el('label', { slot: 'lia-busca' }, icone('search'), LIA.histBusca), LIA.histLista);
    const alca = el('div', { slot: 'lia-alca', role: 'separator', tabindex: '0', 'aria-orientation': 'vertical', 'aria-label': 'Largura da Lia', 'aria-valuemin': String(LIA_MIN), 'aria-valuemax': String(LIA_MAX), title: 'Arraste para mudar a largura' });
    const guardar = (w) => {
      const v = Math.round(Math.min(LIA_MAX, Math.max(LIA_MIN, w)));
      raizDoc.style.setProperty('--lia-w', `${v}px`);
      alca.setAttribute('aria-valuenow', String(v));
      try { localStorage.setItem('adv-lia-largura', String(v)); } catch { /* sem armazenamento */ }
    };
    alca.addEventListener('pointerdown', (e) => {
      e.preventDefault(); alca.setPointerCapture(e.pointerId); raizDoc.setAttribute('data-lia-arrastando', '');
      const mover = (ev) => guardar(innerWidth - ev.clientX);
      const soltar = () => { alca.removeEventListener('pointermove', mover); raizDoc.removeAttribute('data-lia-arrastando'); };
      alca.addEventListener('pointermove', mover);
      alca.addEventListener('pointerup', soltar, { once: true });
      alca.addEventListener('pointercancel', soltar, { once: true });
    });
    alca.addEventListener('keydown', (e) => { if (e.key === 'ArrowLeft' || e.key === 'ArrowRight') { e.preventDefault(); guardar(liaLargura() + (e.key === 'ArrowLeft' ? 16 : -16)); } });
    alca.setAttribute('aria-valuenow', String(liaLargura()));
    LIA.no = el('aside', { slot: 'lia', 'aria-labelledby': 'lia-titulo' }, alca,
      el('div', { slot: 'lia-cartao' },
        el('header', { slot: 'lia-cab' }, LIA.titulo,
          el('span', { slot: 'lia-beta', tabindex: '0', title: 'Em fase beta: a Lia ainda está em teste. Pode mudar e ter instabilidades, e a sua opinião (Útil / Não útil) ajuda a melhorar.' }, 'Beta'),
          el('span', { class: 'espaco' }), LIA.botoes),
        el('div', { slot: 'lia-corpo' }, LIA.lateral, LIA.principal = el('div', { slot: 'lia-principal' }, LIA.fio, LIA.composer))));
    // Esc fecha a Lia (com o menu do "@" aberto, fecha só o menu). Não deixa o Esc fechar o painel do caso por trás.
    LIA.no.addEventListener('keydown', (e) => {
      if (e.key !== 'Escape' || e.defaultPrevented) return;
      if (e.target.closest?.('dialog[data-slot="dialog"]')) return;
      e.preventDefault(); e.stopPropagation();
      if (LIA.menu) { fecharMencoes(); LIA.caixa.focus(); return; }
      if (LIA.gravacao) { pararDitado(false); return; }
      fecharLia();
    });
  }

  const SUGESTOES_LIA = {
    escritorio: [['Como está o dia', 'sun', 'Como está o dia do escritório hoje? O que é urgente?'], ['Casos parados', 'calendar-clock', 'Quais casos estão parados há mais tempo na etapa, e o que destrava cada um?'],
      ['Prazos da semana', 'hourglass', 'Quais prazos vencem nos próximos 7 dias e em que pé está cada caso?'], ['Linha de produção', 'gauge', 'Como está a linha de produção da equipe esta semana?']],
    caso: [['Resumo do caso', 'file-text', 'Faça um resumo deste caso: onde está, o que falta e qual o próximo passo.'], ['O que falta', 'list-todo', 'O que falta neste caso para passar de etapa?'],
      ['Documentos', 'files', 'Quais documentos faltam, venceram ou estão ilegíveis neste caso?'], ['Quem resolve', 'users', 'Qual especialista ou método da equipe resolve o próximo passo deste caso?']],
    prazos: [['Urgentes', 'hourglass', 'Quais prazos estão vencidos ou urgentes e o que fazer em cada um?'], ['Intimações', 'scale', 'Há intimações no DJEN que ainda não viraram prazo conferido?'],
      ['Agenda da semana', 'calendar', 'Quais perícias e audiências temos nos próximos 7 dias e quem ainda precisa ser avisado?'], ['Conferir prazo', 'calendar-clock', 'Como confiro um prazo estimado pelo adv antes de contar com ele?']],
    atendimento: [['Fila de hoje', 'message-circle', 'Como está a fila do WhatsApp hoje? Quem espera há mais tempo?'], ['Sem resposta', 'clock', 'Quais conversas esperam resposta da equipe há mais tempo?'],
      ['Tempos', 'gauge', 'Como estão os tempos de primeira resposta e de resolução do atendimento?'], ['Motivos', 'list-todo', 'Quais os motivos mais comuns de fechamento das conversas?']],
    aprovacoes: [['O que decidir', 'stamp', 'O que está esperando a minha aprovação e o que devo olhar em cada um?'], ['Mais antiga', 'clock', 'Qual aprovação está esperando há mais tempo?'],
      ['Portões', 'shield', 'Quais casos estão parados num portão?'], ['Como funciona', 'info', 'Como funcionam os portões e o que acontece quando eu aprovo?']],
    marketing: [['Campanhas', 'megaphone', 'Como estão as campanhas de anúncio do escritório?'], ['Regras da OAB', 'scale', 'O que o Provimento 205/2021 permite num anúncio de advocacia?'],
      ['Próximo passo', 'target', 'O que falta para gerar o pacote da campanha em rascunho?'], ['Ideias', 'lightbulb', 'Que temas informativos de previdência rendem bons anúncios?']],
    config: [['Pessoas', 'users', 'Como cadastro alguém da equipe no painel?'], ['Equipe de IA', 'settings', 'O que a equipe de IA pode e não pode fazer?'],
      ['Alertas', 'volume-2', 'Como ligo os alertas e sons do painel?'], ['Metas', 'gauge', 'Como ajusto as metas e os limites da linha de produção?']],
  };
  const sugestoesDaTela = () => { const r = rota(); return casoDaRota(r) ? SUGESTOES_LIA.caso : SUGESTOES_LIA[r[0] === 'lia' ? (E.fundo?.[0] || 'escritorio') : r[0]] || SUGESTOES_LIA.escritorio; };
  const telaAtualLia = () => {
    const k = casoDaRota(rota());
    const t = document.querySelector('[data-slot="header-titulo"]')?.textContent.replace(/\s+/g, ' ').trim() || '';
    return k ? `${t} › caso aberto` : t;
  };

  function desenharLia() {
    if (!LIA.no) return;
    const c = LIA.conversa;
    LIA.titulo.textContent = LIA.vista === 'historico' ? 'Histórico' : c?.titulo || 'Nova conversa';
    const bt = (rotulo, ic, fn, extra = {}) => el('button', { type: 'button', slot: 'lia-icone', 'aria-label': rotulo, title: rotulo, on: { click: fn }, ...extra }, icone(ic));
    LIA.botoes.replaceChildren(...[
      bt(LIA.cheia ? 'Sair da tela cheia' : 'Abrir em tela cheia', LIA.cheia ? 'minimize-2' : 'maximize-2', telaCheiaLia, { class: 'so-largo' }),
      LIA.cheia ? null : bt('Histórico de conversas', 'rotate-ccw-clock', () => { LIA.vista = LIA.vista === 'historico' ? (LIA.conversa ? 'conversa' : 'inicio') : 'historico'; desenharLia(); if (LIA.vista === 'historico') { if (MODO_API) lerListaLia(); LIA.histBusca.focus(); } }, { 'aria-pressed': String(LIA.vista === 'historico') }),
      bt('Nova conversa', 'message-square-plus', novaConversaLia),
      bt('Fechar', 'x', fecharLia)].filter(Boolean));
    // Tela cheia: o histórico fica na coluna da esquerda; na doca, ocupa o lugar da conversa.
    LIA.lateral.replaceChildren(...(LIA.cheia ? [el('h3', { slot: 'lia-rotulo', text: 'Conversas' }), LIA.hist] : []));
    LIA.composer.hidden = LIA.vista === 'historico';
    LIA.no.toggleAttribute('data-inicio-cheia', Boolean(LIA.cheia && !c && LIA.vista !== 'historico'));
    if (LIA.composer.parentElement !== LIA.principal) LIA.principal.append(LIA.composer);
    if (LIA.vista === 'historico') LIA.fio.replaceChildren(LIA.hist);
    else if (c) LIA.fio.replaceChildren(...c.turnos.map(turnoLia), el('footer', { slot: 'lia-custo-conversa', title: `Esta conversa gastou ${usd(c.custo_usd || 0)}` }, el('span', { text: 'Esta conversa' }), el('span', { text: usd(c.custo_usd || 0) })));
    else LIA.fio.replaceChildren(inicioLia());
    desenharHistLia();
    const rodando = c?.turnos.some((t) => ['na_fila', 'rodando'].includes(t.estado));
    const motivo = motivoLia();
    LIA.motivo.textContent = motivo || (rodando ? 'Espere a resposta para perguntar de novo.' : '');
    LIA.motivo.hidden = !LIA.motivo.textContent;
    LIA.caixa.toggleAttribute('data-bloqueada', Boolean(motivo));
    // Auditoria de UX (05/12/2026): desligada, a Lia não finge que funciona: sem caixa de pergunta nem sugestões, com o
    // motivo no alto. Os números do dia continuam (são atalhos).
    LIA.no.toggleAttribute('data-desligada', Boolean(motivo));
    atualizarEnviarLia();
    atualizarBotaoLia();
    if (c && LIA.vista === 'conversa') LIA.fio.scrollTop = LIA.fio.scrollHeight;
  }

  function inicioLia() {
    const nome = semFict(D.usuario?.nome || '').split(/\s+/)[0] || '';
    const h = new Date().getHours();
    const saudacao = `${h < 5 || h >= 18 ? 'Boa noite' : h < 12 ? 'Bom dia' : 'Boa tarde'}${nome ? `, ${nome}` : ''}`;
    const ag = dadosAgenda();
    const urgentes = ag.prazos.filter((p) => p.nivel === 'urgente').length;
    const semana = ag.prazos.filter((p) => p.faltam >= 0 && p.faltam <= 7).length;
    // Carga dos próximos 14 dias (uma barra por dia: prazos + compromissos).
    const carga = Array.from({ length: 14 }, (_, i) => { const d = somaDias(HOJE, i); return ag.prazos.filter((p) => p.vencimento === d).length + ag.agenda.filter((e) => e.data === d).length; });
    const maior = Math.max(1, ...carga);
    const fila = D.contatos.filter((c) => c.estado === 'pessoa').length;
    const hoje = ag.agenda.filter((e) => e.data === HOJE).length;
    const ap = pendentes().length;
    const fechar = () => { if (matchMedia('(max-width: 47.99rem)').matches || LIA.cheia) fecharLia(); };
    const widget = (href, rotulo, ...filhos) => el('a', { slot: 'lia-widget', href, on: { click: fechar } }, el('span', { slot: 'lia-widget-rotulo', text: rotulo }), ...filhos);
    const recentes = (LIA.lista || []).slice(0, 3);
    const desligada = motivoLia();
    const avisoDesligada = desligada ? el('div', { slot: 'lia-desligada', role: 'status' }, icone('circle-dashed'), el('div', {}, el('strong', { text: MODO_API && !EXECUTOR?.ligado ? 'A Lia está desligada' : 'A Lia não responde aqui' }), el('p', { class: 'peq', text: desligada }))) : null;
    const enviarSugestao = (pergunta) => { if (podeFalarLia()) enviarLia(pergunta); else { LIA.caixa.value = pergunta; LIA.caixa.dispatchEvent(new Event('input')); LIA.caixa.focus(); avisar(motivoLia()); } };
    // Tela cheia (LíderHub): centrado, avatar 72, título grande com brilho, a caixa no meio (720), o aviso numa pílula e
    // três sugestões em pílulas embaixo. O dia e os recentes ficam na doca (na tela cheia, o histórico está à esquerda).
    if (LIA.cheia) {
      return el('div', { slot: 'lia-inicio', 'data-cheia': '' },
        el('div', { slot: 'lia-saudacao' }, avatarLia(72), el('h3', { slot: 'lia-titulo-brilho', text: `Como a Lia pode ajudar${nome ? `, ${nome}` : ''}?` })),
        avisoDesligada,
        desligada ? null : LIA.composer,
        desligada ? null : el('div', { slot: 'lia-pilulas', role: 'group', 'aria-label': 'Sugestões para esta tela' }, sugestoesDaTela().slice(0, 3).map(([rotulo, ic, pergunta]) =>
          el('button', { type: 'button', slot: 'lia-pilula', title: pergunta, on: { click: () => enviarSugestao(pergunta) } }, icone(ic), el('span', { text: rotulo })))));
    }
    return el('div', { slot: 'lia-inicio' },
      el('div', { slot: 'lia-saudacao' }, avatarLia(LIA.cheia ? 72 : 44), el('h3', { text: LIA.cheia ? `Como a Lia pode ajudar${nome ? `, ${nome}` : ''}?` : saudacao })),
      avisoDesligada,
      el('section', { slot: 'lia-hoje', 'aria-label': 'Hoje' }, el('h3', { slot: 'lia-rotulo', text: 'Hoje' }),
        widget('#/prazos/urgentes', 'Prazos', el('span', { slot: 'lia-widget-linha', 'data-estado': urgentes ? 'urgente' : null, text: urgentes ? `${plural(urgentes, 'urgente')}` : 'nenhum urgente' }),
          el('strong', { slot: 'lia-widget-numero', text: `${semana} nos próximos 7 dias` }),
          el('span', { slot: 'lia-barras', 'aria-hidden': 'true' }, carga.map((n) => el('span', { style: `--h:${Math.round((n / maior) * 100)}%`, 'data-zero': n ? null : true })))),
        el('div', { slot: 'lia-widgets' },
          widget('#/aprovacoes/pendentes', 'Aprovações', el('strong', { slot: 'lia-widget-numero', text: String(ap) }), el('span', { slot: 'lia-widget-linha', text: ap ? (ehAdvogada() ? 'esperando você' : 'esperando a advogada') : 'nada esperando' })),
          widget('#/atendimento/pessoa', 'WhatsApp', el('strong', { slot: 'lia-widget-numero', text: String(fila) }), el('span', { slot: 'lia-widget-linha' }, fila ? el('span', { slot: 'lia-ponto' }) : null, fila ? 'na fila da equipe' : 'fila vazia')),
          widget('#/prazos/agenda', 'Compromissos', el('strong', { slot: 'lia-widget-numero', text: String(hoje) }), el('span', { slot: 'lia-widget-linha', text: hoje ? 'hoje' : 'nenhum hoje' })))),
      desligada ? null : el('section', { slot: 'lia-sugestoes-bloco', 'aria-label': 'Sugestões para esta tela' }, el('h3', { slot: 'lia-rotulo', text: 'Sugestões para esta tela' }),
        el('div', { slot: 'lia-sugestoes' }, sugestoesDaTela().map(([rotulo, ic, pergunta]) => el('button', { type: 'button', slot: 'lia-sugestao', title: pergunta,
          on: { click: () => enviarSugestao(pergunta) } }, icone(ic), el('span', { text: rotulo }))))),
      MODO_API ? el('section', { slot: 'lia-recentes', 'aria-label': 'Recentes' },
        el('div', { slot: 'lia-recentes-cab' }, el('h3', { slot: 'lia-rotulo', text: 'Recentes' }), LIA.cheia ? null : el('button', { type: 'button', slot: 'lia-ver-todas', on: { click: () => { LIA.vista = 'historico'; desenharLia(); LIA.histBusca.focus(); } } }, 'Ver todas')),
        recentes.length ? recentes.map((c) => el('button', { type: 'button', slot: 'lia-recente', on: { click: () => abrirConversaLia(c.id) } }, el('span', { text: c.titulo }), el('span', { class: 'suave', text: horaLia(c.ultima_em) })))
          : el('p', { class: 'peq suave', text: LIA.lista ? 'Nenhuma conversa ainda.' : 'Lendo…' })) : null);
  }
  /** Markdown simples e seguro (sem HTML): parágrafos, títulos, listas, código, **negrito** e `código`. */
  function markdownLia(txt) {
    const inline = (s) => String(s).split(/(\*\*[^*]+\*\*|`[^`]+`)/g).filter(Boolean).map((p) => (p.startsWith('**') && p.endsWith('**') && p.length > 4 ? el('strong', { text: p.slice(2, -2) })
      : p.startsWith('`') && p.endsWith('`') && p.length > 2 ? el('code', { text: p.slice(1, -1) }) : document.createTextNode(p)));
    const blocos = [];
    const linhas = String(txt || '').replace(/\r/g, '').split('\n');
    for (let i = 0; i < linhas.length; i++) {
      const l = linhas[i];
      if (/^```/.test(l)) { const cod = []; for (i++; i < linhas.length && !/^```/.test(linhas[i]); i++) cod.push(linhas[i]); blocos.push(el('pre', {}, el('code', { text: cod.join('\n') }))); continue; }
      if (!l.trim()) continue;
      // Quebra de página e lugar da assinatura dos modelos (folha-md.js): na tela, uma linha; no Imprimir, página nova.
      if (/^\s*<!--\s*QUEBRA DE PÁGINA\s*-->\s*$/i.test(l)) { blocos.push(el('div', { 'data-quebra': '', 'aria-label': 'Quebra de página' })); continue; }
      const ass = l.match(/^ {0,3}_{8,}[ \t]+(\S.*?)[ \t]*$/);
      if (ass) { blocos.push(el('div', { 'data-assinatura': '' }, el('span', { 'data-assinatura-linha': '', 'aria-hidden': 'true' }), el('span', { 'data-assinatura-rotulo': '', text: ass[1] }))); continue; }
      // Tabela (| a | b |, com a linha |---| embaixo do cabeçalho): cálculo, estratégia e pesquisa usam muito.
      if (/^\s*\|.*\|\s*$/.test(l) && /^\s*\|?\s*:?-{3,}/.test(linhas[i + 1] || '')) {
        const celulas = (x) => x.trim().replace(/^\||\|$/g, '').split('|').map((c) => c.trim());
        const cab = celulas(l); const corpo = [];
        for (i += 2; i < linhas.length && /^\s*\|.*\|\s*$/.test(linhas[i]); i++) corpo.push(celulas(linhas[i]));
        i--;
        blocos.push(el('div', { slot: 'record-table-frame' }, el('table', { slot: 'record-table' },
          el('thead', {}, el('tr', {}, cab.map((c) => el('th', { scope: 'col' }, ...inline(c))))),
          el('tbody', {}, corpo.map((r) => el('tr', {}, cab.map((_, j) => el('td', {}, ...inline(r[j] ?? '')))))))));
        continue;
      }
      if (/^\s*>/.test(l)) {
        const cit = [];
        for (; i < linhas.length && /^\s*>/.test(linhas[i]); i++) cit.push(linhas[i].replace(/^\s*>\s?/, ''));
        i--;
        blocos.push(el('blockquote', {}, cit.join('\n').split(/\n\s*\n/).map((x) => el('p', {}, ...inline(x)))));
        continue;
      }
      const t = l.match(/^(#{1,4})\s+(.*)$/);
      if (t) { blocos.push(el('p', { slot: 'lia-md-titulo' }, ...inline(t[2]))); continue; }
      if (/^\s*([-*•]|\d+[.)])\s+/.test(l)) {
        const ordenada = /^\s*\d/.test(l);
        const itens = [];
        for (; i < linhas.length && /^\s*([-*•]|\d+[.)])\s+/.test(linhas[i]); i++) itens.push(el('li', {}, ...inline(linhas[i].replace(/^\s*([-*•]|\d+[.)])\s+/, ''))));
        i--;
        blocos.push(el(ordenada ? 'ol' : 'ul', {}, itens));
        continue;
      }
      const par = [l];
      for (; i + 1 < linhas.length && linhas[i + 1].trim() && !/^(```|#{1,4}\s|\s*([-*•]|\d+[.)])\s+|\s*>|\s*\||\s*<!--\s*QUEBRA| {0,3}_{8,}[ \t]+\S)/i.test(linhas[i + 1]); i++) par.push(linhas[i + 1]);
      blocos.push(el('p', {}, ...inline(par.join('\n'))));
    }
    return el('div', { slot: 'lia-md' }, blocos);
  }

  function turnoLia(t) {
    const rodando = ['na_fila', 'rodando'].includes(t.estado);
    const resp = el('div', { slot: 'lia-resposta' });
    if (rodando) {
      resp.append(el('div', { slot: 'lia-pensando', role: 'status' }, avatarLia(18, 'pensando'),
        el('span', { text: t.estado === 'na_fila' ? 'Na fila…' : `Pensando…${t.consultas ? ` · ${plural(t.consultas, 'consulta')}` : ''}` })));
    } else {
      resp.append(raciocinioLia(t), t.resposta ? markdownLia(t.resposta) : el('p', { 'data-estado': 'urgente', text: t.erro || 'Sem resposta.' }));
      for (const q of t.perguntas || []) resp.append(perguntaLia(q));
      for (const p of t.propostas || []) resp.append(propostaLia(t, p));
      if (t.propostas_invalidas) resp.append(el('p', { class: 'peq suave', text: `${plural(t.propostas_invalidas, 'proposta')} fora do que o painel aceita ${t.propostas_invalidas === 1 ? 'ficou' : 'ficaram'} de fora.` }));
      resp.append(acoesRespostaLia(t));
    }
    return el('div', { slot: 'lia-turno' }, el('div', { slot: 'lia-pergunta' },
      (t.anexos || []).length ? el('ul', { slot: 'lia-anexos-enviados', 'aria-label': 'Anexos' }, t.anexos.map((a) => el('li', { slot: 'lia-anexo', title: `${a.nome} · ${tamanhoLia(a.bytes)}` }, icone(iconeAnexo(a.tipo)), el('span', { text: a.nome })))) : null,
      el('p', { text: t.pergunta })), resp);
  }
  /** Pergunta da Lia em cartão (LíderHub: "Perguntas do Mike", chip do assunto, recolhível); a pessoa responde no chat. */
  function perguntaLia(q) {
    return el('details', { slot: 'lia-perguntas', open: true },
      el('summary', {}, el('span', { slot: 'lia-pergunta-assunto', text: q.assunto }), el('span', { slot: 'lia-pergunta-texto', text: q.pergunta }), icone('chevron-down')),
      q.opcoes.length ? el('div', { slot: 'lia-pergunta-opcoes' }, q.opcoes.map((o) => el('button', { type: 'button', slot: 'lia-pilula', title: 'Responder com isto (dá para mudar antes de enviar)',
        on: { click: () => { const c = LIA.caixa; c.value = c.value.trim() ? `${c.value.trim()} ${o}` : o; c.dispatchEvent(new Event('input')); c.focus(); } } }, o))) : null);
  }
  function raciocinioLia(t) {
    const aberto = LIA.abertos.has(t.execucao);
    const gatilho = el('button', { type: 'button', slot: 'lia-pensou', 'aria-expanded': String(aberto), on: { click: () => { if (aberto) LIA.abertos.delete(t.execucao); else LIA.abertos.add(t.execucao); desenharLia(); } } },
      avatarLia(18), el('span', { text: `Pensou por ${segLia(t.duracao_ms)} · ${plural(t.consultas || 0, 'consulta')}` }), icone('chevron-right'));
    if (!aberto) return el('div', { slot: 'lia-raciocinio' }, gatilho);
    const passos = [...(t.pensamento || []).map((p) => el('li', { slot: 'lia-passo', 'data-tipo': 'pensamento' }, markdownLia(p))),
      ...(t.passos || []).map((p) => el('li', { slot: 'lia-passo', 'data-tipo': 'ferramenta' }, el('details', {}, el('summary', { text: p.texto }), el('code', { text: p.detalhe || 'Sem parâmetros' }))))];
    return el('div', { slot: 'lia-raciocinio' }, gatilho, el('ol', { slot: 'lia-passos', 'aria-label': 'Passos da Lia' }, passos.length ? passos : [el('li', { slot: 'lia-passo', text: 'Respondeu sem consultar nada.' })]));
  }
  function acoesRespostaLia(t) {
    const marca = async (valor) => {
      try {
        const r = await api('/api/lia/avaliar', { method: 'POST', headers: { 'Content-Type': 'application/json', 'X-CSRF': SESSAO?.csrf || '' }, body: JSON.stringify({ conversa: LIA.conversa.id, execucao: t.execucao, valor: t.avaliacao === valor ? null : valor }) });
        LIA.conversa = r.conversa; desenharLia();
      } catch (e) { avisar(`Não registrou: ${e.message}`, null, null, true); }
    };
    const bt = (rotulo, ic, fn, pressed) => el('button', { type: 'button', slot: 'lia-icone', 'aria-label': rotulo, title: rotulo, 'aria-pressed': pressed == null ? null : String(pressed), on: { click: fn } }, icone(ic));
    return el('div', { slot: 'lia-acoes' },
      t.resposta ? bt('Copiar em Markdown', 'copy', () => copiar(t.resposta, 'Resposta copiada (Markdown).')) : null,
      MODO_API ? bt('Útil', 'thumbs-up', () => marca('util'), t.avaliacao === 'util') : null,
      MODO_API ? bt('Não útil', 'thumbs-down', () => marca('nao_util'), t.avaliacao === 'nao_util') : null,
      t.custo_usd != null ? el('span', { slot: 'lia-custo', title: `Esta resposta gastou ${usd(t.custo_usd)}` }, icone('coins'), usd(t.custo_usd)) : null);
  }
  const NOMES_ACAO_LIA = { anotar: 'Anotar no caso', remarcar: 'Remarcar a próxima ação', pedido: 'Pedido à equipe', juntar: 'Juntar ao caso' };
  const anexoDaConversaLia = (id) => LIA.conversa?.turnos.flatMap((t) => t.anexos || []).find((a) => a.id === id);
  function propostaLia(t, p) {
    const k = caso(p.caso);
    const nomeK = k ? semFict(k.apelido) : p.caso;
    const frase = p.acao === 'juntar' ? `“${anexoDaConversaLia(p.anexo)?.nome || p.anexo}” vai para documentos/00-recebidos de ${nomeK} (o Organizador documental classifica depois).`
      : p.acao === 'anotar' ? `Em ${nomeK}: “${p.texto}”`
      : p.acao === 'remarcar' ? `Próxima ação de ${nomeK} para ${dataBR(p.data)}${p.descricao ? `: ${p.descricao}` : ''}`
        : `${p.agente ? `Especialista: ${NOMES_ESPECIALISTA[p.agente] || p.agente}` : `Método: ${NOMES_METODO[p.metodo] || p.metodo}`} no caso ${nomeK}${p.texto ? ` — ${p.texto}` : ''}`;
    const vencida = p.situacao === 'expirada' || (p.situacao === 'aberta' && p.expira_em && Date.parse(p.expira_em) <= Date.now());
    const pe = p.situacao === 'confirmada' ? el('p', { slot: 'lia-proposta-fim', 'data-estado': 'assinado' }, icone('circle-check'), 'Feito por você.')
      : p.situacao === 'descartada' ? el('p', { slot: 'lia-proposta-fim', class: 'suave' }, icone('circle-x'), 'Descartada.')
        : vencida ? el('p', { slot: 'lia-proposta-fim', class: 'suave' }, icone('clock'), 'Expirou. Peça de novo à Lia se ainda quiser.')
          : el('div', { slot: 'lia-proposta-botoes' },
            el('button', { slot: 'button', type: 'button', 'data-variante': 'primario', on: { click: (e) => confirmarPropostaLia(t, p, e.currentTarget) } }, icone('check'), 'Confirmar'),
            el('button', { slot: 'button', type: 'button', 'data-variante': 'contorno', on: { click: () => marcarPropostaLia(t, p, 'descartada') } }, 'Descartar'),
            el('span', { class: 'peq suave', text: `vale até ${new Date(p.expira_em).toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' })}` }));
    if (p.situacao === 'aberta' && !vencida && p.expira_em) { clearTimeout(LIA.tExpira); LIA.tExpira = setTimeout(() => { if (LIA.conversa) desenharLia(); }, Math.max(1000, Date.parse(p.expira_em) - Date.now() + 500)); }
    return el('div', { slot: 'lia-proposta', 'data-situacao': vencida ? 'expirada' : p.situacao },
      el('strong', { slot: 'lia-proposta-titulo', text: NOMES_ACAO_LIA[p.acao] || p.acao }), el('p', { text: frase }), pe);
  }
  async function confirmarPropostaLia(t, p, bt) {
    if (p.expira_em && Date.parse(p.expira_em) <= Date.now()) { desenharLia(); return; }
    bt.disabled = true;
    const pedido = p.acao === 'juntar' ? { acao: 'juntar', conversa: LIA.conversa.id, anexo: p.anexo, caso: p.caso }
      : p.acao === 'anotar' ? { acao: 'anotar', casos: [p.caso], texto: p.texto }
      : p.acao === 'remarcar' ? { acao: 'remarcar', casos: [p.caso], data: p.data, descricao: p.descricao }
        : { acao: 'pedido', caso: p.caso, ...(p.agente ? { agente: p.agente } : { metodo: p.metodo }), texto: p.texto };
    try { await gravar(pedido); } catch { bt.disabled = false; return; }
    await marcarPropostaLia(t, p, 'confirmada');
  }
  async function marcarPropostaLia(t, p, situacao) {
    try {
      const r = await api('/api/lia/proposta', { method: 'POST', headers: { 'Content-Type': 'application/json', 'X-CSRF': SESSAO?.csrf || '' }, body: JSON.stringify({ conversa: LIA.conversa.id, execucao: t.execucao, indice: p.indice, situacao }) });
      LIA.conversa = r.conversa;
    } catch (e) { avisar(e.message, null, null, true); await abrirConversaLia(LIA.conversa.id); return; }
    desenharLia();
  }

  function desenharHistLia() {
    if (!MODO_API) { LIA.histLista.replaceChildren(el('p', { class: 'peq suave', text: 'No protótipo não há conversas guardadas.' })); return; }
    const l = LIA.lista;
    if (!l) { LIA.histLista.replaceChildren(el('p', { class: 'peq suave', text: 'Lendo…' })); return; }
    if (!l.length) { LIA.histLista.replaceChildren(el('p', { class: 'peq suave', text: LIA.busca ? 'Nenhuma conversa com esse texto.' : 'Nenhuma conversa ainda.' })); return; }
    const grupos = [];
    for (const c of l) { const g = grupoLia(c.ultima_em); (grupos.find((x) => x.nome === g) || grupos[grupos.push({ nome: g, l: [] }) - 1]).l.push(c); }
    LIA.histLista.replaceChildren(...grupos.map((g) => el('section', { 'aria-label': g.nome }, el('h4', { slot: 'lia-hist-grupo', text: g.nome }),
      g.l.map((c) => el('div', { slot: 'lia-hist-item', 'aria-current': LIA.conversa?.id === c.id ? 'true' : null },
        el('button', { type: 'button', on: { click: () => abrirConversaLia(c.id) } }, el('span', { slot: 'lia-hist-titulo', text: c.titulo }),
          el('span', { class: 'suave', text: [c.custo_usd ? usd(c.custo_usd) : '', horaLia(c.ultima_em)].filter(Boolean).join(' · ') })),
        el('button', { type: 'button', slot: 'lia-apagar', 'aria-label': `Apagar: ${c.titulo}`, title: 'Apagar', on: { click: () => apagarConversaLia(c) } }, icone('trash')))))));
  }
  async function lerListaLia() {
    if (!MODO_API) return;
    try {
      const r = await api(`/api/lia/conversas?busca=${encodeURIComponent(LIA.busca || '')}`);
      if (r.executor) EXECUTOR = r.executor;
      LIA.lista = r.conversas;
    } catch { LIA.lista = LIA.lista || []; }
    if (LIA.vista === 'inicio' && !LIA.conversa) desenharLia(); else desenharHistLia();
  }
  async function abrirConversaLia(id) {
    clearTimeout(LIA.timer);
    try {
      LIA.conversa = await api(`/api/lia/conversa?id=${encodeURIComponent(id)}`);
      LIA.vista = 'conversa';
      desenharLia();
      if (LIA.conversa.turnos.some((t) => ['na_fila', 'rodando'].includes(t.estado))) LIA.timer = setTimeout(() => abrirConversaLia(id), 1500);
      else if (LIA.conversa.turnos.at(-1)?.estado && LIA.lista) lerListaLia();
    } catch (e) { avisar(`Não consegui ler a conversa: ${e.message}`, null, null, true); }
  }
  function apagarConversaLia(c) {
    const d = el('dialog', { slot: 'dialog', role: 'alertdialog', 'aria-labelledby': 'lia-apagar-t' }, el('form', { method: 'dialog' },
      el('div', { slot: 'dialog-corpo' }, el('h2', { id: 'lia-apagar-t', text: 'Apagar a conversa?' }), el('p', { class: 'suave', text: `“${c.titulo}” e as respostas dela saem do painel. Não dá para desfazer.` })),
      el('div', { slot: 'dialog-pe' }, el('button', { slot: 'button', 'data-variante': 'contorno', type: 'submit', value: 'nao' }, 'Cancelar'), el('button', { slot: 'button', 'data-variante': 'perigo', type: 'submit', value: 'sim' }, 'Apagar'))));
    d.addEventListener('close', async () => {
      d.remove();
      if (d.returnValue !== 'sim') return;
      try {
        await api('/api/lia/apagar', { method: 'POST', headers: { 'Content-Type': 'application/json', 'X-CSRF': SESSAO?.csrf || '' }, body: JSON.stringify({ conversa: c.id }) });
        if (LIA.conversa?.id === c.id) { LIA.conversa = null; if (LIA.vista === 'conversa') LIA.vista = 'inicio'; }
        avisar('Conversa apagada.');
        await lerListaLia();
        desenharLia();
      } catch (e) { avisar(`Não apagou: ${e.message}`, null, null, true); }
    });
    (LIA.no.closest('dialog') || document.body).append(d);
    abrirPergunta(d, 'nao');
  }
  async function enviarLia(texto) {
    const msg = String(texto ?? LIA.caixa.value).trim();
    const anexos = texto == null ? LIA.anexos.filter((a) => a.id) : [];
    if (!msg && !anexos.length) return;
    if (!podeFalarLia()) { avisar(motivoLia()); return; }
    if (LIA.anexos.some((a) => a.estado === 'enviando')) { avisar('Espere os anexos terminarem de subir.'); return; }
    const k = casoDaRota(rota());
    const citados = [...LIA.mencoes].filter(([rotulo]) => msg.includes(`@${rotulo}`)).map(([, id]) => id);
    const mencoes = citados.filter((id) => !ID_CONTATO_LIA.test(id));
    const contatos = citados.filter((id) => ID_CONTATO_LIA.test(id));
    LIA.enviar.disabled = true;
    try {
      const r = await api('/api/lia/perguntar', { method: 'POST', headers: { 'Content-Type': 'application/json', 'X-CSRF': SESSAO?.csrf || '' },
        body: JSON.stringify({ mensagem: msg, tela: telaAtualLia(), ...(k ? { caso: k.id } : {}), mencoes, contatos, anexos: anexos.map((a) => a.id), ...(LIA.conversa ? { conversa: LIA.conversa.id } : {}) }) });
      if (texto == null) { LIA.caixa.value = ''; LIA.caixa.style.height = ''; LIA.anexos = []; desenharChipsLia(); }
      LIA.conversa = r.conversa; LIA.vista = 'conversa';
      desenharLia();
      abrirConversaLia(r.conversa.id);
    } catch (e) { avisar(`Não enviou: ${e.message}`, null, null, true); desenharLia(); }
  }

  // ---------- Lia: anexos e ditado (referencias/lia.md) ----------
  /** [Enviar] ligado com texto ou anexo pronto, sem resposta rodando, sem anexo subindo e sem gravar (LíderHub: desligado vazio). */
  function atualizarEnviarLia() {
    if (!LIA.no) return;
    const rodando = LIA.conversa?.turnos.some((t) => ['na_fila', 'rodando'].includes(t.estado));
    const tem = LIA.caixa.value.trim() || LIA.anexos.some((a) => a.id);
    LIA.enviar.disabled = !tem || rodando || Boolean(motivoLia()) || LIA.anexos.some((a) => a.estado === 'enviando') || Boolean(LIA.gravacao) || LIA.transcrevendo;
    const semDitado = MODO_API && SESSAO?.papel === 'advogada' && LIA.ditado && !LIA.ditado.pronto;
    LIA.microfone.toggleAttribute('data-indisponivel', Boolean(semDitado));
    LIA.microfone.title = LIA.gravacao ? 'Parar e transcrever (Esc cancela)' : LIA.transcrevendo ? 'Transcrevendo…' : semDitado ? `Ditado indisponível: ${LIA.ditado.motivo}` : 'Gravar áudio: dite a pergunta (transcrita neste computador)';
  }
  /** Fichas dos anexos acima da caixa: ícone do tipo, nome, tamanho, subindo ou com erro, e [x] para tirar. */
  function desenharChipsLia() {
    // Item 184 (LíderHub: menções coloridas pelo tipo, com valor trocável no chip): cada @ citado vira um chip (caso ou
    // contato), que tira a menção do texto (x) ou troca por outra (clique no nome).
    const texto = LIA.caixa?.value || '';
    const citadas = [...LIA.mencoes].filter(([r]) => texto.includes(`@${r}`));
    LIA.chips.hidden = !LIA.anexos.length && !citadas.length;
    const tirar = (r, trocar) => {
      const c = LIA.caixa; const i = c.value.indexOf(`@${r}`);
      if (i < 0) return;
      c.value = `${c.value.slice(0, i)}${trocar ? '@' : ''}${c.value.slice(i + r.length + 1).replace(/^ /, trocar ? '' : ' ').replace(/^ /, '')}`;
      LIA.mencoes.delete(r);
      c.focus(); c.selectionStart = c.selectionEnd = i + (trocar ? 1 : 0);
      c.dispatchEvent(new Event('input'));
      if (trocar) olharMencao();
    };
    const chipsMencao = citadas.map(([r, id]) => { const contato = (D.contatos || []).some((x) => x.id === id); return el('div', { slot: 'lia-chip-mencao', 'data-tipo': contato ? 'contato' : 'caso' },
      el('button', { type: 'button', title: 'Trocar por outro', 'aria-label': `${contato ? 'Contato' : 'Caso'} ${r.replace(/-/g, ' ')}. Trocar`, on: { click: () => tirar(r, true) } }, icone(contato ? 'message-circle' : 'briefcase'), el('span', { text: r.replace(/-/g, ' ') })),
      el('button', { type: 'button', 'aria-label': `Tirar a menção ${r.replace(/-/g, ' ')}`, title: 'Tirar', on: { click: () => tirar(r, false) } }, icone('x'))); });
    LIA.chips.replaceChildren(...chipsMencao, ...LIA.anexos.map((a) => el('div', { slot: 'lia-anexo', 'data-estado': a.estado, title: a.erro || `${a.nome} · ${tamanhoLia(a.bytes)}` },
      icone(a.estado === 'enviando' ? 'loader-circle' : a.estado === 'erro' ? 'triangle-exclamation-point' : iconeAnexo(a.tipo)),
      el('span', { slot: 'lia-anexo-nome', text: a.nome }), el('span', { class: 'suave', text: a.estado === 'erro' ? 'não subiu' : tamanhoLia(a.bytes) }),
      el('button', { type: 'button', 'aria-label': `Tirar ${a.nome}`, title: 'Tirar', on: { click: () => { LIA.anexos = LIA.anexos.filter((x) => x !== a); desenharChipsLia(); LIA.caixa.focus(); } } }, icone('x')))));
    atualizarEnviarLia();
  }
  /** Sobe os arquivos escolhidos (cada um vira um anexo solto da pessoa no servidor, até a pergunta sair). */
  async function anexarLia(arquivos) {
    if (!podeFalarLia()) { avisar(motivoLia()); return; }
    const vagas = LIA_ANEXOS.max - LIA.anexos.length;
    if (arquivos.length > vagas) avisar(`Até ${LIA_ANEXOS.max} anexos por mensagem${vagas > 0 ? `: entraram só ${vagas}` : ''}.`, null, null, true);
    for (const f of arquivos.slice(0, Math.max(0, vagas))) {
      const a = { nome: f.name || 'anexo', bytes: f.size, tipo: '', estado: 'enviando' };
      if (f.size > LIA_ANEXOS.limite(a.nome)) { avisar(`${a.nome}: grande demais. ${LIA_ANEXOS.dica}`, null, null, true); continue; }
      if (LIA.anexos.reduce((t, x) => t + x.bytes, 0) + f.size > LIA_ANEXOS.total) { avisar('Os anexos passam de 15 MB nesta mensagem.', null, null, true); break; }
      LIA.anexos.push(a);
      desenharChipsLia();
      try {
        const r = await api(`/api/lia/anexo?nome=${encodeURIComponent(a.nome)}`, { method: 'POST', headers: { 'Content-Type': f.type || 'application/octet-stream', 'X-CSRF': SESSAO?.csrf || '' }, body: f });
        Object.assign(a, r.anexo, { estado: 'pronto' });
        LIA.vivo.textContent = `Anexado: ${a.nome}`;
      } catch (e) { Object.assign(a, { estado: 'erro', erro: e.message }); avisar(`${a.nome}: ${e.message}`, null, null, true); }
      desenharChipsLia();
    }
  }
  /** WAV PCM 16 bits mono, 16 kHz (o que o whisper.cpp lê), a partir das amostras do microfone. */
  function wavLia(pedacos, taxa) {
    const total = pedacos.reduce((t, p) => t + p.length, 0);
    const entrada = new Float32Array(total);
    let o = 0;
    for (const p of pedacos) { entrada.set(p, o); o += p.length; }
    const passo = taxa / 16000;
    const n = Math.floor(total / passo);
    const buf = new ArrayBuffer(44 + n * 2);
    const v = new DataView(buf);
    const txt = (i, t) => { for (let k = 0; k < t.length; k++) v.setUint8(i + k, t.charCodeAt(k)); };
    txt(0, 'RIFF'); v.setUint32(4, 36 + n * 2, true); txt(8, 'WAVE'); txt(12, 'fmt '); v.setUint32(16, 16, true); v.setUint16(20, 1, true); v.setUint16(22, 1, true);
    v.setUint32(24, 16000, true); v.setUint32(28, 32000, true); v.setUint16(32, 2, true); v.setUint16(34, 16, true); txt(36, 'data'); v.setUint32(40, n * 2, true);
    for (let i = 0; i < n; i++) {
      const ini = Math.floor(i * passo);
      const fim = Math.min(total, Math.floor((i + 1) * passo));
      let soma = 0;
      for (let k = ini; k < fim; k++) soma += entrada[k];
      const x = Math.max(-1, Math.min(1, soma / Math.max(1, fim - ini)));
      v.setInt16(44 + i * 2, x < 0 ? x * 0x8000 : x * 0x7fff, true);
    }
    return new Blob([buf], { type: 'audio/wav' });
  }
  /** Gravar áudio: liga o microfone; clicar de novo para e transcreve; Esc cancela. Até 2 min. */
  async function alternarDitado() {
    if (LIA.gravacao) { pararDitado(true); return; }
    if (LIA.transcrevendo) return;
    if (!podeFalarLia()) { avisar(motivoLia()); return; }
    if (LIA.ditado && !LIA.ditado.pronto) { avisar(`Ditado indisponível: ${LIA.ditado.motivo}`, 'adv ditar --verificar', null, true); return; }
    if (!navigator.mediaDevices?.getUserMedia) { avisar('Este navegador não grava áudio aqui (precisa de https ou do endereço local).', null, null, true); return; }
    let stream;
    try { stream = await navigator.mediaDevices.getUserMedia({ audio: { channelCount: 1, echoCancellation: true, noiseSuppression: true } }); }
    catch { avisar('Sem acesso ao microfone. Libere o microfone para este endereço no navegador.', null, null, true); return; }
    const ctx = new AudioContext();
    const fonte = ctx.createMediaStreamSource(stream);
    const proc = ctx.createScriptProcessor(4096, 1, 1);
    const pedacos = [];
    proc.onaudioprocess = (e) => pedacos.push(new Float32Array(e.inputBuffer.getChannelData(0)));
    fonte.connect(proc); proc.connect(ctx.destination);
    const inicio = Date.now();
    const tique = () => {
      const s = Math.floor((Date.now() - inicio) / 1000);
      LIA.tempoDitado.textContent = `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
      if (s >= LIA_DITADO_MAX_S) pararDitado(true);
    };
    LIA.gravacao = { stream, ctx, proc, fonte, pedacos, taxa: ctx.sampleRate, timer: setInterval(tique, 250) };
    tique();
    LIA.tempoDitado.hidden = false;
    LIA.microfone.setAttribute('aria-pressed', 'true');
    LIA.microfone.setAttribute('aria-label', 'Parar e transcrever');
    LIA.microfone.replaceChildren(icone('square'));
    LIA.vivo.textContent = 'Gravando. Clique de novo para parar; Esc cancela.';
    atualizarEnviarLia();
  }
  /** Para o microfone; com `transcrever`, manda o WAV ao servidor (adv ditar) e põe o texto na caixa para conferir. */
  async function pararDitado(transcrever) {
    const g = LIA.gravacao;
    if (!g) return;
    LIA.gravacao = null;
    clearInterval(g.timer);
    try { g.proc.disconnect(); g.fonte.disconnect(); } catch { /* já desligado */ }
    g.stream.getTracks().forEach((t) => t.stop());
    g.ctx.close().catch(() => {});
    LIA.tempoDitado.hidden = true;
    LIA.microfone.setAttribute('aria-pressed', 'false');
    LIA.microfone.setAttribute('aria-label', 'Gravar áudio');
    LIA.microfone.replaceChildren(icone('mic'));
    const segundos = g.pedacos.reduce((t, p) => t + p.length, 0) / g.taxa;
    if (!transcrever || segundos < 1) { LIA.vivo.textContent = transcrever ? 'Gravação curta demais: nada transcrito.' : 'Gravação cancelada.'; atualizarEnviarLia(); return; }
    LIA.transcrevendo = true;
    LIA.microfone.replaceChildren(icone('loader-circle'));
    LIA.microfone.setAttribute('aria-busy', 'true');
    LIA.vivo.textContent = 'Transcrevendo…';
    atualizarEnviarLia();
    try {
      const r = await api('/api/lia/ditado', { method: 'POST', headers: { 'Content-Type': 'audio/wav', 'X-CSRF': SESSAO?.csrf || '' }, body: wavLia(g.pedacos, g.taxa) });
      const t = String(r.texto || '').trim();
      if (!t) { avisar('Não entendi a fala. Tente de novo, mais perto do microfone.'); return; }
      const c = LIA.caixa;
      const p = c.selectionStart ?? c.value.length;
      const antes = c.value.slice(0, p);
      c.value = `${antes}${antes && !/\s$/.test(antes) ? ' ' : ''}${t}${c.value.slice(p)}`;
      c.dispatchEvent(new Event('input'));
      c.focus();
      LIA.vivo.textContent = `Ditado: ${t}`;
    } catch (e) { avisar(`Não transcreveu: ${e.message}`, null, null, true); }
    finally {
      LIA.transcrevendo = false;
      LIA.microfone.removeAttribute('aria-busy');
      LIA.microfone.replaceChildren(icone('mic'));
      atualizarEnviarLia();
    }
  }

  // "@" cita um caso ou um contato do WhatsApp (LíderHub: "@" abre um menu agrupado, um grupo por integração; aqui, Casos
  // e Contatos). O rótulo vai no texto; o id vai à parte (só ids, conferidos no servidor).
  function olharMencao() {
    const c = LIA.caixa;
    const m = c.value.slice(0, c.selectionStart ?? c.value.length).match(/(?:^|\s)@([^\s@]*)$/);
    if (!m) { fecharMencoes(); return; }
    const q = m[1].toLocaleLowerCase('pt-BR');
    const casa = (t, id) => !q || semFict(t).toLocaleLowerCase('pt-BR').replace(/\s+/g, '-').includes(q) || id.includes(q);
    const casos = ativos().filter((k) => casa(k.apelido, k.id)).slice(0, 5);
    const contatos = (D.contatos || []).filter((x) => x.nome && casa(x.nome, x.id)).slice(0, 4);
    fecharMencoes();
    const escolher = (rotulo, id) => {
      const fim = c.selectionStart ?? c.value.length;
      const ini = c.value.slice(0, fim).lastIndexOf('@');
      c.value = `${c.value.slice(0, ini)}@${rotulo} ${c.value.slice(fim)}`;
      LIA.mencoes.set(rotulo, id);
      fecharMencoes();
      c.focus(); c.selectionStart = c.selectionEnd = ini + rotulo.length + 2;
      c.dispatchEvent(new Event('input'));
    };
    const opcao = (rotulo, id, ic, nome, apoio) => el('button', { type: 'button', slot: 'lia-mencao', role: 'option', on: {
      click: () => escolher(rotulo, id),
      keydown: (e) => {
        const todas = [...menu.querySelectorAll('[data-slot="lia-mencao"]')];
        const i = todas.indexOf(e.currentTarget);
        if (e.key === 'ArrowDown') { e.preventDefault(); todas[i + 1]?.focus(); }
        if (e.key === 'ArrowUp') { e.preventDefault(); (todas[i - 1] || c).focus(); }
      },
    } }, icone(ic), el('span', { text: nome }), el('span', { class: 'peq suave', text: apoio }));
    const grupo = (titulo, itens) => (itens.length ? el('div', { role: 'group', 'aria-label': titulo }, el('div', { slot: 'lia-mencoes-cab', text: titulo }), itens) : null);
    const menu = el('div', { slot: 'lia-mencoes', role: 'dialog', 'aria-label': 'Citar um caso ou um contato' },
      grupo('Casos', casos.map((k) => opcao(semFict(k.apelido).replace(/\s+/g, '-'), k.id, 'briefcase', semFict(k.apelido), nomeBeneficio(k.beneficio)))),
      grupo('Contatos do WhatsApp', contatos.map((x) => opcao(semFict(x.nome).replace(/\s+/g, '-'), x.id, 'message-circle', semFict(x.nome), N.FASES_WA?.[x.fase] || ''))),
      casos.length || contatos.length ? null : el('p', { class: 'peq suave', style: 'margin:4px 8px', text: 'Nenhum caso nem contato com esse nome.' }));
    LIA.menu = menu;
    LIA.composer.prepend(menu);
  }
  function fecharMencoes() { LIA.menu?.remove(); LIA.menu = null; }

  // O painel do caso é um diálogo modal: a doca entra nele ao abrir e volta ao corpo ao fechar.
  new MutationObserver(() => { if (liaAberta()) lugarDaLia(); }).observe(document.body, { childList: true });
  // ---------- desenho ----------
  /** Foca uma linha da Lista de casos e a deixa à vista, abaixo do cabeçalho fixo e acima da barra de ações. */
  function focarLinha(tr) {
    tr.focus({ preventScroll: true });
    const q = tr.closest('[data-slot="record-table-frame"]');
    if (!q || q.scrollHeight <= q.clientHeight) { tr.scrollIntoView({ block: 'nearest' }); return; }
    const qr = q.getBoundingClientRect(); const r = tr.getBoundingClientRect();
    const topo = qr.top + (q.querySelector('thead')?.getBoundingClientRect().height || 0);
    const base = qr.bottom - (document.querySelector('[data-slot="bulk-actions-bar"]') ? 72 : 0);
    if (r.top < topo) q.scrollTop -= topo - r.top; else if (r.bottom > base) q.scrollTop += r.bottom - base;
  }
  function desenhar(focar) {
    let r = rota();
    // #/lia: a Lia em tela cheia sobre a última tela (a de trás continua desenhada).
    const cheia = r[0] === 'lia';
    if (cheia) r = E.fundo && E.fundo[0] !== 'lia' ? E.fundo : ['escritorio', 'hoje'];
    else if (LIA.cheia) { LIA.cheia = false; raizDoc.removeAttribute('data-lia-cheia'); if (liaAberta()) desenharLia(); }
    const k = casoDaRota(r);
    if (!k) E.fundo = r;
    const mainAntes = document.getElementById('conteudo');
    const quadro = mainAntes?.querySelector('[data-slot="record-table-frame"]:has(> table[data-lista-casos])');
    E.rolagemLista = quadro ? { tela: mainAntes.dataset.tela, pos: [quadro.scrollLeft, quadro.scrollTop] } : null;
    casca(k ? fundo() : r);
    conteudo(r);
    if (cheia) abrirLia({ cheia: true, focar: !LIA.cheia });
    else if (liaAberta()) { lugarDaLia(); if (LIA.vista === 'inicio' && !LIA.conversa) desenharLia(); }
    // A gaveta do caso fechou: o foco volta à linha do último caso visto (LíderHub: Esc devolve o foco à linha).
    if (k) E.voltarAoCaso = k.id;
    else if (E.voltarAoCaso) {
      const tr = document.querySelector(`table[data-lista-casos] tr[data-id="${CSS.escape(E.voltarAoCaso)}"]`);
      E.voltarAoCaso = null;
      if (tr) { focarLinha(tr); return; }
    }
    if (focar && !k && !cheia) document.getElementById('conteudo')?.focus({ preventScroll: true });
  }
  let rotaAtual = location.hash;
  window.addEventListener('hashchange', () => {
    // Item 24: sair de Alertas e sons com alteração não salva pergunta antes (LíderHub: "Descartar alterações?"). Metas e
    // limites também (auditoria de 05/12/2026: o rascunho ficava guardado sem aviso).
    const guarda = [
      { em: '#/config/alertas', mudou: () => E.rascunhoAlertas && D && JSON.stringify(E.rascunhoAlertas) !== JSON.stringify(lerAlertas()), texto: 'Os sons que você mudou em Alertas e sons ainda não foram salvos.', descartar: () => { E.rascunhoAlertas = null; } },
      { em: '#/config/metas', mudou: () => E.rascunhoMetas && E.metasMudadas > 0, texto: () => `${E.metasMudadas} etapa${E.metasMudadas > 1 ? 's' : ''} de Metas e limites com mudança não salva.`, descartar: () => { E.rascunhoMetas = null; E.metasMudadas = 0; } },
    ].find((g) => rotaAtual.startsWith(g.em) && !location.hash.startsWith(g.em) && g.mudou());
    if (guarda) {
      const destino = location.hash;
      history.replaceState(null, '', rotaAtual);
      const d = el('dialog', { slot: 'dialog', role: 'alertdialog', 'aria-labelledby': 'dlg-t' }, el('form', { method: 'dialog' },
        el('div', { slot: 'dialog-corpo' }, el('h2', { id: 'dlg-t', text: 'Descartar alterações?' }), el('p', { class: 'suave', text: typeof guarda.texto === 'function' ? guarda.texto() : guarda.texto })),
        el('div', { slot: 'dialog-pe' }, el('button', { slot: 'button', 'data-variante': 'contorno', type: 'submit', value: 'ficar' }, 'Continuar editando'), el('button', { slot: 'button', 'data-variante': 'perigo', type: 'submit', value: 'descartar' }, 'Descartar'))));
      d.addEventListener('close', () => { const v = d.returnValue; d.remove(); if (v === 'descartar') { guarda.descartar(); location.hash = destino; } });
      document.body.append(d); abrirPergunta(d, 'ficar');
      return;
    }
    if (E.editorModelo?.folha && rotaAtual.startsWith('#/documentos/modelos/editar/')) descarregarFolha(E.editorModelo);
    // Editor de modelo com texto não salvo: pergunta antes ("Sair sem salvar?", foco em Ficar; LíderHub doc 21).
    if (E.editorModelo && rotaAtual.startsWith('#/documentos/modelos/editar/') && !location.hash.startsWith(`#/documentos/modelos/editar/${E.editorModelo.id}`) && E.editorModelo.texto !== null && E.editorModelo.texto !== E.editorModelo.original) {
      const destino = location.hash;
      history.replaceState(null, '', rotaAtual);
      sairDoEditorModelo(() => { location.hash = destino; });
      return;
    }
    // Sair da campanha com alteração não salva pergunta (o LíderHub sai direto e perde: falha que não copiamos).
    const edAberto = E.mkt?.ed;
    const naCampanha = (h) => edAberto && h.split('?')[0] === `#/marketing/anuncios/${encodeURIComponent(edAberto.id)}`;
    if (naCampanha(rotaAtual) && !naCampanha(location.hash) && sujoEd(edAberto)) {
      const destino = location.hash;
      history.replaceState(null, '', rotaAtual);
      const d = el('dialog', { slot: 'dialog', 'data-estreito': true, role: 'alertdialog', 'aria-labelledby': 'dlg-t' }, el('form', { method: 'dialog' },
        el('div', { slot: 'dialog-corpo' }, el('h2', { id: 'dlg-t', text: 'Salvar as alterações?' }), el('p', { class: 'suave', text: 'O que você mudou neste passo ainda não foi salvo.' })),
        el('div', { slot: 'dialog-pe', 'data-empilhado': true },
          el('button', { slot: 'button', 'data-variante': 'primario', type: 'submit', value: 'salvar' }, 'Salvar e sair'),
          el('button', { slot: 'button', 'data-variante': 'contorno', type: 'submit', value: 'sair' }, 'Sair sem salvar'),
          el('button', { slot: 'button', 'data-variante': 'fantasma', type: 'submit', value: 'ficar' }, 'Continuar editando'))));
      d.addEventListener('close', async () => {
        const v = d.returnValue; d.remove();
        if (v === 'salvar' && !(await salvarEd(edAberto))) return;
        if (v === 'sair') edAberto.m = camposEd(edAberto.c);
        if (v === 'salvar' || v === 'sair') location.hash = destino;
      });
      document.body.append(d); abrirPergunta(d, 'ficar');
      return;
    }
    rotaAtual = location.hash;
    lerDaUrl();
    E.confirmando = null; document.querySelector('[data-slot="filter-popover"],[data-slot="menu-popover"]')?.remove(); if (D) desenhar(true);
  });
  let largo = matchMedia('(max-width: 47.99rem)').matches;
  matchMedia('(max-width: 47.99rem)').addEventListener('change', (e) => { if (e.matches !== largo) { largo = e.matches; desenhar(); } });

  // ---------- Marketing › Anúncios (decisão do dono, 02/12/2026: o painel é o frontend do criador de campanhas) ----------
  const MK = () => (E.mkt ||= { lista: null, opcoes: null, ed: null, todas: null });
  const qMkt = () => new URLSearchParams(location.hash.split('?')[1] || '');
  const servicoMkt = (id) => MK().opcoes?.servicos.find((s) => s.id === id);
  const nomeDoTema = (m) => (m.servico === 'outro' ? (m.servico_outro || 'o seu direito') : servicoMkt(m.servico)?.nome || m.servico);
  const tituloPadraoMkt = (m) => `Dúvidas sobre ${nomeDoTema(m)}?`.slice(0, 40);
  const mensagemPadraoMkt = (m, codigo) => `Olá! Quero saber sobre ${m.servico === 'outro' ? (m.servico_outro || 'um serviço') : nomeDoTema(m)} (${codigo.slice(0, 7)})`.slice(0, 160);
  const nomePadraoMkt = (m) => `[CONVERSAS] [${nomeDoTema(m).toUpperCase().replace(/-/g, ' ').replace(/[^A-Z0-9À-Ú/ ]/g, '').slice(0, 40)}] [BRASIL]`;
  function dadosMkt() {
    const m = MK();
    if (!MODO_API) {
      if (!m.todas) { m.todas = structuredClone(D.marketing?.campanhas || []); m.opcoes = D.marketing?.opcoes || null; }
      m.lista = m.todas.map(resumoMkt);
      return m;
    }
    if (!m.lista && !m.lendo) carregarMkt();
    return m;
  }
  async function carregarMkt() {
    const m = MK();
    m.lendo = true;
    try { const r = await api('/api/marketing'); m.lista = r.campanhas; m.opcoes = r.opcoes; } catch (e) { m.lista ||= []; avisar(`Não consegui ler as campanhas: ${e.message}`, null, null, true); } finally { m.lendo = false; }
    if (rota()[0] === 'marketing') conteudo(rota());
  }
  function trocarCampanha(ed, c) { ed.c = c; ed.m = camposEd(c); ed.sel = Math.min(ed.sel, c.anuncios.length - 1); MK().lista = MODO_API ? null : MK().lista; if (!MODO_API) { const i = MK().todas.findIndex((x) => x.id === c.id); if (i >= 0) MK().todas[i] = c; else MK().todas.unshift(c); } }

  async function abrirCampanha(id) {
    const m = MK();
    if (!MODO_API) { const c = (m.todas || []).find((x) => x.id === id); m.ed = c ? novoEd(structuredClone(c)) : null; return; }
    m.ed = { id, lendo: true };
    try { m.ed = novoEd(await api(`/api/marketing/campanha?id=${encodeURIComponent(id)}`)); } catch (e) { m.ed = null; avisar(`Não consegui abrir a campanha: ${e.message}`, null, null, true); ir('marketing/anuncios'); return; }
    if (rota()[0] === 'marketing') conteudo(rota());
  }
  /** Ação do marketing pelo /api/acao (uma chave por clique). Devolve a campanha gravada (o adv devolve a campanha inteira). */
  async function acaoMkt(pedido) {
    E.gravando = true;
    try {
      const r = await api('/api/acao', { method: 'POST', headers: { 'Content-Type': 'application/json', 'X-CSRF': SESSAO?.csrf || '', 'Idempotency-Key': chaveNova() }, body: JSON.stringify(pedido) });
      MK().lista = null;
      return r;
    } catch (e) {
      avisar(/conex|fetch/i.test(e.message) ? 'Sem conexão com o servidor. Confira a internet e tente de novo.' : `Não gravou: ${e.message}`, null, null, true);
      throw e;
    } finally { E.gravando = false; }
  }
  /** Salva o que mudou no passo. No protótipo, aplica aqui mesmo e mostra o comando. */
  async function salvarEd(ed = MK().ed) {
    const mud = mudancasEd(ed);
    if (!Object.keys(mud).length) return true;
    if (!MODO_API) {
      avisar('Protótipo: nada foi gravado. Na fase 2, isto roda:', `adv marketing editar ${ed.id} --versao ${ed.c.versao} --mudancas '${JSON.stringify(mud)}'`);
      trocarCampanha(ed, { ...ed.c, ...structuredClone(ed.m), anuncios: ed.c.anuncios.map((a) => ({ ...a, texto: ed.m.anuncios.find((x) => x.codigo === a.codigo)?.texto ?? a.texto })), versao: ed.c.versao + 1, atualizada_em: new Date().toISOString() });
      return true;
    }
    try { const r = await acaoMkt({ acao: 'marketing_editar', campanha: ed.id, versao: ed.c.versao, mudancas: mud }); trocarCampanha(ed, r.resultado); return true; } catch { return false; }
  }
  const irPasso = (id, n) => { location.hash = `#/marketing/anuncios/${encodeURIComponent(id)}?passo=${n}`; };
  function redesenharEd(focoId) { conteudo(rota()); if (focoId) document.getElementById(focoId)?.focus({ preventScroll: true }); }

  // ----- lista -----
  function telaAnuncios() {
    const m = dadosMkt();
    const doTipo = (c, k) => (k === 'todas' ? c.estado !== 'descartada' : k === 'rascunhos' ? c.estado === 'rascunho' : k === 'pacote' ? c.estado === 'pacote' : c.estado === 'descartada');
    // LíderHub (referencia-ui/23): aba vazia não se escolhe; pela URL, cai em Todas.
    const contagem = (k) => (m.lista || []).filter((c) => doTipo(c, k)).length;
    const pedida = SITUACOES_MKT.some(([k]) => k === qMkt().get('situacao')) ? qMkt().get('situacao') : 'todas';
    const sit = m.lista && pedida !== 'todas' && !contagem(pedida) ? 'todas' : pedida;
    const novo = botao('Nova campanha', { variante: 'primario', icone: 'plus', escrita: true, on: { click: antesDeCriar } });
    const topo = el('div', { slot: 'toolbar' }, el('h1', { text: 'Anúncios' }), el('span', { class: 'peq suave', text: 'Campanhas do escritório no Facebook e no Instagram, com a conversa no WhatsApp.' }), el('span', { class: 'espaco' }), novo);
    if (!m.lista) return [topo, esqueleto('Lendo as campanhas…')];
    const q = (E.buscaMkt || '').toLowerCase();
    let lista = m.lista.filter((c) => doTipo(c, sit) && (!q || c.nome.toLowerCase().includes(q) || c.id.includes(q)));
    const ord = E.ordemMkt;
    if (ord) { const f = { nome: (c) => c.nome.toLowerCase(), verba: (c) => c.verba_dia_centavos, atualizada: (c) => c.atualizada_em }[ord.col]; lista = [...lista].sort((a, b) => (f(a) < f(b) ? -1 : f(a) > f(b) ? 1 : 0) * (ord.dir === 'desc' ? -1 : 1)); }
    const abas = el('nav', { slot: 'saved-views-tabs', 'aria-label': 'Situação das campanhas' }, SITUACOES_MKT.map(([k, nome, ic]) => { const n = contagem(k); const vaz = k !== 'todas' && !n;
      return el('button', { type: 'button', slot: 'saved-view', 'aria-pressed': String(k === sit), 'aria-disabled': vaz ? 'true' : null, title: vaz ? `Nenhuma campanha em ${nome}` : null,
        on: { click: () => { if (!vaz) location.hash = `#/marketing/anuncios${k === 'todas' ? '' : `?situacao=${k}`}`; } } }, icone(ic), nome, el('span', { class: 'suave', text: ` ${n}` })); }));
    const busca = el('label', { slot: 'conversation-busca', style: 'margin:0;min-width:220px' }, icone('search'), el('input', { type: 'search', placeholder: 'Buscar campanha', 'aria-label': 'Buscar campanha pelo nome', value: E.buscaMkt || '',
      on: { input: (e) => { E.buscaMkt = e.target.value; const p = e.target.selectionStart; conteudo(rota()); const n = document.querySelector('input[aria-label="Buscar campanha pelo nome"]'); n?.focus(); n?.setSelectionRange(p, p); } } }));
    const cab = (id, nome) => { const ativo = ord?.col === id; return el('th', { scope: 'col', 'aria-sort': ativo ? (ord.dir === 'desc' ? 'descending' : 'ascending') : null },
      el('button', { type: 'button', slot: 'ordenar', title: `Ordenar por ${nome}`, on: { click: () => { E.ordemMkt = ativo && ord.dir === 'asc' ? { col: id, dir: 'desc' } : ativo ? null : { col: id, dir: id === 'nome' ? 'asc' : 'desc' }; conteudo(rota()); } } },
        nome, icone(ativo ? (ord.dir === 'desc' ? 'chevron-down' : 'chevron-up') : 'chevrons-up-down'))); };
    // LíderHub (referencia-ui/23): o chip diz só o estado; o que falta vai sob o nome, e nada disputa a célula.
    const chip = (c) => (c.estado === 'descartada' ? selo('Descartada', null, 'trash') : c.pacote?.atual ? selo('Pacote gerado', 'assinado', 'package')
      : c.pacote ? selo('Pacote desatualizado', 'pendente', 'package') : selo('Rascunho', null, 'file-pen-line'));
    const falta = (c) => (c.estado === 'descartada' || c.pacote?.atual ? null : c.pendencias ? el('span', { 'data-estado': 'pendente', text: comFalta(c.primeira_pendencia) })
      : el('span', { 'data-estado': 'assinado', text: c.pacote ? 'Pronto para gerar o pacote de novo' : 'Pronto para o pacote' }));
    const tabela = lista.length ? el('div', { slot: 'record-table-frame' }, el('table', { slot: 'record-table', 'data-cartoes': '' },
      el('thead', {}, el('tr', {}, cab('nome', 'Campanha'), el('th', { scope: 'col', text: 'Situação' }), el('th', { scope: 'col', text: 'Anúncios' }), cab('verba', 'Verba por dia'), cab('atualizada', 'Atualizada'), el('th', { scope: 'col' }, el('span', { class: 'sr', text: 'Ações' })))),
      el('tbody', {}, lista.map((c) => { const abrir = () => ir(`marketing/anuncios/${encodeURIComponent(c.id)}`);
        return el('tr', { tabindex: '0', on: { click: (e) => { if (!e.target.closest('button,a')) abrir(); }, keydown: (e) => { if (e.key === 'Enter' && e.target === e.currentTarget) abrir(); } } },
          el('td', {}, el('strong', { text: c.nome }), el('div', { slot: 'ads-row-detail', class: 'peq suave' }, ...[falta(c), `${c.servico_nome} · criada${c.criada_por ? ` por ${semFict(c.criada_por)}` : ''} em ${dataBR(c.criada_em)}`].filter(Boolean).flatMap((x, i) => (i ? [' · ', x] : [x])))),
          el('td', {}, chip(c)), el('td', { text: `${c.com_midia}/${c.anuncios} com mídia` }), el('td', { text: reaisC(c.verba_dia_centavos) }),
          el('td', { text: `${dataBR(c.atualizada_em)}${c.atualizada_por ? ` · ${semFict(c.atualizada_por)}` : ''}` }),
          el('td', { slot: 'abrir-celula' }, botao(`Mais ações de ${c.nome}`, { variante: 'fantasma', soIcone: true, icone: 'ellipsis', on: { click: (e) => menuCampanha(e.currentTarget, c) } })));
      })))) : null;
    const semNada = !m.lista.length;
    return [topo, abas, el('div', { slot: 'toolbar', 'data-secundaria': true }, busca),
      tabela || (semNada ? vazio('Nenhuma campanha ainda.', botao('Nova campanha', { variante: 'contorno', icone: 'plus', escrita: true, on: { click: antesDeCriar } }),
        'cada campanha do escritório, com a situação (o que falta ou pacote gerado), quantos anúncios têm imagem ou vídeo, a verba por dia e quem mexeu por último. A campanha só vai ao Meta pela conta de publicação, com o pacote.')
        : vazio(q ? 'Nenhuma campanha com esse nome.' : 'Nenhuma campanha nesta aba.', el('button', { type: 'button', slot: 'button', 'data-variante': 'contorno', on: { click: () => { E.buscaMkt = ''; location.hash = '#/marketing/anuncios'; conteudo(rota()); } } }, 'Ver todas'),
          q ? 'as abas e a busca valem para a lista inteira.' : null))];
  }
  function menuCampanha(ancora, c) {
    popoverEm(ancora, 'menu', `Ações de ${c.nome}`, (_r, fechar) => [
      itemMenu('pencil', 'Abrir', 'Continua de onde parou', `#/marketing/anuncios/${encodeURIComponent(c.id)}`, fechar),
      itemMenu('copy', 'Copiar ID', c.id, () => copiar(c.id, 'ID da campanha copiado.'), fechar),
      c.estado === 'descartada'
        ? itemMenu('rotate-ccw', 'Restaurar', 'Volta para os rascunhos', () => descartarMkt(c, true), fechar)
        : itemMenu('trash', 'Descartar', 'Sai da lista; nada foi criado no Meta', () => descartarMkt(c, false), fechar),
    ], 240);
  }
  /** LíderHub: "Antes de criar a campanha" (512 px): a lista do que vai ser preciso, sem bloquear. */
  function antesDeCriar() {
    const itens = [
      ['image', 'Imagem ou vídeo de cada anúncio', 'JPG ou PNG até 10 MB, MP4 ou MOV até 20 MB.'],
      ['message-circle', 'O número do WhatsApp que recebe as conversas', 'Você escreve no passo 4.'],
      ['stamp', 'A conferência da publicidade pela advogada', 'Código de Ética da OAB e Provimento 205/2021: o anúncio informa, não oferece o serviço.'],
      ['package', 'Quem publica é a conta de publicação', 'O painel gera o pacote; a conta de publicação (fora do painel) sobe ao Meta, pausado.'],
    ];
    const d = el('dialog', { slot: 'dialog', 'aria-labelledby': 'dlg-t' }, el('form', { method: 'dialog' },
      el('div', { slot: 'dialog-corpo' }, el('h2', { id: 'dlg-t', text: 'Antes de criar a campanha' }), el('p', { class: 'suave', text: 'Dá para montar agora. O pacote só sai com tudo certo.' }),
        el('ul', { slot: 'ads-create-checklist' }, itens.map(([ic, t, dica]) => el('li', {}, icone(ic), el('div', {}, el('strong', { text: t }), el('div', { class: 'peq suave', text: dica })))))),
      el('div', { slot: 'dialog-pe' }, el('button', { slot: 'button', 'data-variante': 'contorno', type: 'submit', value: 'fechar' }, 'Fechar'), el('button', { slot: 'button', 'data-variante': 'primario', type: 'submit', value: 'ok' }, 'Continuar'))));
    d.addEventListener('close', async () => {
      const v = d.returnValue; d.remove();
      if (v !== 'ok') return;
      const servico = MK().opcoes?.servicos[0]?.id || 'bpc_loas';
      if (!MODO_API) {
        avisar('Protótipo: nada foi gravado. Na fase 2, isto roda:', `adv marketing nova --servico ${servico} --por "${D.usuario.nome}"`);
        const base = structuredClone(MK().todas.find((c) => c.estado === 'rascunho') || MK().todas[0]);
        const id = `${HOJE}-${servicoMkt(servico).codigo.toLowerCase()}-${MK().todas.filter((c) => c.id.startsWith(HOJE)).length + 1}`;
        MK().todas.unshift({ ...base, id, versao: 1, estado: 'rascunho', pacote: null, pacote_atual: false, criada_em: new Date().toISOString(), atualizada_em: new Date().toISOString(), criada_por: D.usuario.nome, atualizada_por: D.usuario.nome });
        ir(`marketing/anuncios/${id}?passo=1`);
        return;
      }
      try { const r = await acaoMkt({ acao: 'marketing_nova', servico }); MK().ed = novoEd(r.resultado); avisar('Rascunho criado. Ele fica na lista de Anúncios.'); ir(`marketing/anuncios/${encodeURIComponent(r.resultado.id)}?passo=1`); } catch { /* aviso já mostrado */ }
    });
    document.body.append(d); d.showModal();
  }
  /** LíderHub: "Descartar o rascunho?" (alerta 448 px). Aqui dá para restaurar depois (aba Descartadas). */
  function descartarMkt(c, restaurar) {
    const executar = async () => {
      const versao = MK().ed?.id === c.id ? MK().ed.c.versao : (MODO_API ? (await api(`/api/marketing/campanha?id=${encodeURIComponent(c.id)}`)).versao : c.versao ?? MK().todas.find((x) => x.id === c.id)?.versao);
      if (!MODO_API) {
        avisar('Protótipo: nada foi gravado. Na fase 2, isto roda:', `adv marketing descartar ${c.id} --versao ${versao}${restaurar ? ' --restaurar' : ''}`);
        const x = MK().todas.find((y) => y.id === c.id); if (x) { x.estado = restaurar ? 'rascunho' : 'descartada'; x.versao += 1; }
        if (MK().ed?.id === c.id) MK().ed = null;
        if (restaurar) conteudo(rota()); else ir('marketing/anuncios');
        return;
      }
      try { const r = await acaoMkt({ acao: 'marketing_descartar', campanha: c.id, versao, restaurar: restaurar || undefined }); avisar(r.mensagem); if (MK().ed?.id === c.id) MK().ed = null; if (rota()[2]) ir('marketing/anuncios'); else conteudo(rota()); } catch { /* aviso já mostrado */ }
    };
    if (restaurar) return executar();
    const d = el('dialog', { slot: 'dialog', 'data-estreito': true, role: 'alertdialog', 'aria-labelledby': 'dlg-t' }, el('form', { method: 'dialog' },
      el('div', { slot: 'dialog-corpo' }, el('h2', { id: 'dlg-t', text: 'Descartar o rascunho?' }), el('p', { class: 'suave', text: 'A campanha sai da lista e não gera mais pacote. Nada foi criado no Meta. Dá para restaurar pela aba Descartadas.' })),
      el('div', { slot: 'dialog-pe' }, el('button', { slot: 'button', 'data-variante': 'contorno', type: 'submit', value: 'nao' }, 'Cancelar'), el('button', { slot: 'button', 'data-variante': 'perigo', type: 'submit', value: 'ok' }, 'Descartar'))));
    d.addEventListener('close', () => { const v = d.returnValue; d.remove(); if (v === 'ok') executar(); });
    document.body.append(d); abrirPergunta(d, 'nao');
  }

  // ----- editor (assistente em 6 passos) -----
  function telaCampanha(id) {
    const m = dadosMkt();
    if (!m.ed || m.ed.id !== id) { abrirCampanha(id); if (MODO_API || !MK().ed) return [esqueleto('Abrindo a campanha…')]; }
    const ed = MK().ed;
    if (ed.lendo || !m.opcoes) return [esqueleto('Abrindo a campanha…')];
    const passo = Math.min(6, Math.max(1, Number(qMkt().get('passo')) || 1));
    const c = ed.c;
    const descartada = c.estado === 'descartada';
    const fechar = () => ir('marketing/anuncios');
    const topo = el('header', { slot: 'plan-topo' },
      botao('Voltar para os anúncios', { variante: 'fantasma', soIcone: true, icone: 'chevron-left', on: { click: fechar } }),
      el('span', { slot: 'plan-topo-icone' }, icone('target')), el('strong', { slot: 'plan-topo-nome', text: ed.m.nome || 'Campanha sem nome', title: c.id }),
      el('div', { slot: 'plan-progresso', role: 'progressbar', 'aria-label': `Passo ${passo} de 6`, 'aria-valuemin': '1', 'aria-valuemax': '6', 'aria-valuenow': String(passo) }, el('i', { style: `width:${(passo / 6) * 100}%` })),
      el('span', { class: 'peq suave', text: `Passo ${passo} de 6` }),
      el('span', { class: 'espaco' }),
      el('span', { slot: 'nao-salvo', hidden: !sujoEd(ed) }, icone('pencil'), 'Alterações não salvas'),
      botao(ed.semPrevia ? 'Ver prévia' : 'Esconder prévia', { variante: 'fantasma', icone: ed.semPrevia ? 'eye' : 'eye-off', on: { click: () => { ed.semPrevia = !ed.semPrevia; redesenharEd(); } } }),
      botao('Mais ações', { variante: 'fantasma', soIcone: true, icone: 'ellipsis', on: { click: (e) => popoverEm(e.currentTarget, 'menu', 'Mais ações', (_r, f) => [
        itemMenu('copy', 'Copiar ID', c.id, () => copiar(c.id, 'ID da campanha copiado.'), f),
        descartada ? null : itemMenu('trash', 'Descartar', 'Sai da lista; nada foi criado no Meta', () => descartarMkt(c, false), f)], 240) } }),
      botao('Fechar', { variante: 'fantasma', icone: 'x', on: { click: fechar } }));
    const passoEl = el('section', { slot: 'plan-step', 'aria-labelledby': 'plan-h1' }, el('h1', { id: 'plan-h1', text: PASSOS_MKT[passo - 1][0] }), el('p', { class: 'suave', text: PASSOS_MKT[passo - 1][1] }),
      descartada ? el('div', { slot: 'callout', 'data-estado': 'pendente' }, icone('trash'), el('div', {}, el('strong', { text: 'Campanha descartada.' }), el('div', { class: 'peq', text: 'Ela não gera pacote. Restaure para voltar a editar.' })), botao('Restaurar', { variante: 'contorno', icone: 'rotate-ccw', escrita: true, on: { click: () => descartarMkt(c, true) } }))
        : [passo1, passo2, passo3, passo4, passo5, passo6][passo - 1](ed));
    passoEl.inert = descartada;
    const corpo = el('div', { slot: 'plan-corpo', 'data-sem-previa': ed.semPrevia || null }, passoEl, ed.semPrevia ? null : previaMkt(ed));
    const continuar = async () => {
      const erro = errosDoPasso(ed, passo);
      if (erro) { ed.erros = erro; redesenharEd(); document.querySelector('[data-slot="plan-step"] [aria-invalid="true"]')?.focus(); return; }
      ed.erros = {};
      if (await salvarEd(ed)) irPasso(ed.id, passo + 1); else redesenharEd();
    };
    const falta = passo === 6 ? motivoPacote(ed) : '';
    const pe = el('footer', { slot: 'plan-step-footer' },
      passo > 1 ? botao('Voltar', { variante: 'contorno', on: { click: () => irPasso(ed.id, passo - 1) } }) : el('span'),
      el('span', { class: 'espaco' }),
      passo === 6 && !descartada ? botao('Descartar', { variante: 'perigo', icone: 'trash', escrita: true, on: { click: () => descartarMkt(c, false) } }) : null,
      passo === 6 && falta ? el('span', { slot: 'pendencia', 'aria-live': 'polite', text: falta }) : null,
      passo < 6 ? botao('Continuar', { variante: 'primario', escrita: !descartada, disabled: descartada, on: { click: continuar } })
        : (() => { const b = botao(c.pacote ? 'Gerar o pacote de novo' : 'Gerar pacote', { variante: 'primario', icone: 'package', escrita: true, advogada: true, disabled: Boolean(falta) || descartada, on: { click: () => gerarPacoteMkt(ed) } });
          // LíderHub (referencia-ui/23): o botão desligado aponta o quadro que explica, em vez de repetir a pendência.
          if (falta && !b.title) b.title = c.pendencias.length || ed.conferidos.size < (MK().opcoes.conferencia_oab || []).length ? 'Resolva o que falta em “Pronto para gerar o pacote?” e na conferência da advogada.' : falta;
          return b; })());
    // O selo "Alterações não salvas" acompanha a digitação (LíderHub, item 125).
    return el('div', { slot: 'plan-editor', role: 'region', 'aria-label': `Campanha ${ed.m.nome}`, on: { input: () => { topo.querySelector('[data-slot="nao-salvo"]').hidden = !sujoEd(ed); } } }, topo, corpo, pe);
  }
  /** Erros que seguram o [Continuar] (o LíderHub não grava com erro no passo). */
  function errosDoPasso(ed, passo) {
    const m = ed.m; const L = MK().opcoes.limites; const e = {};
    if (passo === 1 && m.servico === 'outro' && !m.servico_outro.trim()) e.servico_outro = 'Escreva qual é o serviço.';
    if (passo === 3) {
      m.anuncios.forEach((a) => { if (!a.texto.trim()) e[`texto:${a.codigo}`] = 'Escreva o texto do anúncio.'; else if (a.texto.length > L.texto) e[`texto:${a.codigo}`] = `O texto do anúncio tem no máximo ${L.texto.toLocaleString('pt-BR')} caracteres.`; });
      if (!m.titulo.trim()) e.titulo = 'Escreva o título do anúncio.'; else if (m.titulo.length > L.titulo) e.titulo = `O título tem no máximo ${L.titulo} caracteres.`;
      const k = Object.keys(e).find((x) => x.startsWith('texto:')); if (k) ed.sel = m.anuncios.findIndex((a) => `texto:${a.codigo}` === k);
    }
    if (passo === 4) {
      if (!m.whatsapp.mensagem.trim()) e.mensagem = 'Escreva a mensagem pronta.'; else if (m.whatsapp.mensagem.length > L.mensagem) e.mensagem = `A mensagem pronta tem no máximo ${L.mensagem} caracteres.`;
      if (m.whatsapp.numero && !/^[+0-9 ()-]{8,40}$/.test(m.whatsapp.numero)) e.numero = 'Use só dígitos, espaço, +, ( ) e -.';
    }
    if (passo === 5) { if (m.verba_dia_centavos < L.verba_min_centavos) e.verba = 'A verba mínima é de R$ 1,00 por dia.'; else if (m.verba_dia_centavos > L.verba_max_centavos) e.verba = 'Acima de R$ 1.000,00 por dia, converse com a equipe antes.'; }
    return Object.keys(e).length ? e : null;
  }
  const erroCampo = (ed, k) => (ed.erros?.[k] ? el('p', { slot: 'erro-campo', id: `erro-${k.replace(/[^a-z0-9]/gi, '-')}`, role: 'alert', text: ed.erros[k] }) : null);
  function contadorMkt(n, max, recomendado) {
    return el('span', { slot: 'contador', 'data-estado': n > max ? 'urgente' : recomendado && n > recomendado ? 'pendente' : null, title: recomendado && n > recomendado && n <= max ? `Acima de ${recomendado}, o celular pode cortar.` : null }, `${n.toLocaleString('pt-BR')}/${max.toLocaleString('pt-BR')}`);
  }
  /** Grupo de cartões-rádio (LíderHub: role=radio num radiogroup; setas movem). */
  function cartoesRadio(rotulo, opcoes, valor, escolher, { colunas = 2, id = 'r' } = {}) {
    const g = el('div', { role: 'radiogroup', 'aria-label': rotulo, slot: 'plan-cards', style: `--colunas:${colunas}` },
      opcoes.map((o, i) => el('button', { type: 'button', role: 'radio', id: `${id}-${o.id}`, 'aria-checked': String(o.id === valor), tabindex: o.id === valor || (!opcoes.some((x) => x.id === valor) && i === 0) ? '0' : '-1', 'aria-disabled': o.desligado ? 'true' : null, title: o.title || null, slot: 'plan-card',
        on: { click: () => escolher(o), keydown: (e) => { const d = { ArrowDown: 1, ArrowRight: 1, ArrowUp: -1, ArrowLeft: -1 }[e.key]; if (!d) return; e.preventDefault(); const n = opcoes[(i + d + opcoes.length) % opcoes.length]; escolher(n, true); } } },
        o.icone ? el('span', { slot: 'plan-card-icone' }, icone(o.icone)) : null, el('span', {}, el('strong', { text: o.nome }), o.apoio ? el('span', { class: 'peq suave', text: o.apoio }) : null))));
    return g;
  }
  function passo1(ed) {
    const m = ed.m;
    const escolher = (s) => {
      if (s.id === m.servico) return;
      const antes = servicoMkt(m.servico); const depois = servicoMkt(s.id);
      // O padrão acompanha o tema; o que a pessoa escreveu fica (LíderHub: trocar o serviço troca o título).
      if (m.titulo === tituloPadraoMkt(m)) { m.servico = s.id; m.titulo = tituloPadraoMkt(m); } else m.servico = s.id;
      m.anuncios.forEach((a) => { if (!a.texto || a.texto === antes?.texto) a.texto = depois.texto || a.texto; });
      if (antes && JSON.stringify(m.publico) === JSON.stringify({ onde: 'brasil', ...antes.publico })) m.publico = { onde: 'brasil', ...depois.publico };
      const msgAntiga = mensagemPadraoMkt({ ...m, servico: antes?.id || m.servico }, m.anuncios[0].codigo);
      if (m.whatsapp.mensagem === msgAntiga) m.whatsapp.mensagem = mensagemPadraoMkt(m, m.anuncios[0].codigo);
      redesenharEd(`srv-${s.id}`);
    };
    const outro = m.servico === 'outro' ? el('label', { slot: 'plan-campo' }, 'Qual serviço?',
      el('input', { slot: 'input', value: m.servico_outro, maxlength: '60', placeholder: 'Ex.: Revisão da vida toda', ...ariaErro(ed, 'servico_outro'), on: { input: (e) => { m.servico_outro = e.target.value; if (m.titulo.startsWith('Dúvidas sobre')) m.titulo = tituloPadraoMkt(m); atualizarPrevia(ed); } } }), erroCampo(ed, 'servico_outro')) : null;
    return [cartoesRadio('Tema', MK().opcoes.servicos.map((s) => ({ id: s.id, nome: s.nome, apoio: s.apoio, icone: ICONES_TEMAS.includes(s.icone) ? s.icone : 'target', title: s.apoio })), m.servico, (s, foco) => { escolher(s); if (foco) document.getElementById(`srv-${s.id}`)?.focus(); }, { id: 'srv' }), outro,
      el('p', { slot: 'plan-nota', class: 'peq suave' }, icone('shield-check'), 'O texto que vem com o tema explica o direito, sem oferecer o serviço: o Provimento 205/2021 da OAB só permite impulsionar em rede social o que não seja oferta de serviço jurídico.')];
  }
  function passo2(ed) {
    const p = ed.m.publico; const padrao = servicoMkt(ed.m.servico)?.publico;
    const aviso = ed.cidades ? el('div', { slot: 'callout' }, icone('map-pin'), el('div', {}, el('strong', { text: 'Cidades e estados pedem a conta do Meta' }), el('div', { class: 'peq', text: 'A lista de cidades vem do Meta, e só a conta de publicação acessa. Por enquanto, o anúncio vai para o Brasil inteiro.' }))) : null;
    const faixas = [[18, 65, 'Todas'], [18, 35, '18 a 35'], [25, 45, '25 a 45'], [35, 55, '35 a 55'], [65, 65, '65 ou mais']];
    const faixaAtual = faixas.find(([a, b]) => a === p.idade_min && b === p.idade_max);
    const outra = ed.idadeOutra || !faixaAtual;
    const numero = (k, rot) => el('input', { slot: 'input', type: 'number', min: '18', max: '65', value: String(p[k]), 'aria-label': rot, style: 'width:72px',
      on: { change: (e) => { let v = Math.round(Number(e.target.value) || 18); v = Math.min(65, Math.max(18, v)); p[k] = v; if (p.idade_min > p.idade_max) { if (k === 'idade_min') p.idade_max = p.idade_min; else p.idade_min = p.idade_max; } redesenharEd(e.target.id); } } });
    const foge = padrao && (p.sexo !== padrao.sexo || p.idade_min !== padrao.idade_min || p.idade_max !== padrao.idade_max);
    return [
      el('h2', { slot: 'plan-subtitulo', text: 'Onde o anúncio aparece?' }),
      cartoesRadio('Onde', [{ id: 'brasil', nome: 'Brasil inteiro', apoio: 'Para quem atende de qualquer lugar', icone: 'globe' }, { id: 'cidades', nome: 'Cidades ou estados', apoio: 'Pede a conta do Meta (na conta de publicação)', icone: 'map-pin', desligado: true }],
        'brasil', (o) => { if (o.id === 'cidades') { ed.cidades = true; redesenharEd('onde-cidades'); } else { ed.cidades = false; redesenharEd('onde-brasil'); } }, { id: 'onde' }), aviso,
      el('h2', { slot: 'plan-subtitulo', text: 'Quem vê o anúncio?' }),
      el('div', { slot: 'plan-linha' }, el('span', { slot: 'plan-rotulo', text: 'Para quem' }), el('div', { role: 'radiogroup', 'aria-label': 'Para quem', slot: 'segmentos' },
        [['todos', 'Todos', 'users'], ['mulheres', 'Mulheres', null], ['homens', 'Homens', null]].map(([v, t, ic]) => el('button', { type: 'button', role: 'radio', id: `sexo-${v}`, 'aria-checked': String(p.sexo === v), on: { click: () => { p.sexo = v; redesenharEd(`sexo-${v}`); } } }, ic ? icone(ic) : null, t)))),
      el('div', { slot: 'plan-linha' }, el('span', { slot: 'plan-rotulo', text: 'Idade' }), el('div', { role: 'radiogroup', 'aria-label': 'Idade', slot: 'segmentos' },
        faixas.map(([a, b, t]) => el('button', { type: 'button', role: 'radio', id: `idade-${a}-${b}`, 'aria-checked': String(!outra && faixaAtual?.[2] === t), on: { click: () => { p.idade_min = a; p.idade_max = b; ed.idadeOutra = false; redesenharEd(`idade-${a}-${b}`); } } }, t)),
        el('button', { type: 'button', role: 'radio', id: 'idade-outra', 'aria-checked': String(Boolean(outra)), on: { click: () => { ed.idadeOutra = true; redesenharEd('idade-min'); } } }, 'Outra'))),
      outra ? el('div', { slot: 'plan-linha' }, el('span', { slot: 'plan-rotulo' }), el('span', { class: 'linha' }, 'Entre ', Object.assign(numero('idade_min', 'Idade mínima'), { id: 'idade-min' }), ' e ', Object.assign(numero('idade_max', 'Idade máxima'), { id: 'idade-max' }), ' anos')) : null,
      el('p', { class: 'peq suave', text: `Resumo: Brasil inteiro, ${p.sexo === 'todos' ? 'todas as pessoas' : p.sexo}, ${p.idade_max === 65 && p.idade_min === 65 ? '65 anos ou mais' : `${p.idade_min} a ${p.idade_max}${p.idade_max === 65 ? ' ou mais' : ''} anos`}.` }),
      foge ? el('button', { type: 'button', slot: 'link', on: { click: () => { ed.m.publico = { onde: 'brasil', ...padrao }; ed.idadeOutra = false; redesenharEd(); } } }, icone('rotate-ccw'), `Usar o público padrão de ${nomeDoTema(ed.m)}`) : null,
    ];
  }
  /** Envio da mídia de um anúncio: o arquivo vai inteiro ao servidor, que confere de novo (tipo pelo conteúdo, tamanho, versão). */
  async function enviarMidia(ed, indice, arquivo) {
    const L = MK().opcoes.limites;
    const tipo = { 'image/jpeg': 'imagem', 'image/png': 'imagem', 'video/mp4': 'video', 'video/quicktime': 'video' }[arquivo.type];
    ed.erros = {};
    if (!tipo) { ed.erros.midia = 'Use imagem JPG ou PNG, ou vídeo MP4 ou MOV.'; return redesenharEd(); }
    const max = tipo === 'video' ? L.video_bytes : L.imagem_bytes;
    if (arquivo.size > max) { ed.erros.midia = `${tipo === 'video' ? 'O vídeo' : 'A imagem'} tem no máximo ${max / 1024 / 1024} MB.`; return redesenharEd(); }
    const a = ed.c.anuncios[indice];
    if (!MODO_API) { avisar('Protótipo: nada foi gravado. Na fase 2, isto roda:', `adv marketing midia ${ed.id} --versao ${ed.c.versao} --anuncio ${a.codigo} --arquivo "${arquivo.name}"`); return; }
    if (!(await salvarEd(ed))) return redesenharEd();
    const codigo = ed.c.anuncios[indice].codigo;
    ed.enviando = indice; redesenharEd();
    try {
      const r = await fetch(`/api/marketing/midia?campanha=${encodeURIComponent(ed.id)}&anuncio=${encodeURIComponent(codigo)}&versao=${ed.c.versao}`, { method: 'POST', credentials: 'same-origin', headers: { 'Content-Type': arquivo.type, 'X-CSRF': SESSAO?.csrf || '' }, body: arquivo });
      const j = await r.json().catch(() => ({}));
      if (!r.ok) ed.erros.midia = j.message || 'Não consegui gravar a mídia.';
      else { trocarCampanha(ed, j.resultado); avisar('Mídia gravada no anúncio.'); }
    } catch { ed.erros.midia = 'Sem conexão com o servidor. Confira a internet e tente de novo.'; }
    ed.enviando = null; redesenharEd();
  }
  async function mudarAnunciosMkt(ed, { adicionar, remover, depois }) {
    if (!MODO_API) {
      avisar('Protótipo: nada foi gravado. Na fase 2, isto roda:', `adv marketing anuncio ${ed.id} --versao ${ed.c.versao} ${adicionar ? '--adicionar' : `--remover ${remover}`}`);
      const c = structuredClone(ed.c);
      if (adicionar) c.anuncios.push({ codigo: `ADS.${String(c.anuncios.length + 1).padStart(3, '0')}.IMG.${servicoMkt(c.servico).codigo}`, texto: ed.m.anuncios[0]?.texto || '', midia: null });
      else c.anuncios = c.anuncios.filter((a) => a.codigo !== remover);
      c.versao += 1; trocarCampanha(ed, c); ed.sel = adicionar ? c.anuncios.length - 1 : 0; redesenharEd(); return;
    }
    if (!(await salvarEd(ed))) return redesenharEd();
    try { const r = await acaoMkt({ acao: 'marketing_anuncio', campanha: ed.id, versao: ed.c.versao, ...(remover ? { remover } : {}) }); trocarCampanha(ed, r.resultado); ed.sel = adicionar ? r.resultado.anuncios.length - 1 : 0; avisar(r.mensagem); redesenharEd(); if (depois) depois(); } catch { redesenharEd(); }
  }
  function tirarAnuncio(ed, a) {
    const n = nAnuncio(a.codigo);
    const d = el('dialog', { slot: 'dialog', 'data-estreito': true, role: 'alertdialog', 'aria-labelledby': 'dlg-t' }, el('form', { method: 'dialog' },
      el('div', { slot: 'dialog-corpo' }, el('h2', { id: 'dlg-t', text: `Tirar o anúncio ${n}?` }), el('p', { class: 'suave', text: `O texto e ${a.midia ? 'a mídia' : 'o que mais tiver'} deste anúncio saem da campanha. Os outros anúncios são renumerados.` })),
      el('div', { slot: 'dialog-pe' }, el('button', { slot: 'button', 'data-variante': 'contorno', type: 'submit', value: 'nao' }, 'Cancelar'), el('button', { slot: 'button', 'data-variante': 'perigo', type: 'submit', value: 'ok' }, 'Tirar o anúncio'))));
    d.addEventListener('close', () => { const v = d.returnValue; d.remove(); if (v === 'ok') mudarAnunciosMkt(ed, { remover: a.codigo }); });
    document.body.append(d); abrirPergunta(d, 'nao');
  }
  async function tirarMidiaMkt(ed, a) {
    if (!MODO_API) { avisar('Protótipo: nada foi gravado. Na fase 2, isto roda:', `adv marketing midia ${ed.id} --versao ${ed.c.versao} --anuncio ${a.codigo} --tirar`); return; }
    if (!(await salvarEd(ed))) return redesenharEd();
    try { const r = await acaoMkt({ acao: 'marketing_midia_tirar', campanha: ed.id, versao: ed.c.versao, anuncio: a.codigo }); trocarCampanha(ed, r.resultado); avisar(r.mensagem); } catch { /* aviso já mostrado */ }
    redesenharEd();
  }
  function escolherArquivo(cb) { const i = el('input', { type: 'file', accept: ACEITA_MIDIA, hidden: true, on: { change: () => { if (i.files[0]) cb(i.files[0]); i.remove(); } } }); document.body.append(i); i.click(); setTimeout(() => i.remove(), 60_000); }
  function miniaturaMidia(ed, a, tamanho) {
    if (!a?.midia) return null;
    if (!MODO_API) return el('span', { slot: 'midia-ficticia', style: `--t:${tamanho}px`, title: a.midia.arquivo }, icone(a.midia.tipo === 'video' ? 'video' : 'image'), el('span', { class: 'peq', text: 'imagem fictícia' }));
    return a.midia.tipo === 'video' ? el('video', { src: urlMidia(ed.id, a), muted: true, playsInline: true, preload: 'metadata', 'aria-label': `Vídeo do anúncio ${nAnuncio(a.codigo)}` })
      : el('img', { src: urlMidia(ed.id, a), alt: `Imagem do anúncio ${nAnuncio(a.codigo)}` });
  }
  /** Termos que pedem atenção (Provimento 205/2021): o mesmo teste do adv, para avisar enquanto a pessoa escreve. */
  function alertasAoVivo(texto) {
    const tira = (t) => String(t || '').toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '');
    let t = tira(texto); const achados = [];
    for (const x of MK().opcoes.termos_da_lei || []) t = t.split(tira(x)).join(' ');
    for (const g of MK().opcoes.alertas_oab || []) for (const termo of g.termos || []) {
      const x = tira(termo).replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
      if (new RegExp(`(^|[^a-z0-9])${x}($|[^a-z0-9])`).test(t) && !achados.some((a) => a.termo === termo)) achados.push({ ...g, termo });
    }
    return achados;
  }
  const listaAlertas = (achados) => (achados.length ? el('ul', { slot: 'alertas-oab', role: 'status' }, achados.map((a) => el('li', {}, icone('triangle-exclamation-point'), el('span', {}, el('strong', { text: `“${a.termo}”` }), `${a.onde ? ` no ${a.onde}` : ''}: ${a.motivo} (Provimento 205/2021, ${a.regra}).`)))) : null);
  // ---------- Equipe do EMA na campanha (lote 2) ----------
  function equipeMkt(ed) {
    if (!MODO_API) return (ed.equipe ||= structuredClone(D.marketing?.equipe?.[ed.id] || { execucoes: [], entregas: { texto: null, pecas: [], auditoria: null } }));
    if (!ed.equipe && !ed.lendoEquipe) carregarEquipe(ed);
    return ed.equipe || null;
  }
  async function carregarEquipe(ed) {
    ed.lendoEquipe = true;
    try { const r = await api(`/api/marketing/equipe?campanha=${encodeURIComponent(ed.id)}`); ed.equipe = r; if (r.executor) EXECUTOR = r.executor; }
    catch (e) { ed.equipe = { execucoes: [], entregas: null, erro: e.message }; } finally { ed.lendoEquipe = false; }
    atualizarEquipe(ed);
    clearTimeout(ed.timerEquipe);
    if ((ed.equipe.execucoes || []).some((x) => !FIM_EXECUCAO.includes(x.estado))) ed.timerEquipe = setTimeout(() => { if (MK().ed === ed) carregarEquipe(ed); }, 4000);
  }
  /** Bloco que se redesenha sozinho quando a equipe muda (fica registrado enquanto estiver na tela). */
  function blocoEquipe(ed, desenhar) {
    const caixa = el('div', { slot: 'equipe' }, desenhar());
    (ed.blocos ||= []).push({ caixa, desenhar });
    return caixa;
  }
  function botaoEquipe(ed, tarefa, anuncio = '') {
    const t = (MK().opcoes.tarefas_equipe || []).find((x) => x.id === tarefa);
    const x = ultimaDaTarefa(ed, tarefa, anuncio);
    const rodando = x && !FIM_EXECUCAO.includes(x.estado);
    const motivo = !MODO_API ? '' : !EXECUTOR?.ligado ? 'A equipe de IA está desligada: o painel foi ligado sem ela. Quem cuida do computador do escritório liga de novo com a equipe de IA.'
      : SESSAO?.papel !== 'advogada' ? 'Só a advogada chama a equipe do EMA.' : rodando ? 'A equipe já está fazendo isto.' : '';
    return botao(rodando ? 'A equipe está trabalhando…' : t.nome, { variante: 'contorno', icone: rodando ? 'rotate-ccw' : ICONE_TAREFA[tarefa], advogada: true, motivo, disabled: Boolean(motivo),
      on: { click: () => pedirAoEma(ed, tarefa, anuncio) } });
  }
  /** Situação do último pedido desta tarefa (rodando, erro, concluído com o custo). */
  function situacaoEquipe(ed, tarefa, anuncio = '') {
    const x = ultimaDaTarefa(ed, tarefa, anuncio);
    if (!x) return null;
    if (!FIM_EXECUCAO.includes(x.estado)) return el('p', { class: 'peq suave', role: 'status' }, icone('rotate-ccw'), x.estado === 'na_fila' ? ' Na fila do executor.' : ` Rodando desde ${String(x.inicio || x.criada_em).slice(11, 16)}. A tela atualiza sozinha.`);
    if (x.estado === 'concluida') return el('p', { class: 'peq suave', text: `Última vez: ${dataBR(x.criada_em)}, por ${semFict(x.por)}${x.custo_usd != null ? ` · US$ ${x.custo_usd.toFixed(2)}` : ''}.` });
    return el('p', { class: 'peq', 'data-estado': 'urgente', text: x.estado === 'erro' ? `Não terminou: ${x.erro || 'erro no Claude CLI.'}` : `Pedido ${x.estado === 'cancelada' ? 'cancelado' : 'interrompido'}.` });
  }
  async function pedirAoEma(ed, tarefa, anuncio = '') {
    const t = (MK().opcoes.tarefas_equipe || []).find((x) => x.id === tarefa);
    if (!MODO_API) {
      avisar('Protótipo: nada roda. No servidor ligado com --executor, a advogada chama a equipe e isto acontece no computador do escritório:',
        `claude -p "$(adv marketing equipe ${ed.id} --pedido ${tarefa}${anuncio ? ` --anuncio ${anuncio}` : ''})" --agent ema:${t.agente} --permission-mode dontAsk --max-budget-usd 5`);
      return;
    }
    if (sujoEd(ed) && !(await salvarEd(ed))) return;
    try {
      const r = await api('/api/marketing/equipe', { method: 'POST', headers: { 'Content-Type': 'application/json', 'X-CSRF': SESSAO?.csrf || '' }, body: JSON.stringify({ campanha: ed.id, tarefa, anuncio }) });
      (ed.equipe ||= { execucoes: [], entregas: null }).execucoes.unshift(r.execucao);
      avisar(`${t.nome}: pedido feito. A equipe grava em equipe/ da campanha; nada entra na campanha sem você escolher.`);
      carregarEquipe(ed);
    } catch (e) { avisar(`Não chamou a equipe: ${e.message}`, null, null, true); }
  }
  const antiga = (x) => (x && !x.atual ? el('p', { class: 'peq', 'data-estado': 'pendente' }, icone('clock'), ' Feito antes da última mudança da campanha.') : null);
  /** Passo 3: opções de texto da equipe para o anúncio aberto, com [Usar este texto]. */
  function sugestoesTexto(ed, i) {
    const eq = equipeMkt(ed);
    const a = ed.c.anuncios[i];
    const tx = eq?.entregas?.texto;
    const opcoes = (tx?.opcoes || []).filter((o) => !o.anuncio || o.anuncio === a.codigo);
    const usar = (o) => {
      ed.m.anuncios[i].texto = o.texto; if (o.titulo) ed.m.titulo = o.titulo;
      redesenharEd(`texto-${i}`);
      avisar(`Texto da equipe posto no anúncio ${nAnuncio(a.codigo)}. Confira e clique em Continuar para salvar.`);
    };
    return [
      el('div', { slot: 'equipe-cab' }, icone('users'), el('strong', { text: 'Sugestões da equipe' }), el('span', { class: 'espaco' }), botaoEquipe(ed, 'texto')),
      eq ? situacaoEquipe(ed, 'texto') : el('p', { class: 'peq suave', text: 'Lendo o que a equipe entregou…' }),
      tx?.erro ? el('p', { class: 'peq', 'data-estado': 'urgente', text: `A entrega da equipe não abriu (${tx.erro}).` }) : null,
      opcoes.length ? antiga(tx) : null,
      opcoes.length ? el('ul', { slot: 'equipe-opcoes' }, opcoes.map((o) => el('li', {},
        o.titulo ? el('strong', { text: o.titulo }) : null, el('p', { slot: 'equipe-texto', text: o.texto }),
        o.hipotese ? el('span', { class: 'peq suave', text: o.hipotese }) : null,
        o.fora_do_limite ? el('span', { class: 'peq', 'data-estado': 'pendente', text: 'Passa do limite do Meta: corte antes de salvar.' }) : null,
        listaAlertas(o.alertas || []),
        botao('Usar este texto', { variante: 'contorno', icone: 'check', on: { click: () => usar(o) } }))))
        : eq && !tx ? el('p', { class: 'peq suave', text: 'O copywriter do EMA escreve opções de texto e título para cada anúncio, já na regra da publicidade da advocacia. Você escolhe o que usar.' }) : null,
    ];
  }
  /** Passo 3: a peça do anúncio (especificação e prompt) pelo diretor de arte do EMA. */
  function pecaDaEquipe(ed, a) {
    const eq = equipeMkt(ed);
    const p = (eq?.entregas?.pecas || []).find((x) => x.anuncio === a.codigo);
    return [
      el('div', { slot: 'equipe-cab' }, icone('image'), el('strong', { text: 'Peça da equipe' }), el('span', { class: 'espaco' }), botaoEquipe(ed, 'peca', a.codigo)),
      eq ? situacaoEquipe(ed, 'peca', a.codigo) : null,
      p?.erro ? el('p', { class: 'peq', 'data-estado': 'urgente', text: `A peça não abriu (${p.erro}).` }) : null,
      p && !p.erro ? [antiga(p),
        p.conceito ? el('p', { class: 'peq', text: p.conceito }) : null,
        p.texto_na_arte ? el('p', { class: 'peq' }, el('span', { class: 'suave', text: 'Texto na arte: ' }), el('strong', { text: p.texto_na_arte })) : null,
        p.faltam.length ? el('div', { class: 'peq' }, el('span', { class: 'suave', text: 'Falta: ' }), p.faltam.join('; ')) : null,
        p.cuidados.length ? el('div', { class: 'peq' }, el('span', { class: 'suave', text: 'Cuidados: ' }), p.cuidados.join('; ')) : null,
        p.prompt ? el('div', { slot: 'equipe-prompt' }, el('code', { text: p.prompt }), botao('Copiar o prompt', { variante: 'fantasma', icone: 'copy', on: { click: () => copiar(p.prompt, 'Prompt da peça copiado.') } })) : null,
        geradorMkt(ed, a, p)]
        : eq && !p ? el('p', { class: 'peq suave', text: 'O diretor de arte do EMA descreve a imagem (conceito, texto na arte, cuidados) e escreve o prompt para um gerador de imagem.' }) : null,
    ].flat();
  }
  /** Gerar a imagem do anúncio por IA (lote 3, pago): botão, situação e a nota do gasto. */
  function geradorMkt(ed, a, p) {
    const G = MK().opcoes.geracao;
    if (!G || !p.prompt || a.midia?.tipo === 'video') return null;
    const usdG = (v) => `US$ ${Number(v).toFixed(2).replace('.', ',')}`;
    if (ed.gerando === a.codigo) return el('p', { class: 'peq', role: 'status' }, icone('rotate-ccw'), ' Gerando a imagem… costuma levar menos de 1 minuto.');
    return el('div', { slot: 'equipe-gerar' },
      botao(`Gerar a imagem (${usdG(G.preco_usd)})`, { variante: 'primario', icone: 'sparkles', escrita: true, advogada: true, disabled: Boolean(ed.gerando), on: { click: () => gerarImagemMkt(ed, a) } }),
      el('span', { class: 'peq suave', text: `Pago: ${G.modelo} (${G.provedor}), 1 imagem 4:5. Só a advogada, com confirmação; teto de ${usdG(G.teto_mes_usd)} por mês. Ou gere fora e envie a imagem.` }));
  }
  async function gerarImagemMkt(ed, a) {
    const usdG = (v) => `US$ ${Number(v).toFixed(2).replace('.', ',')}`;
    if (!MODO_API) { avisar('Protótipo: nada é gerado nem cobrado. No servidor, a advogada vê o preço, confirma e isto roda:', `adv marketing gerar ${ed.id} --anuncio ${a.codigo} --versao ${ed.c.versao} --confirmar`); return; }
    if (sujoEd(ed) && !(await salvarEd(ed))) return;
    let est;
    try { est = await api(`/api/marketing/geracao?campanha=${encodeURIComponent(ed.id)}&anuncio=${encodeURIComponent(a.codigo)}`); }
    catch (e) { avisar(`Não consegui ver o preço: ${e.message}`, null, null, true); return; }
    if (!est.pode) { avisar(est.motivo, null, null, true); return; }
    const d = el('dialog', { slot: 'dialog', 'data-estreito': true, role: 'alertdialog', 'aria-labelledby': 'dlg-g' }, el('form', { method: 'dialog' },
      el('div', { slot: 'dialog-corpo' }, el('h2', { id: 'dlg-g', text: 'Gerar a imagem por IA?' }),
        el('p', { text: `1 imagem 4:5 pelo ${est.modelo} (${est.provedor}): ${usdG(est.preco_usd)}. A cobrança vale mesmo que a imagem não seja usada.` }),
        el('p', { class: 'peq suave', text: `Gasto do mês com geração: ${usdG(est.gasto_mes_usd)} de ${usdG(est.teto_mes_usd)}.` }),
        a.midia ? el('p', { class: 'peq', 'data-estado': 'pendente', text: `A imagem atual do anúncio ${nAnuncio(a.codigo)} será trocada pela gerada (a gerada também fica guardada na pasta da campanha).` }) : null,
        est.peca_atual ? null : el('p', { class: 'peq', 'data-estado': 'pendente', text: 'A peça da equipe é de antes da última mudança da campanha.' }),
        el('details', {}, el('summary', { text: 'Ver o prompt' }), el('pre', { slot: 'equipe-relatorio', text: est.prompt }))),
      el('div', { slot: 'dialog-pe' },
        el('button', { slot: 'button', 'data-variante': 'contorno', type: 'submit', value: 'nao' }, 'Cancelar'),
        el('button', { slot: 'button', 'data-variante': 'primario', type: 'submit', value: 'sim' }, `Gerar (${usdG(est.preco_usd)})`))));
    d.addEventListener('close', async () => {
      const v = d.returnValue; d.remove();
      if (v !== 'sim') return;
      ed.gerando = a.codigo; atualizarEquipe(ed);
      try { const r = await acaoMkt({ acao: 'marketing_gerar', campanha: ed.id, versao: ed.c.versao, anuncio: a.codigo, confirmar: true }); trocarCampanha(ed, r.resultado); avisar(r.mensagem); }
      catch { /* aviso já mostrado */ } finally { ed.gerando = null; redesenharEd(); }
    });
    document.body.append(d); abrirPergunta(d, 'nao');
  }
  /** Passo 6: a auditoria do EMA (políticas do Meta e publicidade da OAB). Informa; quem confere é a advogada. */
  function auditoriaDaEquipe(ed) {
    const eq = equipeMkt(ed);
    const au = eq?.entregas?.auditoria;
    const veredito = au?.veredito;
    const seloVeredito = !veredito ? null : veredito === 'APROVADO' ? selo('Aprovado', 'assinado', 'circle-check') : selo('Reprovado', 'urgente', 'triangle-exclamation-point');
    return [
      el('div', { slot: 'equipe-cab' }, icone('shield-check'), el('strong', { text: 'Auditoria da equipe' }),
        seloVeredito,
        el('span', { class: 'espaco' }), botaoEquipe(ed, 'auditoria')),
      el('p', { class: 'peq suave', text: 'O auditor do EMA lê o texto, o título, a conversa e as peças pelas políticas do Meta e pela publicidade da OAB. Ele informa; a conferência continua da advogada.' }),
      eq ? situacaoEquipe(ed, 'auditoria') : null,
      au?.erro ? el('p', { class: 'peq', 'data-estado': 'urgente', text: `A auditoria não abriu (${au.erro}).` }) : null,
      au && !au.erro ? [antiga(au), el('details', {}, el('summary', { text: veredito ? 'Ver o relatório' : 'Ver o relatório (sem veredito na última linha)' }), el('pre', { slot: 'equipe-relatorio', text: au.texto }))] : null,
    ].flat();
  }
  function passo3(ed) {
    const m = ed.m; const L = MK().opcoes.limites;
    const i = Math.min(ed.sel, ed.c.anuncios.length - 1);
    const a = ed.c.anuncios[i]; const am = m.anuncios[i]; const n = nAnuncio(a.codigo); const varios = ed.c.anuncios.length > 1;
    const chips = el('div', { slot: 'plan-anuncios', role: 'radiogroup', 'aria-label': 'Anúncios' },
      ed.c.anuncios.map((x, k) => el('button', { type: 'button', role: 'radio', id: `anuncio-${k}`, 'aria-checked': String(k === i), title: x.codigo, slot: 'plan-anuncio-chip',
        on: { click: () => { ed.sel = k; redesenharEd(`anuncio-${k}`); } } }, x.midia ? miniaturaMidia(ed, x, 28) : el('span', { slot: 'chip-sem-midia' }, icone('image')), `Anúncio ${nAnuncio(x.codigo)}`)),
      ed.c.anuncios.length < L.anuncios ? el('button', { type: 'button', slot: 'plan-anuncio-novo', on: { click: () => (MODO_API ? escolherArquivo((f) => mudarAnunciosMkt(ed, { adicionar: true, depois: () => enviarMidia(MK().ed, MK().ed.c.anuncios.length - 1, f) })) : mudarAnunciosMkt(ed, { adicionar: true })) } }, icone('plus'), 'Adicionar anúncio') : null);
    const enviando = ed.enviando === i;
    const caixa = a.midia
      ? el('div', { slot: 'midia-box', 'data-com': true }, miniaturaMidia(ed, a, 167), a.midia.origem === 'gerada' ? selo('Gerada por IA', 'novo', 'sparkles') : null,
        el('div', { slot: 'midia-acoes' }, botao('Trocar', { variante: 'contorno', escrita: true, on: { click: () => escolherArquivo((f) => enviarMidia(ed, i, f)) } }),
          botao(`Tirar a mídia do anúncio ${n}`, { variante: 'contorno', soIcone: true, icone: 'x', escrita: true, on: { click: () => tirarMidiaMkt(ed, a) } })))
      : el('label', { slot: 'midia-box', 'data-enviando': enviando || null, on: { dragover: (e) => { e.preventDefault(); e.currentTarget.dataset.arrastando = ''; }, dragleave: (e) => { delete e.currentTarget.dataset.arrastando; }, drop: (e) => { e.preventDefault(); const f = e.dataTransfer.files[0]; if (f) enviarMidia(ed, i, f); } } },
        el('input', { type: 'file', accept: ACEITA_MIDIA, class: 'sr', disabled: enviando || (MODO_API && E.gravando), on: { change: (e) => { if (e.target.files[0]) enviarMidia(ed, i, e.target.files[0]); } } }),
        el('span', { slot: 'midia-box-icone' }, icone(enviando ? 'rotate-ccw' : 'upload')), el('strong', { text: enviando ? 'Enviando…' : 'Enviar imagem ou vídeo' }), el('span', { class: 'peq suave', text: 'ou arraste aqui' }),
        el('span', { slot: 'midia-box-selos' }, selo(`Imagem até ${L.imagem_bytes / 1048576} MB`), selo(`Vídeo até ${L.video_bytes / 1048576} MB`)));
    const contTexto = el('span', { slot: 'contador-vivo' }, contadorMkt(am.texto.length, L.texto));
    const contTitulo = el('span', { slot: 'contador-vivo' }, contadorMkt(m.titulo.length, L.titulo, L.titulo_recomendado));
    const alertas = el('div', { slot: 'alertas-vivo' }, listaAlertas(alertasAoVivo(`${am.texto}\n${m.titulo}`)));
    const viver = () => { alertas.replaceChildren(...[listaAlertas(alertasAoVivo(`${am.texto}\n${m.titulo}`))].filter(Boolean)); atualizarPrevia(ed); };
    return [
      chips, varios ? el('p', { class: 'peq suave', text: 'Cada anúncio tem imagem e texto próprios. O Meta mostra mais o que trouxer mais conversas.' }) : null,
      el('div', { slot: 'plan-creatives-step' },
        el('div', {}, el('div', { slot: 'plan-rotulo', text: varios ? `Imagem ou vídeo do anúncio ${n}` : 'Qual imagem ou vídeo?' }), caixa, erroCampo(ed, 'midia')),
        el('div', { slot: 'plan-campos' },
          el('div', { slot: 'plan-rotulo', text: varios ? `O que o anúncio ${n} diz?` : 'O que o anúncio diz?' }),
          // LíderHub (referencia-ui/23): o contador fica dentro do campo, no canto de baixo à direita.
          el('label', { slot: 'plan-campo' }, el('span', { slot: 'plan-campo-cab' }, 'Texto principal'),
            el('span', { slot: 'campo-contado' }, el('textarea', { slot: 'textarea', rows: '7', id: `texto-${i}`, ...ariaErro(ed, `texto:${am.codigo}`), on: { input: (e) => { am.texto = e.target.value; contTexto.replaceChildren(contadorMkt(am.texto.length, L.texto)); viver(); } } }, am.texto), contTexto),
            erroCampo(ed, `texto:${am.codigo}`)),
          el('label', { slot: 'plan-campo' }, el('span', { slot: 'plan-campo-cab' }, 'Título do anúncio'),
            el('span', { slot: 'campo-contado', 'data-linha': '' }, el('input', { slot: 'input', value: m.titulo, id: 'titulo', ...ariaErro(ed, 'titulo'), on: { input: (e) => { m.titulo = e.target.value; contTitulo.replaceChildren(contadorMkt(m.titulo.length, L.titulo, L.titulo_recomendado)); viver(); } } }), contTitulo),
            el('span', { class: 'peq suave', text: `Aparece em negrito, embaixo da imagem. Vale para todos os anúncios. Até ${L.titulo_recomendado} caracteres cabe inteiro no celular.` }), erroCampo(ed, 'titulo')),
          alertas,
          varios ? el('button', { type: 'button', slot: 'link', 'data-perigo': true, on: { click: () => tirarAnuncio(ed, a) } }, icone('trash'), `Tirar o anúncio ${n}`) : null)),
      blocoEquipe(ed, () => sugestoesTexto(ed, i)),
      blocoEquipe(ed, () => pecaDaEquipe(ed, a)),
    ];
  }
  function passo4(ed) {
    const w = ed.m.whatsapp; const L = MK().opcoes.limites;
    const cont = el('span', { slot: 'contador-vivo' }, contadorMkt(w.mensagem.length, L.mensagem));
    const contSaud = el('span', { slot: 'contador-vivo' }, contadorMkt((w.saudacao || '').length, L.saudacao));
    return [
      el('label', { slot: 'plan-campo' }, 'Número do WhatsApp',
        el('input', { slot: 'input', type: 'tel', value: w.numero, placeholder: '+55 11 90000-0000', maxlength: '40', autocomplete: 'off', ...ariaErro(ed, 'numero'), on: { input: (e) => { w.numero = e.target.value; } } }),
        el('span', { class: 'peq suave', text: 'O número que recebe as conversas. A conta de publicação confere se ele é o conectado ao Meta antes de publicar.' }), erroCampo(ed, 'numero')),
      el('div', { slot: 'plan-chat-preview' },
        el('p', { class: 'peq suave', text: 'A conversa começa assim. Escreva nos balões para mudar.' }),
        el('div', { slot: 'chat-lado', 'data-lado': 'pessoa' }, el('span', { class: 'peq suave', text: 'A pessoa manda (já vem escrito)' }),
          el('textarea', { slot: 'balao', rows: '2', 'aria-label': 'Mensagem pronta', ...ariaErro(ed, 'mensagem'), on: { input: (e) => { w.mensagem = e.target.value; cont.replaceChildren(contadorMkt(w.mensagem.length, L.mensagem)); atualizarPrevia(ed); }, keydown: (e) => { if (e.key === 'Enter') { e.preventDefault(); e.target.blur(); } } } }, w.mensagem),
          cont, erroCampo(ed, 'mensagem')),
        el('div', { slot: 'chat-lado', 'data-lado': 'escritorio' }, el('span', { class: 'peq suave', text: 'O escritório responde na hora' }),
          el('textarea', { slot: 'balao', rows: '3', maxlength: String(L.saudacao), 'aria-label': 'Resposta automática do escritório', on: { input: (e) => { w.saudacao = e.target.value; contSaud.replaceChildren(contadorMkt(w.saudacao.length, L.saudacao)); atualizarPrevia(ed); } } }, w.saudacao), contSaud)),
      el('p', { slot: 'plan-nota', class: 'peq suave' }, icone('info'), 'O código no fim da mensagem (ADS.001) diz de qual anúncio a conversa veio: o atendimento mostra a origem.'),
    ];
  }
  function passo5(ed) {
    const m = ed.m; const prontas = MK().opcoes.verbas_prontas;
    const outro = ed.verbaOutra || !prontas.includes(m.verba_dia_centavos);
    const campo = outro ? el('label', { slot: 'plan-campo', style: 'max-width:280px' }, 'Quanto por dia?',
      el('span', { slot: 'campo-reais' }, 'R$', el('input', { slot: 'input', id: 'verba-outra', inputMode: 'numeric', value: (m.verba_dia_centavos / 100).toLocaleString('pt-BR', { minimumFractionDigits: 2 }), ...ariaErro(ed, 'verba'),
        on: { input: (e) => { const d = e.target.value.replace(/\D/g, '').slice(0, 9); m.verba_dia_centavos = Number(d || 0); e.target.value = (m.verba_dia_centavos / 100).toLocaleString('pt-BR', { minimumFractionDigits: 2 }); mes.textContent = `${reaisC(m.verba_dia_centavos * 30)} por mês`; } } })),
      erroCampo(ed, 'verba')) : null;
    const mes = el('span', { class: 'peq suave', text: `${reaisC(m.verba_dia_centavos * 30)} por mês` });
    return [
      cartoesRadio('Verba por dia', [...prontas.map((v) => ({ id: String(v), nome: reaisC(v), apoio: `${reaisC(v * 30)} por mês` })), { id: 'outro', nome: 'Outro valor', apoio: 'Você digita' }],
        outro ? 'outro' : String(m.verba_dia_centavos), (o) => { if (o.id === 'outro') { ed.verbaOutra = true; redesenharEd('verba-outra'); } else { ed.verbaOutra = false; m.verba_dia_centavos = Number(o.id); redesenharEd(`verba-${o.id}`); } }, { colunas: 4, id: 'verba' }),
      campo, outro ? mes : null,
      // LíderHub (referencia-ui/23): o número grande, o mesmo número em outra escala e de onde ele vem.
      el('div', { slot: 'plan-budget-outlook' }, el('span', { slot: 'outlook-icone' }, icone('banknote')),
        el('div', {}, el('span', { class: 'peq suave', text: 'O que esperar' }),
          el('strong', { slot: 'outlook-numero', text: `cerca de ${reaisC(m.verba_dia_centavos * 30)} em 30 dias` }),
          el('p', { class: 'peq', text: `${reaisC(m.verba_dia_centavos)} por dia · ${reaisC(m.verba_dia_centavos * 7)} por semana. Você pausa quando quiser, no Gerenciador do Meta.` }),
          el('p', { class: 'peq suave', text: 'Conta simples: a verba por dia vezes 30. É o teto planejado, não o gasto garantido. Quantas conversas vêm, o painel ainda não estima: não há campanhas do escritório medidas. Depois que a campanha rodar, a equipe lê os resultados.' }))),
    ];
  }
  function motivoPacote(ed) {
    const c = ed.c;
    if (sujoEd(ed)) return 'Salve as alterações antes de gerar o pacote.';
    if (c.pendencias.length) return `${comFalta(c.pendencias[0].texto)}.`;
    if (c.pacote_atual) return 'O pacote já está em dia com a campanha.';
    if (MODO_API && SESSAO?.papel !== 'advogada') return 'Só a advogada confere a publicidade e gera o pacote.';
    if (ed.conferidos.size < (MK().opcoes.conferencia_oab || []).length) return 'Falta: conferir a publicidade (OAB).';
    return '';
  }
  async function gerarPacoteMkt(ed) {
    if (!MODO_API) { avisar('Protótipo: nada foi gravado. Na fase 2, isto roda:', `adv marketing pacote ${ed.id} --versao ${ed.c.versao} --conferi --por "${D.usuario.nome}"`); return; }
    try { const r = await acaoMkt({ acao: 'marketing_pacote', campanha: ed.id, versao: ed.c.versao, conferi: true }); trocarCampanha(ed, r.resultado); ed.conferidos.clear(); avisar(r.mensagem); } catch { /* aviso já mostrado */ }
    redesenharEd();
  }
  function passo6(ed) {
    const c = ed.c; const m = ed.m;
    const pend = (p) => c.pendencias.filter((x) => x.passo === p);
    const p = c.publico;
    const quem = `Brasil inteiro, ${p.sexo === 'todos' ? 'todas as pessoas' : p.sexo}, ${p.idade_min === 65 ? '65 anos ou mais' : `${p.idade_min} a ${p.idade_max}${p.idade_max === 65 ? ' ou mais' : ''} anos`}.`;
    const linha = (passo, ic, rotulo, valor) => { const pp = pend(passo); return el('div', { slot: 'plan-review-linha', 'data-estado': pp.length ? 'pendente' : null },
      el('span', { slot: 'plan-review-situacao', 'aria-label': pp.length ? 'Pendente' : 'Em dia' }, icone(pp.length ? 'triangle-exclamation-point' : 'circle-check')),
      el('span', { slot: 'plan-review-rotulo' }, icone(ic), rotulo), el('span', { slot: 'plan-review-valor' }, el('span', { text: valor }), pp.length ? el('span', { class: 'peq', text: pp.map((x) => x.texto).join(' ') }) : null),
      botao('Mudar', { variante: 'fantasma', on: { click: () => irPasso(ed.id, passo) } })); };
    const resumo = el('div', { slot: 'plan-review' },
      linha(1, 'target', 'Tema', c.servico_nome),
      linha(2, 'users', 'Quem vê', quem),
      linha(3, 'image', 'Anúncios', `${c.anuncios.length} anúncio${c.anuncios.length > 1 ? 's' : ''} · título “${c.titulo}”`),
      linha(4, 'message-circle', 'WhatsApp', c.whatsapp.numero || 'Falta o número'),
      linha(5, 'banknote', 'Verba', `${reaisC(c.verba_dia_centavos)} por dia (${reaisC(c.verba_dia_centavos * 30)} em 30 dias)`));
    const emDia = [quem, 'Textos e título dentro dos limites do Meta.', c.alertas.length ? null : 'Texto sem os termos que a OAB costuma recusar.', c.anuncios.every((a) => a.midia) ? 'Todos os anúncios com imagem ou vídeo.' : null].filter(Boolean);
    const prontidao = el('div', { slot: 'plan-readiness' },
      el('div', { slot: 'plan-readiness-cab' }, el('strong', { text: 'Pronto para gerar o pacote?' }), c.pendencias.length ? selo(`${c.pendencias.length} pendente${c.pendencias.length > 1 ? 's' : ''}`, 'pendente') : selo('Tudo em dia', 'assinado', 'circle-check')),
      sujoEd(ed) ? el('p', { class: 'peq', text: 'Salve as alterações antes de gerar o pacote.' }) : null,
      c.pendencias.length ? el('ul', {}, c.pendencias.map((x) => el('li', {}, icone('circle-dashed'), el('span', { text: x.texto }), botao(`Ir ao passo ${x.passo}`, { variante: 'contorno', on: { click: () => irPasso(ed.id, x.passo) } })))) : null,
      el('details', {}, el('summary', { text: `${emDia.length} ite${emDia.length > 1 ? 'ns' : 'm'} em dia` }), el('ul', {}, emDia.map((t) => el('li', {}, icone('circle-check'), t)))));
    const alertas = c.alertas.length ? el('div', { slot: 'callout', 'data-estado': 'pendente' }, icone('triangle-exclamation-point'), el('div', {}, el('strong', { text: 'Confira estes trechos (publicidade da advocacia)' }),
      el('div', { class: 'peq', text: 'Não impede o pacote: é um alerta. A advogada decide se o trecho fica.' }), listaAlertas(c.alertas))) : null;
    const advogada = !MODO_API || SESSAO?.papel === 'advogada';
    const conferencia = el('fieldset', { slot: 'conferencia-oab', disabled: !advogada || c.pacote_atual || null },
      el('legend', {}, el('strong', { text: 'Conferência da advogada' }), el('span', { class: 'peq suave', text: ' · Código de Ética da OAB, art. 39 a 47, e Provimento 205/2021' })),
      (MK().opcoes.conferencia_oab || []).map((t, k) => el('label', { slot: 'checkbox' }, el('input', { type: 'checkbox', checked: ed.conferidos.has(k), on: { change: (e) => { e.target.checked ? ed.conferidos.add(k) : ed.conferidos.delete(k); redesenharEd(`conf-${k}`); } }, id: `conf-${k}` }), el('span', { text: t }))),
      advogada ? null : el('p', { class: 'peq suave', text: 'Só a advogada confere a publicidade e gera o pacote.' }));
    const nome = ed.mudandoNome
      ? el('div', { slot: 'plan-campo' }, el('label', { for: 'nome-camp', text: 'Nome da campanha' }),
        el('input', { slot: 'input', id: 'nome-camp', value: m.nome, maxlength: '120', on: { input: (e) => { m.nome = e.target.value; } } }),
        el('div', { class: 'linha' }, el('button', { type: 'button', slot: 'link', on: { click: () => { m.nome = nomePadraoMkt(m); redesenharEd('nome-camp'); } } }, `Usar o padrão: ${nomePadraoMkt(m)}`), el('span', { class: 'espaco' }),
          botao('Cancelar', { variante: 'fantasma', on: { click: () => { m.nome = c.nome; ed.mudandoNome = false; redesenharEd(); } } }),
          botao('Salvar o nome', { variante: 'contorno', escrita: true, on: { click: async () => { if (!m.nome.trim()) { ed.erros = { nome: 'Escreva o nome da campanha.' }; return redesenharEd('nome-camp'); } ed.erros = {}; if (await salvarEd(ed)) ed.mudandoNome = false; redesenharEd(); } } })),
        erroCampo(ed, 'nome'))
      : el('p', { slot: 'plan-nome' }, el('span', { class: 'suave', text: 'Nome da campanha: ' }), el('strong', { text: c.nome }), ' ', el('button', { type: 'button', slot: 'link', on: { click: () => { ed.mudandoNome = true; redesenharEd('nome-camp'); } } }, icone('pencil'), 'Mudar o nome'));
    const pacote = c.pacote ? el('div', { slot: 'callout', 'data-estado': c.pacote_atual ? 'assinado' : 'pendente' }, icone('package'), el('div', {},
      el('strong', { text: c.pacote_atual ? 'Pacote gerado e em dia' : 'A campanha mudou depois do pacote' }),
      el('div', { class: 'peq', text: `Gerado em ${dataBR(c.pacote.em)} às ${c.pacote.em.slice(11, 16)}${c.pacote.por ? ` por ${semFict(c.pacote.por)}` : ''}. ${c.pacote_atual ? 'A conta de publicação publica, pausado: veja PUBLICAR.md na pasta da campanha.' : 'Gere de novo para a conta de publicação publicar a versão atual.'}` }),
      el('div', { class: 'peq mono', title: c.pacote.hash }, `SHA-256 ${curtoHash(c.pacote.hash)} `, el('button', { type: 'button', slot: 'link', on: { click: () => copiar(c.pacote.hash, 'Hash do pacote copiado.') } }, 'Copiar')))) : null;
    return [resumo, prontidao, alertas, blocoEquipe(ed, () => auditoriaDaEquipe(ed)), conferencia, nome, pacote];
  }
  /** Prévia ao vivo (LíderHub: coluna de 384 px, cartão de 336, Feed e WhatsApp). */
  function previaMkt(ed) {
    const col = el('aside', { slot: 'plan-preview-column', 'aria-label': 'Prévia do anúncio' });
    col._ed = ed;
    desenharPrevia(col, ed);
    return col;
  }
  function atualizarPrevia(ed) { const col = document.querySelector('[data-slot="plan-preview-column"]'); if (col) desenharPrevia(col, ed); }
  function desenharPrevia(col, ed) {
    const i = Math.min(ed.sel, ed.c.anuncios.length - 1);
    const a = ed.c.anuncios[i]; const am = ed.m.anuncios[i]; const m = ed.m;
    const toggle = el('div', { role: 'radiogroup', 'aria-label': 'Onde ver', slot: 'segmentos', 'data-tamanho': 'p' },
      [['feed', 'Feed'], ['whats', 'WhatsApp']].map(([v, t]) => el('button', { type: 'button', role: 'radio', 'aria-checked': String(ed.previa === v), on: { click: () => { ed.previa = v; desenharPrevia(col, ed); } } }, t)));
    const texto = am.texto || '';
    const corte = texto.length > 125 ? [texto.slice(0, 125).replace(/\s+\S*$/, ''), '… ', el('span', { class: 'suave', text: 'Ver mais' })] : [texto];
    const feed = el('div', { slot: 'previa-feed' },
      el('div', { slot: 'previa-feed-cab' }, el('span', { slot: 'avatar', 'data-tamanho': 'p' }, 'ADV'), el('div', {}, el('strong', { text: 'Página do escritório' }), el('div', { class: 'peq suave' }, 'Patrocinado · ', icone('globe')))),
      el('p', { slot: 'previa-feed-texto', class: texto ? null : 'suave' }, ...(texto ? corte : ['O texto do anúncio aparece aqui.'])),
      el('div', { slot: 'previa-feed-midia' }, a.midia ? miniaturaMidia(ed, a, 336) : el('span', { class: 'peq suave' }, icone('image'), 'Sem imagem ou vídeo ainda')),
      el('div', { slot: 'previa-feed-rodape' }, el('div', {}, el('div', { class: 'peq suave', text: 'WHATSAPP' }), el('strong', { text: m.titulo || 'Título do anúncio' })), el('span', { slot: 'previa-feed-botao' }, 'Enviar mensagem')),
      el('div', { slot: 'previa-feed-acoes', class: 'peq suave' }, el('span', {}, icone('thumbs-up'), 'Curtir'), el('span', {}, icone('message-circle'), 'Comentar'), el('span', {}, icone('share'), 'Compartilhar')));
    const whats = el('div', { slot: 'previa-whats' },
      el('div', { slot: 'previa-whats-cab' }, el('span', { slot: 'avatar', 'data-tamanho': 'p' }, 'ADV'), el('strong', { text: 'Escritório' })),
      el('div', { slot: 'previa-whats-fio' },
        el('div', { slot: 'previa-balao', 'data-lado': 'pessoa' }, m.whatsapp.mensagem || 'Mensagem pronta'),
        m.whatsapp.saudacao ? el('div', { slot: 'previa-balao', 'data-lado': 'escritorio' }, m.whatsapp.saudacao) : null),
      el('p', { class: 'peq suave', text: 'Já vem escrita; a pessoa só toca em enviar.' }));
    col.replaceChildren(el('div', { slot: 'previa-cab' }, el('strong', { text: 'Prévia' }), el('span', { class: 'mono peq suave', title: 'número · formato · tema', text: a.codigo }), el('span', { class: 'espaco' }), toggle),
      ed.previa === 'whats' ? whats : feed);
  }
  window.addEventListener('beforeunload', (e) => { if (rota()[0] === 'marketing' && sujoEd(MK().ed)) e.preventDefault(); });

  // ---------- modo servidor: ler, atualizar, sair ----------
  async function api(caminho, opcoes = {}) {
    const r = await fetch(caminho, { credentials: 'same-origin', headers: { Accept: 'application/json', ...(opcoes.headers || {}) }, method: opcoes.method || 'GET', body: opcoes.body });
    if (r.status === 401) { location.href = '/entrar'; throw new Error('sessão encerrada'); }
    if (r.status === 204) return null;
    const j = await r.json().catch(() => ({}));
    if (!r.ok) throw new Error(j.message || `erro ${r.status}`);
    return j;
  }
  /** Busca uma parte (conversa, ficha) uma vez e redesenha o conteúdo quando chega. */
  const emLeitura = new Set();
  function carregar(chave, caminho, guardar) {
    if (emLeitura.has(chave)) return;
    emLeitura.add(chave);
    api(caminho).then((r) => { guardar(r); redesenharNoLugar('conteudo'); }).catch((e) => avisar(`Não consegui ler: ${e.message}`)).finally(() => emLeitura.delete(chave));
  }
  function caminhoDe(no) {
    const p = [];
    for (let n = no; n && n !== document.body && n !== document.documentElement; n = n.parentElement) p.push(trecho(n));
    return p.reverse().join('>');
  }
  function guardarVista() {
    const raizes = [document.getElementById('conteudo'), ...document.querySelectorAll('dialog[data-slot="sheet"]')].filter(Boolean);
    const rolagens = new Map(); const abertos = new Map();
    for (const r of raizes) {
      for (const n of [r, ...r.querySelectorAll('*')]) {
        if (n.scrollTop > 0 || n.scrollLeft > 0) rolagens.set(caminhoDe(n), [n.scrollTop, n.scrollLeft, n.scrollTop > 0 && n.scrollTop + n.clientHeight >= n.scrollHeight - 2]);
        if (n.tagName === 'DETAILS') abertos.set(caminhoDe(n), n.open);
      }
    }
    const janela = [window.scrollX, window.scrollY];
    const finais = new Set([...rolagens.keys(), ...abertos.keys()].map((c) => c.slice(c.lastIndexOf('>') + 1)));
    return () => {
      const aplicar = () => {
        for (const r of [document.getElementById('conteudo'), ...document.querySelectorAll('dialog[data-slot="sheet"]')].filter(Boolean)) {
          for (const n of [r, ...r.querySelectorAll('*')]) {
            if (!finais.has(trecho(n))) continue;
            const c = caminhoDe(n);
            const ro = rolagens.get(c); if (ro) { n.scrollTop = ro[2] ? n.scrollHeight : ro[0]; n.scrollLeft = ro[1]; } // quem estava no fim (conversa) fica no fim e vê o que chegou
            if (n.tagName === 'DETAILS' && abertos.has(c) && n.open !== abertos.get(c)) n.open = abertos.get(c);
          }
        }
        if (janela[0] || janela[1]) window.scrollTo(janela[0], janela[1]);
      };
      aplicar();
      requestAnimationFrame(aplicar); // depois dos ajustes que o próprio desenho agenda (ex.: conversa no fim)
    };
  }
  /** Redesenha mantendo a vista e o foco. */
  function redesenharNoLugar(so) {
    const restaurar = guardarVista();
    const foco = document.activeElement;
    if (so === 'conteudo') conteudo(rota()); else desenhar();
    restaurar();
    if (foco?.id && document.getElementById(foco.id)) document.getElementById(foco.id).focus({ preventScroll: true });
  }
  /** Relê em segundo plano uma parte já mostrada; só redesenha se ela mudou. */
  function revalidar(chave, caminho, atual, guardar) {
    if (emLeitura.has(chave)) return;
    emLeitura.add(chave);
    api(caminho).then((r) => {
      if (JSON.stringify(atual()) === JSON.stringify(guardar(r, true))) return;
      guardar(r);
      redesenharNoLugar('conteudo');
    }).catch(() => { /* fica o que já estava na tela; a próxima releitura tenta de novo */ }).finally(() => emLeitura.delete(chave));
  }
  /**
   * Relê o painel. Sem `forcar` (a releitura de 30 s e a volta à aba), não redesenha com diálogo aberto ou alguém
   * digitando (não rouba o foco) e não redesenha nada se o escritório não mudou: a tela só se mexe quando há novidade.
   * Mudou: o que já estava lido do caso e da conversa abertos continua na tela (sem "Lendo…") e é relido por trás.
   */
  /** O caso, as execuções e a conversa abertos são relidos por trás; a tela só muda se o que chegou for diferente. */
  function revalidarAbertos() {
    const rt = rota();
    const id = rt[0] === 'casos' ? rt[1] : null;
    const aberta = rt[0] === 'atendimento' ? rt[2] : (E.gavetaWA?.id || null);
    if (id && caso(id)?.detalhe) revalidar(`caso:${id}`, `/api/caso?id=${encodeURIComponent(id)}`, () => caso(id)?.detalhe, (x, so) => { if (!so) { const k = caso(id); if (k) k.detalhe = x; } return x; });
    if (id && Array.isArray(caso(id)?.execucoes)) revalidar(`execucoes:${id}`, `/api/execucoes?caso=${encodeURIComponent(id)}`, () => caso(id)?.execucoes, (x, so) => { if (!so) { const k = caso(id); if (k) k.execucoes = x.execucoes; } return x.execucoes; });
    if (aberta && contato(aberta)?.mensagens) revalidar(`conversa:${aberta}`, urlConversa(aberta), () => contato(aberta)?.mensagens, (x, so) => { if (!so) { const c = contato(aberta); if (c) c.mensagens = x.mensagens; } return x.mensagens; });
  }
  let ASSINATURA = null;
  async function atualizar(forcar) {
    if (!forcar && (document.querySelector('dialog[open]:not([data-slot="sheet"])') || ['INPUT', 'TEXTAREA', 'SELECT'].includes(document.activeElement?.tagName) || document.activeElement?.isContentEditable)) return;
    const falhaAntes = E.falhaLeitura;
    let mudou = true;
    E.lendo = true;
    try {
      const r = await api(`/api/painel?${[forcar ? 'fresco=1' : '', parametroMascara()].filter(Boolean).join('&')}`);
      // `atualizado_em` muda a cada leitura: fica fora da comparação (senão toda releitura seria "novidade").
      const assinatura = JSON.stringify([{ ...r.dados, atualizado_em: null }, r.nomes, r.versao, r.executor, r.sessao?.nome, r.sessao?.papel]);
      mudou = assinatura !== ASSINATURA;
      SESSAO = r.sessao;
      if (mudou) {
        ASSINATURA = assinatura;
        const anterior = D;
        D = r.dados; N = r.nomes; HOJE = D.hoje; VERSAO = r.versao || ''; EXECUTOR = r.executor || null;
        const rt = rota();
        const casoAberto = rt[0] === 'casos' ? rt[1] : null;
        // A conversa aberta (tela de atendimento ou gaveta) é relida; as outras, só quando forem abertas de novo.
        const aberta = rt[0] === 'atendimento' ? rt[2] : (E.gavetaWA?.id || null);
        if (anterior && !forcar) {
          const k0 = casoAberto && anterior.casos.find((x) => x.id === casoAberto); const k = casoAberto && caso(casoAberto);
          if (k0 && k) { if (k0.detalhe) k.detalhe = k0.detalhe; if (k0.execucoes !== undefined) k.execucoes = k0.execucoes; }
          const c0 = aberta && (anterior.contatos || []).find((x) => x.id === aberta); const c = aberta && contato(aberta);
          if (c0?.mensagens && c) c.mensagens = c0.mensagens;
        }
        if (aberta && !contato(aberta)?.mensagens) carregar(`conversa:${aberta}`, urlConversa(aberta), (x) => { const c = contato(aberta); if (c) c.mensagens = x.mensagens; });
        conferirAlertas();
      } else {
        D.atualizado_em = r.dados.atualizado_em;
        const cab = document.querySelector('[data-slot="header-data"]');
        if (cab && D.atualizado_em) { E.falhaLeitura = null; cab.replaceWith(dataDoCabecalho()); }
      }
      revalidarAbertos();
      if (!E.recolhidos) E.recolhidos = new Set(N.BLOCOS.filter((b) => b.recolhido).map((b) => b.id));
      E.falhaLeitura = null;
    } catch (e) {
      if (!D) { raiz.replaceChildren(el('p', { class: 'carregando', text: `Não consegui ler o escritório: ${e.message}` })); return; }
      E.falhaLeitura = e.message;
      mudou = false;
      if (forcar || falhaAntes !== e.message) avisar(`Não consegui atualizar: ${e.message}`);
    } finally { E.lendo = false; }
    if (!forcar && !mudou && falhaAntes === E.falhaLeitura) return;
    redesenharNoLugar();
  }
  async function sair() {
    try { await api('/sair', { method: 'POST', headers: { 'X-CSRF': SESSAO?.csrf || '' } }); } catch { /* segue para a tela de entrar */ }
    location.href = '/entrar';
  }

  let toqueFora = null;
  document.addEventListener('pointerdown', (e) => { toqueFora = janelaModal(e.target) && foraDaJanela(e.target, e) ? e.target : null; }, true);
  document.addEventListener('click', (e) => {
    const d = e.target;
    const valeu = d === toqueFora && janelaModal(d) && foraDaJanela(d, e);
    toqueFora = null;
    if (!valeu) return;
    if (d.dispatchEvent(new Event('cancel', { cancelable: true }))) d.close();
  });

  lerDaUrl();
  if (MODO_API) {
    atualizar(true);
    // Conversas relê a cada 10 s (quem assumiu o quê muda rápido com várias pessoas); o resto, a cada 30 s.
    let ultimaLeitura = Date.now();
    setInterval(() => {
      if (document.visibilityState !== 'visible') return;
      const conversas = location.hash.startsWith('#/atendimento');
      if (!conversas && Date.now() - ultimaLeitura < 29_000) return;
      ultimaLeitura = Date.now(); atualizar(false);
    }, 10_000);
    document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible') atualizar(false); });
  } else {
    E.recolhidos = new Set(N.BLOCOS.filter((b) => b.recolhido).map((b) => b.id));
    desenhar();
  }
})();
