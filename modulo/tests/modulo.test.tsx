import { expect, test } from 'claude-code/testing'

import { normalizarAdvFalado } from '../register'

/** Motor falso: o adv em /adv, o gancho do painel web registrado em `rodados`. */
function motor(on: any, { backend = false, falha = false } = {}) {
  const rodados: string[][] = []
  on('env.get', (_: unknown, e: { name: string }) => ({ value: e.name === 'ADV_RAIZ' ? '/adv' : e.name === 'ADV_PAINEL_WEB_BACKEND' && backend ? '1' : undefined }))
  on('fs.read', () => { throw new Error('sem local.json') })
  on('fs.stat', () => ({ value: { size: 1 } }))
  on('process.run', (_: unknown, e: { argv: string[] }) => {
    rodados.push(e.argv)
    return { value: { exitCode: falha ? 1 : 0, stdout: '', stderr: falha ? 'porta ocupada' : '', isStdoutTruncated: false, isStderrTruncated: false } }
  })
  on('command.run', () => ({ text: '' }))
  const enviados: string[] = []
  on('prompt.submit', (_: unknown, e: { text: string }) => { enviados.push(e.text); return e })
  return { rodados, enviados, web: () => rodados.filter((a) => a[1]?.endsWith('ganchos/abrir-painel-web.mjs')).length }
}

test('/adv sozinho abre o painel web sem chamar a skill; com pedido, segue para a equipe', async ($, on) => {
  const m = motor(on)
  expect((await $.command.run({ command: 'adv', args: '' })).text).toBe('Painel web do ADV aberto no navegador.')
  expect((await $.command.run({ command: 'adv:adv', args: '  ' })).text).toBe('Painel web do ADV aberto no navegador.')
  expect(m.web()).toBe(2)
  expect((await $.command.run({ command: 'adv', args: 'analisa o CNIS' })).text).toBe('')
  expect(m.web()).toBe(2)
  expect(m.rodados[0][1]).toBe('/adv/ferramentas/ganchos/abrir-painel-web.mjs')
})

test('/adv na sessão aberta pelo painel web não abre outro painel', async ($, on) => {
  const m = motor(on, { backend: true })
  expect((await $.command.run({ command: 'adv', args: '' })).text).toBe('')
  expect(m.web()).toBe(0)
})

test('/adv: falha ao ligar o painel web aparece com o motivo', async ($, on) => {
  motor(on, { falha: true })
  expect((await $.command.run({ command: 'adv', args: '' })).text).toBe('Não consegui abrir o painel web: porta ocupada')
})

test('"ADV, …" e atalhos não abrem o painel web; o ditado "a d v" chega como "ADV,"', async ($, on) => {
  const m = motor(on)
  for (const t of ['ADV, agenda', '/adv:caso-completo 2026-001', 'adevê, prazos do dia']) await $.prompt.submit({ text: t } as any)
  expect(m.web()).toBe(0)
  expect(m.enviados).toEqual(['ADV, agenda', '/adv:caso-completo 2026-001', 'ADV, prazos do dia'])
})

test('voz: "a d v" ditado vira "ADV,"; "advogada" não muda', () => {
  expect(normalizarAdvFalado('a d v, prazos do dia')).toBe('ADV, prazos do dia')
  expect(normalizarAdvFalado('A.D.V. faz o planejamento da Joana')).toBe('ADV, faz o planejamento da Joana')
  expect(normalizarAdvFalado('Adevê, quem espera no WhatsApp?')).toBe('ADV, quem espera no WhatsApp?')
  expect(normalizarAdvFalado('a de vê agenda')).toBe('ADV, agenda')
  expect(normalizarAdvFalado('advogada ligou')).toBe('advogada ligou')
  expect(normalizarAdvFalado('ADV, agenda')).toBe('ADV, agenda')
  expect(normalizarAdvFalado('adv')).toBe('adv')
})
