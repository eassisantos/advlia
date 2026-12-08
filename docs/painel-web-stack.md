# Painel web do ADV: recomendação de stack

Pesquisa e recomendação, 01/12/2026. Nada foi instalado nem alterado no plugin.

## 1. Recomendação

**Servidor HTTP mínimo em Node 22 (`node:http`, zero dependências) numa pasta `painel-web/`, servindo uma página HTML/JS estática (sem build) que lê tudo chamando `adv … --json`, atualiza por SSE e acessa-se por navegador no computador do escritório ou no celular via rede local/HTTPS.**

## 2. Comparação

| Critério | A. Node `node:http` + HTML/JS leve | B. SSR (Hono/Fastify/Astro) | C. SPA React + Vite | D. App local (Tauri/Electron) |
|---|---|---|---|---|
| Instalar e manter | Melhor: `node painel-web/servidor.mjs`, sem `npm install` | Bom: 1 a 3 pacotes, `npm install` | Pior: build, centenas de pacotes, atualizações | Pior: instalador por sistema, Rust (Tauri) ou 150 MB (Electron) |
| Segurança e LGPD | Boa: superfície mínima, nada de terceiros; autenticação e cabeçalhos escritos à mão (pequenos) | Boa: middlewares prontos (CSRF, cookies) | Boa no servidor, mas a cadeia de dependências do front é grande | Boa (tudo local), mas não serve a 3 pessoas |
| Tempo real | SSE nativo, 20 linhas | SSE/WebSocket com plugin | Igual, mais código | Possível, sem ganho |
| Alerta sonoro | Web Audio + Notification, igual em todas | Igual | Igual | Melhor em segundo plano (som nativo), único ganho real |
| Celular | Sim (página responsiva; instalável como PWA) | Sim | Sim | Não (só no computador) |
| Reaproveita `adv --json` | Total: `execFile` e repassa | Total | Total | Total |
| Dependências | 0 | 5 a 50 pacotes | 200 a 400 pacotes | 1 a 2 grandes (Electron ~150 MB) |

Por que A: o `adv painel --web --json` devolve em ~0,1 s (16 KB no escritório de teste) tudo o que a tela precisa; o servidor só repassa. O volume (1 a 3 usuários, dezenas de casos) não justifica framework. Ganha em instalar e manter (a advogada nunca roda `npm`), mantém o repositório sem pilha pesada e a superfície de ataque é pequena. B (Hono) é o plano de reserva se a autenticação à mão crescer demais. C e D resolvem problemas que não temos; D ainda exclui o celular.

## 3. Arquitetura

- **Leitura:** o servidor chama `node ferramentas/adv.mjs painel --web --json` (e `whatsapp conversa --contato X --json`, `documentos`, `caso`) com `execFile`, sem shell, com argumentos validados contra lista fechada. Não importa `lib/`: o `--json` é o contrato já testado e é o mesmo que o painel lateral usa. Resultado em cache de 2 a 5 s para não rodar o `adv` por aba aberta.
- **Tempo real:** SSE (`/eventos`). Um laço no servidor roda o `adv` a cada 5 a 10 s, compara com o último estado (hash por item) e emite só eventos novos (`prazo_urgente`, `cliente_precisa_de_pessoa`, `contrato_assinado`, `documento_novo`). O navegador reconecta sozinho; se o SSE cair, recai em polling de 15 s. Não precisa de WebSocket.
- **Escrita:** só por `POST` que chama o comando `adv` correspondente (`whatsapp aprovar --proposta|--contrato`, `assumir`, `devolver`, `resolver`, `caso`...), nunca grava arquivo direto. Lista fechada de ações; o painel nunca envia mensagem ao cliente (regra do plugin).
- **Aprovação da advogada:** botão APROVAR mostra o texto/arquivo exato (hash SHA-256 na tela), pede confirmação e executa `adv whatsapp aprovar … --por <usuário autenticado>`. O registro (quem, quando, hash do documento aprovado) fica no caso/atendimento pelo próprio `adv`, e o serviço do WhatsApp só envia o que está aprovado. Se o arquivo mudar depois do clique, o hash não confere e a aprovação é recusada.
- **Futuro:** ZapSign e backup no Drive entram como novos campos no `--json` do `adv` (estado de assinatura/backup); o painel só exibe.

## 4. Segurança

