// Leitura de uma seção de referencias/<nome>.md, para o agente ler só o que a tarefa pede (economia de contexto).
import { existsSync, readFileSync, readdirSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { ErroAdv } from './erro.mjs';

export const DIR_REFERENCIAS = join(dirname(fileURLToPath(import.meta.url)), '..', '..', '..', 'referencias');
const simples = (t) => t.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim();

/** Títulos (##, ###) de uma referência, com nível e linha. */
export function secoes(nome) {
  const arq = join(DIR_REFERENCIAS, `${nome}.md`);
  if (!/^[a-z0-9-]+$/.test(nome) || !existsSync(arq)) {
    const ha = readdirSync(DIR_REFERENCIAS).filter((f) => f.endsWith('.md')).map((f) => f.slice(0, -3)).join(', ');
    throw new ErroAdv(`Referência "${nome}" não existe. Há: ${ha}`);
  }
  const linhas = readFileSync(arq, 'utf8').split('\n');
  const titulos = [];
  let cerca = false;
  linhas.forEach((l, i) => {
    if (/^```/.test(l)) cerca = !cerca;
    const m = !cerca && /^(#{2,3}) (.+)$/.exec(l);
    if (m) titulos.push({ nivel: m[1].length, titulo: m[2].trim(), linha: i });
  });
  return { linhas, titulos };
}

/** Texto de uma seção (do título até o próximo título de nível igual ou maior). O título casa pelo começo, sem acento. */
export function lerSecao(nome, secao) {
  const { linhas, titulos } = secoes(nome);
  const alvo = simples(secao);
  const t = titulos.find((x) => simples(x.titulo) === alvo) || titulos.find((x) => simples(x.titulo).startsWith(alvo));
  if (!t) throw new ErroAdv(`Seção "${secao}" não existe em ${nome}. Seções: ${titulos.map((x) => x.titulo).join(' · ')}`);
  const fim = titulos.find((x) => x.linha > t.linha && x.nivel <= t.nivel)?.linha ?? linhas.length;
  return { titulo: t.titulo, texto: linhas.slice(t.linha, fim).join('\n').trimEnd() };
}
