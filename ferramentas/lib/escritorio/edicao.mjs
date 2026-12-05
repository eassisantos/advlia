// EDITAR E EXCLUIR (Lote B de docs/plano-servidor-do-escritorio.md; decisão do dono, 03/12/2026; regras em
// referencias/caso.md, "Editar, excluir e a lixeira"). Itens do caso (anotação, prazo, compromisso) e documentos.
// Os itens não têm id: a tela manda a posição e a impressão do item (chaveDoItem); se o item mudou depois de mostrado,
// recusa (como o hash das aprovações). Excluir manda para a lixeira. Tudo vai para o historico.jsonl do caso.
// Prazo com data mudada perde a conferência (precisa conferir de novo) e o prazo interno é recalculado.
import { createHash } from 'node:crypto';
import { existsSync, renameSync, mkdirSync, cpSync, rmSync } from 'node:fs';
import { basename, dirname, extname, join, resolve } from 'node:path';
import { ErroAdv } from '../nucleo/erro.mjs';
import { alterarCaso, lerCaso, prazoInterno, TIPOS_AGENDA, TIPOS_ANOTACAO } from './caso.mjs';
import { criarCalendario } from './prazos.mjs';
import { registrarHistorico } from './historico.mjs';
import { itemParaLixeira, caminhoDoDocumento } from './lixeira.mjs';

const DATA = /^\d{4}-\d{2}-\d{2}$/;
const HORA = /^(\d{2}:\d{2})?$/;
/** Listas editáveis do caso e os campos de cada uma (o resto do item não muda pela edição). */
export const LISTAS_EDITAVEIS = {
  anotacoes: { nome: 'anotação', campos: { texto: { max: 500, obrigatorio: true }, tipo: { opcoes: TIPOS_ANOTACAO } } },
  prazos: { nome: 'prazo', campos: { descricao: { max: 200, obrigatorio: true }, vencimento: { re: DATA, obrigatorio: true }, origem: { max: 200 }, justica: { opcoes: ['federal', 'estadual'] } } },
  agenda: { nome: 'compromisso', campos: { tipo: { opcoes: TIPOS_AGENDA }, data: { re: DATA, obrigatorio: true }, hora: { re: HORA }, local: { max: 200 }, descricao: { max: 300 } } },
};
export const NOMES_LISTA = Object.fromEntries(Object.entries(LISTAS_EDITAVEIS).map(([k, v]) => [k, v.nome]));

/** Impressão do item (10 caracteres do SHA-256 do JSON): a tela manda junto com a posição. */
export const chaveDoItem = (item) => createHash('sha256').update(JSON.stringify(item)).digest('hex').slice(0, 10);

function acharItem(c, lista, indice, chave) {
  if (!LISTAS_EDITAVEIS[lista]) throw new ErroAdv(`Lista "${lista}" não se edita`, { listas: Object.keys(LISTAS_EDITAVEIS) });
  const i = Number(indice);
  const item = Number.isInteger(i) && i >= 0 ? (c[lista] || [])[i] : undefined;
  if (!item) throw new ErroAdv(`Não há ${LISTAS_EDITAVEIS[lista].nome} na posição ${indice}`);
  if (chaveDoItem(item) !== String(chave || '')) throw new ErroAdv(`Esta ${LISTAS_EDITAVEIS[lista].nome} mudou depois de mostrada: a tela foi atualizada, confira de novo`, { mudou: true });
  return i;
}
function conferirCampos(lista, campos) {
  if (!LISTAS_EDITAVEIS[lista]) throw new ErroAdv(`Lista "${lista}" não se edita`, { listas: Object.keys(LISTAS_EDITAVEIS) });
  const defs = LISTAS_EDITAVEIS[lista].campos;
  const out = {};
  const pares = Object.entries(campos || {});
  if (!pares.length) throw new ErroAdv('Nada para mudar');
  for (const [k, v] of pares) {
    const d = defs[k];
    if (!d) throw new ErroAdv(`Campo "${k}" não se edita em ${LISTAS_EDITAVEIS[lista].nome}`, { campos: Object.keys(defs) });
    const t = String(v ?? '').replace(/\s+/g, ' ').trim();
    if (d.obrigatorio && !t) throw new ErroAdv(`${k}: não pode ficar vazio`);
    if (d.max && t.length > d.max) throw new ErroAdv(`${k}: passa de ${d.max} caracteres`);
    if (d.opcoes && t && !d.opcoes.includes(t)) throw new ErroAdv(`${k}: use ${d.opcoes.join(', ')}`);
    if (d.re && !d.re.test(t)) throw new ErroAdv(`${k}: formato inválido ("${t}")`);
    out[k] = t;
  }
  return out;
}

