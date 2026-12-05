# Atendimento: primeiro contato e roteiros por benefício

## Primeiro contato (fase B)

1. **Responder rápido.** A pessoa costuma procurar mais de um escritório; quem responde primeiro e com clareza agenda.
2. **Cinco perguntas, no máximo:** (1) o que você precisa? (2) qual a sua idade? (3) já pediu ao INSS? (4) recebeu
   carta de indeferimento ou de exigência? quando? (5) tem perícia, audiência ou prazo marcado?
3. **Urgência primeiro:** indeferimento com menos de 30 dias da ciência (recurso ao CRPS), exigência com data,
   perícia marcada, benefício cessado, cliente sem renda. Prazo contado com `adv prazo` e registrado no mesmo dia.
4. **Agendar** a consulta (presencial ou vídeo) e mandar a lista de documentos do benefício.
5. **CNIS no gov.br:** muitos clientes não têm conta ou têm conta bronze. Passo a passo: app ou site Meu INSS → entrar
   com gov.br → "Extrato de Contribuição (CNIS)" → baixar o PDF completo. Sem acesso: ajuda presencial ou agendamento
   na agência. **Nunca** pedir a senha.

## Roteiros da consulta (fase C) e documentos

| Benefício | Perguntas que decidem | Documentos |
|---|---|---|
| Aposentadoria | início da vida laboral; períodos sem carteira; atividade insalubre ou perigosa; carnês e MEI; pedidos anteriores | CNIS completo; CTPS inteira; carnês/GPS; PPP e LTCAT; processo administrativo |
| BPC/LOAS | idade ou deficiência (desde quando, o que impede no dia a dia); quem mora na casa e o que cada um recebe; CadÚnico atualizado? | CadÚnico; RG/CPF de todos da casa; comprovantes de renda; laudos e receitas (deficiência); comprovantes de gastos com saúde; comprovante de residência |
| Aposentadoria rural | onde e com quem trabalhou na roça, de quando a quando; terra própria, arrendada ou de terceiro; o que planta ou cria; trabalho urbano de alguém da família; ainda trabalha na roça? | autodeclaração do segurado especial; certidões com profissão; notas de produtor; ITR/CCIR; contrato de arrendamento/parceria; sindicato; fichas escolares e de saúde; CTPS |
| Salário-maternidade | data do parto, adoção ou guarda; trabalhava como? (carteira, MEI, autônoma, roça, desempregada); última contribuição ou último trabalho | certidão de nascimento ou termo de guarda/adoção; CNIS; CTPS; documentos rurais (se rural); comprovante de desemprego (se houver) |
| Incapacidade | doença ou lesão, desde quando, o que impede no trabalho habitual; afastamentos; perícias anteriores | laudos com CID e data; exames; receitas; atestados; CAT (acidente); CNIS; carta do INSS |
| Pensão por morte | data do óbito; relação com o falecido (casamento, união estável, filhos); dependência econômica; o falecido contribuía ou recebia benefício? | certidão de óbito; certidão de casamento ou provas de união estável; documentos dos filhos; CNIS do falecido |

Na consulta: escute a história inteira antes de perguntar detalhes; explique cada termo técnico em uma frase; ao fim,
diga o que acontece agora (análise, viabilidade, proposta) e quando a pessoa terá retorno.

## Mensagens modelo

`modelos/mensagens/`: `primeiro-contato.md`, `lista-documentos-<benefício>.md` (aposentadoria, bpc, rural, maternidade,
incapacidade), `aviso-pericia.md`, `aviso-audiencia.md`, `andamento.md`, `resultado.md`. Marcadores `{{...}}` vêm do
`caso.json`; o que não estiver lá fica `[lacuna]`.

## O que nunca dizer

"É garantido"; "com certeza sai"; valor de benefício antes da análise; "o INSS sempre nega isso"; crítica a outro
advogado; oferta de vantagem por indicação.
