// adv documentos — organiza os documentos do caso nas subpastas por tipo, com nome padrão e inventário.
// O agente Organizador documental classifica (adv/classificacao-documentos.json); aqui só a parte mecânica (mover, nomear,
// duplicados, validade, checklist). Nada é apagado.
import { join, resolve } from 'node:path';
import { existsSync } from 'node:fs';
import { ErroAdv } from '../lib/nucleo/erro.mjs';
import { hojeLocal } from '../lib/nucleo/datas.mjs';
import { lerJson } from '../lib/escritorio/caso.mjs';
import { listarParaOrganizar, organizarDocumentos, conferirDocumentos, receberDocumento, documentosDoEscritorio, PASTAS_DOCUMENTOS } from '../lib/escritorio/documentos.mjs';
import { listarCasos, lerCaso } from '../lib/escritorio/caso.mjs';
import { carregarConfig } from '../lib/fontes/apis.mjs';
import { pastaCaso, json } from './_comum.mjs';
import { renomearDocumento, moverDocumento } from '../lib/escritorio/edicao.mjs';
import { documentoParaLixeira } from '../lib/escritorio/lixeira.mjs';

const br = (d) => (d ? d.split('-').reverse().join('/') : '');

export default {
  nome: 'documentos',
  uso: 'adv documentos listar --caso <pasta>\n' +
    'adv documentos todos [--escritorio <pasta>]   (os documentos de todos os casos, sem conteúdo)\n' +
    'adv documentos organizar --caso <pasta> [--classificacao adv/classificacao-documentos.json] [--seco]\n' +
    'adv documentos conferir --caso <pasta> [--gravar]\n' +
    'adv documentos receber --caso <pasta> --arquivo <arquivo> [--nome "nome.pdf"] [--por "Nome"]\n' +
    'adv documentos renomear --caso <pasta> --arquivo documentos/<…> --nome "novo nome" --por "Nome"\n' +
    'adv documentos mover --caso <pasta> --arquivo documentos/<…> --para <id do outro caso> --por "Nome"\n' +
    'adv documentos excluir --caso <pasta> --arquivo documentos/<…> --por "Nome" [--motivo "..."]   (vai para a lixeira)',
  faz: 'Organiza os documentos do caso: subpastas por tipo, nome padrão (data_tipo_titular_detalhe), inventário, duplicados, validade e o que falta pelo benefício.',
  detalhes: `Subpastas: ${Object.values(PASTAS_DOCUMENTOS).join(', ')}. listar: o que ainda não foi organizado (para o Organizador documental). organizar: move conforme a classificação do agente (--seco só mostra). conferir: checklist do benefício, vencidos e ilegíveis; --gravar atualiza os documentos pendentes. receber: copia um arquivo para 00-recebidos/ (sem sobrescrever) e anota no caso. Regras: referência documentos.`,
  executar: ({ pos, op }) => {
    if (pos[0] === 'todos') {
      const esc = resolve(String(op.escritorio || carregarConfig().escritorio || ''));
      if (!existsSync(join(esc, 'casos'))) throw new ErroAdv('Escritório não configurado: "adv config --escritorio <pasta>"');
      const casos = listarCasos(esc).map((p) => { let k = {}; try { k = lerCaso(p); } catch { /* caso com erro */ } return { id: k.id || p.split(/[\\/]/).pop(), pasta: p, apelido: k.apelido }; });
      const l = documentosDoEscritorio(casos, { hoje: op.data || hojeLocal() });
      return json(op, l, () => l.map((d) => `${d.caso}\t${d.nome}\t${d.arquivo}`).join('\n') || 'Nenhum documento.');
    }
    const pasta = pastaCaso(op);
    const hoje = op.data || hojeLocal();
    // Lote B: renomear, mover de caso e excluir (para a lixeira), com o histórico do caso.
    if (pos[0] === 'renomear') { const r = renomearDocumento(pasta, String(op.arquivo || ''), { nome: op.nome, por: op.por }); return json(op, r, () => `Renomeado: ${r.de} → ${r.para}`); }
    if (pos[0] === 'mover') { const r = moverDocumento(pasta, String(op.arquivo || ''), { paraCaso: op.para, por: op.por }); return json(op, r, () => `Movido para o caso ${r.caso}: ${r.para} (o organizador classifica de novo)`); }
    if (pos[0] === 'excluir') { const r = documentoParaLixeira(pasta, String(op.arquivo || ''), { por: op.por, motivo: op.motivo || '' }); return json(op, r, () => `Na lixeira (${r.id}): ${r.rel}. Restaurar: adv lixeira restaurar --id ${r.id}`); }
    if (pos[0] === 'listar') {
      const l = listarParaOrganizar(pasta);
      return json(op, l, () => (l.length ? [`${l.length} arquivo(s) a organizar em documentos/:`, ...l.map((x) => `- ${x.arquivo}${x.duplicado_de ? ` (igual a ${x.duplicado_de})` : ''}`)].join('\n') : 'Nada a organizar: tudo está nas subpastas.'));
    }
    if (pos[0] === 'organizar') {
      const arq = op.classificacao ? String(op.classificacao) : join(pasta, 'adv', 'classificacao-documentos.json');
      if (!existsSync(arq)) throw new ErroAdv(`Falta a classificação: ${arq} (o Organizador documental grava)`);
      const c = lerJson(arq);
      const r = organizarDocumentos(pasta, Array.isArray(c) ? c : c.arquivos || [], { hoje, seco: Boolean(op.seco) });
      return json(op, r, () => [
        `${r.seco ? 'Plano (nada movido)' : 'Organizado'}:`,
        ...r.plano.map((p) => `- ${p.acao.toUpperCase()}: ${p.arquivo}${p.destino ? ` → ${p.destino}` : ''}${p.motivo ? ` (${p.motivo})` : ''}`),
        ...(r.faltam_classificar.length ? [`Sem classificação (ficaram onde estavam): ${r.faltam_classificar.join(', ')}`] : []),
      ].join('\n'));
    }
    if (pos[0] === 'conferir') {
      const r = conferirDocumentos(pasta, { hoje, gravar: Boolean(op.gravar) });
      return json(op, r, () => [
        `${r.caso} (${r.beneficio}): ${r.documentos} documento(s) no inventário.`,
        r.faltam.length ? `Faltam: ${r.faltam.join('; ')}` : 'Checklist do benefício completo.',
        ...r.vencidos.map((v) => `Vencido: ${v.nome} de ${br(v.data)} (${v.idade} dias; limite ${v.limite})`),
        ...r.ilegiveis.map((i) => `Ilegível, pedir de novo: ${i.nome}`),
        ...(r.a_conferir.length ? [`A conferir pela equipe: ${r.a_conferir.join(', ')}`] : []),
        r.gravado ? 'Pendências do caso atualizadas.' : (r.pedidos.length ? 'Para gravar nas pendências do caso: --gravar' : ''),
      ].filter(Boolean).join('\n'));
    }
    if (pos[0] === 'receber') {
      if (!op.arquivo) throw new ErroAdv('Falta --arquivo <arquivo>');
      const r = receberDocumento(pasta, resolve(String(op.arquivo)), { nome: op.nome ? String(op.nome) : undefined, por: op.por ? String(op.por) : '', hoje });
      return json(op, r, () => `Recebido em documentos/${r.arquivo}${r.duplicado_de ? ` (igual a ${r.duplicado_de})` : ''}.`);
    }
    throw new ErroAdv('Use: adv documentos listar|organizar|conferir|receber --caso <pasta>');
  },
};
