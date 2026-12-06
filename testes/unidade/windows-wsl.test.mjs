// Instalação automática no Windows (WSL2 + Alpine + Docker): garantias lidas dos arquivos, sem Windows.
// A parte Linux foi provada num container Alpine (preparar-alpine.sh com o dockerd no ar, copiar-projeto.sh).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { execFileSync } from 'node:child_process';

const RAIZ = join(dirname(fileURLToPath(import.meta.url)), '..', '..');
const bytes = (rel) => readFileSync(join(RAIZ, rel));
const ler = (rel) => readFileSync(join(RAIZ, rel), 'utf8').replace(/^﻿/, '');

test('Windows: .ps1 com BOM (o PowerShell 5.1 lê sem BOM como ANSI e estraga os acentos) e .cmd com CRLF', () => {
  for (const f of ['windows/instalar-adv.ps1', 'windows/iniciar-adv.ps1']) {
    assert.deepEqual([...bytes(f).subarray(0, 3)], [0xef, 0xbb, 0xbf], `${f} sem BOM`);
  }
  const cmd = bytes('Instalar-ADV.cmd').toString('latin1');
  assert.ok(!/[^\r]\n/.test(cmd), 'Instalar-ADV.cmd precisa de CRLF');
  assert.match(cmd, /windows\\instalar-adv\.ps1/);
});

test('Alpine: baixado do site oficial e conferido pelo SHA-256 antes de importar', () => {
  const ps = ler('windows/instalar-adv.ps1');
  assert.match(ps, /https:\/\/dl-cdn\.alpinelinux\.org\/alpine\/latest-stable\/releases\//);
  assert.match(ps, /alpine-minirootfs/);
  assert.match(ps, /Get-FileHash -Algorithm SHA256/);
  const conferir = ps.indexOf('$confere -ne $sha'), importar = ps.indexOf('--import $Distro');
  assert.ok(conferir > 0 && importar > conferir, 'a conferência do SHA-256 vem antes do wsl --import');
});

test('administrador só para ativar o WSL; distribuição e atalho no usuário', () => {
  const ps = ler('windows/instalar-adv.ps1');
  assert.equal((ps.match(/-Verb RunAs/g) || []).length, 1);
  assert.match(ps, /'HabilitarWSL'\)/);
  assert.match(ps, /LOCALAPPDATA/);
  assert.match(ps, /GetFolderPath\('Desktop'\)/);
});

test('nenhuma senha passa pelos scripts do Windows', () => {
  for (const f of ['windows/instalar-adv.ps1', 'windows/iniciar-adv.ps1']) {
    assert.doesNotMatch(ler(f), /ADV_ADMIN_SENHA|Read-Host[^\n]*-AsSecureString|senha\s*=/i, f);
  }
});

test('atualização preserva o .env e a porta configurada', () => {
  const copiar = ler('windows/copiar-projeto.sh');
  assert.match(copiar, /\.env\|\.git\|/);
  const ps = ler('windows/instalar-adv.ps1');
  assert.match(ps, /PSBoundParameters\.ContainsKey\('Porta'\)/);
});

test('Alpine sem systemd: o Docker sobe pelo [boot] do wsl.conf, com a pasta criada antes', () => {
  const sh = ler('windows/preparar-alpine.sh');
  assert.match(sh, /\[boot\]\s*\ncommand = "\/usr\/local\/sbin\/adv-iniciar-docker"/);
  assert.ok(sh.indexOf('mkdir -p /usr/local/sbin') < sh.indexOf('cat > /usr/local/sbin/adv-iniciar-docker'));
  assert.match(sh, /docker-cli-compose/);
  for (const f of ['windows/preparar-alpine.sh', 'windows/copiar-projeto.sh']) execFileSync('sh', ['-n', join(RAIZ, f)]);
});

test('pacote WSL: leva o instalador automático e deixa fora só os .ps1 nativos do plugin', () => {
  const pacote = ler('scripts/pacote-wsl.sh');
  assert.doesNotMatch(pacote, /'\*\.ps1'/);
  assert.match(pacote, /'scripts\/instalar-windows\.ps1'/);
  assert.match(pacote, /'ferramentas\/agendamento\/instalar-windows\.ps1'/);
  assert.doesNotMatch(pacote, /'windows\//);
});
