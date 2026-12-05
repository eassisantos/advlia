// ZapSign: tudo com fetch simulado; nenhum token nem rede. Casos fictícios.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, rmSync, readFileSync, writeFileSync, existsSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { telefoneBr, signatario, corpoDoDocumento, criarDocumento, webhookAutorizado, lerEventoAssinado } from '../../ferramentas/lib/fontes/zapsign.mjs';
import { prepararAssinatura, enviarParaAssinatura, situacaoDaAssinatura, registrarEventoAssinado } from '../../ferramentas/lib/escritorio/assinatura.mjs';
import { criarCaso, atualizarCampos, alterarCaso, lerCaso } from '../../ferramentas/lib/escritorio/caso.mjs';

test('zapsign: telefone, signatário e corpo do documento', () => {
  assert.deepEqual(telefoneBr('+55 (82) 99999-0001'), { phone_country: '55', phone_number: '82999990001' });
  assert.equal(telefoneBr('123'), null);
  const s = signatario({ nome: 'Ana Teste (fictícia)', telefone: '5582999990001', cpf: '529.982.247-25', exigirCpf: true });
  assert.equal(s.send_automatic_whatsapp, true);
  assert.equal(s.cpf, '52998224725');
  assert.equal(signatario({ nome: 'B', email: 'b@exemplo.invalid' }).send_automatic_email, true);
  assert.throws(() => signatario({ nome: 'Sem contato' }), /sem telefone nem e-mail/);
  assert.throws(() => signatario({ nome: 'X', email: 'x@y.z', authMode: 'qualquer' }), /auth_mode/);
  assert.throws(() => corpoDoDocumento({ nome: 'd', markdown: 'texto [lacuna: x]', signatarios: [s] }), /lacuna/);
  assert.throws(() => corpoDoDocumento({ nome: 'd', markdown: 'ok', signatarios: [] }), /signatário/);
  assert.equal(corpoDoDocumento({ nome: 'd', markdown: 'ok', signatarios: [s], externalId: 'c:d' }).markdown_text, 'ok');
});

test('zapsign: sandbox por padrão, Bearer, erro da API e webhook', async () => {
  const chamadas = [];
  const fetchFn = async (url, init) => { chamadas.push({ url, init }); return { ok: true, text: async () => JSON.stringify({ token: 'T1', status: 'pending' }) }; };
  await criarDocumento({ token: 'segredo-de-teste', fetchFn }, { name: 'x' });
  assert.match(chamadas[0].url, /^https:\/\/sandbox\.api\.zapsign\.com\.br\/api\/v1\/docs\/$/);
  assert.equal(chamadas[0].init.headers.Authorization, 'Bearer segredo-de-teste');
  await criarDocumento({ token: 't', sandbox: false, fetchFn }, { name: 'x' });
  assert.match(chamadas[1].url, /^https:\/\/api\.zapsign\.com\.br/);
  await assert.rejects(criarDocumento({ token: '', fetchFn }, {}), /ZAPSIGN_API_TOKEN/);
  await assert.rejects(criarDocumento({ token: 't', fetchFn: async () => ({ ok: false, status: 400, text: async () => 'ruim' }) }, {}), /ZapSign 400/);
  assert.equal(webhookAutorizado('Bearer abc', 'abc'), true);
  assert.equal(webhookAutorizado('Bearer abd', 'abc'), false);
  assert.equal(webhookAutorizado(undefined, 'abc'), false);
  assert.equal(lerEventoAssinado({ event_type: 'doc_created' }), null);
  assert.deepEqual(lerEventoAssinado({ event_type: 'doc_signed', token: 'T1', external_id: 'c:d', status: 'signed', signed_file: 'http://x', signer_who_signed: { name: 'Ana' } }), { documento: 'T1', externalId: 'c:d', sandbox: false, finalizado: true, signed_file: 'http://x', quem: 'Ana' });
});

