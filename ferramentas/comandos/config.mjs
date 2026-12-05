// adv config
import { resolve } from 'node:path';
import { carregarConfig, gravarConfig, lerOab } from '../lib/fontes/apis.mjs';
import { ErroAdv } from '../lib/nucleo/erro.mjs';
import { json } from './_comum.mjs';
import { ETAPAS } from '../lib/escritorio/caso.mjs';
import { regrasDaLinha } from '../lib/escritorio/producao.mjs';
import { DONOS } from '../lib/escritorio/indicadores.mjs';

/** "redacao=4,revisao=2" → { redacao: 4, revisao: 2 }; "sem" tira a meta ou o limite; "padrao" volta ao padrão. */
function pares(texto, opcao) {
  const r = {};
  for (const p of String(texto).split(',').map((x) => x.trim()).filter(Boolean)) {
    const m = /^([a-z_]+)=(\d+|sem|padrao|padrão)$/.exec(p);
    if (!m || !ETAPAS.includes(m[1])) throw new ErroAdv(`--${opcao}: use <etapa>=<número>|sem|padrao (etapas: ${ETAPAS.join(', ')})`);
    r[m[1]] = /^\d+$/.test(m[2]) ? Number(m[2]) : m[2] === 'sem' ? null : undefined;
  }
  return r;
}

/** "documentos=cliente,contratacao=advogada" → { documentos: 'cliente', ... }; "padrao" volta ao padrão. */
function bolas(texto) {
  const r = {};
  for (const p of String(texto).split(',').map((x) => x.trim()).filter(Boolean)) {
    const m = /^([a-z_]+)=([a-zç]+)$/.exec(p);
    if (!m || !ETAPAS.includes(m[1]) || !(DONOS.includes(m[2]) || m[2] === 'padrao')) throw new ErroAdv(`--bola: use <etapa>=<${DONOS.join('|')}|padrao> (etapas: ${ETAPAS.join(', ')})`);
    r[m[1]] = m[2] === 'padrao' ? undefined : m[2];
  }
  return r;
}

