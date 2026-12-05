// O que o ADV usa nesta máquina além das APIs: voz (ditado e áudio do WhatsApp), leitura de documentos, backup e
// automações agendadas. Só confere (programa presente, modelo achado, pasta gravável, timer ativo); não instala nada.
// Devolve itens { id, grupo, nome, estado, nota } (`adv doutor --local [--json]`). Estado: ok · aviso (falta algo opcional ou atrasou) · erro (quebra o uso) · nao.
import { accessSync, constants, existsSync } from 'node:fs';
import { spawnSync } from 'node:child_process';
import { acharModelo } from './ditado.mjs';
import { listarBackups } from './backup.mjs';

/** Timers do systemd do usuário que `ferramentas/agendamento/instalar.sh` instala (lembretes só com o WhatsApp). */
export const TIMERS_ADV = ['adv-vigia-intimacoes.timer', 'adv-vigia-movimentos.timer', 'adv-vigia-prazos.timer', 'adv-vigia-direitos.timer', 'adv-backup.timer'];
export const TIMER_LEMBRETES = 'adv-lembretes.timer';
/** Backup mais velho que isto vira aviso (a mesma régua do `adv vigia prazos`, referência vigia). */
export const HORAS_BACKUP_ATRASADO = 36;
/**
 * No Windows, as mesmas automações viram tarefas do Agendador de Tarefas na pasta \ADV\ (instaladas por
 * `ferramentas/agendamento/instalar-windows.ps1`, nos mesmos horários dos timers; referência windows).
 */
export const TAREFAS_WINDOWS = TIMERS_ADV.map((t) => t.replace(/^adv-|\.timer$/g, ''));
export const TAREFA_LEMBRETES_WINDOWS = 'lembretes';
/** Liga o servidor do escritório ao entrar no Windows (ou o atalho "ADV servidor" na pasta Inicializar). */
export const TAREFA_SERVIDOR_WINDOWS = 'servidor';

const GRUPO_VOZ = 'Voz (ditado e áudio)';
const GRUPO_DOC = 'Leitura de documentos';
const GRUPO_AUTO = 'Backup e automações';

/** Roda um programa e devolve { ausente, ok, saida } (ausente: o programa não existe nesta máquina). */
export function rodarPrograma(argv) {
  const r = spawnSync(argv[0], argv.slice(1), { encoding: 'utf8', timeout: 10_000 });
  if (r.error?.code === 'ENOENT') return { ausente: true, ok: false, saida: '' };
  return { ausente: false, ok: r.status === 0, saida: `${r.stdout || ''}${r.stderr || ''}` };
}

/**
 * Confere a instalação local. `config`: a do `adv config`; `rodar` e `existe` podem ser trocados nos testes;
 * `agora`: Date de referência para a idade do backup.
 */
