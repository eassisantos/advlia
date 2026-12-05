# Catálogo de APIs para a advocacia previdenciária

Conferido em **27/11/2026**: cada página foi aberta ou cada endereço chamado nesta data. O que não deu para confirmar está
em "Não confirmado". O que o ADV já usa está em `apis.md`; este catálogo é o mapa do que existe além disso.

**Legenda:** ✅ em uso no ADV · ⭐ vale integrar (gratuita, só leitura) · 🔑 exige chave, login ou contrato · 💲 paga ·
⛔ não serve a escritório privado.

## 1. Judiciário

| API | Quem mantém | Endereço | Para que serve ao escritório | Acesso | Situação |
|---|---|---|---|---|---|
| ✅ DJEN (Comunica PJe) | CNJ | `comunicaapi.pje.jus.br/api/v1/comunicacao` | Intimações por OAB, processo ou tribunal | Sem autenticação; gratuita | Ativa |
| ✅ DataJud API Pública | CNJ | `api-publica.datajud.cnj.jus.br` (wiki: `datajud-wiki.cnj.jus.br/api-publica`) | Movimentos de processos públicos (TRF, JEF, TJ) | Chave pública do CNJ no cabeçalho (o CNJ pode trocar); gratuita | Ativa, mas deu **429 por sobrecarga** em 27/11/2026: o ADV espera e tenta de novo, e guarda em cache |
| ✅ STJ Dados Abertos (CKAN) | STJ | `dadosabertos.web.stj.jus.br/api/3/action/package_list` | **Precedentes qualificados** (CSV de temas, atualizado em 27/11/2026), espelhos de acórdãos por órgão (1ª Seção = previdenciário), íntegras, pautas | Sem autenticação; gratuita (CC-BY) | Ativa |
| STJ temas repetitivos | STJ | `processo.stj.jus.br/repetitivos/temas_repetitivos/` | Consulta a temas | Só página web | Ativa (a "Pesquisa pronta" recusa robôs: 403) |
| TNU, temas representativos | CJF | página de temas da TNU em `cjf.jus.br` | Teses da TNU, essenciais no JEF | Só página web; sem API | Ativa |
| STF Corte Aberta | STF | `portal.stf.jus.br/hotsites/corteaberta/` | Painéis de acervo e repercussão geral | Só painéis; sem API de jurisprudência | Ativa |
| 🔑 PJe MNI (`consultarProcesso`, SOAP) | Cada tribunal | Ex.: TJES `pje.tjes.jus.br/pje/intercomunicacao?wsdl` | Processo completo, autos inclusive, conforme o sigilo | Varia: certificado digital, liberação de IP ou credencial do advogado | Página aberta; chamada não testada |
| 💲 Escavador API | Escavador | `escavador.com/business/api` | Monitoramento por OAB, nome e CPF | Token; créditos pagos | Preço não confirmado |
| 💲 Judit | Judit | `judit.io/planos-api` | Consulta e monitoramento | Token; cerca de R$ 1,50 por consulta na faixa menor (busca, não confirmado na página) | Não aberta |
| 💲 Jusbrasil | Jusbrasil | `jusbrasil.com.br/pro` | Monitoramento pelo produto | API só por contato comercial | Sem API pública documentada |

## 2. Previdência e governo

