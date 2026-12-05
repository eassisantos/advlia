// adv municipio — município do cliente pelo CEP (ViaCEP + IBGE), para a competência do JEF e da subseção.
import { resolve } from 'node:path';
import { municipioPorCep } from '../lib/fontes/abertos.mjs';
import { atualizarCampos, lerCaso } from '../lib/escritorio/caso.mjs';
import { json } from './_comum.mjs';

export default {
  nome: 'municipio',
  uso: 'adv municipio --cep 00000-000 [--caso <pasta> --gravar] [--json]',
  faz: 'Município, UF e código IBGE pelo CEP (ViaCEP e IBGE), para saber a subseção e o JEF competentes.',
  detalhes: 'O ADV não tem a tabela de subseções: confira no TRF qual subseção atende o município. --caso --gravar preenche cliente.cidade_uf se estiver vazio. Gratuito, sem chave.',
  executar: async ({ op }) => {
    const r = await municipioPorCep(op.cep);
    if (op.caso && op.gravar) {
      const pasta = resolve(String(op.caso));
      if (!lerCaso(pasta).cliente?.cidade_uf) { atualizarCampos(pasta, 'cliente', { cidade_uf: `${r.municipio}/${r.uf}` }); r.gravado = true; }
    }
    return json(op, r, () => `${r.municipio}/${r.uf} (IBGE ${r.ibge})${r.microrregiao ? ` · microrregião ${r.microrregiao}` : ''}${r.mesorregiao ? ` · ${r.mesorregiao}` : ''}\nSubseção e JEF: confira no TRF qual atende ${r.municipio}.${r.gravado ? '\n(cidade gravada no caso)' : ''}`);
  },
};
