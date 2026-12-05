// Resumo do caso em uma página, gerado na hora a partir do que o caso já guarda (caso.json, os JSON do adv em adv/, o
// inventário de documentos). Nada é escrito à mão: o resumo nunca fica velho, é só refazer. Ordem fixa dos blocos:
// Agora · Prazos e compromissos · O direito em números · Documentos · Linha do tempo · Onde está cada coisa.
// Os números vêm só dos JSON gravados pelo adv, com o comando de origem; o que não foi calculado aparece como "não calculado".
import { existsSync, readFileSync, readdirSync } from 'node:fs';
import { join } from 'node:path';
import { paraDia } from '../nucleo/datas.mjs';
import { lerCaso } from './caso.mjs';
import { lerInventario, conferirDocumentos, TIPOS_DOCUMENTO, PASTAS_DOCUMENTOS } from './documentos.mjs';

export const BLOCOS_RESUMO = ['Agora', 'Prazos e compromissos', 'O direito em números', 'Documentos', 'Linha do tempo', 'Onde está cada coisa'];

const NOMES_ETAPA = {
  contato: 'contato', triagem: 'triagem', viabilidade: 'viabilidade', contratacao: 'contratação', documentos: 'documentos', calculo: 'cálculo',
  estrategia: 'estratégia', pesquisa: 'pesquisa', redacao: 'redação', revisao: 'revisão', protocolo: 'protocolo', acompanhamento: 'acompanhamento',
  pagamento: 'pagamento', encerrado: 'encerrado',
};
/** Arquivos do caso que o resumo aponta, na ordem do trabalho. */
const ARQUIVOS = [
  ['adv/triagem.md', 'triagem'], ['adv/viabilidade.md', 'viabilidade'], ['adv/contratacao.md', 'contratação'], ['adv/documentos.md', 'documentos organizados'],
  ['adv/analise-documental.md', 'análise documental'], ['adv/planejamento.md', 'planejamento'], ['adv/estrategia.md', 'estratégia'], ['adv/pesquisa.md', 'pesquisa'],
  ['adv/revisao.md', 'revisão'], ['adv/financeiro.md', 'financeiro'], ['adv/decisoes.md', 'decisões'],
];

const br = (d) => (d ? String(d).slice(0, 10).split('-').reverse().join('/') : '—');
const reais = (n) => (typeof n === 'number' ? `R$ ${n.toLocaleString('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}` : '—');
function lerSeHouver(arq) {
  try { return existsSync(arq) ? JSON.parse(readFileSync(arq, 'utf8')) : null; } catch { return null; }
}

/** Números do caso, só dos JSON gravados pelo adv (cada linha cita o comando). */
function numeros(pasta, caso) {
  const l = [];
  const calc = lerSeHouver(join(pasta, 'adv', 'calculo.json'));
  for (const cen of ['reconhecido', 'pretendido']) {
    const r = calc?.[cen];
    if (!r?.regras) continue;
    const ja = r.regras.filter((x) => x.cumpre);
    const futuras = r.regras.filter((x) => !x.cumpre && x.previsao?.data).sort((a, b) => a.previsao.data.localeCompare(b.previsao.data));
    if (ja.length) l.push(`Aposentadoria (${cen}): já cumpre ${ja.map((x) => x.nome).join('; ')} (adv planejar)`);
    else if (futuras.length) l.push(`Aposentadoria (${cen}): mais cedo, ${futuras[0].nome} em ${br(futuras[0].previsao.data)} (adv planejar)`);
    else l.push(`Aposentadoria (${cen}): nenhuma regra cumprida nem prevista no horizonte (adv planejar)`);
  }
  const bpc = lerSeHouver(join(pasta, 'adv', 'bpc.json'));
  if (bpc?.per_capita_com_deducoes != null) l.push(`BPC: renda por pessoa ${reais(bpc.per_capita_com_deducoes)} (1/4 = ${reais(bpc.limite_um_quarto)}) — ${bpc.leitura} (adv bpc)`);
  const rural = lerSeHouver(join(pasta, 'adv', 'rural.json'));
  for (const r of rural?.regras || []) if (r) l.push(`${r.nome || r.regra || 'Rural'}: ${r.cumpre ? 'cumpre' : 'não cumpre'}${r.quando ? ` (${r.quando})` : ''} (adv rural)`);
  const mat = lerSeHouver(join(pasta, 'adv', 'maternidade.json'));
  if (mat?.dias) l.push(`Salário-maternidade: ${mat.dias} dias de ${br(mat.inicio)} a ${br(mat.fim)}, ${reais(mat.valor_mensal)} por mês, total estimado ${reais(mat.total_estimado)}; paga ${mat.quem_paga} (adv maternidade)`);
  const atr = lerSeHouver(join(pasta, 'adv', 'atrasados.json'));
  if (atr?.corrigido != null) l.push(`Atrasados: ${reais(atr.corrigido)} corrigidos, ${atr.requisicao}; líquido ao cliente ${reais(atr.liquido_cliente)} (adv atrasados)`);
  const v = caso.decisao_viabilidade;
  if (v?.decisao) l.push(`Viabilidade: ${v.decisao}${v.motivo ? ` — ${v.motivo}` : ''} (${br(v.data)}${v.por ? `, ${v.por}` : ''})`);
  return l.length ? l : ['Nada calculado ainda (adv planejar, bpc, rural, maternidade ou atrasados com --gravar).'];
}

