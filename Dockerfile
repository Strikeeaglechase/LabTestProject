FROM node:22-bookworm-slim

WORKDIR /app
COPY package.json package-lock.json tsconfig.json ./
COPY src ./src
COPY public ./public

RUN npm install --include=dev
RUN ./node_modules/.bin/tsc -p tsconfig.json --skipLibCheck

USER node
EXPOSE 3000
CMD ["node", "dist/index.js"]