export default {
  nome: 'config',
  uso: 'adv config [--oab 123456/SP,654321/RJ] [--advogado "Nome que assina"] [--escritorio <pasta>] [--justica federal|estadual] [--relatorio-diario sim|nao] [--backup <pasta de destino>] [--busca-casos "<pasta1>,<pasta2>"|nenhuma] [--backup-manter 14] [--meta <etapa>=<dias>,…] [--limite <etapa>=<n>,…] [--bola <etapa>=<equipe|advogada|cliente|terceiros>,…] [--ditado-modelo <ggml-*.bin>] [--equipe "Dra. Ana, Pedro (analista)"|nenhuma] [--painel-web <pasta>|nenhum] [--organizar-ao-ligar sim|nao] [--painel-executor sim|nao]',
  faz: 'Mostra ou grava a configuração (~/.config/adv/config.json). Nada aqui é segredo.',
  executar: ({ op }) => {
    const mud = {};
    if (op.oab) { String(op.oab).split(',').forEach(lerOab); mud.oab = String(op.oab); }
    if (op.escritorio) mud.escritorio = resolve(op.escritorio);
    if (op.justica) mud.justica = op.justica;
    if (op.advogado) mud.advogado = String(op.advogado);
    if (op.backup) mud.backup = resolve(String(op.backup));
    if (op['ditado-modelo']) mud.ditado_modelo = resolve(String(op['ditado-modelo']));
    if (op['busca-casos'] !== undefined) {
      const v = String(op['busca-casos']).trim();
      mud.busca_casos = /^(nenhuma|sem|)$/i.test(v) ? [] : v.split(',').map((x) => x.trim()).filter(Boolean).map((x) => resolve(x));
    }
    if (op['backup-manter']) {
      const n = Number(op['backup-manter']);
      if (!Number.isInteger(n) || n < 1) throw new ErroAdv('--backup-manter deve ser um número inteiro a partir de 1');
      mud.backup_manter = n;
    }
    if (op.equipe !== undefined) {
      const v = String(op.equipe).trim();
      const nomes = /^(nenhuma|sem|)$/i.test(v) ? [] : [...new Set(v.split(',').map((x) => x.trim()).filter(Boolean))];
      if (nomes.some((n) => n.length > 80 || n.startsWith('-'))) throw new ErroAdv('Nome da equipe inválido (até 80 letras, sem começar com "-")');
      if (nomes.length > 30) throw new ErroAdv('Equipe com mais de 30 nomes');
      mud.equipe = nomes;
    }
    if (op['painel-web'] !== undefined) {
      const v = String(op['painel-web']).trim();
      mud.painel_web = /^(nenhum|nenhuma|-)$/i.test(v) ? '' : resolve(v);
    }
    for (const [opcao, chave] of [['organizar-ao-ligar', 'organizar_ao_ligar'], ['painel-executor', 'painel_executor']]) {
      if (op[opcao] === undefined) continue;
      const v = String(op[opcao]).toLowerCase();
      if (!['sim', 'nao', 'não'].includes(v)) throw new ErroAdv(`Use --${opcao} sim ou nao`);
      mud[chave] = v === 'sim';
    }
    if (op['relatorio-diario'] !== undefined) {
      const v = String(op['relatorio-diario']).toLowerCase();
      if (!['sim', 'nao', 'não'].includes(v)) throw new ErroAdv('Use --relatorio-diario sim ou nao');
      mud.relatorio_diario = v === 'sim';
    }
    if (op.meta !== undefined || op.limite !== undefined || op.bola !== undefined) {
      const atual = carregarConfig().producao || {};
      const juntar = (base, novo) => { const r = { ...(base || {}) }; for (const [k, v] of Object.entries(novo)) { if (v === undefined) delete r[k]; else r[k] = v; } return r; };
      mud.producao = { metas: juntar(atual.metas, op.meta !== undefined ? pares(op.meta, 'meta') : {}), limites: juntar(atual.limites, op.limite !== undefined ? pares(op.limite, 'limite') : {}), bola: juntar(atual.bola, op.bola !== undefined ? bolas(op.bola) : {}) };
    }
    if (Object.keys(mud).length) gravarConfig(mud);
    const c = carregarConfig();
    json(op, { ...c, datajudChave: c.datajudChave ? '(definida)' : '' }, () => [`Arquivo: ${c.arquivo}`, `Advogado: ${c.advogado || '—'}`, `OAB: ${c.oabs.map((o) => `${o.numero}/${o.uf}`).join(', ') || '—'}`, `Escritório: ${c.escritorio || '—'}`, `Justiça padrão: ${c.justica}`, `Relatório do dia ao abrir a sessão: ${c.relatorioDiario ? 'sim' : 'não'}`, `Equipe do escritório: ${(c.equipe || []).join(', ') || '— (adv config --equipe "Dra. Ana, Pedro")'}`, `Ao ligar: organizar casos/ ${c.organizarAoLigar ? 'sim' : 'não'}`, `Painel web do /adv: painel-web/ do plugin, em http://127.0.0.1:8787 (escritório acima), ${c.painelExecutor ? 'com o executor da equipe' : 'sem o executor (adv config --painel-executor sim liga)'}${c.painelWeb ? ` · pasta do painel antigo (não usada): ${c.painelWeb}` : ''}`, `Backup: ${c.backup ? `${c.backup} (mantém ${c.backupManter})` : '— (adv config --backup <pasta>)'}`, `Pastas onde procurar casos (sincronizar): ${(c.buscaCasos || []).join(', ') || '— (adv config --busca-casos "<pasta1>,<pasta2>")'}`, `Chave do DataJud: ${process.env.ADV_DATAJUD_CHAVE ? 'da variável ADV_DATAJUD_CHAVE' : 'pública do CNJ (padrão)'}`, `Linha de produção (meta em dias / limite de casos): ${(() => { const r = regrasDaLinha(c); return ETAPAS.filter((e) => r.metas[e] != null || r.limites[e] != null).map((e) => `${e} ${r.metas[e] ?? '—'}/${r.limites[e] ?? '—'}`).join(' · '); })()}`].join('\n'));
  },
};
