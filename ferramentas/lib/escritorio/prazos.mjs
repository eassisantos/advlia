// Contagem de prazos processuais e administrativos. Estimativa: confira sempre no calendário do tribunal
// (feriados locais, portarias de suspensão, indisponibilidade do sistema). Ver referência `prazos`.
import { ErroAdv } from '../nucleo/erro.mjs';
import { paraDia, paraIso, iso, partes, diaDaSemana, pascoa, somarDias } from '../nucleo/datas.mjs';

/** Feriados nacionais fixos (Lei 662/49, Lei 6.802/80, Lei 14.759/2023 — 20/11 a partir de 2024). */
function feriadosNacionais(ano) {
  const fixos = ['01-01', '04-21', '05-01', '09-07', '10-12', '11-02', '11-15', '12-25'];
  if (ano >= 2024) fixos.push('11-20');
  const p = pascoa(ano);
  return [
    ...fixos.map((d) => ({ data: `${ano}-${d}`, nome: 'feriado nacional' })),
    { data: somarDias(p, -2), nome: 'Sexta-feira da Paixão' },
  ];
}

/** Feriados da Justiça Federal (Lei 5.010/66, art. 62), além dos nacionais. */
function feriadosJusticaFederal(ano) {
  const p = pascoa(ano);
  return [
    { data: somarDias(p, -48), nome: 'segunda de Carnaval' },
    { data: somarDias(p, -47), nome: 'terça de Carnaval' },
    { data: somarDias(p, -4), nome: 'quarta-feira santa' },
    { data: somarDias(p, -3), nome: 'quinta-feira santa' },
    // Corpus Christi não está na Lei 5.010; quando o tribunal suspender, informe como feriado extra.
    { data: `${ano}-08-11`, nome: 'Dia do Advogado / instalação dos cursos jurídicos' },
    { data: `${ano}-11-01`, nome: 'Todos os Santos' },
    { data: `${ano}-12-08`, nome: 'Dia da Justiça' },
  ];
}

/** Suspensão de prazos de 20/12 a 20/01 (CPC, art. 220). */
export function suspensaoFimDeAno(texto) {
  const { m, d } = partes(texto);
  return (m === 12 && d >= 20) || (m === 1 && d <= 20);
}

/**
 * Calendário de dias não úteis.
 * @param {{justica?:'federal'|'estadual'|'administrativo', feriadosExtras?:string[]}} opcoes
 */
export function criarCalendario({ justica = 'federal', feriadosExtras = [] } = {}) {
  const cache = new Map();
  const extras = new Set(feriadosExtras.map(iso));
  function doAno(ano) {
    if (!cache.has(ano)) {
      const lista = [...feriadosNacionais(ano), ...(justica === 'federal' ? feriadosJusticaFederal(ano) : [])];
      cache.set(ano, new Map(lista.map((f) => [f.data, f.nome])));
    }
    return cache.get(ano);
  }
  /** Motivo de o dia não ser útil, ou null. */
  function motivo(texto) {
    const dia = iso(texto);
    const s = diaDaSemana(dia);
    if (s === 0 || s === 6) return 'fim de semana';
    const f = doAno(partes(dia).a).get(dia);
    if (f) return f;
    if (extras.has(dia)) return 'feriado local informado';
    if (justica !== 'administrativo' && suspensaoFimDeAno(dia)) return 'suspensão de 20/12 a 20/01 (CPC, art. 220)';
    return null;
  }
  return { motivo, util: (t) => motivo(t) === null, justica };
}

/**
 * Conta um prazo.
 * - `uteis` (CPC, art. 219; JEF): exclui o dia do começo e inclui o do vencimento (art. 224), começa no primeiro dia
 *   útil seguinte à intimação e só conta dias úteis.
 * - `corridos` (processo administrativo, Lei 9.784/99, art. 66): conta dias corridos; vencimento em dia não útil
 *   passa para o próximo útil.
 * Publicação no DJEN: a intimação se considera feita no primeiro dia útil seguinte à disponibilização
 * (Lei 11.419, art. 4º §3º; Res. CNJ 455/2022); informe `disponibilizacao` para isso.
 * @param {{intimacao?:string, disponibilizacao?:string, dias:number, contagem?:'uteis'|'corridos', dobro?:boolean, calendario?:object}} p
 */
