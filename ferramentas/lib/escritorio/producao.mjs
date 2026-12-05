// Linha de produção do escritório: mede o andamento dos casos pelas etapas a partir do que cada caso já guarda
// (`historico` de etapas e `criado_em`): quantos casos há em cada etapa (contra o limite), há quanto tempo cada um está
// nela (contra a meta), o tempo médio de cada etapa, a vazão por semana, o retrabalho na revisão e o gargalo.
// Metas e limites são POLÍTICA DO ESCRITÓRIO (não regra legal): os padrões abaixo são um ponto de partida, ajustáveis
// por `adv config --meta <etapa>=<dias> --limite <etapa>=<n>`. Fonte única: referencias/producao.md (teste `producao`).
// Só leitura: não muda caso nenhum.
import { ETAPAS, listarCasos, lerCaso } from './caso.mjs';
import { paraDia } from '../nucleo/datas.mjs';
import { medirPrazos, medirDesfechos, medirBola, medirIa, BOLA_PADRAO } from './indicadores.mjs';

/** Dias corridos que um caso deve ficar no máximo em cada etapa (null: etapa que espera terceiros, sem meta). */
export const METAS_PADRAO = {
  contato: 2, triagem: 3, viabilidade: 3, contratacao: 5, documentos: 15, calculo: 3, estrategia: 3, pesquisa: 3,
  redacao: 5, revisao: 2, protocolo: 2, acompanhamento: null, pagamento: null, encerrado: null,
};

/** Casos ao mesmo tempo em cada etapa antes do alerta de fila (null: sem limite). */
export const LIMITES_PADRAO = {
  contato: 10, triagem: 6, viabilidade: 6, contratacao: 8, documentos: 15, calculo: 5, estrategia: 5, pesquisa: 5,
  redacao: 5, revisao: 3, protocolo: 4, acompanhamento: null, pagamento: null, encerrado: null,
};

/** Etapas que contam como "saída" da linha de preparo (o caso foi protocolado). */
export const SAIDA = 'protocolo';
const ordem = (e) => ETAPAS.indexOf(e);
const dias = (de, ate) => paraDia(ate) - paraDia(de);
const media = (xs) => (xs.length ? Math.round((xs.reduce((a, b) => a + b, 0) / xs.length) * 10) / 10 : null);
/** Percentil pelo posto mais próximo (sem interpolar): p50 = mediana, p90 = 9 em cada 10 passagens levaram até isso. */
export const percentil = (xs, p) => { if (!xs.length) return null; const o = [...xs].sort((a, b) => a - b); return o[Math.min(o.length - 1, Math.max(0, Math.ceil((p / 100) * o.length) - 1))]; };

/** Metas e limites em vigor: os padrões com o que a configuração mudou (`producao.metas`, `producao.limites`). */
export function regrasDaLinha(config = {}) {
  const p = config.producao || {};
  return { metas: { ...METAS_PADRAO, ...(p.metas || {}) }, limites: { ...LIMITES_PADRAO, ...(p.limites || {}) }, bola: { ...BOLA_PADRAO, ...(p.bola || {}) } };
}

/** Desde quando o caso está na etapa atual: a última entrada nela no histórico, ou a criação do caso. */
export function entradaNaEtapa(caso) {
  const h = (caso.historico || []).filter((x) => x.para === caso.etapa).at(-1);
  return String(h?.data || caso.criado_em || caso.atualizado_em || '').slice(0, 10);
}

/** Passagens por etapa de um caso: [{ etapa, de, ate }] a partir do histórico (a última fica aberta, sem `ate`). */
export function passagens(caso) {
  const h = caso.historico || [];
  const r = [];
  let etapa = h[0]?.de || caso.etapa;
  let de = String(caso.criado_em || h[0]?.data || '').slice(0, 10);
  for (const x of h) {
    const quando = String(x.data).slice(0, 10);
    if (de && quando >= de) r.push({ etapa, de, ate: quando });
    etapa = x.para;
    de = quando;
  }
  r.push({ etapa, de });
  return r;
}

