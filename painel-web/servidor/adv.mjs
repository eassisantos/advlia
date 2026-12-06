// O servidor do painel lê tudo pelo `adv … --json` (o contrato já testado), nunca pelos arquivos do escritório.
// Lista fechada de leituras; argumentos montados aqui, sem shell; ids conferidos contra o que o próprio adv devolveu.
import { execFile } from 'node:child_process';
import { join, resolve, dirname, basename } from 'node:path';
import { fileURLToPath } from 'node:url';
import { ambienteMinimo } from '../../ferramentas/ganchos/abrir-painel-web.mjs';
import { contratadoComPadrao } from '../../ferramentas/lib/escritorio/contratacao.mjs';

const ADV = resolve(dirname(fileURLToPath(import.meta.url)), '..', '..', 'ferramentas', 'adv.mjs');
export const ID_CASO = /^[A-Za-z0-9][A-Za-z0-9._-]{0,100}$/;
export const ID_CONTATO = /^c-[0-9a-f]{12}$/;
export const ID_CAMPANHA = /^\d{4}-\d{2}-\d{2}-[a-z]+-\d{1,3}$/;
export const ARQUIVO_MIDIA = /^ADS\.\d{3}\.(IMG|VID)\.[A-Z]+\.(jpg|png|mp4|mov)$/;
const campanhaOk = (id) => { if (!ID_CAMPANHA.test(String(id))) throw Object.assign(new Error('campanha inválida'), { code: 'campanha_invalida', status: 400 }); return String(id); };

/**
 * Rodar o adv e ler o JSON. Recusa do adv (saída 2, ErroAdv) vira 409 com a primeira linha da mensagem, que é para a
 * pessoa ler (ex.: o arquivo mudou depois de mostrado); qualquer outra falha vira 502 sem a saída do adv.
 */
function rodar(args, { timeout = 20_000, entrada = null } = {}) {
  return new Promise((ok, falha) => {
    const filho = execFile(process.execPath, [ADV, ...args, '--json'], { timeout, maxBuffer: 32 * 1024 * 1024, env: { ...ambienteMinimo(), ADV_PAINEL_WEB_BACKEND: '1' }, windowsHide: true },
      (erro, saida, saidaErro) => {
        if (erro && erro.code === 2) {
          const msg = String(saidaErro || '').split('\n')[0].replace(/^adv:\s*/, '').slice(0, 300) || 'O adv recusou o pedido.';
          return falha(Object.assign(new Error(msg), { code: 'adv_recusou', status: 409 }));
        }
        if (erro) return falha(Object.assign(new Error(`adv ${args[0]} falhou`), { code: 'adv_falhou', status: 502 }));
        try { ok(JSON.parse(saida)); } catch { falha(Object.assign(new Error(`adv ${args[0]}: saída não é JSON`), { code: 'adv_saida', status: 502 })); }
      });
    // Segredo (chave colada no painel local) vai pela entrada padrão: nunca em argumento, que aparece no `ps`.
    if (entrada != null) filho.stdin.end(String(entrada)); else filho.stdin.end();
  });
}

/**
 * Leitor do escritório: `painel()` (cache de alguns segundos, um processo por vez), `caso(id)`, `documentos(id)` e
 * `conversa(id)`. Os ids só passam se estiverem no último painel lido (nada de caminho vindo da URL).
 */
