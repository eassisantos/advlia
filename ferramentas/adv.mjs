#!/usr/bin/env node
// ADV — linha de comando da equipe de advocacia previdenciária. Node ≥ 22, sem dependências.
// Só despacha: cada comando fica em comandos/<nome>.mjs ({ nome, uso, faz, detalhes, executar }) e a lógica em lib/.
// Carrega só o comando chamado (a ajuda geral carrega todos).
import { ErroAdv } from './lib/nucleo/erro.mjs';

/** Ordem de exibição na ajuda. */
export const NOMES = [
  'caso', 'verificar', 'cnis', 'tempo', 'planejar', 'rmi', 'prazo', 'indices', 'agenda', 'qualidade', 'atrasados', 'bpc', 'rural', 'maternidade', 'processo', 'intimacoes', 'peca', 'painel', 'dia', 'vigia', 'backup', 'whatsapp', 'config', 'doutor', 'referencia', 'producao', 'ditar', 'chaves', 'documentos', 'revisao', 'municipio', 'precedentes', 'configuracao', 'sincronizar', 'organizar', 'lote', 'assinatura', 'marketing', 'servidor', 'automacoes', 'lixeira',
];

export const carregar = async (nome) => (await import(`./comandos/${nome}.mjs`)).default;

/** Argumentos: posicionais e --opcao valor / --opcao=valor / --flag. */
export function lerArgs(argv) {
  const pos = [];
  const op = {};
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i];
    if (!a.startsWith('--')) { pos.push(a); continue; }
    const [k, v] = a.slice(2).split('=');
    if (v !== undefined) op[k] = v;
    else if (argv[i + 1] !== undefined && !argv[i + 1].startsWith('--')) op[k] = argv[++i];
    else op[k] = true;
  }
  return { pos, op };
}

async function ajuda(nome) {
  if (NOMES.includes(nome)) {
    const c = await carregar(nome);
    return console.log(`${c.uso}\n\n${c.faz}${c.detalhes ? `\n\n${c.detalhes}` : ''}`);
  }
  const { VERSAO } = await import('./comandos/_comum.mjs');
  console.log(`ADV ${VERSAO} — comandos:\n`);
  for (const c of await Promise.all(NOMES.map(carregar))) console.log(`  ${c.nome.padEnd(11)} ${c.faz}`);
  console.log('\nTodos aceitam --json para saída em JSON. "adv ajuda <comando>" mostra o uso.');
}

async function principal() {
  const [nome = 'ajuda', ...resto] = process.argv.slice(2);
  if (nome === 'ajuda' || nome === '--help' || nome === '-h') return ajuda(resto[0]);
  if (!NOMES.includes(nome)) throw new ErroAdv(`Comando "${nome}" desconhecido. Use "adv ajuda".`);
  if (process.env.ADV_SO_CASO) (await import('./lib/nucleo/so-caso.mjs')).conferirSoCaso([nome, ...resto], { caso: process.env.ADV_SO_CASO, escritorio: process.env.ADV_ESCRITORIO });
  const args = lerArgs(resto);
  if (args.op.help || args.op.ajuda) return ajuda(nome);
  await (await carregar(nome)).executar(args);
}

if (process.argv[1]?.endsWith('adv.mjs')) {
  principal().catch((e) => {
    if (e instanceof ErroAdv) {
      console.error(`adv: ${e.message}`);
      if (e.detalhes && Object.keys(e.detalhes).length) console.error(JSON.stringify(e.detalhes, null, 2));
      process.exit(2);
    }
    console.error(e);
    process.exit(3);
  });
}
