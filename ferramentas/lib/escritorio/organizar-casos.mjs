// ORGANIZAR CASOS: arruma o escritório sem IA e sem apagar nada (só move; pasta vazia que sobra é removida).
// 00-entrada/ é a área de despejo: tudo o que chega sem dono vai para lá, e o ADV organiza ao ligar.
// 1) Pasta de caso do ADV (tem caso.json): arquivo solto na raiz do caso vai para documentos/00-recebidos/.
// 2) Pasta de cliente ("Joana Silva - BPC"), em 00-entrada/ ou em casos/: vira caso do ADV com a pasta padrão
//    (AAAA-NNN-nome-sobrenome-beneficio) e os arquivos em documentos/00-recebidos/ (mesma regra do SINCRONIZAR).
//    Caso do ADV inteiro deixado em 00-entrada/ vai para casos/. Sem benefício no nome: fica e vai para "a revisar".
// 3) Arquivo solto direto em casos/ vai para 00-entrada/; arquivo solto em 00-entrada/ fica lá e entra em "a revisar".
// 4) RESUMO.md na raiz de cada caso ativo (o mesmo do adv caso resumo): a primeira coisa a abrir na pasta.
// 5) Pastas de caso com nome fora do padrão são listadas, nunca renomeadas (o nome é o id do caso no WhatsApp,
//    na agenda e no histórico).
// Depois diz, caso a caso, quantos arquivos esperam o Organizador documental (a classificação é do agente, com IA).
// Com `seco`, só devolve o plano. Grava o relatório em relatorios/organizacao-AAAA-MM-DD.md.
import { existsSync, mkdirSync, readdirSync, readFileSync, renameSync, rmdirSync, writeFileSync, appendFileSync } from 'node:fs';
import { basename, join, relative, resolve, sep } from 'node:path';
import { ErroAdv } from '../nucleo/erro.mjs';
import { anotar, lerCaso } from './caso.mjs';
import { importarAchado, lerNomeDaPasta } from './sincronizar.mjs';
import { listarParaOrganizar } from './documentos.mjs';
import { resumoDoCaso, resumoEmMarkdown } from './resumo.mjs';
import { hojeLocal } from '../nucleo/datas.mjs';
/** Caminho relativo sempre com "/" (no Windows o relative() usa "\\"; o que é guardado e comparado fica igual). */
const relPosix = (de, para) => relative(de, para).split(sep).join('/');

export const PASTA_ENTRADA = '00-entrada';
/** Padrão do nome da pasta de um caso: AAAA-NNN-… (ano, número sequencial, cliente e benefício). */
export const NOME_PADRAO = /^\d{4}-\d{3}-[a-z0-9]+(-[a-z0-9]+)*$/;
/** Arquivos da raiz de um caso que são do ADV (não são documentos do cliente). */
const DO_CASO = new Set(['caso.json', 'LEIA-ME.md', 'README.md', 'RESUMO.md', 'historico.jsonl']);
const ignorar = (n) => n.startsWith('.') || n === 'Thumbs.db' || n === 'desktop.ini' || n === 'LEIA-ME.md';
const LEIA_ENTRADA = `# 00-entrada

Solte aqui tudo o que chegar sem dono: scans, downloads, arquivos do WhatsApp, pastas de cliente.

- Pasta de cliente com o benefício no nome (ex.: "Joana Silva - BPC") vira caso ao ligar o ADV, com os arquivos em
  documentos/00-recebidos/.
- Pasta de caso do ADV (com caso.json) vai inteira para casos/.
- Arquivo solto fica aqui e aparece em "a revisar": diga de quem é e o ADV leva para o caso.

Nada é apagado: o ADV só move. Relatório em relatorios/organizacao-AAAA-MM-DD.md.
`;

function itens(p) { try { return readdirSync(p, { withFileTypes: true }); } catch { return []; } }

/** Nome livre no destino: nunca sobrescreve ("x.pdf" → "x-2.pdf"). */
function livre(destino, nome) {
  let n = nome;
  for (let k = 2; existsSync(join(destino, n)); k++) n = nome.replace(/(\.[^.]+)?$/, `-${k}$1`);
  return n;
}

/** Remove as pastas vazias que sobraram (de baixo para cima); nunca toca em pasta com arquivo. */
function limparVazias(p) {
  for (const x of itens(p)) if (x.isDirectory()) limparVazias(join(p, x.name));
  try { if (!readdirSync(p).length) rmdirSync(p); } catch { /* não vazia ou sem permissão: fica */ }
}

