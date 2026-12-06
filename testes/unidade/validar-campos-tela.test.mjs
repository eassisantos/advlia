// Máscara de digitação e aviso de formato na tela (painel-web/publico/util.js). Valores inventados.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import vm from 'node:vm';

const RAIZ = join(dirname(fileURLToPath(import.meta.url)), '..', '..');
const ctx = {};
vm.runInNewContext(readFileSync(join(RAIZ, 'painel-web', 'publico', 'util.js'), 'utf8'), ctx);
const { MASCARAS_CAMPO, erroCampoTela } = ctx.AdvUtil;

test('máscara de CPF formata enquanto digita', () => {
  assert.equal(MASCARAS_CAMPO.cpf('52998224725'), '529.982.247-25');
  assert.equal(MASCARAS_CAMPO.cpf('529'), '529');
  assert.equal(MASCARAS_CAMPO.cpf('5299822'), '529.982.2');
  assert.equal(MASCARAS_CAMPO.cpf('529982247259999'), '529.982.247-25');
});

test('máscara de telefone: fixo e celular', () => {
  assert.equal(MASCARAS_CAMPO.telefone('82999991234'), '(82) 99999-1234');
  assert.equal(MASCARAS_CAMPO.telefone('8233331234'), '(82) 3333-1234');
  assert.equal(MASCARAS_CAMPO.telefone('82'), '82');
});

test('aviso de formato: CPF, telefone e e-mail; campo vazio pode', () => {
  assert.equal(erroCampoTela('cpf', '529.982.247-25'), '');
  assert.equal(erroCampoTela('cpf', '529.982.2'), 'CPF incompleto');
  assert.match(erroCampoTela('cpf', '111.111.111-11'), /não confere/);
  assert.equal(erroCampoTela('telefone', '(82) 99999-1234'), '');
  assert.match(erroCampoTela('telefone', '(82) 1234'), /DDD/);
  assert.equal(erroCampoTela('email', 'fulano@exemplo.com.br'), '');
  assert.match(erroCampoTela('email', 'fulano@exemplo'), /E-mail/);
  assert.equal(erroCampoTela('cpf', ''), '');
  assert.equal(erroCampoTela('nome', 'qualquer'), '');
});
