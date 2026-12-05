# Método: verificar e configurar

Limites e endpoints das fontes: referência `apis`. Outras APIs (o que existe, custo, acesso, o que não tem API): referência `catalogo-de-apis`. No Windows (programas, automações, o que muda): referência `windows`.

**Quando usar:** primeira vez, "configura o ADV", ou quando algo falhar. Comece por `adv configuracao`: o que falta, do
essencial ao opcional, com o comando de cada item; apresente em tabela e resolva com a pessoa, na ordem. Depois
`adv doutor` (com as APIs). Para cada ✘, resolva com o usuário:

- OAB: `adv config --oab 123456/SP` (várias separadas por vírgula). Não é segredo.
- Escritório: `adv config --escritorio <pasta>`. Em casos reais, a pasta fica em `/home/mrson/dados-clientes/` e quem
  opera é a conta `claude`; nesta conta, use o escritório de teste (fictício, gerado numa pasta temporária).
- `pdftotext`: `sudo apt install poppler-utils` (o usuário roda).
- INPC: `adv indices atualizar`.

Depois, teste com o caso fictício: `node "<plugin>/testes/dados/escritorio-de-teste.mjs" /tmp/adv-teste` e
`adv planejar --caso /tmp/adv-teste/casos/2026-001-joana`; apague `/tmp/adv-teste` no fim.
