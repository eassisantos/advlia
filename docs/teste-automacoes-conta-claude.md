# Roteiro: testar a IA automática e os portões (Lote C) na conta `claude`

Para a conta `claude` executar, num **escritório vazio de teste** com um único caso fictício. Prova: a IA anda sozinha
até o portão 1 e para; devolver, assumir e aceitar funcionam pelo painel; o teto de gasto pausa. Duração: cerca de 40
minutos. Gasto máximo esperado: cerca de US$ 7 (teto do dia US$ 5 mais uma execução de até US$ 2).

**Nada de dado real.** Não use o escritório real nem a configuração real da conta: tudo abaixo usa uma pasta e uma
configuração temporárias.

## 1. Preparar (terminal 1)

```bash
cd <pasta do plugin adv>          # versão 0.85.0 ou mais nova: node ferramentas/adv.mjs ajuda
export ESC="$(mktemp -d)/escritorio" ADV_CONFIG="$(mktemp -d)/config.json" ADV_AUTOMACOES_INTERVALO_S=20
mkdir -p "$ESC/casos" "$ESC/00-entrada"
node ferramentas/adv.mjs config --escritorio "$ESC" --advogado "Advogada (teste)"
node painel-web/servidor.mjs usuario novo advogada --nome "Advogada (teste)" --papel advogada --escritorio "$ESC"
node ferramentas/adv.mjs automacoes config --ligar --teto-dia 5 --teto-caso 5
```

`ADV_CONFIG` deixa a configuração real da conta intocada. O intervalo de 20 s (em vez de 1 min) só acelera o teste.

## 2. O caso fictício

```bash
mkdir -p "$ESC/00-entrada/Maria Teste (fictício) - BPC"
cat > "$ESC/00-entrada/Maria Teste (fictício) - BPC/relato.txt" <<'TXT'
Relato fictício para teste. Maria Teste, 67 anos, mora com o marido (aposentado, 1 salário mínimo) em Maceió/AL.
Nunca contribuiu para o INSS. Pede o BPC ao idoso. Tem CadÚnico atualizado em 2026. Sem outros rendimentos.
TXT
node ferramentas/adv.mjs automacoes passo --seco      # mostra o que faria, sem mexer
```

Esperado no `--seco`: `organizar` com 1 caso novo. (Se disser que nada assentou, espere 2 minutos.)

## 3. Ligar o servidor com teto baixo por execução (terminal 1)

```bash
node painel-web/servidor.mjs --escritorio "$ESC" --executor --automacoes --orcamento 2
```

Abra `http://127.0.0.1:8787` e entre como `advogada`. (O `adv servidor` faz o mesmo, mas com o teto padrão de US$ 5 por
execução; para o teste, o `--orcamento 2` limita.)

## 4. Conferir, na ordem

| # | O que fazer | O que deve acontecer |
|---|---|---|
| 1 | Ajustes › Automações | "Ligadas", gasto do dia, último passo atualizando |
| 2 | Esperar 1 a 2 min | Casos: o caso da Maria aparece (veio da `00-entrada`) |
| 3 | Operações › Execuções | execuções com o selo **Automática**, uma de cada vez (documentos, contato, triagem…) |
| 4 | Esperar até a viabilidade | o caso para em **Portão 1** (Aprovações); nenhuma execução nova para ele |
| 5 | Aprovações › Portão 1 › **Devolver**, "A IA refaz", motivo curto | uma execução automática do estrategista; depois o portão volta à lista |
| 6 | **Assumir** | selo "Com você" no portão e no caso; nenhuma execução nova para o caso |
| 7 | **Aceitar** | o caso vai para contratação; a IA prepara a contratação e **para** (contrato não assinado) |
| 8 | Ajustes › Automações › Tetos: dia US$ 0 | pausa: nenhuma execução automática nova |
| 9 | Desligar o interruptor | nada roda sozinho |

No terminal, as linhas `automação: …` mostram cada passo.

## 5. O que mandar de volta

- A tabela acima com "ok" ou o que aconteceu de diferente em cada linha.
- De Operações › Execuções: quantas execuções automáticas, o custo de cada uma e se alguma terminou em erro (copie só a
  mensagem de erro, sem o texto do caso).
- O gasto do dia em Ajustes › Automações.

## 6. Limpar

Ctrl+C no terminal 1. Depois: `rm -rf "$(dirname "$ESC")" "$(dirname "$ADV_CONFIG")"`.
