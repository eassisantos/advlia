// adv dia — relatório do dia (também gerado pelo gancho de início de sessão: ferramentas/ganchos/inicio-do-dia.mjs)
import { existsSync, readFileSync, writeFileSync, mkdirSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { ErroAdv } from '../lib/nucleo/erro.mjs';
import { relatorioDoDia, relatorioEmMarkdown, ligarIntimacoes } from '../lib/escritorio/dia.mjs';
import { carregarConfig, djenComunicacoes, DIR_CACHE } from '../lib/fontes/apis.mjs';
import { json } from './_comum.mjs';
import { hojeLocal } from '../lib/nucleo/datas.mjs';

/** Registro do último relatório (data), para o gancho saber se já houve relatório hoje e o DJEN buscar desde então. */
export const ARQ_ULTIMO = () => join(DIR_CACHE, 'relatorio-do-dia.json');
export const lerUltimo = () => {
  try { return JSON.parse(readFileSync(ARQ_ULTIMO(), 'utf8')); } catch { return {}; }
};
const menosDias = (iso, n) => new Date(Date.parse(iso) - n * 86_400_000).toISOString().slice(0, 10);

/** Gera o relatório (com DJEN, se houver OAB e rede) e devolve { r, md, arquivo }. */
export async function gerarRelatorio({ escritorio, data, semRede = false, desde, gravar = false, rede = {}, config = carregarConfig() } = {}) {
  const pasta = resolve(escritorio || config.escritorio || '');
  if (!escritorio && !config.escritorio) throw new ErroAdv('Escritório não configurado: "adv config --escritorio <pasta>"');
  if (!existsSync(pasta)) throw new ErroAdv(`Pasta do escritório não existe: ${pasta}`);
  const hoje = data || hojeLocal();
  const ultimo = lerUltimo().data;
  const inicio = desde || (ultimo && ultimo < hoje && ultimo >= menosDias(hoje, 10) ? ultimo : menosDias(hoje, 3));
  let intimacoes = null;
  let erroIntimacoes = '';
  if (!semRede && config.oabs.length) {
    try {
      const todas = [];
      for (const oab of config.oabs) todas.push(...(await djenComunicacoes({ oab, inicio, fim: hoje, rede })));
      intimacoes = ligarIntimacoes([...new Map(todas.map((c) => [c.id, c])).values()], pasta);
    } catch (e) { erroIntimacoes = e.message; }
  }
  const r = relatorioDoDia(pasta, { data: hoje, config, intimacoes, erroIntimacoes, desde: inicio });
  const md = relatorioEmMarkdown(r);
  let arquivo = null;
  if (gravar) {
    arquivo = join(pasta, 'relatorios', `${hoje}.md`);
    mkdirSync(join(pasta, 'relatorios'), { recursive: true });
    writeFileSync(arquivo, md);
    mkdirSync(DIR_CACHE, { recursive: true });
    writeFileSync(ARQ_ULTIMO(), JSON.stringify({ data: hoje, arquivo }) + '\n');
  }
  return { r, md, arquivo };
}

export default {
  nome: 'dia',
  uso: 'adv dia [--escritorio <pasta>] [--data AAAA-MM-DD] [--desde AAAA-MM-DD] [--sem-rede] [--gravar]',
  faz: 'Relatório do dia para a advogada: urgências (prazos, compromissos, decisões, ações vencidas), intimações novas no DJEN, próximos 7 dias e pendências da equipe. Só leitura.',
  detalhes: 'Sai sozinho na primeira sessão do dia (gancho SessionStart; desligue com "adv config --relatorio-diario nao"). --gravar salva <escritorio>/relatorios/<data>.md. Intimações: desde o último relatório (até 10 dias) ou os últimos 3 dias.',
  executar: async ({ op }) => {
    const { r, md, arquivo } = await gerarRelatorio({ escritorio: op.escritorio, data: op.data, desde: op.desde, semRede: Boolean(op['sem-rede']), gravar: Boolean(op.gravar) });
    json(op, r, () => md + (arquivo ? `\nGravado em ${arquivo}` : ''));
  },
};
