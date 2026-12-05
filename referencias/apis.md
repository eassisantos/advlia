# APIs públicas e gratuitas usadas pelo ADV

Todas só de leitura, sem cadastro. Conferidas em 2026-11-27 com chamadas reais. Código: `ferramentas/lib/fontes/apis.mjs`.

| Fonte | Para quê | Endpoint | Autenticação | Limites e cuidados |
|---|---|---|---|---|
| **DataJud (CNJ)** | capa, classe, assuntos, órgão e movimentos do processo | `POST https://api-publica.datajud.cnj.jus.br/api_publica_<alias>/_search` | cabeçalho `Authorization: APIKey <chave pública>` publicada na [wiki do CNJ](https://datajud-wiki.cnj.jus.br/api-publica/acesso/) | Beta, uso não comercial; **sem partes e advogados**; atraso de semanas observado; `size` até 10.000, depois `search_after` |
| **DJEN / Comunica PJe** | intimações e editais publicados, por OAB, processo ou tribunal, com inteiro teor | `GET https://comunicaapi.pje.jus.br/api/v1/comunicacao` ([especificação](https://comunicaapi.pje.jus.br/swagger/djen.yml)) | nenhuma | ~20 requisições por janela por IP (`x-ratelimit-*`); 429 = esperar 1 min; não use vários IPs; `count` não é total confiável |
| **Banco Central (SGS)** | INPC mensal (série 188) e salário mínimo (1619) | `GET https://api.bcb.gov.br/dados/serie/bcdata.sgs.<código>/dados?formato=json&dataInicial=dd/MM/aaaa&dataFinal=dd/MM/aaaa` | nenhuma | limite de 10 anos só em séries diárias |
| **ViaCEP** | município, UF e código IBGE pelo CEP do cliente (`adv municipio`) | `GET https://viacep.com.br/ws/<cep>/json/` | nenhuma | uso massivo bloqueia; um CEP por vez |
| **IBGE Localidades** | micro e mesorregião do município (`adv municipio`) | `GET https://servicodados.ibge.gov.br/api/v1/localidades/municipios/<código>` | nenhuma | complemento: sem ele, o município do ViaCEP basta |
| **STJ Dados Abertos (precedentes qualificados)** | temas repetitivos: situação, questão, tese (`adv precedentes`) | `GET https://dadosabertos.web.stj.jus.br/api/3/action/package_show?id=precedentes-qualificados` → o `Temas.csv` mais recente (o endereço do arquivo muda a cada atualização) | nenhuma (CC-BY) | CSV de ~2,6 MB, cache de 24 h; resultado é **candidato**: o Pesquisador abre `https://processo.stj.jus.br/repetitivos/temas_repetitivos/pesquisa.jsp?…&cod_tema_inicial=<n>` e marca a conferência |

Aliases do DataJud: `trf1`…`trf6`, `tj<uf>` (`tjdft` no DF), `stj`. O `adv` tira o alias do número CNJ (J=4 → TRF; J=8 → TJ).

## Parâmetros do DJEN

`numeroOab` + `ufOab`, `nomeAdvogado`, `nomeParte`, `numeroProcesso` (só dígitos), `siglaTribunal`, `texto`,
`dataDisponibilizacaoInicio`/`Fim` (AAAA-MM-DD), `meio` (D/E), `pagina`, `itensPorPagina`. Sem nenhum filtro, a API limita
a 5 itens por página. A intimação se considera feita no **primeiro dia útil seguinte à disponibilização**; o prazo começa no
dia útil seguinte a ela.

## O que não tem API gratuita (e como o ADV trata)

| Necessidade | Situação | No ADV |
|---|---|---|
| Meu INSS (CNIS, processo administrativo, requerimento) | sem API pública; login gov.br com 2 fatores | método `consultar-portais` (navegador, só leitura, o advogado faz o login, por procuração eletrônica; referência `portais`) ou a pessoa baixa o PDF; `adv cnis ler` faz o rascunho |
| Peticionar no PJe/eproc | exige certificado digital (MNI) | fora do plugin; o advogado protocola (conta `claude` no futuro) |
| Jurisprudência (STF, STJ, TNU, TRFs) | busca pública na web, sem API estável | Pesquisador com WebSearch/WebFetch e conferência obrigatória |
| WhatsApp | API com cadastro e cobrança por mensagem | serviço B (`whatsapp/servico/`): responde só a quem escreveu |
| Agenda | API do Google com OAuth | Google Agenda: seção abaixo (`adv agenda google`) |
| Assinatura eletrônica | APIs pagas | fora; o ADV gera o documento e o advogado envia para assinar |

A chave do DataJud não é segredo (é publicada pelo CNJ), mas pode mudar: `ADV_DATAJUD_CHAVE` ou `datajud_chave` em
`~/.config/adv/config.json` sobrescrevem a padrão.

## Google Agenda (exceção com escrita; conferido em 2026-11-27)

Código: `ferramentas/lib/fontes/google.mjs`. Comando: `adv agenda google testar|listar|enviar [--confirmar]`. Como configurar,
passo a passo (agenda de teste, Google Cloud, consentimento publicado, cliente OAuth, refresh token, teste): referência `google-agenda`.

| Uso | Endpoint | Autenticação | Cuidados |
|---|---|---|---|
| Token de acesso | `POST https://oauth2.googleapis.com/token` (`grant_type=refresh_token`) | `GOOGLE_CLIENT_ID`, `GOOGLE_CLIENT_SECRET`, `GOOGLE_REFRESH_TOKEN` do arquivo das chaves | o refresh token sai do OAuth Playground (`developers.google.com/oauthplayground`, com o próprio cliente OAuth) ou de um fluxo OAuth do escritório; escopo `https://www.googleapis.com/auth/calendar.events` |
| Ler e gravar eventos | `https://www.googleapis.com/calendar/v3/calendars/<id>/events` (GET, POST, PATCH) | `Authorization: Bearer <token>` | `GOOGLE_AGENDA_ID` vazio = `primary`; gratuita (cota por projeto no Google Cloud) |

Guardas do ADV: só compromissos do escritório (`caso.json`, `agenda`), do dia até `--dias` (90); sem `--confirmar`, só o
plano (criar, atualizar, igual); título com o tipo e o apelido, sem nome completo, CPF, CID ou saúde (a descrição do
compromisso não vai); evento privado com a chave `adv_chave` (caso, tipo e data) para não duplicar; nunca apaga.
O id do evento fica no compromisso (`google_evento`, `google_assinatura`). Contrato de operador com o Google (LGPD).


## fal: imagem do anúncio por IA (exceção paga; conferido em 02/12/2026)

Exceção do dono à regra "só APIs gratuitas" (02/12/2026, lote 3 do Marketing). Código: `lib/fontes/fal.mjs`
(`GERADOR_IMAGEM`; o teste `marketing` compara esta seção).

- Modelo: `fal-ai/nano-banana-2` (texto para imagem), fonte https://fal.ai/models/fal-ai/nano-banana-2 e `/api`, abertas em
  02/12/2026: "Your request will cost $0.08 per image" na resolução padrão 1K (2K 1,5×, 4K 2×, 0.5K 0,75×; "Pricing is
  subject to change"). Preço usado: **US$ 0.08** por imagem 1K. Reconfira antes de mudar o modelo ou o teto.
- Entrada: `prompt`, `aspect_ratio` (o ADV usa 4:5; aceita também 9:16 e 1:1), `num_images` 1, `output_format` png,
  `resolution` 1K. Saída: `images[0].url`.
- Fila: `POST https://queue.fal.run/fal-ai/nano-banana-2` com `Authorization: Key <FAL_KEY>` → `request_id`, `status_url`,
  `response_url`; espera `status: COMPLETED` e lê o resultado (o mesmo formato que o CDV usa e testa). A chave só vai a
  endereços do próprio `queue.fal.run`; o download da imagem vai sem ela.
- Chave: `FAL_KEY`, só no arquivo das chaves (seção Marketing). O gasto conta quando o fal aceita o envio.
- Sem confirmação, sem a chave ou acima do teto (referência `marketing`), nada vai ao fal.
