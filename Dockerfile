FROM node:24-alpine
WORKDIR /app
COPY package.json ./
COPY . .
RUN mkdir -p /app/var && chown -R node:node /app
USER node
ENV HOST=0.0.0.0 PORT=3000 DATABASE_PATH=/app/var/pcparthub.sqlite
EXPOSE 3000
CMD ["node", "server/index.js"]
