# A stable Node image
FROM node:22-slim

# Install openssl (required for Prisma)
RUN apt-get update && apt-get install -y --no-install-recommends openssl \
    && rm -rf /var/lib/apt/lists/*
WORKDIR /app

# Copy package files and install dependencies
COPY package*.json ./
COPY prisma ./prisma/
RUN npm ci

# Copy the rest of the source code
COPY . .

RUN npx prisma generate

RUN npm run build

EXPOSE 3000

# Start command: apply migrations first, then start the server
CMD ["sh", "-c", "npx prisma migrate deploy && npm start"]