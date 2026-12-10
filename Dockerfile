FROM node:24-alpine
WORKDIR /app
COPY api.mjs .
RUN mkdir /data && chown node:node /data
ENV INVENTORY_DB=/data/inventory.sqlite
USER node
EXPOSE 8080
CMD ["node", "api.mjs"]
