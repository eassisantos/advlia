// adv cnis
import { existsSync } from 'node:fs';
import { readFileSync, writeFileSync, mkdirSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { ErroAdv } from '../lib/nucleo/erro.mjs';
import { textoDoPdf, lerCnis } from '../lib/fontes/cnis.mjs';
import { gravarJson } from '../lib/escritorio/caso.mjs';
import { pastaCaso, json } from './_comum.mjs';

export default {
  nome: 'cnis',
  uso: 'adv cnis ler <arquivo.pdf|arquivo.txt> --caso <pasta> [--emissao AAAA-MM-DD]',
  faz: 'Extrai o texto do CNIS e grava adv/cnis.txt e adv/cnis-rascunho.json (vínculos e salários a conferir).',
  executar: ({ pos, op }) => {
    if (pos[0] !== 'ler' || !pos[1]) throw new ErroAdv('Use: adv cnis ler <arquivo> --caso <pasta>');
    const pasta = pastaCaso(op);
    const arq = existsSync(resolve(pos[1])) ? resolve(pos[1]) : join(pasta, pos[1]);
    if (!existsSync(arq)) throw new ErroAdv(`Arquivo não encontrado: ${pos[1]} (nem no diretório atual nem na pasta do caso)`);
    const texto = arq.toLowerCase().endsWith('.pdf') ? textoDoPdf(arq) : readFileSync(arq, 'utf8');
    const r = lerCnis(texto, { emissao: op.emissao });
    mkdirSync(join(pasta, 'adv'), { recursive: true });
    writeFileSync(join(pasta, 'adv', 'cnis.txt'), texto);
    gravarJson(join(pasta, 'adv', 'cnis-rascunho.json'), { fonte: arq.split(/[\\/]/).pop(), ...r });
    json(op, r, () => [
      `Rascunho: ${r.periodos.length} vínculo(s), ${r.salarios.length} competência(s) com valor.`,
      ...r.avisos.map((a) => `- ${a}`),
      'Confira cada linha contra o PDF antes de gravar adv/vinculos.json.',
    ].join('\n'));
  },
};
