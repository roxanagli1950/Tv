FROM node:20-bookworm-slim
RUN apt-get update && apt-get install -y --no-install-recommends ffmpeg ca-certificates && rm -rf /var/lib/apt/lists/*
WORKDIR /app
COPY server.js package.json ./
RUN npm install --omit=dev
RUN mkdir -p /app/public/stream
EXPOSE 10000
CMD ["npm", "start"]
