// Guardas determinísticas do atendimento: valem mesmo que o modelo erre. Entrada (urgência, pedido de pessoa, parada),
// saída (frases e padrões proibidos), horário de atendimento, janela de 24 h e divisão de mensagens longas.
import { temJanela24h } from './provedor.mjs';
import { FRASES_PROIBIDAS, PADROES_PROIBIDOS, SINAIS_URGENCIA, PEDIDO_DE_PESSOA, PEDIDO_DE_PARADA, RISCO_A_VIDA, LIMITES, OUTRO_ROBO } from './regras.mjs';

const semAcento = (s) => s.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();

/** O que a mensagem do cliente pede antes de qualquer modelo. */
export function analisarEntrada(texto = '') {
  const sinais = SINAIS_URGENCIA.filter((re) => re.test(texto)).map((re) => re.source);
  return {
    urgente: sinais.length > 0,
    sinais,
    pedido_de_pessoa: PEDIDO_DE_PESSOA.test(texto),
    risco_a_vida: RISCO_A_VIDA.test(texto),
    parada: PEDIDO_DE_PARADA.test(texto),
  };
}

/**
 * A conversa parece ser com outra automação? `textos` = as mensagens da pessoa, da mais antiga para a mais nova
 * (regra em `OUTRO_ROBO`). Mensagem curta de uma palavra ("ok", "sim", "1") repetida não conta: gente faz isso.
 */
export function pareceOutroRobo(textos = []) {
  const ult = textos.map((t) => String(t || '').trim()).filter(Boolean).slice(-OUTRO_ROBO.janela);
  if (ult.length < OUTRO_ROBO.janela) return false;
  const norm = (t) => semAcento(t).toLowerCase().replace(/\s+/g, ' ').trim();
  const iguais = ult.filter((t) => norm(t) === norm(ult.at(-1))).length;
  if (iguais >= OUTRO_ROBO.repeticoes && norm(ult.at(-1)).split(' ').length >= 3) return true;
  return ult.filter((t) => OUTRO_ROBO.marca.test(t)).length >= OUTRO_ROBO.marcas;
}

/**
 * Confere o texto que vai sair. `permitidos` = trechos aprovados pela advogada (proposta, contrato): valores e
 * percentuais que aparecem neles podem ser repetidos. `evitar` = o que a advogada nunca diria (config `voz.evitar`).
 */
export function conferirSaida(texto = '', { permitidos = [], evitar = [] } = {}) {
  const motivos = [];
  const t = semAcento(texto);
  for (const f of FRASES_PROIBIDAS) if (t.includes(semAcento(f))) motivos.push(`frase proibida: "${f}"`);
  for (const f of evitar) if (t.includes(semAcento(f))) motivos.push(`fora da voz da advogada: "${f}"`);
  const aprovado = semAcento(permitidos.join(' '));
  for (const p of PADROES_PROIBIDOS) {
    const m = texto.match(p.re);
    if (!m) continue;
    if (p.exceto && p.exceto.test(texto)) continue;
    if (aprovado && aprovado.includes(semAcento(m[0]).trim())) continue;
    motivos.push(`${p.motivo}: "${m[0]}"`);
  }
  if (texto.length > LIMITES.whatsapp_texto * 2) motivos.push('mensagem longa demais');
  return { ok: motivos.length === 0, motivos };
}

const minutos = (hhmm) => { const [h, m] = hhmm.split(':').map(Number); return h * 60 + m; };

/** Dentro do horário de atendimento humano? (hora local do servidor; configure TZ=America/Sao_Paulo ou a do escritório) */
export function dentroDoHorario(agora, horario) {
  const d = new Date(agora);
  const min = d.getHours() * 60 + d.getMinutes();
  return horario.dias.includes(d.getDay()) && min >= minutos(horario.inicio) && min < minutos(horario.fim);
}

/**
 * Mensagem livre só até 24 h depois da última mensagem do cliente: regra da Meta (Cloud API). Na Evolution a janela
 * não existe (bug 8 do plano dos dois WhatsApps): a guarda ali é o ritmo de envio e "nunca para quem não escreveu".
 */
export function janelaAberta(estado, agora, provedor = 'meta', canal = '') {
  if (!temJanela24h(provedor)) return true;
  // A janela é de cada número (Lote 2): com canal, vale a última mensagem da pessoa NAQUELE canal. Contato de antes dos
  // canais (sem `canais`) usa a última mensagem geral.
  const porCanal = estado.canais && Object.keys(estado.canais).length;
  const ultima = canal && porCanal ? estado.canais[canal]?.ultima_entrada : estado.ultima_entrada;
  if (!ultima) return false;
  return new Date(agora) - new Date(ultima) < LIMITES.janela_horas * 3_600_000;
}

/** Divide um texto em mensagens de até 4.096 caracteres, quebrando em parágrafo ou frase. */
export function dividirMensagem(texto, limite = LIMITES.whatsapp_texto) {
  const partes = [];
  let resto = texto.trim();
  while (resto.length > limite) {
    let corte = resto.lastIndexOf('\n\n', limite);
    if (corte < limite / 2) corte = resto.lastIndexOf('. ', limite) + 1;
    if (corte < limite / 2) corte = limite;
    partes.push(resto.slice(0, corte).trim());
    resto = resto.slice(corte).trim();
  }
  if (resto) partes.push(resto);
  return partes;
}