const temArquivo = (d, n = 0) => itens(d).some((f) => (f.isFile() && !ignorar(f.name)) || (f.isDirectory() && n < 3 && temArquivo(join(d, f.name), n + 1)));

export function organizarCasos(escritorio, { seco = false, hoje } = {}) {
  const esc = resolve(escritorio || '');
  const raiz = join(esc, 'casos');
  if (!escritorio || !existsSync(raiz)) throw new ErroAdv(`Não parece a pasta do escritório (sem casos/): ${esc}`);
  const entrada = join(esc, PASTA_ENTRADA);
  const r = { escritorio: esc, seco, movidos: [], casos_criados: [], a_revisar: [], a_classificar: [], fora_do_padrao: [], resumos: 0, erros: [] };
  if (!seco && !existsSync(entrada)) { mkdirSync(entrada, { recursive: true }); writeFileSync(join(entrada, 'LEIA-ME.md'), LEIA_ENTRADA); }

  /** Pasta de cliente (ou caso do ADV) encontrada em `p`: vira caso; devolve false se não deu para saber de quem é. */
  const tornarCaso = (p, nome) => {
    if (existsSync(join(p, 'caso.json'))) {
      if (seco) { r.casos_criados.push({ de: relPosix(esc, p), nome, beneficio: 'caso do ADV' }); return true; }
      try {
        const novo = importarAchado(esc, { tipo: 'caso_adv', pasta: p }, { hoje });
        r.casos_criados.push({ de: relPosix(esc, p), caso: basename(novo.pasta), nome, beneficio: 'caso do ADV', arquivos: 0 });
      } catch (e) { r.erros.push(`${nome}: ${e.message}`); }
      return true;
    }
    const leitura = lerNomeDaPasta(nome);
    if (!leitura) return false;
    if (seco) { r.casos_criados.push({ de: relPosix(esc, p), nome: leitura.nome, beneficio: leitura.beneficio }); return true; }
    try {
      const novo = importarAchado(esc, { tipo: 'pasta_cliente', pasta: p, ...leitura }, { hoje });
      limparVazias(p);
      r.casos_criados.push({ de: relPosix(esc, p), caso: basename(novo.pasta), nome: leitura.nome, beneficio: leitura.beneficio, arquivos: novo.movidos.length });
    } catch (e) { r.erros.push(`${nome}: ${e.message}`); }
    return true;
  };

  // 00-entrada/: pastas viram caso; arquivo solto fica e vai para "a revisar".
  for (const x of itens(entrada)) {
    if (ignorar(x.name)) continue;
    const p = join(entrada, x.name);
    if (x.isFile()) { r.a_revisar.push({ pasta: relPosix(esc, p), motivo: 'arquivo sem dono: diga de quem é' }); continue; }
    if (!x.isDirectory()) continue;
    if (!temArquivo(p)) { if (!seco) limparVazias(p); continue; }
    if (!tornarCaso(p, x.name)) r.a_revisar.push({ pasta: relPosix(esc, p), motivo: 'pasta sem benefício no nome (ex.: "Joana Silva - BPC")' });
  }

  // casos/
  for (const x of itens(raiz)) {
    if (ignorar(x.name)) continue;
    const p = join(raiz, x.name);
    if (x.isFile()) {
      const nome = livre(entrada, x.name);
      if (!seco) {
        try { mkdirSync(entrada, { recursive: true }); renameSync(p, join(entrada, nome)); }
        catch (e) { r.erros.push(`${relPosix(esc, p)}: não movi (${e.code || e.message})`); continue; }
      }
      r.movidos.push({ de: relPosix(esc, p), para: relPosix(esc, join(entrada, nome)), motivo: 'arquivo solto em casos/ (sem caso)' });
      continue;
    }
    if (!x.isDirectory()) continue;
    if (existsSync(join(p, 'caso.json'))) {
      if (!NOME_PADRAO.test(x.name)) r.fora_do_padrao.push(x.name);
      const soltos = itens(p).filter((f) => f.isFile() && !ignorar(f.name) && !DO_CASO.has(f.name));
      if (soltos.length) {
        const rec = join(p, 'documentos', '00-recebidos');
        let levados = 0;
        try { if (!seco) mkdirSync(rec, { recursive: true }); }
        catch (e) { r.erros.push(`${x.name}: não criei documentos/00-recebidos (${e.code || e.message})`); continue; }
        for (const f of soltos) {
          const nome = seco ? f.name : livre(rec, f.name);
          if (!seco) {
            try { renameSync(join(p, f.name), join(rec, nome)); }
            catch (e) { r.erros.push(`${x.name}/${f.name}: não movi (${e.code || e.message})`); continue; }
          }
          levados++;
          r.movidos.push({ de: relPosix(esc, join(p, f.name)), para: relPosix(esc, join(rec, nome)), motivo: 'arquivo solto na pasta do caso' });
        }
        if (!seco && levados) {
          try { anotar(p, { tipo: 'documento', texto: `${levados} arquivo(s) soltos na pasta do caso foram para documentos/00-recebidos (organização automática)`, data: hoje }); }
          catch (e) { r.erros.push(`${x.name}: ${e.message}`); }
        }
      }
      continue;
    }
    if (!temArquivo(p)) { if (!seco) limparVazias(p); continue; }
    if (!tornarCaso(p, x.name)) r.a_revisar.push({ pasta: relPosix(esc, p), motivo: 'pasta sem caso.json e sem benefício no nome (ex.: "Joana Silva - BPC")' });
  }

  // RESUMO.md na raiz e o que espera o Organizador documental, caso a caso.
  for (const x of itens(raiz)) {
    const p = join(raiz, x.name);
    if (!x.isDirectory() || !existsSync(join(p, 'caso.json'))) continue;
    let caso = {}; try { caso = lerCaso(p); } catch { /* caso ilegível: o verificar aponta */ }
    try {
      const n = listarParaOrganizar(p).length;
      if (n) r.a_classificar.push({ caso: x.name, apelido: caso.apelido || x.name, arquivos: n });
    } catch (e) { r.erros.push(`${x.name}: ${e.message}`); }
    if (!seco && caso.etapa !== 'encerrado') {
      try {
        const md = resumoEmMarkdown(resumoDoCaso(p, { hoje }));
        const alvo = join(p, 'RESUMO.md');
        let atual = ''; try { atual = readFileSync(alvo, 'utf8'); } catch { /* novo */ }
        if (atual !== md) { writeFileSync(alvo, md); r.resumos++; }
      } catch (e) { r.erros.push(`${x.name} (resumo): ${e.message}`); }
    }
  }

  const mudou = r.movidos.length + r.casos_criados.length;
  if (!seco && (mudou || r.a_revisar.length || r.erros.length)) {
   try {
    const dir = join(esc, 'relatorios'); mkdirSync(dir, { recursive: true });
    const d = hoje || hojeLocal();
    const linhas = [`\n## Organização automática — ${new Date().toLocaleString('pt-BR')}`, '',
      ...r.casos_criados.map((c) => `- Caso criado: ${c.caso} (${c.nome}, ${c.beneficio}) com ${c.arquivos ?? 0} arquivo(s) de \`${c.de}\``),
      ...r.movidos.map((m) => `- Movido: \`${m.de}\` → \`${m.para}\` (${m.motivo})`),
      ...r.a_revisar.map((a) => `- A revisar: \`${a.pasta}\` — ${a.motivo}`),
      ...r.erros.map((e) => `- Erro: ${e}`), ''];
    appendFileSync(join(dir, `organizacao-${d}.md`), linhas.join('\n'));
    r.relatorio = join(dir, `organizacao-${d}.md`);
   } catch (e) { r.erros.push(`relatório não gravado (${e.code || e.message})`); }
  }
  return r;
}

