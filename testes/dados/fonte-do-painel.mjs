// Código-fonte do servidor do painel como texto, para os testes que conferem uma regra no código (modularização,
// 0.145.0): o servidor.mjs mais os módulos de servidor/rotas/, na ordem do nome. Assim o teste não depende de em qual
// arquivo a rota mora.
import { readFileSync, readdirSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const PAINEL = join(dirname(fileURLToPath(import.meta.url)), '..', '..', 'painel-web');
const juntar = (principal, pasta) => [readFileSync(join(PAINEL, principal), 'utf8'),
  ...readdirSync(join(PAINEL, pasta)).filter((n) => n.endsWith('.mjs')).sort().map((n) => readFileSync(join(PAINEL, pasta, n), 'utf8'))].join('\n');

export const fonteDoServidor = () => juntar('servidor.mjs', 'servidor/rotas');
export const fonteDasAcoes = () => juntar('servidor/acoes.mjs', 'servidor/acoes');