- **Autenticação:** usuário e senha por pessoa (hash `crypto.scrypt`, arquivo no escritório fora do repositório, `0600`), sessão em cookie `HttpOnly; Secure; SameSite=Strict`, expira em 12 h, bloqueio após tentativas erradas. Papéis: advogada aprova; equipe só lê e assume/devolve. Alternativa para só localhost: token aleatório gerado na instalação.
- **Verificação em duas etapas** (0.89.0; decisão do dono, 03/12/2026: opcional para todos): código de 6 dígitos de um
  aplicativo autenticador (TOTP, RFC 6238, HMAC-SHA1, 30 s, janela de ±1 passo; `painel-web/servidor/duas-etapas.mjs`,
  sem dependência nem serviço de fora). Com ela ligada, a senha certa dá só um passo pendente (5 minutos, do mesmo
  endereço, uma vez); a sessão nasce com o código, e o erro conta nas mesmas tentativas da senha. Código já usado é
  recusado. 8 códigos de recuperação de uso único, mostrados uma vez e guardados só como hash. Ligar derruba as outras
  sessões; trocar a senha não desliga. Desligar: a pessoa, com um código; a advogada, por outra pessoa (Pessoas e
  papéis); perdeu tudo, inclusive a advogada: `node painel-web/servidor.mjs usuario duas-etapas-desligar <login>`.
  Sem QR code por ora (o painel não tem dependência para gerar): a chave aparece em texto ("Inserir chave de configuração").
- **Aparelhos conectados** (Minha conta): navegador e sistema, endereço, quando entrou e o último uso de cada sessão;
  "Sair dos outros aparelhos" derruba todas menos a atual. As sessões vivem na memória do servidor.
- **Rede:** padrão `127.0.0.1`. Para celular e equipe: LAN com HTTPS (Caddy ou `tailscale serve`/VPN próprios, sem passar dado por nuvem de terceiros) ou proxy reverso no servidor Linux. Nunca porta aberta na internet sem HTTPS e sem autenticação. Celular fora do escritório: só por VPN (WireGuard/Tailscale). Incerto: qual a melhor opção para a advogada instalar sozinha; definir com o escritório.
- **Logs:** só método, caminho, status e usuário; nada de corpo de requisição, nome, CPF, telefone nem conteúdo de conversa; ids de caso/contato já são apelido ou hash. Erros do `adv` registram o código, não a saída.
- **CSRF:** `SameSite=Strict` mais token por sessão num cabeçalho em todo `POST`, verificação de `Origin`; ações só por `POST`; `Content-Security-Policy` restrita (sem script de terceiros, sem fontes ou CDN externos), `X-Frame-Options: DENY`.
- **Outros:** sem `eval`/`innerHTML` com texto de conversa (usar `textContent`; mensagem de cliente é dado hostil); validar `id` de caso e contato por expressão fechada para evitar `../`; limitar tamanho de corpo; documentos só por rota com checagem de caminho dentro da pasta do caso.
- **Online agora** (pedido do dono, 07/12/2026; padrão do LíderHub; `servidor/presenca.mjs`, rota `/api/online`, teste
  `painel-web-presenca`): avatares de quem está no painel no canto superior direito, depois do sino (até 3 sobrepostos e
  "+N"); passar o mouse ou clicar abre "Online agora" com cada pessoa, o ponto do status (Disponível, Em pausa, Offline,
  escolhido no menu da conta) e "· você". O avatar da barra lateral é só a própria conta, com o ponto. Só na memória do
  servidor (nada em disco nem no backup); online = pedido com sessão nos últimos **150 s** (a tela pergunta a cada 30 s,
  também em segundo plano); "Offline" some da lista dos outros; Sair tira na hora. Vai à tela só nome, papel e status:
  nada de login, aparelho ou endereço.

- **Conectar o Claude** (0.150.0; `servidor/login-claude.mjs`, rotas `/api/claude*`, teste `painel-web-login-claude`): o
  painel roda `claude auth login`, mostra o endereço e entrega ao CLI o código colado. A senha é digitada só no site do
  Claude; o código vale só para a tentativa em andamento (10 min) e não é gravado nem registrado. Só a advogada e só no
  próprio computador (localhost, sem proxy), como a colagem de chaves. Desconectar só no Docker (fora dele, o login é o
  do Claude Code da pessoa).
- **Esqueci minha senha** (0.148.0; sem e-mail nem SMS, o ADV não envia mensagem): na tela de entrada, `/esqueci` pede
  o login, um **código de recuperação da senha** e a senha nova. A pessoa gera 8 códigos em Minha conta › Recuperar a
  senha, com a senha atual; aparecem uma vez, ficam só como hash e valem uma vez cada. Erro não diz se o login existe e
  conta nas mesmas tentativas do login (5 em 15 minutos). Recuperar derruba as sessões e **não** desliga as duas etapas.
  São códigos diferentes dos do celular. Quando outra pessoa define a senha (advogada ou terminal), os códigos caem.
- **Sem código:** a equipe pede à advogada (Ajustes › Pessoas › redefinir a senha). A advogada sem outra advogada
  redefine pelo terminal do computador do escritório, repetindo o nome (o comando pede a senha duas vezes):
  `node painel-web/servidor.mjs usuario novo <login> --papel advogada --nome "Nome" --escritorio <pasta>`
  No Docker: `docker exec -it adv-painel node /app/painel-web/servidor.mjs usuario novo <login> --papel advogada --nome "Nome" --escritorio /dados/escritorio`