/**
 * Mede a linha. `data`: hoje (AAAA-MM-DD); `janela`: dias para trás nas médias, vazão e retrabalho.
 * Devolve { data, janela, etapas[], atrasados[], vazao, retrabalho, prazos, desfechos, bola, ia, gargalo, regras }.
 */
export function medirProducao(escritorio, { data, janela = 90, config = {} } = {}) {
  const { metas, limites, bola } = regrasDaLinha(config);
  const desde = new Date((paraDia(data) - janela) * 86_400_000).toISOString().slice(0, 10);
  const casos = listarCasos(escritorio).map((p) => { try { return lerCaso(p); } catch { return null; } }).filter(Boolean);
  const porEtapa = Object.fromEntries(ETAPAS.map((e) => [e, { etapa: e, em_andamento: 0, limite: limites[e], meta: metas[e], acima_da_meta: 0, maior_idade: 0, tempos: [] }]));
  const atrasados = [];
  let saidas = 0, encerrados = 0, revisoes = 0, reprovadas = 0, semRegistro = 0;
  const porAgente = {};
  const porCriterio = {};
  for (const c of casos) {
    const e = porEtapa[c.etapa];
    if (e && c.etapa !== 'encerrado') {
      const entrou = entradaNaEtapa(c);
      const idade = entrou ? Math.max(0, dias(entrou, data)) : 0;
      e.em_andamento++;
      e.maior_idade = Math.max(e.maior_idade, idade);
      if (e.meta != null && idade > e.meta) {
        e.acima_da_meta++;
        atrasados.push({ caso: c.id, apelido: c.apelido || c.id, etapa: c.etapa, desde: entrou, dias: idade, meta: e.meta, responsavel: c.proxima_acao?.responsavel || c.responsavel || '' });
      }
    }
    for (const p of passagens(c)) if (p.ate && p.ate >= desde && porEtapa[p.etapa]) porEtapa[p.etapa].tempos.push(dias(p.de, p.ate));
    for (const x of c.historico || []) {
      const quando = String(x.data).slice(0, 10);
      if (quando < desde || quando > data) continue;
      if (x.para === SAIDA && ordem(x.de) < ordem(SAIDA)) saidas++;
      if (x.para === 'encerrado') encerrados++;
      if (x.de === 'revisao') {
        revisoes++;
        if (ordem(x.para) < ordem('revisao')) {
          reprovadas++;
          // Correções por responsável e por critério (registradas na volta; reprovação antiga, sem registro, não conta).
          const vistos = new Set();
          for (const r of x.reprovacao || []) {
            const a = (porAgente[r.agente] ||= { agente: r.agente, correcoes: 0, reprovacoes: 0, criterios: {} });
            a.correcoes++;
            a.criterios[r.criterio] = (a.criterios[r.criterio] || 0) + 1;
            if (!vistos.has(r.agente)) { a.reprovacoes++; vistos.add(r.agente); }
            porCriterio[r.criterio] = (porCriterio[r.criterio] || 0) + 1;
          }
          if (!x.reprovacao) semRegistro++;
        }
      }
    }
  }
  const etapas = ETAPAS.map((k) => {
    const e = porEtapa[k];
    const { tempos, ...resto } = e;
    return { ...resto, nome: k, tempo_medio: media(tempos), tempo_p50: percentil(tempos, 50), tempo_p90: percentil(tempos, 90), passagens: tempos.length, acima_do_limite: e.limite != null && e.em_andamento > e.limite };
  });
  // Gargalo: a etapa (com meta) que mais segura casos: acima do limite pesa mais; depois, casos acima da meta e a maior idade.
  const candidatos = etapas.filter((e) => e.meta != null && (e.acima_do_limite || e.acima_da_meta > 0));
  const gargalo = candidatos.sort((a, b) => Number(b.acima_do_limite) - Number(a.acima_do_limite) || b.acima_da_meta - a.acima_da_meta || b.maior_idade - a.maior_idade)[0] || null;
  const semanas = Math.max(1, janela / 7);
  return {
    data, janela, desde,
    etapas,
    atrasados: atrasados.sort((a, b) => b.dias - b.meta - (a.dias - a.meta)),
    vazao: { protocolados: saidas, encerrados, por_semana: Math.round((saidas / semanas) * 10) / 10 },
    retrabalho: {
      revisoes, reprovadas, taxa: revisoes ? Math.round((reprovadas / revisoes) * 100) : null,
      // Mais correções primeiro: é onde ajustar agente, modelo de peça ou referência.
      por_agente: Object.values(porAgente).sort((a, b) => b.correcoes - a.correcoes || a.agente.localeCompare(b.agente)),
      por_criterio: porCriterio,
      sem_registro: semRegistro,
    },
    prazos: medirPrazos(casos, { desde, data }),
    desfechos: medirDesfechos(casos, { desde, data }),
    bola: medirBola(casos, { desde, data, passagens, politica: bola }),
    ia: medirIa(casos, { desde, data }),
    gargalo: gargalo ? { etapa: gargalo.etapa, em_andamento: gargalo.em_andamento, limite: gargalo.limite, acima_da_meta: gargalo.acima_da_meta, maior_idade: gargalo.maior_idade } : null,
    regras: { metas, limites, bola },
  };
}

