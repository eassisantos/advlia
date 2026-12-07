// Escritório de teste: monta numa pasta (temporária) os casos de que os testes precisam e nada mais.
// Os dados são inventados e não ficam gravados no plugin: quem chama cria a pasta e apaga no fim.
//   import { montarEscritorio } from '../dados/escritorio-de-teste.mjs'
//   node testes/dados/escritorio-de-teste.mjs <pasta>
import { mkdirSync, writeFileSync, realpathSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { criarCaso } from '../../ferramentas/lib/escritorio/caso.mjs';

/** Salários da Joana em faixas [primeira competência, valor, vínculo, última competência]. */
const FAIXAS = [["1994-07", 180, "seq1", "1994-12"], ["1995-01", 220, "seq1", "1995-04"], ["1995-06", 320, "seq2", "1995-12"], ["1996-01", 345.6, "seq2", "1996-12"], ["1997-01", 373.25, "seq2", "1997-12"], ["1998-01", 403.11, "seq2", "1998-12"], ["1999-01", 435.36, "seq2", "1999-12"], ["2000-01", 470.18, "seq2", "2000-12"], ["2001-01", 507.8, "seq2", "2001-12"], ["2002-01", 548.42, "seq2", "2002-12"], ["2003-01", 592.3, "seq2", "2003-12"], ["2004-01", 639.68, "seq2", "2004-12"], ["2005-01", 690.86, "seq2", "2005-12"], ["2006-01", 746.12, "seq2", "2006-12"], ["2007-01", 805.81, "seq2", "2007-12"], ["2008-01", 870.28, "seq2", "2008-12"], ["2009-01", 939.9, "seq2", "2009-12"], ["2010-01", 1015.09, "seq2", "2010-12"], ["2011-01", 1096.3, "seq2", "2011-12"], ["2012-01", 1184.01, "seq2", "2012-12"], ["2014-01", 1365, "seq3", "2014-12"], ["2015-01", 1433.25, "seq3", "2015-12"], ["2016-01", 1504.91, "seq3", "2016-12"], ["2017-01", 1580.16, "seq3", "2017-12"], ["2018-01", 1659.17, "seq3", "2018-12"], ["2019-01", 1742.12, "seq3", "2019-12"], ["2020-01", 1829.23, "seq3", "2020-12"], ["2021-01", 1920.69, "seq3", "2021-12"], ["2022-01", 2016.73, "seq3", "2022-12"], ["2023-01", 2117.56, "seq3", "2023-12"], ["2024-01", 2223.44, "seq3", "2024-12"], ["2025-01", 2334.61, "seq3", "2025-12"], ["2026-01", 2451.34, "seq3", "2026-10"]];

const mes = (c, n) => { const [a, m] = c.split('-').map(Number); const t = a * 12 + m - 1 + n; return `${String(Math.floor(t / 12)).padStart(4, '0')}-${String(t % 12 + 1).padStart(2, '0')}`; };
function salarios() {
  const out = [];
  for (const [ini, valor, vinculo, fim] of FAIXAS) for (let c = ini; c <= fim; c = mes(c, 1)) out.push({ competencia: c, valor, vinculo });
  return out;
}

export const CASOS = {
  joana: '2026-001-joana', dirce: '2026-002-bpc-dirce', antonio: '2026-003-rural-antonio', lia: '2026-004-maternidade-lia',
};

const ARQUIVOS = {
  [CASOS.joana]: { notas: ['contato', 'triagem', 'viabilidade', 'contratacao'], caso: {"id": "2026-001-joana", "apelido": "Joana (fictício)", "beneficio_alvo": "aposentadoria", "fase": "administrativa", "etapa": "documentos", "decisao_viabilidade": {"decisao": "aceitar", "data": "2026-11-21", "por": "Advogada responsável (fictício)", "motivo": "direito adquirido provável"}, "responsavel": "Advogada responsável (fictício)", "proxima_acao": {"descricao": "conferir PPP do Hospital Exemplo e fechar vinculos.json", "data": "2026-12-01", "responsavel": "Analista (fictício)"}, "cliente": {"nome": "Joana Exemplo (fictício)", "contato": "", "consentimento_lgpd": true, "nascimento": "1968-05-10", "canal_preferido": "whatsapp", "origem": "indicacao", "consentimento_em": "2026-11-20", "cidade_uf": "Cidade Exemplo/UF"}, "contrato": {"modelo": "contrato-honorarios", "honorarios_percentual": 30, "honorarios_outros": "", "assinado_em": "2026-11-24", "meio_assinatura": "gov.br"}, "processos": [], "prazos": [], "agenda": [], "documentos_pendentes": ["PPP do Hospital Exemplo (1988–1995)"], "etapas_puladas": [], "historico": [{"data": "2026-11-18", "de": "contato", "para": "triagem", "nota": ""}, {"data": "2026-11-20", "de": "triagem", "para": "viabilidade", "nota": ""}, {"data": "2026-11-21", "de": "viabilidade", "para": "contratacao", "nota": "advogada decidiu aceitar"}, {"data": "2026-11-24", "de": "contratacao", "para": "documentos", "nota": ""}], "criado_em": "2026-11-27", "atualizado_em": "2026-11-27"}, adv: { 'vinculos.json': { ...{"segurado": {"sexo": "F", "nascimento": "1968-05-10"}, "der": "2026-11-27", "fonte": "CNIS fictício para teste", "periodos": [{"id": "rural", "origem": "autodeclaração e notas do pai (fictício)", "tipo": "segurado_especial", "inicio": "1982-05-10", "fim": "1987-12-31", "situacao": "a_comprovar", "indicadores": []}, {"id": "seq1", "origem": "CNIS seq. 1 — Hospital Exemplo Ltda (fictício)", "tipo": "empregado", "inicio": "1988-02-01", "fim": "1995-04-28", "situacao": "reconhecido", "especial": 25, "indicadores": []}, {"id": "seq2", "origem": "CNIS seq. 2 — Comércio Fictício S.A.", "tipo": "empregado", "inicio": "1995-06-01", "fim": "2012-12-31", "situacao": "reconhecido", "indicadores": []}, {"id": "seq3", "origem": "CNIS seq. 3 — recolhimentos como contribuinte individual", "tipo": "contribuinte_individual", "inicio": "2014-01-01", "fim": "2026-10-31", "situacao": "reconhecido", "indicadores": []}]}, salarios: salarios() } } },
  [CASOS.dirce]: { novo: { beneficio: 'bpc_loas', apelido: 'Dirce (teste)' }, adv: { 'familia.json': {"referencia": "2026-11-27", "membros": [{"id": "m1", "parentesco": "requerente", "nascimento": "1960-03-02", "deficiencia": false, "rendas": []}, {"id": "m2", "parentesco": "conjuge", "nascimento": "1955-07-10", "rendas": [{"tipo": "beneficio_previdenciario", "valor": 1621, "fonte": "extrato de pagamento (fictício)"}]}, {"id": "m3", "parentesco": "filho", "estado_civil": "solteiro", "nascimento": "1995-01-20", "rendas": [{"tipo": "salario", "valor": 1800, "fonte": "CNIS (fictício)"}]}, {"id": "m4", "parentesco": "neto", "nascimento": "2015-05-05", "rendas": [{"tipo": "bolsa_familia", "valor": 600}]}], "despesas": [{"descricao": "fraldas geriátricas", "valor": 120, "comprovada": true}], "cadastro": {"cpf": true, "cadunico_atualizado_em": "2025-06-10", "biometria": true}} } },
  [CASOS.antonio]: { novo: { beneficio: 'aposentadoria_rural', apelido: 'Antônio (teste)' }, adv: { 'vinculos.json': {"segurado": {"sexo": "M", "nascimento": "1965-08-15"}, "der": "2026-11-27", "fonte": "autodeclaração e CNIS fictícios", "periodos": [{"id": "r1", "origem": "autodeclaração (fictício)", "tipo": "segurado_especial", "inicio": "1980-01-01", "fim": "1998-12-31", "situacao": "a_comprovar"}, {"id": "u1", "origem": "CNIS seq. 1 — Construtora Fictícia", "tipo": "empregado", "inicio": "1999-03-01", "fim": "2001-02-28", "situacao": "reconhecido"}, {"id": "r2", "origem": "autodeclaração ratificada (fictício)", "tipo": "segurado_especial", "inicio": "2001-06-01", "fim": "2026-11-27", "situacao": "a_comprovar"}], "salarios": []}, 'provas-rurais.json': {"documentos": [{"id": "d1", "descricao": "certidão de casamento — lavrador", "ano": 1988, "tipo": "certidao", "em_nome_de": "requerente"}, {"id": "d2", "descricao": "ITR do sítio", "ano": 2005, "tipo": "itr_ccir", "em_nome_de": "pai"}, {"id": "d3", "descricao": "notas de produtor", "ano": 2012, "tipo": "nota_produtor", "em_nome_de": "requerente"}, {"id": "d4", "descricao": "notas de produtor", "ano": 2019, "tipo": "nota_produtor", "em_nome_de": "requerente"}, {"id": "d5", "descricao": "ficha do posto de saúde — agricultor", "ano": 2024, "tipo": "saude", "em_nome_de": "requerente"}]} } },
  [CASOS.lia]: { novo: { beneficio: 'salario_maternidade', apelido: 'Lívia (teste)' }, adv: { 'vinculos.json': {"segurado": {"sexo": "F", "nascimento": "2003-04-01"}, "fonte": "CNIS fictício", "periodos": [{"id": "ci", "origem": "CNIS — contribuinte individual (fictício)", "tipo": "contribuinte_individual", "inicio": "2024-01-01", "fim": "2025-06-30", "situacao": "reconhecido"}], "salarios": [{"competencia": "2024-07", "valor": 2000}, {"competencia": "2024-08", "valor": 2000}, {"competencia": "2024-09", "valor": 2000}, {"competencia": "2024-10", "valor": 2000}, {"competencia": "2024-11", "valor": 2000}, {"competencia": "2024-12", "valor": 2000}, {"competencia": "2025-01", "valor": 2200}, {"competencia": "2025-02", "valor": 2200}, {"competencia": "2025-03", "valor": 2200}, {"competencia": "2025-04", "valor": 2200}, {"competencia": "2025-05", "valor": 2200}, {"competencia": "2025-06", "valor": 2200}]} } },
};

const ATENDIMENTO = {"escritorio": {"nome": "Escritório Exemplo (fictício)", "advogada": "a Dra. Maria Exemplo (fictícia)", "cidade_uf": "Cidade Exemplo/UF", "endereco": "Rua Fictícia, 100, Centro", "email": "", "horario_texto": "de segunda a sexta, das 8h às 18h", "link_privacidade": "", "consulta_texto": "", "beneficios": ["aposentadoria", "BPC/LOAS", "aposentadoria rural", "salário-maternidade", "auxílio por incapacidade", "pensão por morte"]}, "horario": {"dias": [1, 2, 3, 4, 5], "inicio": "08:00", "fim": "18:00"}, "consultas": {"dias": [1, 2, 3, 4, 5], "horarios": ["09:00", "10:30", "14:00", "15:30"], "modalidades": ["presencial", "video"], "antecedencia_dias": 1, "janela_dias": 10}, "modelo": {"id": "claude-sonnet-5-5", "esforco": "medium", "fallbacks": true}};

const gravar = (arq, obj) => { mkdirSync(join(arq, '..'), { recursive: true }); writeFileSync(arq, JSON.stringify(obj, null, 2) + '\n'); };

/** Monta o escritório de teste em `destino` e devolve o caminho. */
export function montarEscritorio(destino) {
  const esc = resolve(destino);
  for (const [id, a] of Object.entries(ARQUIVOS)) {
    const pasta = join(esc, 'casos', id);
    criarCaso(pasta, a.novo || {});
    if (a.caso) gravar(join(pasta, 'caso.json'), a.caso);
    for (const [f, obj] of Object.entries(a.adv)) gravar(join(pasta, 'adv', f), obj);
    for (const etapa of a.notas || []) writeFileSync(join(pasta, 'adv', `${etapa}.md`), `# ${etapa} (teste)\n\nNota gerada pelo escritório de teste.\n`);
  }
  gravar(join(esc, 'atendimento', 'config.json'), ATENDIMENTO);
  return esc;
}

// realpath: o plugin também é aberto por link (~/projetos → /mnt/dados/projetos).
if (process.argv[1] && realpathSync(resolve(process.argv[1])) === realpathSync(import.meta.filename)) {
  if (!process.argv[2]) { console.error('uso: node testes/dados/escritorio-de-teste.mjs <pasta>'); process.exit(1); }
  console.log(montarEscritorio(process.argv[2]));
}
