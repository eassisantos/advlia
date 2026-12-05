# Google Agenda: como configurar (passo a passo)

Montado a partir do código do ADV (`ferramentas/lib/fontes/google.mjs`). São quatro variáveis no arquivo das chaves
(`~/segredos/adv.env`, ou o que `adv chaves` mostrar): `GOOGLE_CLIENT_ID`, `GOOGLE_CLIENT_SECRET`, `GOOGLE_REFRESH_TOKEN`
e `GOOGLE_AGENDA_ID`. O escopo é só `calendar.events` (ler e gravar eventos), e o ADV nunca apaga eventos. Tudo na conta
`claude`. Regras do envio (título, privacidade, sem duplicar): referência `apis`, seção Google Agenda.

## 0. Antes de começar

- Use a conta Google cuja agenda o escritório vai usar. O teste acontece numa agenda separada, dentro dessa mesma conta.
- Os valores vão direto no arquivo das chaves, pelo editor (ex.: `nano ~/segredos/adv.env`). **Nunca cole esses valores
  no chat**, no painel ou em arquivo do projeto.

## 1. Agenda de teste

1. Abra `calendar.google.com` e clique em **Outras agendas → + → Criar nova agenda**. Dê o nome **ADV teste**.
2. Vá em **Configurações da agenda ADV teste → Integrar agenda** e copie o **ID da agenda** (algo como
   `xxxx@group.calendar.google.com`).
3. No arquivo das chaves, preencha `GOOGLE_AGENDA_ID=<esse ID>`. Se ficar vazio, o ADV usa a agenda principal, e no teste
   ela não deve ser tocada.

## 2. Projeto e API no Google Cloud

1. Abra `console.cloud.google.com` e crie um projeto novo (sugestão: `adv-escritorio`).
2. Vá em **APIs e serviços → Biblioteca**, procure **Google Calendar API** e clique em **Ativar**.

## 3. Tela de consentimento (a principal armadilha)

1. Vá em **APIs e serviços → Tela de consentimento OAuth** (ou **Google Auth Platform → Branding**).
2. Escolha o tipo de usuário **Externo** se a conta é Gmail. Se for Google Workspace, dá para escolher **Interno** e pular
   o passo 6 abaixo.
3. Preencha o nome do app (**ADV Escritório**), o e-mail de suporte e o e-mail do desenvolvedor.
4. Em **Acesso a dados / Escopos**, adicione `https://www.googleapis.com/auth/calendar.events`.
5. Em **Público-alvo**, coloque o seu e-mail como usuário de teste.
6. ⚠️ **Publique o app:** **Público-alvo → Publicar app → Em produção**. Com o app em "Teste", o Google invalida o refresh
   token em 7 dias e a agenda para de funcionar sem aviso. Em produção sem verificação, o Google mostra a tela "app não
   verificado" na autorização. Isso é normal para uso próprio: clique em **Avançado → Acessar ADV Escritório**. Não precisa
   pedir verificação.

## 4. Cliente OAuth

1. Vá em **APIs e serviços → Credenciais → Criar credenciais → ID do cliente OAuth**.
2. Escolha o tipo **Aplicativo da Web** (nome: `adv-playground`).
3. Em **URIs de redirecionamento autorizados**, adicione exatamente `https://developers.google.com/oauthplayground`.
4. Clique em **Criar**. Copie o **ID do cliente** e a **Chave secreta** para `GOOGLE_CLIENT_ID` e `GOOGLE_CLIENT_SECRET` no
   arquivo das chaves.

## 5. Refresh token pelo OAuth Playground

1. Abra `developers.google.com/oauthplayground`.
2. Clique na engrenagem ⚙ (canto superior direito) e marque **Use your own OAuth credentials**. Cole ali o ID e a chave do
   passo 4.
3. Em **Step 1**, no campo "Input your own scopes", digite `https://www.googleapis.com/auth/calendar.events` e clique em
   **Authorize APIs**. Entre com a conta do escritório e aceite (passando pela tela "não verificado").
4. Em **Step 2**, clique em **Exchange authorization code for tokens**. Copie o **Refresh token** (começa com `1//`) para
   `GOOGLE_REFRESH_TOKEN` no arquivo das chaves.
5. Feche a aba do Playground. Ele não guarda o token no servidor, mas não deixe a aba aberta.

Ao final, confira que o arquivo continua com permissão 600: `stat -c %a ~/segredos/adv.env`.

## 6. Teste (só no escritório de teste e na agenda ADV teste)

Rode no terminal da conta `claude`, ou peça ao ADV ("ADV, testa o Google Agenda no escritório de teste"). Nenhum comando
abaixo mostra as chaves. `adv` = `node <pasta do plugin>/ferramentas/adv.mjs`.

```bash
T=/tmp/adv-teste                                     # escritório de teste, gerado pelo próprio plugin
node <pasta do plugin>/testes/dados/escritorio-de-teste.mjs $T

adv agenda google testar                             # conexão e token
adv agenda google listar                             # eventos da agenda ADV teste

# compromisso fictício (o escritório de teste não tem nenhum futuro)
adv agenda add --caso $T/casos/2026-001-joana --tipo pericia_medica \
  --data <uma data futura> --hora 09:00 --local "APS teste" --descricao "teste do ADV"

adv agenda google enviar --escritorio $T             # plano: deve dizer "1 a criar"
adv agenda google enviar --escritorio $T --confirmar # cria na ADV teste
adv agenda google enviar --escritorio $T             # repetir deve dar "1 igual" (sem duplicar)
```

Confira no `calendar.google.com` se a "Perícia médica" apareceu na ADV teste. Depois, apague o evento à mão e o
escritório de teste (`rm -rf /tmp/adv-teste`).

## 7. Depois do teste

- **Não aponte para a agenda real ainda.** O `--escritorio` padrão é o escritório real, e enviar compromissos de clientes
  ao Google depende do **contrato de operador com o Google** (LGPD). Até lá, mantenha `GOOGLE_AGENDA_ID` na ADV teste e não
  rode `enviar --confirmar` sem `--escritorio` do escritório de teste.
- **Para desfazer tudo:** em `myaccount.google.com` → **Segurança → Apps de terceiros com acesso à conta**, remova **ADV
  Escritório**. Isso invalida o refresh token.

## Erros comuns

| Erro | Causa e solução |
|---|---|
| `redirect_uri_mismatch` | o URI do passo 4.3 está diferente, por exemplo com uma barra no fim |
| `invalid_grant` alguns dias depois | o app ficou em "Teste" (volte ao passo 3.6) ou o acesso foi removido; gere um token novo |
| `403 … has not been used` / `disabled` | a Calendar API não foi ativada no projeto certo (passo 2.2) |
