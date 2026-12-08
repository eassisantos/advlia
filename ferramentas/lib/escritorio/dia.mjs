// Relatório do dia: o que a advogada precisa saber ao abrir o expediente. Só leitura: não registra prazo, não muda
// etapa, não envia nada. Usa o painel (lib/escritorio/caso.mjs), o calendário (prazos.mjs) e as intimações já buscadas
// pelo comando (a busca na rede fica no comando, não aqui). Quando roda e como desligar: referencias/autonomia.md.
import { montarPainel, listarCasos, lerCaso } from './caso.mjs';
import { filaComNomes } from '../atendimento/estado.mjs';
import { lerNumeroCnj } from '../nucleo/cnj.mjs';
import { criarCalendario } from './prazos.mjs';
import { paraDia } from '../nucleo/datas.mjs';
import { lerAlertas, intimacoesLigadas } from './vigia.mjs';
import { medirProducao } from './producao.mjs';

/** Dias sem mudança na mesma etapa a partir dos quais o caso é "parado". */
export const DIAS_PARADO = 30;
/** Janela de prazos e agenda mostrada no relatório (dias corridos). */
export const JANELA_DIAS = 7;

const SEMANA = ['domingo', 'segunda-feira', 'terça-feira', 'quarta-feira', 'quinta-feira', 'sexta-feira', 'sábado'];
const MESES = ['janeiro', 'fevereiro', 'março', 'abril', 'maio', 'junho', 'julho', 'agosto', 'setembro', 'outubro', 'novembro', 'dezembro'];
const br = (iso) => (iso ? iso.split('-').reverse().join('/') : '');
const quando = (n) => (n === 0 ? 'hoje' : n === 1 ? 'amanhã' : n < 0 ? `vencido há ${-n} dia(s)` : `em ${n} dias`);

/** Liga cada comunicação do DJEN ao caso do escritório pelo número do processo (`caso` = pasta ou null). */
export function ligarIntimacoes(itens, escritorio) {
  const casosPorProcesso = new Map();
  if (escritorio) {
    for (const p of listarCasos(escritorio)) {
      for (const proc of lerCaso(p).processos || []) {
        try { casosPorProcesso.set(lerNumeroCnj(proc.numero).numero, p); } catch { /* administrativo */ }
      }
    }
  }
  for (const c of itens) {
    let num = null;
    try { num = lerNumeroCnj(c.processo).numero; } catch { /* sem número */ }
    c.caso = num && casosPorProcesso.has(num) ? casosPorProcesso.get(num) : null;
  }
  return itens;
}

/** Data por extenso com o dia da semana. */
export function diaPorExtenso(iso) {
  const [a, m, d] = iso.split('-').map(Number);
  return `${SEMANA[new Date(Date.UTC(a, m - 1, d)).getUTCDay()]}, ${d} de ${MESES[m - 1]} de ${a}`;
}

/** Saudação pelo horário local. */
export const saudacao = (hora = new Date().getHours()) => (hora < 12 ? 'Bom dia' : hora < 18 ? 'Boa tarde' : 'Boa noite');

/**
 * Monta o relatório do dia.
 * @param {string} escritorio pasta do escritório (com casos/)
 * @param {{ data?: string, config?: object, intimacoes?: object[]|null, erroIntimacoes?: string, desde?: string, hora?: number }} o
 */
