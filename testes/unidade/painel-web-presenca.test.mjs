// Online agora (pedido do dono, 07/12/2026; padrão do LíderHub): presença só na memória, a própria pessoa primeiro,
// "Offline" some da lista dos outros, quem sumiu há mais de ONLINE_SEGUNDOS sai, e só nome, papel e status vão à tela.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { criarPresenca, ONLINE_SEGUNDOS, STATUS_PRESENCA } from '../../painel-web/servidor/presenca.mjs';
import { fonteDoServidor } from '../dados/fonte-do-painel.mjs';

const RAIZ = join(dirname(fileURLToPath(import.meta.url)), '..', '..');
const ADV = { login: 'advogada', nome: 'Advogada (fictício)', papel: 'advogada' };
const EQ = { login: 'joana', nome: 'Joana (fictício)', papel: 'equipe' };
const ANA = { login: 'ana', nome: 'Ana (fictício)', papel: 'equipe' };

test('Online agora: a própria pessoa primeiro, as outras por nome, sem login', () => {
  let t = 0;
  const p = criarPresenca({ agora: () => t });
  p.ver(EQ); p.ver(ADV); p.ver(ANA);
  const l = p.online(ADV);
  assert.deepEqual(l.map((x) => x.nome), ['Advogada (fictício)', 'Ana (fictício)', 'Joana (fictício)']);
  assert.equal(l[0].voce, true);
  assert.ok(l.every((x) => !('login' in x) && Object.keys(x).every((k) => ['nome', 'papel', 'status', 'voce'].includes(k))));
});

test('Online agora: status escolhido continua; Offline some para os outros e fica para si; inválido é ignorado', () => {
  let t = 0;
  const p = criarPresenca({ agora: () => t });
  p.ver(EQ, 'pausa'); p.ver(EQ);
  assert.equal(p.online(ADV).find((x) => x.nome === EQ.nome).status, 'pausa');
  p.ver(EQ, 'invisivel');
  assert.equal(p.online(ADV).find((x) => x.nome === EQ.nome).status, 'pausa');
  p.ver(EQ, 'offline'); p.ver(ADV);
  assert.ok(!p.online(ADV).some((x) => x.nome === EQ.nome));
  assert.equal(p.online(EQ).find((x) => x.voce).status, 'offline');
  assert.deepEqual(STATUS_PRESENCA, ['disponivel', 'pausa', 'offline']);
});

test('Online agora: quem não pede há mais de ONLINE_SEGUNDOS sai; Sair tira na hora', () => {
  let t = 0;
  const p = criarPresenca({ agora: () => t });
  p.ver(EQ); p.ver(ADV);
  t = (ONLINE_SEGUNDOS - 1) * 1000;
  assert.equal(p.online(ADV).length, 2);
  p.ver(ADV);
  t = (ONLINE_SEGUNDOS + 1) * 1000;
  assert.deepEqual(p.online(ADV).map((x) => x.nome), [ADV.nome]);
  p.sair(ADV.login);
  assert.equal(p.online(ADV).length, 0);
});

test('Online agora: documento = código, rota no servidor, botão depois do sino e ponto do status na conta', () => {
  const doc = readFileSync(join(RAIZ, 'docs', 'painel-web-stack.md'), 'utf8');
  assert.ok(doc.includes(`**${ONLINE_SEGUNDOS} s**`) && doc.includes('/api/online'));
  const srv = fonteDoServidor();
  assert.match(srv, /caminho === '\/api\/online'/);
  assert.match(srv, /presenca\.sair\(sessao\.login\)/);
  const app = readFileSync(join(RAIZ, 'painel-web', 'publico', 'app.js'), 'utf8');
  assert.match(app, /botaoNotificacoes\(\),\n\s*botaoOnline\(\),/);
  assert.match(app, /slot: 'conta-botao', 'data-status': presencaEscolhida\(\)/);
  assert.match(app, /setInterval\(lerOnline, 30_000\)/);
  const css = readFileSync(join(RAIZ, 'painel-web', 'publico', 'estilo.css'), 'utf8');
  assert.match(css, /\[data-slot="online-botao"\] > \[data-slot="avatar"\] \+ \[data-slot="avatar"\] \{ margin-left: -3px; \}/);
});
