// adv rural
import { existsSync } from 'node:fs';
import { join } from 'node:path';
import { lerJson, gravarResultado } from '../lib/escritorio/caso.mjs';
import { analisarRural } from '../lib/beneficios/rural.mjs';
import { pastaCaso, vinculosDo, json } from './_comum.mjs';

export default {
  nome: 'rural',
  uso: 'adv rural --caso <pasta> [--der AAAA-MM-DD] [--cenario pretendido|reconhecido] [--lacuna-max 36] [--gravar]',
  faz: 'Aposentadoria rural por idade (60/55, 180 meses no período imediatamente anterior à DER ou ao implemento, Tema 642) e híbrida (idades da EC 103, Tema 1007), com o mapa de provas por ano.',
  detalhes: 'Períodos rurais: tipo segurado_especial ou rural: true em vinculos.json. Provas: adv/provas-rurais.json { documentos: [{id, descricao, ano, tipo, em_nome_de, arquivo}] }.',
  executar: ({ op }) => {
    const pasta = pastaCaso(op);
    const v = vinculosDo(pasta);
    const arqP = join(pasta, 'adv', 'provas-rurais.json');
    const r = analisarRural(v, { der: op.der, provas: existsSync(arqP) ? lerJson(arqP) : null, cenario: op.cenario || 'pretendido', lacunaMax: Number(op['lacuna-max'] || 36) });
    if (op.gravar) gravarResultado(join(pasta, 'adv', 'rural.json'), r);
    json(op, r, () => [
      `Referência ${r.referencia}, cenário ${r.cenario}: ${r.meses_rurais_total} meses rurais no total.`,
      ...r.regras.map((x) => `${x.cumpre ? '✔' : '✘'} ${x.nome}\n    exige: ${x.exigido}\n    ${x.cumpre ? `cumpre${x.pela ? ` pela ${x.pela}` : ''}` : `falta: ${x.faltam.join('; ')}`}${x.previsao ? `\n    ${x.previsao}` : ''}${x.regra === 'rural_idade' ? `\n    janela na DER: ${x.na_der.contados} meses desde ${x.na_der.inicio_janela || '—'}, maior interrupção ${x.na_der.maior_lacuna_meses} meses` : `\n    carência somada: ${x.carencia_somada} (rural ${x.meses_rurais} + urbana ${x.meses_urbanos})`}`),
      ...(r.prova_material ? [`Prova material ${r.prova_material.periodo}: ${r.prova_material.anos_com_prova}/${r.prova_material.anos_total} anos com documento; sem documento: ${r.prova_material.anos_sem_prova.join(', ') || 'nenhum'}.`, ...r.prova_material.avisos.map((a) => `- ${a}`)] : []),
      ...r.avisos.map((a) => `! ${a}`),
    ].join('\n'));
  },
};
