// Anexos da conversa com a Lia (decisão do dono, 03/12/2026; padrão do assistente do LíderHub: o anexo pertence à
// conversa, não ao caso). Regras em referencias/lia.md (o teste painel-web-lia compara).
//
// - Só a advogada anexa (a mesma regra de perguntar: a leitura gasta). Tipo conferido pelo CONTEÚDO, não pela extensão.
// - Antes de a pergunta sair, o anexo fica "solto" (da pessoa, apagado em 24 h se não for usado). Ao perguntar, vai para
//   a pasta da conversa, que só aquela conversa da Lia pode ler. Apagar a conversa apaga os anexos.
// - Fica em .painel-web/lia/anexos/ (local, fora do backup), arquivos 0600. Juntar ao caso é uma ação do painel
//   (`juntar`, pelo `adv documentos receber`), confirmada pela pessoa: a Lia só propõe.
import { existsSync, mkdirSync, readdirSync, readFileSync, renameSync, rmSync, statSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { randomBytes } from 'node:crypto';

export const ID_ANEXO = /^a-[0-9a-f]{12}$/;
const KB = 1024;
const MB = 1024 * KB;
/** Tipos aceitos e limites (LíderHub: imagem 3 MB, texto 200 KB, PDF 10 MB). Áudio e vídeo a Lia não lê: ficam de fora. */
export const TIPOS_ANEXO = {
  pdf: { nome: 'PDF', limite: 10 * MB, mime: 'application/pdf' },
  png: { nome: 'imagem PNG', limite: 3 * MB, mime: 'image/png' },
  jpg: { nome: 'imagem JPG', limite: 3 * MB, mime: 'image/jpeg' },
  webp: { nome: 'imagem WebP', limite: 3 * MB, mime: 'image/webp' },
  gif: { nome: 'imagem GIF', limite: 3 * MB, mime: 'image/gif' },
  txt: { nome: 'texto', limite: 200 * KB, mime: 'text/plain' },
  md: { nome: 'texto Markdown', limite: 200 * KB, mime: 'text/markdown' },
  csv: { nome: 'planilha CSV', limite: 200 * KB, mime: 'text/csv' },
};
export const MAX_ANEXOS = 5;
export const MAX_TOTAL_ANEXOS = 15 * MB;
export const LIMITE_ENVIO_ANEXO = 10 * MB;
export const HORAS_SOLTO = 24;
const fmt = (b) => (b >= MB ? `${(b / MB).toFixed(1).replace('.', ',')} MB` : `${Math.ceil(b / KB)} KB`);
export const ACEITOS = 'PDF (até 10 MB), imagem PNG, JPG, WebP ou GIF (até 3 MB), texto TXT, MD ou CSV (até 200 KB)';
const recusa = (status, code, message) => Object.assign(new Error(message), { status, code });

/** Tipo pelo conteúdo (assinatura do arquivo); texto só se for UTF-8 sem byte nulo. A extensão só escolhe entre txt/md/csv. */
export function tipoPeloConteudo(buf, nome = '') {
  const b = Buffer.isBuffer(buf) ? buf : Buffer.from(buf || []);
  if (!b.length) return null;
  const ini = (s) => b.subarray(0, s.length).equals(Buffer.from(s, 'latin1'));
  if (ini('%PDF-')) return 'pdf';
  if (ini('\x89PNG\r\n\x1a\n')) return 'png';
  if (b[0] === 0xff && b[1] === 0xd8 && b[2] === 0xff) return 'jpg';
  if (ini('GIF87a') || ini('GIF89a')) return 'gif';
  if (ini('RIFF') && b.subarray(8, 12).toString('latin1') === 'WEBP') return 'webp';
  if (b.includes(0)) return null;
  try { new TextDecoder('utf-8', { fatal: true }).decode(b); } catch { return null; }
  const ext = String(nome).toLowerCase().match(/\.(md|csv)$/)?.[1];
  return ext || 'txt';
}

/** Nome para mostrar e para juntar ao caso: sem pasta nem caractere de controle, até 120 caracteres. */
export const nomeDoAnexo = (nome) => String(nome || '').split(/[\\/]/).pop().normalize('NFC').replace(/[\u0000-\u001f<>:"|?*]+/g, ' ').replace(/\s+/g, ' ').trim().slice(0, 120) || 'anexo';

export function criarAnexos(escritorio, { agora = () => Date.now() } = {}) {
  const base = join(escritorio, '.painel-web', 'lia', 'anexos');
  const soltos = join(base, '_soltos');
  const pastaDaConversa = (conversa) => join(base, conversa);
  const lerMeta = (arq) => { try { return JSON.parse(readFileSync(arq, 'utf8')); } catch { return null; } };
  const gravarMeta = (arq, m) => writeFileSync(arq, JSON.stringify(m), { mode: 0o600 });

  /** Apaga os soltos com mais de 24 h (anexados e não enviados). */
  function limparSoltos() {
    if (!existsSync(soltos)) return 0;
    let n = 0;
    for (const f of readdirSync(soltos).filter((x) => x.endsWith('.json'))) {
      const m = lerMeta(join(soltos, f));
      if (!m || agora() - Date.parse(m.em) > HORAS_SOLTO * 3600_000) {
        rmSync(join(soltos, f), { force: true });
        if (m?.arquivo) rmSync(join(soltos, m.arquivo), { force: true });
        n++;
      }
    }
    return n;
  }

  return {
    pastaDaConversa,
    limparSoltos,
    /** Guarda um anexo solto da pessoa; recusa tipo fora da lista e tamanho acima do limite do tipo. */
    guardar({ nome, bytes, login }) {
      const b = Buffer.isBuffer(bytes) ? bytes : Buffer.from(bytes || []);
      const tipo = tipoPeloConteudo(b, nome);
      if (!tipo) throw recusa(415, 'tipo', `Tipo não aceito. Use ${ACEITOS}.`);
      const t = TIPOS_ANEXO[tipo];
      if (b.length > t.limite) throw recusa(413, 'tamanho', `Arquivo grande demais: ${t.nome} até ${fmt(t.limite)}.`);
      limparSoltos();
      mkdirSync(soltos, { recursive: true, mode: 0o700 });
      const id = `a-${randomBytes(6).toString('hex')}`;
      const m = { id, nome: nomeDoAnexo(nome), tipo, bytes: b.length, login: String(login || ''), em: new Date(agora()).toISOString(), arquivo: `${id}.${tipo}` };
      writeFileSync(join(soltos, m.arquivo), b, { mode: 0o600 });
      gravarMeta(join(soltos, `${id}.json`), m);
      return { id, nome: m.nome, tipo, bytes: m.bytes };
    },
    /** Confere os ids (da pessoa, soltos, até 5 e 15 MB) sem mexer em nada. */
    conferir(ids, login) {
      const l = [...new Set((Array.isArray(ids) ? ids : []).map(String))];
      if (l.length > MAX_ANEXOS) throw recusa(400, 'anexos', `Até ${MAX_ANEXOS} anexos por mensagem.`);
      const metas = l.map((id) => {
        const m = ID_ANEXO.test(id) ? lerMeta(join(soltos, `${id}.json`)) : null;
        if (!m || m.login !== String(login || '') || !existsSync(join(soltos, m.arquivo))) throw recusa(404, 'anexo', 'Anexo não encontrado (anexe de novo).');
        return m;
      });
      if (metas.reduce((t, m) => t + m.bytes, 0) > MAX_TOTAL_ANEXOS) throw recusa(413, 'anexos', `Os anexos somam mais de ${fmt(MAX_TOTAL_ANEXOS)} numa mensagem.`);
      return metas;
    },
    /** Leva os anexos conferidos para a pasta da conversa. Devolve [{ id, nome, tipo, bytes, caminho }]. */
    prender(metas, conversa) {
      if (!metas.length) return [];
      const dir = pastaDaConversa(conversa);
      mkdirSync(dir, { recursive: true, mode: 0o700 });
      return metas.map((m) => {
        renameSync(join(soltos, m.arquivo), join(dir, m.arquivo));
        rmSync(join(soltos, `${m.id}.json`), { force: true });
        gravarMeta(join(dir, `${m.id}.json`), { ...m, conversa });
        return { id: m.id, nome: m.nome, tipo: m.tipo, bytes: m.bytes, caminho: join(dir, m.arquivo) };
      });
    },
    /** Caminho de um anexo da conversa (para juntar ao caso); null se não for dela. */
    daConversa(conversa, id) {
      if (!ID_ANEXO.test(String(id || ''))) return null;
      const m = lerMeta(join(pastaDaConversa(conversa), `${id}.json`));
      if (!m || m.conversa !== conversa) return null;
      const caminho = join(pastaDaConversa(conversa), m.arquivo);
      return existsSync(caminho) && statSync(caminho).isFile() ? { ...m, caminho } : null;
    },
    apagarConversa(conversa) { rmSync(pastaDaConversa(conversa), { recursive: true, force: true }); },
  };
}
