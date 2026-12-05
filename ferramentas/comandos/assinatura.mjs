// adv assinatura — pacote de contratação aprovado → ZapSign. Exceção ao "só leitura" (referencias/contratacao.md).
import { resolve } from 'node:path';
import { ErroAdv } from '../lib/nucleo/erro.mjs';
import { carregarConfig } from '../lib/fontes/apis.mjs';
import { lerConfigAtendimento } from '../lib/atendimento/config.mjs';
import { acharChaves, lerDasChaves, lerVariaveis } from '../lib/atendimento/chaves.mjs';
import { prepararAssinatura, enviarParaAssinatura, situacaoDaAssinatura } from '../lib/escritorio/assinatura.mjs';
import { pastaCaso, json } from './_comum.mjs';

const escDe = (op) => op.escritorio || carregarConfig().escritorio || '';
const contratadoDe = (op) => {
  const esc = escDe(op);
  return esc ? lerConfigAtendimento(resolve(String(esc)), { exigir: false }).contratado : {};
};
// O token vem do ambiente ou do arquivo das chaves, onde o painel grava (auditoria de APIs, 05/12/2026: só lia o ambiente).
function cfgZap(op) {
  const esc = escDe(op);
  let v;
  if (op.arquivo) {
    let arquivo = '';
    try { arquivo = acharChaves({ arquivo: op.arquivo, escritorio: esc }).caminho; } catch { /* só o ambiente */ }
    v = lerVariaveis(['ZAPSIGN_API_TOKEN', 'ZAPSIGN_AMBIENTE'], { arquivo });
  } else {
    v = lerDasChaves(['ZAPSIGN_API_TOKEN', 'ZAPSIGN_AMBIENTE'], { escritorio: esc });
  }
  const amb = String(v.ZAPSIGN_AMBIENTE || 'sandbox').trim().toLowerCase();
  return { token: v.ZAPSIGN_API_TOKEN || '', sandbox: op.producao ? false : amb !== 'producao' };
}

export default {
  nome: 'assinatura',
  uso: 'adv assinatura preparar --caso <pasta>\nadv assinatura enviar --caso <pasta> --confirmar [--producao]\nadv assinatura status --caso <pasta> [--baixar]',
  faz: 'Assinatura do pacote de contratação aprovado pelo ZapSign: mostra o que sairia, envia (com confirmação) e acompanha, guardando o PDF assinado no caso.',
  detalhes: 'Só com o pacote aprovado (adv peca contratacao --aprovar). O envio faz o ZapSign mandar o link de assinatura ao cliente: exige --confirmar e começa no sandbox (sem validade jurídica); --producao usa o ambiente real. Token em ZAPSIGN_API_TOKEN (conta claude). O ADV não assina: assinam o cliente e a advogada.',
  executar: async ({ pos, op }) => {
    const pasta = pastaCaso(op);
    const sub = pos[0];
    if (sub === 'preparar') {
      const p = prepararAssinatura(pasta, { contratado: contratadoDe(op) });
      return json(op, { ...p, documentos: p.documentos.map(({ corpo, ...d }) => ({ ...d, signatarios: corpo.signers.map((s) => s.name) })) }, () => [
        `Caso ${p.caso}, pacote aprovado por ${p.aprovado_por}. Sairia para assinatura (nada foi enviado):`,
        ...p.documentos.map((d) => `- ${d.nome}: ${d.corpo.signers.map((s) => `${s.name} (${s.send_automatic_whatsapp ? 'WhatsApp' : 'e-mail'})`).join(', ')}`),
        ...p.avisos.map((a) => `! ${a}`),
      ].join('\n'));
    }
    if (sub === 'enviar') {
      const r = await enviarParaAssinatura(pasta, { contratado: contratadoDe(op), cfg: cfgZap(op), confirmar: op.confirmar === true });
      return json(op, r, () => [
        `Enviados ao ZapSign (${op.producao ? 'PRODUÇÃO' : 'sandbox, sem validade jurídica'}): ${r.enviados.map((e) => e.documento).join(', ') || 'nenhum novo'}`,
        ...(r.ja_existiam.length ? [`Já enviados antes: ${r.ja_existiam.join(', ')}`] : []),
        ...r.avisos.map((a) => `! ${a}`),
      ].join('\n'));
    }
    if (sub === 'status') {
      const baixar = op.baixar ? async (url) => Buffer.from(await (await fetch(url, { signal: AbortSignal.timeout(60_000) })).arrayBuffer()) : undefined;
      const r = await situacaoDaAssinatura(pasta, { cfg: cfgZap(op), baixar });
      return json(op, r, () => r.map((x) => `- ${x.documento}${x.sandbox ? ' (sandbox)' : ''}: ${x.status}${x.signatarios.length ? ` [${x.signatarios.map((s) => `${s.nome}: ${s.status}`).join('; ')}]` : ''}${x.arquivo_assinado ? ` → ${x.arquivo_assinado}` : ''}`).join('\n'));
    }
    throw new ErroAdv('Use: adv assinatura preparar | enviar | status --caso <pasta>');
  },
};
