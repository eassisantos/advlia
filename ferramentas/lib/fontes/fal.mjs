// fal (gerador de imagem, pago): exceção do dono à regra "só APIs gratuitas" (02/12/2026, lote 3 do Marketing). Só gera
// a imagem de um anúncio, a pedido da advogada, com confirmação e teto de gasto (lib/escritorio/marketing.mjs). A chave
// (FAL_KEY) vem só do arquivo das chaves e só vai ao próprio fal (nunca ao endereço de download da imagem).
//
// Fonte (aberta em 02/12/2026): https://fal.ai/models/fal-ai/nano-banana-2 e /api — "Your request will cost $0.08 per
// image" (resolução padrão 1K; 2K 1,5×, 4K 2×, 0.5K 0,75×; "Pricing is subject to change"); entrada prompt, aspect_ratio
// (aceita 4:5 e 9:16), num_images, output_format (jpeg, png, webp), resolution (0.5K, 1K, 2K, 4K); saída images[0].url.
// Fila (formato HTTP da fila, o mesmo do CDV, cdv/ferramentas/lib/nuvem.mjs, testado): POST https://queue.fal.run/<modelo>
// com "Authorization: Key <chave>" → { request_id, status_url, response_url }; status COMPLETED; o resultado no response_url.
// Referência: referencias/apis.md, seção fal (o teste `marketing` compara GERADOR_IMAGEM).
import { ErroAdv } from '../nucleo/erro.mjs';

export const GERADOR_IMAGEM = {
  provedor: 'fal', modelo: 'fal-ai/nano-banana-2', preco_usd: 0.08, resolucao: '1K', formato: 'png',
  proporcoes: ['4:5', '9:16', '1:1'], fonte: 'https://fal.ai/models/fal-ai/nano-banana-2', conferido_em: '2026-12-02',
};
export const VARIAVEL_CHAVE = 'FAL_KEY';
export const FAL_BASE = () => process.env.ADV_FAL_BASE || 'https://queue.fal.run';
const ESPERA_MS = () => Number(process.env.ADV_FAL_ESPERA_MS || 2000);
const LIMITE_MS = 4 * 60_000;
const MAX_IMAGEM = 20 * 1024 * 1024;

/** http só para o próprio computador (teste); fora dele, só https. */
const seguro = (u) => u.protocol === 'https:' || (u.protocol === 'http:' && ['127.0.0.1', 'localhost', '[::1]'].includes(u.hostname));
function urlDoFal(url, rotulo) {
  let u = null;
  try { u = new URL(url); } catch { /* abaixo */ }
  if (!u || u.origin !== new URL(FAL_BASE()).origin) throw new ErroAdv(`fal: ${rotulo} não é do fal`);
  return u.href;
}

/**
 * Gera uma imagem. `aoEnviar` é chamado quando o fal aceita o envio (a partir dali a imagem é cobrada, mesmo que a espera
 * ou o download falhe). Devolve { bytes (Buffer), request_id, url }.
 */
export async function gerarImagemFal({ prompt, proporcao = '4:5', chave, aoEnviar = () => {}, fetchFn = fetch }) {
  if (!chave) throw new ErroAdv(`Falta a chave do fal (${VARIAVEL_CHAVE}) no arquivo das chaves: a advogada cola em Ajustes › Integrações, no próprio computador`);
  if (!GERADOR_IMAGEM.proporcoes.includes(proporcao)) throw new ErroAdv(`Proporção inválida: ${GERADOR_IMAGEM.proporcoes.join(', ')}`);
  const texto = String(prompt || '').trim();
  if (!texto) throw new ErroAdv('Sem o prompt da peça: peça antes a peça à equipe');
  const base = new URL(FAL_BASE());
  if (!seguro(base)) throw new ErroAdv('ADV_FAL_BASE precisa ser https');
  const cab = { Authorization: `Key ${chave}`, 'Content-Type': 'application/json' };
  const pedir = async (url, opcoes, rotulo) => {
    try { return await fetchFn(url, { ...opcoes, signal: AbortSignal.timeout(60_000) }); } catch { throw new ErroAdv(`fal: sem resposta (${rotulo})`); }
  };
  const r = await pedir(`${base.origin}/${GERADOR_IMAGEM.modelo}`, { method: 'POST', headers: cab,
    body: JSON.stringify({ prompt: texto.slice(0, 4000), aspect_ratio: proporcao, num_images: 1, output_format: GERADOR_IMAGEM.formato, resolution: GERADOR_IMAGEM.resolucao }) }, 'envio');
  if (r.status === 401 || r.status === 403) throw new ErroAdv('fal recusou a chave: confira o FAL_KEY no arquivo das chaves');
  if (!r.ok) throw new ErroAdv(`fal recusou o pedido (${r.status})`);
  const j = await r.json();
  if (!j.request_id || !j.status_url || !j.response_url) throw new ErroAdv('fal aceitou sem devolver a fila: confira no painel do fal antes de tentar de novo (pode ter sido cobrado)');
  aoEnviar(j.request_id);
  const statusUrl = urlDoFal(j.status_url, 'status_url');
  const respostaUrl = urlDoFal(j.response_url, 'response_url');
  const inicio = Date.now();
  for (;;) {
    if (Date.now() - inicio > LIMITE_MS) throw new ErroAdv(`fal: passou de 4 minutos esperando (request_id ${j.request_id}); confira no painel do fal`);
    const s = await pedir(statusUrl, { headers: cab }, 'status');
    if (!s.ok) throw new ErroAdv(`fal: status falhou (${s.status}; request_id ${j.request_id})`);
    const st = (await s.json()).status;
    if (st === 'COMPLETED') break;
    if (st === 'FAILED' || st === 'ERROR') throw new ErroAdv(`fal: a geração falhou (request_id ${j.request_id})`);
    await new Promise((ok) => setTimeout(ok, ESPERA_MS()));
  }
  const rr = await pedir(respostaUrl, { headers: cab }, 'resultado');
  if (!rr.ok) throw new ErroAdv(`fal: a geração terminou com erro (${rr.status}; request_id ${j.request_id}). O fal pode ter recusado o prompt pela política de conteúdo`);
  const url = (await rr.json())?.images?.[0]?.url;
  let u = null;
  try { u = new URL(url); } catch { /* abaixo */ }
  if (!u || !seguro(u)) throw new ErroAdv(`fal: resultado sem imagem (request_id ${j.request_id})`);
  // O download vai sem a chave (o endereço da imagem é de outro servidor do fal).
  const d = await pedir(u.href, {}, 'download');
  if (!d.ok) throw new ErroAdv(`fal: download falhou (${d.status}; request_id ${j.request_id})`);
  const bytes = Buffer.from(await d.arrayBuffer());
  if (bytes.length > MAX_IMAGEM) throw new ErroAdv('fal: imagem grande demais');
  return { bytes, request_id: j.request_id, url: u.href };
}
