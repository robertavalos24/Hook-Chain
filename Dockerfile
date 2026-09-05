FROM node:22-slim

WORKDIR /app

# Install dependencies first (layer caching)
COPY package*.json ./
RUN npm install

# Copy application code
COPY . .

# Build Vite frontend assets
RUN npm run build

# Set production environment and default port for Cloud Run
ENV NODE_ENV=production
ENV PORT=8080
EXPOSE 8080

# Run the Express backend
CMD ["npm", "start"]
