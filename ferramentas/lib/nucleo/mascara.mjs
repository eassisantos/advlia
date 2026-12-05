/**
 * Mascaramento de dados sensíveis no texto que sai do servidor para o painel (LGPD; itens da revisão da página
 * Conversas). Mesma regra de painel-web/publico/app.js (bloco MASCARA): o teste `mascara-dados` compara as duas.
 * CPF mostra os 2 últimos dígitos; telefone, os 4 últimos; e-mail, a primeira letra e o domínio; valor depois de
 * senha/password/pwd/pin some. Pode mascarar de menos? Não: prefere mascarar de mais.
 */
export function mascararDadosSensiveis(texto) {
  let t = String(texto ?? '');
  t = t.replace(/\b\d{3}\.?\d{3}\.?\d{3}-?(\d{2})\b/g, '***.***.***-$1');
  t = t.replace(/(\+?\d{2,3}\s?)?\(?\d{2}\)?\s?9?\d{4}[-\s]?\d{4}\b/g, (m) => '••••' + m.replace(/\D/g, '').slice(-4));
  t = t.replace(/\b([A-Za-z0-9._+-])[A-Za-z0-9._+-]*@([A-Za-z0-9-]+\.[A-Za-z0-9.-]+)/g, '$1•••@$2');
  t = t.replace(/\b(senha|password|pwd|pin)\b([^\n:=]{0,20}?)(\s*[:=]\s*|\s+(?:é|e)\s+)(\S+)/gi, (m, k, meio, sep) => `${k}${meio}${sep}••••`);
  return t;
}