/** Nome de arquivo ou pasta como dado para o contexto do modelo: uma linha, sem controle, curto, entre aspas. */
export function nomeSeguro(t, max = 120) {
  const l = String(t ?? '').replace(/[\u0000-\u001f\u007f\u2028\u2029]+/g, ' ').replace(/\s+/g, ' ').trim();
  return JSON.stringify(l.length > max ? `${l.slice(0, max)}…` : l);
}

/** Uma linha para o aviso da sessão. */
export function resumoDaOrganizacao(r) {
  const p = [];
  if (r.casos_criados.length) p.push(`${r.casos_criados.length} caso(s) criado(s)`);
  if (r.movidos.length) p.push(`${r.movidos.length} arquivo(s) movido(s)`);
  if (r.a_revisar.length) p.push(`${r.a_revisar.length} item(ns) a revisar em ${PASTA_ENTRADA}/`);
  const n = r.a_classificar.reduce((s, c) => s + c.arquivos, 0);
  if (n) p.push(`${n} documento(s) em ${r.a_classificar.length} caso(s) esperando o Organizador documental`);
  if (r.erros?.length) p.push(`${r.erros.length} erro(s) na organização (veja o relatório)`);
  if (r.fora_do_padrao?.length) p.push(`${r.fora_do_padrao.length} pasta(s) de caso fora do padrão de nome`);
  return p.length ? p.join(' · ') : 'escritório em ordem';
}
