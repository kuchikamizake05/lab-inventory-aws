FROM node:24-alpine
WORKDIR /app
COPY server.mjs index.html InterVariable.woff2 Inter-LICENSE.txt ./
USER node
EXPOSE 8081
CMD ["node", "server.mjs"]
