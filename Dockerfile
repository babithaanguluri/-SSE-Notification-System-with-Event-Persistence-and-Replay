FROM node:20-alpine

WORKDIR /app

# Install curl for the docker-compose healthcheck
RUN apk add --no-cache curl

COPY package*.json ./
RUN npm install

COPY . .

EXPOSE 8080

CMD ["npm", "start"]
