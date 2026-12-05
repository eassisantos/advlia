// Backup do escritório, agenda A CONFIRMAR lida das intimações e avisos de compromisso ao cliente (dados fictícios).
import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, rmSync, writeFileSync, existsSync, readdirSync, mkdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { tmpdir } from 'node:os';
import { spawnSync } from 'node:child_process';
import { fazerBackup, listarBackups, verificarBackup, nomeDoBackup, FORA_DO_BACKUP } from '../../ferramentas/lib/escritorio/backup.mjs';
import { criarCaso, lerCaso, alterarCaso, agendar, atualizarCampos } from '../../ferramentas/lib/escritorio/caso.mjs';
import { vigiarIntimacoes, datasDeAtos } from '../../ferramentas/lib/escritorio/vigia.mjs';
import { ligarIntimacoes } from '../../ferramentas/lib/escritorio/dia.mjs';
import { montarNumeroCnj } from '../../ferramentas/lib/nucleo/cnj.mjs';
import { avisosDeCompromisso, registrarAvisoEnviado, numeroWhatsapp, COMPROMISSOS_AVISO } from '../../ferramentas/lib/atendimento/lembretes.mjs';

const tmp = () => mkdtempSync(join(tmpdir(), 'adv-bkl-'));

test('backup: grava, confere, lista, recusa destino dentro do escritório e faz rodízio', async () => {
  const raiz = tmp();
  try {
    const esc = join(raiz, 'escritorio');
    criarCaso(join(esc, 'casos', '2026-960-bk'), { apelido: 'Backup (fictício)' });
    writeFileSync(join(esc, 'casos', '2026-960-bk', 'nota.txt'), 'fictício');
    // Fica fora: chaves, anexos da Lia e envios do painel; as conversas e os usuários do painel entram.
    for (const [d, f] of [['chaves', 'adv.env'], ['.painel-web/lia/anexos/c1', 'a-000000000000.pdf'], ['.painel-web/envios', 'tmp.bin'], ['.painel-web/conversas', 'c1.json']]) {
      mkdirSync(join(esc, d), { recursive: true }); writeFileSync(join(esc, d, f), 'fictício');
    }
    const dest = join(raiz, 'dest');
    const r = await fazerBackup(esc, dest, { data: '2026-11-27', manter: 2 });
    assert.ok(r.arquivos >= 2);
    assert.equal((await verificarBackup(r.arquivo)).ok, true);
    assert.ok(existsSync(`${r.arquivo}.sha256`));
    // corrompido: o SHA-256 acusa
    writeFileSync(join(dest, nomeDoBackup('2026-11-20')), 'lixo');
    writeFileSync(join(dest, `${nomeDoBackup('2026-11-20')}.sha256`), `${'0'.repeat(64)}  x\n`);
    assert.match((await verificarBackup(join(dest, nomeDoBackup('2026-11-20')))).motivo, /SHA-256/);
    // rodízio: com manter 2, ficam os 2 mais novos
    await fazerBackup(esc, dest, { data: '2026-11-28', manter: 2 });
    assert.deepEqual(listarBackups(dest).map((b) => b.data), ['2026-11-28', '2026-11-27']);
    assert.ok(!existsSync(join(dest, `${nomeDoBackup('2026-11-20')}.sha256`)));
    await assert.rejects(fazerBackup(esc, join(esc, 'copia')), /dentro da pasta do escritório/);
    await assert.rejects(fazerBackup(join(raiz, 'nada'), dest), /sem casos/);
    // restaura
    const rest = join(raiz, 'rest'); mkdirSync(rest);
    assert.equal(spawnSync('tar', ['-xzf', r.arquivo, '-C', rest]).status, 0);
    assert.ok(existsSync(join(rest, 'escritorio', 'casos', '2026-960-bk', 'nota.txt')));
    assert.ok(existsSync(join(rest, 'escritorio', '.painel-web', 'conversas', 'c1.json')));
    for (const fora of ['chaves', '.painel-web/lia/anexos', '.painel-web/envios']) assert.ok(!existsSync(join(rest, 'escritorio', fora)), fora);
    assert.equal(readdirSync(dest).filter((n) => n.endsWith('.parcial')).length, 0);
  } finally { rmSync(raiz, { recursive: true, force: true }); }
});

test('agenda: data de perícia na intimação vira compromisso A CONFIRMAR, sem sobrescrever o que já existe', () => {
  const esc = tmp();
  try {
    const num = montarNumeroCnj({ n: 7777, a: '2026', j: '4', tr: '05', o: '8300' });
    const pasta = join(esc, 'casos', '2026-961-ag');
    criarCaso(pasta, { apelido: 'Agenda (fictício)', fase: 'judicial' });
    alterarCaso(pasta, (c) => { c.processos = [{ numero: num, tipo: 'judicial', tribunal: 'trf5' }]; });
    agendar(pasta, { tipo: 'audiencia', data: '2027-02-03', hora: '10:00', local: 'Sala 2' });
    const itens = ligarIntimacoes([
      { id: 1, processo: num, tribunal: 'TRF5', tipo: 'Intimação', disponibilizacao: '2026-11-27', texto: 'Perícia médica designada para 15/12/2026, às 9h30 (fictício).' },
      { id: 2, processo: num, tribunal: 'TRF5', tipo: 'Intimação', disponibilizacao: '2026-11-27', texto: 'Audiência de instrução em 03/02/2027 às 14:00.' },
    ], esc);
    const r = vigiarIntimacoes(esc, itens, { agora: Date.parse('2026-11-27T12:00:00Z') });
    const agenda = lerCaso(pasta).agenda;
    const per = agenda.find((e) => e.tipo === 'pericia_medica');
    assert.deepEqual([per.data, per.hora, per.a_confirmar], ['2026-12-15', '09:30', true]);
    assert.equal(agenda.find((e) => e.tipo === 'audiencia').hora, '10:00'); // a já cadastrada não muda
    assert.ok(r.novos.some((a) => a.tipo === 'agenda' && /PERÍCIA em 15\/12\/2026 às 09:30 lançada na agenda A CONFIRMAR/.test(a.texto)));
    // confirmar pelo comando
    const c = spawnSync(process.execPath, ['ferramentas/adv.mjs', 'agenda', 'confirmar', '--caso', pasta, '--data', '2026-12-15', '--local', 'Rua Fictícia, 10', '--por', 'Dra. X'], { encoding: 'utf8' });
    assert.equal(c.status, 0, c.stderr);
    const conf = lerCaso(pasta).agenda.find((e) => e.tipo === 'pericia_medica');
    assert.deepEqual([conf.a_confirmar, conf.local, conf.confirmado_por], [false, 'Rua Fictícia, 10', 'Dra. X']);
    assert.deepEqual(datasDeAtos('Perícia realizada em 01/11/2026.', '2026-11-27'), []);
  } finally { rmSync(esc, { recursive: true, force: true }); }
});

