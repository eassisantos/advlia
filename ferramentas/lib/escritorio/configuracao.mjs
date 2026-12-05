// Configuração sugerida: o que falta para o ADV funcionar inteiro, por importância (essencial, recomendado, opcional),
// cada item com o comando ou o guia que resolve. Usada pelo `adv configuracao`, pelo gancho do início do dia (o ADV
// avisa no chat) e pelo método `verificar`. Só confere: não grava nada. Das chaves, só se cada uma está preenchida;
// nunca o valor. `rodar`, `existe` e `home` são injetáveis nos testes.
import { existsSync } from 'node:fs';
import { join } from 'node:path';
import { homedir } from 'node:os';
import { lerInpc, lerSerie } from '../fontes/apis.mjs';
import { conferirInstalacao, rodarPrograma } from './instalacao.mjs';
import { acharChaves, lerVariaveis } from '../atendimento/chaves.mjs';
import { faltamCredenciais, VARIAVEIS_GOOGLE } from '../fontes/google.mjs';

export const NIVEIS = ['essencial', 'recomendado', 'opcional'];
const WHATSAPP = ['WHATSAPP_TOKEN', 'WHATSAPP_PHONE_NUMBER_ID', 'WHATSAPP_APP_SECRET', 'WHATSAPP_VERIFY_TOKEN', 'ANTHROPIC_API_KEY'];

/**
 * Devolve [{ id, nivel, nome, ok, nota, como }] na ordem de importância. `config`: a do `adv config`.
 * `indices`: { inpc, selic } (padrão: o cache do adv).
 */
/** Como instalar cada programa, por sistema (Windows pelo winget; referência windows). */
export const COMO_INSTALAR = {
  linux: { pdftotext: 'sudo apt install poppler-utils', tesseract: 'sudo apt install tesseract-ocr tesseract-ocr-por', agendamento: 'bash ferramentas/agendamento/instalar.sh (vigia e backup; conta claude)', whisper: 'instale o whisper.cpp (whisper-cli no PATH)' },
  win32: { pdftotext: 'winget install oschwartz10612.Poppler (e abra um terminal novo)', tesseract: 'winget install UB-Mannheim.TesseractOCR (com o idioma português)', agendamento: 'powershell -ExecutionPolicy Bypass -File ferramentas\\agendamento\\instalar-windows.ps1 (vigia e backup)', whisper: 'baixe o whisper.cpp para Windows (whisper-cli.exe) e ponha a pasta no Path' },
  darwin: { pdftotext: 'brew install poppler', tesseract: 'brew install tesseract tesseract-lang', agendamento: 'ferramentas/agendamento/LEIA-ME.md (cron)', whisper: 'brew install whisper-cpp' },
};
export function sugestaoDeConfiguracao({ config = {}, rodar = rodarPrograma, existe = existsSync, home = homedir(), indices, plataforma = process.platform } = {}) {
  const como = COMO_INSTALAR[plataforma] || COMO_INSTALAR.linux;
  const r = [];
  const item = (id, nivel, nome, ok, nota, como) => r.push({ id, nivel, nome, ok: Boolean(ok), nota, como: ok ? '' : como });
  const esc = config.escritorio || '';
  const escOk = Boolean(esc) && existe(join(esc, 'casos'));
  item('escritorio', 'essencial', 'Pasta do escritório', escOk, escOk ? esc : esc ? `${esc} sem casos/` : 'não configurada',
    'adv config --escritorio <pasta> (casos reais na conta claude, em /home/<usuário>/dados-clientes/)');
  item('oab', 'essencial', 'OAB (intimações do DJEN)', (config.oabs || []).length, (config.oabs || []).map((o) => `${o.numero}/${o.uf}`).join(', ') || 'não configurada', 'adv config --oab 123456/UF');
  item('advogado', 'essencial', 'Advogada(o) que assina', config.advogado, config.advogado || 'não configurado', 'adv config --advogado "Nome que assina"');
  const ind = indices || { inpc: lerInpc().ultimo, selic: lerSerie('selic').ultimo };
  item('indices', 'essencial', 'Índices (INPC e SELIC)', ind.inpc && ind.selic, ind.inpc && ind.selic ? `INPC até ${ind.inpc}, SELIC até ${ind.selic}` : 'não baixados', 'adv indices atualizar');

  const inst = Object.fromEntries(conferirInstalacao({ config, rodar, existe, casa: home, plataforma }).map((i) => [i.id, i]));
  const de = (id, nivel, como) => { const i = inst[id]; if (i) item(id, nivel, i.nome, i.estado === 'ok', i.nota, como); };
  de('pdftotext', 'essencial', como.pdftotext);
  de('backup', 'recomendado', 'adv config --backup <pasta em outro disco> e adv backup');
  de('agendamento', 'recomendado', como.agendamento);
  de('tesseract', 'recomendado', como.tesseract);
  const busca = config.buscaCasos || [];
  item('busca_casos', 'recomendado', 'Pastas onde procurar casos (SINCRONIZAR)', busca.length, busca.join(', ') || 'nenhuma: o SINCRONIZAR só olha o escritório', 'adv config --busca-casos "<pasta1>,<pasta2>" (ou Configurações › ADV no painel)');

  // Chaves: o arquivo e, de cada integração, só se as variáveis estão preenchidas (nunca o valor).
  let chaves = null;
  try { chaves = acharChaves({ escritorio: escOk ? esc : '', home }); } catch { /* sem escritório */ }
  const arquivo = chaves?.existe ? chaves.caminho : '';
  item('chaves', 'opcional', 'Arquivo das chaves', arquivo, arquivo || 'não existe', 'adv chaves --gerar (situação no painel web: Ajustes › Integrações)');
  const v = arquivo ? lerVariaveis([...WHATSAPP, ...VARIAVEIS_GOOGLE], { arquivo }) : {};
  const faltaWa = WHATSAPP.filter((k) => !v[k]);
  item('whatsapp', 'opcional', 'Atendimento pelo WhatsApp', !faltaWa.length, faltaWa.length ? `faltam ${faltaWa.join(', ')}` : 'chaves preenchidas', 'whatsapp/servico/LEIA-ME.md (servidor da conta claude)');
  const faltaG = faltamCredenciais(v);
  item('google_agenda', 'opcional', 'Google Agenda', !faltaG.length, faltaG.length ? `faltam ${faltaG.join(', ')}` : 'credenciais preenchidas', 'referência google-agenda (passo a passo)');
  de('modelo_whisper', 'opcional', 'baixe o ggml-base.bin para ~/.local/share/whisper.cpp/models/');
  de('whisper', 'opcional', como.whisper);
  if (plataforma === 'linux') de('arecord', 'opcional', 'sudo apt install alsa-utils');
  return r.sort((a, b) => NIVEIS.indexOf(a.nivel) - NIVEIS.indexOf(b.nivel));
}

/** Texto curto para o chat: o que falta, por nível, com o comando. Vazio se não falta nada essencial nem recomendado. */
export function sugestaoEmTexto(itens, { so = ['essencial', 'recomendado'], maximo = 8 } = {}) {
  const faltam = itens.filter((i) => !i.ok && so.includes(i.nivel));
  if (!faltam.length) return '';
  return [
    `Configuração do ADV: falta(m) ${faltam.length} item(ns) ${so.join(' ou ')}:`,
    ...faltam.slice(0, maximo).map((i) => `- [${i.nivel}] ${i.nome}: ${i.como}`),
    ...(faltam.length > maximo ? [`- … e mais ${faltam.length - maximo} (adv configuracao)`] : []),
  ].join('\n');
}
