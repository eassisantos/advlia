# Método: consultar portais com login (Meu INSS e tribunais)

**Quando usar:** buscar no Meu INSS o CNIS, os pedidos, as exigências, a carta ou o processo administrativo; ou, num
tribunal (PJe, eproc, e-SAJ), os autos de um processo do caso.
Só na conta `claude`, com o Claude in Chrome, só leitura. Regras, telas e o que nunca clicar: referência `portais`.

1. **Antes:** `adv caso status --caso <pasta>`; confira na ficha que há procuração eletrônica (o cliente cadastrou no
   gov.br). Sem ela, pare: oriente a advogada a pedir ao cliente (passo a passo na referência).
2. **Navegador:** carregue as ferramentas do Claude in Chrome numa chamada só; `tabs_context_mcp`; abra uma aba nova e vá
   a `https://meu.inss.gov.br`.
3. **Login é da pessoa:** em qualquer tela de login, senha, código, captcha ou escolha de conta, **pare** e diga:
   "Faça o login no Meu INSS com o seu gov.br e escolha Acessar como Procurador e o segurado; me avise quando terminar."
   Nunca digite nem preencha esses campos.
4. **Confira o segurado:** o nome na tela tem de ser o do cliente do caso. Diferente: pare e avise.
5. **Leia só o pedido** (tabela da referência): CNIS em PDF, pedidos e exigências, carta, processo, pagamentos. Só
   navegação e download; nenhum botão da lista "nunca clicar".
6. **Exigência aberta:** diga primeiro, com a data da tela; `adv caso prazo --caso <pasta> --descricao "exigência do INSS
   (Meu INSS)" --vencimento <data>` (provisório até a advogada conferir).
7. **Downloads:** mova cada arquivo de `~/Downloads` para `<caso>/documentos/00-recebidos/` na hora e confirme que saiu de
   Downloads. Depois, `adv:organizador-documental` e, com CNIS novo, `adv cnis ler` e `adv:analista-documental`.
8. **Registre:** `adv caso anotar --caso <pasta> --texto "Meu INSS consultado: <o que foi baixado ou visto>"`. Feche a aba.

Resposta à advogada: tabela do que foi visto e baixado (documento, data, onde ficou), a exigência se houver, e o que falta.

**Tribunal (PJe, eproc, e-SAJ):** os passos 2 a 8 valem, com o endereço do tribunal (referência `portais`; o que ainda não
está lá, pergunte à advogada e anote na tabela de endereços confirmados). Consulte pelo número CNJ do caso. **Nunca abra
expediente ou intimação pendente** (pode registrar a ciência e começar o prazo): intimação é pelo DJEN. Certificado A3:
a pessoa conecta o token e digita o PIN.

