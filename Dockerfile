FROM node:22-bookworm-slim

WORKDIR /app
ENV NODE_ENV=production
ENV PORT=8080
ENV STUDY8_DATA_DIR=/tmp/studyflow

COPY package.json package-lock.json ./
RUN npm ci --omit=dev && npm cache clean --force

COPY server ./server
COPY dist ./dist

EXPOSE 8080
CMD ["node", "server/index.mjs"]
