# syntax=docker/dockerfile:1

# Build stage — pasang seluruh dependensi (dev + prod), lalu build frontend.
# `npm install` memakai package-lock.json bila tersedia; `npm run build` menjalankan
# prebuild (ikon PWA) + vite build -> dist/
FROM node:24-slim AS build
WORKDIR /app
COPY package.json package-lock.json* ./
RUN npm install
COPY . .
RUN npm run build

# Runtime stage — hanya dependensi runtime (server.ts: express/dotenv/tsx) + hasil build.
# server.ts dalam mode production melayani static dist/, proxy /api/**, dan memakai src/validation.
FROM node:24-slim
WORKDIR /app
ENV NODE_ENV=production
ENV PORT=3000
COPY package.json package-lock.json* tsconfig.json server.ts ./
COPY server ./server
COPY src/validation ./src/validation
RUN npm install --omit=dev
COPY --from=build /app/dist ./dist
EXPOSE 3000
CMD ["npm", "run", "start"]
