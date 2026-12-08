// Windows (0.83.0): regras de permissão com caminho POSIX, adv com barras normais, claude.exe sem shell, ditado,
// automações pelo Agendador, aviso sem o texto no comando e o pacote. Regras em referencias/windows.md.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, existsSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { caminhoDaRegra, advNoComando, regrasDoAdv, resolverClaude, posixDoCaminho } from '../../painel-web/servidor/plataforma.mjs';
import { ferramentasDoPedido, ferramentasDaConversa } from '../../painel-web/servidor/executor.mjs';
import { verificarDitado } from '../../ferramentas/lib/escritorio/ditado.mjs';
import { conferirInstalacao, TAREFAS_WINDOWS, TIMERS_ADV } from '../../ferramentas/lib/escritorio/instalacao.mjs';
import { sugestaoDeConfiguracao, COMO_INSTALAR } from '../../ferramentas/lib/escritorio/configuracao.mjs';
import { comandoDoAviso } from '../../ferramentas/lib/nucleo/notificar.mjs';
import { ambienteMinimo } from '../../ferramentas/ganchos/abrir-painel-web.mjs';

const RAIZ = join(dirname(fileURLToPath(import.meta.url)), '..', '..');
const WIN = 'C:\\Users\\Ana (fictício)\\adv';

test('regra de permissão: caminho absoluto em forma POSIX com //', () => {
  assert.equal(posixDoCaminho('C:\\Users\\Ana\\adv', 'win32'), '/c/Users/Ana/adv');
  assert.equal(caminhoDaRegra('C:\\Users\\Ana\\adv', 'win32'), '//c/Users/Ana/adv');
  assert.equal(caminhoDaRegra('/mnt/dados/adv', 'linux'), '//mnt/dados/adv');
  assert.equal(advNoComando(WIN, 'win32'), 'C:/Users/Ana (fictício)/adv/ferramentas/adv.mjs');
});

test('regras de Bash: só o adv, nas formas em que aparece no Windows', () => {
  const r = regrasDoAdv(WIN, ['tempo'], { plataforma: 'win32' });
  for (const forma of ['C:/Users/Ana (fictício)/adv/ferramentas/adv.mjs', '"C:/Users/Ana (fictício)/adv/ferramentas/adv.mjs"', '/c/Users/Ana (fictício)/adv/ferramentas/adv.mjs']) {
    assert.ok(r.includes(`Bash(node ${forma} tempo *)`), forma);
  }
  assert.ok(r.every((x) => /^Bash\(node "?(C:|\/c)[^ ]* \(fictício\)\/adv\/ferramentas\/adv\.mjs"? tempo \*\)$|^Bash\(node "C:\\Users.*adv\.mjs" tempo \*\)$/.test(x)), r.join(' | '));
  assert.deepEqual(regrasDoAdv('/p/adv', null, { plataforma: 'linux' }), ['Bash(node /p/adv/ferramentas/adv.mjs *)', 'Bash(node "/p/adv/ferramentas/adv.mjs" *)']);
});

