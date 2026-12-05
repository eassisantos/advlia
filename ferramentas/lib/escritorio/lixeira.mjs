// LIXEIRA (Lote B de docs/plano-servidor-do-escritorio.md; decisão do dono, 03/12/2026; regras em referencias/caso.md,
// "Editar, excluir e a lixeira"). Excluir não apaga: o caso inteiro, o documento ou o item do caso (anotação, prazo,
// compromisso) vai para <escritório>/lixeira/<id>/, com o registro de quem, quando e de onde (registro.json). Restaurar
// devolve ao lugar. Apagar de vez só a advogada, na lixeira, com a palavra APAGAR (pedido de eliminação de dados, LGPD).
// A lixeira entra no backup. Tudo fica no histórico (historico.jsonl do caso e do escritório).
import { randomBytes } from 'node:crypto';
import { existsSync, mkdirSync, readdirSync, readFileSync, renameSync, rmSync, writeFileSync, cpSync } from 'node:fs';
import { basename, dirname, join, resolve, extname } from 'node:path';
import { ErroAdv } from '../nucleo/erro.mjs';
import { alterarCaso, lerCaso } from './caso.mjs';
import { registrarHistorico } from './historico.mjs';

export const PASTA_LIXEIRA = 'lixeira';
export const TIPOS_LIXEIRA = ['caso', 'documento', 'item'];
export const PALAVRA_APAGAR = 'APAGAR';
export const ID_LIXEIRA = /^l-[0-9a-f]{10}$/;
const REGISTRO = 'registro.json';

const pastaDaLixeira = (esc) => join(resolve(esc), PASTA_LIXEIRA);
const novoId = () => `l-${randomBytes(5).toString('hex')}`;
/** Escritório de uma pasta de caso (<escritório>/casos/<id>). */
export const escritorioDoCaso = (pastaCaso) => dirname(dirname(resolve(pastaCaso)));

/** Move (ou copia e apaga, entre discos). */
function mover(de, para) {
  mkdirSync(dirname(para), { recursive: true });
  try { renameSync(de, para); } catch (e) {
    if (e.code !== 'EXDEV') throw e;
    cpSync(de, para, { recursive: true });
    rmSync(de, { recursive: true, force: true });
  }
}
function gravarRegistro(esc, r) {
  const p = join(pastaDaLixeira(esc), r.id);
  mkdirSync(p, { recursive: true });
  writeFileSync(join(p, REGISTRO), JSON.stringify(r, null, 2) + '\n');
}
function lerRegistro(esc, id) {
  if (!ID_LIXEIRA.test(String(id))) throw new ErroAdv(`Item da lixeira inválido: ${id}`);
  const arq = join(pastaDaLixeira(esc), id, REGISTRO);
  if (!existsSync(arq)) throw new ErroAdv(`Não está na lixeira: ${id}`);
  return JSON.parse(readFileSync(arq, 'utf8'));
}
const exigirPor = (por) => { if (!String(por || '').trim()) throw new ErroAdv('Informe quem fez (--por "<nome>")'); return String(por).trim(); };

/** Caso inteiro para a lixeira (a pasta toda vai junto, com o histórico dele). */
export function casoParaLixeira(pastaCaso, { por, motivo = '' }) {
  const quem = exigirPor(por);
  const pasta = resolve(pastaCaso);
  const caso = lerCaso(pasta);
  const esc = escritorioDoCaso(pasta);
  const id = novoId();
  registrarHistorico(pasta, { por: quem, acao: 'excluir', alvo: `caso ${caso.id}`, motivo });
  mover(pasta, join(pastaDaLixeira(esc), id, 'caso'));
  const r = { id, tipo: 'caso', caso: caso.id, apelido: caso.apelido || caso.id, etapa: caso.etapa, por: quem, em: new Date().toISOString(), motivo: String(motivo).trim() };
  gravarRegistro(esc, r);
  registrarHistorico(esc, { por: quem, acao: 'excluir', alvo: `caso ${caso.id} (lixeira ${id})`, motivo });
  return r;
}

/** Documento do caso (dentro de documentos/) para a lixeira. */
export function documentoParaLixeira(pastaCaso, rel, { por, motivo = '' }) {
  const quem = exigirPor(por);
  const pasta = resolve(pastaCaso);
  const arq = caminhoDoDocumento(pasta, rel);
  const caso = lerCaso(pasta);
  const esc = escritorioDoCaso(pasta);
  const id = novoId();
  mover(arq, join(pastaDaLixeira(esc), id, 'arquivo', basename(arq)));
  const r = { id, tipo: 'documento', caso: caso.id, apelido: caso.apelido || caso.id, rel: normalizar(rel), por: quem, em: new Date().toISOString(), motivo: String(motivo).trim() };
  gravarRegistro(esc, r);
  registrarHistorico(pasta, { por: quem, acao: 'excluir', alvo: `documento ${r.rel} (lixeira ${id})`, motivo });
  return r;
}

