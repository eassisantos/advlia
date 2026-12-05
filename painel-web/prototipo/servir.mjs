// Serve o protótipo da fase 0 (só o index.html, dados fictícios) para ver no navegador e no celular.
//   node painel-web/prototipo/servir.mjs            só neste computador: http://127.0.0.1:8765
//   node painel-web/prototipo/servir.mjs --rede     também na rede local (para abrir no celular do mesmo Wi-Fi)
// Só leitura, sem dependência. Não é o servidor do painel: esse vem na fase 1, com login.
import http from 'node:http';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ARQ = path.join(path.dirname(fileURLToPath(import.meta.url)), 'index.html');
const rede = process.argv.includes('--rede');
const iPorta = process.argv.indexOf('--porta');
const porta = iPorta > 0 ? Number(process.argv[iPorta + 1]) : 8765;
const host = rede ? '0.0.0.0' : '127.0.0.1';

const servidor = http.createServer((req, res) => {
  const caminho = (req.url || '').split('?')[0];
  const ok = req.method === 'GET' && (caminho === '/' || caminho === '/index.html');
  console.log(`${new Date().toISOString().slice(11, 19)} ${req.method} ${ok ? '/' : '(recusado)'} ${ok ? 200 : 404}`);
  if (!ok) { res.writeHead(404, { 'Content-Type': 'text/plain; charset=utf-8' }); res.end('Não encontrado'); return; }
  res.writeHead(200, {
    'Content-Type': 'text/html; charset=utf-8', 'Cache-Control': 'no-store', 'X-Content-Type-Options': 'nosniff',
    'X-Frame-Options': 'DENY', 'Referrer-Policy': 'no-referrer', 'Permissions-Policy': 'camera=(), microphone=(), geolocation=()',
  });
  fs.createReadStream(ARQ).pipe(res);
});
servidor.listen(porta, host, () => {
  console.log(`Protótipo do painel (dados fictícios): http://127.0.0.1:${porta}`);
  if (rede) for (const lista of Object.values(os.networkInterfaces())) for (const i of lista || []) if (i.family === 'IPv4' && !i.internal) console.log(`No celular (mesma rede): http://${i.address}:${porta}`);
  console.log('Ctrl+C para parar.');
});
