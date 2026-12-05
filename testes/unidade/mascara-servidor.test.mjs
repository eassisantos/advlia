// Máscara no servidor (ferramentas/lib/nucleo/mascara.mjs) e no modelo do painel (painel-web/servidor/modelo.mjs).
// Compara com a regra da tela (painel-web/publico/app.js, bloco MASCARA). Valores inventados.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';
import { mascararDadosSensiveis } from '../../ferramentas/lib/nucleo/mascara.mjs';
import { modeloDaConversa } from '../../painel-web/servidor/modelo.mjs';

const aqui = dirname(fileURLToPath(import.meta.url));
const fonte = readFileSync(join(aqui, '..', '..', 'painel-web', 'publico', 'app.js'), 'utf8');
const bloco = fonte.slice(fonte.indexOf('// MASCARA:INICIO'), fonte.indexOf('// MASCARA:FIM'));
const trecho = bloco.slice(bloco.indexOf('function mascararDadosSensiveis'), bloco.indexOf('  /** Nó da bolha'));
const daTela = new Function(`${trecho}; return mascararDadosSensiveis;`)();

const amostras = [
  'meu cpf 123.456.789-00 ok',
  'ligue (82) 99999-1234 depois',
  'fale com fulano@exemplo.com.br',
  'Senha Gov: abc123XY',
  'a senha do sistema é Teste#1',
  'Bom dia, o processo está em análise.',
  '',
];

test('servidor e tela aplicam a mesma regra', () => {
  for (const a of amostras) assert.equal(mascararDadosSensiveis(a), daTela(a), `diferente para: ${a}`);
});

test('conversa sai mascarada por padrão e inteira só com mascarar: false', () => {
  const registro = [{ id: 'm1', em: '2026-12-05T10:00:00.000Z', quem: 'cliente', texto: 'meu cpf 123.456.789-00' }];
  const padrao = modeloDaConversa(registro, { contato: 'c-teste', hoje: '2026-12-05' });
  const cru = modeloDaConversa(registro, { contato: 'c-teste', hoje: '2026-12-05', mascarar: false });
  const doCliente = (lista) => lista.find((x) => x.tipo === 'cliente').texto;
  assert.equal(doCliente(padrao), 'meu cpf ***.***.***-00', 'padrão deve mascarar');
  assert.equal(doCliente(cru), 'meu cpf 123.456.789-00', 'mascarar: false deve manter o original');
});