| API | Quem mantém | Endereço | Para que serve ao escritório | Acesso | Situação |
|---|---|---|---|---|---|
| ⭐ INSS Dados Abertos (CKAN) | INSS | `dadosabertos.inss.gov.br/api/3/action/package_list` | Benefícios concedidos e **indeferidos** por espécie, UF e agência (mensal), requerimentos pendentes, CAT: taxa de indeferimento e fila por agência | Sem autenticação; gratuita | Ativa (out/2026 publicado em 18/11/2026) |
| ⭐🔑 Portal da Transparência | CGU | `api.portaldatransparencia.gov.br` (cadastro em `portaldatransparencia.gov.br/api-de-dados`) | BPC por CPF/NIS e por município; Bolsa Família por CPF/NIS (renda do grupo no BPC); **seguro-defeso** e **Garantia-Safra** por CPF/NIS (indício de atividade pesqueira ou rural) | Chave gratuita por e-mail (cabeçalho `chave-api-dados`); 400 req/min de dia, 700 de madrugada | Ativa. **Dado pessoal:** só CPF de cliente, com contrato e finalidade; a chave fica na conta `claude` |
| AEPS (anuário) | MPS | `gov.br/previdencia` (estatísticas) | Estatística consolidada | Sem API (planilhas) | Achado por busca |
| dados.gov.br | MGI | `dados.gov.br/dados/api/publico/...` | Catálogo geral | Token (401 sem ele) | Prefira o CKAN do INSS |
| ⛔ Conecta gov.br | MGI | `gov.br/conecta/catalogo` | BPC, CadÚnico, benefícios, CPF, relação trabalhista | Só órgãos públicos | Não serve a escritório |
| 💲🔑 SERPRO Consulta CPF | SERPRO | `loja.serpro.gov.br/consultacpf` | Situação e nome do CPF | Contrato e token; pago por faixa | Faixas menores não confirmadas |
| ⭐ Minha Receita (CNPJ) | Comunidade | `minhareceita.org/{cnpj}` | Dados do empregador (vínculo, PPP, CAT) | Sem autenticação; gratuita; sem garantia de disponibilidade | Ativa |
| BrasilAPI CNPJ | Comunidade | `brasilapi.com.br/api/cnpj/v1/{cnpj}` | Idem | Sem autenticação; sem robô de varredura | Ativa (429 eventual) |
| ReceitaWS (CNPJ) | Privada | `receitaws.com.br/v1/cnpj/{cnpj}` | Idem | Grátis com limite; planos pagos | Limite não confirmado |

## 3. Índices

| API | Quem mantém | Endereço | Para que serve | Acesso | Situação |
|---|---|---|---|---|---|
| ✅ Banco Central SGS | BCB | séries 188 (INPC), 1619 (salário mínimo), 4390 (SELIC) | Correção de atrasados | Gratuita | Ativa (INPC até out/2026; SELIC até nov/2026) |
| ⭐ IBGE SIDRA | IBGE | `apisidra.ibge.gov.br/values/t/1736/n1/all/v/44/p/last%202` | INPC na fonte, para conferir o SGS | Gratuita | Ativa |
| Ipeadata (OData v4) | IPEA | `ipeadata.gov.br/api/odata4/` | Séries históricas (INPC, salário mínimo) | Gratuita | Ativa |
| ❌ BrasilAPI `/taxas` | Comunidade | `brasilapi.com.br/api/taxas/v1` | — | — | **Não usar:** valores defasados |

## 4. Utilitários

| API | Quem mantém | Endereço | Para que serve | Acesso | Situação |
|---|---|---|---|---|---|
| ✅ IBGE Localidades | IBGE | `servicodados.ibge.gov.br/api/v1/localidades/...` | Município e código IBGE: competência da subseção e do JEF | Gratuita | Ativa |
| ✅ ViaCEP | ViaCEP | `viacep.com.br/ws/{cep}/json/` | Endereço do cliente com código IBGE | Gratuita; uso massivo bloqueia | Ativa |
| BrasilAPI (CEP, feriados, bancos) | Comunidade | `brasilapi.com.br/api/{cep/v2,feriados/v1,banks/v1}` | Feriados **nacionais**, CEP, bancos | Gratuita | Ativa; feriados estaduais, municipais e forenses não vêm |
| 🔑 Correios | Correios | `correios.com.br/atendimento/developers` | CEP, rastreio de AR | Login; APIs privadas exigem contrato | Custo não informado |

## 5. Legislação

