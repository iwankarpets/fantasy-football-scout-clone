FROM node:22-alpine AS build
WORKDIR /app

COPY package*.json ./
RUN npm ci --ignore-scripts

COPY nest-cli.json tsconfig*.json ./
COPY libs ./libs
COPY apps/ingestion-service ./apps/ingestion-service
RUN npx nest build ingestion-service

FROM node:22-alpine
WORKDIR /app
ENV NODE_ENV=production

COPY package*.json ./
RUN npm ci --omit=dev --ignore-scripts && npm cache clean --force

COPY --from=build /app/dist ./dist

USER node
EXPOSE 3001
CMD ["node", "dist/apps/ingestion-service/src/main.js"]