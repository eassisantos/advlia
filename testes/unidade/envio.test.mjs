// Resposta da equipe pelo painel e chaves coladas no painel local (decisões do dono, 02/12/2026).
import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, rmSync, writeFileSync, readFileSync, statSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { conferirResposta, registrarResposta, cancelarResposta, MAX_PENDENTES, LIBERAR_EM_S } from '../../ferramentas/lib/atendimento/envio.mjs';
import { enviosLiberados } from '../../ferramentas/lib/atendimento/atendente.mjs';
import { gravarChave, situacaoDasChaves } from '../../ferramentas/lib/atendimento/chaves.mjs';

test('resposta da equipe: guardas pelo papel, marcadores, quem pediu para parar e limite da fila', () => {
  assert.throws(() => conferirResposta('', 'equipe'), /vazia/);
  assert.throws(() => conferirResposta('Os honorários são 30%.', 'equipe'), /percentual/);
  assert.equal(conferirResposta('Os honorários são 30%, como na proposta.', 'advogada'), 'Os honorários são 30%, como na proposta.');
  assert.throws(() => conferirResposta('É garantido, pode ficar tranquila.', 'advogada'), /garantido/);
  assert.throws(() => conferirResposta('Me passa sua senha do Meu INSS', 'advogada'), /senha/);
  assert.throws(() => conferirResposta('Olá {{cliente.nome}}', 'equipe'), /marcador/);
  assert.throws(() => registrarResposta({ parou: true }, { texto: 'oi', por: 'Ana' }), /não receber mais/);
  const e = { ultima_entrada: new Date().toISOString(), envios_pendentes: [] };
  for (let i = 0; i < MAX_PENDENTES; i++) registrarResposta(e, { texto: `Mensagem ${i}`, por: 'Ana' });
  assert.throws(() => registrarResposta(e, { texto: 'mais uma', por: 'Ana' }), /esperando envio/);
  assert.equal(cancelarResposta(e, e.envios_pendentes[0].id).texto, 'Mensagem 0');
  assert.throws(() => cancelarResposta(e, 'nao-existe'), /não encontrada/);
});

test('o serviço só pega a resposta depois do minuto de desfazer e com a janela aberta', () => {
  const agora = new Date('2026-12-02T12:00:00Z');
  const e = { id: 'c-1', ultima_entrada: '2026-12-02T11:00:00Z', envios_pendentes: [] };
  const { item, janela_aberta } = registrarResposta(e, { texto: 'Bom dia!', por: 'Ana', agora });
  assert.equal(janela_aberta, true);
  assert.equal(enviosLiberados([e], agora).length, 0, 'ainda no minuto de desfazer');
  assert.equal(enviosLiberados([e], new Date(agora.getTime() + LIBERAR_EM_S * 1000)).length, 1);
  const fechada = { ...e, ultima_entrada: '2026-11-30T11:00:00Z' };
  assert.equal(enviosLiberados([fechada], new Date(agora.getTime() + 120_000)).length, 0, 'fora da janela: espera o convite');
  assert.equal(item.tipo, 'resposta');
});

test('chaves: grava só nomes do modelo, numa linha, sem mexer nas outras; 600; a situação não traz valor', () => {
  const d = mkdtempSync(join(tmpdir(), 'adv-chaves-'));
  try {
    const arq = join(d, 'adv.env');
    writeFileSync(arq, '# comentário\nADV_DATAJUD_CHAVE=\nWHATSAPP_TOKEN=antigo\n', { mode: 0o644 });
    gravarChave(arq, 'ADV_DATAJUD_CHAVE', 'nova-123');
    gravarChave(arq, 'WHATSAPP_TOKEN', '');
    gravarChave(arq, 'ANTHROPIC_API_KEY', 'sk-teste');
    const t = readFileSync(arq, 'utf8');
    assert.match(t, /^# comentário$/m);
    assert.match(t, /^ADV_DATAJUD_CHAVE=nova-123$/m);
    assert.match(t, /^WHATSAPP_TOKEN=$/m);
    assert.match(t, /^ANTHROPIC_API_KEY=sk-teste$/m);
    assert.equal(statSync(arq).mode & 0o777, 0o600);
    assert.throws(() => gravarChave(arq, 'PATH', '/x'), /não é do arquivo/);
    assert.throws(() => gravarChave(arq, 'ADV_DATAJUD_CHAVE', 'a\nPATH=/x'), /quebra de linha/);
    const sit = situacaoDasChaves(arq).flatMap((a) => a.variaveis);
    assert.equal(sit.find((v) => v.nome === 'ADV_DATAJUD_CHAVE').preenchida, true);
    assert.equal(sit.find((v) => v.nome === 'WHATSAPP_TOKEN').preenchida, false);
    assert.doesNotMatch(JSON.stringify(situacaoDasChaves(arq)), /nova-123|sk-teste/);
  } finally { rmSync(d, { recursive: true, force: true }); }
});

test('mensagem agendada: de 5 min a 30 dias; não sai nem convida antes da hora', async () => {
  const { lembretesDevidos } = await import('../../ferramentas/lib/atendimento/lembretes.mjs');
  const agora = new Date('2026-12-02T12:00:00Z');
  const e = { id: 'c-2', numero: '5500000000000', ultima_entrada: '2026-11-25T11:00:00Z', envios_pendentes: [], ficha: { nome: 'Fulana' } };
  assert.throws(() => registrarResposta(e, { texto: 'oi', por: 'Ana', agora, quando: '2026-12-02T12:01:00Z' }), /5 minutos/);
  assert.throws(() => registrarResposta(e, { texto: 'oi', por: 'Ana', agora, quando: '2027-02-01T12:00:00Z' }), /30 dias/);
  const { item } = registrarResposta(e, { texto: 'Lembrete: traga o RG.', por: 'Ana', agora, quando: '2026-12-05T13:00:00Z' });
  assert.equal(item.agendada, true);
  const cfg = { escritorio: { nome: 'Escritório', advogada: 'a Dra. X' } };
  assert.equal(lembretesDevidos([e], cfg, new Date('2026-12-04T12:00:00Z')).filter((l) => l.modelo === 'retomar_atendimento').length, 0, 'não convida antes da hora');
  assert.equal(lembretesDevidos([e], cfg, new Date('2026-12-05T13:30:00Z')).filter((l) => l.modelo === 'retomar_atendimento').length, 1, 'na hora, janela fechada: convida');
  const aberta = { ...e, ultima_entrada: '2026-12-05T12:30:00Z' };
  assert.equal(enviosLiberados([aberta], new Date('2026-12-05T12:59:00Z')).length, 0);
  assert.equal(enviosLiberados([aberta], new Date('2026-12-05T13:00:00Z')).length, 1);
});

test('avaliação: só com a janela aberta e uma por vez; a nota é lida de "5", "4 - ótimo", "nota 3"; "10" e "1,5" não', async () => {
  const { pedirAvaliacao, lerNota } = await import('../../ferramentas/lib/atendimento/envio.mjs');
  const agora = new Date('2026-12-02T12:00:00Z');
  assert.throws(() => pedirAvaliacao({ ultima_entrada: '2026-11-20T10:00:00Z' }, { por: 'Ana', agora }), /janela/);
  assert.deepEqual(lerNota('4 - ótimo'), { nota: 4, comentario: 'ótimo' });
  assert.deepEqual(lerNota('nota 3'), { nota: 3, comentario: '' });
  assert.equal(lerNota('10'), null);
  assert.equal(lerNota('1,5'), null);
  assert.equal(lerNota('quero falar com a advogada'), null);
});
