# Método: agenda (perícias, avaliações, entrevistas, audiências)

**Quando usar:** marcou-se um ato com data (perícia médica, avaliação social, entrevista rural, audiência, atendimento),
ou para ver o que vem nos próximos dias.

1. Ato novo: `adv agenda add --caso <pasta> --tipo <tipo> --data AAAA-MM-DD --hora HH:MM --local "..." --descricao "..."`.
2. `adv:relacionamento` escreve o aviso de marcação (modelo `aviso-pericia` ou `aviso-audiencia`) e o preparo.
3. Consulta: `adv agenda --dias 15` lista os atos e os avisos de 7 e 1 dia pendentes. Para cada pendente, o
   Relacionamento escreve; depois do envio, `adv agenda avisado --caso <pasta> --data <data> --quando 7d|1d`.
4. Ato remarcado ou cancelado: atualize a agenda e avise o cliente no mesmo dia.
5. Depois do ato: registre o que aconteceu em `adv/decisoes.md` e a próxima ação.
6. Agenda da equipe no Google (configuração: referência `google-agenda`): `adv agenda google enviar` mostra o plano; só com o sim da advogada,
   `adv agenda google enviar --confirmar`. Remarcou: envie de novo (atualiza). Cancelou: apague no Google à mão.
