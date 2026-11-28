FROM node:26.13.1-alpine AS build

WORKDIR /src

COPY package.json package-lock.json ./
RUN npm ci

COPY . .
RUN npm run build

FROM caddy:2.10.2-alpine

COPY --from=build /src/dist /srv
