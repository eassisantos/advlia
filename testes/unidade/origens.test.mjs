// Origem do contato: o referral da Meta (anúncio "clique para o WhatsApp") vira estado.origem e, no caso aberto pelo
// atendimento, cliente.origem = anuncio e origem_contato; adv producao origens conta casos, contratos e protocolos por
// anúncio, e os contatos que não viraram caso. Só contagens; dados fictícios.
import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, rmSync } from 'node:fs';
import { join } from 'node:path';
import { tmpdir } from 'node:os';
import { lerMensagens } from '../../whatsapp/servico/webhook.mjs';
import { criarCaso, alterarCaso, lerCaso } from '../../ferramentas/lib/escritorio/caso.mjs';
import { garantirCaso } from '../../ferramentas/lib/atendimento/ferramentas.mjs';
import { novoEstado } from '../../ferramentas/lib/atendimento/estado.mjs';
import { origensDosCasos } from '../../ferramentas/lib/escritorio/producao.mjs';

test('origem: o webhook lê o referral do anúncio; o caso aberto pelo atendimento guarda a origem', () => {
  const payload = { object: 'whatsapp_business_account', entry: [{ changes: [{ field: 'messages', value: {
    metadata: { phone_number_id: '1' }, contacts: [{ wa_id: '5500000000001', profile: { name: 'Contato (fictício)' } }],
    messages: [{ from: '5500000000001', id: 'm1', timestamp: '1764200000', type: 'text', text: { body: 'oi' },
      referral: { source_type: 'ad', source_id: '120000000001', source_url: 'https://fb.me/exemplo', headline: 'BPC negado? (fictício)', body: 'não guardar' } }],
  } }] }] };
  const [m] = lerMensagens(payload);
  assert.deepEqual(m.referral, { tipo: 'ad', id: '120000000001', url: 'https://fb.me/exemplo', titulo: 'BPC negado? (fictício)' });
  const raiz = mkdtempSync(join(tmpdir(), 'adv-origem-'));
  try {
    const estado = novoEstado('5500000000001', 'Contato (fictício)');
    estado.ficha = { ...estado.ficha, nome: 'Rosa Teste (fictícia)', beneficio: 'bpc' };
    estado.origem = { canal: 'anuncio', ...m.referral, em: '2026-11-27' };
    const pasta = garantirCaso(raiz, estado);
    const c = lerCaso(pasta);
    assert.equal(c.cliente.origem, 'anuncio');
    assert.deepEqual(c.origem_contato, { canal: 'anuncio', anuncio_id: '120000000001', titulo: 'BPC negado? (fictício)', url: 'https://fb.me/exemplo', em: '2026-11-27' });
  } finally { rmSync(raiz, { recursive: true, force: true }); }
});

test('origens: casos, contratos e protocolos por origem e anúncio; contatos sem caso contam', () => {
  const raiz = mkdtempSync(join(tmpdir(), 'adv-origens-'));
  try {
    const caso = (id, origem, titulo, etapa, assinado) => {
      const p = join(raiz, 'casos', id);
      criarCaso(p, { beneficio: 'bpc_loas', apelido: `${id} (fictício)` });
      alterarCaso(p, (c) => { c.cliente.origem = origem; c.etapa = etapa; if (titulo) c.origem_contato = { canal: origem, titulo }; if (assinado) c.contrato.assinado_em = '2026-11-20'; });
    };
    caso('2026-001-a', 'anuncio', 'BPC negado?', 'protocolo', true);
    caso('2026-002-b', 'anuncio', 'BPC negado?', 'documentos', true);
    caso('2026-003-c', 'anuncio', 'Aposentadoria rural', 'triagem', false);
    caso('2026-004-d', 'indicacao', '', 'acompanhamento', true);
    const contatos = [{ caso: '', origem: { canal: 'anuncio', titulo: 'BPC negado?' } }, { caso: '', origem: { canal: 'whatsapp' } }, { caso: '/x', origem: { canal: 'anuncio', titulo: 'BPC negado?' } }];
    const o = origensDosCasos(raiz, { contatos });
    assert.deepEqual(o, [
      { origem: 'anuncio', anuncio: 'BPC negado?', contatos: 3, casos: 2, contratados: 2, protocolados: 1 },
      { origem: 'anuncio', anuncio: 'Aposentadoria rural', contatos: 1, casos: 1, contratados: 0, protocolados: 0 },
      { origem: 'indicacao', anuncio: '', contatos: 1, casos: 1, contratados: 1, protocolados: 1 },
      { origem: 'whatsapp', anuncio: '', contatos: 1, casos: 0, contratados: 0, protocolados: 0 },
    ]);
  } finally { rmSync(raiz, { recursive: true, force: true }); }
});
