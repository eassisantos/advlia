// Dados abertos sem chave, só leitura: município pelo CEP (ViaCEP + IBGE Localidades) e precedentes qualificados do STJ
// (Temas.csv do portal de dados abertos, o mais recente, com cache de 24 h). Endpoints em apis.mjs (= referencias/apis.md).
// O resultado do STJ é CANDIDATO: o Pesquisador abre o link oficial (STJ_TEMA_URL) e marca "conferido em" na pesquisa.
import { existsSync, mkdirSync, readFileSync, statSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { ErroAdv } from '../nucleo/erro.mjs';
import { lerCsv } from '../nucleo/csv.mjs';
import { DIR_CACHE, VIACEP_URL, IBGE_LOCALIDADES_URL, STJ_CKAN_URL, STJ_TEMA_URL } from './apis.mjs';

const ESPERA_MS = 30_000;
export const VALIDADE_TEMAS_MS = 24 * 3_600_000;

async function json(url, buscar) {
  let r;
  try { r = await buscar(url, { signal: AbortSignal.timeout(ESPERA_MS) }); } catch (e) { throw new ErroAdv(`Sem resposta de ${new URL(url).host}: ${e.message}`); }
  if (!r.ok) throw new ErroAdv(`${new URL(url).host} respondeu ${r.status}`);
  return JSON.parse(await r.text());
}

/** Município do CEP: { cep, logradouro, bairro, municipio, uf, ibge, mesorregiao, microrregiao }. */
export async function municipioPorCep(cep, { buscar = fetch } = {}) {
  const so = String(cep || '').replace(/\D/g, '');
  if (so.length !== 8) throw new ErroAdv(`CEP inválido: "${cep}" (8 dígitos)`);
  const v = await json(`${VIACEP_URL}/${so}/json/`, buscar);
  if (v.erro) throw new ErroAdv(`CEP ${so} não encontrado no ViaCEP`);
  let meso = '', micro = '';
  try {
    const m = await json(`${IBGE_LOCALIDADES_URL}/municipios/${v.ibge}`, buscar);
    micro = m?.microrregiao?.nome || '';
    meso = m?.microrregiao?.mesorregiao?.nome || '';
  } catch { /* o IBGE é complemento: o município do ViaCEP basta */ }
  return { cep: `${so.slice(0, 5)}-${so.slice(5)}`, logradouro: v.logradouro || '', bairro: v.bairro || '', municipio: v.localidade, uf: v.uf, ibge: v.ibge, mesorregiao: meso, microrregiao: micro };
}

/** Temas do STJ (lista de objetos do Temas.csv), do cache se tiver menos de 24 h. Devolve { temas, atualizado_em, de_cache }. */
export async function temasStj({ atualizar = false, buscar = fetch, cache = join(DIR_CACHE, 'stj-temas.csv') } = {}) {
  const usar = !atualizar && existsSync(cache) && Date.now() - statSync(cache).mtimeMs < VALIDADE_TEMAS_MS;
  if (!usar) {
    const pacote = await json(STJ_CKAN_URL, buscar);
    const recursos = (pacote?.result?.resources || []).filter((r) => /^temas\.csv$/i.test(r.name || '') && r.url);
    if (!recursos.length) throw new ErroAdv('STJ: o portal de dados abertos não listou o Temas.csv');
    const maisNovo = recursos.sort((a, b) => String(b.last_modified || b.created || '').localeCompare(String(a.last_modified || a.created || '')))[0];
    let r;
    try { r = await buscar(maisNovo.url, { signal: AbortSignal.timeout(120_000) }); } catch (e) { throw new ErroAdv(`STJ: não baixou o Temas.csv: ${e.message}`); }
    if (!r.ok) throw new ErroAdv(`STJ: Temas.csv respondeu ${r.status}`);
    mkdirSync(DIR_CACHE, { recursive: true });
    writeFileSync(cache, await r.text());
  }
  return { temas: lerCsv(readFileSync(cache, 'utf8')), atualizado_em: new Date(statSync(cache).mtimeMs).toLocaleDateString('sv'), de_cache: usar };
}

const sem = (s) => String(s || '').normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();

/**
 * Busca nos temas: por número (`tema`), por termos (todos presentes na questão, na tese ou nos assuntos) e só
 * previdenciários (assunto com "previdenci"). Devolve [{ tema, situacao, julgado_em, questao, tese, assuntos, link }].
 */
export function buscarTemas(temas, { tema, termo = '', previdenciario = false, limite = 10 } = {}) {
  const termos = sem(termo).split(/\s+/).filter(Boolean);
  return temas
    .filter((t) => !tema || String(t.numeroPrecedente) === String(tema))
    .filter((t) => !previdenciario || /previdenci/.test(sem(t.Assuntos)))
    .filter((t) => { const x = sem(`${t.questaoSubmetidaAJulgamento} ${t.teseFirmada} ${t.Assuntos}`); return termos.every((p) => x.includes(p)); })
    .sort((a, b) => Number(b.numeroPrecedente) - Number(a.numeroPrecedente))
    .slice(0, limite)
    .map((t) => ({
      tema: Number(t.numeroPrecedente), situacao: t.situacao, julgado_em: t.dataJulgamento || '', questao: t.questaoSubmetidaAJulgamento,
      tese: t.teseFirmada || '', assuntos: t.Assuntos, link: STJ_TEMA_URL(t.numeroPrecedente),
    }));
}
