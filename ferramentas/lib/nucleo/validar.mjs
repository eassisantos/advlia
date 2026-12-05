/**
 * Validação de campos digitados (CPF, telefone, e-mail, OAB). Sem dependências: usado pelo cadastro do caso
 * (lib/escritorio/caso.mjs), pelo atendimento e pelo painel web. Revisão de 06/12/2026 (item 1 da validação dos campos).
 *
 * Regra de decisão (escolhas da advogada, 06/12/2026): CPF, telefone e e-mail BLOQUEIAM a gravação quando o formato
 * não confere; OAB só avisa (o front mostra; o servidor não recusa), porque a numeração pode variar por seccional.
 */

/** CPF com dígitos verificadores (Receita Federal). Aceita com ou sem pontuação. */
export function cpfValido(cpf) {
  const d = String(cpf || '').replace(/\D/g, '');
  if (d.length !== 11 || /^(\d)\1{10}$/.test(d)) return false;
  const dv = (n) => { let soma = 0; for (let i = 0; i < n; i++) soma += Number(d[i]) * (n + 1 - i); const r = (soma * 10) % 11; return r === 10 ? 0 : r; };
  return dv(9) === Number(d[9]) && dv(10) === Number(d[10]);
}

/**
 * Telefone brasileiro: 10 dígitos (fixo) ou 11 (celular, com 9 depois do DDD). Aceita o prefixo 55 e a máscara.
 * DDD entre 11 e 99.
 */
export function telefoneValido(texto) {
  let d = String(texto ?? '').replace(/\D/g, '');
  if ((d.length === 12 || d.length === 13) && d.startsWith('55')) d = d.slice(2);
  if (d.length !== 10 && d.length !== 11) return false;
  const ddd = Number(d.slice(0, 2));
  if (ddd < 11 || ddd > 99) return false;
  if (d.length === 11 && d[2] !== '9') return false;
  return !/^(\d)\1+$/.test(d);
}

/** E-mail com um @, parte local e domínio com ponto (formato, não existência). */
export function emailValido(texto) {
  const t = String(texto ?? '').trim();
  return t.length <= 254 && /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(t);
}

/** OAB no formato 123456/UF (aviso no front; o servidor não usa para recusar). */
export function oabValida(texto) {
  return /^\d{1,6}\/[A-Za-z]{2}$/.test(String(texto ?? '').trim());
}

/** Motivo de recusa de um campo do cliente, ou null se pode gravar. Campo vazio sempre pode (é apagar). */
export function erroDoCampoDigitado(campo, valor) {
  const t = String(valor ?? '').trim();
  if (!t) return null;
  if (campo === 'cpf' && !cpfValido(t)) return 'CPF não confere (dígitos verificadores)';
  if (campo === 'telefone' && !telefoneValido(t)) return 'telefone precisa ter DDD e 10 ou 11 dígitos';
  if (campo === 'email' && !emailValido(t)) return 'e-mail sem formato válido (falta @ ou domínio)';
  return null;
}
