// adv bpc
import { existsSync } from 'node:fs';
import { join } from 'node:path';
import { ErroAdv } from '../lib/nucleo/erro.mjs';
import { lerJson, gravarResultado } from '../lib/escritorio/caso.mjs';
import { analisarBpc } from '../lib/beneficios/bpc.mjs';
import { pastaCaso, json, brl } from './_comum.mjs';

export default {
  nome: 'bpc',
  uso: 'adv bpc --caso <pasta> [--referencia AAAA-MM-DD] [--gravar]',
  faz: 'BPC/LOAS: grupo familiar (art. 20 §1º), renda por pessoa com exclusões e deduções, 1/4 e 1/2 do salário mínimo, requisito pessoal e pendências cadastrais (CadÚnico 24 meses, biometria, CPF).',
  detalhes: 'Lê adv/familia.json (contrato na referência bpc). --gravar salva adv/bpc.json.',
  executar: ({ op }) => {
    const pasta = pastaCaso(op);
    const arq = join(pasta, 'adv', 'familia.json');
    if (!existsSync(arq)) throw new ErroAdv(`Falta ${arq} (o Especialista em incapacidade e BPC grava a partir da entrevista e do CadÚnico)`);
    const r = analisarBpc(lerJson(arq), { referencia: op.referencia });
    if (op.gravar) gravarResultado(join(pasta, 'adv', 'bpc.json'), r);
    json(op, r, () => [
      `Referência ${r.referencia} (salário mínimo ${brl(r.salario_minimo)}). Grupo: ${r.pessoas} pessoa(s) — ${r.grupo.map((g) => g.parentesco).join(', ')}.`,
      ...(r.fora_do_grupo.length ? [`Fora do grupo: ${r.fora_do_grupo.map((f) => `${f.id} (${f.motivo})`).join('; ')}`] : []),
      `Renda computada ${brl(r.renda_bruta)}${r.deducoes_saude ? ` − deduções ${brl(r.deducoes_saude)}` : ''} → por pessoa ${brl(r.per_capita_com_deducoes)} (1/4 = ${brl(r.limite_um_quarto)}; 1/2 = ${brl(r.limite_meio)}).`,
      `Leitura: ${r.leitura}.`,
      ...r.rendas.filter((x) => !x.computada).map((x) => `- excluída: ${x.membro} ${x.tipo} ${brl(x.valor)} — ${x.motivo}`),
      `Requisito pessoal: ${r.requisito_pessoal.cumpre ? 'sim' : 'não'} — ${r.requisito_pessoal.detalhes.join('; ')}`,
      ...(r.pendencias_cadastrais.length ? ['Pendências cadastrais:', ...r.pendencias_cadastrais.map((x) => `- ${x}`)] : ['Cadastro: sem pendências informadas.']),
      ...r.avisos.map((a) => `! ${a}`),
    ].join('\n'));
  },
};
