FROM node:24-alpine

WORKDIR /app

COPY package*.json ./
RUN npm install --omit=dev

COPY client/package*.json ./client/
RUN npm --prefix client install

COPY server ./server
COPY client ./client
COPY api ./api

RUN npm --prefix client run build

ENV NODE_ENV=production
ENV PORT=5000
ENV DB_PATH=/data/noor_zari.sqlite
ENV UPLOAD_DIR=/data/uploads

RUN mkdir -p /data/uploads

EXPOSE 5000

CMD ["npm", "start"]