test('avisos ao cliente: 7 e 1 dia antes, só com canal e autorização, nunca a confirmar, realizado ou para quem parou', () => {
  const esc = tmp();
  try {
    const cfg = { lembretes: { compromissos: true } };
    const pasta = join(esc, 'casos', '2026-962-av');
    criarCaso(pasta, { apelido: 'Aviso (fictício)' });
    atualizarCampos(pasta, 'cliente', { nome: 'Maria Teste (fictícia)', telefone: '(82) 99999-0000', canal_preferido: 'WhatsApp', consentimento_lgpd: true });
    agendar(pasta, { tipo: 'pericia_medica', data: '2026-12-02', hora: '09:30', local: 'Agência do INSS (fictícia)' }); // faltam 5
    agendar(pasta, { tipo: 'audiencia', data: '2026-11-28', hora: '14:00' });                                         // amanhã
    agendar(pasta, { tipo: 'avaliacao_social', data: '2026-12-01', a_confirmar: true });                                // a confirmar
    agendar(pasta, { tipo: 'atendimento', data: '2026-12-01' });                                                        // consulta: outro lembrete
    const agora = new Date('2026-11-27T12:00:00');
    const { devidos } = avisosDeCompromisso(esc, [], cfg, agora);
    assert.deepEqual(devidos.map((d) => [d.evento.tipo, d.quando]).sort(), [['audiencia', '1d'], ['pericia_medica', '7d']]);
    const per = devidos.find((d) => d.evento.tipo === 'pericia_medica');
    assert.equal(per.numero, '5582999990000');
    assert.deepEqual(per.parametros.slice(0, 5), ['Maria', 'a sua perícia médica', 'quarta-feira, 02/12/2026', '09:30', 'Agência do INSS (fictícia)']);
    assert.match(devidos.find((d) => d.quando === '1d').parametros[2], /^amanhã, sábado, 28\/11\/2026$/);
    // depois de enviado, não repete e fica anotado
    registrarAvisoEnviado(pasta, per.evento, '7d');
    assert.equal(avisosDeCompromisso(esc, [], cfg, agora).devidos.length, 1);
    assert.ok(lerCaso(pasta).anotacoes.some((a) => a.tipo === 'aviso'));
    // sem autorização LGPD: fica para a equipe
    atualizarCampos(pasta, 'cliente', { consentimento_lgpd: false });
    const s = avisosDeCompromisso(esc, [], cfg, agora);
    assert.equal(s.devidos.length, 0);
    assert.equal(s.sem_canal.length, 1);
    // contato do WhatsApp ligado ao caso: usa o número dele; se pediu para parar, nada
    assert.equal(avisosDeCompromisso(esc, [{ id: 'c-1', numero: '5582988887777', caso: pasta, ficha: { nome: 'Maria' } }], cfg, agora).devidos[0].numero, '5582988887777');
    assert.equal(avisosDeCompromisso(esc, [{ id: 'c-1', numero: '5582988887777', caso: pasta, parou: true }], cfg, agora).devidos.length, 0);
    assert.equal(avisosDeCompromisso(esc, [], { lembretes: { compromissos: false } }, agora).devidos.length, 0);
    assert.equal(numeroWhatsapp('123'), '');
  } finally { rmSync(esc, { recursive: true, force: true }); }
});

test('avisos ao cliente: referencias/whatsapp.md repete COMPROMISSOS_AVISO (fonte única)', async () => {
  const { readFileSync } = await import('node:fs');
  const md = readFileSync(new URL('../../referencias/whatsapp.md', import.meta.url), 'utf8');
  for (const [tipo, c] of Object.entries(COMPROMISSOS_AVISO)) assert.ok(md.includes(`| \`${tipo}\` | ${c.oque} | ${c.orientacao} |`), `falta ${tipo}`);
  const modelo = JSON.parse(readFileSync(new URL('../../whatsapp/modelos-meta/lembrete_compromisso.json', import.meta.url), 'utf8'));
  assert.equal((modelo.components[0].text.match(/\{\{\d\}\}/g) || []).length, 6);
});

test('backup: referencias/caso.md lista o que fica fora (FORA_DO_BACKUP, fonte única)', () => {
  const ref = readFileSync(new URL('../../referencias/caso.md', import.meta.url), 'utf8');
  for (const f of FORA_DO_BACKUP) assert.ok(ref.includes(`\`${f}/\``), `referencias/caso.md não cita ${f}/`);
});
