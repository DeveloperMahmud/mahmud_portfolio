FROM node:22-bookworm-slim
RUN apt-get update && apt-get install -y --no-install-recommends ca-certificates openssl && rm -rf /var/lib/apt/lists/*
WORKDIR /srv
COPY package*.json ./
COPY prisma ./prisma
RUN npm ci --include=dev && npx prisma generate
COPY src ./src
COPY tsconfig.json ./
COPY scripts ./scripts
COPY portfolio ./portfolio
COPY api ./api
RUN npm run build && mkdir -p portfolio/uploads && chown node:node portfolio/uploads
ENV NODE_ENV=production PORT=8787
USER node
EXPOSE 8787
HEALTHCHECK --interval=30s --timeout=5s CMD node -e "fetch('http://127.0.0.1:'+process.env.PORT+'/health').then(r=>process.exit(r.ok?0:1)).catch(()=>process.exit(1))"
CMD ["npm","start"]