export function relatorioDoDia(escritorio, { data, config = {}, intimacoes = null, erroIntimacoes = '', desde = '', hora } = {}) {
  const p = montarPainel(escritorio, { data, janelaDias: JANELA_DIAS });
  const cal = criarCalendario({ justica: config.justica || 'federal', feriadosExtras: config.feriadosExtras || [] });
  const motivoNaoUtil = cal.motivo(p.data);
  const prazos = p.prazos.map((x) => ({ ...x, faltam_interno: x.interno ? paraDia(x.interno) - paraDia(p.data) : null }));
  const urgentes = prazos.filter((x) => x.faltam <= 1 || (x.faltam_interno !== null && x.faltam_interno <= 1));
  const proximos = prazos.filter((x) => !urgentes.includes(x));
  const semConferencia = prazos.filter((x) => !x.conferido_por && x.faltam >= 0);
  const agendaHoje = p.agenda.filter((e) => e.faltam <= 1);
  const agendaSemana = p.agenda.filter((e) => e.faltam > 1);
  const avisos = p.agenda.flatMap((e) => [
    ...(e.faltam <= 7 && e.faltam > 1 && !e.avisado_7d ? [{ ...e, aviso: '7 dias' }] : []),
    ...(e.faltam <= 1 && !e.avisado_1d ? [{ ...e, aviso: '1 dia' }] : []),
  ]);
  const ativos = p.casos.filter((c) => c.etapa !== 'encerrado');
  // Vencida é só a de antes de hoje, como no painel (acaoVencida); a de hoje vai em acoes_hoje (07/12/2026: a Lia
  // repetia o relatório e chamava de vencida a tarefa do dia).
  const acoesVencidas = ativos.filter((c) => c.proxima_acao?.data && paraDia(c.proxima_acao.data) < paraDia(p.data));
  const acoesHoje = ativos.filter((c) => c.proxima_acao?.data && paraDia(c.proxima_acao.data) === paraDia(p.data));
  const semAcao = ativos.filter((c) => !c.proxima_acao?.descricao);
  const decisoes = [
    ...ativos.filter((c) => c.etapa === 'viabilidade' && !c.decisao).map((c) => ({ caso: c.apelido, decisao: 'aceitar, recusar ou planejar (viabilidade)' })),
    ...ativos.filter((c) => c.etapa === 'protocolo').map((c) => ({ caso: c.apelido, decisao: 'peça aprovada pela revisão: conferir, assinar e protocolar' })),
  ];
  const parados = ativos
    .map((c) => ({ ...c, dias: c.atualizado_em ? paraDia(p.data) - paraDia(c.atualizado_em) : null }))
    .filter((c) => c.dias !== null && c.dias >= DIAS_PARADO);
  const comErro = ativos.filter((c) => c.erros.length);
  const whatsapp = filaComNomes(escritorio).filter((f) => !f.resolvido);
  // Alertas da vigia automática (intimações, movimentos) das últimas 24 h; os de prazo já aparecem nas urgências.
  // A intimação SEM CASO já ligada a um caso sai; os dados guardados para ligá-la (texto da comunicação) não seguem adiante.
  const ligadas = intimacoesLigadas(escritorio);
  const vigia = lerAlertas(escritorio, { desde: new Date(Date.now() - 86_400_000).toISOString() })
    .filter((a) => a.tipo !== 'prazo' && !(!a.caso && ligadas.has(String(a.intimacao?.id || ''))))
    .map(({ intimacao, ...a }) => (intimacao?.id ? { ...a, intimacao_id: String(intimacao.id) } : a));
  return {
    data: p.data,
    extenso: diaPorExtenso(p.data),
    saudacao: saudacao(hora),
    advogado: config.advogado || '',
    dia_util: !motivoNaoUtil,
    motivo_nao_util: motivoNaoUtil,
    total_casos: p.total,
    ativos: ativos.length,
    casos: ativos.map((c) => ({ id: c.id, apelido: c.apelido, beneficio: c.beneficio, etapa: c.etapa })),
    por_etapa: Object.fromEntries(Object.entries(p.porEtapa).filter(([, ids]) => ids.length).map(([e, ids]) => [e, ids.length])),
    urgentes, proximos, sem_conferencia: semConferencia,
    agenda_hoje: agendaHoje, agenda_semana: agendaSemana, avisos_pendentes: avisos,
    intimacoes: intimacoes ? { desde, itens: intimacoes, sem_caso: intimacoes.filter((c) => !c.caso).length } : null,
    erro_intimacoes: erroIntimacoes,
    whatsapp,
    vigia,
    decisoes, acoes_vencidas: acoesVencidas, acoes_hoje: acoesHoje, sem_acao: semAcao, parados, com_erro: comErro,
    producao: resumoDaLinha(escritorio, p.data, config),
  };
}

/** O essencial da linha de produção para o relatório (o detalhe completo: adv producao). Nunca derruba o relatório. */
function resumoDaLinha(escritorio, data, config) {
  try {
    const m = medirProducao(escritorio, { data, janela: 30, config });
    return {
      gargalo: m.gargalo,
      acima_do_limite: m.etapas.filter((e) => e.acima_do_limite).map((e) => ({ etapa: e.etapa, em_andamento: e.em_andamento, limite: e.limite })),
      acima_da_meta: m.atrasados.length,
      atrasados: m.atrasados.slice(0, 5),
      vazao: m.vazao, retrabalho: m.retrabalho,
    };
  } catch { return null; }
}

