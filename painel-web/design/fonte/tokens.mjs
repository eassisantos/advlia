// Tokens dos 3 conceitos do painel web do ADV (fonte única para o CSS gerado e para a conferência de contraste).
const SANS = 'system-ui, -apple-system, "Segoe UI", Roboto, "Noto Sans", Ubuntu, Cantarell, "Helvetica Neue", Arial, sans-serif';
const SERIF = '"Iowan Old Style", "Palatino Linotype", Palatino, "Book Antiqua", "URW Palladio L", P052, Georgia, "Noto Serif", serif';
const MONO = 'ui-monospace, "SF Mono", "Cascadia Mono", "Segoe UI Mono", "DejaVu Sans Mono", Menlo, Consolas, monospace';

export const CONCEITOS = {
  1: {
    nome: 'Pauta do dia',
    claro: {
      fundo: '#fbf9f4', suave: '#f2eee4', texto: '#1f1d1a', 'texto-suave': '#57524a', borda: '#dcd5c6', 'borda-forte': '#857d6f',
      primaria: '#1f5244', 'primaria-hover': '#173f34', 'sobre-primaria': '#ffffff', destaque: '#e6d8b8', 'sobre-destaque': '#2b2620',
      urgente: '#9a2b22', 'sobre-urgente': '#ffffff', 'urgente-fundo': '#f8e9e4', atencao: '#7a4f00', 'atencao-fundo': '#f6ecd4',
      ok: '#1f5244', 'ok-fundo': '#e4eee9', foco: '#1f5244',
    },
    escuro: {
      fundo: '#191816', suave: '#23211e', texto: '#eeeae2', 'texto-suave': '#b9b2a5', borda: '#3a3631', 'borda-forte': '#857d70',
      primaria: '#8fc7b3', 'primaria-hover': '#a9d6c6', 'sobre-primaria': '#10201b', destaque: '#4a4130', 'sobre-destaque': '#f3ead6',
      urgente: '#f0a296', 'sobre-urgente': '#2a0f0b', 'urgente-fundo': '#3a1e1a', atencao: '#e6c27a', 'atencao-fundo': '#352a14',
      ok: '#8fc7b3', 'ok-fundo': '#1c2e28', foco: '#8fc7b3',
    },
    outros: {
      'fonte-titulo': SERIF, 'fonte-texto': SANS, 'fonte-mono': MONO,
      corpo: '1.0625rem', 'linha': '1.6', h1: 'clamp(1.75rem, 1.4rem + 1.6vw, 2.5rem)', h2: 'clamp(1.375rem, 1.2rem + .6vw, 1.625rem)', h3: '1.125rem', pequeno: '0.875rem',
      'raio-cartao': '4px', 'raio-botao': '4px', 'sombra-cartao': 'none', 'traco-icone': '1.5',
      e1: '.25rem', e2: '.5rem', e3: '.75rem', e4: '1rem', e5: '1.5rem', e6: '2rem', e7: '3rem', e8: '4rem',
    },
    pagina: 'fundo',
  },
  2: {
    nome: 'Balcão',
    claro: {
      fundo: '#ffffff', suave: '#f1f4f6', texto: '#16222c', 'texto-suave': '#4a5864', borda: '#d6dee4', 'borda-forte': '#7a8893',
      primaria: '#0b5c6e', 'primaria-hover': '#084857', 'sobre-primaria': '#ffffff', destaque: '#d6efe9', 'sobre-destaque': '#0a3a33',
      urgente: '#b3261e', 'sobre-urgente': '#ffffff', 'urgente-fundo': '#fdeceb', atencao: '#8a5300', 'atencao-fundo': '#fff3d9',
      ok: '#1b6b40', 'ok-fundo': '#e5f3ea', foco: '#0b5c6e',
    },
    escuro: {
      fundo: '#141b20', suave: '#0d1317', texto: '#e8eef2', 'texto-suave': '#a9b6c0', borda: '#2b363e', 'borda-forte': '#6f7f8b',
      primaria: '#6cc3d5', 'primaria-hover': '#8fd3e1', 'sobre-primaria': '#062229', destaque: '#1d3d39', 'sobre-destaque': '#cdeee7',
      urgente: '#ff9b93', 'sobre-urgente': '#2b0806', 'urgente-fundo': '#3a1714', atencao: '#f0c06a', 'atencao-fundo': '#33270f',
      ok: '#84d0a3', 'ok-fundo': '#15301f', foco: '#6cc3d5',
    },
    outros: {
      'fonte-titulo': SANS, 'fonte-texto': SANS, 'fonte-mono': MONO,
      corpo: '1rem', 'linha': '1.55', h1: 'clamp(1.5rem, 1.3rem + .9vw, 1.875rem)', h2: '1.25rem', h3: '1.0625rem', pequeno: '0.875rem',
      'raio-cartao': '12px', 'raio-botao': '10px', 'sombra-cartao': '0 1px 2px rgb(22 34 44 / .06), 0 4px 14px rgb(22 34 44 / .06)', 'traco-icone': '2',
      e1: '.25rem', e2: '.5rem', e3: '.75rem', e4: '1rem', e5: '1.5rem', e6: '2rem', e7: '3rem', e8: '4rem',
    },
    pagina: 'suave',
  },
  3: {
    nome: 'Quadro',
    claro: {
      fundo: '#ffffff', suave: '#f4f4f1', texto: '#1b1b19', 'texto-suave': '#55544f', borda: '#e2e1dc', 'borda-forte': '#83827b',
      primaria: '#262624', 'primaria-hover': '#000000', 'sobre-primaria': '#ffffff', destaque: '#b3401c', 'sobre-destaque': '#ffffff',
      urgente: '#b3401c', 'sobre-urgente': '#ffffff', 'urgente-fundo': '#fbebe5', atencao: '#6b4f12', 'atencao-fundo': '#f5efe1',
      ok: '#2f5d43', 'ok-fundo': '#eaf1ec', foco: '#262624',
    },
    escuro: {
      fundo: '#161615', suave: '#20201e', texto: '#ededea', 'texto-suave': '#b3b2ab', borda: '#34332f', 'borda-forte': '#807f78',
      primaria: '#ededea', 'primaria-hover': '#ffffff', 'sobre-primaria': '#1b1b19', destaque: '#ff9a76', 'sobre-destaque': '#2a0e04',
      urgente: '#ff9a76', 'sobre-urgente': '#2a0e04', 'urgente-fundo': '#3a1d13', atencao: '#e2c27e', 'atencao-fundo': '#312814',
      ok: '#9ccfae', 'ok-fundo': '#1b2b21', foco: '#ededea',
    },
    outros: {
      'fonte-titulo': SANS, 'fonte-texto': SANS, 'fonte-mono': MONO,
      corpo: '1rem', 'linha': '1.5', h1: 'clamp(1.375rem, 1.2rem + .8vw, 1.75rem)', h2: '0.875rem', h3: '1rem', pequeno: '0.875rem', numero: 'clamp(2rem, 1.6rem + 1.4vw, 2.75rem)',
      'raio-cartao': '6px', 'raio-botao': '6px', 'sombra-cartao': 'none', 'traco-icone': '1.5',
      e1: '.25rem', e2: '.5rem', e3: '.75rem', e4: '1rem', e5: '1.5rem', e6: '2rem', e7: '3rem', e8: '4rem',
    },
    pagina: 'fundo',
  },
};

