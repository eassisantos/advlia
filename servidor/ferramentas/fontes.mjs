// Ferramentas MCP de fontes públicas (DataJud, DJEN, Banco Central) e do escritório (prazo, painel, planejar).
import { resolve, join } from 'node:path';
import { existsSync } from 'node:fs';
import { datajudProcesso, djenComunicacoes, carregarConfig, lerOab, lerInpc, atualizarInpc } from '../../ferramentas/lib/fontes/apis.mjs';
import { contarPrazo, criarCalendario, PRAZOS_COMUNS } from '../../ferramentas/lib/escritorio/prazos.mjs';
import { lerNumeroCnj } from '../../ferramentas/lib/nucleo/cnj.mjs';
import { montarPainel, listarCasos, lerCaso, lerJson } from '../../ferramentas/lib/escritorio/caso.mjs';
import { planejar } from '../../ferramentas/lib/calculo/regras.mjs';
import { ErroAdv } from '../../ferramentas/lib/nucleo/erro.mjs';

const LEITURA = { readOnlyHint: true, openWorldHint: true };
const LOCAL = { readOnlyHint: true, openWorldHint: false };
const data = { type: 'string', description: 'AAAA-MM-DD' };

export function ferramentasDeFontes() {
  return [
    {
      name: 'adv_processo',
      description: 'Capa e movimentos de um processo judicial no DataJud (CNJ). Não traz partes nem advogados e pode ter semanas de atraso; para intimações use adv_intimacoes.',
      inputSchema: { type: 'object', properties: { numero: { type: 'string', description: 'Número CNJ (com ou sem máscara)' }, tribunal: { type: 'string', description: 'Alias (trf1…trf6, tjsp…). Opcional: sai do número.' }, movimentos: { type: 'number', description: 'Máximo de movimentos (padrão 30)' } }, required: ['numero'] },
      annotations: LEITURA,
      executar: (a) => datajudProcesso(a.numero, { tribunal: a.tribunal, maxMovimentos: a.movimentos || 30 }),
    },
    {
      name: 'adv_intimacoes',
      description: 'Comunicações publicadas no DJEN (Diário de Justiça Eletrônico Nacional) por OAB, processo ou tribunal, num intervalo de datas. Sem OAB nem processo, usa as OAB configuradas. Cada item traz a data de intimação presumida (1º dia útil após a disponibilização) e o caso do escritório ligado ao processo, se houver.',
      inputSchema: { type: 'object', properties: { oab: { type: 'string', description: '123456/SP' }, processo: { type: 'string' }, tribunal: { type: 'string', description: 'Sigla, ex.: TRF1' }, inicio: data, fim: data, texto_completo: { type: 'boolean', description: 'Devolver o inteiro teor (padrão: 600 caracteres)' } } },
      annotations: LEITURA,
      executar: async (a) => {
        const cfg = carregarConfig();
        const hoje = new Date().toISOString().slice(0, 10);
        const inicio = a.inicio || new Date(Date.now() - 3 * 86400000).toISOString().slice(0, 10);
        const fim = a.fim || hoje;
        const oabs = a.oab ? [lerOab(a.oab)] : a.processo || a.tribunal ? [null] : cfg.oabs;
        if (!oabs.length) throw new ErroAdv('Nenhuma OAB configurada: rode "adv config --oab 123456/SP" ou passe oab');
        const itens = [];
        for (const oab of oabs) itens.push(...(await djenComunicacoes({ oab, numeroProcesso: a.processo, siglaTribunal: a.tribunal, inicio, fim })));
        const unicos = [...new Map(itens.map((c) => [c.id, c])).values()];
        const cal = criarCalendario({ justica: cfg.justica, feriadosExtras: cfg.feriadosExtras });
        const porProcesso = new Map();
        if (cfg.escritorio && existsSync(cfg.escritorio)) {
          for (const p of listarCasos(cfg.escritorio)) for (const proc of lerCaso(p).processos || []) {
            try { porProcesso.set(lerNumeroCnj(proc.numero).numero, p); } catch { /* administrativo */ }
          }
        }
        return {
          inicio, fim, total: unicos.length,
          itens: unicos.map((c) => {
            let num = null;
            try { num = lerNumeroCnj(c.processo).numero; } catch { /* sem número */ }
            return {
              ...c,
              texto: a.texto_completo ? c.texto : c.texto.slice(0, 600),
              intimacao_presumida: contarPrazo({ disponibilizacao: c.disponibilizacao, dias: 1, calendario: cal }).passos[0].split('intimação) em ')[1],
              caso: num ? porProcesso.get(num) || null : null,
            };
          }),
        };
      },
    },
    {
      name: 'adv_prazo',
      description: `Conta um prazo processual ou administrativo (dias úteis com feriados nacionais, da Justiça Federal e suspensão de 20/12 a 20/01; ou corridos). Tipos comuns: ${Object.keys(PRAZOS_COMUNS).join(', ')}. Resultado é estimativa: confira o calendário do tribunal.`,
      inputSchema: { type: 'object', properties: { intimacao: data, disponibilizacao: { ...data, description: 'Data de disponibilização no DJEN (a intimação é o 1º dia útil seguinte)' }, dias: { type: 'number' }, tipo: { type: 'string', enum: Object.keys(PRAZOS_COMUNS) }, contagem: { type: 'string', enum: ['uteis', 'corridos'] }, justica: { type: 'string', enum: ['federal', 'estadual', 'administrativo'] }, dobro: { type: 'boolean' } } },
      annotations: LOCAL,
      executar: async (a) => {
        const cfg = carregarConfig();
        const comum = a.tipo ? PRAZOS_COMUNS[a.tipo] : null;
        const r = contarPrazo({
          intimacao: a.intimacao, disponibilizacao: a.disponibilizacao, dias: a.dias || comum?.dias,
          contagem: a.contagem || comum?.contagem || 'uteis', dobro: Boolean(a.dobro),
          calendario: criarCalendario({ justica: a.justica || comum?.justica || cfg.justica, feriadosExtras: cfg.feriadosExtras }),
        });
        return { ...r, fonte: comum?.fonte || null };
      },
    },
    {
      name: 'adv_numero_cnj',
      description: 'Valida um número de processo CNJ (dígito verificador) e diz o segmento e o tribunal.',
      inputSchema: { type: 'object', properties: { numero: { type: 'string' } }, required: ['numero'] },
      annotations: LOCAL,
      executar: async (a) => lerNumeroCnj(a.numero),
    },
    {
      name: 'adv_planejar',
      description: 'Planejamento de aposentadoria de um caso (todas as regras da EC 103 e direito adquirido, com data provável), a partir de <caso>/adv/vinculos.json.',
      inputSchema: { type: 'object', properties: { caso: { type: 'string', description: 'Pasta do caso' }, der: data, cenario: { type: 'string', enum: ['reconhecido', 'pretendido'] }, projetar: { type: 'boolean' } }, required: ['caso'] },
      annotations: LOCAL,
      executar: async (a) => {
        const arq = join(resolve(a.caso), 'adv', 'vinculos.json');
        if (!existsSync(arq)) throw new ErroAdv(`Falta ${arq}`);
        return planejar(lerJson(arq), { der: a.der, cenario: a.cenario || 'reconhecido', projetar: a.projetar !== false });
      },
    },
    {
      name: 'adv_painel',
      description: 'Painel do escritório: casos por etapa, prazos dos próximos dias e vencidos, pendências de cada caso.',
      inputSchema: { type: 'object', properties: { escritorio: { type: 'string', description: 'Pasta do escritório (padrão: a configurada)' }, janela: { type: 'number', description: 'Dias à frente (padrão 15)' } } },
      annotations: LOCAL,
      executar: async (a) => {
        const pasta = a.escritorio || carregarConfig().escritorio;
        if (!pasta) throw new ErroAdv('Escritório não configurado: "adv config --escritorio <pasta>"');
        return montarPainel(resolve(pasta), { janelaDias: a.janela || 15 });
      },
    },
    {
      name: 'adv_inpc',
      description: 'Situação do INPC mensal em cache (usado na correção dos salários). atualizar=true baixa de novo do Banco Central.',
      inputSchema: { type: 'object', properties: { atualizar: { type: 'boolean' } } },
      annotations: { readOnlyHint: false, openWorldHint: true, idempotentHint: true },
      executar: async (a) => {
        const r = a.atualizar ? await atualizarInpc() : lerInpc();
        return { atualizado_em: r.atualizado_em, primeiro: r.primeiro || null, ultimo: r.ultimo };
      },
    },
  ];
}
