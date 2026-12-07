// Indicadores de eficácia (cumprir o que importa: prazos) e de efetividade (resultado real: desfecho dos casos),
// calculados do que cada caso já guarda. Só leitura. Definições e metas: referencias/producao.md (seção Indicadores).
// Nunca estima: sem dado, devolve null e o `n` (quantos casos sustentam o número).
import { DESFECHOS } from './caso.mjs';
import { paraDia } from '../nucleo/datas.mjs';

/** Abaixo disto a taxa de êxito é só um relato dos casos, não um indicador (o painel avisa). */
export const AMOSTRA_MINIMA = 10;

const pct = (a, b) => (b > 0 ? Math.round((a / b) * 100) : null);

/**
 * Prazos com vencimento na janela [desde, data] (cumpridos ou vencidos) e os abertos hoje.
 *  - no_interno: cumprido até o prazo interno; no_fatal: depois do interno, até o fatal.
 *  - perdidos: cumprido depois do fatal ou vencido sem cumprir. Meta: 0 (referência `controladoria`).
 *  - sem_data: marcado como cumprido sem data (anterior ao registro da data): não entra na taxa.
 *  - abertos / sem_conferencia: prazos ainda a cumprir e quantos deles sem a dupla conferência.
 */
export function medirPrazos(casos, { desde, data }) {
  const r = { no_interno: 0, no_fatal: 0, perdidos: 0, sem_data: 0, abertos: 0, sem_conferencia: 0, perdidos_lista: [] };
  for (const c of casos) {
    for (const p of c.prazos || []) {
      if (!p.vencimento) continue;
      const nome = { id: c.id, caso: c.apelido || c.id, descricao: p.descricao, vencimento: p.vencimento };
      if (!p.cumprido) {
        if (p.vencimento >= data) { r.abertos++; if (!p.conferido_por) r.sem_conferencia++; continue; }
        if (p.vencimento >= desde) { r.perdidos++; r.perdidos_lista.push({ ...nome, situacao: 'vencido sem cumprir' }); }
        continue;
      }
      if (p.vencimento < desde || p.vencimento > data) continue;
      const em = String(p.cumprido_em || '').slice(0, 10);
      if (!em) { r.sem_data++; continue; }
      if (em > p.vencimento) { r.perdidos++; r.perdidos_lista.push({ ...nome, situacao: `cumprido em ${em}, depois do fatal` }); }
      else if (p.interno && em <= p.interno) r.no_interno++;
      else r.no_fatal++;
    }
  }
  const n = r.no_interno + r.no_fatal + r.perdidos;
  return { ...r, n, taxa_no_prazo: pct(r.no_interno + r.no_fatal, n), taxa_no_interno: pct(r.no_interno, n), meta_perdidos: 0 };
}

/**
 * Desfecho dos casos com `desfecho.em` na janela. Taxa de êxito = favoráveis / (favoráveis + parciais + desfavoráveis);
 * desistência e arquivamento não entram. `amostra_pequena` quando a base tem menos de AMOSTRA_MINIMA casos.
 * `encerrados_sem_desfecho` olha todos os casos (sem janela): é o que falta registrar.
 */
export function medirDesfechos(casos, { desde, data }) {
  const por_resultado = {};
  const porBen = {};
  let favoraveis = 0, parciais = 0, desfavoraveis = 0, neutros = 0, valor = 0, comValor = 0;
  let encerradosSem = 0;
  for (const c of casos) {
    if (c.etapa === 'encerrado' && !c.desfecho) encerradosSem++;
    const d = c.desfecho;
    if (!d || !DESFECHOS[d.resultado]) continue;
    const em = String(d.em || '').slice(0, 10);
    if (!em || em < desde || em > data) continue;
    por_resultado[d.resultado] = (por_resultado[d.resultado] || 0) + 1;
    const tipo = DESFECHOS[d.resultado];
    if (tipo === 'neutro') { neutros++; continue; }
    const b = (porBen[c.beneficio_alvo || 'outro'] ||= { beneficio: c.beneficio_alvo || 'outro', base: 0, favoraveis: 0 });
    b.base++;
    if (tipo === 'favoravel') { favoraveis++; b.favoraveis++; } else if (tipo === 'parcial') parciais++; else desfavoraveis++;
    if (tipo !== 'desfavoravel' && Number.isFinite(d.valor)) { valor += d.valor; comValor++; }
  }
  const base = favoraveis + parciais + desfavoraveis;
  return {
    total: base + neutros, base, favoraveis, parciais, desfavoraveis, neutros, por_resultado,
    taxa_exito: pct(favoraveis, base), amostra_pequena: base < AMOSTRA_MINIMA,
    por_beneficio: Object.values(porBen).map((b) => ({ ...b, taxa: pct(b.favoraveis, b.base) })).sort((a, b) => b.base - a.base || a.beneficio.localeCompare(b.beneficio)),
    valor_recuperado: comValor ? Math.round(valor * 100) / 100 : null, casos_com_valor: comValor,
    encerrados_sem_desfecho: encerradosSem,
  };
}