## 5. Alerta sonoro

- **Limites do navegador:** o som só toca depois de um gesto do usuário na página (autoplay bloqueado); aba em segundo plano tem temporizadores atrasados (1 por segundo ou pior) e no celular o navegador pode suspender a página com a tela apagada; som com a aba fechada exige Web Push (precisa de HTTPS e serviço de push do navegador, que passa por terceiros: só metadados, sem texto de cliente).
- **Solução:** tela inicial com botão "ATIVAR ALERTAS" (o gesto que destrava o `AudioContext`); sons gerados por Web Audio (tons curtos, sem arquivos de áudio, sem direitos autorais) ou 4 arquivos `.mp3` curtos locais; o SSE entrega o evento mesmo em segundo plano (conexão aberta não é atrasada como timer), e o som toca no manipulador do evento. Acompanham o som: `Notification` (sem dado de saúde), título da aba piscando (`(3) ADV`) e `navigator.vibrate` no celular. Aviso visível se o som estiver suspenso, com botão para reativar. Para uso realista, deixar a aba do painel fixada no computador do escritório.
- **Som por tipo (configurável em Configurações, com teste):**

| Evento | Som | Volume | Repete |
|---|---|---|---|
| Prazo urgente / vencido | dois tons descendentes, grave | alto (0,9) | a cada 60 s até reconhecer |
| Cliente precisa de pessoa (urgente) | campainha de 3 notas | alto (0,8) | 1 vez, repete em 5 min se sem resposta |
| Cliente precisa de pessoa (normal) | 2 notas suaves | médio (0,5) | não |
| Contrato assinado | acorde ascendente curto | médio (0,6) | não |
| Documento novo | clique/“plim” breve | baixo (0,3) | não (agrupa em 10 s) |

  Volume mestre e silêncio por horário (ex.: fora do expediente só prazo urgente).
- **Incerteza:** comportamento em iPhone (Safari suspende a página e o Web Push só vale para PWA instalada) varia por versão; testar no aparelho real antes de prometer.

## 6. Plano em 3 fases

| Fase | Entrega | O que prova que funcionou |
|---|---|---|
| 1. MVP só leitura | Servidor, login, visão do escritório (casos por etapa, prazos, gargalos), fila e conversa do WhatsApp, documentos por caso, layout de celular | Advogada abre pelo celular na rede local e confere que os números batem com `adv painel`; teste automatizado compara o JSON servido com o do `adv`; nenhum `npm install`; log sem dado de cliente (teste procura CPF e nome fictício) |
| 2. Aprovações | Aprovar proposta e pacote de contratação (contrato, procurações, termo LGPD) com hash, papéis, assumir/devolver/resolver, CSRF | Aprovar no painel gera o mesmo registro que `adv whatsapp aprovar`; aprovação sem login ou da equipe é recusada; arquivo alterado depois do clique é recusado; teste de CSRF falha como deve |
| 3. Alertas e integrações | SSE com detecção de eventos, sons por tipo e volume, notificações, estado de assinatura (ZapSign) e backup (Drive) via novos campos do `adv --json` | Cada tipo de evento fictício toca o som certo no computador e no celular; evento chega com a aba em segundo plano; reconexão do SSE após queda do servidor; assinatura e backup aparecem sem o painel conhecer a API |

## 7. O que NÃO fazer

- Não usar React/Vite/Next, banco de dados ou ORM agora: os arquivos JSON/Markdown continuam sendo a fonte; o painel não guarda estado próprio além de sessões e preferências de som.
- Não importar `lib/` nem ler/escrever os arquivos do escritório direto: sempre pelo `adv`, para manter guardas e testes.
- Não expor o servidor na internet aberta, não usar nuvem de terceiros (hospedagem, analytics, fontes ou CDN, Firebase, push com texto) para dado de cliente.
- Não enviar mensagem ao cliente pelo painel nem aprovar sem mostrar o texto exato e quem aprovou.
- Não pôr segredo (chaves da Meta, ZapSign) no painel; ele não lê o arquivo de chaves.
- Não usar Electron/Tauri; não guardar senha em texto nem sessão em `localStorage`; não colocar nome ou conteúdo de conversa em log, título de notificação ou URL.
- Não prometer alerta sonoro com a aba fechada ou celular bloqueado sem teste no aparelho.

## Incertezas honestas

Medi só o tempo do `adv painel --web --json` (0,1 s) no escritório de teste; com centenas de casos pode subir e exigir cache maior. A detecção de eventos por comparação de estado pode perder o que muda e volta entre dois ciclos; se isso importar, o `adv`/vigia deve gravar um registro de eventos. HTTPS na LAN e acesso remoto seguro pelo celular dependem da infraestrutura do escritório e são o ponto mais frágil de instalação por uma advogada sem apoio técnico.
