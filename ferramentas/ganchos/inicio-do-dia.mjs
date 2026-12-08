#!/usr/bin/env node
// Gancho SessionStart do plugin (hooks/hooks.json): na primeira sessão do dia, gera o relatório do dia (adv dia --gravar)
// e o entrega ao Claude como contexto, com a instrução de apresentá-lo à advogada na primeira resposta.
// Só na sessão do escritório: a pasta da sessão (cwd, recebido do Claude Code) é a do escritório, uma subpasta dela ou a
// do plugin. Em outras sessões (sites, vídeos…) não consulta o DJEN nem põe dados de clientes no contexto (LGPD).
// Silencioso quando: fora do escritório, relatório de hoje já gerado ou "adv config --relatorio-diario nao".
// Junta a configuração sugerida (o que falta de essencial e recomendado); sem escritório configurado, na pasta do plugin,
// só ela, uma vez por dia.
// Nunca bloqueia a sessão: qualquer falha vira um aviso curto e saída 0.
import { carregarConfig, DIR_CACHE } from '../lib/fontes/apis.mjs';
import { gerarRelatorio, lerUltimo } from '../comandos/dia.mjs';
import { sugestaoDeConfiguracao, sugestaoEmTexto } from '../lib/escritorio/configuracao.mjs';
import { hojeLocal } from '../lib/nucleo/datas.mjs';
import { mkdirSync, readFileSync, realpathSync, writeFileSync } from 'node:fs';
import { dirname, join, resolve, sep } from 'node:path';
import { fileURLToPath } from 'node:url';

const RAIZ_PLUGIN = resolve(process.env.PLUGIN_ROOT || process.env.CLAUDE_PLUGIN_ROOT || join(dirname(fileURLToPath(import.meta.url)), '..', '..'));

/** A pasta da sessão, do JSON que o agente manda no stdin (sem stdin: a pasta atual). */
export function pastaDaSessao(entrada = '') {
  try { return resolve(JSON.parse(entrada).cwd || process.cwd()); } catch { return process.cwd(); }
}

/** A sessão está na pasta do escritório (ou numa subpasta) ou na do plugin? */
export function noEscritorio(cwd, escritorio, raizPlugin = RAIZ_PLUGIN) {
  // Caminho real dos dois lados: o escritório ou o plugin também são abertos por link (~/projetos → /mnt/dados/projetos).
  const real = (p) => { try { return realpathSync(resolve(p)); } catch { return resolve(p); } };
  const aqui = real(cwd);
  return [escritorio, raizPlugin].filter(Boolean).map(real).some((p) => aqui === p || aqui.startsWith(p + sep));
}

const hoje = hojeLocal();
/** Só o que pede atenção hoje (urgências e intimações): os próximos dias e as pendências ficam no arquivo. */
export const parteUrgente = (md) => md.split(/\n## 3\. /)[0].trimEnd();
const sair = (obj) => { if (obj) process.stdout.write(JSON.stringify(obj)); process.exit(0); };
const injetar = (texto) => ({ injectSteps: [{ systemMessage: { systemMessage: texto } }] });

/** O gancho em si: só roda quando o arquivo é chamado direto (importado nos testes, não faz nada). */
async function principal() {
  try {
    const config = carregarConfig();
    if (!config.relatorioDiario) sair();
    let entrada = '';
    try { if (!process.stdin.isTTY) entrada = readFileSync(0, 'utf8'); } catch { /* sem stdin */ }
    if (!noEscritorio(pastaDaSessao(entrada), config.escritorio)) sair();
    // Configuração sugerida: o que falta de essencial e recomendado, com o comando (nunca valor de chave).
    let sugestao = '';
    try { sugestao = sugestaoEmTexto(sugestaoDeConfiguracao({ config })); } catch { /* a sugestão nunca impede a sessão */ }
    if (!config.escritorio) {
      // Sem escritório (instalação nova), na pasta do plugin: só a sugestão de configuração, uma vez por dia.
      const marca = join(DIR_CACHE, 'sugestao-configuracao.json');
      let visto = '';
      try { visto = JSON.parse(readFileSync(marca, 'utf8')).data; } catch { /* primeira vez */ }
      if (visto === hoje || !sugestao) sair();
      mkdirSync(DIR_CACHE, { recursive: true });
      writeFileSync(marca, JSON.stringify({ data: hoje }));
      sair(injetar([
        'ADV: configuração incompleta (adv configuracao).',
        'Plugin ADV: a configuração está incompleta. Antes de responder ao primeiro pedido da usuária, apresente em uma',
        'tabela curta o que falta (abaixo), com o comando de cada item, e ofereça "ADV, verificar" para fazer junto.',
        'Nunca peça nem mostre valor de chave: as chaves vão no arquivo das chaves, pelo editor.',
        '',
        sugestao,
      ].join('\n')));
    }
    if (lerUltimo().data === hoje) sair();
    const { r, md, arquivo } = await gerarRelatorio({ config, gravar: true, rede: { tentativas: 0, tempoMs: 8000 } });
    const urg = r.urgentes.length + r.agenda_hoje.length + r.decisoes.length + r.acoes_vencidas.length + (r.acoes_hoje || []).length;
    const resumo = `ADV — relatório do dia: ${urg ? `${urg} item(ns) urgente(s)` : 'nada urgente'}`
      + `${r.intimacoes ? `, ${r.intimacoes.itens.length} intimação(ões) no DJEN` : ''}. Salvo em ${arquivo}.`;
    sair(injetar([
      resumo,
      'Plugin ADV: esta é a primeira sessão do dia. Antes de responder ao primeiro pedido da usuária (a advogada),',
      'apresente a parte urgente do relatório do dia abaixo, como está (em Markdown, sem resumir as urgências), e em',
      'seguida atenda o pedido. Não registre prazos nem execute ações por causa do relatório sem que ela peça; sugira',
      '"ADV, rotina do escritório" se houver intimações novas. Próximos dias e pendências estão no relatório completo:',
      `leia ${arquivo} só se ela pedir.`,
      '',
      parteUrgente(md),
      ...(sugestao ? ['', 'Depois do relatório, em uma linha, diga o que falta configurar e ofereça "ADV, verificar":', sugestao] : []),
    ].join('\n')));
  } catch (e) {
    sair(injetar(`ADV: relatório do dia não gerado (${e.message}). Rode "adv dia" ou "adv doutor".`));
  }
}

const chamadoDireto = (() => { try { return realpathSync(process.argv[1] || '') === realpathSync(fileURLToPath(import.meta.url)); } catch { return false; } })();
if (chamadoDireto) await principal();

