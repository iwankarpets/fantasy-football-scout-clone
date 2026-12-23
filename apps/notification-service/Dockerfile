FROM node:22-alpine AS build
WORKDIR /app

COPY package*.json ./
RUN npm ci --ignore-scripts

COPY nest-cli.json tsconfig*.json ./
COPY libs ./libs
COPY apps/notification-service ./apps/notification-service
RUN npx nest build notification-service


FROM node:22-alpine
WORKDIR /app
ENV NODE_ENV=production

COPY package*.json ./
RUN npm ci --omit=dev --ignore-scripts && npm cache clean --force

COPY --from=build /app/dist ./dist

USER node
EXPOSE 3003
CMD ["node", "dist/apps/notification-service/src/main.js"]