/** Quem tem a bola em cada etapa (política do escritório, não medição): ajustável por `adv config --bola etapa=dono`. */
export const DONOS = ['equipe', 'advogada', 'cliente', 'terceiros'];
export const BOLA_PADRAO = {
  contato: 'equipe', triagem: 'equipe', viabilidade: 'advogada', contratacao: 'advogada', documentos: 'cliente',
  calculo: 'equipe', estrategia: 'equipe', pesquisa: 'equipe', redacao: 'equipe', revisao: 'equipe', protocolo: 'advogada',
  acompanhamento: 'terceiros', pagamento: 'terceiros', encerrado: null,
};

/**
 * Eficiência: quanto tempo (dias-caso) os casos passaram com cada um (equipe, advogada, cliente, terceiros), pela etapa em
 * que estavam (`passagens` do histórico) e a política `bola`. Mostra onde o caso espera, não quem "demora": etapa de
 * terceiros (INSS, Justiça) é tempo que ninguém do escritório controla. `parados_na_advogada`: casos abertos hoje numa
 * etapa dela, há mais tempo primeiro.
 */
export function medirBola(casos, { desde, data, passagens, politica = BOLA_PADRAO }) {
  const dias = Object.fromEntries(DONOS.map((d) => [d, { dono: d, dias: 0, ids: new Set() }]));
  const parados = [];
  for (const c of casos) {
    const ps = passagens(c);
    for (const p of ps) {
      const dono = politica[p.etapa];
      if (!dono || !dias[dono]) continue;
      const ini = p.de && p.de > desde ? p.de : desde;
      const fim = p.ate && p.ate < data ? p.ate : data;
      const n = Math.max(0, paraDia(fim) - paraDia(ini));
      if (n > 0) { dias[dono].dias += n; dias[dono].ids.add(c.id); }
    }
    const atual = ps.at(-1);
    if (atual && c.etapa !== 'encerrado' && politica[atual.etapa] === 'advogada' && atual.de) {
      parados.push({ id: c.id, caso: c.apelido || c.id, etapa: atual.etapa, dias: Math.max(0, paraDia(data) - paraDia(atual.de)) });
    }
  }
  const total = DONOS.reduce((a, d) => a + dias[d].dias, 0);
  return {
    total_dias: total,
    por_dono: DONOS.map((d) => ({ dono: d, dias: dias[d].dias, casos: dias[d].ids.size, pct: pct(dias[d].dias, total) })),
    parados_na_advogada: parados.filter((x) => x.dias > 0).sort((a, b) => b.dias - a.dias).slice(0, 5),
    politica,
  };
}

/**
 * Eficiência: chamadas de agente registradas (`adv caso agente`) na janela, por modelo, agente e etapa. Conta chamadas, não
 * custo: o ADV não vê os tokens (o custo real está na conta do Claude). Sem registro, nada é estimado.
 */
export function medirIa(casos, { desde, data }) {
  const por_modelo = {}, por_etapa = {};
  const agentes = {};
  const comRegistro = new Set();
  // Item 341 (0.143.0): cada chamada (dia, modelo, agente), para a tela escolher 7, 30 ou 90 dias sem pedir de novo.
  const registros = [];
  let total = 0;
  for (const c of casos) {
    for (const x of c.ia || []) {
      if (!x.em || x.em < desde || x.em > data) continue;
      total++;
      registros.push([x.em, x.modelo, x.agente]);
      comRegistro.add(c.id);
      por_modelo[x.modelo] = (por_modelo[x.modelo] || 0) + 1;
      por_etapa[x.etapa] = (por_etapa[x.etapa] || 0) + 1;
      const a = (agentes[x.agente] ||= { agente: x.agente, chamadas: 0, modelos: {} });
      a.chamadas++;
      a.modelos[x.modelo] = (a.modelos[x.modelo] || 0) + 1;
    }
  }
  return {
    total, casos_com_registro: comRegistro.size, por_modelo, por_etapa,
    por_agente: Object.values(agentes).sort((a, b) => b.chamadas - a.chamadas || a.agente.localeCompare(b.agente)),
    pct_opus: pct(por_modelo.opus || 0, total),
    registros: registros.sort((a, b) => a[0].localeCompare(b[0])).slice(-3000),
  };
}
