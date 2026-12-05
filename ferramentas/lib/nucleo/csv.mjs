// CSV sem dependência: separador escolhido, campos entre aspas (com aspas dobradas e quebras de linha dentro), BOM.
/** Lê um CSV e devolve uma lista de objetos pelo cabeçalho. */
export function lerCsv(texto, { separador = ',' } = {}) {
  const t = String(texto).replace(/^﻿/, '');
  const linhas = [];
  let campo = '', linha = [], aspas = false;
  for (let i = 0; i < t.length; i++) {
    const c = t[i];
    if (aspas) {
      if (c === '"') { if (t[i + 1] === '"') { campo += '"'; i++; } else aspas = false; } else campo += c;
    } else if (c === '"') aspas = true;
    else if (c === separador) { linha.push(campo); campo = ''; }
    else if (c === '\n' || c === '\r') {
      if (c === '\r' && t[i + 1] === '\n') i++;
      linha.push(campo); campo = '';
      if (linha.some((x) => x !== '')) linhas.push(linha);
      linha = [];
    } else campo += c;
  }
  if (campo !== '' || linha.length) { linha.push(campo); if (linha.some((x) => x !== '')) linhas.push(linha); }
  const [cab, ...resto] = linhas;
  return (resto || []).map((l) => Object.fromEntries((cab || []).map((k, i) => [k.trim(), (l[i] ?? '').trim()])));
}
