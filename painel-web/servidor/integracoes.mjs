// Testes ao vivo das integrações e pareamento da Evolution API (QR Code), sem nunca expor chaves ao navegador.
import { acharChaves, lerVariaveis } from '../../ferramentas/lib/atendimento/chaves.mjs';
import { lerConfigAtendimento } from '../../ferramentas/lib/atendimento/config.mjs';
import { DATAJUD_URL, carregarConfig } from '../../ferramentas/lib/fontes/apis.mjs';
import { VARIAVEIS_GOOGLE, faltamCredenciais, testarGoogle } from '../../ferramentas/lib/fontes/google.mjs';
import { HOSTS as ZAPSIGN_HOSTS } from '../../ferramentas/lib/fontes/zapsign.mjs';

const LIMITE_MS = 12_000;
const erro = (status, code, message) => Object.assign(new Error(message), { status, code });
const barraFim = (u) => String(u || '').replace(/\/+$/, '');

export const TIPOS_INTEGRACAO = ['datajud', 'google', 'zapsign', 'evolution', 'anthropic', 'lia'];

/** Lê variáveis de ambiente / arquivo adv.env do escritório (sem nunca devolver os segredos ao cliente). */
export function lerVarsIntegracao(escritorio, nomes) {
  let arquivo = '';
  try {
    const r = acharChaves({ escritorio });
    if (r.existe) arquivo = r.caminho;
  } catch { /* só o ambiente */ }
  return lerVariaveis(nomes, { arquivo });
}

/**
 * Servidor e chave da Evolution (arquivo das chaves) e a instância: a do canal pedido (Lote 5 do plano dos dois
 * WhatsApps: um cartão por número em Integrações), senão EVOLUTION_INSTANCE. Canal desconhecido ou da Meta: recusa.
 */
export function evoConfig(escritorio, canal = '') {
  let instancia = '';
  if (canal) {
    let canais = [];
    try { canais = lerConfigAtendimento(escritorio, { exigir: false }).canais || []; } catch { /* sem configuração */ }
    const c = canais.find((x) => x.id === canal);
    if (!c || c.provedor !== 'evolution') throw erro(404, 'canal', `Canal "${canal}" da Evolution não está em atendimento/config.json.`);
    instancia = c.instancia;
  }
  const nomes = ['EVOLUTION_API_URL', 'EVOLUTION_API_KEY', ...(instancia ? [] : ['EVOLUTION_INSTANCE'])];
  const v = lerVarsIntegracao(escritorio, nomes);
  const faltam = nomes.filter((k) => !String(v[k] || '').trim());
  if (faltam.length) throw erro(409, 'configuracao', `Evolution API não configurada: faltam ${faltam.join(', ')} nas chaves.`);
  return { url: barraFim(v.EVOLUTION_API_URL), key: v.EVOLUTION_API_KEY.trim(), instancia: instancia || v.EVOLUTION_INSTANCE.trim() };
}

async function pedirEvolution(cfg, caminho, { metodo = 'GET', corpo, fetchFn = fetch } = {}) {
  const inst = encodeURIComponent(cfg.instancia);
  let r;
  try {
    r = await fetchFn(`${cfg.url}/${caminho.replace('{instance}', inst)}`, {
      method: metodo,
      headers: { apikey: cfg.key, ...(corpo ? { 'Content-Type': 'application/json' } : {}) },
      body: corpo ? JSON.stringify(corpo) : undefined,
      signal: AbortSignal.timeout(LIMITE_MS),
    });
  } catch (e) {
    throw erro(424, 'evolution', `Evolution API sem resposta: ${e.message}`);
  }
  const txt = await r.text();
  let json = null;
  try { json = txt ? JSON.parse(txt) : {}; } catch { json = null; }
  return { status: r.status, ok: r.ok, dados: json, texto: txt };
}

