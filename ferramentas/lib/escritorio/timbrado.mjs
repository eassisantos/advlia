// PAPEL TIMBRADO DO ESCRITÓRIO (pedido do dono, 06/12/2026, revendo a decisão de 03/12/2026; regras em
// modelos/pecas/LEIA-ME.md, "Papel timbrado"; teste `timbrado`). Uma imagem da página A4 timbrada (PNG ou JPG, o tipo
// conferido pelo conteúdo) e as margens em milímetros de onde o texto começa e termina. Vale para as peças e os
// documentos (não para as mensagens): o editor mostra a folha com o fundo e o "Imprimir / salvar PDF" do navegador sai
// com o timbrado em cada página. O texto dos modelos e das peças não muda; o ZapSign recebe o texto (Markdown), sem fundo.
// Fica em <escritório>/modelos/.timbrado/; a imagem anterior vai para modelos/.versoes/timbrado/ (nada se apaga).
import { copyFileSync, existsSync, mkdirSync, readFileSync, readdirSync, renameSync, rmSync, statSync, writeFileSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { join, resolve } from 'node:path';
import { ErroAdv } from '../nucleo/erro.mjs';
import { registrarHistorico } from './historico.mjs';
import { PASTA_MODELOS_ESCRITORIO } from './pecas.mjs';

export const PASTA_TIMBRADO = '.timbrado';
export const LIMITE_TIMBRADO = 5 * 1024 * 1024;
/** Margens de partida (mm, A4 210 × 297): o texto começa abaixo do cabeçalho e termina acima do rodapé. */
export const MARGENS_PADRAO = Object.freeze({ topo: 40, direita: 20, base: 30, esquerda: 25 });
/** Limites de cada margem (mm): menos que isso a impressora corta; mais, não sobra página para o texto. */
export const MARGEM_MIN = 5;
export const MARGEM_MAX = { topo: 120, base: 120, esquerda: 60, direita: 60 };
/**
 * Onde a imagem fica (LíderHub, "Papel timbrado"): no fundo da página inteira (a folha timbrada), só no cabeçalho (a
 * logo, dentro da margem de cima) ou só no rodapé (os contatos, dentro da margem de baixo). Tamanho só para cabeçalho e
 * rodapé: a largura da imagem em % da folha.
 */
export const POSICOES = ['fundo', 'cabecalho', 'rodape'];
export const TAMANHOS = Object.freeze({ p: 30, m: 50, g: 100 });
/** Grupos de modelo que saem em papel (as mensagens vão pelo WhatsApp, sem timbrado). */
export const GRUPOS_COM_TIMBRADO = ['pecas', 'documentos'];

const pasta = (esc) => join(resolve(esc), PASTA_MODELOS_ESCRITORIO, PASTA_TIMBRADO);
const ficha = (esc) => join(pasta(esc), 'timbrado.json');
const exigirPor = (por) => { if (!String(por || '').trim()) throw new ErroAdv('Informe quem fez (--por "<nome>")'); return String(por).trim(); };

/** Tipo pela assinatura do arquivo (não pela extensão): só PNG e JPG. */
export function tipoDaImagem(bytes) {
  if (bytes.length > 8 && bytes[0] === 0x89 && bytes[1] === 0x50 && bytes[2] === 0x4e && bytes[3] === 0x47) return { ext: 'png', mime: 'image/png' };
  if (bytes.length > 3 && bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff) return { ext: 'jpg', mime: 'image/jpeg' };
  return null;
}
/** Largura e altura em pixels (PNG: IHDR; JPG: primeiro SOF), para avisar quando a imagem não tem proporção de A4. */
export function tamanhoDaImagem(bytes, ext) {
  if (ext === 'png') return { largura: bytes.readUInt32BE(16), altura: bytes.readUInt32BE(20) };
  for (let i = 2; i + 9 < bytes.length;) {
    if (bytes[i] !== 0xff) { i++; continue; }
    const m = bytes[i + 1];
    if (m >= 0xc0 && m <= 0xcf && ![0xc4, 0xc8, 0xcc].includes(m)) return { altura: bytes.readUInt16BE(i + 5), largura: bytes.readUInt16BE(i + 7) };
    i += 2 + bytes.readUInt16BE(i + 2);
  }
  return { largura: 0, altura: 0 };
}

function lerFicha(esc) {
  try { return JSON.parse(readFileSync(ficha(esc), 'utf8')); } catch { return null; }
}
function gravarFicha(esc, f) {
  mkdirSync(pasta(esc), { recursive: true });
  writeFileSync(`${ficha(esc)}.tmp`, JSON.stringify(f, null, 2) + '\n');
  renameSync(`${ficha(esc)}.tmp`, ficha(esc));
}
function validarMargens(m) {
  const out = {};
  for (const k of Object.keys(MARGENS_PADRAO)) {
    const v = Number(m?.[k] ?? MARGENS_PADRAO[k]);
    if (!Number.isFinite(v) || v < MARGEM_MIN || v > MARGEM_MAX[k]) throw new ErroAdv(`Margem ${k} fora do limite: de ${MARGEM_MIN} a ${MARGEM_MAX[k]} mm`);
    out[k] = Math.round(v * 10) / 10;
  }
  return out;
}
function validarPosicao(posicao, tamanho) {
  const p = posicao ?? 'fundo'; const t = tamanho ?? 'm';
  if (!POSICOES.includes(p)) throw new ErroAdv(`Posição do timbrado: ${POSICOES.join(', ')}`);
  if (!(t in TAMANHOS)) throw new ErroAdv(`Tamanho do timbrado: ${Object.keys(TAMANHOS).join(', ')} (pequeno, médio, grande)`);
  return { posicao: p, tamanho: t };
}

/** O timbrado do escritório (sem a imagem) ou { ativo: false }. */
export function lerTimbrado(escritorio) {
  const f = lerFicha(escritorio);
  const pos = { posicao: POSICOES.includes(f?.posicao) ? f.posicao : 'fundo', tamanho: f?.tamanho in TAMANHOS ? f.tamanho : 'm' };
  if (!f?.arquivo || !existsSync(join(pasta(escritorio), f.arquivo))) return { ativo: false, margens: { ...MARGENS_PADRAO, ...(f?.margens || {}) }, ...pos, grupos: GRUPOS_COM_TIMBRADO };
  return { ativo: true, ...f, ...pos, grupos: GRUPOS_COM_TIMBRADO };
}
/** Caminho e tipo da imagem, para o painel servir (só o arquivo da ficha, nunca um caminho vindo de fora). */
export function imagemDoTimbrado(escritorio) {
  const t = lerTimbrado(escritorio);
  if (!t.ativo) throw new ErroAdv('O escritório não tem papel timbrado');
  const caminho = join(pasta(escritorio), t.arquivo);
  return { caminho, mime: t.mime, bytes: statSync(caminho).size, sha256: t.sha256 };
}
/** Guarda a imagem anterior em modelos/.versoes/timbrado/ antes de trocar ou tirar. */
function guardarAnterior(escritorio, t) {
  if (!t.ativo) return null;
  const dir = join(resolve(escritorio), PASTA_MODELOS_ESCRITORIO, '.versoes', 'timbrado');
  mkdirSync(dir, { recursive: true });
  const destino = join(dir, `${new Date().toISOString().replace(/[:.]/g, '-')}.${t.arquivo.split('.').pop()}`);
  copyFileSync(join(pasta(escritorio), t.arquivo), destino);
  return destino;
}

/** Define (ou troca) a imagem do timbrado. As margens ficam as que já estavam (ou as de partida). */
export function definirTimbrado(escritorio, arquivo, { por, nome = '' } = {}) {
  const quem = exigirPor(por);
  let bytes;
  try { bytes = readFileSync(arquivo); } catch { throw new ErroAdv(`Não consegui ler ${arquivo}`); }
  if (bytes.length > LIMITE_TIMBRADO) throw new ErroAdv('Imagem grande demais: até 5 MB');
  const tipo = tipoDaImagem(bytes);
  if (!tipo) throw new ErroAdv('Use uma imagem PNG ou JPG da página timbrada (PDF: exporte a página como imagem)');
  const { largura, altura } = tamanhoDaImagem(bytes, tipo.ext);
  const antes = lerTimbrado(escritorio);
  const anterior = guardarAnterior(escritorio, antes);
  mkdirSync(pasta(escritorio), { recursive: true });
  for (const f of readdirSync(pasta(escritorio))) if (/^timbrado\.(png|jpg)$/.test(f)) rmSync(join(pasta(escritorio), f));
  const destino = `timbrado.${tipo.ext}`;
  writeFileSync(join(pasta(escritorio), destino), bytes);
  const f = { arquivo: destino, mime: tipo.mime, sha256: createHash('sha256').update(bytes).digest('hex'), largura, altura, nome: String(nome).slice(0, 120),
    margens: validarMargens(antes.margens), posicao: antes.posicao, tamanho: antes.tamanho, enviado_por: quem, enviado_em: new Date().toISOString() };
  gravarFicha(escritorio, f);
  registrarHistorico(resolve(escritorio), { por: quem, acao: 'editar', alvo: 'papel timbrado', motivo: antes.ativo ? 'imagem trocada (a anterior ficou em modelos/.versoes/timbrado)' : 'imagem definida' });
  // A4 em pé: 297/210 ≈ 1,414. Mais de 3% de diferença deforma o timbrado no fundo (cabeçalho e rodapé não deformam).
  const proporcao = largura && altura ? altura / largura : 0;
  const aviso = antes.posicao === 'fundo' && proporcao && Math.abs(proporcao - 297 / 210) > 0.04 ? `A imagem tem ${largura} × ${altura} px, que não é a proporção de uma folha A4 em pé (1 : 1,41): o timbrado vai sair esticado.` : '';
  return { ...lerTimbrado(escritorio), anterior, aviso };
}
/** Ajusta onde o texto começa e termina (mm) e, se vier, onde a imagem fica (fundo, cabeçalho, rodapé) e o tamanho. */
export function margensDoTimbrado(escritorio, margens, { por, posicao, tamanho } = {}) {
  const quem = exigirPor(por);
  const t = lerTimbrado(escritorio);
  const novas = validarMargens({ ...t.margens, ...margens });
  const pos = validarPosicao(posicao ?? t.posicao, tamanho ?? t.tamanho);
  gravarFicha(escritorio, { ...(lerFicha(escritorio) || {}), margens: novas, ...pos });
  registrarHistorico(resolve(escritorio), { por: quem, acao: 'editar', alvo: 'papel timbrado', campo: 'margens', para: `${Object.entries(novas).map(([k, v]) => `${k} ${v}`).join(', ')}; ${pos.posicao}${pos.posicao === 'fundo' ? '' : ` ${pos.tamanho}`}` });
  return lerTimbrado(escritorio);
}
/** Tira o timbrado (a imagem vai para modelos/.versoes/timbrado/; as margens ficam para a próxima). */
export function removerTimbrado(escritorio, { por } = {}) {
  const quem = exigirPor(por);
  const t = lerTimbrado(escritorio);
  if (!t.ativo) return { ...t, anterior: null };
  const anterior = guardarAnterior(escritorio, t);
  rmSync(join(pasta(escritorio), t.arquivo), { force: true });
  gravarFicha(escritorio, { margens: t.margens, posicao: t.posicao, tamanho: t.tamanho });
  registrarHistorico(resolve(escritorio), { por: quem, acao: 'excluir', alvo: 'papel timbrado', motivo: 'imagem tirada (ficou em modelos/.versoes/timbrado)' });
  return { ...lerTimbrado(escritorio), anterior };
}
