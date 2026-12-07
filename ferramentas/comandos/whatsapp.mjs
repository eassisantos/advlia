// adv whatsapp — lado do escritório do atendimento por WhatsApp. Só lê e grava arquivos: quem envia mensagens é o
// serviço B (whatsapp/servico/), rodando na conta `claude`. Regras: referencias/whatsapp.md.
import { visaoDosRoteiros } from '../lib/atendimento/visao-roteiros.mjs';
import { readFileSync, existsSync, mkdtempSync, mkdirSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { resolve, join } from 'node:path';
import { randomUUID } from 'node:crypto';
import { ErroAdv } from '../lib/nucleo/erro.mjs';
import { carregarConfig } from '../lib/fontes/apis.mjs';
import { lerConfigAtendimento, alterarConfigAtendimento, alterarCamposAtendimento, arquivoConfig, camposConfig, diasEmTexto } from '../lib/atendimento/config.mjs';
import { gravarMeta } from '../lib/atendimento/meta.mjs';
import { FASES, MOTIVOS_FECHAMENTO } from '../lib/atendimento/regras.mjs';
import { filaComNomes, resolverFila, listarContatos, lerEstado, gravarEstado, lerConversa, entrarNaFila, registrarResolucao, apagarContato, anotarConversa, sonecaConversa, registrarRevelacao, marcarUtilidade } from '../lib/atendimento/estado.mjs';
import { atender } from '../lib/atendimento/atendente.mjs';
import { garantirCaso, listarMensagens } from '../lib/atendimento/ferramentas.mjs';
import { criarModeloFalso } from '../lib/atendimento/modelo-falso.mjs';
import { conferirSaida } from '../lib/atendimento/guardas.mjs';
import { registrarResposta, cancelarResposta, pedirAvaliacao, LIBERAR_EM_S } from '../lib/atendimento/envio.mjs';
import { json } from './_comum.mjs';
import { anotar } from '../lib/escritorio/caso.mjs';
import { sha256, conferirHash } from '../lib/nucleo/hash.mjs';
import { provedorWhatsApp, VARIAVEIS_DO_PROVEDOR } from '../lib/atendimento/provedor.mjs';
import { canaisDoEscritorio, definirCanal, removerCanal } from '../lib/atendimento/canais.mjs';
import { ligarAoCaso } from '../lib/atendimento/cliente.mjs';
import { listarCasos } from '../lib/escritorio/caso.mjs';
import { lerDasChaves } from '../lib/atendimento/chaves.mjs';
import { situacaoDasPropostas, definirProposta, aprovarProposta, retirarProposta, MODELOS_PROPOSTA } from '../lib/atendimento/propostas.mjs';
/** Provedor que o serviço usa (regra única): decide se a janela de 24 h vale. Nenhum valor sai daqui. */
const provedorDoEscritorio = (esc) => provedorWhatsApp(lerDasChaves(VARIAVEIS_DO_PROVEDOR, { escritorio: esc }));

const pastaEscritorio = (op) => {
  const e = op.escritorio || carregarConfig().escritorio;
  if (!e) throw new ErroAdv('Informe --escritorio ou "adv config --escritorio <pasta>"');
  return resolve(String(e));
};
/**
 * Uma conversa assumida é de quem assumiu (05/12/2026: duas pessoas podiam assumir a mesma e atender o mesmo cliente).
 * Outra pessoa não assume, não devolve, não resolve e não envia nela; --forcar (só a advogada, pelo painel) toma a
 * conversa. Conversa assumida antes desta regra (sem `controle`) segue sem dono marcado.
 */
export function conferirControle(e, op) {
  const dono = e.pessoa_no_controle ? e.controle?.por : '';
  if (!dono || !op.por || String(op.por) === dono || op.forcar) return;
  const desde = e.controle.em ? new Date(e.controle.em).toLocaleString('pt-BR', { day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' }) : '';
  throw new ErroAdv(`A conversa está com ${dono}${desde ? ` desde ${desde}` : ''}. Combine com ${dono}, ou a advogada toma a conversa.`, { codigo: 'com_outra', com: dono, desde: e.controle.em || '' });
}
const contato = (esc, op) => {
  if (!op.contato) throw new ErroAdv('Informe --contato <id> (adv whatsapp contatos lista)');
  const e = lerEstado(esc, String(op.contato));
  if (!e) throw new ErroAdv(`Contato ${op.contato} não encontrado`);
  return e;
};
const hora = (iso) => (iso ? iso.slice(0, 16).replace('T', ' ') : '');

export default {
  nome: 'whatsapp',
  uso: [
    'adv whatsapp config [--campo <grupo.campo> --valor <valor> | --campos \'{"grupo.campo":"valor",…}\']   (mostra ou muda a configuração do atendimento; --campos grava vários juntos, conferidos juntos)',
    'adv whatsapp meta                       (caminho A: gera a configuração do agente de IA da Meta)',
    'adv whatsapp fila [--todos]             (conversas esperando uma pessoa)',
    'adv whatsapp mensagens [--ver <nome>]   (mensagens-modelo de modelos/mensagens/, só leitura)',
    'adv whatsapp contatos | conversa --contato <id>',
    'adv whatsapp vincular --contato <id> --caso <id do caso> --por <nome>   (liga a conversa a um caso já cadastrado; a fila "escolher o caso" sai)',
    'adv whatsapp canais   (os números do escritório: id, provedor, função; sem canais, o "principal" do arquivo das chaves)',
    'adv whatsapp canal --id <id> --provedor meta|evolution --funcao atendimento|marketing (--phone-number-id <n> | --instancia <nome>) [--numero "+55 …"] [--nome "…"] | --remover',
    'adv whatsapp assumir|devolver|resolver|caso --contato <id> [--por <nome>] [--forcar]   (assumida é de quem assumiu; --forcar: a advogada toma)',
    'adv whatsapp resolver --contato <id> [--motivo <motivo de fechamento>]   (lista fechada: referencias/whatsapp.md)',
    'adv whatsapp sugestao --contato <id> --texto "<resposta>" | --limpar',
    'adv whatsapp aprovar --contato <id> (--proposta|--contrato) <arquivo.md | - (entrada padrão)> --por <nome> [--hash <sha256 do texto>]',
    'adv whatsapp enviar --contato <id> --texto "<resposta>" --por <nome> [--papel advogada|equipe]   (fila do serviço; sai em 60 s)',
    'adv whatsapp enviar … --quando <AAAA-MM-DDTHH:MM>   (agendada: de 5 min a 30 dias)',
    'adv whatsapp avaliar --contato <id> --por <nome>   (nota de 1 a 5 ao encerrar; com avaliacao.pedir ligado e a janela aberta)',
    'adv whatsapp cancelar-envio --contato <id> --id <id>   (antes de o serviço enviar)',
    'adv whatsapp fase --contato <id> --fase <fase> [--por <nome>]',
    'adv whatsapp roteiros   (ligados, quando passam à equipe, critérios e conversas fora do perfil)',
    'adv whatsapp proposta-padrao [--roteiro <id>]   (propostas padrão por roteiro: texto, situação e quem aprovou)',
    'adv whatsapp proposta-padrao --roteiro <id> (--texto - | --modelo) --por <nome>   (grava o texto; --texto - lê da entrada padrão; mudou, a aprovação cai)',
    'adv whatsapp proposta-padrao --roteiro <id> --aprovar --por <nome> [--hash <sha256 do texto>] | --retirar --por <nome>',
    'adv whatsapp nota --contato <id> --texto "<nota>" --por <nome> [--mencoes "Ana,Bia"]   (nota interna: nunca vai ao cliente)',
    'adv whatsapp utilidade --contato <id> --mensagem <id> --nota util|nao_util --por <nome> | --nota ""   (marca uma resposta da assistente; só a equipe vê)',
    'adv whatsapp soneca --contato <id> --ate <AAAA-MM-DDTHH:MM> --por <nome> | --limpar   (some da lista até a data ou até a pessoa escrever)',
    'adv whatsapp apagar --contato <id> [--confirmar --por <nome>]   (a pedido da pessoa, LGPD: apaga conversa, ficha e documentos; o caso fica)',
    'adv whatsapp simular "<mensagem>" [--numero 5582...] [--sem-gravar]   (modelo falso, sem rede; --sem-gravar não deixa o contato "Simulação" no escritório)',
  ].join('\n'),
  faz: 'Atendimento por WhatsApp: configuração do agente da Meta (A), fila de transferências, conversas, aprovação de proposta e contrato e resposta da equipe para o serviço (B) enviar. O comando não envia: põe na fila do serviço, que tem o token.',
  detalhes: 'Configuração: <escritorio>/atendimento/config.json (modelo em whatsapp/config-exemplo.json). Serviço B: whatsapp/servico/LEIA-ME.md.',
  executar: async ({ pos, op }) => {
    const sub = pos[0];
    const esc = pastaEscritorio(op);
    if (sub === 'config') {
      if (op.campo) alterarConfigAtendimento(esc, String(op.campo), op.valor === true ? '' : String(op.valor ?? ''));
      // --campos '{"horario.inicio":"09:00","horario.fim":"18:00"}': vários de uma vez, conferidos juntos (o painel usa assim).
      if (op.campos) {
        let obj; try { obj = JSON.parse(String(op.campos)); } catch { throw new ErroAdv('--campos: um objeto JSON {"campo":"valor"}'); }
        if (!obj || typeof obj !== 'object' || Array.isArray(obj)) throw new ErroAdv('--campos: um objeto JSON {"campo":"valor"}');
        alterarCamposAtendimento(esc, Object.entries(obj).map(([k, v]) => [k, String(v ?? '')]));
      }
      const cfg = lerConfigAtendimento(esc, { exigir: false });
      const faltam = ['nome', 'advogada', 'cidade_uf'].filter((k) => !cfg.escritorio[k]);
      const r = { arquivo: arquivoConfig(esc), existe: existsSync(arquivoConfig(esc)), faltam: faltam.map((k) => `escritorio.${k}`), config: cfg };
      return json(op, r, () => [
        `Arquivo: ${r.arquivo}${r.existe ? '' : ' (não existe: valores padrão)'}`,
        ...camposConfig().map((c) => {
          const v = c.split('.').reduce((o, k) => o?.[k], cfg);
          return `${c}: ${c.endsWith('.dias') ? diasEmTexto(v) : Array.isArray(v) ? v.join(', ') : typeof v === 'boolean' ? (v ? 'sim' : 'não') : v || '—'}`;
        }),
        ...(faltam.length ? [`Falta preencher: ${r.faltam.join(', ')}`] : []),
        ...(op.campo ? [`Gravado: ${op.campo}.`] : []),
        ...(op.campos ? [`Gravado: ${Object.keys(JSON.parse(String(op.campos))).join(', ')}.`] : []),
      ].join('\n'));
    }
    if (sub === 'meta') {
      const r = gravarMeta(esc, lerConfigAtendimento(esc));
      return json(op, r, () => [
        `Caminho A gerado em ${r.dir}:`,
        `- api/: ${r.skills.length} instruções, ${r.faq.length} FAQs, business info, configurações (agente desligado, só allowlist)`,
        '- aplicar-api.sh (conta claude, com o token), guia-app.md (app WhatsApp Business), roteiro-de-teste.md',
        ...(r.problemas.length ? ['Conferir:', ...r.problemas.map((p) => `! ${p}`)] : ['Limites da Meta conferidos.']),
      ].join('\n'));
    }
    if (sub === 'fila') {
      const f = filaComNomes(esc).filter((x) => op.todos || !x.resolvido).sort((a, b) => Number(b.urgente) - Number(a.urgente) || a.em.localeCompare(b.em));
      return json(op, f, () => (f.length ? f.map((x) => `${x.urgente ? '🔴' : '•'} ${hora(x.em)} ${x.contato} ${x.nome || ''} — ${x.motivo}: ${x.resumo}${x.resolvido ? ' (resolvido)' : ''}`).join('\n') : 'Ninguém esperando atendimento humano.'));
    }
    if (sub === 'mensagens') {
      // Mensagens-modelo (modelos/mensagens/): lista, ou uma com --ver. Só leitura; nada é enviado.
      const l = listarMensagens();
      const m = op.ver ? l.find((x) => x.nome === String(op.ver)) : null;
      if (op.ver && !m) throw new ErroAdv(`Mensagem "${op.ver}" não existe`, { mensagens: l.map((x) => x.nome) });
      return json(op, m || l, () => (m ? `${m.nome}${m.quando ? ` — ${m.quando}` : ''}\n\n${m.texto}` : l.map((x) => `${x.nome}${x.quando ? ` — ${x.quando}` : ''}`).join('\n')));
    }
    if (sub === 'vincular') {
      // Lote 3: a equipe escolhe o caso da conversa (o telefone está em mais de um, ou o cliente escreveu de outro número).
      const e = contato(esc, op);
      if (!op.por) throw new ErroAdv('Informe --por <nome de quem ligou>');
      const id = String(op.caso || '').split(/[\\/]/).filter(Boolean).pop() || '';
      const pasta = listarCasos(esc).find((p) => p.split(/[\\/]/).pop() === id);
      if (!pasta) throw new ErroAdv(`Caso "${id}" não encontrado no escritório`);
      if (e.caso && e.caso !== pasta && !op.forcar) throw new ErroAdv(`Esta conversa já está ligada ao caso ${e.caso.split(/[\\/]/).pop()}: use --forcar para trocar`);
      ligarAoCaso(esc, e, pasta, { por: String(op.por), como: 'pela equipe' });
      gravarEstado(esc, e);
      resolverFila(esc, e.id, String(op.por), { motivo: 'vincular_caso' });
      return json(op, { contato: e.id, caso: id, fase: e.fase }, () => `Conversa ${e.id} ligada ao caso ${id}${e.fase === 'cliente' ? ' (fase cliente: a assistente conta o andamento pelo caso)' : ''}.`);
    }
    if (sub === 'canais' || sub === 'canal') {
      // Canais do WhatsApp (Lote 2; lib/atendimento/canais.mjs): nada é segredo; as credenciais ficam no arquivo das chaves.
      let lista;
      if (sub === 'canal') {
        const id = String(op.id || '').trim();
        if (!id) throw new ErroAdv('Informe --id <canal>');
        lista = op.remover ? removerCanal(esc, id) : definirCanal(esc, {
          id, provedor: op.provedor != null ? String(op.provedor) : undefined, funcao: op.funcao != null ? String(op.funcao) : undefined,
          phone_number_id: op['phone-number-id'] != null ? String(op['phone-number-id']) : undefined, instancia: op.instancia != null ? String(op.instancia) : undefined,
          numero: op.numero != null ? String(op.numero) : undefined, nome: op.nome != null ? String(op.nome) : undefined,
        });
      }
      const canais = canaisDoEscritorio({ canais: lista ?? lerConfigAtendimento(esc, { exigir: false }).canais }, lerDasChaves(VARIAVEIS_DO_PROVEDOR, { escritorio: esc }));
      return json(op, canais, () => [
        ...canais.map((c) => `${c.id.padEnd(14)} ${c.provedor === 'meta' ? 'Meta (oficial)' : 'Evolution (não oficial)'} · ${c.funcao}${c.numero ? ` · ${c.numero}` : ''}${c.implicito ? ' (do arquivo das chaves; sem canais na configuração)' : ''}`),
        ...(sub === 'canal' ? ['Gravado. Reinicie o serviço do WhatsApp (ou o adv servidor) para valer.'] : []),
      ].join('\n'));
    }
    if (sub === 'contatos') {
      const cs = listarContatos(esc);
      return json(op, cs.map(({ numero, ...c }) => c), () => cs.map((c) => `${c.id} ${c.ficha.nome || c.nome_perfil || ''} — ${c.fase}${c.pessoa_no_controle ? ' (com pessoa)' : ''}${c.caso ? ` · caso ${c.caso.split(/[\\/]/).pop()}` : ''} · última ${hora(c.ultima_entrada)}`).join('\n') || 'Nenhum contato.');
    }
    if (sub === 'conversa') {
      const e = contato(esc, op);
      const c = lerConversa(esc, e.id);
      return json(op, c, () => c.map((m) => `${hora(m.em)} ${m.quem === 'cliente' ? '👤' : '🤖'} ${m.texto}`).join('\n'));
    }
    if (sub === 'assumir' || sub === 'devolver') {
      const e = contato(esc, op);
      conferirControle(e, op);
      e.pessoa_no_controle = sub === 'assumir';
      if (sub === 'assumir') e.controle = { por: String(op.por || 'equipe'), em: new Date().toISOString(), ...(op.forcar && e.controle?.por && e.controle.por !== String(op.por) ? { tomada_de: e.controle.por } : {}) };
      else delete e.controle;
      if (sub === 'devolver') resolverFila(esc, e.id, String(op.por || ''));
      else entrarNaFila(esc, e, { motivo: 'assumido', resumo: `assumido por ${op.por || 'equipe'}` });
      gravarEstado(esc, e);
      return json(op, e, () => (sub === 'assumir' ? `A equipe assumiu ${e.id}: o agente não responde mais nesta conversa.` : `Conversa ${e.id} devolvida ao agente; fila resolvida.`));
    }
    if (sub === 'caso') {
      // Abre o caso do contato (a mesma regra do atendimento: pasta padrão, ficha, origem); se já tem, devolve o dele.
      const e = contato(esc, op);
      const tinha = Boolean(e.caso && existsSync(resolve(e.caso, 'caso.json')));
      const pasta = garantirCaso(esc, e);
      gravarEstado(esc, e);
      return json(op, { contato: e.id, caso: pasta, criado: !tinha }, () => (tinha ? `O contato já tem caso: ${pasta}` : `Caso aberto para o contato: ${pasta}`));
    }
    if (sub === 'sugestao') {
      // Sugestão de resposta para a equipe copiar e enviar ela mesma (nada é enviado). Passa pelas mesmas guardas da
      // assistente: o que elas barram não é gravado.
      const e = contato(esc, op);
      if (op.limpar) { delete e.sugestao; gravarEstado(esc, e); return json(op, { contato: e.id, sugestao: null }, () => `Sugestão de ${e.id} apagada.`); }
      const texto = String(op.texto || '').trim();
      if (!texto) throw new ErroAdv('Falta --texto "<a resposta sugerida>" (ou --limpar)');
      const g = conferirSaida(texto);
      if (!g.ok) throw new ErroAdv(`Sugestão barrada pelas guardas: ${g.motivos.join('; ')}`, { motivos: g.motivos });
      e.sugestao = { texto, em: new Date().toISOString(), por: String(op.por || 'equipe ADV') };
      gravarEstado(esc, e);
      return json(op, { contato: e.id, sugestao: e.sugestao }, () => `Sugestão gravada para ${e.id}: aparece no painel (WHATSAPP › contato) para copiar. Nada foi enviado.`);
    }
    if (sub === 'resolver') {
      // Tira o contato da fila (a equipe já tratou), sem mudar quem conduz a conversa.
      const e = contato(esc, op);
      conferirControle(e, op);
      const motivo = op.motivo ? String(op.motivo) : null;
      if (motivo && !MOTIVOS_FECHAMENTO[motivo]) throw new ErroAdv(`Motivo de fechamento fora da lista: ${Object.keys(MOTIVOS_FECHAMENTO).join(', ')}`);
      resolverFila(esc, e.id, String(op.por || ''));
      const r = registrarResolucao(e, { por: op.por, motivo });
      gravarEstado(esc, e);
      return json(op, { contato: e.id, resolvido: true, motivo: r.motivo }, () => `Fila de ${e.id} resolvida${op.por ? ` por ${op.por}` : ''}; a conversa segue com ${e.pessoa_no_controle ? 'a equipe' : 'a assistente'}.`);
    }
    if (sub === 'enviar') {
      // Resposta de uma pessoa do escritório: o serviço do WhatsApp envia (o painel e este comando não têm o token).
      const e = contato(esc, op);
      conferirControle(e, op);
      const texto = op.texto != null ? String(op.texto) : pos.slice(1).join(' ');
      const r = registrarResposta(e, { texto, por: op.por, papel: op.papel === 'advogada' ? 'advogada' : 'equipe', quando: op.quando ? String(op.quando) : null, provedor: provedorDoEscritorio(esc) });
      gravarEstado(esc, e);
      if (r.item.agendada) return json(op, { ...r.item, janela_aberta: r.janela_aberta }, () => `Mensagem agendada para ${new Date(r.item.liberar_em).toLocaleString('pt-BR')}. Até lá dá para cancelar (adv whatsapp cancelar-envio --contato ${e.id} --id ${r.item.id}).`);
      return json(op, { ...r.item, janela_aberta: r.janela_aberta }, () => (r.janela_aberta
        ? `Resposta na fila: o serviço envia em ${LIBERAR_EM_S} s (até lá dá para cancelar: adv whatsapp cancelar-envio --contato ${e.id} --id ${r.item.id}).`
        : 'Resposta na fila. A janela de 24 h está fechada: o serviço manda o convite (modelo aprovado retomar_atendimento) e envia a resposta quando a pessoa responder.'));
    }
    if (sub === 'avaliar') {
      const cfg = lerConfigAtendimento(esc, { exigir: false });
      if (!cfg.avaliacao?.pedir) throw new ErroAdv('A avaliação está desligada: adv whatsapp config --campo avaliacao.pedir --valor sim');
      const e = contato(esc, op);
      const item = pedirAvaliacao(e, { por: op.por, escritorio: cfg.escritorio?.nome || '', provedor: provedorDoEscritorio(esc) });
      gravarEstado(esc, e);
      return json(op, item, () => 'Avaliação na fila: sai em 1 minuto pelo serviço; a nota de 1 a 5 fica registrada no atendimento.');
    }
    if (sub === 'cancelar-envio') {
      const e = contato(esc, op);
      const x = cancelarResposta(e, op.id);
      gravarEstado(esc, e);
      return json(op, { id: x.id, cancelado: true }, () => 'Mensagem tirada da fila: não vai ser enviada.');
    }
    if (sub === 'aprovar') {
      const e = contato(esc, op);
      const tipo = op.proposta ? 'proposta' : op.contrato ? 'contrato' : null;
      if (!tipo) throw new ErroAdv('Informe --proposta <arquivo> ou --contrato <arquivo>');
      if (!op.por) throw new ErroAdv('Informe --por <nome de quem aprovou> (a aprovação é da advogada)');
      // "-" = o texto vem pela entrada padrão (painel: a advogada escreve a proposta individual na tela; Lote 4).
      const deEntrada = String(op[tipo]) === '-';
      const arq = deEntrada ? '' : resolve(String(op[tipo]));
      if (arq && !existsSync(arq)) throw new ErroAdv(`Arquivo ${arq} não existe`);
      const bytes = deEntrada ? Buffer.from(readFileSync(0, 'utf8').trim(), 'utf8') : readFileSync(arq);
      if (!bytes.length) throw new ErroAdv('Texto vazio');
      conferirHash(op.hash, sha256(bytes));
      const texto = bytes.toString('utf8').trim();
      if (/\[lacuna|\{\{|\[\[/.test(texto)) throw new ErroAdv('O texto ainda tem marcador ([lacuna], {{…}} ou [[…]])');
      const promessa = conferirSaida(texto, { permitidos: [texto] });
      if (!promessa.ok) throw new ErroAdv(`O texto tem o que o atendimento não pode dizer: ${promessa.motivos.join('; ')}`);
      const item = { id: randomUUID(), tipo, texto, sha256: sha256(bytes), aprovado_por: String(op.por), aprovado_em: new Date().toISOString(), ...(e.canal ? { canal: e.canal } : {}) };
      e[tipo] = { texto, sha256: item.sha256, aprovado_por: item.aprovado_por, aprovado_em: item.aprovado_em };
      e.envios_pendentes = [...(e.envios_pendentes || []), item];
      gravarEstado(esc, e);
      return json(op, item, () => `${tipo} aprovada por ${item.aprovado_por}. O serviço envia quando a janela de 24 h estiver aberta (a pessoa escreveu nas últimas 24 h); fora dela, envie pelo app.`);
    }
    if (sub === 'roteiros') {
      const r = visaoDosRoteiros(esc);
      return json(op, r, () => [
        ...r.roteiros.map((x) => `${x.ligado ? '●' : '○'} ${x.id.padEnd(18)} ${x.nome}${x.marcadas ? ` · ${x.marcadas} fora do perfil` : ''}${!x.ligado && x.aviso ? ` · ${x.aviso}` : ''}`),
        `BPC: idade mínima ${r.criterios.bpc_idade_minima}; condição única em adulto vai para a equipe: ${r.criterios.bpc_condicao_unica_adulto ? 'sim' : 'não'}`,
        `Ligar: adv whatsapp config --campo roteiros.ativos --valor <todos os que ficam ligados, por vírgula>`,
        ...(r.marcadas.length ? ['Fora do perfil (as mais recentes):', ...r.marcadas.map((m) => `- ${m.contato} ${m.nome} · ${m.roteiro_nome}: ${m.descricao}`)] : []),
      ].join('\n'));
    }
    if (sub === 'proposta-padrao') {
      const rot = op.roteiro ? String(op.roteiro) : '';
      if (op.aprovar) { const r = aprovarProposta(esc, rot, { por: op.por, hash: op.hash }); return json(op, r, () => `Proposta padrão de ${rot} aprovada por ${r.por}. O atendimento já pode apresentá-la.`); }
      if (op.retirar) { const r = retirarProposta(esc, rot, { por: op.por }); return json(op, r, () => (r.mudou ? `Aprovação de ${rot} retirada: quem perguntar preço vai para a advogada.` : 'Já não estava aprovada.')); }
      if (op.texto !== undefined || op.modelo) {
        let texto;
        if (op.modelo) { texto = MODELOS_PROPOSTA[rot]; if (!texto) throw new ErroAdv(`Não há rascunho de partida para ${rot}`, { com_modelo: Object.keys(MODELOS_PROPOSTA) }); }
        else texto = op.texto === '-' ? readFileSync(0, 'utf8') : String(op.texto);
        const r = definirProposta(esc, rot, texto, { por: op.por });
        return json(op, r, () => (r.mudou ? `Texto de ${rot} gravado (rascunho, sha256 ${r.sha256.slice(0, 12)}…).${r.aprovacao_anterior_perdida ? ' A aprovação anterior deixou de valer.' : ''} Aprove com --aprovar --por <nome> --hash ${r.sha256}` : 'Nada mudou.'));
      }
      const lista = situacaoDasPropostas(esc).filter((x) => !rot || x.roteiro === rot);
      return json(op, lista, () => lista.map((x) => `${x.roteiro.padEnd(10)} ${x.estado === 'aprovada' ? `aprovada por ${x.aprovada.por} em ${hora(x.aprovada.em)}` : x.estado === 'rascunho' ? `rascunho${x.mudou_depois ? ' (mudou depois da aprovação)' : ''}` : 'sem texto'}${rot && x.texto ? `\n\n${x.texto}\n\nsha256 ${x.sha256}` : ''}`).join('\n'));
    }
    if (sub === 'fase') {
      const e = contato(esc, op);
      if (!FASES.includes(op.fase)) throw new ErroAdv(`Fase "${op.fase}" inválida`, { fases: FASES });
      const antes = e.fase;
      e.fase = op.fase;
      if (op.por) e.fases = [...(e.fases || []), { de: antes, para: op.fase, por: String(op.por), em: new Date().toISOString() }].slice(-30);
      gravarEstado(esc, e);
      return json(op, e, () => `Contato ${e.id} na fase ${e.fase}.`);
    }
    if (sub === 'nota') {
      const e = contato(esc, op);
      const n = anotarConversa(e, { texto: op.texto, por: op.por, mencoes: op.mencoes || [] });
      gravarEstado(esc, e);
      return json(op, n, () => `Nota interna gravada na conversa ${e.id}${n.mencoes.length ? ` (menciona ${n.mencoes.join(', ')})` : ''}. Não vai ao cliente.`);
    }
    if (sub === 'utilidade') {
      const e = contato(esc, op);
      const m = marcarUtilidade(e, { mensagem: op.mensagem, nota: op.nota === true ? '' : op.nota, por: op.por });
      gravarEstado(esc, e);
      return json(op, { contato: e.id, mensagem: String(op.mensagem), marca: m }, () => (m ? `Resposta marcada como ${m.nota === 'util' ? 'útil' : 'não útil'} na conversa ${e.id}.` : `Marca tirada na conversa ${e.id}.`));
    }
    if (sub === 'soneca') {
      const e = contato(esc, op);
      const s = sonecaConversa(e, { ate: op.limpar ? '' : op.ate, por: op.por });
      gravarEstado(esc, e);
      return json(op, { contato: e.id, soneca: s }, () => (s ? `Conversa ${e.id} em soneca até ${s.ate.slice(0, 16).replace('T', ' ')}: volta antes se a pessoa escrever.` : `Conversa ${e.id} fora da soneca.`));
    }
    if (sub === 'revelar') {
      // "Mostrar dados" (LGPD): registra quem abriu a conversa sem máscara. Não grava o texto.
      const r = registrarRevelacao(esc, contato(esc, op).id, { por: op.por });
      return json(op, r, () => `Revelação registrada para ${r.contato} (${r.por}).`);
    }
    if (sub === 'apagar') {
      // A pedido da pessoa (referencias/whatsapp.md, "Apagar um contato"). Sem --confirmar, só mostra o que seria apagado.
      const id = contato(esc, op).id;
      const r = apagarContato(esc, id, { por: op.por, confirmar: Boolean(op.confirmar) });
      if (!r.confirmado) {
        return json(op, r, () => `Seria apagado de ${id}: ${r.mensagens} mensagem(ns), ${r.documentos} documento(s), ${r.envios_pendentes} envio(s) na fila${r.na_fila ? ', a entrada na fila de atendimento' : ''}.${r.caso_mantido ? ' O caso fica (guarda do escritório).' : ''} Para apagar: --confirmar --por "<nome>".`);
      }
      if (r.caso) anotar(r.caso, { texto: 'Conversa do WhatsApp apagada a pedido do cliente (LGPD). O caso fica pela guarda do escritório.', por: String(op.por), tipo: 'nota' });
      return json(op, r, () => `Contato apagado: ${r.mensagens} mensagem(ns) e ${r.documentos} documento(s).${r.caso ? ' O caso ficou, com uma anotação.' : ''} Apague também a conversa no aplicativo do WhatsApp do escritório.`);
    }
    if (sub === 'simular') {
      const texto = pos.slice(1).join(' ');
      if (!texto) throw new ErroAdv('Use: adv whatsapp simular "<mensagem>"');
      // --sem-gravar (o painel usa): a conversa simulada vai para uma pasta temporária, com a mesma configuração do
      // escritório, e some no fim; a lista de contatos da equipe não ganha o contato "Simulação".
      const cfg = lerConfigAtendimento(esc);
      const tmp = op['sem-gravar'] ? mkdtempSync(join(tmpdir(), 'adv-simular-')) : '';
      if (tmp) mkdirSync(join(tmp, 'casos'), { recursive: true });
      try {
      const r = await atender({ escritorio: tmp || esc, cfg, entrada: { numero: String(op.numero || '5500000000000'), nome: 'Simulação', id: `sim.${Date.now()}`, tipo: 'text', texto }, cliente: criarModeloFalso(), baixarMidia: async () => Buffer.from('') });
      return json(op, r, () => [...r.enviar.map((t) => `🤖 ${t}`), ...r.eventos.map((x) => `  [${x.tipo}${x.motivo ? `: ${x.motivo}` : ''}]`)].join('\n\n') || '(sem resposta: conversa com a equipe)');
      } finally { if (tmp) rmSync(tmp, { recursive: true, force: true }); }
    }
    throw new ErroAdv('Use: adv whatsapp config|meta|fila|contatos|conversa|assumir|devolver|aprovar|fase|apagar|simular');
  },
};
