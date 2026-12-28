FROM node:22.16.0-slim
WORKDIR /app
COPY package.json ./
COPY src ./src
CMD ["node","src/server.js"]
