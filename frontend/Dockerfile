# Stage 1: Build React + Vite SPA (linux/amd64, linux/arm64)
FROM node:20-alpine AS builder

WORKDIR /app

# Install locked dependencies first for layer caching
COPY package*.json ./
RUN npm ci

COPY . .

# Empty default makes Docker builds use same-origin relative /api/... requests via Nginx
ARG VITE_API_BASE_URL=""
ENV VITE_API_BASE_URL=$VITE_API_BASE_URL

RUN npm run build

# Stage 2: Serve static SPA + reverse-proxy /api/ and /health via Nginx
FROM nginx:1.27-alpine AS runner

COPY nginx.conf /etc/nginx/conf.d/default.conf
COPY --from=builder /app/dist /usr/share/nginx/html

EXPOSE 80

CMD ["nginx", "-g", "daemon off;"]