/** Testa conexão real de uma integração (DataJud, Google Agenda, ZapSign ou Evolution API). Nunca retorna tokens. */
export async function testarIntegracao(tipo, { escritorio, fetchFn = fetch, canal = '' } = {}) {
  if (!TIPOS_INTEGRACAO.includes(tipo)) throw erro(400, 'tipo', `Integração desconhecida: ${tipo}`);

  if (tipo === 'datajud') {
    const v = lerVarsIntegracao(escritorio, ['ADV_DATAJUD_CHAVE']);
    const chave = String(v.ADV_DATAJUD_CHAVE || carregarConfig().datajudChave || '').trim();
    let r;
    try {
      r = await fetchFn(`${DATAJUD_URL}/api_publica_trf1/_search`, {
        method: 'POST',
        headers: { Authorization: `APIKey ${chave}`, 'Content-Type': 'application/json' },
        body: JSON.stringify({ query: { match_all: {} }, size: 1 }),
        signal: AbortSignal.timeout(LIMITE_MS),
      });
    } catch (e) {
      throw erro(424, 'datajud', `DataJud sem resposta: ${e.message}`);
    }
    if (!r.ok) throw erro(424, 'datajud', `DataJud (CNJ) recusou a consulta (${r.status}). Confira ADV_DATAJUD_CHAVE.`);
    return { tipo: 'datajud', ok: true, mensagem: 'DataJud (CNJ) respondeu normalmente.' };
  }

  if (tipo === 'google') {
    const cred = lerVarsIntegracao(escritorio, VARIAVEIS_GOOGLE);
    const faltam = faltamCredenciais(cred);
    if (faltam.length) throw erro(409, 'configuracao', `Google Agenda não configurada: faltam ${faltam.join(', ')} nas chaves.`);
    try {
      const r = await testarGoogle(cred, { buscar: fetchFn });
      return { tipo: 'google', ok: true, agenda: String(r.agenda || ''), mensagem: `Google Agenda conectada: ${r.agenda}.` };
    } catch (e) {
      throw erro(424, 'google', e.message);
    }
  }

  if (tipo === 'zapsign') {
    const v = lerVarsIntegracao(escritorio, ['ZAPSIGN_API_TOKEN', 'ZAPSIGN_AMBIENTE']);
    const token = String(v.ZAPSIGN_API_TOKEN || '').trim();
    if (!token) throw erro(409, 'configuracao', 'Falta ZAPSIGN_API_TOKEN nas chaves das APIs.');
    const amb = String(v.ZAPSIGN_AMBIENTE || 'sandbox').trim().toLowerCase();
    const sandbox = amb !== 'producao';
    const host = sandbox ? ZAPSIGN_HOSTS.sandbox : ZAPSIGN_HOSTS.producao;
    let r;
    try {
      r = await fetchFn(`${host}/docs/?page=1`, {
        method: 'GET',
        headers: { Authorization: `Bearer ${token}` },
        signal: AbortSignal.timeout(LIMITE_MS),
      });
    } catch (e) {
      throw erro(424, 'zapsign', `ZapSign sem resposta: ${e.message}`);
    }
    if (!r.ok) throw erro(424, 'zapsign', `ZapSign (${sandbox ? 'sandbox' : 'produção'}) recusou o token (${r.status}).`);
    return { tipo: 'zapsign', ok: true, sandbox, mensagem: `ZapSign conectado (${sandbox ? 'sandbox' : 'produção'}).` };
  }

  if (tipo === 'anthropic') {
    const v = lerVarsIntegracao(escritorio, ['ANTHROPIC_API_KEY']);
    const chave = String(v.ANTHROPIC_API_KEY || '').trim();
    if (!chave) throw erro(409, 'configuracao', 'Falta ANTHROPIC_API_KEY nas chaves das APIs.');
    let r;
    try {
      r = await fetchFn('https://api.anthropic.com/v1/models?limit=1', {
        method: 'GET',
        headers: { 'x-api-key': chave, 'anthropic-version': '2023-06-01' },
        signal: AbortSignal.timeout(LIMITE_MS),
      });
    } catch (e) {
      throw erro(424, 'anthropic', `Anthropic API sem resposta: ${e.message}`);
    }
    if (!r.ok) throw erro(424, 'anthropic', `Anthropic API recusou a chave (${r.status}).`);
    return { tipo: 'anthropic', ok: true, mensagem: 'Chave da Anthropic API validada ($0 de custo).' };
  }

  if (tipo === 'lia') {
    const porta = Number(process.env.ADV_PORTA_LIA || 8788);
    let r;
    try {
      r = await fetchFn(`http://127.0.0.1:${porta}/saude`, {
        method: 'GET',
        signal: AbortSignal.timeout(5000),
      });
    } catch (e) {
      throw erro(424, 'lia', `Serviço de WhatsApp/Webhooks (porta ${porta}) offline: ${e.message}`);
    }
    if (!r.ok) throw erro(424, 'lia', `Serviço de WhatsApp/Webhooks respondeu ${r.status}.`);
    return { tipo: 'lia', ok: true, porta, mensagem: `Serviço WhatsApp & Webhooks no ar na porta ${porta} (/webhook, /webhook/evolution, /zapsign).` };
  }

  // evolution
  const cfg = evoConfig(escritorio, canal);
  const st = await pedirEvolution(cfg, 'instance/connectionState/{instance}', { fetchFn });
  if (st.status === 404) {
    return { tipo: 'evolution', ok: true, conectado: false, estado: 'nao_criada', instancia: cfg.instancia, mensagem: `Evolution API acessível, mas a instância "${cfg.instancia}" ainda não foi criada. Clique em "Conectar QR Code".` };
  }
  if (!st.ok) throw erro(424, 'evolution', `Evolution API recusou (${st.status}). Confira EVOLUTION_API_URL e EVOLUTION_API_KEY.`);
  const estado = String(st.dados?.instance?.state || st.dados?.state || 'desconhecido');
  const conectado = estado === 'open';
  return {
    tipo: 'evolution',
    ok: true,
    conectado,
    estado,
    instancia: cfg.instancia,
    mensagem: conectado
      ? `WhatsApp conectado na instância "${cfg.instancia}" (Evolution API).`
      : `Evolution API acessível, instância "${cfg.instancia}" em estado "${estado}". Use "Conectar QR Code" se precisar parear.`,
  };
}

