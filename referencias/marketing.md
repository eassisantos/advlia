# Marketing do escritório: anúncios no Meta pelo painel

O painel web é o frontend do criador de campanhas: a advogada e a equipe montam a campanha em Marketing › Anúncios, o
`adv marketing` grava, e o fim é um **pacote** que a conta `claude` sobe ao Meta, **pausado**. Nada aqui publica, nem a
conta claude1. Decisão do dono em 02/12/2026; a interface segue o levantamento do LíderHub
(`internos/conhecendomike/referencia-ui/12-gravacao-marketing.md`).

Código: `ferramentas/lib/escritorio/marketing.mjs` (fonte única das tabelas abaixo; o teste `marketing` compara),
`ferramentas/comandos/marketing.mjs`, as ações `marketing_*` de `painel-web/servidor/acoes.mjs` e as rotas
`/api/marketing*` do `painel-web/servidor.mjs`.

## Publicidade da advocacia (fontes abertas em 02/12/2026)

- **Código de Ética e Disciplina da OAB** (Resolução 02/2015 do CFOAB), capítulo VIII, "Da publicidade profissional",
  art. 39 a 47 (PDF oficial em oab.org.br). Art. 39: a publicidade "tem caráter meramente informativo e deve primar pela
  discrição e sobriedade, não podendo configurar captação de clientela ou mercantilização da profissão". Art. 41: os
  textos "não deverão induzir o leitor a litigar".
- **Provimento 205/2021 do CFOAB** (https://www.oab.org.br/leisnormas/legislacao/provimentos/205-2021, em vigor 30 dias
  depois de 21/07/2021; revogou o Provimento 94/2000). Pontos que o painel aplica:
  - art. 4º e 5º: anúncios pagos são permitidos nos meios que o art. 40 do Código não veda;
  - **Anexo Único, "Patrocínio e impulsionamento nas redes sociais": "Permitido, desde que não se trate de publicidade
    contendo oferta de serviços jurídicos."** Por isso o texto padrão de cada tema **explica o direito** (conteúdo
    informativo, art. 2º, II, e art. 4º) e só convida a tirar dúvidas, sem oferecer o serviço do escritório;
  - art. 6º: vedada a promessa de resultado e o uso de caso concreto;
  - art. 3º, I: vedada a referência a valores de honorários, forma de pagamento, gratuidade ou desconto;
  - art. 3º, IV: vedadas expressões persuasivas, de autoengrandecimento ou de comparação.
- Antes de cada campanha nova com tema novo, o Pesquisador confere se o provimento e a seccional mudaram. O auditor do
  EMA lê o texto final quando a advogada pede (seção "Equipe do EMA"); a conferência continua dela.

### Alertas de termos (não bloqueiam: a advogada decide)

O painel avisa enquanto a pessoa escreve e repete no passo 6. É um alerta por palavra, não um veredito. Termos da lei que
contêm um termo de alerta não contam: período de graça (Lei 8.213/91, art. 15: o tempo em que se mantém a qualidade de
segurado; não é gratuidade).

O texto escrito na imagem também passa pelos alertas (0.137.0): o "Texto na arte" da peça da equipe, na tela da peça, e,
na imagem gerada a partir dela, o mesmo texto guardado em `midia.geracao.texto_na_arte`, que entra nos alertas da campanha
("texto na arte do anúncio N") e no pacote. Imagem enviada pela pessoa não tem o texto lido: a conferência da advogada
(item 1) cobre a imagem.

| Regra | Motivo | O que fazer | Termos |
|---|---|---|---|
| art. 6º | promessa de resultado | Explique o direito em vez de garantir o resultado. | garantido, garantida, garantimos, garantia de, 100%, com certeza, sem risco, você vai receber, vai conseguir, resultado certo, causa ganha, ganhamos, vitória |
| art. 3º, I | valores, gratuidade ou desconto | Tire a menção a valor, gratuidade ou desconto. | grátis, gratuito, gratuita, sem custo, de graça, honorários, desconto, promoção, r$, só paga se ganhar, sem pagar nada |
| art. 3º, IV | expressão persuasiva, de autoengrandecimento ou comparação | Troque por uma descrição neutra, sem comparar nem apressar. | o melhor, a melhor, os melhores, número 1, nº 1, maior escritório, especialistas em, imperdível, última chance, não perca, corra, urgente, só hoje |
| Anexo Único | oferta de serviço jurídico em anúncio impulsionado | Explique o direito; o convite fica só para tirar dúvidas no WhatsApp. | contrate, contratar, nossos serviços, entramos com, cuidamos do seu, resolvemos, fazemos o seu pedido, pedimos para você |

### Conferência da advogada (obrigatória para gerar o pacote)

1. O texto e a imagem são informativos: explicam o direito, sem oferecer o serviço do escritório.
2. Não prometem resultado nem mostram caso concreto, decisão ou valor obtido.
3. Não falam de honorários, forma de pagamento, gratuidade nem desconto.
4. Não usam expressão persuasiva, de autoengrandecimento ou de comparação.
5. Não induzem a pessoa a entrar com ação.

Só a advogada marca a conferência e gera o pacote (`marketing_pacote`, papel advogada; `adv marketing pacote --conferi`).
O pacote leva os itens conferidos, quem conferiu, quando e os alertas que havia.

## Temas (padrão de cada um; escolha do ADV)

O público e o texto vêm com o tema (comportamento do LíderHub); os textos são nossos. Idade 65 = "65 ou mais" (o
máximo que o Meta aceita).

