FROM node:22.22.2-alpine AS build

WORKDIR /app
COPY package.json package-lock.json ./
RUN npm ci
COPY . .
RUN npm run build

FROM node:22.22.2-alpine AS runtime

WORKDIR /app
ENV NODE_ENV=production
ENV PORT=3000
ENV DATA_DIR=/app/.runtime
COPY --from=build /app/server ./server
COPY --from=build /app/data ./data
COPY --from=build /app/package.json ./package.json
COPY --from=build /app/dist ./dist
RUN mkdir -p /app/.runtime && chown -R node:node /app/.runtime
USER node
VOLUME ["/app/.runtime"]
EXPOSE 3000
CMD ["node", "server/index.js"]
