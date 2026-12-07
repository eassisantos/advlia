// adv caso
import { join, resolve, dirname } from 'node:path';
import { ErroAdv } from '../lib/nucleo/erro.mjs';
import { iso, hojeLocal } from '../lib/nucleo/datas.mjs';
import { lerNumeroCnj } from '../lib/nucleo/cnj.mjs';
import { decidirPortao } from '../lib/escritorio/portoes.mjs';
import { editarItem, excluirItem, NOMES_LISTA } from '../lib/escritorio/edicao.mjs';
import { lerHistorico } from '../lib/escritorio/historico.mjs';
import { criarCaso, lerCaso, mudarEtapa, registrarPrazo, verificarCaso, gravarJson, ETAPAS, BENEFICIOS, atualizarCampos, definirResponsavel, alterarCaso, anotar, decidirViabilidade, aprovarPortao, DECISOES_PORTAO, registrarDesfecho, exigenciasParaEtapa, DESFECHOS, registrarChamadaIa, MODELOS_IA, CAMPOS_CLIENTE, CAMPOS_CONTRATO, CAMPOS_BENEFICIO, pastaPadrao, proximaAcao, TIPOS_ACAO, definirNotaDoCaso } from '../lib/escritorio/caso.mjs';
import { carregarConfig } from '../lib/fontes/apis.mjs';
import { resumoDoCaso, resumoEmMarkdown } from '../lib/escritorio/resumo.mjs';
import { writeFileSync, existsSync, readFileSync } from 'node:fs';
import { basename } from 'node:path';
import { pastaCaso, json } from './_comum.mjs';
import { casosParecidos, arquivarCaso, excluirCaso } from '../lib/escritorio/caso.mjs';
import { lerEstado, gravarEstado, listarContatos } from '../lib/atendimento/estado.mjs';
import { equipeDoCaso, registrarPedido, fecharPedido, METODOS_DA_EQUIPE } from '../lib/escritorio/equipe.mjs';
import { listarArquivosDoCaso, lerArquivoDoCaso } from '../lib/escritorio/arquivos-do-caso.mjs';
import { versoesDasPecas } from '../lib/escritorio/pecas.mjs';

/** O que a decisão do portão fez além de registrar (devolveu para alguém, assumiu ou liberou a etapa). */
const efeitoDoPortao = (r) => (r.decisao === 'devolver' ? ` Devolvido: pedido ${r.pedido.id} para ${r.pedido.pessoa || `a IA (${r.pedido.agente})`}.`
  : r.decisao === 'assumir' ? ' A etapa está com a advogada: a automação não mexe nela até a próxima decisão.' : ' A equipe pode avançar a etapa.');

