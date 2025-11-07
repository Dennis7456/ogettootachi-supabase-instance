#!/bin/bash

# Deployment script for Ogetto CMS Sync Service
# Usage: ./scripts/deploy.sh [environment]
# Example: ./scripts/deploy.sh production

set -e

ENVIRONMENT=${1:-staging}
SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
PROJECT_ROOT="$(dirname "$SCRIPT_DIR")"

echo "🚀 Deploying Ogetto CMS Sync Service to $ENVIRONMENT..."

# Validate environment
if [[ ! "$ENVIRONMENT" =~ ^(development|staging|production)$ ]]; then
    echo "❌ Invalid environment: $ENVIRONMENT"
    echo "Valid options: development, staging, production"
    exit 1
fi

# Load environment-specific configuration
ENV_FILE="$PROJECT_ROOT/.env.$ENVIRONMENT"
if [ ! -f "$ENV_FILE" ]; then
    echo "❌ Environment file not found: $ENV_FILE"
    exit 1
fi

echo "✅ Loading configuration from $ENV_FILE"
export $(cat "$ENV_FILE" | grep -v '^#' | xargs)

# Build Docker image
echo "🔨 Building Docker image..."
cd "$PROJECT_ROOT"
docker build -t ogetto-cms-sync-service:$ENVIRONMENT .

# Tag image with timestamp
TIMESTAMP=$(date +%Y%m%d-%H%M%S)
docker tag ogetto-cms-sync-service:$ENVIRONMENT ogetto-cms-sync-service:$ENVIRONMENT-$TIMESTAMP

echo "✅ Docker image built: ogetto-cms-sync-service:$ENVIRONMENT"

# Run database migrations
echo "🗄️  Running database migrations..."
docker run --rm \
    --env-file "$ENV_FILE" \
    --network host \
    ogetto-cms-sync-service:$ENVIRONMENT \
    node dist/scripts/run-migrations.js

echo "✅ Database migrations completed"

# Stop existing containers
echo "🛑 Stopping existing containers..."
docker-compose -f "$PROJECT_ROOT/docker-compose.yml" down

# Start new containers
echo "▶️  Starting new containers..."
docker-compose -f "$PROJECT_ROOT/docker-compose.yml" --env-file "$ENV_FILE" up -d

# Wait for service to be healthy
echo "⏳ Waiting for service to be healthy..."
MAX_RETRIES=30
RETRY_COUNT=0

while [ $RETRY_COUNT -lt $MAX_RETRIES ]; do
    if curl -f http://localhost:${PORT:-3000}/health > /dev/null 2>&1; then
        echo "✅ Service is healthy!"
        break
    fi
    
    RETRY_COUNT=$((RETRY_COUNT + 1))
    echo "Attempt $RETRY_COUNT/$MAX_RETRIES - Service not ready yet..."
    sleep 2
done

if [ $RETRY_COUNT -eq $MAX_RETRIES ]; then
    echo "❌ Service failed to become healthy"
    echo "📋 Container logs:"
    docker-compose -f "$PROJECT_ROOT/docker-compose.yml" logs --tail=50
    exit 1
fi

# Show running containers
echo "📦 Running containers:"
docker-compose -f "$PROJECT_ROOT/docker-compose.yml" ps

# Show recent logs
echo "📋 Recent logs:"
docker-compose -f "$PROJECT_ROOT/docker-compose.yml" logs --tail=20

echo "✅ Deployment completed successfully!"
echo "🌐 Service URL: http://localhost:${PORT:-3000}"
echo "📊 Health check: http://localhost:${PORT:-3000}/health"
echo "📈 Metrics: http://localhost:9090 (Prometheus)"
echo "📊 Dashboard: http://localhost:3001 (Grafana)"
