// Backup da pasta do escritório (casos, atendimento, vigia, intimações, relatórios, marketing, usuários e conversas do
// painel; nunca o que está em FORA_DO_BACKUP): um .tar.gz por dia no destino,
// com SHA-256 ao lado, conferido depois de gravado (o arquivo abre e tem todos os arquivos da origem) e rodízio dos
// mais antigos. Usa o `tar` do sistema; nada sai da máquina a não ser que o destino seja uma pasta sincronizada.
// O backup contém dados de clientes (LGPD): o destino deve ser um disco ou pasta de confiança, de preferência cifrado.
import { createHash } from 'node:crypto';
import { createReadStream, existsSync, mkdirSync, readdirSync, readFileSync, renameSync, rmSync, statSync, writeFileSync } from 'node:fs';
import { basename, dirname, join, relative, resolve, sep } from 'node:path';
import { spawnSync } from 'node:child_process';
import { ErroAdv } from '../nucleo/erro.mjs';
import { PASTA_CHAVES } from '../atendimento/chaves.mjs';

export const PADRAO_MANTER = 14;
/**
 * O que não vai para o backup (referencias/caso.md "Pasta do escritório"): as chaves (segredo), os anexos da Lia (ficam
 * só no computador, regra de referencias/lia.md) e os envios do painel (arquivo temporário antes de virar comando adv).
 */
export const FORA_DO_BACKUP = [PASTA_CHAVES, '.painel-web/lia/anexos', '.painel-web/envios'];
const foraDoBackup = (rel) => FORA_DO_BACKUP.some((f) => rel.split(sep).join('/') === f || rel.split(sep).join('/').startsWith(`${f}/`));
const RE_NOME = /^adv-backup-(\d{4}-\d{2}-\d{2})\.tar\.gz$/;
export const nomeDoBackup = (data) => `adv-backup-${data}.tar.gz`;

/** SHA-256 de um arquivo (em fluxo, serve para arquivos grandes). */
export function sha256(arquivo) {
  return new Promise((ok, erro) => {
    const h = createHash('sha256');
    createReadStream(arquivo).on('data', (b) => h.update(b)).on('end', () => ok(h.digest('hex'))).on('error', erro);
  });
}

/** Arquivos comuns dentro de uma pasta (recursivo), com caminho relativo a `base`. */
function arquivosDe(pasta, base = pasta) {
  const r = [];
  for (const n of readdirSync(pasta, { withFileTypes: true })) {
    const p = join(pasta, n.name);
    if (n.isDirectory()) r.push(...arquivosDe(p, base));
    else if (n.isFile()) r.push(relative(base, p));
  }
  return r;
}

/** Backups no destino, do mais novo para o mais antigo. */
export function listarBackups(destino) {
  if (!existsSync(destino)) return [];
  return readdirSync(destino).filter((n) => RE_NOME.test(n)).sort().reverse().map((n) => {
    const arquivo = join(destino, n);
    return { arquivo, data: n.match(RE_NOME)[1], bytes: statSync(arquivo).size, tem_sha256: existsSync(`${arquivo}.sha256`) };
  });
}

/** Confere um backup: o SHA-256 bate com o gravado e o tar abre. Devolve { ok, arquivos, motivo }. */
export async function verificarBackup(arquivo) {
  if (!existsSync(arquivo)) return { ok: false, arquivos: 0, motivo: 'arquivo não existe' };
  if (existsSync(`${arquivo}.sha256`)) {
    const esperado = readFileSync(`${arquivo}.sha256`, 'utf8').split(/\s+/)[0];
    if (esperado !== (await sha256(arquivo))) return { ok: false, arquivos: 0, motivo: 'SHA-256 não confere (arquivo alterado ou corrompido)' };
  }
  const t = spawnSync('tar', ['-tzf', arquivo], { encoding: 'utf8', maxBuffer: 256 * 1024 * 1024 });
  if (t.status !== 0) return { ok: false, arquivos: 0, motivo: `tar não abre: ${(t.stderr || '').trim().split('\n')[0]}` };
  const arquivos = t.stdout.split('\n').filter((l) => l && !l.endsWith('/')).length;
  return { ok: arquivos > 0, arquivos, motivo: arquivos > 0 ? '' : 'backup vazio' };
}

/**
 * Faz o backup de `escritorio` em `destino`: grava em arquivo parcial, confere (abre e tem todos os arquivos da origem),
 * renomeia, grava o .sha256 e apaga os backups além dos `manter` mais novos (só os arquivos com o nome do ADV).
 */
export async function fazerBackup(escritorio, destino, { data = new Date().toLocaleDateString('sv'), manter = PADRAO_MANTER } = {}) {
  const origem = resolve(escritorio);
  const dest = resolve(destino);
  if (!existsSync(join(origem, 'casos'))) throw new ErroAdv(`Não parece a pasta do escritório (sem casos/): ${origem}`);
  if (dest === origem || dest.startsWith(origem + sep)) throw new ErroAdv('O destino do backup não pode ficar dentro da pasta do escritório');
  if (!Number.isInteger(manter) || manter < 1) throw new ErroAdv('--manter deve ser um número inteiro a partir de 1');
  mkdirSync(dest, { recursive: true });
  const final = join(dest, nomeDoBackup(data));
  const parcial = `${final}.parcial`;
  const esperados = arquivosDe(origem).filter((f) => !foraDoBackup(f)).length;
  const t = spawnSync('tar', ['-czf', parcial, ...FORA_DO_BACKUP.map((f) => `--exclude=${basename(origem)}/${f}`), '-C', dirname(origem), basename(origem)], { encoding: 'utf8' });
  if (t.status !== 0) { rmSync(parcial, { force: true }); throw new ErroAdv(`tar falhou: ${(t.stderr || '').trim().split('\n')[0] || `código ${t.status}`}`); }
  const conf = await verificarBackup(parcial);
  if (!conf.ok || conf.arquivos < esperados) {
    rmSync(parcial, { force: true });
    throw new ErroAdv(`Backup não conferiu: ${conf.motivo || `${conf.arquivos} de ${esperados} arquivos`}`);
  }
  renameSync(parcial, final);
  const hash = await sha256(final);
  writeFileSync(`${final}.sha256`, `${hash}  ${basename(final)}\n`);
  const removidos = [];
  for (const b of listarBackups(dest).slice(manter)) {
    rmSync(b.arquivo, { force: true });
    rmSync(`${b.arquivo}.sha256`, { force: true });
    removidos.push(basename(b.arquivo));
  }
  return { arquivo: final, bytes: statSync(final).size, arquivos: conf.arquivos, sha256: hash, removidos };
}
