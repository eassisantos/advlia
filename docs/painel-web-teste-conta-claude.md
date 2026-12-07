# Roteiro: testar o painel web do ADV na conta `claude`

Para a conta `claude` executar (a `claude1` não acessa o escritório real nem a rede do escritório). Prova da demanda:
os números batem com o `adv painel` no escritório de teste, e o dono aprova o uso no computador e no celular.
Duração: cerca de 30 minutos. **Só o escritório de teste.** O escritório real fica para depois do sinal verde do dono.

A Lia (assistente do painel) tem roteiro próprio: `docs/teste-lia-conta-claude.md`.

## 1. Preparar

1. Plugin `adv` na versão **0.64.0** ou mais nova: a primeira linha de `node ferramentas/adv.mjs ajuda` mostra a versão
   (atualize pela rotina de instalação da conta, `scripts/instalar-em-conta.sh`).
2. Node 22 ou mais novo (`node -v`). Nenhum `npm install`: o painel não tem dependência.
3. Defina a pasta do escritório de teste. Os comandos abaixo usam `ESC=<pasta do escritório de teste>`.

## 2. Conferir os números (prova da fase 1)

```bash
node painel-web/servidor.mjs conferir --escritorio "$ESC"
```

Esperado: todas as linhas `ok` e a última linha `Tudo bate.` (sai 0). A saída só tem contagens, sem nome de cliente,
e pode ser colada no relatório. Linha `DIFERENTE`: pare e mande a saída inteira.

## 3. Criar os usuários

```bash
node painel-web/servidor.mjs usuario novo advogada --nome "Advogada (teste)" --papel advogada --escritorio "$ESC"
node painel-web/servidor.mjs usuario novo equipe --nome "Equipe (teste)" --papel equipe --escritorio "$ESC"
```

A senha é pedida no terminal (10 caracteres ou mais) e fica em `$ESC/.painel-web/usuarios.json` (0600, `scrypt`).
Não use a senha de nenhuma outra conta.

## 4. No computador

```bash
node painel-web/servidor.mjs --escritorio "$ESC"        # http://127.0.0.1:8787
```

Ou, com `adv config --escritorio "$ESC"`, digite `/adv` no Claude Code: ele liga o mesmo servidor e abre o navegador
(saída em `~/.cache/adv/painel-web.log`).

Confira, entrando como `advogada`:

| Tela | O que conferir |
|---|---|
| Hoje | números do topo e "Foco agora" fazem sentido para o escritório de teste |
| Funil | casos nas etapas certas; Kanban, Lista e Relatório; Filtrar (campo → valores) e salvar uma visualização |
| Caso | abra 2 casos (painel lateral sobre o Funil): prazos, documentos, decisões, linha do tempo e a coluna de campos; Esc fecha |
| Caso › Contrato | num caso com pacote aprovado ou enviado (sandbox): situação, quem falta assinar e histórico batem com `adv assinatura status`; nenhum token na tela |
| Conversas | se houver contato de teste: fila, conversa e resumo do caso |
| Prazos › Agenda | compromissos e prazos dos 14 dias; "Conferi o prazo" num prazo de teste; Semana e Mês mostram os mesmos itens nos dias certos; filtro por pessoa |
| Sino e conta | o sino anota um evento novo (ex.: um prazo de teste ficando urgente); o menu do avatar troca o tema e sai |
| Produção | etapas, gargalo e atrasados |
| Prazos › Intimações | última leitura da vigia, avisos e prazos vindos do DJEN batem com `adv vigia alertas` |
| Funil › Relatório | abas Visão geral, Equipe e Desfechos; período (30 dias, este mês, personalizado) por entrada e por encerramento; os desfechos batem com `adv producao` |
| Ajustes | Escritório, Pessoas e papéis, Metas e limites batem com `adv config` |
| Ajustes › Alertas e sons | ligue no sino, troque um som, ▶ Testar toca, Salvar guarda; com um evento novo (ex.: um prazo de teste ficando urgente) o som toca na próxima releitura |
| Ajustes › Escritório, Metas e Atendimento | como advogada: [Editar] → mude um campo → Salvar; ligue e desligue um interruptor; em Metas, mude uma meta e [Salvar alterações]; `adv config` mostra o novo valor. Como equipe: sem [Editar] e interruptores desligados |
| Aprovações | abra um item e confira se o texto é o do arquivo; aprove **só** em caso de teste |
| Registro | a aprovação aparece com o hash |
| Sair e entrar como `equipe` | os botões de aprovar ficam desligados ("Só a advogada aprova") |

O log do terminal deve ter só método, caminho, status e login, sem nome de cliente nem texto.

## 5. No celular, atrás de HTTPS

O servidor continua preso a `127.0.0.1`, e o Tailscale faz o HTTPS:

```bash
node painel-web/servidor.mjs --escritorio "$ESC" --https     # cookie com Secure
tailscale serve --bg 8787                                     # sintaxe das versões recentes; confira com: tailscale serve status
```

No celular (no Tailscale), abra o endereço `https://<máquina>.<tailnet>.ts.net` que o `tailscale serve status` mostra.
Repita a tabela do passo 4 no celular e confira também:
- a barra inferior;
- as abas da seção;
- uma coluna por vez nas Conversas e nas Aprovações;
- o tema escuro;
- girar a tela.

