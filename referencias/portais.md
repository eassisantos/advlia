# Portais com login: consulta pelo navegador (Claude in Chrome)

Só leitura, no Chrome de quem usa, com o login **dessa pessoa**. A automação para em toda tela de login, senha, código de
verificação, PIN de certificado ou captcha e pede que o profissional faça; nunca digita nem contorna. Nunca protocola,
peticiona, assina, junta, cumpre exigência ou altera cadastro. Só o caso pedido (nada de varredura). Só na conta `claude`
(dados reais). Portal muda de tela sem aviso: os nomes de menu abaixo são os conferidos na data e podem variar.

Antes do primeiro uso em cada portal, a pessoa lê os termos de uso do sistema (o ADV não conferiu se algum proíbe
automação no navegador).

## Meu INSS (conferido em 27/11/2026)

**Endereço:** `https://meu.inss.gov.br` (login pelo gov.br).

**Quem acessa e como:** o advogado, com a **própria** conta gov.br (nível prata ou ouro e verificação em duas etapas
ligada), por **procuração eletrônica** que o segurado cadastra na conta gov.br dele ("Procurações Eletrônicas" ›
"Cadastrar Procuração", com o procurador, a validade e os serviços liberados, assinada por código). No Meu INSS, o
advogado entra com o CPF dele e escolhe **"Acessar como Procurador"**. Nunca a senha do cliente. O segurado revoga quando
quiser na conta gov.br. Fontes: [OAB Nacional, orientação sobre a procuração eletrônica](https://www.oab.org.br/noticia/64215/oab-nacional-orienta-advocacia-sobre-acesso-profissional-ao-meu-inss-por-procuracao-eletronica)
e o [passo a passo da OAB](https://s.oab.org.br/arquivos/2026/05/251e8b05-a91d-4a9c-bef2-87b3cdc36c2e.pdf).

**O que a procuração libera:** consultar documentos, serviços, pedidos e benefícios. **Não** permite protocolar
requerimento nem alterar cadastro (fonte acima). Recurso ao CRPS: o procurador precisa estar cadastrado no sistema de
recursos como interessado ([consulta processual do CRPS](https://www.gov.br/previdencia/pt-br/acesso-a-informacao/participacao-social/conselhos-e-orgaos-colegiados/conselho-de-recursos-da-previdencia-social/consulta-processual)).

| O que buscar | Onde no Meu INSS (pode variar) | Salvar como |
|---|---|---|
| CNIS completo | "Extrato de Contribuição (CNIS)" › "Baixar PDF" › **Relações Previdenciárias e Remunerações** ([gov.br](https://www.gov.br/pt-br/servicos/emitir-extrato-de-contribuicao-cnis)) | `cnis` |
| Pedidos e exigências | "Consultar Pedidos" (situação, exigência aberta e prazo dela) | anotação no caso; carta ou exigência em PDF: `carta_inss` |
| Processo administrativo | no pedido, os documentos ou a cópia do processo, quando o portal oferece | `processo_administrativo` |
| Benefícios e pagamentos | "Extrato de Pagamento" e dados do benefício (NB, espécie, DIB) | `extrato_beneficio` |
| Carta de concessão ou indeferimento | no pedido ou no benefício | `carta_inss` |

**Nunca clicar:** "Novo Pedido", "Cumprir Exigência", "Agendar", "Atualizar cadastro", "Cancelar", "Desistir",
"Enviar", "Assinar", nem aceitar termos em nome de alguém. Se só houver caminho por um desses, pare e diga à pessoa.

**Exigência aberta encontrada:** é prazo correndo. Diga antes de tudo, com a data que a tela mostra, e registre com
`adv caso prazo` (prazo provisório até a advogada conferir).

## Arquivos baixados

O navegador baixa em `~/Downloads`. Dado de cliente **não fica em Downloads** (regra comum das contas): logo depois de cada
download, mova para `documentos/00-recebidos/` do caso e confira que saiu de Downloads. Depois, o Organizador documental
classifica (`adv documentos`) e o Analista documental lê o CNIS (`adv cnis ler`).

## Tribunais: PJe, eproc e e-SAJ (conferido em 27/11/2026)

**Para quê:** ler os **autos** (capa, movimentos ou eventos, documentos) de um processo do caso, quando o DataJud não
basta (ele vem sem partes e com atraso) e o documento não chegou pelo cliente. **Intimação não se lê aqui:** use o DJEN
(método `intimacoes-do-dia`).

**Guarda que importa mais: não abrir intimação pendente.** No painel do advogado (PJe: "Expedientes"; eproc:
"Citações/Intimações"; e-SAJ: "Intimações on-line"), **abrir** um expediente pendente pode registrar a **ciência** e
começar o prazo. Nunca abra, nunca clique em "Tomar ciência", "Responder", "Abrir prazo". Se só houver caminho pelo
expediente, pare e diga à advogada.

| Sistema | Onde se usa | Login (a pessoa faz) | Endereço |
|---|---|---|---|
| PJe (Justiça Federal) | TRF1, TRF3, TRF5, TRF6 e os JEFs | certificado digital (token A3 e PIN, ou certificado em nuvem); alguns aceitam CPF e senha | o do tribunal, confirmado pela advogada no primeiro uso e anotado aqui |
| PJe (Justiça Estadual) | TJs que usam PJe | idem | idem |
| eproc | TRF4, TRF2 e TJs com eproc | usuário e senha do advogado, às vezes com segundo fator | TRF4: `https://eproc.trf4.jus.br`; os demais, confirmados no primeiro uso |
| e-SAJ | TJSP e outros TJs com e-SAJ | certificado digital ou CPF e senha | TJSP: `https://esaj.tjsp.jus.br`; os demais, confirmados no primeiro uso |

**O que ler:** a consulta do processo pelo número CNJ (o do caso: `adv caso status`), a capa, a lista de movimentos ou
eventos e os documentos que a advogada pedir. Baixe só esses.

**Nunca clicar:** "Peticionar", "Nova petição", "Juntar", "Protocolar", "Assinar", "Enviar", "Responder", "Tomar ciência",
"Cumprir", "Cadastrar", nem abrir expediente ou intimação pendente.

**Endereços confirmados no uso** (a equipe acrescenta aqui, com a data): tribunal, sistema, endereço da consulta.

| Tribunal | Sistema | Endereço | Conferido em |
|---|---|---|---|
| | | | |
