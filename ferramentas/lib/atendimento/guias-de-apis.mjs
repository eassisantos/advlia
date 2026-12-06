// Guias de configuração das APIs do arquivo das chaves (pedido do dono, 06/12/2026: "todas as explicações e links para
// realizar as configurações"). Um guia por API de APIS_DO_ARQUIVO (chaves.mjs), pelo mesmo nome; o teste `guias-de-apis`
// confere que nenhuma API e nenhuma variável fica sem explicação e que todo link é https. Só texto e endereços públicos:
// nunca um valor de chave. Links abertos e conferidos em LINKS_CONFERIDOS_EM; menus dos sites mudam: confira ao revisar.

export const LINKS_CONFERIDOS_EM = '06/12/2026';

/**
 * Canais do WhatsApp (lógica do LíderHub, referência em internos/conhecendomike: referencia-ui/04 e 11,
 * operacao/05 e 07). O CRM trata os canais de um jeito só e cada provedor declara as capacidades dele
 * (GET /v1/channels: sendableTypes, requiresTemplateOutsideWindow, serviceWindowHours, media). No não oficial a
 * janela é nula: não há regra de 24 h, mas também não há modelo aprovado, disparo, ligação nem avaliação.
 */
export const CANAIS_WHATSAPP = {
  colunas: ['API oficial (Meta Cloud API)', 'Não oficial (QR Code, Evolution API)'],
  linhas: [
    ['Como conecta', 'App na Meta, token do usuário do sistema e webhook em HTTPS', 'QR Code no celular, como no WhatsApp Web'],
    ['Número', 'Número novo ou migrado para a API (Coexistência mantém o app, sem trazer o histórico)', 'O número que já está no celular'],
    ['Janela de 24 h', 'Sim: fora dela, só modelo aprovado pela Meta', 'Não existe janela'],
    ['Modelos aprovados', 'Sim (lembretes e convites fora da janela)', 'Não envia modelo: vai texto equivalente'],
    ['Grupos', 'Não (no LíderHub, grupo só no não oficial)', 'Aceita grupos'],
    ['Anúncios, disparos, ligações e avaliação', 'Sim (necessário para anúncios de clique para WhatsApp)', 'Não'],
    ['Editar e apagar mensagem', 'Não', 'Sim (editar até 15 min)'],
    ['Risco', 'Baixo: é o canal da Meta', 'Bloqueio do número pelo WhatsApp: use um número só para o escritório e evite envio em massa'],
    ['Custo', 'Por conversa iniciada pela empresa (tabela da Meta)', 'Sem cobrança da Meta; o servidor da Evolution é seu'],
  ],
  recomendacao: 'Para anúncios, disparos e avaliação, use a API oficial. O não oficial serve para começar rápido com o número que já existe, sabendo do risco de bloqueio. O LíderHub recomenda ao menos 2 números (captação e clientes).',
};

const L = (texto, url) => ({ texto, url });

