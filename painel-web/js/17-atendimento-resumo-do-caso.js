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
    const t = emTermosSimples(texto);
    // O rótulo vai até o primeiro ":" fora de parênteses: "(atual: adv 0.144.0)" cortava o título no meio (auditoria visual, 07/12/2026).
    let i = -1; for (let j = 0, nivel = 0; j < t.length; j++) { if (t[j] === '(') nivel++; else if (t[j] === ')') nivel = Math.max(0, nivel - 1); else if (t[j] === ':' && !nivel) { i = j; break; } }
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

