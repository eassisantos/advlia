// adv producao — a linha de produção do escritório: casos por etapa (contra o limite), há quanto tempo (contra a
// meta), tempo médio, vazão, retrabalho na revisão e gargalo. Com --etapa, a lista de casos de uma etapa para o lote.
import { resolve } from 'node:path';
import { ErroAdv } from '../lib/nucleo/erro.mjs';
import { hojeLocal } from '../lib/nucleo/datas.mjs';
import { ETAPAS } from '../lib/escritorio/caso.mjs';
import { medirProducao, casosDaEtapa, origensDosCasos } from '../lib/escritorio/producao.mjs';
import { listarContatos } from '../lib/atendimento/estado.mjs';
import { carregarConfig } from '../lib/fontes/apis.mjs';
import { json } from './_comum.mjs';

/** "1 dia", "12 dias": nunca "12 d" na tela. Sem número, só o traço. */
const emDias = (n) => (n === '—' ? n : `${n} ${String(n) === '1' ? 'dia' : 'dias'}`);

const br = (iso) => (iso ? iso.split('-').reverse().join('/') : '');

/** Texto da linha (também usado no relatório do dia). */
export function producaoEmTexto(m) {
  const l = [`Linha de produção (últimos ${m.janela} dias)`, ''];
  l.push('| Etapa | Casos (limite) | Há mais tempo | Meta | Acima da meta | Tempo médio |', '|---|---|---|---|---|---|');
  for (const e of m.etapas.filter((x) => x.etapa !== 'encerrado' && (x.em_andamento || x.passagens))) {
    l.push(`| ${e.etapa}${m.gargalo?.etapa === e.etapa ? ' **(gargalo)**' : ''} | ${e.em_andamento}${e.limite != null ? ` (${e.limite})` : ''}${e.acima_do_limite ? ' **ACIMA**' : ''} | ${e.em_andamento ? `${emDias(e.maior_idade)}` : '—'} | ${e.meta != null ? `${emDias(e.meta)}` : '—'} | ${e.acima_da_meta || '—'} | ${e.tempo_medio != null ? `${emDias(String(e.tempo_medio).replace(".", ","))} (${e.passagens})` : '—'} |`);
  }
  l.push('', `Vazão: ${m.vazao.protocolados} protocolado(s), ${String(m.vazao.por_semana).replace(".", ",")} por semana; ${m.vazao.encerrados} encerrado(s).`);
  l.push(`Retrabalho na revisão: ${m.retrabalho.revisoes ? `${m.retrabalho.reprovadas} de ${m.retrabalho.revisoes} voltaram (${m.retrabalho.taxa}%)` : 'nenhuma revisão no período'}.`);
  const r = m.retrabalho;
  if (r.por_agente?.length) {
    const crit = (o) => Object.entries(o).sort((a, b) => b[1] - a[1]).map(([k, n]) => `${k} ${n}`).join(', ');
    l.push('', '| Quem gerou a correção | Correções | Reprovações | Por critério |', '|---|---|---|---|');
    for (const a of r.por_agente) l.push(`| ${a.agente === 'nao_informado' ? 'não informado' : a.agente} | ${a.correcoes} | ${a.reprovacoes} | ${crit(a.criterios)} |`);
    l.push(`Por critério da rubrica: ${crit(r.por_criterio)}.`);
  }
  if (r.sem_registro) l.push(`${r.sem_registro} reprovação(ões) sem registro de quem corrige (anteriores a esta versão ou sem revisao.md).`);
  const pz = m.prazos;
  if (pz) {
    l.push('', `Eficácia (prazos): ${pz.n ? `${pz.taxa_no_prazo}% no prazo (${pz.no_interno} no interno, ${pz.no_fatal} no fatal, n=${pz.n}); ` : 'sem prazo encerrado no período; '}**perdidos: ${pz.perdidos}** (meta 0); ${pz.abertos} aberto(s), ${pz.sem_conferencia} sem dupla conferência.`);
    for (const x of pz.perdidos_lista.slice(0, 5)) l.push(`- PERDIDO: ${x.caso}: ${x.descricao} (${br(x.vencimento)}), ${x.situacao}`);
    if (pz.sem_data) l.push(`${pz.sem_data} prazo(s) cumprido(s) sem data de cumprimento ficaram de fora da taxa.`);
  }
  const df = m.desfechos;
  if (df) {
    const detalhe = Object.entries(df.por_resultado).map(([k, n]) => `${k} ${n}`).join(', ');
    l.push(`Efetividade (desfecho): ${df.base ? `${df.taxa_exito}% de êxito (${df.favoraveis} favorável, ${df.parciais} parcial, ${df.desfavoraveis} desfavorável; n=${df.base}${df.amostra_pequena ? ', amostra pequena: relato, não indicador' : ''})` : 'sem desfecho registrado no período'}${detalhe ? ` · ${detalhe}` : ''}${df.valor_recuperado != null ? ` · recuperado R$ ${df.valor_recuperado.toFixed(2).replace('.', ',')} (${df.casos_com_valor} caso(s) com valor)` : ''}.`);
    if (df.encerrados_sem_desfecho) l.push(`${df.encerrados_sem_desfecho} caso(s) encerrado(s) sem desfecho: registre com "adv caso desfecho".`);
  }
  const bo = m.bola;
  if (bo) {
    const nomeDono = { equipe: 'equipe', advogada: 'advogada', cliente: 'cliente', terceiros: 'terceiros (INSS, Justiça)' };
    l.push('', bo.total_dias ? `Eficiência (onde os casos esperam, ${m.janela} dias, ${bo.total_dias} dias-caso): ${bo.por_dono.filter((d) => d.dias).map((d) => `${nomeDono[d.dono]} ${d.pct}% (${emDias(d.dias)}, ${d.casos} caso(s))`).join(' · ')}.` : 'Eficiência: sem tempo em etapa no período.');
    if (bo.parados_na_advogada.length) l.push(`Esperando a advogada: ${bo.parados_na_advogada.map((x) => `${x.caso} (${x.etapa}, ${emDias(x.dias)})`).join('; ')}.`);
  }
  const ia = m.ia;
  if (ia) {
    l.push(ia.total ? `Chamadas de IA registradas: ${ia.total} em ${ia.casos_com_registro} caso(s) · ${Object.entries(ia.por_modelo).map(([k, n]) => `${k} ${n}`).join(', ')} (${ia.pct_opus}% opus). Conta chamadas, não custo.` : 'Chamadas de IA: nenhuma registrada ("adv caso agente"); o custo real está na conta do Claude.');
  }
  if (m.gargalo) l.push(`Gargalo: ${m.gargalo.etapa} — ${m.gargalo.em_andamento} caso(s)${m.gargalo.limite != null ? ` para limite de ${m.gargalo.limite}` : ''}, ${m.gargalo.acima_da_meta} acima da meta. Sugestão: "ADV, lote de ${m.gargalo.etapa}".`);
  if (m.atrasados.length) l.push('', 'Acima da meta:', ...m.atrasados.slice(0, 10).map((a) => `- ${a.apelido}: ${a.etapa} há ${a.dias} dias (meta ${a.meta}), desde ${br(a.desde)}${a.responsavel ? ` · ${a.responsavel}` : ''}`));
  return l.join('\n');
}

