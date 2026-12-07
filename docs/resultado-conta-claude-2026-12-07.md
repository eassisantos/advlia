# Retorno da conta `claude` para a `claude1` (07/12/2026)

Só dados fictícios (escritório de demonstração). Pendências em `pendencias-conta-claude-2026-12-07.md`.

## A. Plugin na conta `claude`: NÃO atualizado (segue 0.123.4)
- `adv-0.146.0.zip`: SHA-256 ok, sem `.env`, `adv ajuda` mostra 0.146.0.
- O zip não tem `.claude-plugin/marketplace.json`, exigido por `scripts/instalar-em-conta.sh`.
- `~/plugins/adv` não existe; o plugin vem de `plugin-claude/adv` (usado também pela `claude1` e pelos timers), cujo git
  não tem o histórico do `adv-docker`.
- Falta: pacote instalável como plugin do Claude Code, ou decidir onde o plugin 0.146.0 deve morar.

## B. Container: feito
`adv-painel adv-painel:0.146.0 (healthy)`, `/entrar` 200, versão 0.146.0. Não precisou voltar. `0.140.0` parado e guardado.

## C. `.env`: nenhuma cópia dos zips fora de `entrega/` e nenhum zip com `.env`
O `.env` não tem senha nem chave. Por precaução, a senha do login `advogada` do painel foi trocada.

## D1. Regra contra gravar
Com `--gravar`: `negados:` lista o comando; nada gravado. Controle: `negados: []`.
(O comando do roteiro usa o caso sem `--caso`; o `adv` responde "Informe --caso".)

## D2. Roteiro da Lia (0.146.0, Chrome desta máquina)
Gasto: US$ 4,92 em 18 respostas.

Itens 1 a 9, 10a, 11 a 17: ok. Item 10: ok (visto depois, propostas antigas mostram "Expirou").
Item 18: ok com binário `.txt` (415); imagem acima de 3 MB não testada.
Log: nenhuma linha com texto de pergunta, resposta ou nome de anexo.

### O que corrigir
1. A Lia chama `adv caso resumo <caso>` sem `--caso`: erro "Informe --caso", contado como "com problema" nas Execuções.
2. Pergunta 1: a resposta cola o relatório do `adv dia` inteiro, com comando (`adv whatsapp conversa --contato …`), e traz
   duas propostas não pedidas. Outras respostas também citam `caso.json` e comandos.
3. Perguntas 1 e 3: tarefa com data de hoje (PPP da Joana) chamada de vencida; o painel conta 2 vencidas.
4. Seção Casos não tem sugestões próprias (repete as do escritório; falta a chave `casos` em `SUGESTOES_LIA`).
5. Rótulos do Hoje não saem em maiúsculas pequenas.
6. Altura de linha da resposta: 22,4 px (esperado 21).
7. Chip do "@" aparece na caixa, não no balão enviado (lá fica o texto "@Cícero").
8. Busca de conversas só olha título e pergunta; "laudo", que está nas respostas, não acha nada.
9. Uso de IA soma o gasto da Lia, mas apagar uma conversa tira o custo dela da soma.
10. Gestão › Agora e Uso de IA ficaram com números antigos até recarregar (8 execuções quando já eram mais).
11. Iniciais de "Equipe (teste, fictício)" saem como "E(".

### Não testado
- Passo 9: botão do microfone presente; gravação não feita (microfone da pessoa). `ditar --verificar`: pronto.
- Passo 10.5: sem janela anônima; equipe testada pela API (`conversas: []`, perguntar 403). "Online agora", pausa e saída
  conferidos na tela da advogada. Cadastro feito por `usuario novo`, não por Ajustes › Pessoas. A frase da doca da equipe
  não foi vista.
- Passo 11: Chrome sem janela a 390 × 844 (ok); sino e menu não testados; tema escuro visto só no computador.
- Medidas do passo 4: tela de cerca de 1260–1280 px, não 1440.

Prints: `prints-lia-2026-12-07/`.
