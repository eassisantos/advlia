// Mapa de provas materiais do trabalho rural por ano (`adv/provas-rurais.json`).
// Informativo: o início de prova material não precisa cobrir ano a ano (TNU, Súmula 14) e pode ser ampliado por prova
// testemunhal (STJ, Súmula 577) — conferir na pesquisa. O mapa mostra onde a prova é fraca, não decide o caso.
import { ErroAdv } from '../nucleo/erro.mjs';
import { partes } from '../nucleo/datas.mjs';

export const TIPOS_DOCUMENTO = ['certidao', 'nota_produtor', 'itr_ccir', 'sindicato', 'contrato_terra', 'escolar', 'saude', 'cadastro_publico', 'autodeclaracao', 'outro'];
export const TITULARES = ['requerente', 'conjuge', 'companheiro', 'pai', 'mae', 'outro_familiar', 'terceiro'];

/** Documentos que, sozinhos, não são início de prova material: autodeclaração e declaração de sindicato (não contemporâneas). */
const FRACOS = new Set(['autodeclaracao', 'sindicato']); // declaração unilateral ou posterior aos fatos

export function normalizarDocumento(d, i) {
  const id = d.id || `d${i + 1}`;
  if (!Number.isInteger(d.ano)) throw new ErroAdv(`Documento ${id}: "ano" deve ser o ano do documento (número)`);
  if (d.tipo && !TIPOS_DOCUMENTO.includes(d.tipo)) throw new ErroAdv(`Documento ${id}: tipo "${d.tipo}" desconhecido`, { tipos: TIPOS_DOCUMENTO });
  if (d.em_nome_de && !TITULARES.includes(d.em_nome_de)) throw new ErroAdv(`Documento ${id}: em_nome_de "${d.em_nome_de}" desconhecido`, { titulares: TITULARES });
  return { ...d, id, tipo: d.tipo || 'outro', em_nome_de: d.em_nome_de || 'requerente' };
}

/**
 * Cobertura dos anos de um período rural pelos documentos.
 * @param {{inicio:string, fim:string}} periodo
 * @param {object[]} documentos
 */
export function coberturaRural(periodo, documentos) {
  const docs = documentos.map(normalizarDocumento);
  const a0 = partes(periodo.inicio).a;
  const a1 = partes(periodo.fim).a;
  const anos = [];
  for (let a = a0; a <= a1; a++) {
    const doAno = docs.filter((d) => d.ano === a);
    const fortes = doAno.filter((d) => !FRACOS.has(d.tipo));
    anos.push({ ano: a, documentos: doAno.map((d) => d.id), prova_material: fortes.length > 0 });
  }
  const semProva = anos.filter((x) => !x.prova_material).map((x) => x.ano);
  let maiorLacuna = 0;
  let atual = 0;
  for (const x of anos) {
    atual = x.prova_material ? 0 : atual + 1;
    maiorLacuna = Math.max(maiorLacuna, atual);
  }
  const avisos = [];
  const primeiroForte = anos.find((x) => x.prova_material)?.ano;
  if (!primeiroForte) avisos.push('Nenhum início de prova material no período: prova só testemunhal não basta (STJ, Súmula 149 — conferir).');
  else if (primeiroForte > a0) avisos.push(`Período começa em ${a0}, mas o documento mais antigo é de ${primeiroForte}: o trecho anterior depende de prova testemunhal robusta (STJ, Súmula 577 — conferir).`);
  if (maiorLacuna >= 3) avisos.push(`Há ${maiorLacuna} anos seguidos sem documento: reforce com testemunhas e documentos de terceiros do grupo familiar.`);
  const deTerceiro = docs.filter((d) => d.em_nome_de === 'terceiro');
  if (deTerceiro.length) avisos.push(`${deTerceiro.length} documento(s) em nome de terceiro fora do grupo familiar: valor probatório baixo.`);
  return {
    periodo: `${a0}–${a1}`,
    anos_total: anos.length,
    anos_com_prova: anos.length - semProva.length,
    anos_sem_prova: semProva,
    maior_lacuna_anos: maiorLacuna,
    documento_mais_antigo: primeiroForte ?? null,
    por_ano: anos,
    avisos,
  };
}