/** Monta o resumo. Devolve { caso, apelido, gerado_em, blocos: [{ titulo, linhas }] } na ordem de BLOCOS_RESUMO. */
export function resumoDoCaso(pasta, { hoje } = {}) {
  const c = lerCaso(pasta);
  const etapa = NOMES_ETAPA[c.etapa] || c.etapa;
  // 1. Agora
  const agora = [`Etapa: ${etapa}${c.responsavel ? ` · responsável ${c.responsavel}` : ''}`];
  if (c.proxima_acao?.descricao) agora.push(`Próxima ação: ${c.proxima_acao.descricao} (${br(c.proxima_acao.data)}${c.proxima_acao.responsavel ? `, ${c.proxima_acao.responsavel}` : ''})${c.proxima_acao.data && paraDia(c.proxima_acao.data) < paraDia(hoje) ? ' — VENCIDA' : ''}`);
  else agora.push('Próxima ação: não definida (adv caso proxima)');
  if (c.etapa === 'viabilidade' && !c.decisao_viabilidade?.decisao) agora.push('Espera a sua decisão: aceitar, recusar ou planejar (viabilidade).');
  if (c.etapa === 'protocolo') agora.push('Espera a sua decisão: peça aprovada pela revisão — conferir, assinar e protocolar.');
  // 2. Prazos e compromissos
  const prazos = (c.prazos || []).filter((p) => !p.cumprido).sort((a, b) => String(a.vencimento).localeCompare(String(b.vencimento)));
  const ate = paraDia(hoje) + 30;
  const agenda = (c.agenda || []).filter((e) => !e.realizado && paraDia(e.data) >= paraDia(hoje) && paraDia(e.data) <= ate).sort((a, b) => `${a.data}${a.hora || ''}`.localeCompare(`${b.data}${b.hora || ''}`));
  const pc = [
    ...prazos.map((p) => `${paraDia(p.vencimento) < paraDia(hoje) ? 'VENCIDO' : `Prazo ${br(p.vencimento)}`}${p.interno ? ` (interno ${br(p.interno)})` : ''} · ${p.descricao} · ${p.conferido_por ? `conferido por ${p.conferido_por}` : 'NÃO CONFERIDO'}`),
    ...agenda.map((e) => `${br(e.data)}${e.hora ? ` ${e.hora}` : ''} · ${String(e.tipo).replace(/_/g, ' ')}${e.local ? ` · ${e.local}` : ''}${e.a_confirmar ? ' · A CONFIRMAR' : ''}`),
  ];
  // 4. Documentos
  const inv = lerInventario(pasta);
  const docs = [];
  if (inv.documentos.length) {
    const conf = conferirDocumentos(pasta, { hoje });
    const porGrupo = {};
    for (const d of inv.documentos.filter((x) => !x.duplicado_de)) {
      const g = TIPOS_DOCUMENTO[d.tipo]?.[0] || 'conferir';
      porGrupo[PASTAS_DOCUMENTOS[g]] = (porGrupo[PASTAS_DOCUMENTOS[g]] || 0) + 1;
    }
    docs.push(`Tem: ${Object.entries(porGrupo).sort().map(([p, n]) => `${p.replace(/^\d+-/, '')} ${n}`).join(' · ')}`);
    if (conf.faltam.length) docs.push(`Falta: ${conf.faltam.join('; ')}`);
    for (const v of conf.vencidos) docs.push(`Vencido: ${v.nome} de ${br(v.data)} (limite ${v.limite} dias)`);
    for (const i of conf.ilegiveis) docs.push(`Ilegível, pedir de novo: ${i.nome}`);
    if (!conf.faltam.length && !conf.vencidos.length && !conf.ilegiveis.length) docs.push('Checklist do benefício completo.');
  } else docs.push('Documentos ainda não organizados (adv documentos / Organizador documental).');
  for (const p of (c.documentos_pendentes || []).filter((x) => !(c.documentos_pendentes_adv || []).includes(x))) docs.push(`Pendente (equipe): ${p}`);
  // 5. Linha do tempo: as 10 últimas passagens e anotações
  const tempo = [
    ...(c.historico || []).map((h, n) => ({ data: h.data, n, t: `${br(h.data)} · ${NOMES_ETAPA[h.de] || h.de} → ${NOMES_ETAPA[h.para] || h.para}${h.nota ? ` · ${h.nota}` : ''}` })),
    ...(c.anotacoes || []).map((a, n) => ({ data: a.data, n: 1000 + n, t: `${br(a.data)} · ${a.texto}${a.por ? ` (${a.por})` : ''}` })),
  ].sort((x, y) => String(x.data).localeCompare(String(y.data)) || x.n - y.n).slice(-10).map((x) => x.t);
  // 6. Onde está cada coisa
  const onde = ARQUIVOS.filter(([f]) => existsSync(join(pasta, f))).map(([f, nome]) => `${nome}: ${f}`);
  const pecas = pecasDo(join(pasta, 'adv', 'pecas'));
  if (pecas.length) onde.push(`peças: ${pecas.map((p) => `adv/pecas/${p}`).join(', ')}`);
  onde.push('documentos: documentos/ (por tipo; inventário em adv/documentos.json)');
  return {
    caso: c.id, apelido: c.apelido || c.id, beneficio: c.beneficio_alvo, gerado_em: hoje,
    blocos: [
      { titulo: 'Agora', linhas: agora },
      { titulo: 'Prazos e compromissos', linhas: pc.length ? pc : ['Nenhum prazo aberto nem compromisso nos próximos 30 dias.'] },
      { titulo: 'O direito em números', linhas: numeros(pasta, c) },
      { titulo: 'Documentos', linhas: docs },
      { titulo: 'Linha do tempo', linhas: tempo.length ? tempo : [`${br(c.criado_em)} · caso aberto`] },
      { titulo: 'Onde está cada coisa', linhas: onde },
    ],
  };
}

/** Peças do caso (sem as notas do redator). */
function pecasDo(pasta) {
  try { return readdirSync(pasta).filter((n) => n.endsWith('.md') && !/^notas?-/.test(n)).sort(); } catch { return []; }
}

/** O resumo em Markdown (adv/resumo.md): tabelas onde há itens do mesmo tipo, listas no resto. */
export function resumoEmMarkdown(r) {
  const l = [`# Resumo — ${r.apelido}`, '', `Gerado em ${br(r.gerado_em)} pelo \`adv caso resumo\` a partir dos arquivos do caso. Não edite: refaça.`];
  for (const b of r.blocos) l.push('', `## ${b.titulo}`, '', ...b.linhas.map((x) => `- ${x}`));
  return `${l.join('\n')}\n`;
}