export const GUIAS_APIS = {
  'Pasta do escritório': {
    para: 'Onde ficam os casos, documentos e registros do escritório. No Docker já vem pronta (/dados/escritorio).',
    passos: ['No Docker, não mexa: a pasta é o volume de dados do container.', 'Fora do Docker, defina no terminal com: adv config --escritorio <pasta>.'],
    variaveis: { ADV_ESCRITORIO: 'Caminho da pasta do escritório no computador que roda o ADV.' },
    links: [],
  },
  'DataJud (CNJ)': {
    para: 'Capa e movimentos dos processos, direto da base pública do CNJ. Só leitura e gratuita.',
    passos: ['Não precisa fazer nada: o ADV já usa a chave pública do CNJ.', 'Se o CNJ trocar a chave pública, copie a nova da página de acesso da API Pública e grave em ADV_DATAJUD_CHAVE.', 'Clique em Testar conexão no cartão do DataJud.'],
    variaveis: { ADV_DATAJUD_CHAVE: 'Chave pública da API do DataJud (só se a padrão parar de funcionar). Vazia = usa a chave pública do CNJ.' },
    links: [L('Acesso à API Pública do DataJud (chave pública)', 'https://datajud-wiki.cnj.jus.br/api-publica/acesso/'), L('Documentação da API Pública', 'https://datajud-wiki.cnj.jus.br/api-publica/')],
  },
  'Google Agenda (perícias e audiências na agenda da equipe)': {
    para: 'Copia perícias e audiências para o Google Agenda da equipe: evento privado, título com tipo e apelido, nunca apaga.',
    passos: [
      'Crie uma agenda de teste (Outras agendas › + › Criar nova agenda: "ADV teste") e copie o ID da agenda em Configurações da agenda › Integrar agenda.',
      'No Google Cloud, crie um projeto (ex.: adv-escritorio) e ative a Google Calendar API.',
      'Em Tela de consentimento OAuth: tipo Externo (Gmail) ou Interno (Workspace), nome "ADV Escritório", escopo https://www.googleapis.com/auth/calendar.events e seu e-mail como usuário de teste.',
      'Publique o app (Público-alvo › Publicar app › Em produção). Em "Teste", o Google derruba o refresh token em 7 dias.',
      'Em Credenciais › Criar credenciais › ID do cliente OAuth › Aplicativo da Web, adicione o redirecionamento https://developers.google.com/oauthplayground. Copie o ID do cliente e a chave secreta.',
      'No OAuth Playground, engrenagem › "Use your own OAuth credentials" (cole ID e chave), Step 1 com o escopo calendar.events, Authorize, Step 2 › Exchange. Copie o Refresh token (começa com 1//).',
      'Grave as quatro chaves abaixo e clique em Testar conexão no cartão do Google Agenda. Passo a passo completo em referencias/google-agenda.md.',
    ],
    variaveis: {
      GOOGLE_CLIENT_ID: 'ID do cliente OAuth (termina em .apps.googleusercontent.com).',
      GOOGLE_CLIENT_SECRET: 'Chave secreta do mesmo cliente OAuth.',
      GOOGLE_REFRESH_TOKEN: 'Refresh token gerado no OAuth Playground com o escopo calendar.events.',
      GOOGLE_AGENDA_ID: 'ID da agenda (Configurações da agenda › Integrar agenda). Vazio = agenda principal da conta.',
    },
    avisos: ['A agenda real do escritório só depois do teste na agenda "ADV teste".'],
    links: [
      L('Google Agenda (criar agenda e copiar o ID)', 'https://calendar.google.com/calendar/r/settings'),
      L('Google Cloud: ativar a Google Calendar API', 'https://console.cloud.google.com/apis/library/calendar-json.googleapis.com'),
      L('Google Cloud: tela de consentimento OAuth', 'https://console.cloud.google.com/apis/credentials/consent'),
      L('Google Cloud: credenciais (ID do cliente OAuth)', 'https://console.cloud.google.com/apis/credentials'),
      L('OAuth Playground (refresh token)', 'https://developers.google.com/oauthplayground'),
    ],
  },
  'Ditado no painel (modelo Whisper local)': {
    para: 'Transcreve o ditado no próprio computador, sem mandar o áudio para fora.',
    passos: ['Baixe um modelo multilíngue do whisper.cpp (ggml-small.bin é um bom equilíbrio; ggml-base.bin é mais leve).', 'Guarde o arquivo no computador do escritório e grave o caminho completo em ADV_WHISPER_MODELO.'],
    variaveis: { ADV_WHISPER_MODELO: 'Caminho do arquivo ggml-*.bin multilíngue (não use os ".en", que são só em inglês).' },
    links: [L('Modelos do whisper.cpp (ggml)', 'https://huggingface.co/ggerganov/whisper.cpp/tree/main'), L('whisper.cpp', 'https://github.com/ggml-org/whisper.cpp')],
  },
  'WhatsApp Business Cloud API (Meta)': {
    para: 'WhatsApp oficial da Meta: o serviço do escritório responde a quem escreveu e a equipe envia pelo painel. É o canal para anúncios, modelos aprovados e lembretes fora da janela de 24 h.',
    passos: [
      'Crie (ou use) um portfólio empresarial na Meta e um app do tipo Empresa em developers.facebook.com, com o produto WhatsApp.',
      'Em WhatsApp › Configuração da API, adicione e verifique o número do escritório e copie o ID do número de telefone.',
      'No Gerenciador de Negócios › Usuários do sistema, crie um usuário do sistema (Admin), atribua o app e gere um token permanente com whatsapp_business_messaging e whatsapp_business_management.',
      'No app › Configurações do app › Básico, copie a Chave secreta do app.',
      'Invente um token de verificação (uma frase longa) e grave em WHATSAPP_VERIFY_TOKEN.',
      'Em WhatsApp › Configuração › Webhook: URL https://<seu-domínio>/webhook, o mesmo token de verificação; assine o campo messages.',
      'Grave as chaves abaixo, reinicie o serviço do WhatsApp e confira https://<seu-domínio>/saude.',
    ],
    variaveis: {
      WHATSAPP_TOKEN: 'Token permanente do usuário do sistema (não use o token temporário de 24 h da tela de teste).',
      WHATSAPP_PHONE_NUMBER_ID: 'ID do número de telefone (WhatsApp › Configuração da API). Não é o número em si.',
      WHATSAPP_APP_SECRET: 'Chave secreta do app (Configurações do app › Básico): confere a assinatura de cada webhook.',
      WHATSAPP_VERIFY_TOKEN: 'Frase que você inventa e repete na configuração do webhook da Meta.',
    },
    avisos: ['A Meta só chama endereço HTTPS público (Caddy ou Tailscale Funnel na frente da porta 8788).', 'Modelos (lembretes e convite para retomar) precisam ser aprovados no Gerenciador do WhatsApp.'],
    links: [
      L('Meus apps (Meta for Developers)', 'https://developers.facebook.com/apps/'),
      L('Primeiros passos da Cloud API', 'https://developers.facebook.com/docs/whatsapp/cloud-api/get-started'),
      L('Usuários do sistema (token permanente)', 'https://business.facebook.com/settings/system-users'),
      L('Configurar o webhook', 'https://developers.facebook.com/docs/whatsapp/cloud-api/guides/set-up-webhooks'),
      L('Gerenciador do WhatsApp (modelos e números)', 'https://business.facebook.com/wa/manage/home/'),
    ],
  },
  'Evolution API (WhatsApp não oficial, alternativo à Meta)': {
    para: 'WhatsApp não oficial: conecta o número que já está no celular por QR Code, como no WhatsApp Web. Mais rápido para começar, sem janela de 24 h, mas com risco de bloqueio do número (compare na tabela de canais).',
    passos: [
      'No arquivo .env do Docker (na pasta do projeto), defina EVOLUTION_API_KEY, EVOLUTION_WEBHOOK_TOKEN e EVOLUTION_DB_PASS com valores longos e diferentes.',
      'Suba a Evolution junto com o ADV: docker compose --profile evolution up -d.',
      'Aqui, grave WHATSAPP_PROVEDOR=evolution, EVOLUTION_API_URL=http://evolution:8080, a mesma EVOLUTION_API_KEY do .env, um nome de instância (ex.: adv-escritorio) e o mesmo EVOLUTION_WEBHOOK_TOKEN.',
      'No cartão do WhatsApp, clique em Conectar WhatsApp (QR Code). No celular: WhatsApp › Dispositivos conectados › Conectar dispositivo, e escaneie.',
      'Clique em Testar conexão. O webhook da Evolution chega pela rede interna do Docker (/webhook/evolution), sem ir à internet.',
    ],
    variaveis: {
      WHATSAPP_PROVEDOR: 'Qual WhatsApp o serviço usa: evolution (não oficial) ou meta (oficial). Vazio = meta.',
      EVOLUTION_API_URL: 'Endereço da Evolution. No Docker do ADV: http://evolution:8080. Em outro servidor: a URL dele.',
      EVOLUTION_API_KEY: 'Chave global da Evolution (AUTHENTICATION_API_KEY), a mesma do .env do Docker.',
      EVOLUTION_INSTANCE: 'Nome da instância (o "aparelho" conectado), ex.: adv-escritorio.',
      EVOLUTION_WEBHOOK_TOKEN: 'Segredo que vai no caminho do webhook; o mesmo do .env. Sem ele a Lia recusa o webhook.',
    },
    avisos: ['Use um número só do escritório: o WhatsApp pode bloquear números usados por API não oficial, principalmente com envio em massa.', 'Sem modelos aprovados: lembretes saem como texto comum.', 'Mantenha o celular com internet de vez em quando: a sessão pode cair e pedir novo QR Code.'],
    links: [
      L('Documentação da Evolution API', 'https://docs.evolutionfoundation.com.br/'),
      L('Evolution API no GitHub', 'https://github.com/EvolutionAPI/evolution-api'),
      L('WhatsApp: conectar um dispositivo (ajuda oficial)', 'https://faq.whatsapp.com/1317564962315842'),
    ],
  },
  'API do Claude (Anthropic · Lia e especialistas)': {
    para: 'Liga a Lia (atendimento) e os especialistas da equipe de IA. Cobrança por uso, direto na Anthropic.',
    passos: ['Crie uma conta no Console da Anthropic e cadastre a forma de pagamento (Billing).', 'Em API Keys, crie uma chave com o nome do escritório e copie (ela só aparece uma vez).', 'Defina um limite de gasto mensal em Limits.', 'Grave em ANTHROPIC_API_KEY e clique em Testar conexão no cartão da Anthropic.'],
    variaveis: { ANTHROPIC_API_KEY: 'Chave da API (começa com sk-ant-). Uma por escritório; apague no Console se vazar.' },
    avisos: ['Sem a chave, o painel funciona; só a Lia e os especialistas ficam desligados.'],
    links: [L('Console: chaves da API', 'https://console.anthropic.com/settings/keys'), L('Console: pagamento', 'https://console.anthropic.com/settings/billing'), L('Console: limites de gasto', 'https://console.anthropic.com/settings/limits')],
  },
  'Serviço do WhatsApp (fuso, porta, Graph e áudio Whisper)': {
    para: 'Ajustes do serviço que conversa com o WhatsApp. Os padrões servem para quase todo escritório.',
    passos: ['Deixe vazio para usar os padrões.', 'Mude só se o suporte pedir (porta ocupada, versão nova da API da Meta, transcrição de áudio).'],
    variaveis: {
      TZ: 'Fuso horário do serviço. Padrão: America/Sao_Paulo.',
      PORTA: 'Porta do serviço (webhooks). Padrão: 8788.',
      WHATSAPP_GRAPH_VERSAO: 'Versão da Graph API da Meta (ex.: v21.0). Vazio = a do serviço.',
      WHISPER_MODELO: 'Caminho do modelo ggml do whisper.cpp para transcrever áudios recebidos. Vazio = não transcreve.',
    },
    links: [L('Versões da Graph API (Meta)', 'https://developers.facebook.com/docs/graph-api/changelog'), L('Modelos do whisper.cpp (ggml)', 'https://huggingface.co/ggerganov/whisper.cpp/tree/main')],
  },
  'fal (imagem do anúncio por IA, pago; teto por mês)': {
    para: 'Gera imagem e vídeo de anúncio por IA no Marketing. Pago por geração; o painel mostra o preço e pede confirmação.',
    passos: ['Crie a conta na fal e adicione créditos em Billing.', 'Em Keys, crie uma chave e copie.', 'Grave em FAL_KEY e ajuste o teto por mês e por anúncio em Marketing.'],
    variaveis: { FAL_KEY: 'Chave da fal (formato id:segredo). Só a advogada usa, sempre com confirmação depois do preço.' },
    links: [L('fal: chaves', 'https://fal.ai/dashboard/keys'), L('fal: pagamento', 'https://fal.ai/dashboard/billing')],
  },
  'Portal da Transparência (CGU)': {
    para: 'Catálogo: dados abertos do governo federal (benefícios pagos, servidores). O ADV ainda não usa.',
    passos: ['Cadastre um e-mail na página da API para receber a chave gratuita.', 'Grave em PORTAL_TRANSPARENCIA_CHAVE só quando for usar.'],
    variaveis: { PORTAL_TRANSPARENCIA_CHAVE: 'Chave recebida por e-mail (cabeçalho chave-api-dados).' },
    avisos: ['Dado pessoal: só com contrato e finalidade (LGPD).'],
    links: [L('API de dados: cadastro do e-mail e chave', 'https://portaldatransparencia.gov.br/api-de-dados'), L('Documentação da API', 'https://api.portaldatransparencia.gov.br/swagger-ui/index.html')],
  },
  'dados.gov.br': {
    para: 'Catálogo: portal de dados abertos do governo. O ADV ainda não usa.',
    passos: ['Entre no portal com a conta gov.br e gere o token de acesso à API no seu perfil.', 'Grave em DADOS_GOV_TOKEN só quando for usar.'],
    variaveis: { DADOS_GOV_TOKEN: 'Token de acesso à API do dados.gov.br.' },
    links: [L('Portal dados.gov.br', 'https://dados.gov.br/')],
  },
  'ZapSign (assinatura, pago)': {
    para: 'Assinatura eletrônica do pacote de contratação aprovado pela advogada. Começa em sandbox (teste, sem valor legal).',
    passos: [
      'Para testar, crie uma conta no sandbox da ZapSign e copie o token da API (Configurações › Integração › API).',
      'Grave em ZAPSIGN_API_TOKEN e deixe ZAPSIGN_AMBIENTE=sandbox. Clique em Testar conexão.',
      'Para valer de verdade: plano com API (Equipe ou Enterprise), token da conta de produção e ZAPSIGN_AMBIENTE=producao.',
      'Opcional: para saber quando assinaram, crie o webhook na ZapSign apontando para https://<seu-domínio>/zapsign com o segredo de ZAPSIGN_WEBHOOK_SEGREDO.',
    ],
    variaveis: {
      ZAPSIGN_API_TOKEN: 'Token da API da ZapSign (do sandbox ou da produção, conforme o ambiente).',
      ZAPSIGN_WEBHOOK_SEGREDO: 'Opcional: segredo (Bearer) que a ZapSign manda no webhook de documento assinado.',
      ZAPSIGN_AMBIENTE: 'sandbox (padrão, teste) ou producao.',
    },
    links: [L('Documentação da API da ZapSign', 'https://docs.zapsign.com.br/'), L('Sandbox da ZapSign', 'https://sandbox.app.zapsign.com.br/'), L('ZapSign (produção)', 'https://app.zapsign.com.br/')],
  },
  'Clicksign (assinatura, pago)': {
    para: 'Catálogo: outra plataforma de assinatura. O ADV ainda não usa.',
    passos: ['Crie a conta no sandbox gratuito e gere o token de acesso.', 'Grave em CLICKSIGN_ACCESS_TOKEN só quando for usar.'],
    variaveis: { CLICKSIGN_ACCESS_TOKEN: 'Token de acesso da API da Clicksign.' },
    links: [L('Documentação para desenvolvedores', 'https://developers.clicksign.com/')],
  },
  'Escavador (monitoramento, pago)': {
    para: 'Catálogo: monitoramento de processos e diários. O ADV ainda não usa.',
    passos: ['Contrate o acesso à API e gere o token no painel do Escavador.', 'Grave em ESCAVADOR_API_TOKEN só quando for usar.'],
    variaveis: { ESCAVADOR_API_TOKEN: 'Token da API do Escavador.' },
    links: [L('Documentação da API do Escavador', 'https://api.escavador.com/v2/docs/')],
  },
  'Judit (monitoramento, pago)': {
    para: 'Catálogo: consulta e monitoramento processual. O ADV ainda não usa.',
    passos: ['Contrate e peça a chave da API à Judit.', 'Grave em JUDIT_API_KEY só quando for usar.'],
    variaveis: { JUDIT_API_KEY: 'Chave da API da Judit.' },
    links: [L('Judit', 'https://judit.io/')],
  },
  'INLABS (Diário Oficial da União)': {
    para: 'Catálogo: download do Diário Oficial da União. O ADV ainda não usa.',
    passos: ['Faça o cadastro gratuito no INLABS.', 'Grave o e-mail e a senha do cadastro só quando for usar.'],
    variaveis: { INLABS_EMAIL: 'E-mail do cadastro no INLABS.', INLABS_SENHA: 'Senha do cadastro no INLABS (use uma só para isso).' },
    links: [L('INLABS (Imprensa Nacional)', 'https://inlabs.in.gov.br/')],
  },
  'ICD API da OMS (CID-11 e CID-10)': {
    para: 'Catálogo: consulta oficial da CID (OMS). O ADV ainda não usa.',
    passos: ['Cadastre-se no portal da ICD API e gere as credenciais (client id e client secret).', 'Grave as duas só quando for usar.'],
    variaveis: { ICD_CLIENT_ID: 'Client id da ICD API (OAuth2).', ICD_CLIENT_SECRET: 'Client secret da ICD API.' },
    links: [L('ICD API da OMS', 'https://icd.who.int/icdapi')],
  },
  'SERPRO Consulta CPF (pago)': {
    para: 'Catálogo: consulta oficial de CPF, paga. O ADV ainda não usa.',
    passos: ['Contrate a Consulta CPF na loja do SERPRO.', 'Copie a consumer key e o consumer secret da área do cliente e grave só quando for usar.'],
    variaveis: { SERPRO_CONSUMER_KEY: 'Consumer key do contrato no SERPRO.', SERPRO_CONSUMER_SECRET: 'Consumer secret do contrato no SERPRO.' },
    avisos: ['Dado pessoal: só com finalidade e base legal (LGPD).'],
    links: [L('Loja do SERPRO: Consulta CPF', 'https://loja.serpro.gov.br/consultacpf')],
  },
  'Correios (CEP, rastreio de AR)': {
    para: 'Catálogo: CEP e rastreio de AR. O ADV ainda não usa.',
    passos: ['Com contrato nos Correios, entre no portal de desenvolvedores e gere o código de acesso.', 'Grave o usuário e o código só quando for usar.'],
    variaveis: { CORREIOS_USUARIO: 'Usuário (Meu Correios) do contrato.', CORREIOS_CODIGO_ACESSO: 'Código de acesso gerado no portal de desenvolvedores.' },
    links: [L('Correios: desenvolvedores', 'https://www.correios.com.br/atendimento/developers')],
  },
};
