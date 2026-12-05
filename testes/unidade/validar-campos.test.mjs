// Validação de campos digitados (ferramentas/lib/nucleo/validar.mjs). Valores inventados.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { cpfValido, telefoneValido, emailValido, oabValida, erroDoCampoDigitado } from '../../ferramentas/lib/nucleo/validar.mjs';

test('CPF: confere os dígitos verificadores, com ou sem máscara', () => {
  assert.equal(cpfValido('529.982.247-25'), true);
  assert.equal(cpfValido('52998224725'), true);
  assert.equal(cpfValido('52998224726'), false);
  assert.equal(cpfValido('11111111111'), false);
  assert.equal(cpfValido(''), false);
});

test('telefone: DDD e 10 ou 11 dígitos, celular com 9 depois do DDD', () => {
  assert.equal(telefoneValido('(82) 99999-1234'), true);
  assert.equal(telefoneValido('8233331234'), true);
  assert.equal(telefoneValido('+55 82 99999-1234'), true);
  assert.equal(telefoneValido('(82) 89999-1234'), false);
  assert.equal(telefoneValido('9999-1234'), false);
  assert.equal(telefoneValido('(05) 99999-1234'), false);
  assert.equal(telefoneValido('11111111111'), false);
});

test('e-mail: precisa de @ e domínio com ponto', () => {
  assert.equal(emailValido('fulano@exemplo.com.br'), true);
  assert.equal(emailValido('fulano@exemplo'), false);
  assert.equal(emailValido('fulano.exemplo.com'), false);
  assert.equal(emailValido('a b@x.com'), false);
});

test('OAB só tem formato de aviso (a função devolve verdadeiro ou falso, sem recusar)', () => {
  assert.equal(oabValida('123456/AL'), true);
  assert.equal(oabValida('123456'), false);
});

test('erroDoCampoDigitado: bloqueia CPF, telefone e e-mail; campo vazio sempre pode', () => {
  assert.match(erroDoCampoDigitado('cpf', '111.111.111-11'), /CPF não confere/);
  assert.match(erroDoCampoDigitado('telefone', '1234'), /telefone/);
  assert.match(erroDoCampoDigitado('email', 'sem-arroba'), /e-mail/);
  assert.equal(erroDoCampoDigitado('cpf', ''), null);
  assert.equal(erroDoCampoDigitado('nome', 'qualquer coisa'), null);
  assert.equal(erroDoCampoDigitado('cpf', '529.982.247-25'), null);
});

import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { criarCaso, atualizarCampos } from '../../ferramentas/lib/escritorio/caso.mjs';

test('gravação digitada recusa CPF inválido; o fluxo automático grava o que chegou', () => {
  const dir = mkdtempSync(join(tmpdir(), 'val-'));
  try {
    const p = join(dir, 'casos', 'teste');
    criarCaso(p, { beneficio: 'aposentadoria', apelido: 'Teste (fictício)' });
    assert.throws(() => atualizarCampos(p, 'cliente', { cpf: '123.456.789-01' }, { validar: true }), /CPF não confere/);
    assert.equal(atualizarCampos(p, 'cliente', { cpf: '529.982.247-25' }, { validar: true }).cpf, '529.982.247-25');
    assert.equal(atualizarCampos(p, 'cliente', { cpf: '123.456.789-01' }).cpf, '123.456.789-01');
  } finally { rmSync(dir, { recursive: true, force: true }); }
});