/** Item já tirado do caso (anotação, prazo, compromisso): guarda o item para restaurar. Quem tira é lib/escritorio/edicao.mjs. */
export function itemParaLixeira(pastaCaso, { lista, item, por, motivo = '' }) {
  const quem = exigirPor(por);
  const pasta = resolve(pastaCaso);
  const caso = lerCaso(pasta);
  const esc = escritorioDoCaso(pasta);
  const id = novoId();
  const r = { id, tipo: 'item', caso: caso.id, apelido: caso.apelido || caso.id, lista, item, por: quem, em: new Date().toISOString(), motivo: String(motivo).trim() };
  gravarRegistro(esc, r);
  return r;
}

/** O que está na lixeira, o mais recente primeiro (sem o conteúdo dos arquivos). */
export function listarLixeira(escritorio) {
  const p = pastaDaLixeira(escritorio);
  if (!existsSync(p)) return [];
  const out = [];
  for (const id of readdirSync(p).filter((x) => ID_LIXEIRA.test(x))) {
    try { out.push(JSON.parse(readFileSync(join(p, id, REGISTRO), 'utf8'))); } catch { /* registro quebrado */ }
  }
  return out.sort((a, b) => b.em.localeCompare(a.em));
}

/** Devolve ao lugar. Caso: a pasta volta para casos/ (se o id estiver livre). Documento: volta ao caminho (ou com sufixo). */
export function restaurarDaLixeira(escritorio, id, { por }) {
  const quem = exigirPor(por);
  const esc = resolve(escritorio);
  const r = lerRegistro(esc, id);
  const pastaItem = join(pastaDaLixeira(esc), id);
  const pastaCaso = join(esc, 'casos', r.caso);
  if (r.tipo === 'caso') {
    if (existsSync(pastaCaso)) throw new ErroAdv(`Já existe um caso ${r.caso} em casos/: renomeie ou exclua antes de restaurar`);
    mover(join(pastaItem, 'caso'), pastaCaso);
    registrarHistorico(pastaCaso, { por: quem, acao: 'restaurar', alvo: `caso ${r.caso}` });
  } else {
    if (!existsSync(join(pastaCaso, 'caso.json'))) throw new ErroAdv(`O caso ${r.caso} não está em casos/ (está na lixeira?): restaure o caso antes`);
    if (r.tipo === 'documento') {
      let destino = join(pastaCaso, ...r.rel.split('/'));
      if (existsSync(destino)) { const ext = extname(destino); destino = `${destino.slice(0, destino.length - ext.length)} (restaurado)${ext}`; }
      mover(join(pastaItem, 'arquivo', basename(r.rel)), destino);
      registrarHistorico(pastaCaso, { por: quem, acao: 'restaurar', alvo: `documento ${normalizar(destino.slice(pastaCaso.length + 1))}` });
    } else {
      alterarCaso(pastaCaso, (c) => { c[r.lista] = [...(c[r.lista] || []), r.item]; });
      registrarHistorico(pastaCaso, { por: quem, acao: 'restaurar', alvo: `${r.lista}`, para: r.item });
    }
  }
  rmSync(pastaItem, { recursive: true, force: true });
  registrarHistorico(esc, { por: quem, acao: 'restaurar', alvo: `${r.tipo} do caso ${r.caso} (lixeira ${id})` });
  return { ...r, restaurado_por: quem };
}

/** Apaga de vez (sem volta). Só a advogada, com a palavra APAGAR. O histórico guarda que foi apagado, não o conteúdo. */
export function apagarDaLixeira(escritorio, id, { por, confirmar = '' }) {
  const quem = exigirPor(por);
  if (String(confirmar).trim() !== PALAVRA_APAGAR) throw new ErroAdv(`Para apagar de vez, confirme com a palavra ${PALAVRA_APAGAR}`);
  const esc = resolve(escritorio);
  const r = lerRegistro(esc, id);
  rmSync(join(pastaDaLixeira(esc), id), { recursive: true, force: true });
  registrarHistorico(esc, { por: quem, acao: 'apagar', alvo: `${r.tipo} do caso ${r.caso} (lixeira ${id})` });
  return { id, tipo: r.tipo, caso: r.caso, apagado: true };
}

const normalizar = (rel) => String(rel).split(/[\\/]/).filter(Boolean).join('/');
/** Caminho de um documento do caso, só dentro de documentos/ (nada de ../ nem caminho absoluto). */
export function caminhoDoDocumento(pastaCaso, rel) {
  const r = normalizar(rel);
  if (!r.startsWith('documentos/') || r.split('/').some((p) => p === '..' || p === '.') || /^[a-zA-Z]:/.test(r)) throw new ErroAdv(`Documento fora de documentos/: ${rel}`);
  const arq = join(resolve(pastaCaso), ...r.split('/'));
  if (!existsSync(arq)) throw new ErroAdv(`Documento não encontrado: ${r}`);
  return arq;
}
