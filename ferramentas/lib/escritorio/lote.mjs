// Ações em lote, nos casos que a advogada marcou no painel (ou passou por --casos): as mesmas funções da ação em um
// caso só, aplicadas a cada um; a falha de um não para os outros. Devolve, por caso, ok e o que aconteceu. Nada aqui
// usa IA nem sai da máquina (o Google Agenda em lote é o `adv agenda google enviar --casos`).
import { existsSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { ErroAdv } from '../nucleo/erro.mjs';
import { iso, paraDia, paraIso } from '../nucleo/datas.mjs';
import { alterarCaso, anotar, lerCaso, listarCasos, mudarEtapa, ETAPAS, proximaAcao } from './caso.mjs';
import { conferirDocumentos } from './documentos.mjs';
import { resumoDoCaso, resumoEmMarkdown } from './resumo.mjs';

export const ACOES_LOTE = ['etapa', 'proxima', 'anotar', 'adiar', 'documentos', 'resumo'];

/** As pastas dos casos pedidos (id do caso ou pasta). Erro claro para o que não existe. */
export function pastasDosCasos(escritorio, ids) {
  const todos = listarCasos(escritorio);
  return ids.map((id) => {
    const p = existsSync(join(resolve(id), 'caso.json')) ? resolve(id) : todos.find((x) => x.split(/[\\/]/).pop() === id);
    if (!p) throw new ErroAdv(`Caso não encontrado no escritório: ${id}`);
    return p;
  });
}

/**
 * Executa `acao` em cada caso. Opções por ação: etapa { etapa, pularMotivo, nota }; proxima { descricao, data, responsavel };
 * anotar { texto, por }; adiar { dias }; documentos {}; resumo {}. Devolve [{ caso, ok, texto }].
 */
export function executarLote(escritorio, ids, acao, op = {}, { hoje } = {}) {
  if (!ACOES_LOTE.includes(acao)) throw new ErroAdv(`Ação de lote "${acao}" desconhecida`, { acoes: ACOES_LOTE });
  if (!ids.length) throw new ErroAdv('Nenhum caso marcado');
  if (acao === 'etapa' && !ETAPAS.includes(op.etapa)) throw new ErroAdv(`Etapa "${op.etapa}" desconhecida`, { etapas: ETAPAS });
  if (acao === 'proxima' && (!op.descricao || !op.data)) throw new ErroAdv('Informe a descrição e a data da próxima ação');
  if (acao === 'anotar' && !String(op.texto || '').trim()) throw new ErroAdv('Informe o texto da anotação');
  const pastas = pastasDosCasos(escritorio, ids);
  return pastas.map((pasta) => {
    const caso = pasta.split(/[\\/]/).pop();
    try {
      if (acao === 'etapa') {
        const c = mudarEtapa(pasta, op.etapa, op.nota || 'em lote', { pularMotivo: op.pularMotivo || '' });
        return { caso, ok: true, texto: `etapa agora: ${c.etapa}` };
      }
      if (acao === 'proxima') {
        const r = alterarCaso(pasta, (c) => { c.proxima_acao = proximaAcao(c.proxima_acao, { descricao: op.descricao, data: iso(op.data), responsavel: op.responsavel, tipo: op.tipo }, c.responsavel); return c.proxima_acao; });
        return { caso, ok: true, texto: `próxima ação: ${r.descricao} (${r.data})` };
      }
      if (acao === 'anotar') {
        anotar(pasta, { texto: op.texto, por: op.por || '', data: hoje });
        return { caso, ok: true, texto: 'anotado' };
      }
      if (acao === 'adiar') {
        const dias = Number(op.dias || 7);
        const r = alterarCaso(pasta, (c) => {
          if (!c.proxima_acao?.descricao) throw new ErroAdv('sem próxima ação para adiar');
          c.proxima_acao = { ...c.proxima_acao, data: paraIso(paraDia(c.proxima_acao.data || hoje) + dias) };
          return c.proxima_acao;
        });
        return { caso, ok: true, texto: `próxima ação adiada para ${r.data}` };
      }
      if (acao === 'documentos') {
        const r = conferirDocumentos(pasta, { hoje, gravar: true });
        return { caso, ok: true, texto: r.pedidos.length ? `falta: ${r.pedidos.join('; ')}` : 'documentos completos' };
      }
      const md = resumoEmMarkdown(resumoDoCaso(pasta, { hoje }));
      writeFileSync(join(pasta, 'adv', 'resumo.md'), md);
      return { caso, ok: true, texto: 'resumo gravado em adv/resumo.md' };
    } catch (e) {
      return { caso, ok: false, texto: e.message };
    }
  });
}
