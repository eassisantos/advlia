// SHA-256 do que a advogada aprova: cada arquivo (os bytes) e o conjunto (linhas "hash  nome", como o sha256sum).
// Quem aprova pode mandar o hash que viu (--hash); se o arquivo mudou desde então, a aprovação é recusada.
import { createHash } from 'node:crypto';
import { existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { ErroAdv } from './erro.mjs';

export const sha256 = (dados) => createHash('sha256').update(dados).digest('hex');
export const HASH = /^[0-9a-f]{64}$/;

/** Hash do conjunto: o do arquivo, se for um só; senão o das linhas "hash  nome" na ordem dada. */
export const hashDoPacote = (arquivos) => (arquivos.length === 1 ? arquivos[0].sha256 : sha256(arquivos.map((a) => `${a.sha256}  ${a.nome}\n`).join('')));

/** Hash de arquivos relativos a `pasta`. Arquivo que falta é erro (não se aprova o que não existe). */
export function hashArquivos(pasta, rels) {
  const faltam = rels.filter((rel) => !existsSync(join(pasta, rel)));
  if (faltam.length) throw new ErroAdv(`Falta ${faltam.join(', ')}: não há o que aprovar`, { faltam });
  const arquivos = rels.map((rel) => ({ nome: rel, sha256: sha256(readFileSync(join(pasta, rel))) }));
  return { arquivos, pacote: hashDoPacote(arquivos) };
}

/** Confere o hash que a pessoa viu com o atual. Sem hash informado, não confere (quem aprova pelo terminal vê o arquivo). */
export function conferirHash(informado, atual) {
  if (informado == null || informado === '' || informado === true) return;
  const h = String(informado).trim().toLowerCase();
  if (!HASH.test(h)) throw new ErroAdv('--hash precisa ser um SHA-256 (64 caracteres hexadecimais)');
  if (h !== atual) throw new ErroAdv('O arquivo mudou depois de ser mostrado: o hash não confere. Abra de novo e confira antes de aprovar.', { informado: h, atual });
}
