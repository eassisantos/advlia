  /** Markdown simples e seguro (sem HTML): parágrafos, títulos, listas, código, **negrito** e `código`. */
  function markdownLia(txt) {
    // Links (auditoria, 07/12/2026): a Lia cita a fonte; [texto](https://…) e endereço solto viram link (só http/https,
    // em outra aba, sem passar o painel como origem).
    const link = (texto, href) => el('a', { href, target: '_blank', rel: 'noopener noreferrer', text: texto });
    const inline = (s) => String(s).split(/(\*\*[^*]+\*\*|`[^`]+`|\[[^\]\n]+\]\(https?:\/\/[^\s)]+\)|https?:\/\/[^\s<>()]+[^\s<>().,;:!?'"])/g).filter(Boolean).map((p) => {
      const md = p.match(/^\[([^\]\n]+)\]\((https?:\/\/[^\s)]+)\)$/);
      if (md) return link(md[1], md[2]);
      if (/^https?:\/\/\S+$/.test(p)) return link(p, p);
      return p.startsWith('**') && p.endsWith('**') && p.length > 4 ? el('strong', { text: p.slice(2, -2) })
        : p.startsWith('`') && p.endsWith('`') && p.length > 2 ? el('code', { text: p.slice(1, -1) }) : document.createTextNode(p);
    });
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
      if (!t.resposta && /não está logado/.test(t.erro || '') && E.claude?.pode) resp.append(botao('Conectar o Claude', { icone: 'plug-zap', compacto: true, on: { click: conectarClaude } }));
      (t.perguntas || []).forEach((q, i) => resp.append(perguntaLia(q, `${t.execucao}:${i}`)));
      for (const p of t.propostas || []) resp.append(propostaLia(t, p));
      if (t.propostas_invalidas) resp.append(el('p', { class: 'peq suave', text: `${plural(t.propostas_invalidas, 'proposta')} fora do que o painel aceita ${t.propostas_invalidas === 1 ? 'ficou' : 'ficaram'} de fora.` }));
      resp.append(acoesRespostaLia(t));
    }
    return el('div', { slot: 'lia-turno' }, el('div', { slot: 'lia-pergunta' },
      (t.anexos || []).length ? el('ul', { slot: 'lia-anexos-enviados', 'aria-label': 'Anexos' }, t.anexos.map((a) => el('li', { slot: 'lia-anexo', title: `${a.nome} · ${tamanhoLia(a.bytes)}` }, icone(iconeAnexo(a.tipo)), el('span', { text: a.nome })))) : null,
      el('p', {}, textoComMencoesLia(t.pergunta))), resp);
  }
  /**
   * Menções no balão enviado (roteiro da conta claude, 07/12/2026: o chip só aparecia na caixa; no balão ficava "@Cícero").
   * Reconhece o rótulo pelos casos e contatos que a tela conhece (o mesmo do menu do @) e pelas menções desta sessão;
   * o resto do texto fica como está.
   */
  function textoComMencoesLia(texto) {
    const base = (t) => semFict(t || '').trim().replace(/\s+/g, '-');
    const tipos = new Map();
    for (const k of ativos()) if (k.apelido) tipos.set(base(k.apelido), 'caso');
    for (const x of D.contatos || []) if (x.nome && !tipos.has(base(x.nome))) tipos.set(base(x.nome), 'contato');
    for (const [r, id] of LIA.mencoes) tipos.set(r, ID_CONTATO_LIA.test(id) ? 'contato' : 'caso');
    const rotulos = [...tipos.keys()].filter(Boolean).sort((a, b) => b.length - a.length);
    if (!rotulos.length || !String(texto || '').includes('@')) return [texto || ''];
    const esc = (r) => r.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    const re = new RegExp(`@(${rotulos.map(esc).join('|')})(?![\\p{L}\\p{N}-])`, 'gu');
    const partes = []; let ult = 0;
    for (const m of String(texto).matchAll(re)) {
      if (m.index > ult) partes.push(texto.slice(ult, m.index));
      const tipo = tipos.get(m[1]);
      partes.push(el('span', { slot: 'lia-chip-mencao', 'data-tipo': tipo, 'data-enviada': '' }, icone(tipo === 'contato' ? 'message-circle' : 'briefcase'), el('span', { text: m[1].replace(/-/g, ' ') })));
      ult = m.index + m[0].length;
    }
    if (ult < texto.length) partes.push(texto.slice(ult));
    return partes;
  }
  /** Pergunta da Lia em cartão (LíderHub: "Perguntas do Mike", chip do assunto, recolhível); a pessoa responde no chat. */
  function perguntaLia(q, chave) {
    // Fechado ou aberto continua igual quando a conversa é redesenhada (auditoria, 07/12/2026).
    return el('details', { slot: 'lia-perguntas', open: !LIA.perguntasFechadas.has(chave), on: { toggle: (e) => { if (e.currentTarget.open) LIA.perguntasFechadas.delete(chave); else LIA.perguntasFechadas.add(chave); } } },
      el('summary', {}, el('span', { slot: 'lia-pergunta-assunto', text: q.assunto }), el('span', { slot: 'lia-pergunta-texto', text: q.pergunta }), icone('chevron-down')),
      q.opcoes.length ? el('div', { slot: 'lia-pergunta-opcoes' }, q.opcoes.map((o) => el('button', { type: 'button', slot: 'lia-pilula', title: 'Responder com isto (dá para mudar antes de enviar)',
        on: { click: () => { const c = LIA.caixa; c.value = c.value.trim() ? `${c.value.trim()} ${o}` : o; c.dispatchEvent(new Event('input')); c.focus(); } } }, o))) : null);
  }
  function raciocinioLia(t) {
    const aberto = LIA.abertos.has(t.execucao);
    const gatilho = el('button', { type: 'button', slot: 'lia-pensou', 'aria-expanded': String(aberto), on: { click: () => { if (aberto) LIA.abertos.delete(t.execucao); else LIA.abertos.add(t.execucao); desenharLia(); } } },
      avatarLia(18), el('span', { text: `Pensou por ${segLia(t.duracao_ms)} · ${plural(t.consultas || 0, 'consulta')}` }), icone('chevron-down'));
    if (!aberto) return el('div', { slot: 'lia-raciocinio' }, gatilho);
    const passos = [...(t.pensamento || []).map((p) => el('li', { slot: 'lia-passo', 'data-tipo': 'pensamento' }, markdownLia(p))),
      ...(t.passos || []).map((p, i) => { const k = `${t.execucao}:${i}`; return el('li', { slot: 'lia-passo', 'data-tipo': 'ferramenta' }, el('details', { open: LIA.passosAbertos.has(k), on: { toggle: (e) => { if (e.currentTarget.open) LIA.passosAbertos.add(k); else LIA.passosAbertos.delete(k); } } }, el('summary', { text: p.texto }), el('code', { text: p.detalhe || 'Sem parâmetros' }))); })];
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
      t.custo_usd != null ? el('span', { slot: 'lia-custo', title: `Esta resposta gastou ${usd(t.custo_usd)}` }, `Gasto ${usd(t.custo_usd)}${t.caminho === 'api' ? ' · API' : ''}`) : null);
  }
  const anexoDaConversaLia = (id) => LIA.conversa?.turnos.flatMap((t) => t.anexos || []).find((a) => a.id === id);
  function propostaLia(t, p) {
    const k = caso(p.caso);
    const nomeK = k ? semFict(k.apelido) : p.caso;
    const frase = p.acao === 'juntar' ? `“${anexoDaConversaLia(p.anexo)?.nome || p.anexo}” vai para documentos/00-recebidos de ${nomeK} (o Organizador documental classifica depois).`
      : p.acao === 'anotar' ? `Em ${nomeK}: “${p.texto}”`
      : p.acao === 'remarcar' ? `Próxima ação de ${nomeK} para ${dataBR(p.data)}${p.descricao ? `: ${p.descricao}` : ''}`
        : `${p.agente ? `Especialista: ${NOMES_ESPECIALISTA[p.agente] || p.agente}` : `Método: ${NOMES_METODO[p.metodo] || p.metodo}`} no caso ${nomeK}${p.texto ? ` — ${p.texto}` : ''}`;
    const vencida = p.situacao === 'expirada' || (p.situacao === 'aberta' && p.expira_em && Date.parse(p.expira_em) <= Date.now());
    const semCaso = p.situacao === 'aberta' && !vencida && MODO_API && !k;
    const pe = semCaso ? el('p', { slot: 'lia-proposta-fim', 'data-estado': 'urgente' }, icone('triangle-exclamation-point'), `O caso ${p.caso} não está no painel. Peça de novo à Lia citando o caso com @.`)
      : p.situacao === 'confirmada' ? el('p', { slot: 'lia-proposta-fim', 'data-estado': 'assinado' }, icone('circle-check'), 'Feito por você.')
      : p.situacao === 'descartada' ? el('p', { slot: 'lia-proposta-fim', class: 'suave' }, icone('circle-x'), 'Descartada.')
        : vencida ? el('p', { slot: 'lia-proposta-fim', class: 'suave' }, icone('clock'), 'Expirou. Peça de novo à Lia se ainda quiser.')
          : el('div', { slot: 'lia-proposta-botoes' },
            el('button', { slot: 'button', type: 'button', 'data-variante': 'primario', on: { click: (e) => confirmarPropostaLia(t, p, e.currentTarget) } }, icone('check'), 'Confirmar'),
            el('button', { slot: 'button', type: 'button', 'data-variante': 'contorno', on: { click: () => marcarPropostaLia(t, p, 'descartada') } }, 'Descartar'),
            el('span', { class: 'peq suave', text: `vale até ${new Date(p.expira_em).toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' })}` }));
    if (p.situacao === 'aberta' && !vencida && p.expira_em) { clearTimeout(LIA.tExpira); LIA.tExpira = setTimeout(() => { if (LIA.conversa) desenharLia(); }, Math.max(1000, Date.parse(p.expira_em) - Date.now() + 500)); }
    return el('div', { slot: 'lia-proposta', 'data-situacao': semCaso ? 'invalida' : vencida ? 'expirada' : p.situacao },
      el('strong', { slot: 'lia-proposta-titulo', text: NOMES_ACAO_LIA[p.acao] || p.acao }), el('p', { text: frase }), pe);
  }
  /**
   * Confirmar é feito pelo servidor (auditoria, 07/12/2026): ele confere o prazo, faz a ação montada da resposta guardada
   * da Lia e marca a proposta, uma vez só. Antes, a tela fazia a ação e depois marcava; se o prazo vencesse no meio, a
   * ação ficava feita com o cartão dizendo "Expirou", e duas abas gravavam duas vezes.
   */
  async function confirmarPropostaLia(t, p, bt) {
    if (p.expira_em && Date.parse(p.expira_em) <= Date.now()) { desenharLia(); return; }
    bt.disabled = true;
    try {
      const r = await api('/api/lia/proposta/confirmar', { method: 'POST', headers: { 'Content-Type': 'application/json', 'X-CSRF': SESSAO?.csrf || '' }, body: JSON.stringify({ conversa: LIA.conversa.id, execucao: t.execucao, indice: p.indice }) });
      avisar(r.mensagem || 'Feito.');
      LIA.conversa = r.conversa;
      desenharLia();
      await atualizar(true);
    } catch (e) { avisar(`Não fez: ${e.message}`, null, null, true); await abrirConversaLia(LIA.conversa.id); }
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
      const antes = LIA.conversa;
      const nova = await api(`/api/lia/conversa?id=${encodeURIComponent(id)}`);
      const mesma = antes?.id === nova.id && LIA.vista === 'conversa';
      // Enquanto a Lia pensa, a tela relê a cada 1,5 s: só redesenha se algo mudou (texto selecionado e passos abertos
      // ficam como estão) e avisa o leitor de tela uma vez, quando a resposta chega.
      const igual = mesma && JSON.stringify(antes) === JSON.stringify(nova);
      const pensava = mesma && antes.turnos.some((t) => ['na_fila', 'rodando'].includes(t.estado));
      LIA.conversa = nova;
      if (!mesma) LIA.rolarFim = true;
      LIA.vista = 'conversa';
      if (!igual) desenharLia();
      const ultimo = nova.turnos.at(-1);
      if (pensava && ultimo && !['na_fila', 'rodando'].includes(ultimo.estado)) LIA.vivo.textContent = ultimo.resposta ? 'A Lia respondeu.' : `A Lia não respondeu: ${ultimo.erro || 'sem resposta'}.`;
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
      LIA.conversa = r.conversa; LIA.vista = 'conversa'; LIA.rolarFim = true;
      desenharLia();
      abrirConversaLia(r.conversa.id);
    } catch (e) { avisar(`Não enviou: ${e.message}`, null, null, true); desenharLia(); }
  }

