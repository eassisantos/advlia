// adv painel
import { pedidosAbertos } from '../lib/escritorio/equipe.mjs';
import { resolve } from 'node:path';
import { montarPainel } from '../lib/escritorio/caso.mjs';
import { ErroAdv } from '../lib/nucleo/erro.mjs';
import { carregarConfig } from '../lib/fontes/apis.mjs';
import { filaComNomes, listarContatos } from '../lib/atendimento/estado.mjs';
import { casosPorTelefone } from '../lib/atendimento/cliente.mjs';
import { relatorioDoAtendimento } from '../lib/atendimento/relatorio.mjs';
import { gerarRelatorio } from './dia.mjs';
import { medirProducao } from '../lib/escritorio/producao.mjs';
import { json } from './_comum.mjs';
import { extrasDoPainelWeb, configDoEscritorio, atendimentoDoEscritorio, rotinasDoEscritorio } from '../lib/escritorio/painel-web.mjs';
import { listarMensagens } from '../lib/atendimento/ferramentas.mjs';
import { lerConfigAtendimento } from '../lib/atendimento/config.mjs';
import { listarModelos } from '../lib/escritorio/pecas.mjs';
import { catalogoDeModelos, catalogoDeCampos } from '../lib/escritorio/modelos-escritorio.mjs';

/**
 * Tudo o que o painel web lê, numa chamada só e sem rede: a pasta do escritório, o relatório do dia, o painel (14 dias),
 * os contatos e a fila do WhatsApp e a linha de produção (90 dias).
 */
export async function dadosDoPainel({ config = carregarConfig(), janela = 14 } = {}) {
  const { r: dia } = await gerarRelatorio({ config, semRede: true });
  const escritorio = resolve(config.escritorio);
  const painel = montarPainel(escritorio, { janelaDias: janela });
  const opcional = (f) => { try { return f(); } catch { return []; } };
  // Item 225: os casos do mesmo telefone (só os ids; o número fica de fora).
  const casosDe = (() => { try { return casosPorTelefone(escritorio); } catch { return () => []; } })();
  const contatos = opcional(() => listarContatos(escritorio).map(({ numero, ...c }) => ({ ...c, casos_do_telefone: casosDe(numero) })));
  const fila = opcional(() => filaComNomes(escritorio).filter((x) => !x.resolvido)
    .sort((a, b) => Number(b.urgente) - Number(a.urgente) || a.em.localeCompare(b.em)));
  const producao = (() => { try { return medirProducao(escritorio, { data: dia.data, janela: 90, config }); } catch { return null; } })();
  const atendimento = (() => { try { return relatorioDoAtendimento(escritorio); } catch { return null; } })();
  return { escritorio, dia, painel, contatos, fila, producao, atendimento };
}

export default {
  nome: 'painel',
  uso: 'adv painel --web --json [--escritorio <pasta>] [--janela 14]',
  faz: 'Os dados do painel web numa chamada só: relatório do dia sem rede, casos, prazos e agenda da janela, contatos e fila do WhatsApp, produção e o que espera a advogada.',
  detalhes: 'Só para o painel web (painel-web/servidor.mjs). Para ver o escritório: o painel web (/adv) ou o relatório do dia (adv dia). Inclui os dias de cada caso na etapa e o texto e o SHA-256 de cada arquivo que espera aprovação.',
  executar: async ({ op }) => {
    if (!op.web) throw new ErroAdv('adv painel só serve ao painel web: use "adv painel --web --json". Para ver o escritório, abra o painel web (/adv) ou rode "adv dia".');
    // --escritorio vale também aqui (o painel web aponta para a pasta que a advogada escolheu); sem ele, o da configuração.
    const config = op.escritorio ? { ...carregarConfig(), escritorio: resolve(String(op.escritorio)) } : carregarConfig();
    const d = await dadosDoPainel({ config, janela: Number(op.janela || 14) });
    d.pedidos = pedidosAbertos(d.escritorio);
    d.web = { ...extrasDoPainelWeb(d.escritorio, { data: d.dia.data }), config: configDoEscritorio(config, d.escritorio), modelos: listarModelos(d.escritorio), modelos_detalhe: catalogoDeModelos(d.escritorio), campos_modelo: catalogoDeCampos(), mensagens: listarMensagens(),
      atendimento: (() => { try { return atendimentoDoEscritorio(lerConfigAtendimento(d.escritorio, { exigir: false })); } catch { return null; } })(), rotinas: rotinasDoEscritorio(d.escritorio) };
    return json(op, d, () => `Escritório ${d.escritorio}: ${d.painel.casos?.length ?? 0} caso(s), ${d.contatos.length} contato(s), ${d.fila.length} na fila.`);
  },
};
