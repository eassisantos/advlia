// adv servidor — o servidor do escritório: liga o painel web com o executor da equipe e, com o WhatsApp pronto, a Lia;
// religa o que cair. Fica no ar enquanto o processo vive (Ctrl+C para). No Windows, a tarefa "servidor" do Agendador
// (ferramentas/agendamento/instalar-windows.ps1) roda `adv servidor --fundo` ao entrar no Windows.
import { spawn, spawnSync } from 'node:child_process';
import { closeSync, mkdirSync, openSync, appendFileSync, statSync, truncateSync, existsSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { ErroAdv } from '../lib/nucleo/erro.mjs';
import { carregarConfig, DIR_CACHE } from '../lib/fontes/apis.mjs';
import { acharChaves, lerVariaveis } from '../lib/atendimento/chaves.mjs';
import { lerConfigAtendimento } from '../lib/atendimento/config.mjs';
import { planoDoServidor, planoDosLembretes, criarSupervisor, lerEstado, gravarEstado, processoVivo, PORTA_PAINEL, PORTA_LIA, VARIAVEIS_LIA, VARIAVEIS_EVOLUTION, VARIAVEIS_LIA_OPCIONAIS } from '../lib/escritorio/servidor.mjs';
import { ambienteMinimo, motivoParaNaoLigar, quemResponde } from '../ganchos/abrir-painel-web.mjs';
import { json } from './_comum.mjs';

const ADV = resolve(dirname(fileURLToPath(import.meta.url)), '..', 'adv.mjs');
const LOG = join(DIR_CACHE, 'servidor.log');
const LIMITE_LOG = 5 * 1024 * 1024;

function escritorioDe(op) {
  const e = op.escritorio || carregarConfig().escritorio;
  if (!e) throw new ErroAdv('Escritório não configurado: "adv config --escritorio <pasta>"');
  return resolve(String(e));
}
/** Os valores das chaves só vão para o ambiente da Lia; aqui nada é impresso. */
function chavesDaLia(esc) {
  let arquivo = '';
  try { const r = acharChaves({ escritorio: esc }); if (r.existe) arquivo = r.caminho; } catch { /* sem arquivo: só o ambiente */ }
  return lerVariaveis([...VARIAVEIS_LIA, ...VARIAVEIS_EVOLUTION, ...VARIAVEIS_LIA_OPCIONAIS], { arquivo });
}
/** Canais do WhatsApp da configuração do atendimento (Lote 2); sem configuração ou com erro, nenhum (o ambiente decide). */
function canaisDe(esc) {
  try { return lerConfigAtendimento(esc, { exigir: false }).canais; } catch { return []; }
}
function montarPlano(op, esc) {
  return planoDoServidor({
    escritorio: esc,
    porta: Number(op.porta || process.env.ADV_PAINEL_PORTA || PORTA_PAINEL),
    portaLia: Number(op['porta-lia'] || PORTA_LIA),
    lia: op.lia === undefined || op.lia === true ? 'auto' : String(op.lia),
    rede: Boolean(op.rede), https: Boolean(op.https), executor: !op['sem-executor'],
    chaves: op.lia === 'nao' ? {} : chavesDaLia(esc),
    canais: canaisDe(esc),
    ambiente: ambienteMinimo(),
  });
}
const textoPlano = (p) => [
  ...p.partes.map((x) => `- ${x.nome}: porta ${x.porta}${x.nome === 'painel' && x.argv.includes('--executor') ? ', com o executor da equipe' : ''}`),
  ...p.fora.map((x) => `- ${x.nome}: fica desligada (${x.motivo})`),
].join('\n');

function textoEstado(e) {
  if (!e) return 'Servidor do escritório: nunca ligado neste escritório.';
  if (!e.no_ar) return `Servidor do escritório: fora do ar (último pid ${e.pid}, ligado em ${e.desde}).`;
  return [`Servidor do escritório no ar (pid ${e.pid}, desde ${e.desde}).`,
    ...e.partes.map((p) => `- ${p.nome}: ${p.no_ar ? `no ar, porta ${p.porta}, pid ${p.pid}` : 'religando'}${p.religadas ? ` (religada ${p.religadas}x; última saída ${p.ultima_saida?.em || '—'})` : ''}`),
    ...(e.fora || []).map((f) => `- ${f.nome}: desligada (${f.motivo})`)].join('\n');
}

function escreverLog(nome, texto) {
  mkdirSync(DIR_CACHE, { recursive: true });
  appendFileSync(LOG, `${new Date().toISOString()} [${nome}] ${String(texto).replace(/\s+$/, '')}\n`);
}

async function ligar(op) {
  const esc = escritorioDe(op);
  const antes = lerEstado(esc);
  if (antes?.no_ar) throw new ErroAdv(`O servidor do escritório já está no ar (pid ${antes.pid}). Veja: adv servidor estado`);
  const motivo = await motivoParaNaoLigar(esc);
  if (motivo) throw new ErroAdv(motivo.replace(/^Painel web: /, ''));
  const plano = montarPlano(op, esc);
  mkdirSync(DIR_CACHE, { recursive: true });
  try { if (existsSync(LOG) && statSync(LOG).size > LIMITE_LOG) truncateSync(LOG, 0); } catch { /* segue */ }
  const log = (nome, t) => { escreverLog(nome, t); if (!op.fundo) console.log(`[${nome}] ${t}`); };
  const ocupada = await quemResponde(plano.partes[0].porta);
  if (ocupada) log('painel', ocupada === 'adv'
    ? `a porta ${plano.partes[0].porta} já tem um painel do ADV (aberto pelo /adv, sem o executor?). O servidor tenta de novo até ela ficar livre.`
    : `a porta ${plano.partes[0].porta} está ocupada por outro programa; o servidor tenta de novo até ela ficar livre.`);
  const iniciar = (parte) => {
    const filho = spawn(process.execPath, parte.argv, { cwd: dirname(parte.argv[0]), env: parte.env, stdio: ['ignore', 'pipe', 'pipe'], windowsHide: true });
    const passar = (b) => { for (const l of String(b).split('\n')) if (l.trim()) log(parte.nome, l); };
    filho.stdout.on('data', passar); filho.stderr.on('data', passar);
    return filho;
  };
  const sup = criarSupervisor({ plano, iniciar, log, aoMudar: (e) => gravarEstado(esc, e) });
  const parar = () => { sup.parar(); process.exit(0); };
  process.on('SIGINT', parar); process.on('SIGTERM', parar); process.on('SIGBREAK', parar);
  sup.ligar();
  if (!op.fundo) console.log(`Servidor do escritório no ar. Painel: http://127.0.0.1:${plano.partes[0].porta}  (Ctrl+C para parar; log em ${LOG})`);
  await new Promise(() => {});   // fica no ar
}

/** Lança o servidor desligado do terminal (sem janela no Windows) e espera ele gravar o estado. */
async function emFundo(op) {
  const esc = escritorioDe(op);
  const antes = lerEstado(esc);
  if (antes?.no_ar) return json(op, antes, () => `O servidor do escritório já está no ar (pid ${antes.pid}).`);
  const plano = montarPlano(op, esc);   // falha aqui, na frente da pessoa, e não no fundo
  const motivo = await motivoParaNaoLigar(esc);
  if (motivo) throw new ErroAdv(motivo.replace(/^Painel web: /, ''));
  mkdirSync(DIR_CACHE, { recursive: true });
  const fd = openSync(LOG, 'a');
  const args = process.argv.slice(2).filter((a) => a !== '--fundo' && a !== '--json');
  const filho = spawn(process.execPath, [ADV, ...args, '--fundo-filho', '--escritorio', esc], { detached: true, windowsHide: true, stdio: ['ignore', fd, fd], env: process.env });
  filho.unref(); closeSync(fd);
  const limite = Date.now() + 10_000;
  let e = null;
  while (Date.now() < limite) {
    await new Promise((r) => setTimeout(r, 300));
    e = lerEstado(esc);
    if (e?.no_ar && e.pid === filho.pid) break;
  }
  if (!e?.no_ar) throw new ErroAdv(`O servidor não subiu a tempo: veja ${LOG}`);
  return json(op, e, () => `Servidor do escritório ligado em segundo plano (pid ${e.pid}).\n${textoPlano(plano)}\nLog: ${LOG}`);
}

async function parar(op) {
  const esc = escritorioDe(op);
  const e = lerEstado(esc);
  if (!e?.no_ar) return json(op, { parado: false }, () => 'O servidor do escritório não está no ar.');
  // Primeiro o supervisor (senão ele religa a parte parada); depois cada parte pelo próprio pid, porque no Windows
  // matar o pai não leva os filhos.
  try { process.kill(e.pid); } catch { /* já saiu */ }
  await new Promise((r) => setTimeout(r, 500));
  for (const p of e.partes || []) if (p.pid && processoVivo(p.pid)) { try { process.kill(p.pid); } catch { /* já saiu */ } }
  gravarEstado(esc, { ...e, ligado: false, no_ar: undefined, parado_em: new Date().toISOString(), partes: (e.partes || []).map((p) => ({ ...p, pid: null, no_ar: false })) });
  return json(op, { parado: true, pid: e.pid }, () => `Servidor do escritório parado (pid ${e.pid}).`);
}

export default {
  nome: 'servidor',
  uso: 'adv servidor [estado|parar|lembretes [--seco]] [--fundo] [--seco] [--escritorio <pasta>] [--porta 8787] [--porta-lia 8788] [--lia auto|sim|nao] [--sem-executor] [--rede --https] [--json]',
  faz: 'Servidor do escritório: liga o painel web com o executor da equipe e, com o WhatsApp pronto, a Lia; religa o que cair. "estado" mostra o que está no ar; "parar" desliga.',
  detalhes: `Sem subcomando, fica no ar no terminal (Ctrl+C para). --fundo liga em segundo plano, sem janela (é o que a tarefa "servidor" do Agendador de Tarefas roda ao entrar no Windows). --seco só mostra o que ligaria.
A Lia (whatsapp/servico) liga sozinha quando há a dependência instalada, as chaves do WhatsApp e da API do Claude no arquivo das chaves e a configuração do atendimento; senão fica desligada e o motivo aparece. Porta da Lia: ${PORTA_LIA}.
As rotinas (vigia, backup) continuam no agendador do sistema. Estado em <escritório>/.painel-web/servidor.json; log em ~/.cache/adv/servidor.log (sem conteúdo de mensagem nem chave).`,
  executar: async ({ pos, op }) => {
    const sub = pos[0];
    if (sub === 'estado') { const e = lerEstado(escritorioDe(op)); return json(op, e, () => textoEstado(e)); }
    if (sub === 'parar') return parar(op);
    if (sub === 'lembretes') {
      // A tarefa "lembretes" do Agendador (Windows) roda isto às 9h; o resultado vai para o log do servidor.
      const esc = escritorioDe(op);
      const p = planoDosLembretes({ escritorio: esc, chaves: chavesDaLia(esc), canais: canaisDe(esc), ambiente: ambienteMinimo(), seco: Boolean(op.seco) });
      const r = spawnSync(process.execPath, p.argv, { cwd: p.cwd, env: p.env, encoding: 'utf8', windowsHide: true, timeout: 10 * 60_000 });
      const saida = `${r.stdout || ''}${r.stderr || ''}`.trim();
      if (!op.seco) escreverLog('lembretes', saida || `terminou (código ${r.status})`);
      // O motivo é a linha do erro (ErroAdv/Error/Falta…), não o rodapé do Node nem a pilha.
      const motivo = saida.split('\n').map((l) => l.trim()).find((l) => /^(ErroAdv|Error|Falta|Preencha)/.test(l)) || saida.split('\n').map((l) => l.trim()).filter((l) => l && !/^(at |Node\.js|\^|file:)/.test(l)).at(-1) || '';
      if (r.status !== 0) throw new ErroAdv(`Os lembretes terminaram com erro (código ${r.status ?? r.signal}): ${motivo.replace(/^ErroAdv:\s*/, '')}`);
      return json(op, { ok: true, seco: Boolean(op.seco), saida }, () => saida || 'Lembretes: nada a enviar hoje.');
    }
    if (sub) throw new ErroAdv(`Subcomando "${sub}" desconhecido. Use: adv servidor [estado|parar|lembretes]`);
    if (op.seco) { const p = montarPlano(op, escritorioDe(op)); return json(op, { partes: p.partes.map((x) => ({ nome: x.nome, porta: x.porta })), fora: p.fora }, () => `O servidor ligaria:\n${textoPlano(p)}`); }
    if (op.fundo) return emFundo(op);
    if (op['fundo-filho']) op.fundo = true;
    return ligar(op);
  },
};
