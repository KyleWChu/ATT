# ATT Voice Messaging Backend - Production Dockerfile
# Single-stage build with node:20-slim for optimal image size

FROM node:20-slim

# Install dumb-init for proper signal handling
RUN apt-get update && apt-get install -y --no-install-recommends \
    dumb-init \
    && rm -rf /var/lib/apt/lists/*

# Set working directory
WORKDIR /app

# Copy package files
COPY package*.json ./

# Install production dependencies only
RUN npm ci --only=production && npm cache clean --force

# Copy TypeScript configuration and source code
COPY tsconfig.json ./
COPY src ./src

# Install TypeScript as dev dependency for build only
RUN npm install --save-dev typescript && \
    npm run build && \
    npm uninstall typescript

# Remove source files after build (keep only compiled dist/)
RUN rm -rf src tsconfig.json

# Create non-root user for security
RUN groupadd -r appuser && useradd -r -g appuser appuser && \
    chown -R appuser:appuser /app

# Switch to non-root user
USER appuser

# Expose application port
EXPOSE 3000

# Health check - pings /health endpoint every 30s
# Timeout after 10s, start checking after 30s, fail after 3 consecutive failures
HEALTHCHECK --interval=30s --timeout=10s --start-period=30s --retries=3 \
    CMD node -e "require('http').get('http://localhost:3000/health', (r) => {process.exit(r.statusCode === 200 ? 0 : 1)})"

# Use dumb-init to handle signals properly
ENTRYPOINT ["dumb-init", "--"]

# Start application
CMD ["node", "dist/index.js"]