/** Garante a instância na Evolution API e devolve o estado + QR Code em base64 (ou pairingCode) para exibir na tela. */
export async function evolutionConectar({ escritorio, fetchFn = fetch, canal = '' } = {}) {
  const cfg = evoConfig(escritorio, canal);
  const st = await pedirEvolution(cfg, 'instance/connectionState/{instance}', { fetchFn });
  if (st.status === 404) {
    const cri = await pedirEvolution(cfg, 'instance/create', {
      metodo: 'POST',
      corpo: { instanceName: cfg.instancia, qrcode: true, integration: 'WHATSAPP-BAILEYS' },
      fetchFn,
    });
    if (!cri.ok) throw erro(424, 'evolution', `Não consegui criar a instância "${cfg.instancia}" (${cri.status}).`);
    const qrCri = normalizarQr(cri.dados?.qrcode?.base64 || cri.dados?.base64 || '');
    const codeCri = String(cri.dados?.qrcode?.pairingCode || cri.dados?.pairingCode || '');
    if (qrCri || codeCri) {
      return { instancia: cfg.instancia, estado: 'connecting', conectado: false, qr_base64: qrCri, pairingCode: codeCri, mensagem: 'QR Code pronto: escaneie no WhatsApp do celular em "Dispositivos conectados".' };
    }
  } else if (!st.ok) {
    throw erro(424, 'evolution', `Evolution API recusou (${st.status}). Confira EVOLUTION_API_URL e EVOLUTION_API_KEY.`);
  } else {
    const estadoAtual = String(st.dados?.instance?.state || st.dados?.state || '');
    if (estadoAtual === 'open') {
      return { instancia: cfg.instancia, estado: 'open', conectado: true, qr_base64: '', pairingCode: '', mensagem: `WhatsApp já conectado na instância "${cfg.instancia}".` };
    }
  }

  const con = await pedirEvolution(cfg, 'instance/connect/{instance}', { fetchFn });
  if (!con.ok) throw erro(424, 'evolution', `Não consegui gerar o QR Code (${con.status}).`);
  const qr = normalizarQr(con.dados?.base64 || con.dados?.qrcode?.base64 || '');
  const pairingCode = String(con.dados?.pairingCode || con.dados?.qrcode?.pairingCode || '');
  const estadoFinal = String(con.dados?.instance?.state || con.dados?.state || (qr ? 'connecting' : 'desconhecido'));
  const conectado = estadoFinal === 'open';
  return {
    instancia: cfg.instancia,
    estado: estadoFinal,
    conectado,
    qr_base64: qr,
    pairingCode,
    mensagem: conectado
      ? `WhatsApp conectado na instância "${cfg.instancia}".`
      : qr
        ? 'QR Code gerado: escaneie no WhatsApp do celular em "Dispositivos conectados".'
        : 'Instância iniciada. Clique em atualizar se o QR Code ainda estiver sendo gerado.',
  };
}

function normalizarQr(v) {
  const s = String(v || '').trim();
  if (!s) return '';
  if (/^data:image\/(png|jpeg|webp);base64,[A-Za-z0-9+/=]+$/.test(s)) return s;
  if (/^[A-Za-z0-9+/=]{32,}$/.test(s)) return `data:image/png;base64,${s}`;
  return '';
}
