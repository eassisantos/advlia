#!/usr/bin/env bash
# Fumaça: o escritório de teste (gerado e apagado no fim) de ponta a ponta pela linha de comando, sem rede (exceto se ADV_REDE=1).
set -euo pipefail
RAIZ="$(cd "$(dirname "$0")/../.." && pwd)"
ADV="node $RAIZ/ferramentas/adv.mjs"
TMP="$(mktemp -d)"; trap 'rm -rf "$TMP"' EXIT
export ADV_CONFIG="$TMP/config.json"
node "$RAIZ/testes/dados/escritorio-de-teste.mjs" "$TMP/escritorio" >/dev/null
C="$TMP/escritorio/casos/2026-001-joana"; test -s "$C/adv/vinculos.json" || { echo "escritório de teste não foi gerado" >&2; exit 1; }
passo() { echo "→ $*"; }
passo ajuda;        $ADV ajuda >/dev/null
passo tempo;        $ADV tempo --caso "$C" | grep -q "carência"
passo planejar;     $ADV planejar --caso "$C" --gravar | grep -q "art. 15"
test -s "$C/adv/calculo.json"
passo prazo;        $ADV prazo --intimacao 2026-11-27 --tipo apelacao | grep -q "2027-01-21"
passo 'caso novo';  $ADV caso novo "$TMP/escritorio/casos/2026-002-teste" --beneficio bpc_loas >/dev/null
passo 'caso prazo'; $ADV caso prazo --caso "$TMP/escritorio/casos/2026-002-teste" --descricao "recurso CRPS" --vencimento "$(date -d "+25 day" +%F)" >/dev/null
passo verificar;    $ADV verificar --caso "$C" >/dev/null
passo painel;       $ADV painel --web --json --escritorio "$TMP/escritorio" | grep -q '"web"'; ! $ADV painel --escritorio "$TMP/escritorio" >/dev/null 2>&1
passo config;       $ADV config --oab 123456/SP --escritorio "$TMP/escritorio" | grep -q "123456/SP"
passo 'doutor offline'; $ADV doutor --offline >/dev/null || true
E="$TMP/escritorio/casos"
passo bpc;          $ADV bpc --caso "$E/2026-002-bpc-dirce" | grep -q "por pessoa R\$ 560,00"
passo rural;        $ADV rural --caso "$E/2026-003-rural-antonio" | grep -q "cumpre pela DER"
passo maternidade;  $ADV maternidade --caso "$E/2026-004-maternidade-lia" --fato parto --data 2026-05-20 --categoria contribuinte_individual --alta 2026-06-25 | grep -q "157 dias"
passo qualidade;    $ADV qualidade --caso "$E/2026-004-maternidade-lia" --data 2026-05-20 | grep -q "TEM qualidade"
passo 'caso decidir'; $ADV caso decidir --caso "$E/2026-002-teste" --decisao aceitar --por "Teste" | grep -q "Decisão registrada"
passo 'caso ficha'; $ADV caso cliente --caso "$E/2026-002-teste" --nome "Teste (fictício)" >/dev/null
passo 'caso contrato'; $ADV caso contrato --caso "$E/2026-002-teste" --honorarios_percentual 30 --assinado_em 2026-11-27 --meio_assinatura gov.br >/dev/null
passo 'caso conferir'; $ADV caso conferir --caso "$E/2026-002-teste" --descricao "recurso CRPS" --por "Teste" | grep -q "conferido"
passo 'agenda add'; $ADV agenda add --caso "$E/2026-002-teste" --tipo pericia_medica --data "$(date -d "+3 day" +%F)" --hora 09:00 >/dev/null
passo agenda;       $ADV agenda --escritorio "$TMP/escritorio" --dias 30 | grep -q "pericia_medica"
passo 'peca modelos'; $ADV peca modelos | grep -q "bpc/inicial-jef"
$ADV bpc --caso "$E/2026-002-bpc-dirce" --gravar >/dev/null
passo 'peca nova';  $ADV peca nova --caso "$E/2026-002-bpc-dirce" --modelo bpc/inicial-jef | grep -q "Peça criada"
passo 'caso no protocolo'; $ADV caso novo "$E/2026-003-protocolo" --beneficio aposentadoria_rural --etapa protocolo --apelido "Protocolo (fictício)" >/dev/null
passo dia;          $ADV dia --escritorio "$TMP/escritorio" --sem-rede --data 2026-12-02 | grep -q "Aguardando a sua decisão"
passo 'gancho do dia'; ( export ADV_CACHE="$TMP/cache-gancho"; $ADV config --escritorio "$TMP/escritorio" >/dev/null
  G="node $RAIZ/ferramentas/ganchos/inicio-do-dia.mjs"
  [[ -z "$(echo '{"cwd":"/tmp"}' | $G)" ]]                 # sessão fora do escritório: silêncio (nem DJEN nem contexto)
  ! ls "$TMP/escritorio/relatorios/"*.md >/dev/null 2>&1
  SAIDA="$(echo "{\"cwd\":\"$TMP/escritorio/casos\"}" | $G)"   # 1ª sessão do dia no escritório
  grep -q '"injectSteps"' <<<"$SAIDA"
  grep -q '## 1. Urgente' <<<"$SAIDA"                       # só a parte urgente vai ao contexto
  [[ "$SAIDA" != *'## 3. '* ]]
  [[ -z "$(echo "{\"cwd\":\"$TMP/escritorio\"}" | $G)" ]]  # 2ª sessão: silêncio
  rm -f "$ADV_CACHE/relatorio-do-dia.json"; $ADV config --relatorio-diario nao >/dev/null
  [[ -z "$(echo "{\"cwd\":\"$TMP/escritorio\"}" | $G)" ]]  # desligado: silêncio
  ls "$TMP/escritorio/relatorios/"*.md >/dev/null )
passo 'whatsapp meta'; $ADV whatsapp meta --escritorio "$TMP/escritorio" | grep -q "Limites da Meta conferidos"
passo 'whatsapp simular'; $ADV whatsapp simular "O INSS negou meu pedido" --escritorio "$TMP/escritorio" | grep -q "prazo correndo"
passo 'whatsapp fila'; $ADV whatsapp fila --escritorio "$TMP/escritorio" | grep -q "prazo_correndo"
passo 'whatsapp resolver'; CT="$($ADV whatsapp fila --escritorio "$TMP/escritorio" --json | node -e 'let t="";process.stdin.on("data",d=>t+=d).on("end",()=>{const f=JSON.parse(t).filter(x=>!x.resolvido);console.log(f[0].contato)})')"
$ADV whatsapp resolver --escritorio "$TMP/escritorio" --contato "$CT" --por "Teste" | grep -q "resolvida"
$ADV whatsapp fila --escritorio "$TMP/escritorio" --json | node -e 'let t="";process.stdin.on("data",d=>t+=d).on("end",()=>{process.exit(JSON.parse(t).some(x=>!x.resolvido&&x.contato===process.argv[1])?1:0)})' "$CT"   # saiu da fila
passo 'whatsapp caso'; $ADV whatsapp caso --escritorio "$TMP/escritorio" --contato "$CT" | grep -q -E "Caso aberto|já tem caso"
passo 'whatsapp sugestão'; $ADV whatsapp sugestao --escritorio "$TMP/escritorio" --contato "$CT" --texto "Olá! A advogada vai ver seu caso hoje." | grep -q "Nada foi enviado"
! $ADV whatsapp sugestao --escritorio "$TMP/escritorio" --contato "$CT" --texto "O benefício é garantido." >/dev/null 2>&1   # barrada pelas guardas
passo 'whatsapp avaliação'; node "$RAIZ/whatsapp/servico/avaliacao/avaliar.mjs" --modelo-falso --escritorio "$TMP/escritorio" >/dev/null
passo 'whatsapp roteiros'; for r in basico urgencia limites; do node "$RAIZ/whatsapp/servico/simulador.mjs" --modelo-falso --escritorio "$TMP/escritorio" --roteiro "$RAIZ/whatsapp/servico/roteiros/$r.json" >/dev/null; done
passo 'vigia prazos'; $ADV vigia prazos --escritorio "$TMP/escritorio" | grep -q "em aberto verificado"
passo 'caso beneficio'; $ADV caso beneficio --caso "$E/2026-002-teste" --dib 2022-01-10 --primeira_prestacao 2022-02-05 | grep -q "beneficio atualizado"
passo 'vigia direitos'; $ADV vigia direitos --escritorio "$TMP/escritorio" | grep -q "caso(s) ativo(s) verificado"
passo 'vigia alertas'; $ADV vigia alertas --escritorio "$TMP/escritorio" >/dev/null
passo 'producao'; $ADV producao --escritorio "$TMP/escritorio" | grep -q 'Linha de produção'
passo 'lote'; $ADV lote anotar --escritorio "$TMP/escritorio" --casos 2026-001-joana,2026-002-bpc-dirce --texto "anotação em lote (fictícia)" | grep -q '2 de 2'
passo 'producao lote'; $ADV producao --escritorio "$TMP/escritorio" --etapa contato >/dev/null
passo 'ditar (limite)'; ! $ADV ditar --segundos 1 2>/dev/null
passo 'referencia'; $ADV referencia roteamento --secao trilhas | grep -q '^## Trilhas'
passo 'chaves'; HOME="$TMP/casa" $ADV chaves --gerar --escritorio "$TMP/escritorio" | grep -q "chaves/adv.env"
test "$(stat -c %a "$TMP/escritorio/chaves/adv.env")" = 600
passo 'chaves (apis)'; $ADV chaves --apis --json | grep -q '"PORTAL_TRANSPARENCIA_CHAVE"'
passo 'backup'; $ADV backup --escritorio "$TMP/escritorio" --destino "$TMP/backup" | grep -q "Backup conferido"
! tar -tzf "$TMP/backup/"adv-backup-*.tar.gz | grep -q '/chaves/'   # as chaves nunca vão para o backup
passo 'backup verificar'; $ADV backup verificar "$TMP/backup/"adv-backup-*.tar.gz | grep -q "íntegro"
passo 'lembretes (seco)'; ADV_ESCRITORIO="$TMP/escritorio" node "$RAIZ/whatsapp/servico/lembretes.mjs" --seco >/dev/null
passo 'pular etapa sem motivo falha'; ! $ADV caso etapa redacao --caso "$E/2026-002-teste" 2>/dev/null
if [[ -f "${ADV_CACHE:-$HOME/.cache/adv}/inpc.json" ]]; then passo rmi; $ADV rmi --caso "$C" --regra art15_pontos --dib 2026-11-27 | grep -q "RMI"; fi
if [[ -f "${ADV_CACHE:-$HOME/.cache/adv}/selic.json" ]]; then passo atrasados; $ADV atrasados --rmi 1621 --dib 2025-01-15 --honorarios 30 --ajuizamento 2026-11-27 | grep -q "RPV"; fi
if [[ "${ADV_REDE:-0}" == 1 ]]; then
  passo processo;   $ADV processo 0000832-35.2018.4.01.3202 --movimentos 2 >/dev/null
  passo 'vigia movimentos'; $ADV vigia movimentos --escritorio "$TMP/escritorio" >/dev/null
  passo intimacoes; $ADV intimacoes --tribunal TRF1 --inicio "$(date -d '-1 day' +%F)" --fim "$(date +%F)" >/dev/null
fi
echo "Fumaça ok."
