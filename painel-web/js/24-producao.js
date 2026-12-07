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
    // Auditoria visual (07/12/2026): no celular a tabela vira cartões (cada coluna com o rótulo), como as outras listas.
    const rotTempo = { media: 'Tempo médio', p50: 'Tempo (mediana)', p90: 'Tempo (P90)' }[E.tempoProducao || 'media'];
    const linhas = p.etapas.filter((e) => e.etapa !== 'encerrado').map((e) => el('tr', { 'data-estado': e.acima_do_limite ? 'urgente' : e.acima_da_meta ? 'pendente' : null },
      el('td', { 'data-titulo': '' }, nomeEtapa(e.etapa), p.gargalo?.etapa === e.etapa ? el('span', {}, ' ', selo('gargalo', 'pendente')) : null),
      el('td', { 'data-rotulo': 'Na etapa', text: String(e.em_andamento) }), el('td', { 'data-rotulo': 'Limite', text: e.limite ?? '—' }), el('td', { 'data-rotulo': 'Meta', text: e.meta != null ? `${emDias(e.meta)}` : '—' }),
      el('td', { 'data-rotulo': 'Acima da meta', text: e.acima_da_meta ? String(e.acima_da_meta) : '—', style: e.acima_da_meta ? 'color:var(--pendente-ink);font-weight:600' : null }),
      el('td', { 'data-rotulo': 'Mais antigo', text: e.em_andamento ? `${emDias(e.maior_idade)}` : '—' }), el('td', { 'data-rotulo': rotTempo, title: e.passagens ? `${e.passagens} passagem(ns) no período` : null, text: e.passagens ? `${emDias({ media: e.tempo_medio, p50: e.tempo_p50, p90: e.tempo_p90 }[E.tempoProducao || 'media'] ?? '—')}` : '—' })));
    const pz = p.prazos || {};
    const df = p.desfechos || {};
    return [barra, el('div', { slot: 'report' },
      el('section', { slot: 'report-card', style: 'grid-column:1/-1' }, el('h2', { text: 'Linha de produção: casos por etapa' }),
        el('div', { tabindex: '0', 'aria-label': 'Tabela da linha de produção', style: 'overflow-x:auto' }, el('table', { slot: 'record-table', 'data-cartoes': '' },
          el('thead', {}, el('tr', {}, ['Etapa', 'Na etapa', 'Limite', 'Meta', 'Acima da meta', 'Mais antigo', rotTempo].map((t) => el('th', { scope: 'col', text: t })))),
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

