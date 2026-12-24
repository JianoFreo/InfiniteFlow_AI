FROM maven:3.9-eclipse-temurin-17 AS build
WORKDIR /build
COPY pom.xml .
COPY src ./src
# Waits and retries when a download fails. The cache keeps finished downloads between tries and builds, and
# both Java services share it (one at a time).
RUN --mount=type=cache,id=tweenly-m2,target=/root/.m2,sharing=locked \
    for i in 1 2 3 4 5; do \
      mvn -q -B -U -DskipTests -Daether.connector.connectTimeout=30000 package && exit 0; \
      echo "Build failed (try $i of 5), waiting 15 s"; sleep 15; \
    done; exit 1

FROM eclipse-temurin:17-jre
# ffprobe for reading video info, ffmpeg for the stream-copy merge
RUN apt-get update \
    && apt-get install -y --no-install-recommends ffmpeg curl \
    && rm -rf /var/lib/apt/lists/*
WORKDIR /app
COPY --from=build /build/target/*.jar app.jar
EXPOSE 8082
ENTRYPOINT ["java", "-XX:MaxRAMPercentage=75", "-jar", "app.jar"]