Se o login mostrar "Pedido recusado", anote. É a conferência de origem atrás do proxy e se resolve no código.

**Não use `--rede`** neste teste: ele abre a porta na rede local sem HTTPS.

## 6. Devolver para a `claude1`

Mande, sem dado de cliente:
- a saída do passo 2;
- o que funcionou e o que não funcionou em cada tela, no computador e no celular (modelo do aparelho e navegador);
- prints só do escritório de teste.

## 7. Desligar

`Ctrl+C` no servidor e `tailscale serve reset`. Os usuários de teste ficam em `$ESC/.painel-web/`. Para apagar:
`node painel-web/servidor.mjs usuario remover <login> --escritorio "$ESC"`.

## 8. Pessoas, envio pela equipe, chaves, agendada e avaliação (0.62.0 a 0.64.0)

Decisões do dono de 02/12/2026. Só com o **escritório de teste**, o **número de teste do app da Meta** e um destinatário
cadastrado como número de teste no app. Nada para cliente real até o sinal verde do dono.

### 8.1 Pessoas no painel (0.62.0)

1. Entre como `advogada` no computador (`http://127.0.0.1:8787`) e vá a Ajustes › Pessoas › **Nova pessoa**.
2. Cadastre "Teste Equipe (fictício)" como Equipe. Copie a senha provisória; ela não aparece de novo.
3. Numa janela anônima, entre com o login e a senha provisória. Deve abrir só "Crie a sua senha"; crie uma.
4. Volte como `advogada`: a coluna Situação deixa de mostrar "Primeiro acesso pendente". Teste **Mudar o papel**,
   **Redefinir a senha** (a sessão anônima cai) e **Remover**.
5. Confira que `$ESC/.painel-web/usuarios.json` não tem a senha provisória em texto: `grep -c '<senha copiada>' …` dá 0.

### 8.2 Envio pela equipe (0.63.0)

1. Atualize o plugin onde o serviço do WhatsApp roda e reinicie: `sudo systemctl restart adv-whatsapp`. Sem isso, o
   serviço antigo não conhece a resposta da equipe nem o minuto de desfazer.
2. Do aparelho de teste, mande uma mensagem ao número de teste. A conversa aparece no painel.
3. No painel, **Assumir**, escreva a resposta e **Enviar…**. O diálogo mostra a prévia e "Janela aberta até…".
4. Clique em **Desfazer** no aviso: a mensagem some da fila e **não chega** ao aparelho.
5. Envie de novo e espere: em cerca de 1 a 2 minutos ela chega. Na conversa aparece "Enviada por <nome>".
6. Como `equipe`, tente "Os honorários são R$ 1.500": deve ser recusado. Como `advogada`, o mesmo texto passa.
   "Garantimos o benefício" é recusado para as duas.
7. Janela fechada: com um contato de teste que escreveu há mais de 24 h, envie. Deve sair o convite
   `retomar_atendimento` (rotina `adv-lembretes`, ou `node whatsapp/servico/lembretes.mjs --seco` para ver) e a
   resposta só depois que o aparelho responder.
8. `journalctl -u adv-whatsapp` deve ter só ids e eventos ("aprovado enviado … resposta"), **nunca o texto**.

### 8.3 Chaves pelo painel (0.63.0)

1. No **próprio computador** (`http://127.0.0.1:8787`), como `advogada`: Ajustes › Integrações › Chaves das APIs.
   Cada variável mostra só "preenchida" ou "vazia".
2. Grave uma chave de teste numa variável do catálogo que o ADV não usa: abra **Outras APIs do catálogo** no fim da
   seção (0.64.1) e use, por exemplo, `DADOS_GOV_TOKEN` com o valor `teste-0630`. Confira:
   - o arquivo das chaves (`adv chaves`) ficou com permissão 600 e a linha certa;
   - as outras linhas não mudaram;
   - a tela não mostra o valor;
   - `~/.cache/adv/painel-web.log` não tem o valor.
   Depois apague: grave vazio.
3. Pelo celular (Tailscale, passo 5), a mesma tela mostra "Só no próprio computador do escritório" e não deixa gravar.
4. Trocou uma chave do serviço (WhatsApp ou Anthropic)? Reinicie `adv-whatsapp` para valer lá.

### 8.4 Agendada e avaliação (0.64.0)

1. Numa conversa de teste assumida, **Enviar… › Agendar** para daqui a 10 minutos. A conversa mostra "Agendada
   para…"; cancele e agende de novo; ela chega no horário (com a janela aberta).
2. `adv whatsapp config --campo avaliacao.pedir --valor sim --escritorio "$ESC"`. Com a conversa recente, **Resolver**
   com "Pedir a avaliação" marcado: a pergunta chega em 1 a 2 minutos. Responda "4 - teste" do aparelho: chega
   "Obrigado pela avaliação!" e o Relatório do atendimento mostra a nota. Desligue depois, se o dono preferir.

### 8.5 Devolver para a `claude1`

O que funcionou e o que não funcionou em 8.1 a 8.4, sem número de telefone, texto de cliente nem valor de chave.
