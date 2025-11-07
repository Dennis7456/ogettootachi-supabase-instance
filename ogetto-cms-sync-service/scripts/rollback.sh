#!/bin/bash

# Rollback script for Ogetto CMS Sync Service
# Usage: ./scripts/rollback.sh [environment] [version]
# Example: ./scripts/rollback.sh production 20240107-143000

set -e

ENVIRONMENT=${1:-staging}
VERSION=${2}
SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
PROJECT_ROOT="$(dirname "$SCRIPT_DIR")"

echo "⏪ Rolling back Ogetto CMS Sync Service in $ENVIRONMENT..."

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

# If version not specified, list available versions
if [ -z "$VERSION" ]; then
    echo "📋 Available versions:"
    docker images ogetto-cms-sync-service --format "{{.Tag}}" | grep "$ENVIRONMENT-" | head -10
    echo ""
    echo "Usage: ./scripts/rollback.sh $ENVIRONMENT <version>"
    exit 1
fi

# Check if version exists
if ! docker images ogetto-cms-sync-service:$ENVIRONMENT-$VERSION --format "{{.Tag}}" | grep -q "$ENVIRONMENT-$VERSION"; then
    echo "❌ Version not found: $ENVIRONMENT-$VERSION"
    echo "Available versions:"
    docker images ogetto-cms-sync-service --format "{{.Tag}}" | grep "$ENVIRONMENT-"
    exit 1
fi

echo "🔄 Rolling back to version: $ENVIRONMENT-$VERSION"

# Tag the rollback version as current
docker tag ogetto-cms-sync-service:$ENVIRONMENT-$VERSION ogetto-cms-sync-service:$ENVIRONMENT

# Stop existing containers
echo "🛑 Stopping existing containers..."
cd "$PROJECT_ROOT"
docker-compose down

# Start containers with rollback version
echo "▶️  Starting containers with rollback version..."
docker-compose --env-file "$ENV_FILE" up -d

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
    echo "❌ Service failed to become healthy after rollback"
    echo "📋 Container logs:"
    docker-compose logs --tail=50
    exit 1
fi

# Show running containers
echo "📦 Running containers:"
docker-compose ps

# Show recent logs
echo "📋 Recent logs:"
docker-compose logs --tail=20

echo "✅ Rollback completed successfully!"
echo "🌐 Service URL: http://localhost:${PORT:-3000}"
echo "📊 Health check: http://localhost:${PORT:-3000}/health"