test('assinatura: só com pacote aprovado; confirmar; não duplica; status baixa o PDF; webhook registra', async () => {
  const raiz = mkdtempSync(join(tmpdir(), 'adv-assin-'));
  try {
    const pasta = join(raiz, 'caso');
    criarCaso(pasta, { beneficio: 'aposentadoria', apelido: 'Ana Teste (fictícia)' });
    atualizarCampos(pasta, 'cliente', { nome: 'Ana Teste (fictícia)', telefone: '5582999990001', cpf: '529.982.247-25', email: 'ana@exemplo.invalid' });
    const contratado = { nome: 'Maria Exemplo (fictícia)', email: 'maria@exemplo.invalid', cpf: '' };
    assert.throws(() => prepararAssinatura(pasta, { contratado }), /não foi aprovado/);
    const dir = join(pasta, 'adv', 'contratos');
    const { mkdirSync } = await import('node:fs');
    mkdirSync(dir, { recursive: true });
    const arqs = ['contrato-honorarios', 'procuracao-inss'].map((n) => { const a = join('adv', 'contratos', `${n}-2026-12-01.md`); writeFileSync(join(pasta, a), `<!-- modelo -->\n\n# ${n}\n\nTexto completo.`); return a; });
    alterarCaso(pasta, (c) => { c.contrato = { ...c.contrato, pacote_aprovado_por: 'Dra. Teste', pacote_documentos: arqs }; });
    const prep = prepararAssinatura(pasta, { contratado });
    assert.deepEqual(prep.documentos.map((d) => d.corpo.signers.length), [2, 1], 'a advogada só assina o contrato');
    assert.ok(!prep.documentos[0].corpo.markdown_text.includes('<!--'));
    const corpos = [];
    let n = 0;
    const fetchFn = async (url, init) => {
      if (init.method === 'POST') { corpos.push(JSON.parse(init.body)); return { ok: true, text: async () => JSON.stringify({ token: `TOK${++n}`, status: 'pending' }) }; }
      return { ok: true, text: async () => JSON.stringify({ token: url.split('/docs/')[1].replace('/', ''), status: 'signed', signed_file: 'http://arquivo/assinado.pdf', signers: [{ name: 'Ana', status: 'signed' }] }) };
    };
    const cfg = { token: 't', sandbox: true, fetchFn };
    await assert.rejects(enviarParaAssinatura(pasta, { contratado, cfg }), /--confirmar/);
    assert.equal(corpos.length, 0, 'sem confirmação, nada sai');
    const r = await enviarParaAssinatura(pasta, { contratado, cfg, confirmar: true, data: '2026-12-02' });
    assert.equal(r.enviados.length, 2);
    assert.equal(lerCaso(pasta).contrato.assinatura[0].sandbox, true);
    assert.ok(!JSON.stringify(lerCaso(pasta)).includes('sign_url'), 'o link de assinatura não é guardado');
    const r2 = await enviarParaAssinatura(pasta, { contratado, cfg, confirmar: true });
    assert.equal(r2.enviados.length, 0);
    assert.equal(corpos.length, 2, 'não cria duas vezes');
    const st = await situacaoDaAssinatura(pasta, { cfg, baixar: async () => Buffer.from('%PDF-assinado'), data: '2026-12-03' });
    assert.equal(st[0].status, 'signed');
    assert.match(st[0].arquivo_assinado, /_contrato-honorarios_requerente_assinado_sandbox\.pdf$/);
    assert.ok(existsSync(join(pasta, st[0].arquivo_assinado)));
    // webhook
    const caso = lerCaso(pasta);
    alterarCaso(pasta, (c) => { delete c.contrato.assinatura[1].arquivo_assinado; c.contrato.assinatura[1].status = 'pending'; });
    const ev = lerEventoAssinado({ event_type: 'doc_signed', token: 'TOK2', external_id: `${caso.id}:procuracao-inss`, status: 'signed', signed_file: 'http://x/y.pdf', signer_who_signed: { name: 'Ana' } });
    const ok = await registrarEventoAssinado([pasta], ev, { baixar: async () => Buffer.from('%PDF'), data: '2026-12-04' });
    assert.equal(ok.finalizado, true);
    assert.equal(lerCaso(pasta).contrato.assinatura[1].status, 'signed');
    assert.equal(await registrarEventoAssinado([pasta], { ...ev, externalId: 'outro:x' }), null);
  } finally { rmSync(raiz, { recursive: true, force: true }); }
});
