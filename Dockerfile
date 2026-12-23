FROM node:22-bookworm-slim AS ui
WORKDIR /app/web
COPY web/package*.json ./
RUN npm ci
COPY web/ ./
COPY src/main/resources/samples.json /app/src/main/resources/samples.json
RUN npm run build

FROM maven:3.9-eclipse-temurin-21 AS build
WORKDIR /app
COPY pom.xml .
COPY src/ src/
COPY --from=ui /app/web/dist web/dist
RUN mvn -B -DskipTests package

FROM eclipse-temurin:21-jre-jammy
RUN apt-get update && apt-get install -y --no-install-recommends fonts-dejavu-core && rm -rf /var/lib/apt/lists/* \
    && useradd -m register
WORKDIR /home/register
COPY --from=build /app/target/document-workflow-1.0.0.jar app.jar
USER register
EXPOSE 8080
ENTRYPOINT ["java","-jar","app.jar","--server.address=0.0.0.0"]
