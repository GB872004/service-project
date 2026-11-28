# One Dockerfile for every workspace service. Build with: --build-arg SERVICE=auth-service
FROM node:22-slim
RUN apt-get update -y && apt-get install -y openssl && rm -rf /var/lib/apt/lists/*
WORKDIR /app
ARG SERVICE
ENV SERVICE=$SERVICE

# Dependency layer (cached until a package.json changes).
# NOTE: new service => add its package.json line here.
COPY package.json package-lock.json tsconfig.base.json ./
COPY packages/common/package.json packages/common/
COPY apps/web/package.json apps/web/
COPY services/_template/package.json services/_template/
COPY services/api-gateway/package.json services/api-gateway/
COPY services/auth-service/package.json services/auth-service/
COPY services/user-service/package.json services/user-service/
COPY services/notification-service/package.json services/notification-service/
COPY services/project-service/package.json services/project-service/
COPY services/milestone-service/package.json services/milestone-service/
COPY services/approval-service/package.json services/approval-service/
COPY services/payment-service/package.json services/payment-service/
RUN npm ci -w packages/common -w services/$SERVICE

COPY packages/common packages/common
RUN npm run build -w packages/common
COPY services/$SERVICE services/$SERVICE
RUN npm run build -w services/$SERVICE

WORKDIR /app/services/$SERVICE
# Apply migrations if the service has any, then start.
CMD ["sh", "-c", "if [ -d prisma/migrations ]; then npx prisma migrate deploy; fi; node dist/main.js"]
