// Protocolo MCP sobre stdio (JSON-RPC 2.0, uma mensagem por linha). Sem dependências. Mesmo núcleo do mcp-meta.
import { createInterface } from 'node:readline';

const VERSOES = ['2025-11-25', '2025-06-18', '2025-03-26', '2024-11-05'];

/**
 * @param {{nome:string, versao:string, instrucoes?:string, ferramentas:()=>Array<{name:string, description:string, inputSchema:object, annotations?:object, executar:(args:object)=>Promise<unknown>}>}} opcoes
 */
export function criarServidor({ nome, versao, instrucoes, ferramentas, aviso = () => null }) {
  /** Acrescenta o aviso de uso alto da API, quando houver, como um bloco de texto separado. */
  function comAviso(conteudo) {
    const a = aviso();
    return a ? [...conteudo, { type: 'text', text: a }] : conteudo;
  }

  async function tratar(msg) {
    const { id, method, params } = msg;
    const ehPedido = id !== undefined && id !== null;
    try {
      switch (method) {
        case 'initialize': {
          const pedida = params?.protocolVersion;
          return resposta(id, {
            protocolVersion: VERSOES.includes(pedida) ? pedida : VERSOES[0],
            capabilities: { tools: { listChanged: false } },
            serverInfo: { name: nome, version: versao },
            instructions: instrucoes,
          });
        }
        case 'ping':
          return resposta(id, {});
        case 'tools/list':
          return resposta(id, {
            tools: ferramentas().map(({ name, description, inputSchema, annotations }) => ({
              name,
              description,
              inputSchema,
              annotations,
            })),
          });
        case 'tools/call': {
          const f = ferramentas().find((t) => t.name === params?.name);
          if (!f) return erro(id, -32602, `Ferramenta desconhecida: ${params?.name}`);
          try {
            const r = await f.executar(params?.arguments || {});
            return resposta(id, { content: comAviso([{ type: 'text', text: texto(r) }]) });
          } catch (e) {
            const corpo = { erro: e?.message || String(e), ...(e?.detalhes || {}) };
            return resposta(id, { content: comAviso([{ type: 'text', text: texto(corpo) }]), isError: true });
          }
        }
        default:
          if (!ehPedido) return null; // notificações (ex.: notifications/initialized)
          return erro(id, -32601, `Método não suportado: ${method}`);
      }
    } catch (e) {
      return ehPedido ? erro(id, -32603, e?.message || String(e)) : null;
    }
  }

  return { tratar };
}

const texto = (r) => (typeof r === 'string' ? r : JSON.stringify(r, null, 2));
const resposta = (id, result) => ({ jsonrpc: '2.0', id, result });
const erro = (id, code, message) => ({ jsonrpc: '2.0', id, error: { code, message } });

/** Liga o servidor a stdin/stdout. Logs vão para stderr (stdout é só do protocolo). */
export function escutarStdio(servidor, { entrada = process.stdin, saida = process.stdout } = {}) {
  const rl = createInterface({ input: entrada, crlfDelay: Infinity });
  rl.on('line', async (linha) => {
    if (!linha.trim()) return;
    let msg;
    try {
      msg = JSON.parse(linha);
    } catch {
      saida.write(JSON.stringify(erro(null, -32700, 'JSON inválido')) + '\n');
      return;
    }
    const lote = Array.isArray(msg) ? msg : [msg];
    const respostas = (await Promise.all(lote.map((m) => servidor.tratar(m)))).filter(Boolean);
    if (!respostas.length) return;
    saida.write(JSON.stringify(Array.isArray(msg) ? respostas : respostas[0]) + '\n');
  });
  return rl;
}
