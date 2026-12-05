// adv automacoes — a IA automática do escritório (Lote C; regras em referencias/automacoes.md). A IA anda até o próximo
// portão e para. "passo" faz o que não é IA (organizar, avançar etapa, deixar pedidos) e devolve os pedidos que o
// executor do painel roda; "config" liga, desliga e ajusta (no painel, só a advogada). Desligada por padrão.
import { resolve } from 'node:path';
import { ErroAdv } from '../lib/nucleo/erro.mjs';
import { carregarConfig, gravarConfig } from '../lib/fontes/apis.mjs';
import { passoDasAutomacoes, configDasAutomacoes, mudarConfig, lerEstado, gastoDoDia, GATILHOS } from '../lib/escritorio/automacoes.mjs';
import { json } from './_comum.mjs';
import { hojeLocal } from '../lib/nucleo/datas.mjs';

const escritorioDe = (op, config) => {
  const e = op.escritorio || config.escritorio;
  if (!e) throw new ErroAdv('Escritório não configurado: "adv config --escritorio <pasta>"');
  return resolve(String(e));
};
const descrever = (cfg) => [
  `Automações: ${cfg.ligado ? 'LIGADAS' : 'desligadas'} · teto US$ ${cfg.teto_dia_usd}/dia no escritório e US$ ${cfg.teto_caso_dia_usd}/dia por caso`,
  ...GATILHOS.map((g) => `- ${g.id.padEnd(10)} ${cfg.gatilhos[g.id] ? 'sim' : 'não'}  ${g.nome}${g.ia ? ' (IA)' : ''}: ${g.faz}`),
].join('\n');

export default {
  nome: 'automacoes',
  uso: 'adv automacoes [passo [--seco]|config [--ligar|--desligar] [--gatilho <id>=sim|nao,…] [--teto-dia <US$>] [--teto-caso <US$>]] [--escritorio <pasta>] [--json]',
  faz: 'IA automática: a equipe anda sozinha até o próximo portão e para (organiza a entrada, analisa documentos, faz a etapa, avança, corrige depois da revisão). Desligada por padrão.',
  detalhes: 'Sem subcomando, mostra a configuração, o gasto do dia e o último passo. "passo" é o que o servidor do escritório roda a cada minuto: faz o que não é IA e devolve os pedidos para o executor rodar (--seco só mostra). "config" liga (--ligar), desliga (--desligar), muda gatilhos (--gatilho documentos=nao) e tetos. Nada protocola, assina, decide portão nem manda mensagem.',
  executar: ({ pos, op }) => {
    const config = carregarConfig();
    const sub = pos[0];
    if (sub === 'config') {
      const tem = op.ligar || op.desligar || op.gatilho !== undefined || op['teto-dia'] !== undefined || op['teto-caso'] !== undefined;
      if (tem) gravarConfig({ automacoes: mudarConfig(config.automacoes, { ligar: Boolean(op.ligar), desligar: Boolean(op.desligar), gatilhos: op.gatilho === true ? '' : op.gatilho, tetoDia: op['teto-dia'], tetoCaso: op['teto-caso'] }) });
      const cfg = configDasAutomacoes(tem ? carregarConfig().automacoes : config.automacoes);
      return json(op, cfg, () => descrever(cfg));
    }
    const esc = escritorioDe(op, config);
    if (sub === 'passo') {
      const r = passoDasAutomacoes(esc, { config: config.automacoes, seco: Boolean(op.seco) });
      return json(op, r, () => (!r.ligado ? 'Automações desligadas (adv automacoes config --ligar).' : [
        `${r.seco ? 'Passo (seco, nada feito)' : 'Passo'}: ${r.feito.length} coisa(s) feita(s), ${r.para_rodar.length} pedido(s) para o executor. Gasto do dia US$ ${r.gasto.total_usd} de ${r.gasto.teto_dia_usd}.${r.pausado ? ` Pausado: ${r.pausado}.` : ''}`,
        ...r.feito.map((f) => `- ${f.tipo}${f.caso ? ` ${f.caso}` : ''}${f.para ? ` → ${f.para}` : ''}${f.metodo ? ` método ${f.metodo}` : ''}${f.agente ? ` especialista ${f.agente}` : ''}${f.motivo ? `: ${f.motivo}` : ''}${f.casos_criados !== undefined ? `: ${f.casos_criados} caso(s) novo(s), ${f.movidos} arquivo(s) movido(s)` : ''}`),
        ...r.para_rodar.map((p) => `- rodar: ${p.caso} pedido ${p.pedido} (${p.origem})`),
      ].join('\n')));
    }
    if (sub) throw new ErroAdv(`Subcomando "${sub}" desconhecido. Use: adv automacoes [passo|config]`);
    const cfg = configDasAutomacoes(config.automacoes);
    const est = lerEstado(esc);
    const gasto = gastoDoDia(esc, hojeLocal());
    const r = { ...cfg, gasto_hoje_usd: Number(gasto.total.toFixed(2)), ultimo_passo: est.ultimo_passo || null };
    return json(op, r, () => `${descrever(cfg)}\nGasto hoje: US$ ${r.gasto_hoje_usd}. Último passo: ${r.ultimo_passo || 'nunca'}.`);
  },
};
