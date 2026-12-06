// adv peca
import { relative } from 'node:path';
import { ErroAdv } from '../lib/nucleo/erro.mjs';
import { listarModelos, criarPeca, verModelo } from '../lib/escritorio/pecas.mjs';
import { carregarConfig } from '../lib/fontes/apis.mjs';
import { gerarPacote, aprovarPacote } from '../lib/escritorio/contratacao.mjs';
import { lerConfigAtendimento } from '../lib/atendimento/config.mjs';
import { pastaCaso, json } from './_comum.mjs';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { lerTimbrado, imagemDoTimbrado, definirTimbrado, margensDoTimbrado, removerTimbrado } from '../lib/escritorio/timbrado.mjs';
import { catalogoDeModelos, catalogoDeCampos, salvarModelo, novoModelo, voltarAoOriginal, etiquetarModelo, arquivarModelo, versoesDoModelo } from '../lib/escritorio/modelos-escritorio.mjs';

const escritorioDe = (op) => { const e = op.escritorio || carregarConfig().escritorio; return e ? resolve(String(e)) : ''; };
const exigirEscritorio = (op) => { const e = escritorioDe(op); if (!e) throw new ErroAdv('Escritório não configurado: "adv config --escritorio <pasta>"'); return e; };

export default {
  nome: 'peca',
  uso: 'adv peca modelos [--ver <grupo>/<peça>] [--detalhe]\n' +
    'adv peca modelo salvar --modelo <grupo>/<nome> --por "<nome>"   (o texto vem pela entrada padrão)\n' +
    'adv peca modelo novo --nome "<nome>" [--grupo <grupo>] [--de <grupo>/<nome>] --por "<nome>"\n' +
    'adv peca modelo original|versoes --modelo <grupo>/<nome> [--por "<nome>"]\n' +
    'adv peca modelo etiquetas --modelo <grupo>/<nome> --etiquetas "a,b" --por "<nome>"\n' +
    'adv peca modelo arquivar --modelo <grupo>/<nome> [--restaurar] --por "<nome>"\n' +
    'adv peca timbrado [--definir <imagem PNG ou JPG> [--nome "<nome do arquivo>"] | --margens topo=40,direita=20,base=30,esquerda=25 [--posicao fundo|cabecalho|rodape] [--tamanho p|m|g] | --remover] [--por "<nome>"]\nadv peca contratacao --caso <pasta> [--judicial] [--data AAAA-MM-DD] | --aprovar --por <nome> [--hash <sha256 do pacote>] [--data AAAA-MM-DD]\nadv peca nova --caso <pasta> --modelo <benefício>/<peça> [--nome <peça>] [--data AAAA-MM-DD]',
  faz: 'Lista os modelos de peça ou cria uma peça no caso a partir do modelo, já com os campos do caso e das calculadoras preenchidos.',
  detalhes: 'contratacao: gera contrato, procuração do INSS, hipossuficiência e termo LGPD (e a procuração judicial com --judicial) com os dados do cliente e do escritório (atendimento/config.json › contratado) e o PACOTE-<data>.md; --aprovar registra a aprovação da advogada e só passa sem [lacuna]. Rode antes os comandos com --gravar (bpc, rural, maternidade, atrasados, qualidade, planejar) para os campos saírem preenchidos. Grava adv/pecas/<peça>-<data>.md (documentos/… em adv/contratos/); --data muda a data do nome e do fecho (padrão: hoje). Marcadores: modelos/pecas/LEIA-ME.md.',
  executar: ({ pos, op }) => {
    if ((pos[0] === 'modelos' || !pos[0]) && op.ver) {
      const v = verModelo(String(op.ver), { escritorio: escritorioDe(op) });
      return json(op, v, () => `${v.modelo}${v.origem !== 'plugin' ? ` (versão do escritório: ${v.origem})` : ''} (${v.campos.length} campo(s): ${v.campos.join(', ')})\n\n${v.texto}`);
    }
    if ((pos[0] === 'modelos' || !pos[0]) && op.detalhe) {
      const esc = escritorioDe(op);
      const r = { modelos: esc ? catalogoDeModelos(esc) : listarModelos().map((id) => ({ id, grupo: id.split('/')[0], origem: 'plugin', etiquetas: [], arquivado: false })), campos: catalogoDeCampos() };
      return json(op, r, () => r.modelos.map((m) => `${m.id}${m.origem !== 'plugin' ? ` [${m.origem}]` : ''}${m.arquivado ? ' [arquivado]' : ''}${m.etiquetas.length ? ` (${m.etiquetas.join(', ')})` : ''}`).join('\n'));
    }
    if (pos[0] === 'modelos' || !pos[0]) {
      const m = listarModelos(escritorioDe(op));
      return json(op, m, () => m.join('\n'));
    }
    // Modelos editáveis (decisão do dono, 03/12/2026): a versão do escritório vale no lugar da do plugin.
    if (pos[0] === 'modelo') {
      const esc = exigirEscritorio(op);
      const sub = pos[1];
      if (sub === 'salvar') {
        const texto = readFileSync(0, 'utf8');
        const r = salvarModelo(esc, String(op.modelo || ''), texto, { por: op.por });
        return json(op, r, () => (r.mudou ? `Modelo ${r.modelo} salvo no escritório (${r.campos.length} campo(s)).${r.desconhecidos.length ? ` Campos que o adv não conhece (vão virar [lacuna]): ${r.desconhecidos.join(', ')}.` : ''}` : 'Nada mudou.'));
      }
      if (sub === 'novo') { const r = novoModelo(esc, { grupo: op.grupo || undefined, nome: op.nome, de: op.de || '', por: op.por }); return json(op, r, () => `Modelo ${r.modelo} criado${r.de ? ` a partir de ${r.de}` : ' do zero'}. Edite: adv peca modelo salvar --modelo ${r.modelo}`); }
      if (sub === 'original') { const r = voltarAoOriginal(esc, String(op.modelo || ''), { por: op.por }); return json(op, r, () => `Modelo ${r.modelo} voltou ao original do plugin (a versão do escritório ficou em modelos/.versoes).`); }
      if (sub === 'etiquetas') { const r = etiquetarModelo(esc, String(op.modelo || ''), String(op.etiquetas === true ? '' : op.etiquetas || '').split(','), { por: op.por }); return json(op, r, () => `Etiquetas de ${r.modelo}: ${r.etiquetas.join(', ') || 'nenhuma'}`); }
      if (sub === 'arquivar') { const r = arquivarModelo(esc, String(op.modelo || ''), { por: op.por, restaurar: Boolean(op.restaurar) }); return json(op, r, () => `Modelo ${r.modelo} ${r.arquivado ? 'arquivado (restaure com --restaurar)' : 'restaurado'}.`); }
      if (sub === 'versoes') { const v = versoesDoModelo(esc, String(op.modelo || '')); return json(op, v, () => v.join('\n') || 'Sem versões anteriores.'); }
      throw new ErroAdv('Use: adv peca modelo salvar|novo|original|etiquetas|arquivar|versoes');
    }
    // Papel timbrado do escritório (pedido do dono, 06/12/2026): a imagem da folha A4 e as margens do texto.
    if (pos[0] === 'timbrado') {
      const esc = exigirEscritorio(op);
      const fala = (t) => (t.ativo ? `Papel timbrado: ${t.arquivo} (${t.largura} × ${t.altura} px) ${t.posicao === 'fundo' ? 'no fundo da página' : `no ${t.posicao === 'cabecalho' ? 'cabeçalho' : 'rodapé'}, tamanho ${t.tamanho}`}, margens em mm: topo ${t.margens.topo}, direita ${t.margens.direita}, base ${t.margens.base}, esquerda ${t.margens.esquerda}.` : 'O escritório não tem papel timbrado.');
      if (op.definir) { const r = definirTimbrado(esc, resolve(String(op.definir)), { por: op.por, nome: op.nome || '' }); return json(op, r, () => `${fala(r)}${r.aviso ? `\n${r.aviso}` : ''}`); }
      if (op.margens || op.posicao || op.tamanho) {
        const m = Object.fromEntries(String(op.margens || '').split(',').map((x) => x.split('=').map((y) => y.trim())).filter(([k, v]) => k && v !== undefined));
        const r = margensDoTimbrado(esc, m, { por: op.por, posicao: op.posicao ? String(op.posicao) : undefined, tamanho: op.tamanho ? String(op.tamanho) : undefined }); return json(op, r, () => fala(r));
      }
      if (op.imagem) { const r = imagemDoTimbrado(esc); return json(op, r, () => r.caminho); }
      if (op.remover) { const r = removerTimbrado(esc, { por: op.por }); return json(op, r, () => `Timbrado tirado${r.anterior ? ` (a imagem ficou em ${r.anterior})` : ''}.`); }
      const r = lerTimbrado(esc); return json(op, r, () => fala(r));
    }
    if (pos[0] === 'contratacao') {
      const pasta = pastaCaso(op);
      const data = op.data ? String(op.data) : undefined;
      if (op.aprovar) {
        const r = aprovarPacote(pasta, { por: op.por, hash: op.hash, ...(data ? { data } : {}) });
        return json(op, r, () => `Pacote aprovado por ${r.aprovado_por} em ${r.data}: ${r.documentos.length} documento(s), SHA-256 ${r.pacote}. Próximo passo: assinatura (o ADV não assina).`);
      }
      const esc = op.escritorio || carregarConfig().escritorio;
      const atendimento = esc ? lerConfigAtendimento(String(esc), { exigir: false }) : {};
      const r = gerarPacote(pasta, { config: carregarConfig(), atendimento, judicial: Boolean(op.judicial), ...(data ? { data } : {}) });
      return json(op, r, () => [
        `Pacote gerado: ${r.pacote}`,
        ...r.documentos.map((d) => `- ${d.arquivo}: ${d.lacunas.length ? `${d.lacunas.length} lacuna(s) em aberto` : 'sem lacunas'}`),
        ...(r.faltaCliente.length ? [`Falta do cliente: ${r.faltaCliente.join(', ')}`] : []),
        'A advogada resolve as lacunas (decisões) e aprova com --aprovar --por "<nome>".',
      ].join('\n'));
    }
    if (pos[0] !== 'nova') throw new ErroAdv('Use: adv peca modelos | adv peca modelo … | adv peca contratacao | adv peca nova --caso <pasta> --modelo <benefício>/<peça>');
    if (!op.modelo) throw new ErroAdv('Informe --modelo (adv peca modelos lista os disponíveis)');
    const pasta = pastaCaso(op);
    const r = criarPeca(pasta, String(op.modelo), { config: carregarConfig(), nome: op.nome, ...(op.data ? { data: String(op.data) } : {}) });
    return json(op, r, () => [
      `Peça criada: ${relative(pasta, r.destino)} (${r.preenchidos.length} campo(s) preenchido(s)).`,
      ...(r.lacunas.length ? [`Sem dado (viraram [lacuna]): ${r.lacunas.join(', ')}`] : []),
      ...Object.entries(r.pendentes).map(([k, n]) => `A resolver pelo Redator: ${n} ${k}`),
      'O adv verificar reprova a peça enquanto houver marcador pendente.',
    ].join('\n'));
  },
};
