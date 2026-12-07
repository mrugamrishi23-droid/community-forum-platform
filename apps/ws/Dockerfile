
FROM node:20-alpine

WORKDIR /app

COPY package*.json ./

RUN npm install

COPY . .

ENV DATABASE_URL=postgresql://build:build@localhost:5432/builddb

RUN npx prisma generate

RUN npm run build

EXPOSE 4001

CMD ["node", "dist/index.js"]
