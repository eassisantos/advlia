// Fonte única dos nomes na tela: toda etapa, benefício, tipo de compromisso, fase e motivo do WhatsApp que a
// calculadora conhece tem nome no painel web (painel-web/publico/nomes.json).
// Sem isto, um código novo aparece cru na tela (ex.: "aposentadoria_pcd" no lugar do nome).
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { ETAPAS, BENEFICIOS, TIPOS_AGENDA } from '../../ferramentas/lib/escritorio/caso.mjs';
import { FASES, GATILHOS_HANDOFF, MOTIVOS_FECHAMENTO, CATEGORIAS_FECHAMENTO } from '../../ferramentas/lib/atendimento/regras.mjs';

const RAIZ = join(dirname(fileURLToPath(import.meta.url)), '..', '..');
const ler = (p) => readFileSync(join(RAIZ, p), 'utf8');
const lista = (x) => (Array.isArray(x) ? x : Object.keys(x));
const NOMES = JSON.parse(ler('painel-web/publico/nomes.json'));

// Motivos da fila: os gatilhos de passagem para pessoa e os que o código grava direto (motivo: '…').
// Inclui o serviço do WhatsApp (whatsapp/servico/): o contrato_assinado do ZapSign entra na fila por lá.
const motivosNoCodigo = ['ferramentas/lib/atendimento', 'whatsapp/servico'].flatMap((d) => readdirSync(join(RAIZ, d)).filter((f) => f.endsWith('.mjs'))
  .flatMap((f) => [...ler(`${d}/${f}`).matchAll(/motivo: '([a-z_]+)'/g)].map((m) => m[1])));
const MOTIVOS = [...new Set([...lista(GATILHOS_HANDOFF), ...motivosNoCodigo])];

const FONTES = [
  ['etapas', lista(ETAPAS), 'ETAPAS'],
  ['benefícios', lista(BENEFICIOS), 'BENEFICIOS'],
  ['compromissos', lista(TIPOS_AGENDA), 'COMPROMISSOS'],
  ['fases do WhatsApp', lista(FASES), 'FASES_WA'],
  ['motivos da fila', MOTIVOS, 'MOTIVOS'],
];

test('nomes: motivos de fechamento e categorias são os da lib/, com o mesmo nome e categoria, na mesma ordem', () => {
  assert.deepEqual(NOMES.MOTIVOS_FECHAMENTO, MOTIVOS_FECHAMENTO);
  assert.deepEqual(NOMES.CATEGORIAS_FECHAMENTO, CATEGORIAS_FECHAMENTO);
  assert.deepEqual(Object.keys(NOMES.MOTIVOS_FECHAMENTO), Object.keys(MOTIVOS_FECHAMENTO));
});

for (const [rotulo, fonte, chave] of FONTES) {
  test(`nomes: ${rotulo} têm nome no painel web`, () => {
    assert.ok(fonte.length > 0);
    assert.ok(NOMES[chave], `nomes.json sem ${chave}`);
    const tem = new Set(lista(NOMES[chave]));
    const faltam = fonte.filter((k) => !tem.has(k));
    assert.deepEqual(faltam, [], `nomes.json (${chave}) sem nome para: ${faltam.join(', ')}`);
  });
}

test('campos editáveis do caso: cada campo de CAMPOS_CLIENTE/BENEFICIO/CONTRATO tem nome na tela (NOMES_CAMPOS do app.js)', async () => {
  const { CAMPOS_CLIENTE, CAMPOS_BENEFICIO, CAMPOS_CONTRATO } = await import('../../ferramentas/lib/escritorio/caso.mjs');
  const js = [readFileSync(join(RAIZ, 'painel-web', 'publico', 'app.js'), 'utf8'), readFileSync(join(RAIZ, 'painel-web', 'publico', 'util.js'), 'utf8')].join('\n');
  const bloco = js.slice(js.indexOf('const NOMES_CAMPOS = {'), js.indexOf('const CAMPOS_DATA_TELA'));
  const grupo = (g) => [...bloco.slice(bloco.indexOf(`${g}: {`)).split('}')[0].matchAll(/(\w+): '/g)].map((m) => m[1]).filter((k) => k !== g);
  assert.deepEqual(grupo('cliente'), CAMPOS_CLIENTE);
  assert.deepEqual(grupo('beneficio'), CAMPOS_BENEFICIO);
  assert.deepEqual(grupo('contrato'), CAMPOS_CONTRATO);
});