| Tema | Código | Nome | Público padrão |
|---|---|---|---|
| `bpc_loas` | BPC | BPC/LOAS | todos, 25 a 65 |
| `salario_maternidade` | MAT | Salário-maternidade | mulheres, 18 a 45 |
| `aposentadoria` | APOS | Aposentadoria | todos, 45 a 65 |
| `incapacidade` | INCAP | Auxílio por incapacidade | todos, 25 a 65 |
| `auxilio_acidente` | ACID | Auxílio-acidente | todos, 25 a 65 |
| `pensao_por_morte` | PENS | Pensão por morte | todos, 25 a 65 |
| `revisao` | REV | Revisão de benefício | todos, 50 a 65 |
| `outro` | OUTRO | Outro serviço | todos, 18 a 65 |

## Limites

| Campo | Limite | De onde |
|---|---|---|
| Texto principal | 1200 | LíderHub (o Meta mostra ~125 e corta com "Ver mais") |
| Título | 40 (até 27 cabe inteiro no celular) | EMA, `verificar_dossie.py` (regras do Meta conferidas em outubro de 2026) |
| Mensagem pronta | 160 | LíderHub |
| Resposta automática | 500 | escolha do ADV |
| Nome da campanha | 120 | LíderHub |
| Anúncios por campanha | 10 | escolha do ADV |
| Imagem | JPG ou PNG, até 10 MB | escolha do ADV (o LíderHub aceita 8 MB) |
| Vídeo | MP4 ou MOV, até 20 MB | escolha do ADV (o painel recebe o arquivo inteiro; o LíderHub aceita 500 MB) |
| Verba | R$ 1,00 a R$ 1.000,00 por dia (em centavos, inteiro) | LíderHub; acima disso, conversar com a equipe |

O tipo da mídia é conferido pelo conteúdo do arquivo (não pelo nome nem pelo tipo que o navegador diz).

## Pasta e pacote

```
<escritório>/marketing/                  pasta de campanhas do EMA
  escritorio/                            o "cliente" do EMA: cliente.md, memoria.md, historico.md
    <AAAA-MM-DD>-<código>-<n>/           uma campanha
      campanha.json                      o que o painel edita (versão a cada gravação)
      midias/ADS.001.IMG.BPC.png         a mídia de cada anúncio (código = número · formato · tema)
      equipe/                            o que a equipe do EMA entregou (texto.json, peca-<anúncio>.json, auditoria.md)
      pacote/pacote.json, PUBLICAR.md    o pacote: SHA-256 do JSON canônico (chaves em ordem, sem o campo hash);
                                         whatsapp.canal = o canal do atendimento com esse número (referencias/whatsapp.md, "Canais")
```

Toda mudança confere a versão que a tela mostrou (`--versao`): se outra pessoa gravou antes, o adv recusa e a tela pede
para abrir de novo. Editar depois do pacote volta a campanha a rascunho (o pacote fica, marcado como antigo). Descartar
tira da lista e dá para restaurar.

## Equipe do EMA (lote 2)

Com o servidor do painel ligado com `--executor`, a advogada chama um agente do EMA na campanha (regras do executor na
referência `roteamento`). O agente grava em `equipe/` da campanha; a tela mostra e a pessoa escolhe: [Usar este texto] só
põe nos campos, e o [Continuar] salva com a versão. A entrega feita antes da última mudança de conteúdo da campanha
aparece como antiga. A auditoria vai ao pacote como informação (`auditoria_equipe`: veredito, hash, se está em dia); a
conferência continua da advogada.

| Tarefa | Agente | Botão | O que faz | Arquivo em equipe/ |
|---|---|---|---|---|
| `texto` | `ema:copywriter` | A equipe escreve | opções de texto e título para cada anúncio | `texto.json` |
| `peca` | `ema:diretor-arte-peca` | A equipe cria a peça | especificação e prompt da imagem ou do vídeo de um anúncio | `peca-<anúncio>.json` |
| `auditoria` | `ema:auditor` | A equipe audita | leitura do texto e da peça pelas políticas do Meta e pela publicidade da OAB | `auditoria.md` |

O estruturador do EMA não entrou: o `pacote.json` já é a estrutura que a conta `claude` sobe (objetivo, público, verba,
anúncios e mídias com hash). Se a conta `claude` passar a publicar pelo `08-estrutura.json` do EMA, ele entra aqui.

## Gerador de mídia (lote 3, pago)

Exceção do dono à regra "só APIs gratuitas" (02/12/2026). A partir do prompt da peça que o diretor de arte do EMA
escreveu, a advogada gera a imagem do anúncio pelo fal (modelo e preço na referência `apis`, seção fal):

- o botão mostra o preço; o diálogo repete o preço, o gasto do mês e o teto, avisa se troca a imagem atual e mostra o
  prompt; só gera com [Gerar] (`marketing_gerar`, papel advogada, `confirmar`; `adv marketing gerar … --confirmar`);
- teto de **US$ 10.00 por mês** e no máximo **5 imagens por anúncio por dia** (`GERACAO`, política do ADV);
- o gasto vai a `marketing/gastos.json` quando o fal aceita o envio (dali em diante é cobrado, mesmo sem usar a imagem);
- a imagem fica em `equipe/geradas/` e entra no anúncio como mídia `origem: gerada` (com modelo e `request_id`); se a
  mídia do anúncio mudou durante a geração, não troca;
- o pacote marca a imagem gerada (`origem`, `gerada_por`) e o `PUBLICAR.md` lembra a regra de divulgação de IA do Meta;
- só imagem: vídeo por IA fica para quando houver pedido (preços de vídeo na referência de geração do CDV).

## O que ainda não está aqui

- Cidades e estados (precisa da conta do Meta, que só a conta `claude` acessa) e a estimativa de conversas (precisa de
  dados de campanhas do escritório).
