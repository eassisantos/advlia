// Mascaramento de dados sensíveis na página Conversas (painel-web/publico/app.js, bloco MASCARA:INICIO…FIM).
// Valores inventados: nenhum dado real entra aqui.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';

const aqui = dirname(fileURLToPath(import.meta.url));
const fonte = readFileSync(join(aqui, '..', '..', 'painel-web', 'publico', 'app.js'), 'utf8');
const bloco = fonte.slice(fonte.indexOf('// MASCARA:INICIO'), fonte.indexOf('// MASCARA:FIM'));
const trecho = bloco.slice(bloco.indexOf('function mascararDadosSensiveis'), bloco.indexOf('  /** Nó da bolha'));
const mascarar = new Function(`${trecho}; return mascararDadosSensiveis;`)();

test('CPF: mostra só os dois últimos dígitos', () => {
  assert.equal(mascarar('meu cpf 123.456.789-00 ok'), 'meu cpf ***.***.***-00 ok');
  assert.equal(mascarar('12345678900'), '***.***.***-00');
});

test('telefone: mostra só os últimos 4 dígitos', () => {
  assert.equal(mascarar('ligue (82) 99999-1234'), 'ligue ••••1234');
  assert.equal(mascarar('+55 82 99999-1234'), '••••1234');
});

test('e-mail: mantém a primeira letra e o domínio', () => {
  assert.equal(mascarar('fale com fulano@exemplo.com.br'), 'fale com f•••@exemplo.com.br');
});

test('senha: mascara o valor depois de senha, com ou sem rótulo', () => {
  assert.equal(mascarar('Senha Gov: abc123XY'), 'Senha Gov: ••••');
  assert.equal(mascarar('a senha do sistema é Teste#1'), 'a senha do sistema é ••••');
  assert.equal(mascarar('password=qwerty'), 'password=••••');
});

test('texto comum passa sem alteração', () => {
  const t = 'Bom dia, o processo está em análise.';
  assert.equal(mascarar(t), t);
  assert.equal(mascarar(''), '');
  assert.equal(mascarar(null), '');
});
