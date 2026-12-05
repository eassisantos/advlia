// Pré-conferência da revisão: a parte mecânica que o Revisor fazia à mão, antes dele, para o Opus ficar com o julgamento.
// Por critério da rubrica (CRITERIOS_REVISAO): conformidade (adv verificar), calculo (peça mais velha que o último
// cálculo), citacoes (abre cada link da pesquisa), prazos (vencido, interno passado, sem conferência) e fatos (etapas
// puladas). Não decide nada: aponta. O Revisor continua refazendo as contas e conferindo fatos por amostra.
import { existsSync, readFileSync, readdirSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { paraDia } from '../nucleo/datas.mjs';
import { lerCaso, verificarCaso, ehNotaDePeca } from './caso.mjs';

/** JSON de cálculo que alimentam a peça (o mais novo deles conta). */
export const JSON_DE_CALCULO = ['calculo.json', 'bpc.json', 'rural.json', 'maternidade.json', 'atrasados.json', 'qualidade.json'];
const ESPERA_MS = 15_000;
const RE_URL = /https?:\/\/[^\s)>\]|"']+/g;

const mtime = (arq) => { try { return statSync(arq).mtimeMs; } catch { return 0; } };

/** Abre um link: ok (2xx/3xx), erro (404/410: não existe), aviso (403, 429, 5xx, tempo esgotado: o Revisor abre). */
async function abrir(url, buscar) {
  try {
    const r = await buscar(url, { method: 'GET', redirect: 'follow', signal: AbortSignal.timeout(ESPERA_MS), headers: { 'User-Agent': 'ADV-preconferencia' } });
    if (r.status < 400) return { estado: 'ok', nota: `abriu (${r.status})` };
    if (r.status === 404 || r.status === 410) return { estado: 'erro', nota: `não existe (${r.status})` };
    return { estado: 'aviso', nota: `não abriu automaticamente (${r.status}): o Revisor abre` };
  } catch (e) {
    return { estado: 'aviso', nota: `sem resposta (${e.name === 'TimeoutError' ? 'tempo esgotado' : e.message}): o Revisor abre` };
  }
}

/**
 * Faz a pré-conferência. Devolve { caso, itens: [{ criterio, estado: ok|aviso|erro, texto }], resumo }.
 * `rede` falso não abre links (só lista); `buscar` é injetável nos testes.
 */
export async function preconferir(pasta, { hoje, rede = true, buscar = fetch } = {}) {
  const caso = lerCaso(pasta);
  const itens = [];
  const item = (criterio, estado, texto) => itens.push({ criterio, estado, texto });

  // conformidade: o verificar inteiro
  const v = verificarCaso(pasta, { data: hoje });
  for (const e of v.erros) item('conformidade', 'erro', e);
  for (const a of v.avisos) item('conformidade', 'aviso', a);
  if (!v.erros.length && !v.avisos.length) item('conformidade', 'ok', 'adv verificar sem erro nem aviso');

  // calculo: a peça foi escrita antes do último cálculo gravado?
  const dirPecas = join(pasta, 'adv', 'pecas');
  const pecas = existsSync(dirPecas) ? readdirSync(dirPecas).filter((f) => f.endsWith('.md') && !ehNotaDePeca(f)) : [];
  const calculos = JSON_DE_CALCULO.filter((f) => existsSync(join(pasta, 'adv', f)));
  if (!pecas.length) item('calculo', 'aviso', 'nenhuma peça em adv/pecas/');
  else if (!calculos.length) item('calculo', 'aviso', 'nenhum cálculo gravado (adv … --gravar): os números da peça não têm de onde ser conferidos');
  else {
    const ultimo = calculos.reduce((a, f) => (mtime(join(pasta, 'adv', f)) > mtime(join(pasta, 'adv', a)) ? f : a));
    for (const p of pecas) {
      if (mtime(join(dirPecas, p)) < mtime(join(pasta, 'adv', ultimo))) item('calculo', 'aviso', `pecas/${p} é anterior ao último cálculo (${ultimo}): os números podem ter mudado; refaça ou confira`);
      else item('calculo', 'ok', `pecas/${p} é posterior aos cálculos (${calculos.join(', ')})`);
    }
  }

  // citacoes: cada link da pesquisa, aberto uma vez
  const arqPesquisa = join(pasta, 'adv', 'pesquisa.md');
  if (existsSync(arqPesquisa)) {
    const urls = [...new Set((readFileSync(arqPesquisa, 'utf8').match(RE_URL) || []).map((u) => u.replace(/[.,;:]+$/, '')))];
    if (!urls.length) item('citacoes', 'aviso', 'pesquisa.md sem nenhum link');
    for (const u of urls) {
      if (!rede) { item('citacoes', 'aviso', `${u} — não aberto (sem rede): o Revisor abre`); continue; }
      const r = await abrir(u, buscar);
      item('citacoes', r.estado, `${u} — ${r.nota}`);
    }
  } else item('citacoes', 'aviso', 'sem adv/pesquisa.md (trilha rápida ou pesquisa não feita)');

  // prazos: abertos, vencidos, internos passados, sem conferência
  const abertos = (caso.prazos || []).filter((p) => !p.cumprido);
  for (const p of abertos) {
    const br = (d) => d.split('-').reverse().join('/');
    if (paraDia(p.vencimento) < paraDia(hoje)) item('prazos', 'erro', `VENCIDO em ${br(p.vencimento)}: ${p.descricao}`);
    else if (p.interno && paraDia(p.interno) < paraDia(hoje)) item('prazos', 'aviso', `prazo interno passou (${br(p.interno)}); fatal ${br(p.vencimento)}: ${p.descricao}`);
    if (!p.conferido_por) item('prazos', 'aviso', `sem dupla conferência: ${p.descricao} (adv caso conferir)`);
    else if (paraDia(p.vencimento) >= paraDia(hoje)) item('prazos', 'ok', `${p.descricao}: fatal ${br(p.vencimento)}, conferido por ${p.conferido_por}`);
  }
  if (!abertos.length) item('prazos', 'ok', 'nenhum prazo aberto');

  // fatos: etapas puladas (o motivo fica no histórico)
  for (const e of caso.etapas_puladas || []) {
    const h = (caso.historico || []).find((x) => String(x.nota || '').includes(`pulou`) && String(x.nota).includes(e));
    item('fatos', 'aviso', `etapa ${e} pulada${h ? `: ${String(h.nota).split(': ').slice(1).join(': ')}` : ' sem motivo no histórico'}`);
  }

  const conta = (e) => itens.filter((x) => x.estado === e).length;
  return { caso: caso.id, hoje, itens, resumo: { erro: conta('erro'), aviso: conta('aviso'), ok: conta('ok') } };
}

/** Relatório em Markdown (adv/pre-revisao.md): o Revisor lê antes da rubrica. */
export function preconferenciaEmMarkdown(r) {
  const sim = { ok: '✔', aviso: '!', erro: '✘' };
  return [
    `# Pré-conferência da revisão — ${r.caso} — ${r.hoje.split('-').reverse().join('/')}`, '',
    `Gerada pelo \`adv revisao preconferir\`: ${r.resumo.erro} erro(s), ${r.resumo.aviso} aviso(s), ${r.resumo.ok} ok. Erro é bloqueante; aviso o Revisor confere.`, '',
    '| Critério | | O que foi visto |', '|---|---|---|',
    ...r.itens.map((i) => `| \`${i.criterio}\` | ${sim[i.estado]} | ${i.texto.replace(/\|/g, '/')} |`), '',
  ].join('\n');
}
