// adv organizar — arruma a pasta casos/ do escritório sem IA: pasta de cliente vira caso, arquivo solto vai para
// 00-recebidos (ou 00-entrada/), e diz o que espera o Organizador documental. Só move; nada é apagado.
import { resolve } from 'node:path';
import { ErroAdv } from '../lib/nucleo/erro.mjs';
import { hojeLocal } from '../lib/nucleo/datas.mjs';
import { carregarConfig } from '../lib/fontes/apis.mjs';
import { organizarCasos, resumoDaOrganizacao } from '../lib/escritorio/organizar-casos.mjs';
import { json } from './_comum.mjs';

export default {
  nome: 'organizar',
  uso: 'adv organizar [--escritorio <pasta>] [--seco] [--json]',
  faz: 'Organiza o escritório: 00-entrada/ (área de despejo) e casos/; pastas de cliente viram caso, arquivos soltos vão para 00-recebidos ou 00-entrada/, RESUMO.md na raiz de cada caso; lista o que espera o Organizador documental e as pastas fora do padrão.',
  detalhes: 'Roda sozinho ao abrir a sessão no escritório só se ligado (gancho ao-ligar; adv config --organizar-ao-ligar sim; desligar: nao). Rodado à mão, funciona sempre. Só move, nunca sobrescreve nem apaga arquivo; pasta vazia que sobra é removida. --seco mostra o plano sem mexer. Relatório em relatorios/organizacao-AAAA-MM-DD.md.',
  executar: ({ op }) => {
    const config = carregarConfig();
    if (!op.escritorio && !config.escritorio) throw new ErroAdv('Escritório não configurado: "adv config --escritorio <pasta>"');
    const r = organizarCasos(resolve(op.escritorio || config.escritorio), { seco: Boolean(op.seco), hoje: op.data || hojeLocal() });
    return json(op, r, () => [
      `${r.seco ? 'Plano (nada movido)' : 'Organização'}: ${resumoDaOrganizacao(r)}`,
      ...r.casos_criados.map((c) => `- caso ${c.caso || '(novo)'}: ${c.nome} (${c.beneficio}) de ${c.de}`),
      ...r.movidos.map((m) => `- ${m.de} → ${m.para} (${m.motivo})`),
      ...r.a_revisar.map((a) => `- a revisar: ${a.pasta} — ${a.motivo}`),
      ...(r.fora_do_padrao.length ? [`- fora do padrão AAAA-NNN-nome-beneficio (não renomeadas): ${r.fora_do_padrao.join(', ')}`] : []),
      ...(r.resumos ? [`- RESUMO.md atualizado em ${r.resumos} caso(s)`] : []),
      ...r.a_classificar.map((c) => `- ${c.apelido}: ${c.arquivos} documento(s) para o Organizador documental`),
      ...r.erros.map((e) => `- erro: ${e}`),
      ...(r.relatorio ? [`Relatório: ${r.relatorio}`] : []),
    ].join('\n'));
  },
};