// [frente, fundo, mínimo, uso]. Os 8 primeiros são os PARES do CDS; o resto, os estados do painel.
export const PARES = [
  ['texto', 'fundo', 4.5, 'texto corrido'],
  ['texto-suave', 'fundo', 4.5, 'apoio, horários, legendas'],
  ['texto', 'suave', 4.5, 'texto sobre áreas suaves'],
  ['texto-suave', 'suave', 4.5, 'apoio sobre áreas suaves'],
  ['sobre-primaria', 'primaria', 4.5, 'botão principal'],
  ['sobre-primaria', 'primaria-hover', 4.5, 'botão principal ao passar o mouse'],
  ['sobre-destaque', 'destaque', 4.5, 'selo/balão em destaque'],
  ['primaria', 'fundo', 4.5, 'links e números pequenos'],
  ['primaria', 'suave', 4.5, 'links sobre áreas suaves'],
  ['urgente', 'fundo', 4.5, 'rótulo "Urgente"/"Vencido"'],
  ['urgente', 'suave', 4.5, 'rótulo urgente em área suave'],
  ['urgente', 'urgente-fundo', 4.5, 'selo urgente'],
  ['texto', 'urgente-fundo', 4.5, 'texto na linha urgente'],
  ['texto-suave', 'urgente-fundo', 4.5, 'horário na linha urgente'],
  ['sobre-urgente', 'urgente', 4.5, 'contador urgente preenchido'],
  ['atencao', 'fundo', 4.5, 'rótulo "Vence hoje"'],
  ['atencao', 'atencao-fundo', 4.5, 'selo de atenção'],
  ['texto', 'atencao-fundo', 4.5, 'texto na linha de atenção'],
  ['ok', 'fundo', 4.5, 'rótulo "Assinado", "Concluído"'],
  ['ok', 'ok-fundo', 4.5, 'selo concluído'],
  ['texto', 'ok-fundo', 4.5, 'faixa de alertas ligados'],
  ['texto-suave', 'ok-fundo', 4.5, 'apoio na faixa de alertas ligados'],
  ['borda-forte', 'fundo', 3, 'borda de botão de contorno e campo (WCAG 1.4.11)'],
  ['borda-forte', 'suave', 3, 'idem em área suave'],
  ['foco', 'fundo', 3, 'contorno de foco'],
  ['foco', 'suave', 3, 'contorno de foco em área suave'],
  ['foco', 'urgente-fundo', 3, 'contorno de foco na linha urgente'],
  ['foco', 'atencao-fundo', 3, 'contorno de foco na linha de atenção'],
  ['foco', 'ok-fundo', 3, 'contorno de foco na faixa de alertas ligados'],
  ['urgente', 'urgente-fundo', 3, 'filete lateral da linha urgente'],
];