export default {
  nome: 'producao',
  uso: 'adv producao [--janela 90] [--etapa <etapa>] [--escritorio <pasta>] [--json]\nadv producao origens [--escritorio <pasta>] [--json]',
  faz: 'Linha de produção: casos por etapa x limite, tempo na etapa x meta, tempo médio, vazão, retrabalho, prazos cumpridos, desfecho dos casos, onde os casos esperam (equipe, advogada, cliente, terceiros), chamadas de IA e gargalo. --etapa lista os casos da etapa (lote).',
  detalhes: 'Metas e limites são política do escritório (referencias/producao.md): ajuste com "adv config --meta redacao=4 --limite revisao=3". Só leitura.',
  executar: ({ pos, op }) => {
    const config = carregarConfig();
    const escritorio = resolve(op.escritorio || config.escritorio || '');
    if (!op.escritorio && !config.escritorio) throw new ErroAdv('Escritório não configurado: "adv config --escritorio <pasta>"');
    const data = op.data || hojeLocal();
    if (pos[0] === 'origens') {
      const o = origensDosCasos(escritorio, { contatos: listarContatos(escritorio) });
      return json(op, o, () => (o.length ? [
        'De onde vêm os casos (só contagens):', '',
        '| Origem | Anúncio | Contatos | Viraram caso | Contrato assinado | Chegaram ao protocolo |', '|---|---|---|---|---|---|',
        ...o.map((g) => `| ${g.origem} | ${g.anuncio || '—'} | ${g.contatos} | ${g.casos} | ${g.contratados} | ${g.protocolados} |`),
      ].join('\n') : 'Nenhum caso nem contato ainda.'));
    }
    if (op.etapa) {
      if (!ETAPAS.includes(op.etapa)) throw new ErroAdv(`Etapa desconhecida: ${op.etapa} (${ETAPAS.join(', ')})`);
      const lista = casosDaEtapa(escritorio, op.etapa, { data });
      return json(op, lista, () => (lista.length ? [`${lista.length} caso(s) em ${op.etapa}, do mais antigo:`, ...lista.map((c) => `- ${c.apelido} (${c.beneficio || '—'}) há ${c.dias} dia(s) · ${c.pasta}`)].join('\n') : `Nenhum caso em ${op.etapa}.`));
    }
    const m = medirProducao(escritorio, { data, janela: Number(op.janela || 90), config });
    return json(op, m, () => producaoEmTexto(m));
  },
};
