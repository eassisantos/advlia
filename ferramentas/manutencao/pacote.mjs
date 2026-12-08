#!/usr/bin/env node
// Gera entrega/adv-<versão>.zip (o plugin pronto para instalar), o SHA-256 e entrega/INSTALAR.md. `npm run pacote`.
// Com --windows (`npm run pacote:windows`): entrega/adv-<versão>-windows.zip, sem os arquivos só do Linux (timers do
// systemd, instaladores .sh), com o guia INSTALAR-WINDOWS.md e os instaladores .ps1 (referência windows).
// Antes de empacotar: roda os testes de unidade e recusa se houver falha. Não inclui .git, caches nem resultados de evals.
import { readFileSync, mkdirSync, copyFileSync, writeFileSync, existsSync, rmSync, createReadStream } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { spawnSync } from 'node:child_process';
import { createHash } from 'node:crypto';

const RAIZ = join(dirname(fileURLToPath(import.meta.url)), '..', '..');
const { version } = JSON.parse(readFileSync(join(RAIZ, 'package.json'), 'utf8'));
const plugin = JSON.parse(readFileSync(join(RAIZ, existsSync(join(RAIZ, 'plugin.json')) ? 'plugin.json' : join('.claude-plugin', 'plugin.json')), 'utf8'));
if (plugin.version !== version) throw new Error(`Versões diferentes: package.json ${version} × plugin.json ${plugin.version}`);

const testes = spawnSync(process.execPath, ['--test', 'testes/unidade/*.test.mjs'], { cwd: RAIZ, encoding: 'utf8' });
if (testes.status !== 0) { console.error(testes.stdout.slice(-2000)); throw new Error('Testes falharam: pacote não gerado.'); }

const WINDOWS = process.argv.includes('--windows');
const nome = `adv-${version}${WINDOWS ? '-windows' : ''}.zip`;
const guia = WINDOWS ? 'INSTALAR-WINDOWS.md' : 'INSTALAR.md';
const saida = join(RAIZ, 'entrega');
mkdirSync(saida, { recursive: true });
const zip = join(saida, nome);
if (existsSync(zip)) rmSync(zip);
const excluir = ['.git/*', 'node_modules/*', '*/node_modules/*', 'entrega/*', 'evals/results/*', '*.log', '*/.cache/*', '*/__pycache__/*', '.claude/*', 'local.json', 'whatsapp/servico/avaliacao/resultados/*', '.playwright-mcp/*',
  // Só do Linux: no Windows as automações são o instalar-windows.ps1 e o plugin se instala pelo scripts/instalar-windows.ps1.
  ...(WINDOWS ? ['ferramentas/agendamento/*.service', 'ferramentas/agendamento/*.timer', 'ferramentas/agendamento/instalar.sh', 'scripts/instalar-em-conta.sh', 'INSTALAR.md'] : ['*.ps1', 'INSTALAR-WINDOWS.md'])];
// Segredos e dados nunca entram (07/12/2026: o .env do compose entrava no zip da 0.145.0 e da 0.146.0). Mesma lista do
// .dockerignore; o .env.example (sem valor) continua.
excluir.push('.env', '.env.*', '*/.env', '*/.env.*', '*.key', '*.pem', '*.p12', '*.pfx', 'chaves', '*/chaves', 'dados/*', 'backups/*', '.painel-web/*', 'segredos/*', '*/segredos/*', 'docker-compose.override.yml');
const r = spawnSync('zip', ['-r', '-q', '-X', zip, '.', '-x', ...excluir], { cwd: RAIZ, encoding: 'utf8' });
if (r.error?.code === 'ENOENT') throw new Error('zip não encontrado: instale o pacote zip');
if (r.status !== 0) throw new Error(`zip falhou: ${r.stderr}`);
const devolta = spawnSync('zip', ['-q', zip, '.env.example'], { cwd: RAIZ, encoding: 'utf8' });
if (existsSync(join(RAIZ, '.env.example')) && devolta.status !== 0) throw new Error(`zip falhou ao incluir o .env.example: ${devolta.stderr}`);
// Conferência depois de gerar: se um arquivo de segredo entrou mesmo assim, o pacote é apagado e nada é entregue.
const nomes = spawnSync('unzip', ['-Z1', zip], { encoding: 'utf8' }).stdout.split('\n');
const proibidos = nomes.filter((n) => /(^|\/)\.env(\.(?!example$)[^/]*)?$|\.(key|pem|p12|pfx)$|(^|\/)chaves$|(^|\/)segredos\/|^(dados|backups|\.painel-web)\//.test(n));
if (proibidos.length) { rmSync(zip); throw new Error(`Pacote recusado: arquivo de segredo ou de dados dentro (${proibidos.join(', ')}).`); }

const hash = createHash('sha256');
await new Promise((ok, erro) => createReadStream(zip).on('data', (d) => hash.update(d)).on('end', ok).on('error', erro));
const sha = hash.digest('hex');
writeFileSync(`${zip}.sha256`, `${sha}  ${nome}\n`);
copyFileSync(join(RAIZ, guia), join(saida, guia));
const lista = spawnSync('unzip', ['-l', zip], { encoding: 'utf8' }).stdout.trim().split('\n').at(-1);
console.log(`Pacote: entrega/${nome} (${lista.trim()})\nSHA-256: ${sha}\nGuia: entrega/${guia}`);
