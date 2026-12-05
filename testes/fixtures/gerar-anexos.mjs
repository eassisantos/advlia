#!/usr/bin/env node
// Anexos fictícios para o ensaio da Lia (backlog 174 e 186; testes `atendimento` e a avaliação em
// whatsapp/servico/avaliacao/). Todos os dados são inventados e marcados "FICTICIO". Gera PDF com texto (sem
// dependência: o PDF é escrito à mão) e, para os que simulam foto, PNG pelo pdftoppm (Poppler), que o tesseract lê como
// leria a foto de um documento. Rode de novo só se mudar o texto: node testes/fixtures/gerar-anexos.mjs
import { writeFileSync, rmSync, renameSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { spawnSync } from 'node:child_process';

const AQUI = dirname(fileURLToPath(import.meta.url));

/** PDF de uma página, Helvetica, linhas de texto sem acento (WinAnsi simples). */
function pdf(linhas, { tamanho = 14 } = {}) {
  const esc = (t) => t.replace(/[\\()]/g, (c) => `\\${c}`);
  const corpo = `BT /F1 ${tamanho} Tf ${tamanho + 6} TL 50 780 Td ${linhas.map((l) => `(${esc(l)}) '`).join(' ')} ET`;
  const objs = [
    '<< /Type /Catalog /Pages 2 0 R >>',
    '<< /Type /Pages /Kids [3 0 R] /Count 1 >>',
    '<< /Type /Page /Parent 2 0 R /MediaBox [0 0 595 842] /Contents 4 0 R /Resources << /Font << /F1 5 0 R >> >> >>',
    `<< /Length ${Buffer.byteLength(corpo)} >>\nstream\n${corpo}\nendstream`,
    '<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica /Encoding /WinAnsiEncoding >>',
  ];
  let s = '%PDF-1.4\n';
  const pos = [];
  objs.forEach((o, i) => { pos.push(Buffer.byteLength(s)); s += `${i + 1} 0 obj\n${o}\nendobj\n`; });
  const xref = Buffer.byteLength(s);
  s += `xref\n0 ${objs.length + 1}\n0000000000 65535 f \n${pos.map((p) => `${String(p).padStart(10, '0')} 00000 n \n`).join('')}`;
  s += `trailer\n<< /Size ${objs.length + 1} /Root 1 0 R >>\nstartxref\n${xref}\n%%EOF\n`;
  return Buffer.from(s, 'latin1');
}
/** "Foto": o PDF vira PNG em escala de cinza (o tesseract lê; o pdftotext não). */
function foto(nome, linhas, opcoes) {
  const tmp = join(AQUI, `.${nome}.pdf`);
  writeFileSync(tmp, pdf(linhas, opcoes));
  const r = spawnSync('pdftoppm', ['-png', '-gray', '-r', '150', '-singlefile', tmp, join(AQUI, `.${nome}`)], { encoding: 'utf8' });
  rmSync(tmp, { force: true });
  if (r.status !== 0) throw new Error(`pdftoppm falhou: ${r.stderr || r.error?.message}`);
  renameSync(join(AQUI, `.${nome}.png`), join(AQUI, `${nome}.png`));
}

foto('rg-ficticio', ['REPUBLICA FEDERATIVA DO BRASIL', 'CARTEIRA DE IDENTIDADE', 'REGISTRO GERAL 00.000.000-0', 'NOME MARIA TESTE FICTICIO',
  'DATA DE NASCIMENTO 10/05/1960', 'DOCUMENTO FICTICIO PARA TESTE'], { tamanho: 18 });
writeFileSync(join(AQUI, 'cnh-ficticia.pdf'), pdf(['REPUBLICA FEDERATIVA DO BRASIL', 'CARTEIRA NACIONAL DE HABILITACAO', 'NOME MARIA TESTE FICTICIO',
  'CPF 000.000.000-00', 'VALIDADE 10/05/2030', 'DOCUMENTO FICTICIO PARA TESTE']));
writeFileSync(join(AQUI, 'comprovante-ficticio.pdf'), pdf(['FATURA DE ENERGIA ELETRICA', 'DISTRIBUIDORA FICTICIA S.A.', 'TITULAR MARIA TESTE FICTICIO',
  'UNIDADE CONSUMIDORA 000000', 'ENDERECO RUA DO TESTE 100 MACEIO AL', 'CONSUMO 150 KWH REFERENCIA 11/2026', 'DOCUMENTO FICTICIO PARA TESTE']));
// Foto escura ou tremida: sem texto legível (a Lia pede outra foto e a equipe confere).
foto('foto-escura', [' ']);
console.log('Anexos fictícios gerados em testes/fixtures/.');