export function contarPrazo({ intimacao, disponibilizacao, dias, contagem = 'uteis', dobro = false, calendario = criarCalendario() }) {
  if (!(dias > 0)) throw new ErroAdv('Informe o número de dias do prazo');
  const passos = [];
  let inicioIntimacao;
  if (disponibilizacao) {
    let d = paraDia(disponibilizacao) + 1;
    while (!calendario.util(paraIso(d))) d++;
    inicioIntimacao = paraIso(d);
    passos.push(`disponibilizado em ${iso(disponibilizacao)}; publicação (intimação) em ${inicioIntimacao}`);
  } else if (intimacao) {
    inicioIntimacao = iso(intimacao);
    passos.push(`intimação em ${inicioIntimacao}`);
  } else throw new ErroAdv('Informe a data da intimação ou da disponibilização');

  const total = dobro ? dias * 2 : dias;
  if (dobro) passos.push(`prazo em dobro: ${dias} × 2 = ${total}`);
  let d = paraDia(inicioIntimacao);
  let contados = 0;
  const ignorados = [];
  if (contagem === 'uteis') {
    while (contados < total) {
      d++;
      const m = calendario.motivo(paraIso(d));
      if (m) { ignorados.push(`${paraIso(d)} (${m})`); continue; }
      contados++;
      if (contados === 1) passos.push(`1º dia: ${paraIso(d)}`);
    }
  } else {
    d += total;
    while (!calendario.util(paraIso(d))) {
      ignorados.push(`${paraIso(d)} (${calendario.motivo(paraIso(d))})`);
      d++;
    }
  }
  const vencimento = paraIso(d);
  passos.push(`vencimento: ${vencimento}`);
  return {
    vencimento,
    contagem,
    dias: total,
    justica: calendario.justica,
    passos,
    dias_nao_uteis_no_caminho: ignorados.filter((x) => !x.includes('fim de semana')),
    alerta: 'Estimativa. Confira feriados locais, portarias de suspensão e indisponibilidade do sistema no tribunal.',
  };
}

/** Prazos de uso comum, com fonte. Os dias aqui são a referência da equipe; o redator cita a lei, não esta tabela. */
export const PRAZOS_COMUNS = {
  recurso_crps: { dias: 30, contagem: 'corridos', justica: 'administrativo', fonte: 'Decreto 3.048/99, art. 305 §1º' },
  contrarrazoes_crps: { dias: 30, contagem: 'corridos', justica: 'administrativo', fonte: 'Decreto 3.048/99, art. 305 §2º' },
  cumprimento_exigencia_inss: { dias: 30, contagem: 'corridos', justica: 'administrativo', fonte: 'IN PRES/INSS 128/2022 — conferir a exigência' },
  recurso_inominado_jef: { dias: 10, contagem: 'uteis', justica: 'federal', fonte: 'Lei 9.099/95, art. 42, c/c Lei 10.259/01, art. 1º' },
  embargos_declaracao_jef: { dias: 5, contagem: 'uteis', justica: 'federal', fonte: 'Lei 9.099/95, art. 49' },
  apelacao: { dias: 15, contagem: 'uteis', justica: 'federal', fonte: 'CPC, art. 1.003 §5º' },
  embargos_declaracao: { dias: 5, contagem: 'uteis', justica: 'federal', fonte: 'CPC, art. 1.023' },
  replica: { dias: 15, contagem: 'uteis', justica: 'federal', fonte: 'CPC, arts. 350 e 351' },
  manifestacao_generica: { dias: 5, contagem: 'uteis', justica: 'federal', fonte: 'CPC, art. 218 §3º (sem prazo fixado)' },
};
