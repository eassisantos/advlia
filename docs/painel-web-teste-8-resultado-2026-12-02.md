# Resultado do passo 8 (8.1 a 8.4) na conta `claude`, 02/12/2026

Plugin `adv` 0.64.0 (atualizado pela rotina `scripts/instalar-em-conta.sh`; `adv ajuda` mostra 0.64.0). Node 24.
Só o escritório de teste (`internos/advocacia/escritorio-teste`). `servidor.mjs conferir`: todas as linhas `ok`,
`Tudo bate.` Painel ligado à mão em `http://127.0.0.1:8787`, testado no Chrome do computador.

## Bloqueio geral do 8.2 e do 8.4

- **O serviço `adv-whatsapp` não está instalado nesta máquina** (`Unit adv-whatsapp.service could not be found`) e o
  arquivo das chaves tem `WHATSAPP_*` e `ANTHROPIC_API_KEY` **vazias**. Não há número de teste da Meta configurado nem
  webhook público. Por isso nada foi entregue a aparelho nenhum.
- Para testar o lado do painel, criei um contato **fictício** com `adv whatsapp simular` (modelo falso, sem rede). O que
  depende do serviço e do aparelho ficou **não testado** (abaixo).
- Para fazer o resto, a conta `claude` precisa primeiro instalar o serviço B (LEIA-ME de `whatsapp/servico/`) com o
  número de teste do app da Meta, e o dono precisa estar com o aparelho de teste em mãos.

## 8.1 Pessoas no painel: funcionou

| Item | Resultado |
|---|---|
| Ajustes › Pessoas › Nova pessoa | ok. O login é sugerido a partir do nome (`teste.equipe`); a senha provisória é gerada no navegador |
| Primeiro acesso (sessão separada) | ok: abre só "Crie a sua senha"; a API responde 403 `trocar_senha` até criar; depois, 200 |
| Situação | "Primeiro acesso pendente" some depois que a pessoa cria a senha |
| Mudar o papel | ok; a sessão aberta da pessoa cai (401) |
| Redefinir a senha | ok; a sessão cai, a senha antiga deixa de valer e a provisória nova leva de volta a "Crie a sua senha" |
| Remover | ok; o login passa a dar 401 |
| `usuarios.json` | 600; `grep` das duas senhas provisórias (com e sem hífen) dá 0 |

Observação: depois de Remover, o diálogo de confirmação apareceu na segunda tentativa. Na primeira, o clique caiu
fora do menu porque a linha mudou de altura depois de Redefinir. É detalhe de teste, não defeito.

## 8.2 Envio pela equipe

| Item | Resultado |
|---|---|
| Reiniciar `adv-whatsapp` | **não feito**: o serviço não existe |
| Mensagem do aparelho aparecer no painel | **não testado** (feito com contato fictício simulado) |
| Assumir, Enviar… | ok: o diálogo mostra a prévia e "Janela aberta até…" |
| Desfazer | ok: "Mensagem tirada da fila: não vai ser enviada."; `envios_pendentes` vazio. **Achado:** a caixa de resposta fica vazia depois do Desfazer, então o texto se perde (seria melhor devolver o texto à caixa) |
| Chegar em 1 a 2 min com "Enviada por <nome>" | **não testado** (sem serviço) |
| Guardas: equipe com "Os honorários são R$ 1.500" | recusado (409, valor em dinheiro) ✔ |
| Guardas: advogada com o mesmo texto | passa (200, posto na fila e cancelado em seguida) ✔ |
| Guardas: "Garantimos o benefício" | recusado para as duas ✔ |
| Janela fechada / `retomar_atendimento` | **não testado** (sem serviço, sem contato com mais de 24 h) |
| `journalctl -u adv-whatsapp` | **não testado** (sem serviço). O log do **painel** tem só método, caminho, ação, status e login; nenhum texto de mensagem |

**Achado de texto:** a recusa da equipe diz "O texto tem o que a equipe **pode** dizer ao cliente: …". Parece faltar um
"não" (a da advogada diz "o que ninguém pode dizer").

## 8.3 Chaves pelo painel

| Item | Resultado |
|---|---|
| Ajustes › Integrações › Chaves das APIs | ok: cada variável mostra só "preenchida" ou "vazia" |
| Gravar `DADOS_GOV_TOKEN` | **Achado:** pela tela não dá. Variável do catálogo que o ADV não usa fica escondida até estar preenchida ("As do catálogo … ficam escondidas"), então o passo 8.3.2 do roteiro não se faz como está escrito. Gravei pela mesma ação da tela (`/api/acao` `chave`, sessão da advogada, localhost): 200 |
| Arquivo das chaves | 600; a linha certa com o valor; nomes, ordem e todas as outras linhas idênticas ao backup |
| Valor na tela ou no HTML | não aparece; depois de gravar, a variável aparece como "preenchida" com o botão Trocar |
| Valor no log | 0 ocorrências no log do servidor. `~/.cache/adv/painel-web.log` não existe porque o painel foi ligado à mão (saída no terminal), não pelo `/adv` |
| Apagar (gravar vazio pela tela, Trocar › Gravar) | ok: "apagada do arquivo das chaves"; o arquivo ficou byte a byte igual ao de antes |
| Pelo celular (Tailscale) | **não testado no celular**: o Tailscale não está instalado nesta máquina. Simulei o proxy (Host `.ts.net` + `X-Forwarded-For`): `/api/chaves` responde `local: false` e gravar dá 403 "Chave só se grava no próprio computador do escritório"; o arquivo não muda. O texto da tela para esse caso existe no `app.js` ("Só no próprio computador do escritório: …"), mas não foi visto num celular |
| Reiniciar `adv-whatsapp` | não se aplica (nenhuma chave do serviço foi trocada) |

Outro achado: o cartão "WhatsApp (serviço do escritório)" em Integrações diz **"Configurado"** com todas as variáveis
`WHATSAPP_*` vazias e sem serviço instalado. Parece olhar só o `atendimento/config.json`.

## 8.4 Agendada e avaliação

| Item | Resultado |
|---|---|
| Enviar… › Agendar | ok. O campo vem com amanhã, mesmo horário (mín. +5 min, máx. +30 dias); mudei para +10 min |
| "Agendada para…" na conversa | ok, com quem agendou e "Cancelar o agendamento" |
| Cancelar e agendar de novo | ok; fica em `envios_pendentes` com `agendada: true` e `liberar_em` |
| Chegar no horário | **não testado** (sem serviço) |
| `whatsapp config --campo avaliacao.pedir --valor sim` | ok (`avaliacao.pedir: true`) |
| Resolver com "Pedir a avaliação" | ok: a caixa vem marcada; entra na fila um envio `tipo: avaliacao`. Layout: o quadradinho fica numa linha e o rótulo na de baixo |
| Pergunta chegar, "4 - teste", "Obrigado pela avaliação!", nota no Relatório | **não testado** (sem serviço nem aparelho) |

## Estado deixado

- Escritório de teste: usuárias `advogada` e `equipe` (teste) em `.painel-web/`; `teste.equipe` removida; um contato
  fictício simulado com uma mensagem agendada e um pedido de avaliação na fila (não saem sem o serviço);
  `avaliacao.pedir` ligado (desligar se o dono preferir).
- Arquivo das chaves igual ao de antes (backup em `backups/_sensivel/`).
- Servidor do painel desligado no fim.