export default {
  nome: 'caso',
  uso: 'adv caso novo <pasta> | --nome "Nome do beneficiário" [--detalhe deficiencia] [--beneficio aposentadoria] [--fase administrativa|judicial|planejamento] [--etapa contato] [--apelido "..."] [--telefone "..."] [--contato <id do WhatsApp>] [--por "<nome>"] [--mesmo-assim]   (recusa se já há caso com o mesmo nome ou telefone)\n' +
    'adv caso arquivar --caso <pasta> --por "<nome>" [--motivo "..."] [--desfazer]   (sai do funil; recusa com prazo aberto ou compromisso por vir)\n' +
    'adv caso excluir --caso <pasta> [--confirmar "<apelido>" --por "<nome>"] [--motivo "..."]   (vai para a lixeira: adv lixeira restaurar)\n' +
    'adv caso status --caso <pasta>\n' +
    'adv caso resumo --caso <pasta> [--gravar] [--json]\n' +
    'adv caso etapa <etapa> --caso <pasta> [--nota "..."] [--pular-motivo "..."] [--por "<nome>"]   (portões: só depois da decisão da advogada)\n' +
    'adv caso exigencias --caso <pasta> --para <etapa>   (só lê: o que falta para avançar até a etapa)\n' +
    'adv caso arquivos --caso <pasta>   (só lê: os arquivos de trabalho de adv/, por frente, com hash e aprovação)\n' +
    'adv caso ler --caso <pasta> --arquivo adv/<nome>.md|json|txt   (só lê; nunca documentos/ nem caso.json)\n' +
    'adv caso pedir --caso <pasta> --metodo <método> | --agente <especialista> | --pessoa "<nome>" [--texto "..."] --por "<nome>"   (pedido à equipe, a um especialista ou a uma pessoa)\n' +
    'adv caso pedido --caso <pasta> --id <id> --feito|--cancelar --por "<nome>"\n' +
    'adv caso cliente --caso <pasta> --<campo> <valor>   (campos: ' + CAMPOS_CLIENTE.join(', ') + ')\n' +
    'adv caso contrato --caso <pasta> --<campo> <valor>  (campos: ' + CAMPOS_CONTRATO.join(', ') + ')\n' +
    'adv caso beneficio --caso <pasta> --<campo> <valor> (campos: ' + CAMPOS_BENEFICIO.join(', ') + ')\n' +
    'adv caso pendente --caso <pasta> --documento "..." [--remover [--recebido] [--por "<nome>"]]\n' +
    'adv caso anotar --caso <pasta> --texto "..." [--por "<nome>"]\n' +
    'adv caso editar --caso <pasta> --lista anotacoes|prazos|agenda --indice <n> --chave <impressão> --campos \'{"campo":"valor"}\' --por "<nome>"\n' +
    'adv caso excluir-item --caso <pasta> --lista anotacoes|prazos|agenda --indice <n> --chave <impressão> --por "<nome>" [--motivo "..."]   (vai para a lixeira)\n' +
    'adv caso historico --caso <pasta> [--limite 100]   (edições, exclusões e restaurações)\n' +
    'adv caso decidir --caso <pasta> --decisao aceitar|recusar|planejar|devolver|assumir --por "<nome>" [--motivo "..."] [--para ia|pessoa --pessoa "<nome>"] [--hash <sha256>]   (portão 1)\n' +
    'adv caso aprovar --caso <pasta> --portao 2|3 --por "<nome>" [--decisao aprovar|assinar|devolver|assumir] [--motivo "..."] [--para ia|pessoa --pessoa "<nome>"] [--hash <sha256>]   (portões 2 e 3; grava o SHA-256 do que foi lido)\n' +
    'adv caso responsavel --caso <pasta> --nome "<pessoa ou vazio>" [--por "<nome>"]\n' +
    'adv caso nota --caso <pasta> --texto "<nota fixa do caso>" | - | --limpar --por <nome>   (reescreve; de/para no histórico)\n' +
    'adv caso proxima --caso <pasta> --descricao "..." --data AAAA-MM-DD [--responsavel "..."] [--tipo tarefa|ligar|reuniao|email]\n' +
    'adv caso conferir --caso <pasta> --descricao "<prazo>" --por "<nome>"\n' +
    'adv caso cumprir --caso <pasta> --descricao "<prazo>" [--protocolo "<nº>"] [--por "<nome>"]\n' +
    'adv caso prazo --caso <pasta> --descricao "..." --vencimento AAAA-MM-DD [--origem "..."] [--justica federal|estadual|administrativo] [--por "<nome>"]\n' +
    'adv caso desfecho --caso <pasta> --resultado ' + Object.keys(DESFECHOS).join('|') + ' [--em AAAA-MM-DD] [--valor <reais recuperados>] [--nota "..."] [--por "<nome>"]\n' +
    'adv caso agente --caso <pasta> --agente <nome> --modelo ' + MODELOS_IA.join('|') + ' [--etapa <etapa>]   (registra uma chamada de agente, para a eficiência)\n' +
    'adv caso processo --caso <pasta> --numero <CNJ> [--tipo judicial|administrativo]',
  faz: 'Cria e atualiza a pasta de um caso (etapa, prazos, processos).',
  detalhes: `Etapas: ${ETAPAS.join(' → ')}\nBenefícios: ${BENEFICIOS.join(', ')}`,
  executar: ({ pos, op }) => {
    const sub = pos[0];
    if (sub === 'novo') {
      let pasta = pos[1] ? resolve(pos[1]) : '';
      if (!pasta) {
        const esc = op.escritorio || carregarConfig().escritorio;
        if (!op.nome || !esc) throw new ErroAdv('Informe a pasta (adv caso novo <pasta>) ou --nome "Nome do beneficiário" com o escritório configurado');
        pasta = pastaPadrao(resolve(esc), { nome: op.nome, beneficio: op.beneficio || 'outro', detalhe: op.detalhe || '' });
      }
      // Contato do WhatsApp (o painel cria o caso a partir da conversa): o número vem do contato e o caso fica ligado a ele.
      const esc = resolve(op.escritorio || dirname(dirname(pasta)));
      const ct = op.contato ? lerEstado(esc, String(op.contato)) : null;
      if (op.contato && !ct) throw new ErroAdv(`Contato ${op.contato} não encontrado`);
      if (ct?.caso && existsSync(join(ct.caso, 'caso.json'))) throw new ErroAdv('Este contato já tem caso', { caso: basename(ct.caso) });
      const telefone = op.telefone ? String(op.telefone) : ct?.numero || '';
      const parecidos = casosParecidos(esc, { nome: op.nome || '', telefone });
      if (parecidos.length && !op['mesmo-assim']) throw new ErroAdv(`Já há caso parecido: ${parecidos.map((x) => `${x.apelido} (${x.id}, ${x.motivo}${x.arquivado ? ', arquivado' : ''})`).join('; ')}. Se é outro caso da mesma pessoa, repita com --mesmo-assim`, { parecidos });
      const c = criarCaso(pasta, { beneficio: op.beneficio, fase: op.fase, apelido: op.apelido || (op.nome ? String(op.nome).split(/\s+/)[0] : undefined), etapa: op.etapa || 'contato' });
      const por = String(op.por || '').trim();
      if (por) alterarCaso(pasta, (k) => { k.criado_por = por; });
      const cliente = { ...(op.nome ? { nome: String(op.nome) } : {}), ...(telefone ? { telefone } : {}), ...(ct ? { canal_preferido: 'whatsapp', origem: ct.origem?.canal || 'whatsapp' } : {}) };
      if (Object.keys(cliente).length) atualizarCampos(pasta, 'cliente', cliente, { por });
      if (ct) { ct.caso = pasta; gravarEstado(esc, ct); }
      return json(op, { ...lerCaso(pasta), pasta, parecidos }, () => `Caso ${c.id} criado em ${pasta} (etapa ${c.etapa}, ${c.beneficio_alvo}).${ct ? ' Ligado ao contato do WhatsApp.' : ''}${parecidos.length ? ` Atenção: parecido com ${parecidos.map((x) => x.apelido).join(', ')}.` : ''}`);
    }
    const pasta = pastaCaso(op);
    if (sub === 'status') {
      const c = lerCaso(pasta);
      const v = verificarCaso(pasta);
      return json(op, { caso: c, verificacao: v, equipe: equipeDoCaso(pasta, c), pecas: versoesDasPecas(pasta, c), historico_edicoes: lerHistorico(pasta, { limite: 50 }) }, () => [
        `${c.apelido} — ${c.beneficio_alvo}, fase ${c.fase}, etapa ${c.etapa}`,
        `Prazos abertos: ${(c.prazos || []).filter((p) => !p.cumprido).map((p) => `${p.vencimento} ${p.descricao}`).join('; ') || 'nenhum'}`,
        `Verificação: ${v.erros.length} erro(s), ${v.avisos.length} aviso(s)`,
      ].join('\n'));
    }
    if (sub === 'arquivos') {
      const g = listarArquivosDoCaso(pasta);
      return json(op, { grupos: g }, () => g.map((x) => [`${x.grupo}:`, ...x.arquivos.map((a) => `  ${a.arquivo} (${a.bytes} bytes${a.aprovado ? `, aprovado ${a.aprovado.tipo}` : ''})`)].join('\n')).join('\n') || 'Nenhum arquivo de trabalho ainda.');
    }
    if (sub === 'ler') {
      if (!op.arquivo) throw new ErroAdv('Informe --arquivo adv/<nome>.md|json|txt');
      const a = lerArquivoDoCaso(pasta, op.arquivo);
      return json(op, a, () => `${a.texto}${a.cortado ? '\n[… cortado: o arquivo passa de 512 KB]' : ''}`);
    }
    if (sub === 'resumo') {
      const r = resumoDoCaso(pasta, { hoje: op.data || hojeLocal() });
      const md = resumoEmMarkdown(r);
      if (op.gravar) writeFileSync(join(pasta, 'adv', 'resumo.md'), md);
      return json(op, r, () => `${md}${op.gravar ? '\n(gravado em adv/resumo.md)' : ''}`);
    }
    if (sub === 'pedir') {
      const x = registrarPedido(pasta, { metodo: op.metodo, agente: op.agente, pessoa: op.pessoa, texto: op.texto || '', por: op.por });
      return json(op, x, () => `Pedido ${x.id} na fila: ${x.pessoa ? `para ${x.pessoa}` : x.agente ? `especialista ${x.agente}` : x.metodo}${x.texto ? ` (${x.texto})` : ''}.`);
    }
    if (sub === 'pedido') {
      const x = fecharPedido(pasta, { id: op.id, estado: op.feito ? 'feito' : op.cancelar ? 'cancelado' : '', por: op.por || '' });
      return json(op, x, () => `Pedido ${x.id}: ${x.estado}.`);
    }
    if (sub === 'exigencias') {
      if (!op.para) throw new ErroAdv('Informe --para <etapa>');
      const r = exigenciasParaEtapa(pasta, String(op.para));
      return json(op, r, () => (r.faltam.length ? ['Para chegar a ' + r.para + ' falta:', ...r.faltam.map((f) => `- ${f.arquivo} (etapa ${f.etapa})`)].join('\n') : 'Nada falta: dá para avançar.'));
    }
    if (sub === 'etapa') {
      const c = mudarEtapa(pasta, pos[1], op.nota || '', { pularMotivo: op['pular-motivo'] || '', por: op.por || '' });
      return json(op, c, () => `Etapa agora: ${c.etapa}`);
    }
    if (sub === 'prazo') {
      if (!op.descricao || !op.vencimento) throw new ErroAdv('Informe --descricao e --vencimento');
      const c = registrarPrazo(pasta, { descricao: op.descricao, vencimento: op.vencimento, origem: op.origem || '', ...(op.justica ? { justica: op.justica } : {}) });
      const novo = c.prazos.find((p) => p.descricao === op.descricao);
      anotar(pasta, { tipo: 'prazo', texto: `Prazo lançado: ${novo.descricao}, fatal ${novo.vencimento.split('-').reverse().join('/')}${op.origem ? ` (${op.origem})` : ''}`, por: op.por || '' });
      return json(op, c.prazos, () => `Prazo registrado: fatal ${novo.vencimento}, interno ${novo.interno}. Falta a dupla conferência ("adv caso conferir"). Abertos: ${c.prazos.filter((p) => !p.cumprido).length}`);
    }
    if (sub === 'cliente' || sub === 'contrato' || sub === 'beneficio') {
      const valores = Object.fromEntries(Object.entries(op).filter(([k]) => !['caso', 'json', 'por', 'escritorio'].includes(k)));
      if (!Object.keys(valores).length) return json(op, lerCaso(pasta)[sub] || {}, () => JSON.stringify(lerCaso(pasta)[sub] || {}, null, 2));
      const r = atualizarCampos(pasta, sub, valores, { por: op.por || '', validar: true });
      return json(op, r, () => `${sub} atualizado: ${Object.keys(valores).join(', ')}`);
    }
    if (sub === 'arquivar') {
      const r = arquivarCaso(pasta, { por: op.por || '', motivo: op.motivo || '', desfazer: Boolean(op.desfazer) });
      return json(op, r, () => (r.arquivado ? `Caso arquivado em ${r.em}: saiu do funil (adv caso arquivar --desfazer para voltar).` : 'Caso desarquivado: voltou ao funil na mesma etapa.'));
    }
    if (sub === 'excluir') {
      const esc = resolve(op.escritorio || dirname(dirname(pasta)));
      const ligado = listarContatos(esc).some((e) => e.caso && resolve(e.caso) === resolve(pasta));
      const r = excluirCaso(pasta, { confirmar: op.confirmar === true ? '' : op.confirmar || '', por: op.por || '', motivo: op.motivo || '', outros: ligado ? ['tem contato do WhatsApp ligado'] : [] });
      return json(op, r, () => (r.excluido ? `Caso na lixeira (${r.lixeira}). Restaurar: adv lixeira restaurar --id ${r.lixeira}` : `Vai para a lixeira (dá para restaurar)${r.avisos.length ? `; atenção: ${r.avisos.join('; ')}` : ''}. Para excluir: repita com --confirmar "${r.apelido}" --por "<nome>".`));
    }
    // Lote B: editar e excluir (para a lixeira) anotação, prazo e compromisso; o histórico do caso.
    if (sub === 'editar') {
      let campos;
      try { campos = JSON.parse(String(op.campos || '{}')); } catch { throw new ErroAdv('--campos: um JSON, ex.: \'{"vencimento":"2026-12-20"}\''); }
      const r = editarItem(pasta, { lista: String(op.lista || ''), indice: op.indice, chave: op.chave, campos, por: op.por });
      return json(op, r, () => (r.mudou.length ? `${NOMES_LISTA[op.lista]} editada: ${r.mudou.join(', ')}.${op.lista === 'prazos' && r.mudou.some((k) => ['vencimento', 'justica'].includes(k)) ? ' A data mudou: o prazo precisa de nova conferência.' : ''}` : 'Nada mudou.'));
    }
    if (sub === 'excluir-item') {
      const r = excluirItem(pasta, { lista: String(op.lista || ''), indice: op.indice, chave: op.chave, por: op.por, motivo: op.motivo || '' });
      return json(op, r, () => `${NOMES_LISTA[op.lista]} na lixeira (${r.id}). Restaurar: adv lixeira restaurar --id ${r.id}`);
    }
    if (sub === 'historico') {
      const h = lerHistorico(pasta, { limite: Number(op.limite) || 100 });
      return json(op, h, () => (h.length ? h.map((x) => `${x.em.slice(0, 16).replace('T', ' ')} ${x.por}: ${x.acao} ${x.alvo}${x.campo ? `.${x.campo}` : ''}${x.de !== undefined ? ` de ${JSON.stringify(x.de)}` : ''}${x.para !== undefined ? ` para ${JSON.stringify(x.para)}` : ''}`).join('\n') : 'Sem edições registradas.'));
    }
    if (sub === 'aprovar') {
      if (!DECISOES_PORTAO[Number(op.portao)]) throw new ErroAdv('Use --portao 2 ou 3 (o portão 1 é "adv caso decidir")');
      const r = decidirPortao(pasta, { portao: op.portao, decisao: op.decisao || DECISOES_PORTAO[Number(op.portao)][0], por: op.por, motivo: op.motivo || '', hash: op.hash, para: op.para || 'ia', pessoa: op.pessoa || '' });
      return json(op, r, () => `Portão ${r.portao} (${r.etapa}): ${r.decisao} por ${r.por} em ${r.data}. SHA-256 ${r.pacote}.${efeitoDoPortao(r)}`);
    }
    if (sub === 'decidir') {
      const r = decidirPortao(pasta, { portao: 1, decisao: op.decisao, por: op.por, motivo: op.motivo || '', hash: op.hash, para: op.para || 'ia', pessoa: op.pessoa || '' });
      return json(op, r, () => `Decisão registrada: ${r.decisao} por ${r.por} em ${r.data}.${r.decisao === 'recusar' ? ' Caso encerrado; avise o cliente por escrito (mensagem de recusa).' : efeitoDoPortao(r)}`);
    }
    if (sub === 'pendente') {
      if (!op.documento) throw new ErroAdv('Informe --documento');
      const lista = alterarCaso(pasta, (c) => {
        const atual = new Set(c.documentos_pendentes || []);
        if (op.remover && op.recebido && !atual.has(op.documento)) throw new ErroAdv(`Documento pendente "${op.documento}" não encontrado`);
        if (op.remover) atual.delete(op.documento); else atual.add(op.documento);
        c.documentos_pendentes = [...atual];
        return c.documentos_pendentes;
      });
      if (op.remover && op.recebido) anotar(pasta, { tipo: 'documento', texto: `Documento recebido: ${op.documento}`, por: op.por || '' });
      return json(op, lista, () => `Documentos pendentes: ${lista.join('; ') || 'nenhum'}`);
    }
    if (sub === 'anotar') {
      const a = anotar(pasta, { texto: op.texto, por: op.por || '' });
      return json(op, a, () => `Anotado em ${a.data}${a.por ? ` por ${a.por}` : ''}: ${a.texto}`);
    }
    if (sub === 'responsavel') {
      if (op.nome === undefined) throw new ErroAdv('Informe --nome (vazio, "", tira o responsável)');
      const r = definirResponsavel(pasta, op.nome === true ? '' : op.nome, { por: op.por || '' });
      return json(op, r, () => (r.mudou ? `Responsável: ${r.de || 'ninguém'} → ${r.para || 'ninguém'}.` : 'O responsável já era esse.'));
    }
    if (sub === 'nota') {
      // Nota do caso: texto fixo da ficha (reescreve); --texto - lê da entrada padrão; --limpar apaga.
      const t = op.limpar ? '' : op.texto === '-' ? readFileSync(0, 'utf8') : op.texto;
      if (t === undefined || t === true) throw new ErroAdv('Informe --texto "<nota>" (ou - para ler da entrada padrão) ou --limpar');
      const r = definirNotaDoCaso(pasta, t, { por: op.por });
      return json(op, r, () => (r.mudou ? (r.para ? 'Nota do caso gravada.' : 'Nota do caso apagada.') : 'A nota já era essa.'));
    }
    if (sub === 'proxima') {
      if (!op.descricao || !op.data) throw new ErroAdv('Informe --descricao e --data');
      if (op.tipo === true || (op.tipo && !TIPOS_ACAO.includes(String(op.tipo)))) throw new ErroAdv(`--tipo é ${TIPOS_ACAO.join(', ')}`);
      const r = alterarCaso(pasta, (c) => { c.proxima_acao = proximaAcao(c.proxima_acao, { descricao: op.descricao, data: iso(op.data), responsavel: op.responsavel, tipo: op.tipo }, c.responsavel); return c.proxima_acao; });
      return json(op, r, () => `Próxima ação: ${r.data} — ${r.descricao}${r.tipo ? ` [${r.tipo}]` : ''}${r.responsavel ? ` (${r.responsavel})` : ''}`);
    }
    if (sub === 'conferir') {
      if (!op.descricao || !op.por) throw new ErroAdv('Informe --descricao do prazo e --por (quem conferiu)');
      const p = alterarCaso(pasta, (c) => {
        const x = (c.prazos || []).find((y) => y.descricao === op.descricao && !y.cumprido);
        if (!x) throw new ErroAdv(`Prazo aberto "${op.descricao}" não encontrado`);
        x.conferido_por = op.por;
        x.conferido_em = hojeLocal();
        return x;
      });
      return json(op, p, () => `Prazo "${p.descricao}" (fatal ${p.vencimento}, interno ${p.interno}) conferido por ${p.por || p.conferido_por}.`);
    }
    if (sub === 'cumprir') {
      const c = lerCaso(pasta);
      const p = (c.prazos || []).find((x) => x.descricao === op.descricao && !x.cumprido);
      if (!p) throw new ErroAdv(`Prazo aberto "${op.descricao}" não encontrado`);
      p.cumprido = true;
      p.cumprido_em = hojeLocal();
      if (op.protocolo) p.protocolo = String(op.protocolo);
      if (op.por) p.cumprido_por = op.por;
      gravarJson(join(pasta, 'caso.json'), c);
      anotar(pasta, { tipo: 'prazo', texto: `Prazo cumprido: ${p.descricao}${p.protocolo ? ` (protocolo ${p.protocolo})` : ''}`, por: op.por || '' });
      return json(op, p, () => `Prazo "${p.descricao}" marcado como cumprido${p.protocolo ? ` (protocolo ${p.protocolo})` : ''}.`);
    }
    if (sub === 'desfecho') {
      if (!op.resultado) throw new ErroAdv('Informe --resultado', { resultados: Object.keys(DESFECHOS) });
      const d = registrarDesfecho(pasta, { resultado: op.resultado, em: op.em, valor: op.valor, nota: op.nota || '', por: op.por || '' });
      return json(op, d, () => `Desfecho registrado: ${d.resultado} em ${d.em}${d.valor !== undefined ? `, R$ ${d.valor.toFixed(2).replace('.', ',')}` : ''}.`);
    }
    if (sub === 'agente') {
      const x = registrarChamadaIa(pasta, { agente: op.agente, modelo: op.modelo, etapa: op.etapa });
      return json(op, x, () => `Chamada registrada: ${x.agente} (${x.modelo}) na etapa ${x.etapa}.`);
    }
    if (sub === 'processo') {
      const c = lerCaso(pasta);
      const tipo = op.tipo || 'judicial';
      const numero = tipo === 'judicial' ? lerNumeroCnj(op.numero).formatado : String(op.numero);
      c.processos = [...(c.processos || []).filter((p) => p.numero !== numero), { numero, tipo, tribunal: tipo === 'judicial' ? lerNumeroCnj(numero).tribunal : 'inss' }];
      gravarJson(join(pasta, 'caso.json'), c);
      return json(op, c.processos, () => `Processo ${numero} vinculado ao caso.`);
    }
    throw new ErroAdv('Use: adv caso novo|status|etapa|pedir|pedido|cliente|contrato|beneficio|arquivar|excluir|editar|excluir-item|historico|pendente|nota|proxima|decidir|aprovar|prazo|conferir|cumprir|desfecho|agente|processo');
  },
};