/** Edita um item do caso. Devolve { antes, depois }. */
export function editarItem(pastaCaso, { lista, indice, chave, campos, por }) {
  if (!String(por || '').trim()) throw new ErroAdv('Informe quem editou (--por "<nome>")');
  const novos = conferirCampos(lista, campos);
  const pasta = resolve(pastaCaso);
  const r = alterarCaso(pasta, (c) => {
    const i = acharItem(c, lista, indice, chave);
    const antes = c[lista][i];
    const depois = { ...antes, ...novos };
    if (lista === 'prazos' && (depois.vencimento !== antes.vencimento || depois.justica !== antes.justica)) {
      // Data mudou: o prazo interno é recalculado e a conferência cai (precisa de uma pessoa conferir de novo).
      depois.interno = prazoInterno(depois.vencimento, criarCalendario({ justica: depois.justica || 'federal' }));
      depois.conferido_por = '';
      delete depois.conferido_em;
    }
    if (lista === 'agenda' && (depois.data !== antes.data || depois.hora !== antes.hora)) Object.assign(depois, { avisado_7d: false, avisado_1d: false });
    c[lista][i] = depois;
    if (lista === 'prazos') c.prazos.sort((a, b) => a.vencimento.localeCompare(b.vencimento));
    if (lista === 'agenda') c.agenda.sort((a, b) => `${a.data}${a.hora}`.localeCompare(`${b.data}${b.hora}`));
    return { antes, depois };
  });
  const mudou = Object.keys(novos).filter((k) => r.antes[k] !== r.depois[k]);
  for (const k of mudou) registrarHistorico(pasta, { por, acao: 'editar', alvo: LISTAS_EDITAVEIS[lista].nome, campo: k, de: r.antes[k] ?? '', para: r.depois[k] });
  return { ...r, mudou };
}

/** Tira um item do caso e manda para a lixeira. */
export function excluirItem(pastaCaso, { lista, indice, chave, por, motivo = '' }) {
  if (!String(por || '').trim()) throw new ErroAdv('Informe quem excluiu (--por "<nome>")');
  const pasta = resolve(pastaCaso);
  const item = alterarCaso(pasta, (c) => {
    const i = acharItem(c, lista, indice, chave);
    const [x] = c[lista].splice(i, 1);
    return x;
  });
  const r = itemParaLixeira(pasta, { lista, item, por, motivo });
  registrarHistorico(pasta, { por, acao: 'excluir', alvo: `${LISTAS_EDITAVEIS[lista].nome} (lixeira ${r.id})`, de: item, motivo });
  return r;
}

const NOME_ARQUIVO = /^[^\\/:*?"<>|\0]{1,120}$/;
/** Renomeia um documento na mesma pasta (a extensão fica). */
export function renomearDocumento(pastaCaso, rel, { nome, por }) {
  if (!String(por || '').trim()) throw new ErroAdv('Informe quem renomeou (--por "<nome>")');
  const pasta = resolve(pastaCaso);
  const arq = caminhoDoDocumento(pasta, rel);
  const ext = extname(arq);
  let novo = String(nome || '').trim();
  if (!novo || !NOME_ARQUIVO.test(novo) || novo.startsWith('.')) throw new ErroAdv('Nome inválido (sem / \\ : * ? " < > |, até 120 caracteres)');
  if (ext && !novo.toLowerCase().endsWith(ext.toLowerCase())) novo += ext;
  const destino = join(dirname(arq), novo);
  if (existsSync(destino)) throw new ErroAdv(`Já existe ${novo} nesta pasta`);
  renameSync(arq, destino);
  const de = relDoCaso(pasta, arq); const para = relDoCaso(pasta, destino);
  registrarHistorico(pasta, { por, acao: 'renomear', alvo: 'documento', de, para });
  return { de, para };
}

/** Move um documento para outro caso (para documentos/00-recebidos/ dele: o organizador classifica de novo). */
export function moverDocumento(pastaCaso, rel, { paraCaso, por }) {
  if (!String(por || '').trim()) throw new ErroAdv('Informe quem moveu (--por "<nome>")');
  const pasta = resolve(pastaCaso);
  const arq = caminhoDoDocumento(pasta, rel);
  const destinoCaso = resolve(dirname(pasta), String(paraCaso || ''));
  if (dirname(destinoCaso) !== dirname(pasta) || !existsSync(join(destinoCaso, 'caso.json'))) throw new ErroAdv(`Caso de destino não encontrado: ${paraCaso}`);
  if (destinoCaso === pasta) throw new ErroAdv('O documento já está neste caso');
  const outro = lerCaso(destinoCaso);
  let destino = join(destinoCaso, 'documentos', '00-recebidos', basename(arq));
  if (existsSync(destino)) { const ext = extname(destino); destino = `${destino.slice(0, destino.length - ext.length)} (movido)${ext}`; }
  mkdirSync(dirname(destino), { recursive: true });
  try { renameSync(arq, destino); } catch (e) { if (e.code !== 'EXDEV') throw e; cpSync(arq, destino); rmSync(arq, { force: true }); }
  const de = relDoCaso(pasta, arq); const para = relDoCaso(destinoCaso, destino);
  registrarHistorico(pasta, { por, acao: 'mover', alvo: 'documento', de, para: `${outro.id}: ${para}` });
  registrarHistorico(destinoCaso, { por, acao: 'mover', alvo: 'documento', de: `${lerCaso(pasta).id}: ${de}`, para });
  return { de, para, caso: outro.id };
}
const relDoCaso = (pasta, arq) => arq.slice(pasta.length + 1).split(/[\\/]/).join('/');
