# ==============================================================================
# Stage 1: Frontend Build (React + Vite + TypeScript — x86_64 / ARM64)
# ==============================================================================
FROM node:22-alpine AS frontend-builder

WORKDIR /frontend

ENV NODE_OPTIONS="--max-old-space-size=1024"

# Cache de dependencias npm antes de copiar el código fuente del frontend
COPY frontend/package.json frontend/package-lock.json ./
RUN npm ci --no-audit --no-fund

COPY frontend/ ./
# Iconos PWA regenerados desde el logo SVG vigente
RUN npm run iconos
RUN npm run build

# ==============================================================================
# Stage 2: Backend Build (Maven + Java 21 — multi-arquitectura x86_64 / ARM64)
# ==============================================================================
FROM maven:3.9.9-eclipse-temurin-21-alpine AS builder

WORKDIR /build

# Cache de dependencias Maven antes de copiar el código fuente
COPY pom.xml lombok.config ./
RUN mvn dependency:go-offline -B

COPY src ./src
# Limpia estáticos heredados de v1 conservando css/lamna-theme.css requerido por /privacidad
RUN rm -rf ./src/main/resources/static/js \
           ./src/main/resources/static/manifest.json \
           ./src/main/resources/static/sw.js \
           ./src/main/resources/static/index.html \
           ./src/main/resources/static/assets \
           ./src/main/resources/static/icons \
           ./src/main/resources/static/favicon.svg
COPY --from=frontend-builder /frontend/dist/ ./src/main/resources/static/

RUN mvn clean package -DskipTests -B

# ==============================================================================
# Stage 3: Runtime mínimo con usuario no-root y Healthcheck
# ==============================================================================
FROM eclipse-temurin:21-jre-alpine

RUN apk add --no-cache curl tzdata \
    && addgroup -S spring \
    && adduser -S spring -G spring

WORKDIR /app

COPY --from=builder /build/target/*.jar /app/app.jar
RUN chown spring:spring /app/app.jar

USER spring:spring

EXPOSE 8080

HEALTHCHECK --interval=30s --timeout=5s --retries=3 \
    CMD curl -fsS http://localhost:8080/login || exit 1

ENTRYPOINT ["sh", "-c", "java $JAVA_OPTS -jar /app/app.jar"]
