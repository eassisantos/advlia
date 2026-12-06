// Regra única para escolher o provedor do WhatsApp (bug 11 de docs/plano-dois-whatsapps-e-atendimento.md, 06/12/2026).
// Vale para o serviço (whatsapp/servico), os lembretes, o `adv servidor` e o cartão do painel (`adv chaves --situacao`).
//   1. WHATSAPP_PROVEDOR=meta|evolution decide;
//   2. sem ele: Evolution quando não há nada da Meta (WHATSAPP_TOKEN, WHATSAPP_PHONE_NUMBER_ID) e há algo da Evolution;
//   3. senão, Meta.
// Recebe os nomes das variáveis (valores só para decidir; nunca devolve valor).
export const PROVEDORES_WHATSAPP = ['meta', 'evolution'];
/** Variáveis que a regra lê. */
export const VARIAVEIS_DO_PROVEDOR = ['WHATSAPP_PROVEDOR', 'WHATSAPP_TOKEN', 'WHATSAPP_PHONE_NUMBER_ID', 'EVOLUTION_API_URL', 'EVOLUTION_API_KEY', 'EVOLUTION_INSTANCE'];

export function provedorWhatsApp(chaves = {}) {
  const tem = (n) => Boolean(String(chaves[n] || '').trim());
  const p = String(chaves.WHATSAPP_PROVEDOR || '').trim().toLowerCase();
  if (PROVEDORES_WHATSAPP.includes(p)) return p;
  if (!tem('WHATSAPP_TOKEN') && !tem('WHATSAPP_PHONE_NUMBER_ID') && (tem('EVOLUTION_API_URL') || tem('EVOLUTION_API_KEY') || tem('EVOLUTION_INSTANCE'))) return 'evolution';
  return 'meta';
}

/** A janela de 24 h é regra da Meta (Cloud API); na Evolution não existe. */
export const temJanela24h = (provedor) => provedor !== 'evolution';
