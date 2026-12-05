// Ajudantes comuns dos comandos do adv. Só os comandos imprimem; a biblioteca lança ErroAdv.
import { existsSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { ErroAdv } from '../lib/nucleo/erro.mjs';
import { textoTempo } from '../lib/nucleo/datas.mjs';
import { lerJson } from '../lib/escritorio/caso.mjs';

export { VERSAO } from '../lib/nucleo/versao.mjs';

export const pastaCaso = (op) => {
  if (!op.caso) throw new ErroAdv('Informe --caso <pasta do caso>');
  return resolve(String(op.caso));
};
export const vinculosDo = (pasta) => {
  const arq = join(pasta, 'adv', 'vinculos.json');
  if (!existsSync(arq)) throw new ErroAdv(`Falta ${arq} (o Analista documental grava a partir do CNIS)`);
  return lerJson(arq);
};
/** Saída: JSON com --json, texto caso contrário. */
export const json = (op, obj, texto) => console.log(op.json ? JSON.stringify(obj, null, 2) : texto());
export const t = (x) => textoTempo(x);
export const brl = (n) => `R$ ${Number(n).toLocaleString('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