| API | Quem mantém | Endereço | Situação |
|---|---|---|---|
| ⭐ Senado Dados Abertos | Senado | `legis.senado.leg.br/dadosabertos/legislacao/lista?tipo=LEI&numero=8213` | Ativa (JSON, sem autenticação): leis e normas federais |
| Câmara Dados Abertos | Câmara | `dadosabertos.camara.leg.br/api/v2/proposicoes` | Ativa: acompanhar projetos previdenciários |
| LexML (SRU) | Senado / Rede LexML | `lexml.gov.br/busca/SRU` | **Bloqueado a robôs** em 27/11/2026 (verificação de segurança) |
| 🔑 DOU / INLABS | Imprensa Nacional | `inlabs.in.gov.br` | Em manutenção em 27/11/2026; gratuito com cadastro (PDF e XML desde 2020) |
| Planalto | Presidência | `planalto.gov.br` | Sem API: use o Senado |

## 6. Saúde (CID)

| API | Quem mantém | Endereço | Para que serve | Acesso | Situação |
|---|---|---|---|---|---|
| CID-10 (tabelas) | DATASUS | `www2.datasus.gov.br/cid10/V2008/download.htm` | Tabela de CID offline (laudos, isenção de carência) | Arquivo gratuito, não é API | Ativa |
| 🔑 ICD API (CID-11 e CID-10) | OMS | `icd.who.int/icdapi` | Busca e codificação de CID | Cadastro e OAuth2; pode rodar local (Docker) | Ativa; custo, licença e português não confirmados |

## 7. Comunicação, agenda e assinatura (com login do escritório)

| API | Para que serve | Acesso e custo (confirmado) | Cuidado |
|---|---|---|---|
| 🔑💲 WhatsApp Business Cloud API (Meta) | Atendimento e avisos (serviço B do ADV, `whatsapp/`) | Token da conta. Cobrança **por mensagem** desde 01/07/2025; desde 01/10/2026, 1.000 mensagens de serviço grátis por mês e por número; janela de 24 h; cobrança em reais desde 07/2026 | Dado de saúde só com consentimento (LGPD, art. 11) |
| ✅🔑 Google Agenda | Perícias, audiências e consultas na agenda da equipe (`adv agenda google`, desde a 0.25.2) | OAuth; gratuita (10.000 req/min por projeto) | Contrato de operador com o Google |
| 🔑💲 ZapSign | Assinatura de contrato e procuração | API nos planos Equipe (R$ 69,90/mês, 20 documentos) e Enterprise; excedente R$ 2,50 por documento | — |
| 🔑💲 Clicksign | Idem | Sandbox grátis; cobra por documento; preço não confirmado | — |
| Assinatura gov.br (ITI) | Assinatura com conta prata ou ouro | A documentação fala só em aplicações **públicas** | Integração por escritório não confirmada; o cliente pode assinar em `assinador.iti.br` e devolver o PDF |

## Não existe API pública (e o caminho lícito)

| O que se quer | Caminho lícito |
|---|---|
| Meu INSS, CNIS, extrato de pagamentos, carta de concessão | O cliente emite e entrega; **procuração eletrônica no Meu INSS** (o advogado consulta com o próprio CPF; contas prata ou ouro; o ADV busca pelo navegador com o método `consultar-portais`, o login é do advogado); INSS Digital pelo acordo de cooperação da seccional da OAB. **Nunca** pedir ou usar a senha do cliente. |
| CadÚnico | O cliente tira a folha resumo no Meu CadÚnico. |
| CPF | Só pago (SERPRO); o dígito se confere localmente. |
| Jurisprudência do STF, da TNU e do Planalto | Páginas oficiais (pesquisa com link conferido, referência `jurisprudencia`). |

## Não confirmado

DataJud (consulta efetiva, pela sobrecarga); preços e limites de ReceitaWS, Escavador, Jusbrasil e Clicksign; faixas do
SERPRO; licença e português da API CID-11; integração privada com a assinatura gov.br; endpoint atual do INLABS;
token do dados.gov.br; Google Drive e e-mail; tabela de preço do WhatsApp para o Brasil.

## Ordem sugerida de integração no ADV

1. CKAN do INSS (indeferimento e fila por agência), 2. precedentes qualificados do STJ, 3. SIDRA para conferir o INPC,
4. IBGE Localidades e ViaCEP (competência), 5. Portal da Transparência (BPC, Bolsa Família, defeso e Safra do cliente;
chave na conta `claude`).
