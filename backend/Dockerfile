# One Dockerfile for all four Java services. Pick the service with a build argument:
#   docker build --build-arg SERVICE=loan-service -t loan-service backend
# (docker-compose.yml does this for you.)

FROM maven:3.9-eclipse-temurin-17 AS build
ARG SERVICE
WORKDIR /build
# Download dependencies first so they are cached until the pom changes
COPY ${SERVICE}/pom.xml .
RUN mvn -B -q dependency:go-offline
COPY ${SERVICE}/src ./src
RUN mvn -B -q -DskipTests package && cp target/*.jar /build/app.jar

FROM eclipse-temurin:17-jre
RUN useradd --system --create-home appuser
WORKDIR /app
COPY --from=build /build/app.jar app.jar
USER appuser
ENTRYPOINT ["java", "-jar", "/app/app.jar"]
