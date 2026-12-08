// Rotas de leitura (GET) do servidor do painel (modularização, 0.145.0): o mesmo código de antes, com o contexto
// do criarServidor. Toda leitura passa pelo adv … --json (servidor/adv.mjs), nunca pelos arquivos.
import os from 'node:os';
import { readFileSync, createReadStream, realpathSync, statSync } from 'node:fs';
import { join, extname, basename, sep } from 'node:path';
import { lerUsuarios, situacaoDuasEtapas } from '../acesso.mjs';
import { modeloDoPainel, modeloDaConversa, modeloDoCaso, modeloDoArquivo, NOMES } from '../modelo.mjs';
import { lerEquipe, lerReferencia } from '../equipe.mjs';
import { resolverLacunas } from '../../../ferramentas/lib/escritorio/contratacao.mjs';
import { GUIAS_APIS, CANAIS_WHATSAPP, LINKS_CONFERIDOS_EM } from '../../../ferramentas/lib/atendimento/guias-de-apis.mjs';
import { resumoDoItem, VERSAO, versaoNoDisco, RAIZ_PLUGIN, DOCS_MIME, CSP_PDF_NO_VISOR, CABECALHOS, TIPOS, pedidoLocal } from './comum.mjs';

let EQUIPE = null;

export async function rotasDeLeitura(ctx, req, res, url, sessao, caminho) {
  const { escritorio, https, leitor, executor, acesso, presenca, paginaApp, responder, erro } = ctx;
    if (req.method !== 'GET') return erro(res, 405, 'metodo', 'Método não aceito.');
    if (caminho === '/') return responder(res, 200, paginaApp(), TIPOS['.html']);
    const quem = { nome: sessao.nome, papel: sessao.papel, login: sessao.login, local: pedidoLocal(req, { https }) };
    if (caminho === '/api/painel') {
      const d = await leitor.painel({ fresco: url.searchParams.get('fresco') === '1' });
      return responder(res, 200, { dados: modeloDoPainel(d, { usuario: quem, usuarios: lerUsuarios(escritorio).map((u) => ({ ...u, aparelhos: acesso.sessoesDe(u.login).length })), mascarar: url.searchParams.get('mascara') !== '0' }), nomes: NOMES, sessao: { ...quem, csrf: sessao.csrf }, somente_leitura: false, versao: VERSAO, versao_arquivos: versaoNoDisco(), executor: executor.estado() });
    }
    if (caminho === '/api/equipe') return responder(res, 200, (EQUIPE ||= lerEquipe(RAIZ_PLUGIN, { versao: VERSAO })));
    // Online agora: a tela pergunta a cada 30 s com o status escolhido no menu da conta (só nome, papel e status).
    if (caminho === '/api/online') {
      presenca.ver(sessao, url.searchParams.get('status'));
      return responder(res, 200, { online: presenca.online(sessao) });
    }
    if (caminho === '/api/equipe/referencia') {
      const texto = lerReferencia(RAIZ_PLUGIN, url.searchParams.get('arquivo'));
      return texto == null ? erro(res, 404, 'referencia', 'Referência não encontrada.') : responder(res, 200, { texto });
    }
    // Claude CLI: instalado e logado. A conta (e-mail) só para a advogada.
    if (caminho === '/api/claude') {
      const advogada = sessao.papel === 'advogada';
      const local = pedidoLocal(req, { https: false });
      const e = advogada && executor.ligado ? await executor.claude.estado() : { instalado: false, logado: null, conta: '' };
      return responder(res, 200, { ligado: executor.ligado, pode: advogada && local && executor.ligado, local, docker: process.env.ADV_DOCKER === '1', reserva_api: advogada ? executor.estado().reserva_api : null, ...e });
    }
    if (caminho === '/api/execucoes/todas') return responder(res, 200, { executor: executor.estado(), execucoes: executor.historico(quem) });
    if (caminho === '/api/lia/avaliacoes') {
      if (sessao.papel !== 'advogada') return erro(res, 403, 'papel', 'Só a advogada vê as avaliações da Lia.');
      return responder(res, 200, { avaliacoes: executor.avaliacoesDaLia() });
    }
    if (caminho === '/api/execucoes') return responder(res, 200, { executor: executor.estado(), execucoes: executor.lista(url.searchParams.get('caso') || '') });
    if (caminho === '/api/execucao') return responder(res, 200, executor.execucao(url.searchParams.get('id') || '', url.searchParams.get('desde') || 0));
    if (caminho === '/api/especialista/conversas') return responder(res, 200, { conversas: executor.conversas(url.searchParams.get('caso') || '') });
    if (caminho === '/api/especialista/conversa') return responder(res, 200, executor.conversa(url.searchParams.get('id') || ''));
    if (caminho === '/api/lia/conversas') return responder(res, 200, { executor: executor.estado(), conversas: executor.conversasDaLia(quem, url.searchParams.get('busca') || '') });
    if (caminho === '/api/lia/conversa') return responder(res, 200, executor.conversaDaLia(url.searchParams.get('id') || '', quem));
    if (caminho === '/api/lia/ditado') {
      if (sessao.papel !== 'advogada') return responder(res, 200, { pronto: false, motivo: 'Só a advogada dita para a Lia.' });
      try { return responder(res, 200, await leitor.ditado()); } catch (e) { return responder(res, 200, { pronto: false, motivo: e.message }); }
    }
    if (caminho === '/api/marketing') {
      const [l, o] = await Promise.all([leitor.campanhas(), leitor.opcoesMarketing()]);
      return responder(res, 200, { campanhas: l.campanhas || [], opcoes: o });
    }
    if (caminho === '/api/marketing/campanha') return responder(res, 200, await leitor.campanha(url.searchParams.get('id') || ''));
    if (caminho === '/api/marketing/geracao') return responder(res, 200, await leitor.estimativaGeracao(url.searchParams.get('campanha') || '', url.searchParams.get('anuncio') || ''));
    if (caminho === '/api/marketing/equipe') {
      const id = url.searchParams.get('campanha') || '';
      const entregas = await leitor.entregasEquipe(id);
      return responder(res, 200, { executor: executor.estado(), execucoes: executor.listaMarketing(id), entregas });
    }
    if (caminho === '/api/timbrado') return responder(res, 200, await leitor.timbrado());
    if (caminho === '/api/timbrado/imagem') {
      const m = await leitor.imagemTimbrado();
      res.writeHead(200, { ...CABECALHOS, 'Content-Type': m.mime, 'Content-Length': m.bytes, 'Cache-Control': 'private, no-cache', 'Content-Disposition': 'inline' });
      return new Promise((ok) => { const f = createReadStream(m.caminho); f.on('error', () => { res.destroy(); ok(); }); f.on('end', ok); f.pipe(res); });
    }
    if (caminho === '/api/marketing/midia') {
      const m = await leitor.midia(url.searchParams.get('campanha') || '', url.searchParams.get('arquivo') || '');
      res.writeHead(200, { ...CABECALHOS, 'Content-Type': m.mime, 'Content-Length': m.bytes, 'Cache-Control': 'private, no-cache', 'Content-Disposition': 'inline' });
      return new Promise((ok) => { const f = createReadStream(m.caminho); f.on('error', () => { res.destroy(); ok(); }); f.on('end', ok); f.pipe(res); });
    }
    if (caminho === '/api/conversa') {
      const id = url.searchParams.get('contato') || '';
      const registro = await leitor.conversa(id);
      const d = await leitor.painel();
      return responder(res, 200, { contato: id, mensagens: modeloDaConversa(registro, { fila: d.fila || [], contato: id, hoje: d.dia?.data, mascarar: url.searchParams.get('mascara') !== '0' }) });
    }
    if (caminho === '/api/chaves') {
      const r = await leitor.chaves();
      // Guias de configuração (06/12/2026): texto e links públicos do módulo guias-de-apis, nunca um valor de chave.
      return responder(res, 200, { existe: Boolean(r.existe), local: quem.local, provedor_whatsapp: r.provedor_whatsapp === 'evolution' ? 'evolution' : 'meta', canais_do_escritorio: (r.canais_whatsapp || []).map((c) => ({ id: c.id, provedor: c.provedor, funcao: c.funcao, nome: c.nome, numero: c.numero, implicito: c.implicito })), canais_whatsapp: CANAIS_WHATSAPP, links_conferidos_em: LINKS_CONFERIDOS_EM,
        apis: (r.apis || []).map((a) => ({ secao: a.secao, api: a.api, situacao: a.situacao, guia: GUIAS_APIS[a.api] || null, variaveis: (a.variaveis || []).map((v) => ({ nome: v.nome, preenchida: Boolean(v.preenchida), origem: ['ambiente', 'arquivo'].includes(v.origem) ? v.origem : '' })) })) });
    }
    // Roteiros do atendimento (lote 5): só a advogada (traz as conversas marcadas fora do perfil).
    if (caminho === '/api/roteiros') {
      if (sessao.papel !== 'advogada') return erro(res, 403, 'papel', 'Só a advogada vê os roteiros.');
      return responder(res, 200, await leitor.roteiros());
    }
    // Propostas padrão do atendimento (roteiros, lote 2): só a advogada vê o texto e aprova.
    if (caminho === '/api/propostas-padrao') {
      if (sessao.papel !== 'advogada') return erro(res, 403, 'papel', 'Só a advogada vê as propostas padrão.');
      const l = await leitor.propostasPadrao();
      return responder(res, 200, { propostas: (Array.isArray(l) ? l : []).map((x) => ({ roteiro: String(x.roteiro), nome: String(x.nome), estado: String(x.estado), texto: String(x.texto || ''), sha256: String(x.sha256 || ''),
        atualizado_por: String(x.atualizado_por || ''), atualizado_em: String(x.atualizado_em || ''), aprovada: x.aprovada ? { por: String(x.aprovada.por), em: String(x.aprovada.em) } : null, mudou_depois: Boolean(x.mudou_depois), tem_modelo: Boolean(x.tem_modelo) })) });
    }
    if (caminho === '/api/documentos/todos') {
      const l = await leitor.documentosTodos();
      return responder(res, 200, { documentos: (Array.isArray(l) ? l : []).map((d) => ({ caso: String(d.caso), apelido: String(d.apelido || d.caso), arquivo: String(d.arquivo), tipo: String(d.tipo || ''), nome: String(d.nome || ''), data: String(d.data || ''), titular: String(d.titular || ''),
        legivel: d.legivel !== false, duplicado: Boolean(d.duplicado), vencido: Boolean(d.vencido), origem: String(d.origem || ''), em: String(d.em || ''), organizado: Boolean(d.organizado) })) });
    }
    if (caminho === '/api/modelo') {
      const r = await leitor.modelo(url.searchParams.get('nome') || '');
      let texto = String(r.texto || '');
      // Prévia do contrato (auditoria de 05/12/2026): com ?contratado=1, as [lacuna] que o pacote preenche com os dados de
      // quem contrata (e, com ?caso=, os do cliente) já vêm preenchidas, como sairão. Só a advogada: CPF e endereço.
      let preenchido = false;
      if (url.searchParams.get('contratado') === '1' && sessao.papel === 'advogada') {
        const contratado = await leitor.contratadoDoContrato().catch(() => ({}));
        const id = url.searchParams.get('caso');
        const cliente = id ? (await leitor.caso(id).catch(() => null))?.caso?.cliente || {} : {};
        texto = resolverLacunas(texto, { cliente, contratado }); preenchido = true;
      }
      return responder(res, 200, { modelo: r.modelo, texto, campos: (r.campos || []).map(String), origem: r.origem || 'plugin', preenchido });
    }
    if (caminho === '/api/exigencias') {
      const r = await leitor.exigencias(url.searchParams.get('caso') || '', url.searchParams.get('para') || '');
      return responder(res, 200, { de: r.de, para: r.para, faltam: r.faltam || [], puladas: r.puladas || [], bloqueio: r.bloqueio || null, portao: r.portao || null });
    }
    // Lote B: endereço e e-mail do escritório e os dados de quem contrata (CPF, endereço…), só para a advogada, só nesta
    // rota (o /api/painel, relido a cada 30 s, continua sem dado pessoal).
    if (caminho === '/api/escritorio/dados') {
      if (sessao.papel !== 'advogada') return erro(res, 403, 'papel', 'Só a advogada vê os dados do escritório.');
      const cfg = (await leitor.dadosDoEscritorio()).config || {};
      const k = cfg.contratado || {};
      return responder(res, 200, { escritorio: { endereco: cfg.escritorio?.endereco || '', email: cfg.escritorio?.email || '' },
        contratado: Object.fromEntries(['nome', 'oab', 'cpf', 'cnpj', 'endereco', 'email', 'foro', 'guarda_dados', 'despesas', 'validade_procuracao', 'encarregado'].map((x) => [x, String(k[x] || '')])) });
    }
    // Segurança da própria conta: duas etapas (só a situação, nunca o segredo) e os aparelhos conectados.
    if (caminho === '/api/conta/seguranca') {
      const u = lerUsuarios(escritorio).find((x) => x.login === sessao.login);
      return responder(res, 200, { duas_etapas: situacaoDuasEtapas(u), codigos_senha: (u?.recuperacao_senha || []).length, aparelhos: acesso.sessoesDe(sessao.login, sessao.token) });
    }
    if (caminho === '/api/lixeira') {
      const r = await leitor.lixeira();
      return responder(res, 200, { itens: (r.itens || []).map((x) => ({ id: x.id, tipo: x.tipo, caso: x.caso, apelido: x.apelido || x.caso, lista: x.lista || '', rel: x.rel || '', por: x.por || '', em: x.em, motivo: x.motivo || '',
        resumo: x.tipo === 'item' ? resumoDoItem(x.lista, x.item || {}) : '' })),
        historico: (r.historico || []).map((h) => ({ em: h.em, por: h.por || '', acao: h.acao, alvo: h.alvo || '', motivo: h.motivo || '' })), pode_apagar: sessao.papel === 'advogada' });
    }
    if (caminho === '/api/caso') {
      const id = url.searchParams.get('id') || '';
      const [status, conferir, aOrganizar, arquivos] = await Promise.all([leitor.caso(id), leitor.documentos(id).catch(() => null), leitor.aOrganizar(id).catch(() => []), leitor.arquivos(id).catch(() => null)]);
      return responder(res, 200, modeloDoCaso(status, conferir, aOrganizar, arquivos, { papel: sessao.papel }));
    }
    // Leitura de um arquivo de trabalho do caso (aba Arquivos): só pelo adv caso ler, só a lista fechada.
    if (caminho === '/api/caso/arquivo') {
      const r = await leitor.lerArquivo(url.searchParams.get('caso') || '', url.searchParams.get('arquivo') || '');
      return responder(res, 200, modeloDoArquivo(r));
    }
    const enviarArquivoDoCaso = (pasta, baseRel, rel, { baixar = false } = {}) => {
      if (!rel.startsWith(`${baseRel}/`) || rel.includes('..') || rel.includes('\\') || rel.includes('\0')) {
        return erro(res, 400, 'arquivo', `Documento fora de ${baseRel}/ do caso.`);
      }
      let baseDocs;
      let alvoReal;
      try {
        baseDocs = realpathSync(join(pasta, baseRel));
        alvoReal = realpathSync(join(pasta, rel));
      } catch {
        return erro(res, 404, 'nao_encontrado', 'Documento não encontrado no caso.');
      }
      if (!alvoReal.startsWith(`${baseDocs}${sep}`) || !statSync(alvoReal).isFile()) {
        return erro(res, 403, 'arquivo', `Caminho fora da pasta ${baseRel}/ do caso.`);
      }
      const ext = extname(alvoReal).toLowerCase();
      const mimeSeguro = Object.hasOwn(DOCS_MIME, ext) ? DOCS_MIME[ext] : null;
      const anexo = baixar || !mimeSeguro;
      const nomeHeader = basename(alvoReal).replace(/["\r\n]/g, '_');
      const st = statSync(alvoReal);
      const pdfNoVisor = !anexo && mimeSeguro === 'application/pdf';
      res.writeHead(200, {
        ...CABECALHOS,
        ...(pdfNoVisor ? { 'Content-Security-Policy': CSP_PDF_NO_VISOR, 'X-Frame-Options': 'SAMEORIGIN' } : {}),
        'Content-Type': mimeSeguro || 'application/octet-stream',
        'Content-Length': st.size,
        'Cache-Control': 'private, no-store',
        'Content-Disposition': `${anexo ? 'attachment' : 'inline'}; filename="${nomeHeader}"`,
      });
      return new Promise((ok) => { const f = createReadStream(alvoReal); f.on('error', () => { res.destroy(); ok(); }); f.on('end', ok); f.pipe(res); });
    };
    // Abrir/baixar um documento da pasta documentos/ do caso (protegido contra travessia e symlink fora do caso).
    if (caminho === '/api/caso/documento') {
      const id = url.searchParams.get('caso') || '';
      const rel = String(url.searchParams.get('arquivo') || '');
      if (!rel.startsWith('documentos/') || rel.includes('..') || rel.includes('\\') || rel.includes('\0')) {
        return erro(res, 400, 'arquivo', 'Documento fora de documentos/ do caso.');
      }
      const pasta = await leitor.pastaDoCaso(id);
      return enviarArquivoDoCaso(pasta, 'documentos', rel, { baixar: url.searchParams.get('baixar') === '1' });
    }
    // Download direto do PDF assinado do contrato na linha da lista de Contratos (sem expor caminho no /api/painel).
    if (caminho === '/api/caso/contrato/pdf') {
      const id = url.searchParams.get('caso') || '';
      const pasta = await leitor.pastaDoCaso(id);
      let ass = [];
      try {
        const casoJson = JSON.parse(readFileSync(join(pasta, 'caso.json'), 'utf8'));
        ass = Array.isArray(casoJson?.contrato?.assinatura) ? casoJson.contrato.assinatura : [];
      } catch {
        return erro(res, 404, 'nao_encontrado', 'Dados do contrato não encontrados.');
      }
      const escolhido = ass.find((a) => a?.arquivo_assinado && /contrato/i.test(String(a.documento || '')))
        || ass.find((a) => Boolean(a?.arquivo_assinado));
      const rel = String(escolhido?.arquivo_assinado || '').replace(/\\/g, '/');
      if (!rel || !rel.toLowerCase().endsWith('.pdf')) {
        return erro(res, 404, 'nao_encontrado', 'PDF assinado ainda não foi baixado para este caso.');
      }
      const baseRel = rel.startsWith('documentos/') ? 'documentos' : rel.startsWith('adv/contratos/') ? 'adv/contratos' : '';
      if (!baseRel) return erro(res, 403, 'arquivo', 'PDF do contrato fora das pastas permitidas.');
      return enviarArquivoDoCaso(pasta, baseRel, rel, { baixar: true });
    }
    return erro(res, 404, 'nao_encontrado', 'Não encontrado.');
}
