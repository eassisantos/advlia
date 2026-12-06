// SERVIDOR DO ESCRITÓRIO (Lote A de docs/plano-servidor-do-escritorio.md; decisão do dono, 03/12/2026): um processo só
// liga e vigia as partes que ficam no ar no computador do escritório: o painel web com o executor da equipe e, quando o
// WhatsApp está pronto, a Lia (whatsapp/servico). Parte que cai é religada com espera crescente. As rotinas (vigia,
// backup) continuam no agendador do sistema (Agendador de Tarefas no Windows, timers do systemd no Linux): o servidor
// não as repete. Estado em <escritório>/.painel-web/servidor.json (pids, portas, religadas; nunca chave).
// A biblioteca não imprime nem encerra: recebe `iniciar` (cria o processo), `log` e o relógio por injeção.
import { existsSync, mkdirSync, readFileSync, writeFileSync, renameSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { ErroAdv } from '../nucleo/erro.mjs';
import { provedorWhatsApp } from '../atendimento/provedor.mjs';

const RAIZ_PLUGIN = resolve(dirname(fileURLToPath(import.meta.url)), '..', '..', '..');
export const PORTA_PAINEL = 8787;
/** A Lia tinha a 8787 como padrão, a mesma do painel: no servidor do escritório ela fica na 8788. */
export const PORTA_LIA = 8788;
/** O que a Lia exige do arquivo das chaves (Meta Cloud API ou Evolution API). Só nomes: o valor nunca sai daqui. */
export const VARIAVEIS_LIA = ['WHATSAPP_TOKEN', 'WHATSAPP_PHONE_NUMBER_ID', 'WHATSAPP_APP_SECRET', 'WHATSAPP_VERIFY_TOKEN', 'ANTHROPIC_API_KEY'];
export const VARIAVEIS_EVOLUTION = ['EVOLUTION_API_URL', 'EVOLUTION_API_KEY', 'EVOLUTION_INSTANCE', 'ANTHROPIC_API_KEY'];
export const VARIAVEIS_EVOLUTION_OPCIONAIS = ['WHATSAPP_PROVEDOR', 'EVOLUTION_WEBHOOK_TOKEN'];
export const VARIAVEIS_LIA_OPCIONAIS = ['WHATSAPP_GRAPH_VERSAO', 'WHISPER_MODELO', 'ZAPSIGN_WEBHOOK_SEGREDO', 'ZAPSIGN_API_TOKEN', 'ZAPSIGN_AMBIENTE', 'ADV_TRANSCRICAO', 'TZ', 'WHATSAPP_PROVEDOR', 'EVOLUTION_API_URL', 'EVOLUTION_API_KEY', 'EVOLUTION_INSTANCE', 'EVOLUTION_WEBHOOK_TOKEN'];

/** Provedor ativo pelas chaves/ambiente ('evolution' ou 'meta'): a regra única de lib/atendimento/provedor.mjs. */
export { provedorWhatsApp };
/** Religar: 1 s, 2 s, 4 s… até 60 s. Ficou de pé 5 min, a contagem zera. */
export const ESPERA_MAXIMA_MS = 60_000;
export const ESTAVEL_MS = 5 * 60_000;
export const ARQUIVO_ESTADO = join('.painel-web', 'servidor.json');

/**
 * Variáveis exigidas para os provedores em uso. Com `canais` na configuração (Lote 2), o phone_number_id e a instância
 * de cada número estão lá: o arquivo das chaves só precisa das credenciais de cada provedor.
 */
export function variaveisExigidas({ chaves = {}, canais = [], base = { meta: VARIAVEIS_LIA, evolution: VARIAVEIS_EVOLUTION } } = {}) {
  const provedores = canais.length ? [...new Set(canais.map((c) => c.provedor))] : [provedorWhatsApp(chaves)];
  const porCanal = new Set(canais.length ? ['WHATSAPP_PHONE_NUMBER_ID', 'EVOLUTION_INSTANCE'] : []);
  return [...new Set(provedores.flatMap((p) => base[p] || []))].filter((v) => !porCanal.has(v));
}

export const esperaDoReinicio = (falhasSeguidas) => Math.min(1000 * 2 ** Math.max(0, falhasSeguidas - 1), ESPERA_MAXIMA_MS);

/**
 * O que o servidor liga, sem ligar nada. `lia`: 'auto' (liga se der), 'sim' (exige) ou 'nao'. `chaves`: valores lidos
 * do arquivo das chaves (lerVariaveis), só usados no ambiente da Lia. `ambiente`: o ambiente mínimo (sem segredo).
 * Devolve { partes: [{ nome, argv, env, porta }], fora: [{ nome, motivo }] }.
 */
export function planoDoServidor({ escritorio, porta = PORTA_PAINEL, portaLia = PORTA_LIA, lia = 'auto', rede = false, https = false, executor = true,
  chaves = {}, canais = [], ambiente = {}, raiz = RAIZ_PLUGIN, existe = existsSync } = {}) {
  if (!escritorio) throw new ErroAdv('Escritório não configurado: "adv config --escritorio <pasta>"');
  const esc = resolve(escritorio);
  if (!existe(join(esc, 'casos'))) throw new ErroAdv(`Não parece a pasta do escritório (sem casos/): ${esc}`);
  if (Number(porta) === Number(portaLia)) throw new ErroAdv(`O painel e a Lia não podem usar a mesma porta (${porta})`);
  if (executor && rede && !https) throw new ErroAdv('Executor com --rede pede --https (tailscale serve ou Caddy na frente); ou use --sem-executor');
  const partes = [{
    nome: 'painel', porta: Number(porta),
    argv: [join(raiz, 'painel-web', 'servidor.mjs'), '--escritorio', esc, '--porta', String(porta), ...(executor ? ['--executor', '--automacoes'] : []), ...(rede ? ['--rede'] : []), ...(https ? ['--https'] : [])],
    env: { ...ambiente },
  }];
  const fora = [];
  if (lia !== 'nao') {
    const servico = join(raiz, 'whatsapp', 'servico');
    const exigidas = variaveisExigidas({ chaves, canais });
    const faltam = exigidas.filter((v) => !chaves[v]);
    let motivo = '';
    if (!existe(join(servico, 'node_modules', '@anthropic-ai', 'sdk'))) motivo = 'falta instalar a dependência da Lia (npm ci em whatsapp/servico)';
    else if (faltam.length) motivo = `faltam no arquivo das chaves: ${faltam.join(', ')}`;
    else if (!existe(join(esc, 'atendimento', 'config.json'))) motivo = 'falta a configuração do atendimento (adv whatsapp config)';
    if (motivo && lia === 'sim') throw new ErroAdv(`A Lia não pode ligar: ${motivo}`);
    if (motivo) fora.push({ nome: 'lia', motivo });
    else {
      const env = { ...ambiente, ADV_ESCRITORIO: esc, PORTA: String(portaLia) };
      for (const v of [...VARIAVEIS_LIA, ...VARIAVEIS_EVOLUTION, ...VARIAVEIS_LIA_OPCIONAIS]) if (chaves[v]) env[v] = chaves[v];
      partes.push({ nome: 'lia', porta: Number(portaLia), argv: [join(servico, 'servidor.mjs')], env });
    }
  }
  return { escritorio: esc, partes, fora };
}

/** Variáveis que os lembretes do WhatsApp exigem (Meta Cloud API ou Evolution API). */
export const VARIAVEIS_LEMBRETES = ['WHATSAPP_TOKEN', 'WHATSAPP_PHONE_NUMBER_ID'];
export const VARIAVEIS_LEMBRETES_EVOLUTION = ['EVOLUTION_API_URL', 'EVOLUTION_API_KEY', 'EVOLUTION_INSTANCE'];
/**
 * Lembretes do WhatsApp (whatsapp/servico/lembretes.mjs), 1 vez por dia: o mesmo ambiente da Lia, montado do arquivo das
 * chaves (no Windows não há o EnvironmentFile do systemd). `seco`: só mostra o que sairia, sem precisar das chaves.
 */
export function planoDosLembretes({ escritorio, chaves = {}, canais = [], ambiente = {}, seco = false, raiz = RAIZ_PLUGIN, existe = existsSync } = {}) {
  if (!escritorio) throw new ErroAdv('Escritório não configurado: "adv config --escritorio <pasta>"');
  const esc = resolve(escritorio);
  const servico = join(raiz, 'whatsapp', 'servico');
  if (!existe(join(servico, 'node_modules', '@anthropic-ai', 'sdk'))) throw new ErroAdv('Falta instalar a dependência do serviço do WhatsApp (npm ci em whatsapp/servico)');
  const exigidas = variaveisExigidas({ chaves, canais, base: { meta: VARIAVEIS_LEMBRETES, evolution: VARIAVEIS_LEMBRETES_EVOLUTION } });
  const faltam = seco ? [] : exigidas.filter((v) => !chaves[v]);
  if (faltam.length) throw new ErroAdv(`Faltam no arquivo das chaves: ${faltam.join(', ')}`);
  const env = { ...ambiente, ADV_ESCRITORIO: esc };
  for (const v of [...VARIAVEIS_LEMBRETES, ...VARIAVEIS_LEMBRETES_EVOLUTION, 'WHATSAPP_PROVEDOR', 'WHATSAPP_GRAPH_VERSAO', 'TZ']) if (chaves[v]) env[v] = chaves[v];
  return { argv: [join(servico, 'lembretes.mjs'), ...(seco ? ['--seco'] : [])], env, cwd: servico };
}

/** O estado gravado (ou null). `vivo(pid)` confere se o processo ainda existe. */
export function lerEstado(escritorio, { vivo = processoVivo } = {}) {
  const arq = join(resolve(escritorio), ARQUIVO_ESTADO);
  if (!existsSync(arq)) return null;
  let e;
  try { e = JSON.parse(readFileSync(arq, 'utf8')); } catch { return null; }
  return { ...e, no_ar: Boolean(e.pid && e.ligado && vivo(e.pid)) };
}
export function gravarEstado(escritorio, estado) {
  const arq = join(resolve(escritorio), ARQUIVO_ESTADO);
  mkdirSync(dirname(arq), { recursive: true });
  const tmp = `${arq}.${process.pid}.tmp`;
  writeFileSync(tmp, JSON.stringify(estado, null, 2));
  renameSync(tmp, arq);
}
export function processoVivo(pid) {
  try { process.kill(pid, 0); return true; } catch (e) { return e.code === 'EPERM'; }
}

/**
 * Liga as partes e as mantém no ar. `iniciar(parte)` devolve o processo (com `pid`, `kill()` e o evento 'exit').
 * `agendar(fn, ms)` / `cancelar(t)` e `agora()` são o relógio (injetados no teste). `aoMudar(estado)` grava o estado.
 */
export function criarSupervisor({ plano, iniciar, log = () => {}, aoMudar = () => {}, agora = Date.now, agendar = setTimeout, cancelar = clearTimeout, pid = process.pid }) {
  const partes = new Map(plano.partes.map((p) => [p.nome, { def: p, proc: null, pid: null, desde: null, religadas: 0, falhas: 0, ultima_saida: null, espera: null }]));
  let ligado = false;
  const inicio = new Date(agora()).toISOString();

  const estado = () => ({
    pid, ligado, desde: inicio, escritorio: plano.escritorio,
    partes: [...partes.values()].map((p) => ({ nome: p.def.nome, porta: p.def.porta, pid: p.pid, no_ar: Boolean(p.proc), desde: p.desde, religadas: p.religadas, ultima_saida: p.ultima_saida })),
    fora: plano.fora,
  });
  const avisar = () => { try { aoMudar(estado()); } catch (e) { log('servidor', `não gravei o estado: ${e.message}`); } };

  function subir(p) {
    p.espera = null;
    if (!ligado) return;
    let proc;
    try { proc = iniciar(p.def); } catch (e) { return caiu(p, { erro: e.message }); }
    p.proc = proc; p.pid = proc.pid ?? null; p.desde = new Date(agora()).toISOString();
    log(p.def.nome, `no ar (pid ${p.pid}${p.def.porta ? `, porta ${p.def.porta}` : ''})`);
    proc.on('error', (e) => { if (p.proc === proc) { p.proc = null; caiu(p, { erro: e.message }); } });
    proc.on('exit', (codigo, sinal) => { if (p.proc === proc) { p.proc = null; caiu(p, { codigo, sinal }); } });
    avisar();
  }
  function caiu(p, saida) {
    const durou = p.desde ? agora() - Date.parse(p.desde) : 0;
    p.pid = null; p.desde = null;
    p.ultima_saida = { em: new Date(agora()).toISOString(), ...saida };
    if (!ligado) return avisar();
    p.falhas = durou >= ESTAVEL_MS ? 1 : p.falhas + 1;
    p.religadas += 1;
    const ms = esperaDoReinicio(p.falhas);
    log(p.def.nome, `caiu (${saida.erro || `código ${saida.codigo ?? '—'}${saida.sinal ? `, ${saida.sinal}` : ''}`}); religo em ${Math.round(ms / 1000)} s`);
    p.espera = agendar(() => subir(p), ms);
    avisar();
  }

  return {
    ligar() {
      if (ligado) return;
      ligado = true;
      for (const f of plano.fora) log(f.nome, `fora: ${f.motivo}`);
      for (const p of partes.values()) subir(p);
      avisar();
    },
    parar() {
      ligado = false;
      for (const p of partes.values()) {
        if (p.espera) { cancelar(p.espera); p.espera = null; }
        const proc = p.proc; p.proc = null;
        if (proc) { try { proc.kill(); } catch { /* já saiu */ } log(p.def.nome, 'parado'); }
        p.pid = null;
      }
      avisar();
    },
    estado,
  };
}
