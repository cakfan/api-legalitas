FROM oven/bun:1.3-debian

WORKDIR /app

COPY package.json bun.lock* ./
RUN bun install --frozen-lockfile --production

COPY . .

WORKDIR /data

VOLUME /data

EXPOSE 3000

CMD ["bun", "run", "/app/index.ts"]
