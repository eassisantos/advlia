// adv backup — cópia diária da pasta do escritório, conferida, com rodízio. Para agendar: ferramentas/agendamento/.
import { existsSync } from 'node:fs';
import { resolve } from 'node:path';
import { notificar } from '../lib/nucleo/notificar.mjs';
import { ErroAdv } from '../lib/nucleo/erro.mjs';
import { fazerBackup, listarBackups, verificarBackup } from '../lib/escritorio/backup.mjs';
import { alertar } from '../lib/escritorio/vigia.mjs';
import { carregarConfig } from '../lib/fontes/apis.mjs';
import { json } from './_comum.mjs';

const mb = (b) => `${(b / 1024 / 1024).toFixed(1).replace('.', ',')} MB`;

export default {
  nome: 'backup',
  uso: 'adv backup [--destino <pasta>] [--manter 14] [--escritorio <pasta>] [--notificar]\n' +
    'adv backup listar [--destino <pasta>]\n' +
    'adv backup verificar <arquivo.tar.gz>',
  faz: 'Backup da pasta do escritório (.tar.gz por dia, com SHA-256), conferido depois de gravado, com rodízio dos antigos. Falha vira alerta.',
  detalhes: 'Destino padrão: "adv config --backup <pasta>" (outro disco ou pasta sincronizada de confiança; contém dados de clientes). Restaurar: tar -xzf <arquivo> -C <pasta>.',
  executar: async ({ pos, op }) => {
    const cfg = carregarConfig();
    if (pos[0] === 'verificar') {
      if (!pos[1]) throw new ErroAdv('Informe o arquivo do backup');
      const r = await verificarBackup(resolve(pos[1]));
      json(op, r, () => (r.ok ? `Backup íntegro: ${r.arquivos} arquivo(s).` : `Backup com problema: ${r.motivo}`));
      if (!r.ok) process.exitCode = 1;
      return;
    }
    const destino = op.destino || cfg.backup;
    if (!destino) throw new ErroAdv('Destino do backup não configurado: "adv config --backup <pasta>" ou --destino');
    if (pos[0] === 'listar') {
      const l = listarBackups(resolve(destino));
      return json(op, l, () => (l.length ? l.map((b) => `${b.data}  ${mb(b.bytes)}${b.tem_sha256 ? '' : '  (sem .sha256)'}  ${b.arquivo}`).join('\n') : `Nenhum backup em ${destino}.`));
    }
    const escritorio = resolve(op.escritorio || cfg.escritorio || '');
    if (!op.escritorio && !cfg.escritorio) throw new ErroAdv('Escritório não configurado: "adv config --escritorio <pasta>"');
    if (!existsSync(escritorio)) throw new ErroAdv(`Pasta do escritório não existe: ${escritorio}`);
    try {
      const r = await fazerBackup(escritorio, destino, { manter: Number(op.manter || cfg.backupManter || 14) });
      alertar(escritorio, [], { ultima: 'backup' });
      json(op, r, () => [`Backup conferido: ${r.arquivo} (${mb(r.bytes)}, ${r.arquivos} arquivo(s)).`, `SHA-256: ${r.sha256}`, ...(r.removidos.length ? [`Rodízio: removido(s) ${r.removidos.join(', ')}`] : [])].join('\n'));
    } catch (e) {
      const hoje = new Date().toLocaleDateString('sv');
      alertar(escritorio, [{ chave: `backup:${hoje}`, tipo: 'backup', nivel: 'alto', caso: null, texto: `Backup do escritório FALHOU hoje: ${e.message}. Os casos estão sem cópia nova.` }]);
      if (op.notificar) notificar('ADV: backup falhou', e.message, { urgente: true });
      throw e;
    }
  },
};