/** Casos de uma etapa, do mais antigo nela para o mais novo (para trabalhar em lote). */
export function casosDaEtapa(escritorio, etapa, { data } = {}) {
  return listarCasos(escritorio).map((p) => { try { return { pasta: p, ...lerCaso(p) }; } catch { return null; } })
    .filter((c) => c && c.etapa === etapa)
    .map((c) => ({ caso: c.id, apelido: c.apelido || c.id, pasta: c.pasta, beneficio: c.beneficio_alvo || '', fase: c.fase || '', desde: entradaNaEtapa(c), dias: data ? Math.max(0, dias(entradaNaEtapa(c) || data, data)) : null, proxima_acao: c.proxima_acao || null }))
    .sort((a, b) => String(a.desde).localeCompare(String(b.desde)));
}

/**
 * De onde vêm os casos: por origem do contato (cliente.origem; anúncio com o título e o id, pelo referral da Meta) e,
 * do atendimento do WhatsApp, os contatos que ainda não viraram caso. Para medir qual canal traz caso fechado, sem
 * nenhum dado do cliente: só contagens. Devolve [{ origem, anuncio, contatos, casos, contratados, protocolados }].
 */
export function origensDosCasos(escritorio, { contatos = [] } = {}) {
  const grupos = new Map();
  const grupo = (origem, anuncio) => {
    const k = `${origem}|${anuncio}`;
    if (!grupos.has(k)) grupos.set(k, { origem, anuncio, contatos: 0, casos: 0, contratados: 0, protocolados: 0 });
    return grupos.get(k);
  };
  const casos = listarCasos(escritorio).map((p) => { try { return lerCaso(p); } catch { return null; } }).filter(Boolean);
  const ids = new Set();
  for (const c of casos) {
    const o = c.origem_contato || {};
    const g = grupo(c.cliente?.origem || 'não informada', o.titulo || o.anuncio_id || '');
    g.contatos++; g.casos++;
    if (c.contrato?.assinado_em) g.contratados++;
    if (ETAPAS.indexOf(c.etapa) >= ETAPAS.indexOf(SAIDA) && c.etapa !== 'encerrado') g.protocolados++;
    else if (c.etapa === 'encerrado' && (c.historico || []).some((h) => h.para === SAIDA)) g.protocolados++;
    ids.add(c.id);
  }
  // contatos do WhatsApp que ainda não viraram caso
  for (const e of contatos) {
    if (e.caso) continue;
    grupo(e.origem?.canal || 'whatsapp', e.origem?.titulo || e.origem?.id || '').contatos++;
  }
  return [...grupos.values()].sort((a, b) => b.contatos - a.contatos || a.origem.localeCompare(b.origem));
}
