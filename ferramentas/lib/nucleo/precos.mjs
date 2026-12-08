// Preços padrão da API (USD por milhão de tokens), página oficial platform.claude.com/docs/en/about-claude/pricing,
// lida em 06/12/2026. O Haiku 5.5 cobra $0.50 / $2.50 quando o prompt passa de 100 mil tokens; esta tabela NÃO modela
// essa faixa, então subestima o custo desses prompts longos.
export const PRECOS_USD_MILHAO = {
  haiku: { in: 0.1, out: 0.5 },
  sonnet: { in: 2, out: 10 },
  opus: { in: 4, out: 20 },
};
export const faixaDoModelo = (id) => (/haiku/.test(id) ? 'haiku' : /opus|fable/.test(id) ? 'opus' : 'sonnet');
/** Custo de uma resposta da API pelo `usage` (cache: gravar 1,25×, ler 0,1× do preço de entrada). */
export function custoDoUso(modeloId, usage = {}, preco = PRECOS_USD_MILHAO[faixaDoModelo(modeloId)]) {
  const n = (k) => Number(usage[k]) || 0;
  return (n('input_tokens') * preco.in + n('cache_creation_input_tokens') * preco.in * 1.25
    + n('cache_read_input_tokens') * preco.in * 0.1 + n('output_tokens') * preco.out) / 1_000_000;
}
