FROM node:22-slim@sha256:be979e5523c76fa4d5ca4ebd3099078f220aa47ec39c48ad5b5df9314debd6eb

WORKDIR /app

# Instala apenas as dependências do serviço de WhatsApp (o restante do projeto é Node puro).
COPY whatsapp/servico/package.json whatsapp/servico/package-lock.json ./whatsapp/servico/
RUN cd whatsapp/servico && npm ci --omit=dev && npm cache clean --force

# Claude CLI (primeiro caminho da IA no painel), em versão fixa. O login é do dono, depois, e fica no volume /claude.
ARG CLAUDE_CODE_VERSION=2.1.339
RUN npm install -g "@anthropic-ai/claude-code@${CLAUDE_CODE_VERSION}" && npm cache clean --force && claude --version

# Copia o projeto completo (mantido somente leitura para o usuario de runtime `node`).
COPY . .

# Deixa a CLI `adv` e o entrypoint disponíveis globalmente (`adv.mjs` confere argv[1] terminando em adv.mjs).
RUN chmod +x /app/ferramentas/adv.mjs /app/docker/entrypoint.sh \
 && printf '#!/usr/bin/env sh\nexec node /app/ferramentas/adv.mjs "$@"\n' > /usr/local/bin/adv \
 && chmod 0755 /usr/local/bin/adv \
 && cp /app/docker/entrypoint.sh /usr/local/bin/adv-entrypoint \
 && chmod 0755 /usr/local/bin/adv-entrypoint \
 && chmod -R a+rX /app \
 && mkdir -p /dados/escritorio /backups /claude \
 && chown -R node:node /dados /backups /claude \
 && chmod 700 /claude

ENV NODE_ENV=production \
    ADV_DOCKER=1 \
    LIA_HOST=0.0.0.0 \
    HOME=/dados \
    CLAUDE_CONFIG_DIR=/claude \
    DISABLE_AUTOUPDATER=1 \
    CLAUDE_CODE_DISABLE_NONESSENTIAL_TRAFFIC=1 \
    ADV_CONFIG=/dados/config.json \
    ADV_ESCRITORIO=/dados/escritorio \
    ADV_BACKUP=/backups \
    ADV_MODO=demo \
    ADV_PORTA=8787 \
    ADV_PORTA_LIA=8788 \
    ADV_HTTPS=0 \
    ADV_EXECUTOR=0

USER node

EXPOSE 8787 8788

VOLUME ["/dados", "/backups", "/claude"]

HEALTHCHECK --interval=30s --timeout=5s --start-period=10s --retries=3 \
  CMD node -e "fetch('http://127.0.0.1:' + (process.env.ADV_PORTA || 8787) + '/entrar').then(r => process.exit(r.ok ? 0 : 1)).catch(() => process.exit(1))"

ENTRYPOINT ["/usr/local/bin/adv-entrypoint"]
