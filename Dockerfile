# ==============================================================================
# Stage 1: Build (multi-arquitectura x86_64 / ARM64)
# ==============================================================================
FROM maven:3.9.9-eclipse-temurin-21-alpine AS builder

WORKDIR /build

# Cache de dependencias Maven antes de copiar el código fuente
COPY pom.xml lombok.config ./
RUN mvn dependency:go-offline -B

COPY src ./src
RUN mvn clean package -DskipTests -B

# ==============================================================================
# Stage 2: Runtime mínimo con usuario no-root y Healthcheck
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