test('no Linux as regras do executor seguem as mesmas (nada muda para quem já usa)', () => {
  const p = ferramentasDoPedido('2026-001-joana', '/p/adv');
  assert.ok(p.includes('Read(//p/adv/**)'));
  assert.ok(p.includes('Bash(node /p/adv/ferramentas/adv.mjs tempo *)') && !p.includes('Bash(node /p/adv/ferramentas/adv.mjs *)'));
  assert.ok(!p.some((x) => /^Bash\((?!node )/.test(x)), 'só o adv');
  assert.ok(ferramentasDaConversa('2026-001-joana', '/p/adv').includes('Bash(node /p/adv/ferramentas/adv.mjs tempo *)'));
});

test('Claude CLI no Windows: o claude.exe, nunca o claude.cmd por shell', () => {
  const existe = (f) => f === 'C:\\Ferramentas\\claude.exe';
  assert.deepEqual(resolverClaude({ Path: 'C:\\x;C:\\Ferramentas' }, 'win32', existe), { bin: 'C:\\Ferramentas\\claude.exe', erro: null });
  const local = resolverClaude({ Path: 'C:\\x', USERPROFILE: 'C:\\Users\\Ana' }, 'win32', (f) => f === 'C:\\Users\\Ana\\.local\\bin\\claude.exe');
  assert.equal(local.bin, 'C:\\Users\\Ana\\.local\\bin\\claude.exe');
  const soCmd = resolverClaude({ Path: 'C:\\npm' }, 'win32', (f) => f === 'C:\\npm\\claude.cmd');
  assert.match(soCmd.erro, /claude\.cmd/);
  assert.equal(resolverClaude({ ADV_CLAUDE_BIN: 'D:\\c\\claude.exe' }, 'win32', () => false).bin, 'D:\\c\\claude.exe');
  assert.equal(resolverClaude({}, 'linux').bin, 'claude');
});

test('ditado: PATH com ";" e whisper-cli.exe no Windows', () => {
  const modelo = 'C:\\m\\ggml-base.bin';
  const existe = (f) => f === modelo || f.endsWith('whisper-cli.exe');
  const r = verificarDitado({ ditadoModelo: modelo }, { existe, path: 'C:\\a;C:\\whisper', plataforma: 'win32' });
  assert.equal(r.pronto, true, r.motivo);
});

test('automações: no Windows, as tarefas \\ADV\\ do Agendador; o arecord não se aplica', () => {
  assert.equal(TAREFAS_WINDOWS.length, TIMERS_ADV.length);
  const chamadas = [];
  const rodar = (argv) => { chamadas.push(argv); return { ausente: false, ok: argv[0] === 'schtasks' && /vigia|backup/.test(argv[3]), saida: '' }; };
  const itens = conferirInstalacao({ rodar, existe: () => false, plataforma: 'win32', casa: 'C:\\Users\\Ana' });
  const ag = itens.find((i) => i.id === 'agendamento');
  assert.equal(ag.estado, 'ok', ag.nota);
  assert.match(ag.nota, /Agendador/);
  assert.ok(!chamadas.some((a) => a[0] === 'systemctl' || a[0] === 'arecord'));
  assert.equal(itens.find((i) => i.id === 'arecord').estado, 'nao');
  const sug = sugestaoDeConfiguracao({ rodar: () => ({ ausente: true, ok: false, saida: '' }), existe: () => false, home: 'C:\\Users\\Ana', plataforma: 'win32', indices: { inpc: '2026-10', selic: '2026-11' } });
  assert.equal(sug.find((i) => i.id === 'pdftotext').como, COMO_INSTALAR.win32.pdftotext);
  assert.ok(!sug.some((i) => /apt install/.test(i.como)));
});

test('aviso na área de trabalho: o texto nunca entra no comando', () => {
  const titulo = "ADV: 1 aviso'; Remove-Item C:\\ -Recurse; '";
  const w = comandoDoAviso(titulo, 'corpo $(x)', { plataforma: 'win32' });
  assert.equal(w.cmd, 'powershell.exe');
  assert.ok(!w.args.join(' ').includes('Remove-Item'), 'o texto vai por variável de ambiente');
  assert.equal(w.env.ADV_AVISO_TITULO, titulo);
  assert.equal(comandoDoAviso('t', 'c', { plataforma: 'linux', urgente: true }).args[1], '--urgency=critical');
});

test('painel: o servidor recebe as variáveis do Windows, nunca chave', () => {
  const env = ambienteMinimo({ SystemRoot: 'C:\\Windows', Path: 'C:\\x', USERPROFILE: 'C:\\Users\\Ana', APPDATA: 'C:\\a', ANTHROPIC_API_KEY: 'x', GITHUB_TOKEN: 'y', OUTRA: 'z' });
  assert.deepEqual(Object.keys(env).sort(), ['APPDATA', 'Path', 'SystemRoot', 'USERPROFILE']);
});

test('pacote e documentação do Windows: scripts com BOM, guia e referência citam o que existe', () => {
  for (const ps of ['scripts/instalar-windows.ps1', 'ferramentas/agendamento/instalar-windows.ps1']) {
    const b = readFileSync(join(RAIZ, ps));
    assert.deepEqual([...b.subarray(0, 3)], [0xef, 0xbb, 0xbf], `${ps}: UTF-8 com BOM (PowerShell 5.1 lê os acentos)`);
  }
  const ag = readFileSync(join(RAIZ, 'ferramentas/agendamento/instalar-windows.ps1'), 'utf8');
  for (const t of TAREFAS_WINDOWS) assert.ok(ag.includes(`'${t}'`), t);
  const ref = readFileSync(join(RAIZ, 'referencias/windows.md'), 'utf8');
  for (const p of Object.values(COMO_INSTALAR.win32)) { const cmd = p.match(/winget install \S+/)?.[0]; if (cmd) assert.ok(ref.includes(cmd), cmd); }
  assert.ok(existsSync(join(RAIZ, 'INSTALAR-WINDOWS.md')));
  assert.match(readFileSync(join(RAIZ, 'ferramentas/manutencao/pacote.mjs'), 'utf8'), /windows/);
});