export function criarLeitor(escritorio, { ttl = 4000, rodarAdv = rodar } = {}) {
  const esc = resolve(escritorio);
  let cache = null;
  let emVoo = null;
  const casosConhecidos = new Map();
  const contatosConhecidos = new Set();

  async function painel({ fresco = false } = {}) {
    if (!fresco && cache && Date.now() - cache.em < ttl) return cache.dados;
    if (emVoo) return emVoo;
    emVoo = rodarAdv(['painel', '--web', '--escritorio', esc]).then((d) => {
      casosConhecidos.clear();
      for (const c of [...(d.painel?.casos || []), ...(d.painel?.arquivados || [])]) if (ID_CASO.test(c.id)) casosConhecidos.set(c.id, join(esc, 'casos', c.id));
      contatosConhecidos.clear();
      for (const c of d.contatos || []) if (ID_CONTATO.test(c.id)) contatosConhecidos.add(c.id);
      cache = { em: Date.now(), dados: d };
      return d;
    }).finally(() => { emVoo = null; });
    return emVoo;
  }
  async function pastaDoCaso(id) {
    if (!ID_CASO.test(String(id))) throw Object.assign(new Error('caso inválido'), { code: 'caso_invalido', status: 400 });
    if (!casosConhecidos.has(id)) await painel({ fresco: true });
    const pasta = casosConhecidos.get(id);
    if (!pasta || basename(pasta) !== id) throw Object.assign(new Error('caso não encontrado'), { code: 'caso_nao_encontrado', status: 404 });
    return pasta;
  }
  return {
    escritorio: esc,
    painel,
    pastaDoCaso,
    /** Item de aprovação do último painel (id como "portao2:<caso>" ou "contrato:<caso>"). */
    async aprovacao(id) {
      const achar = (d) => (d.web?.aprovacoes || []).find((a) => a.id === id);
      let a = achar(await painel());
      if (!a) a = achar(await painel({ fresco: true }));
      if (!a) throw Object.assign(new Error('Esta aprovação não está mais pendente. A tela foi atualizada.'), { code: 'aprovacao_nao_encontrada', status: 404 });
      return a;
    },
    async contato(id) {
      if (!ID_CONTATO.test(String(id))) throw Object.assign(new Error('contato inválido'), { code: 'contato_invalido', status: 400 });
      if (!contatosConhecidos.has(id)) await painel({ fresco: true });
      if (!contatosConhecidos.has(id)) throw Object.assign(new Error('contato não encontrado'), { code: 'contato_nao_encontrado', status: 404 });
      return id;
    },
    /** Escrita: só pelos comandos montados em servidor/acoes.mjs. Depois dela, o próximo painel é lido de novo. */
    async escrever(args, opcoes) { try { return await rodarAdv(args, opcoes); } finally { cache = null; } },
    /** Grava uma chave: o valor só pela entrada padrão do adv (arquivo das chaves, 600). Devolve só nome e preenchida. */
    async gravarChave(nome, valor) { return rodarAdv(['chaves', '--definir', nome, '--escritorio', esc], { entrada: valor }); },
    /** Situação das chaves: por variável, só se está preenchida. */
    async chaves() { return rodarAdv(['chaves', '--situacao', '--escritorio', esc]); },
    /** O ditado está pronto neste computador (whisper.cpp e modelo)? Só confere, não grava. */
    async ditado() { return rodarAdv(['ditar', '--verificar']); },
    async caso(id) { return rodarAdv(['caso', 'status', '--caso', await pastaDoCaso(id)]); },
    /** Dados do escritório e de quem contrata (Lote B): só a rota da advogada chama; só lê. */
    async dadosDoEscritorio() { return rodarAdv(['whatsapp', 'config', '--escritorio', esc]); },
    /** Quem contrata como o pacote usa (contratado.*, e o que faltar vem de Quem assina): para a prévia do contrato. */
    async contratadoDoContrato() {
      const [cfg, p] = await Promise.all([rodarAdv(['whatsapp', 'config', '--escritorio', esc]), painel()]);
      const c = p.web?.config || {};
      return contratadoComPadrao(cfg.config?.contratado, { advogado: c.advogado, oabs: (c.oabs || []).map((o) => { const [numero, uf] = String(o).split('/'); return { numero, uf }; }) });
    },
    /** Lixeira do escritório e o histórico dele (Lote B): só lê. */
    async lixeira() { return { itens: await rodarAdv(['lixeira', '--escritorio', esc]), historico: await rodarAdv(['lixeira', 'historico', '--escritorio', esc, '--limite', '50']) }; },
    async documentos(id) { return rodarAdv(['documentos', 'conferir', '--caso', await pastaDoCaso(id)]); },
    /** Documentos de todos os casos (seção Documentos › Todos): inventário e a organizar, sem conteúdo. */
    /** Roteiros do atendimento (lote 5): ligados, critérios e conversas fora do perfil. Só a advogada vê (a rota confere). */
    async roteiros() { return rodarAdv(['whatsapp', 'roteiros', '--escritorio', esc]); },
    /** Propostas padrão por roteiro (texto, situação e quem aprovou). Só a advogada vê (a rota confere). */
    async propostasPadrao() { return rodarAdv(['whatsapp', 'proposta-padrao', '--escritorio', esc]); },
    async documentosTodos() { return rodarAdv(['documentos', 'todos', '--escritorio', esc], { timeout: 60_000 }); },
    /** Prévia de um modelo do plugin (texto e campos). Só nomes que o próprio adv lista. */
    async modelo(nome) {
      const lista = (await painel()).web?.modelos || [];
      if (!lista.includes(String(nome))) throw Object.assign(new Error('modelo não encontrado'), { code: 'modelo_nao_encontrado', status: 404 });
      return rodarAdv(['peca', 'modelos', '--ver', String(nome), '--escritorio', esc]);
    },
    /** O que falta (arquivos, etapas puladas, portão) para o caso ir até a etapa: só lê. */
    async exigencias(id, para) {
      if (!/^[a-z]+$/.test(String(para))) throw Object.assign(new Error('etapa inválida'), { code: 'etapa_invalida', status: 400 });
      return rodarAdv(['caso', 'exigencias', '--caso', await pastaDoCaso(id), '--para', String(para)]);
    },
    /** Arquivos de trabalho do caso (lista fechada do adv: .md/.json/.txt de adv/, adv/pecas/, adv/contratos/). */
    async arquivos(id) { return rodarAdv(['caso', 'arquivos', '--caso', await pastaDoCaso(id)]); },
    async lerArquivo(id, arquivo) {
      if (!/^adv\/(?:(?:pecas|contratos)\/)?[a-z0-9][a-z0-9._-]{0,79}\.(?:md|json|txt)$/i.test(String(arquivo)) || String(arquivo).includes('..')) {
        throw Object.assign(new Error('Arquivo fora do que o painel lê.'), { code: 'arquivo_invalido', status: 400 });
      }
      return rodarAdv(['caso', 'ler', '--caso', await pastaDoCaso(id), '--arquivo', String(arquivo)]);
    },
    async aOrganizar(id) { return rodarAdv(['documentos', 'listar', '--caso', await pastaDoCaso(id)]); },
    /** Marketing: campanhas do escritório (adv marketing). Ids e nomes de mídia só no formato que o adv gera. */
    async campanhas() { return rodarAdv(['marketing', 'listar', '--escritorio', esc]); },
    async opcoesMarketing() { return rodarAdv(['marketing', 'opcoes', '--escritorio', esc]); },
    async campanha(id) { return rodarAdv(['marketing', 'ver', campanhaOk(id), '--escritorio', esc]); },
    /** Equipe do EMA: o que entregou (lido e conferido pelo adv) e o pedido que vai ao agente. */
    /** Antes de gerar a imagem: preço, gasto do mês, teto e se dá (adv marketing gerar sem --confirmar). */
    async estimativaGeracao(id, anuncio) {
      if (!/^ADS\.\d{3}\.(IMG|VID)\.[A-Z]+$/.test(String(anuncio))) throw Object.assign(new Error('anúncio inválido'), { code: 'anuncio_invalido', status: 400 });
      return rodarAdv(['marketing', 'gerar', campanhaOk(id), '--anuncio', String(anuncio), '--escritorio', esc]);
    },
    async entregasEquipe(id) { return rodarAdv(['marketing', 'equipe', campanhaOk(id), '--escritorio', esc]); },
    async pedidoEquipe(id, tarefa, anuncio = '') {
      return rodarAdv(['marketing', 'equipe', campanhaOk(id), '--pedido', String(tarefa), ...(anuncio ? ['--anuncio', String(anuncio)] : []), '--escritorio', esc]);
    },
    /** Caminho da mídia de um anúncio, dado pelo adv (o arquivo tem de ser a mídia de um anúncio da campanha). */
    /** Papel timbrado do escritório (ficha sem a imagem) e o caminho da imagem, conferido dentro de modelos/.timbrado/. */
    async timbrado() { return rodarAdv(['peca', 'timbrado', '--escritorio', esc]); },
    async imagemTimbrado() {
      const m = await rodarAdv(['peca', 'timbrado', '--imagem', '--escritorio', esc]);
      if (dirname(resolve(m.caminho)) !== join(esc, 'modelos', '.timbrado') || !/^timbrado\.(png|jpg)$/.test(basename(m.caminho))) throw Object.assign(new Error('timbrado inválido'), { code: 'timbrado_invalido', status: 400 });
      return m;
    },
    async midia(id, arquivo) {
      if (!ARQUIVO_MIDIA.test(String(arquivo))) throw Object.assign(new Error('mídia inválida'), { code: 'midia_invalida', status: 400 });
      const m = await rodarAdv(['marketing', 'ver', campanhaOk(id), '--midia', String(arquivo), '--escritorio', esc]);
      const pasta = join(esc, 'marketing', 'escritorio', String(id), 'midias');
      if (dirname(resolve(m.caminho)) !== pasta || basename(m.caminho) !== arquivo) throw Object.assign(new Error('mídia fora da campanha'), { code: 'midia_invalida', status: 400 });
      return m;
    },
    async conversa(id) {
      if (!ID_CONTATO.test(String(id))) throw Object.assign(new Error('contato inválido'), { code: 'contato_invalido', status: 400 });
      if (!contatosConhecidos.has(id)) await painel({ fresco: true });
      if (!contatosConhecidos.has(id)) throw Object.assign(new Error('contato não encontrado'), { code: 'contato_nao_encontrado', status: 404 });
      return rodarAdv(['whatsapp', 'conversa', '--contato', id, '--escritorio', esc]);
    },
  };
}
