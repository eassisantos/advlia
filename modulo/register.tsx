// Módulo do ADV no Claude Code (decisão de 02/12/2026: o painel ao lado da conversa saiu; o painel do escritório é o
// painel web). Só duas coisas, sem estado e sem tela:
//   /adv sozinho liga o painel web (localhost) e abre o navegador, sem chamar o modelo; /adv <pedido> chama a equipe.
//   Pedido ditado: "a d v, …" / "adevê, …" vira "ADV, …" antes de chegar à equipe.
import type { EngineInterface, Register } from 'claude-code'

/** Onde está o adv.mjs: ADV_RAIZ, local.json, a raiz do plugin ou a pasta acima. */
async function acharAdv($: EngineInterface): Promise<string | null> {
  const candidatos: string[] = []
  const env = await $.env.get('ADV_RAIZ')
  if (env) candidatos.push(env)
  try {
    const local = JSON.parse(await $.fs.read(`${$.plugin.root}/local.json`)) as { raiz?: string }
    if (local.raiz) candidatos.push(local.raiz)
  } catch { /* sem local.json */ }
  candidatos.push($.plugin.root, `${$.plugin.root}/..`)
  for (const raiz of candidatos) {
    try {
      await $.fs.stat(`${raiz}/ferramentas/adv.mjs`)
      return `${raiz}/ferramentas/adv.mjs`
    } catch { /* tenta o próximo */ }
  }
  return null
}

/**
 * O ditado (/voice do Claude Code) escreve "ADV" de vários jeitos: "a d v", "A.D.V.", "adevê", "a de vê". No começo
 * da mensagem, vira "ADV," para a equipe reconhecer o pedido. "advogada", "advertência" etc. não mudam.
 */
export function normalizarAdvFalado(texto: string): string {
  const m = /^(\s*)(a\.?\s?d\.?\s?v\.?|adv|ad[eé]\s?v[eê]|a\s?de\s?v[eê])(?![a-zà-ú])\s*[,:;.!]?\s*/i.exec(texto)
  if (!m || /^\s*ADV[,:]/.test(texto) || !texto.slice(m[0].length).trim()) return texto
  return `ADV, ${texto.slice(m[0].length)}`
}

/** Liga o painel web (localhost), se preciso, e abre no navegador. Devolve o que mostrar no lugar da resposta do /adv. */
async function abrirPainelWeb($: EngineInterface): Promise<string> {
  try {
    const adv = await acharAdv($)
    if (!adv) return 'ADV não encontrado. Defina ADV_RAIZ com a pasta do plugin ADV.'
    const r = await $.process.run(['node', adv.replace(/adv\.mjs$/, 'ganchos/abrir-painel-web.mjs')], { timeoutMs: 30_000 })
    if (r.exitCode !== 0) return `Não consegui abrir o painel web: ${(r.stderr || r.stdout).trim()}`
    return r.stdout.trim() || 'Painel web do ADV aberto no navegador.'
  } catch (e) { return `Não consegui abrir o painel web: ${(e as Error).message}` }
}

export const register: Register = (on) => {
  on('prompt.submit', async ($, e, next) => {
    const texto = !e.command && !e.isMeta ? normalizarAdvFalado(e.text) : e.text
    return next(texto === e.text ? e : { ...e, text: texto })
  })

  // /adv sozinho: responde no lugar da skill (sem next: o modelo não é chamado). Com pedido, ou na sessão que o próprio
  // painel web abre, segue para a equipe.
  for (const command of ['adv', 'adv:adv']) {
    on('command.run', { command }, async ($, e, next) => {
      if (e.args.trim() || (await $.env.get('ADV_PAINEL_WEB_BACKEND'))) return next(e)
      return { text: await abrirPainelWeb($) }
    })
  }
}