export function conferirInstalacao({ config = {}, rodar = rodarPrograma, existe = existsSync, gravavel, agora = new Date(), casa, plataforma = process.platform } = {}) {
  const itens = [];
  const item = (id, grupo, nome, estado, nota) => itens.push({ id, grupo, nome, estado, nota });
  const podeGravar = gravavel || ((p) => { try { accessSync(p, constants.W_OK); return true; } catch { return false; } });

  // Voz: opcional (o painel e o WhatsApp funcionam sem ela).
  if (plataforma === 'linux') {
    const arecord = rodar(['arecord', '--version']);
    item('arecord', GRUPO_VOZ, 'Microfone (arecord)', arecord.ausente ? 'aviso' : 'ok', arecord.ausente ? 'não instalado: sem ditado local (adv ditar; alsa-utils)' : 'instalado');
  } else {
    item('arecord', GRUPO_VOZ, 'Microfone (arecord)', 'nao', 'só no Linux: neste computador o ditado é pelo microfone do painel web (grava no navegador e transcreve com o whisper-cli)');
  }
  const whisper = rodar(['whisper-cli', '--help']);
  item('whisper', GRUPO_VOZ, 'Transcrição local (whisper.cpp)', whisper.ausente ? 'aviso' : 'ok', whisper.ausente ? 'whisper-cli não instalado: sem ditado nem áudio do WhatsApp transcrito' : 'instalado');
  try {
    const modelo = acharModelo(config, { existe, ...(casa ? { casa } : {}) });
    const nome = modelo.split(/[\\/]/).pop();
    item('modelo_whisper', GRUPO_VOZ, 'Modelo do whisper', /\.en\.bin$/.test(nome) ? 'aviso' : 'ok', /\.en\.bin$/.test(nome) ? `${nome} é só inglês: use um multilíngue (ggml-base.bin ou ggml-small.bin)` : nome);
  } catch (e) {
    item('modelo_whisper', GRUPO_VOZ, 'Modelo do whisper', 'aviso', e.message);
  }

  // Leitura de documentos: pdftotext é preciso para o CNIS; tesseract (OCR) é opcional.
  const pdf = rodar(['pdftotext', '-v']);
  item('pdftotext', GRUPO_DOC, 'PDF com texto (pdftotext)', pdf.ausente ? 'erro' : 'ok', pdf.ausente ? 'não instalado: o ADV não lê o CNIS em PDF (poppler-utils)' : 'instalado');
  const ocr = rodar(['tesseract', '--list-langs']);
  if (ocr.ausente) item('tesseract', GRUPO_DOC, 'Documento escaneado (tesseract)', 'aviso', 'não instalado: foto e PDF escaneado ficam para a equipe ler');
  else if (!/^por$/m.test(ocr.saida)) item('tesseract', GRUPO_DOC, 'Documento escaneado (tesseract)', 'aviso', 'instalado, sem o português: instale tesseract-ocr-por');
  else item('tesseract', GRUPO_DOC, 'Documento escaneado (tesseract)', 'ok', 'instalado, com português');

  // Backup: destino configurado, existente, gravável e com backup recente.
  const destino = config.backup || '';
  if (!destino) item('backup', GRUPO_AUTO, 'Backup do escritório', 'aviso', 'sem destino: adv config --backup <pasta em outro disco>');
  else if (!existe(destino)) item('backup', GRUPO_AUTO, 'Backup do escritório', 'erro', `destino não existe: ${destino} (disco desmontado?)`);
  else if (!podeGravar(destino)) item('backup', GRUPO_AUTO, 'Backup do escritório', 'erro', `sem permissão de gravar em ${destino}`);
  else {
    const ultimo = listarBackups(destino)[0];
    if (!ultimo) item('backup', GRUPO_AUTO, 'Backup do escritório', 'aviso', `nenhum backup ainda em ${destino}: adv backup`);
    else {
      const horas = (agora.getTime() - new Date(`${ultimo.data}T22:30:00`).getTime()) / 3_600_000;
      const data = ultimo.data.split('-').reverse().join('/');
      item('backup', GRUPO_AUTO, 'Backup do escritório', horas > HORAS_BACKUP_ATRASADO ? 'aviso' : 'ok', `${horas > HORAS_BACKUP_ATRASADO ? 'atrasado: ' : ''}último em ${data} · ${destino}`);
    }
  }

  // Automações: no Windows, as tarefas \ADV\ do Agendador; fora dele, os timers do systemd do usuário e, sem systemd, o cron.
  if (plataforma === 'win32') {
    const ativa = (t) => rodar(['schtasks', '/Query', '/TN', `\\ADV\\${t}`]).ok;
    const ativos = TAREFAS_WINDOWS.filter(ativa);
    const faltam = TAREFAS_WINDOWS.filter((t) => !ativos.includes(t));
    const extra = (ativa(TAREFA_LEMBRETES_WINDOWS) ? ' · lembretes do WhatsApp ativos' : ' · lembretes do WhatsApp desligados')
      + (ativa(TAREFA_SERVIDOR_WINDOWS) || (process.env.APPDATA && existe(`${process.env.APPDATA}/Microsoft/Windows/Start Menu/Programs/Startup/ADV servidor.lnk`)) ? ' · servidor do escritório liga ao entrar' : ' · servidor do escritório não liga sozinho (adv servidor)');
    if (!ativos.length) item('agendamento', GRUPO_AUTO, 'Automações agendadas', 'aviso', `nenhuma ativa (vigia e backup): powershell -ExecutionPolicy Bypass -File ferramentas\\agendamento\\instalar-windows.ps1${extra}`);
    else item('agendamento', GRUPO_AUTO, 'Automações agendadas', faltam.length ? 'aviso' : 'ok', `${ativos.length} de ${TAREFAS_WINDOWS.length} ativas no Agendador de Tarefas${faltam.length ? ` (faltam: ${faltam.join(', ')})` : ''}${extra}`);
    return itens;
  }
  const sc = rodar(['systemctl', '--user', 'is-active', ...TIMERS_ADV, TIMER_LEMBRETES]);
  if (!sc.ausente) {
    const estados = sc.saida.trim().split('\n').map((x) => x.trim());
    const ativos = TIMERS_ADV.filter((_, i) => estados[i] === 'active');
    const lembretes = estados[TIMERS_ADV.length] === 'active';
    const faltam = TIMERS_ADV.filter((t) => !ativos.includes(t)).map((t) => t.replace(/^adv-|\.timer$/g, ''));
    const extra = lembretes ? ' · lembretes do WhatsApp ativos' : ' · lembretes do WhatsApp desligados';
    if (!ativos.length) item('agendamento', GRUPO_AUTO, 'Automações agendadas', 'aviso', `nenhuma ativa (vigia e backup): bash ferramentas/agendamento/instalar.sh${extra}`);
    else item('agendamento', GRUPO_AUTO, 'Automações agendadas', faltam.length ? 'aviso' : 'ok', `${ativos.length} de ${TIMERS_ADV.length} ativas${faltam.length ? ` (faltam: ${faltam.join(', ')})` : ''}${extra}`);
  } else {
    const cron = rodar(['crontab', '-l']);
    const linhas = cron.ok ? cron.saida.split('\n').filter((l) => /adv\.mjs|lembretes\.mjs/.test(l) && !/^\s*#/.test(l)) : [];
    item('agendamento', GRUPO_AUTO, 'Automações agendadas', linhas.length ? 'ok' : 'aviso', linhas.length ? `${linhas.length} linha(s) do ADV no cron` : 'sem systemd e sem linha do ADV no cron (ferramentas/agendamento/LEIA-ME.md)');
  }
  return itens;
}
