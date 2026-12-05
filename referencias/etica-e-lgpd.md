# Ética profissional e LGPD

## OAB

- **Responsabilidade:** a equipe prepara; o advogado revisa, assina e responde (Lei 8.906/94; Código de Ética e Disciplina).
- **Sigilo profissional** sobre tudo o que o cliente contar.
- **Publicidade e captação** (Código de Ética, arts. 39 a 47; Provimento 205/2021 do Conselho Federal) — tabela abaixo.
- **Honorários:** contrato escrito; no previdenciário, atenção ao percentual sobre atrasados e à tabela da seccional.
- **Uso de IA:** confira as orientações vigentes da OAB nacional e da seccional sobre IA generativa (o Pesquisador confere
  antes de citar); nunca leve à peça conteúdo não conferido.

## Captação: o que pode e o que não pode

| Pode | Não pode |
|---|---|
| Conteúdo informativo e educativo (direitos, requisitos, documentos) em redes, blog, vídeo | Prometer resultado, garantir concessão ou prazo ("aposentadoria garantida") |
| Anúncio pago (impulsionamento) com conteúdo informativo e sóbrio, sem oferta de serviço jurídico (Provimento 205/2021, Anexo Único) | Mercantilização: preço como chamariz, "consulta grátis por tempo limitado" como gatilho de venda, sorteio |
| Identificar o escritório, a área de atuação e os canais de contato | Captar por intermediário (captador, "agenciador", parceiro remunerado por cliente) |
| Responder quem procura o escritório | Abordar pessoas em fila do INSS, hospital, velório ou porta de agência |
| Indicação espontânea de clientes satisfeitos | Pagar, dar desconto ou brinde por indicação |
| Parcerias institucionais (palestra em sindicato, associação) sem pagamento por cliente | Divulgar caso de cliente identificável ou valor recebido sem autorização expressa — e, mesmo com ela, com sobriedade |
| Site, Google Meu Negócio, WhatsApp comercial | Usar a imagem de autoridade pública ou de órgão (INSS, gov.br) de forma que confunda o público |

Na dúvida, o Pesquisador confere o texto vigente do Provimento 205/2021 e da seccional antes da campanha. Peças de
marketing seguem o plugin EMA com estas restrições. Anúncios montados no painel (Marketing › Anúncios): `marketing.md`.

## LGPD (Lei 13.709/2018)

- Dados de saúde são **sensíveis** (art. 5º, II; art. 11): trate só o necessário ao caso, com base legal (exercício regular
  de direitos em processo, art. 11, II, "d") e, quando cabível, consentimento específico registrado em `caso.json`.
- Minimização: entregas internas usam o apelido do caso; CID e laudo só onde a tese depende deles.
- Onde ficam os dados: casos reais só em `/home/mrson/dados-clientes/` (conta `claude`). Nunca no plugin, no git, em
  Downloads, em memória do Claude ou em ferramenta externa sem base legal.
- Publicações do DJEN trazem nomes de partes: use só no caso a que pertencem.
- Bases legais mais usadas: execução de contrato (art. 7º, V), exercício regular de direitos (art. 7º, VI; art. 11, II,
  "d") e consentimento específico para dado de saúde quando não houver outra base (art. 11, I). Registrar em
  `caso.json → cliente.consentimento_lgpd` e `consentimento_em`.
- Dados de terceiros do grupo familiar (BPC): só o necessário para a renda e a composição familiar.
- Direitos do titular (art. 18): acesso, correção, eliminação quando cabível; responda em prazo razoável.
- Retenção: ao encerrar o caso, siga a política do escritório (prazo de guarda e descarte seguro); devolva os originais.
- Incidente (vazamento, perda de celular com conversas): avise o advogado no mesmo dia.