/** Relatório em Markdown, na ordem de urgência. Curto: cada seção só aparece se tiver conteúdo. */
export function relatorioEmMarkdown(r) {
  const l = [];
  l.push(`# ${r.saudacao}${r.advogado ? `, ${r.advogado}` : ''}`, '', `**${r.extenso[0].toUpperCase()}${r.extenso.slice(1)}** · ${r.ativos} caso(s) ativo(s)`);
  if (!r.dia_util) l.push('', `> Hoje não é dia útil para prazos (${r.motivo_nao_util}).`);

  const waUrg = (r.whatsapp || []).filter((f) => f.urgente);
  const nada = !r.urgentes.length && !r.agenda_hoje.length && !r.decisoes.length && !r.acoes_vencidas.length && !(r.acoes_hoje || []).length && !waUrg.length && !(r.vigia || []).length;
  l.push('', '## 1. Urgente');
  if (nada) l.push('', 'Nada urgente hoje.');
  if (r.urgentes.length) {
    l.push('', '| Prazo | Fatal | Interno | Caso | Conferido |', '|---|---|---|---|---|');
    for (const x of r.urgentes) l.push(`| ${x.faltam < 0 ? `**VENCIDO** — ${x.descricao}` : `**${quando(x.faltam)}** — ${x.descricao}`} | ${br(x.vencimento)} | ${x.interno ? `${br(x.interno)}${x.faltam_interno < 0 ? ' (passou)' : x.faltam_interno === 0 ? ' (hoje)' : x.faltam_interno === 1 ? ' (amanhã)' : ''}` : ''} | ${x.caso} | ${x.conferido_por || '**não**'} |`);
  }
  if (r.agenda_hoje.length) {
    l.push('', '**Compromissos de hoje e amanhã:**');
    for (const e of r.agenda_hoje) l.push(`- ${quando(e.faltam)}${e.hora ? ` às ${e.hora}` : ''} — ${e.tipo.replace(/_/g, ' ')} (${e.caso})${e.local ? `, ${e.local}` : ''}`);
  }
  if (r.decisoes.length) {
    l.push('', '**Aguardando a sua decisão:**');
    for (const d of r.decisoes) l.push(`- ${d.caso}: ${d.decisao}`);
  }
  if (waUrg.length) {
    l.push('', '**WhatsApp com prioridade (prazo ou vulnerabilidade):**');
    for (const f of waUrg) l.push(`- ${f.nome || f.contato}: ${f.resumo} (\`adv whatsapp conversa --contato ${f.contato}\`)`);
  }
  if (r.acoes_vencidas.length) {
    l.push('', '**Ações vencidas:**');
    for (const c of r.acoes_vencidas) l.push(`- ${c.apelido}: ${c.proxima_acao.descricao} (desde ${br(c.proxima_acao.data)}${c.proxima_acao.responsavel ? `, ${c.proxima_acao.responsavel}` : ''})`);
  }
  if ((r.acoes_hoje || []).length) {
    l.push('', '**Ações para hoje:**');
    for (const c of r.acoes_hoje) l.push(`- ${c.apelido}: ${c.proxima_acao.descricao}${c.proxima_acao.responsavel ? ` (${c.proxima_acao.responsavel})` : ''}`);
  }

  if ((r.vigia || []).length) {
    l.push('', '**Avisos automáticos (vigia, últimas 24 h):**');
    for (const a of r.vigia.slice(0, 10)) l.push(`- ${a.nivel === 'alto' ? '**' : ''}${a.texto}${a.nivel === 'alto' ? '**' : ''}`);
  }

  l.push('', '## 2. Intimações no DJEN');
  if (r.erro_intimacoes) l.push('', `Não consultado: ${r.erro_intimacoes}`);
  else if (!r.intimacoes) l.push('', 'Não consultado (sem rede ou sem OAB configurada).');
  else if (!r.intimacoes.itens.length) l.push('', `Nenhuma comunicação desde ${br(r.intimacoes.desde)}.`);
  else {
    l.push('', `${r.intimacoes.itens.length} comunicação(ões) desde ${br(r.intimacoes.desde)}${r.intimacoes.sem_caso ? `, **${r.intimacoes.sem_caso} sem caso no escritório**` : ''}:`);
    for (const c of r.intimacoes.itens.slice(0, 10)) l.push(`- ${br(c.disponibilizacao)} · ${c.tribunal} · ${c.processo} · ${c.tipo || ''}${c.caso ? ` → caso ${c.caso.split(/[\\/]/).pop()}` : ' → **sem caso**'}`);
    if (r.intimacoes.itens.length > 10) l.push(`- … e mais ${r.intimacoes.itens.length - 10}`);
    l.push('', 'Os prazos dessas intimações ainda não foram contados: peça "ADV, rotina do escritório".');
  }

  if (r.proximos.length || r.agenda_semana.length || r.avisos_pendentes.length) {
    l.push('', `## 3. Próximos ${JANELA_DIAS} dias`);
    for (const x of r.proximos) l.push(`- Prazo ${quando(x.faltam)} (${br(x.vencimento)}; interno ${br(x.interno)}): ${x.descricao} — ${x.caso}`);
    for (const e of r.agenda_semana) l.push(`- ${br(e.data)}${e.hora ? ` ${e.hora}` : ''}: ${e.tipo.replace(/_/g, ' ')} — ${e.caso}`);
    for (const e of r.avisos_pendentes) l.push(`- Avisar o cliente (${e.aviso} antes) da ${e.tipo.replace(/_/g, ' ')} de ${br(e.data)} — ${e.caso}`);
  }

  const waOutros = (r.whatsapp || []).filter((f) => !f.urgente);
  const pend = [
    ...(waOutros.length ? [`WhatsApp: ${waOutros.length} conversa(s) esperando uma pessoa (adv whatsapp fila)`] : []),
    ...r.sem_conferencia.map((x) => `Prazo sem dupla conferência: ${x.descricao} (${br(x.vencimento)}) — ${x.caso}`),
    ...r.parados.map((c) => `${c.apelido} parado há ${c.dias} dias na etapa ${c.etapa}`),
    ...r.sem_acao.map((c) => `${c.apelido} sem próxima ação definida`),
    ...r.com_erro.map((c) => `${c.apelido}: ${c.erros.length} pendência(s) no verificar (${c.erros[0]}${c.erros.length > 1 ? '; …' : ''})`),
  ];
  if (pend.length) {
    l.push('', '## 4. Pendências da equipe');
    for (const x of pend.slice(0, 12)) l.push(`- ${x}`);
    if (pend.length > 12) l.push(`- … e mais ${pend.length - 12} (painel web: /adv)`);
  }

  const lp = r.producao;
  if (lp && (lp.gargalo || lp.acima_do_limite.length || lp.retrabalho.revisoes)) {
    l.push('', '## 5. Linha de produção (30 dias)');
    for (const e of lp.acima_do_limite) l.push(`- **Fila acima do limite** em ${e.etapa}: ${e.em_andamento} caso(s) para ${e.limite}.`);
    if (lp.gargalo) l.push(`- Gargalo: **${lp.gargalo.etapa}** (${lp.gargalo.acima_da_meta} caso(s) acima da meta; o mais antigo há ${lp.gargalo.maior_idade} dias). Sugestão: "ADV, lote de ${lp.gargalo.etapa}".`);
    for (const a of lp.atrasados) l.push(`- ${a.apelido}: ${a.etapa} há ${a.dias} dias (meta ${a.meta}).`);
    if (lp.acima_da_meta > lp.atrasados.length) l.push(`- … e mais ${lp.acima_da_meta - lp.atrasados.length} acima da meta (adv producao).`);
    l.push(`- Vazão: ${lp.vazao.protocolados} protocolado(s) no período · retrabalho na revisão: ${lp.retrabalho.revisoes ? `${lp.retrabalho.taxa}% (${lp.retrabalho.reprovadas} de ${lp.retrabalho.revisoes})` : 'sem revisões'}.`);
  }

  const etapas = Object.entries(r.por_etapa).map(([e, n]) => `${e} ${n}`).join(' · ');
  if (etapas) l.push('', `**Casos por etapa:** ${etapas}`);
  l.push('', '_Relatório só de leitura: nenhum prazo foi registrado e nada foi enviado. Detalhes: painel web (`/adv`)._');
  return l.join('\n') + '\n';
}
