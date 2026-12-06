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

