// Versão do adv (de package.json). Carimbada em todo resultado gravado (`gerado_por`), para o verificador avisar
// quando um JSON do caso foi gravado por versão anterior e precisa ser refeito.
import { readFileSync } from 'node:fs';

export const VERSAO = JSON.parse(readFileSync(new URL('../../../package.json', import.meta.url), 'utf8')).version;
export const CARIMBO = `adv ${VERSAO}`;
