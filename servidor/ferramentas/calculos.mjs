// Ferramentas MCP de cálculo por benefício: leem a pasta do caso e chamam a mesma lib/ da linha de comando.
import { resolve, join } from 'node:path';
import { existsSync } from 'node:fs';
import { lerJson, lerCaso, verificarCaso } from '../../ferramentas/lib/escritorio/caso.mjs';
import { qualidadeEm } from '../../ferramentas/lib/calculo/qualidade.mjs';
import { calcularAtrasados } from '../../ferramentas/lib/calculo/atrasados.mjs';
import { analisarBpc } from '../../ferramentas/lib/beneficios/bpc.mjs';
import { analisarRural } from '../../ferramentas/lib/beneficios/rural.mjs';
import { analisarMaternidade, FATOS, CATEGORIAS } from '../../ferramentas/lib/beneficios/maternidade.mjs';
import { lerSerie } from '../../ferramentas/lib/fontes/apis.mjs';
import { ErroAdv } from '../../ferramentas/lib/nucleo/erro.mjs';

const LOCAL = { readOnlyHint: true, openWorldHint: false };
const data = { type: 'string', description: 'AAAA-MM-DD' };
const caso = { type: 'string', description: 'Pasta do caso' };
const arquivo = (pasta, nome, obrigatorio = true) => {
  const arq = join(resolve(pasta), 'adv', nome);
  if (!existsSync(arq)) {
    if (obrigatorio) throw new ErroAdv(`Falta ${arq}`);
    return null;
  }
  return lerJson(arq);
};

export function ferramentasDeCalculo() {
  return [
    {
      name: 'adv_verificar_caso',
      description: 'Confere um caso: arquivos das etapas, decisão de viabilidade, contrato, citações sem fonte, julgado na peça fora da pesquisa, veredito, prazos (fatal, interno, conferência) e agenda.',
      inputSchema: { type: 'object', properties: { caso }, required: ['caso'] },
      annotations: LOCAL,
      executar: async (a) => verificarCaso(resolve(a.caso)),
    },
    {
      name: 'adv_qualidade',
      description: 'Qualidade de segurado numa data (Lei 8.213, art. 15): última contribuição, período de graça com acréscimos e data da perda.',
      inputSchema: { type: 'object', properties: { caso, data, desemprego: { type: 'boolean' }, cenario: { type: 'string', enum: ['reconhecido', 'pretendido'] } }, required: ['caso', 'data'] },
      annotations: LOCAL,
      executar: async (a) => qualidadeEm(arquivo(a.caso, 'vinculos.json'), { data: a.data, cenario: a.cenario || 'reconhecido', desempregoRegistrado: Boolean(a.desemprego) }),
    },
    {
      name: 'adv_bpc',
      description: 'BPC/LOAS a partir de <caso>/adv/familia.json: grupo familiar, renda por pessoa com exclusões e deduções, 1/4 e 1/2 do salário mínimo, requisito pessoal, pendências de CadÚnico, biometria e CPF.',
      inputSchema: { type: 'object', properties: { caso, referencia: data }, required: ['caso'] },
      annotations: LOCAL,
      executar: async (a) => analisarBpc(arquivo(a.caso, 'familia.json'), { referencia: a.referencia }),
    },
    {
      name: 'adv_rural',
      description: 'Aposentadoria rural por idade (180 meses no período imediatamente anterior, Tema 642, art. 142) e híbrida (Tema 1007), com mapa de provas por ano (adv/provas-rurais.json).',
      inputSchema: { type: 'object', properties: { caso, der: data, cenario: { type: 'string', enum: ['pretendido', 'reconhecido'] }, lacuna_max: { type: 'number' } }, required: ['caso'] },
      annotations: LOCAL,
      executar: async (a) => analisarRural(arquivo(a.caso, 'vinculos.json'), { der: a.der, provas: arquivo(a.caso, 'provas-rurais.json', false), cenario: a.cenario || 'pretendido', lacunaMax: a.lacuna_max || 36 }),
    },
    {
      name: 'adv_maternidade',
      description: 'Salário-maternidade: período (internação longa, Zika, aborto), qualidade de segurada, valor por categoria, quem paga, prazo de 5 anos e prazo de 30 dias do INSS.',
      inputSchema: { type: 'object', properties: { caso, fato: { type: 'string', enum: FATOS }, data, categoria: { type: 'string', enum: CATEGORIAS }, inicio: data, alta: data, zika: { type: 'boolean' }, remuneracao: { type: 'number' }, der: data, nascimento_mae: data }, required: ['fato', 'data', 'categoria'] },
      annotations: LOCAL,
      executar: async (a) => analisarMaternidade(a.caso ? arquivo(a.caso, 'vinculos.json', false) : null, { ...a, nascimentoMae: a.nascimento_mae }),
    },
    {
      name: 'adv_atrasados',
      description: 'Atrasados estimados (parcelas + 13º com reajustes, INPC até 11/2021 e SELIC depois), prescrição pelo marco, honorários, RPV × precatório e valor da causa com o limite do JEF.',
      inputSchema: { type: 'object', properties: { caso, rmi: { type: 'number' }, dib: data, ate: data, honorarios: { type: 'number' }, ajuizamento: data, marco_prescricao: data }, required: ['rmi', 'dib'] },
      annotations: LOCAL,
      executar: async (a) => {
        const inpc = lerSerie('inpc');
        const selic = lerSerie('selic');
        if (!inpc.ultimo || !selic.ultimo) throw new ErroAdv('Índices não baixados: rode "adv indices atualizar"');
        const contrato = a.caso ? lerCaso(resolve(a.caso)).contrato : null;
        const r = calcularAtrasados({ rmi: a.rmi, dib: a.dib, ate: a.ate || new Date().toISOString().slice(0, 10), inpc: inpc.valores, selic: selic.valores, honorariosPercentual: a.honorarios ?? contrato?.honorarios_percentual ?? 0, ajuizamento: a.ajuizamento || null, marcoPrescricao: a.marco_prescricao || null });
        const { detalhe, ...resumo } = r;
        return resumo;
      },
    },
  ];
}
