FROM node:22.16.0-slim
WORKDIR /app
COPY package.json ./
COPY package-lock.json ./
RUN npm ci --omit=dev
COPY src ./src
CMD ["sh","-c","node src/init-db.js && node src/server.js"]
