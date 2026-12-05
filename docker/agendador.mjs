#!/usr/bin/env node
// Agendador leve do ADV para container Docker (substitui systemd/Agendador do Windows):
// roda periodicamente `adv vigia`, `adv servidor lembretes` (1x/dia se WhatsApp configurado) e `adv backup` (1x/dia se configurado).
import { execFile } from 'node:child_process';
import { existsSync, readFileSync, writeFileSync, mkdirSync } from 'node:fs';
import { join, resolve, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const ADV = resolve(dirname(fileURLToPath(import.meta.url)), '..', 'ferramentas', 'adv.mjs');

/** Decide quais rotinas devem rodar neste tick com base no estado salvo e no horário local. */
export function decidirRotinas({
  agoraMs = Date.now(),
  estado = {},
  vigiaCadaH = 6,
  lembretesHora = 9,
  backupHora = 3,
  fuso = process.env.TZ || 'America/Sao_Paulo',
} = {}) {
  const d = new Date(agoraMs);
  const partes = new Intl.DateTimeFormat('en-CA', {
    timeZone: fuso,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    hour12: false,
  }).formatToParts(d);
  const get = (t) => partes.find((p) => p.type === t)?.value || '';
  const hoje = `${get('year')}-${get('month')}-${get('day')}`;
  const hora = Number(get('hour') || 0);

  const rodar = [];
  const intervalVigiaMs = Math.max(1, Number(vigiaCadaH) || 6) * 3_600_000;
  if (!estado.vigia_em || agoraMs - Date.parse(estado.vigia_em) >= intervalVigiaMs) {
    rodar.push('vigia');
  }
  if (hora >= lembretesHora && estado.lembretes_dia !== hoje) {
    rodar.push('lembretes');
  }
  if (hora >= backupHora && estado.backup_dia !== hoje) {
    rodar.push('backup');
  }
  return { hoje, hora, rodar };
}

function rodarAdv(args, timeoutMs = 180_000) {
  return new Promise((ok) => {
    execFile(process.execPath, [ADV, ...args], { timeout: timeoutMs, maxBuffer: 8 * 1024 * 1024 }, (err, stdout, stderr) => {
      ok({ ok: !err, code: err?.code ?? 0, stdout: String(stdout || ''), stderr: String(stderr || '') });
    });
  });
}

function lerJsonSeguro(arq, padrao) {
  try { return existsSync(arq) ? JSON.parse(readFileSync(arq, 'utf8')) : padrao; } catch { return padrao; }
}

async function iniciar() {
  const escritorio = resolve(process.env.ADV_ESCRITORIO || '/dados/escritorio');
  const arqEstado = join(escritorio, '.painel-web', 'agendador.json');
  const vigiaCadaH = Number(process.env.ADV_VIGIA_CADA_H || 6);
  const lembretesHora = Number(process.env.ADV_LEMBRETES_HORA || 9);
  const backupHora = Number(process.env.ADV_BACKUP_HORA || 3);
  const tickMs = Math.max(60_000, Number(process.env.ADV_AGENDADOR_TICK_MS || 5 * 60_000));

  const log = (...a) => console.log(new Date().toISOString(), '[agendador]', ...a);
  const salvarEstado = (est) => {
    mkdirSync(dirname(arqEstado), { recursive: true });
    writeFileSync(arqEstado, JSON.stringify(est, null, 2));
  };

  async function ciclo() {
    if (!existsSync(join(escritorio, 'casos'))) return;
    const estado = lerJsonSeguro(arqEstado, {});
    const { hoje, rodar } = decidirRotinas({ estado, vigiaCadaH, lembretesHora, backupHora });

    for (const r of rodar) {
      if (r === 'vigia') {
        const res = await rodarAdv(['vigia', '--escritorio', escritorio], 240_000);
        estado.vigia_em = new Date().toISOString();
        log('vigia:', res.ok ? 'ok' : `falhou (${res.stderr.split('\n')[0]})`);
      } else if (r === 'lembretes') {
        const res = await rodarAdv(['servidor', 'lembretes', '--escritorio', escritorio], 120_000);
        estado.lembretes_dia = hoje;
        // Não faz barulho se simplesmente faltarem chaves ainda não preenchidas
        if (res.ok) log('lembretes: executados');
        else if (!/Faltam no arquivo das chaves|atendimento/.test(res.stderr)) log('lembretes:', res.stderr.split('\n')[0]);
      } else if (r === 'backup') {
        const cfg = lerJsonSeguro(process.env.ADV_CONFIG || '/dados/config.json', {});
        if (cfg.backup || process.env.ADV_BACKUP) {
          const res = await rodarAdv(['backup', '--escritorio', escritorio], 240_000);
          log('backup:', res.ok ? 'ok' : `falhou (${res.stderr.split('\n')[0]})`);
        }
        estado.backup_dia = hoje;
      }
      salvarEstado(estado);
    }
  }

  log(`ativo para ${escritorio} (vigia a cada ${vigiaCadaH}h, lembretes ${lembretesHora}h, backup ${backupHora}h)`);
  // Warm-up inicial de 2 minutos após subida para não disputar CPU no boot
  const warm = setTimeout(() => { ciclo().catch((e) => log('erro:', e.message)); }, Number(process.env.ADV_AGENDADOR_WARMUP_MS || 120_000));
  warm.unref();
  setInterval(() => { ciclo().catch((e) => log('erro:', e.message)); }, tickMs);
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  iniciar();
}
