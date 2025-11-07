#!/bin/bash

# Secrets management script for Ogetto CMS Sync Service
# Usage: ./scripts/manage-secrets.sh [command] [environment]
# Commands: generate, encrypt, decrypt, rotate

set -e

COMMAND=${1}
ENVIRONMENT=${2:-staging}
SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
PROJECT_ROOT="$(dirname "$SCRIPT_DIR")"

# Function to generate random secret
generate_secret() {
    openssl rand -base64 32
}

# Function to generate JWT secret
generate_jwt_secret() {
    openssl rand -hex 64
}

# Function to generate webhook secret
generate_webhook_secret() {
    openssl rand -hex 32
}

# Function to encrypt secrets file
encrypt_secrets() {
    local env_file="$PROJECT_ROOT/.env.$ENVIRONMENT"
    local encrypted_file="$PROJECT_ROOT/.env.$ENVIRONMENT.enc"
    
    if [ ! -f "$env_file" ]; then
        echo "❌ Environment file not found: $env_file"
        exit 1
    fi
    
    echo "🔐 Encrypting secrets for $ENVIRONMENT..."
    openssl enc -aes-256-cbc -salt -in "$env_file" -out "$encrypted_file" -k "${ENCRYPTION_KEY}"
    echo "✅ Secrets encrypted: $encrypted_file"
}

# Function to decrypt secrets file
decrypt_secrets() {
    local encrypted_file="$PROJECT_ROOT/.env.$ENVIRONMENT.enc"
    local env_file="$PROJECT_ROOT/.env.$ENVIRONMENT"
    
    if [ ! -f "$encrypted_file" ]; then
        echo "❌ Encrypted file not found: $encrypted_file"
        exit 1
    fi
    
    echo "🔓 Decrypting secrets for $ENVIRONMENT..."
    openssl enc -aes-256-cbc -d -in "$encrypted_file" -out "$env_file" -k "${ENCRYPTION_KEY}"
    echo "✅ Secrets decrypted: $env_file"
}

# Function to rotate secrets
rotate_secrets() {
    echo "🔄 Rotating secrets for $ENVIRONMENT..."
    
    local env_file="$PROJECT_ROOT/.env.$ENVIRONMENT"
    if [ ! -f "$env_file" ]; then
        echo "❌ Environment file not found: $env_file"
        exit 1
    fi
    
    # Backup current file
    cp "$env_file" "$env_file.backup.$(date +%Y%m%d-%H%M%S)"
    
    # Generate new secrets
    NEW_JWT_SECRET=$(generate_jwt_secret)
    NEW_WEBHOOK_SECRET=$(generate_webhook_secret)
    NEW_REDIS_PASSWORD=$(generate_secret)
    
    # Update secrets in file
    sed -i.tmp "s/^JWT_SECRET=.*/JWT_SECRET=$NEW_JWT_SECRET/" "$env_file"
    sed -i.tmp "s/^WEBHOOK_SECRET=.*/WEBHOOK_SECRET=$NEW_WEBHOOK_SECRET/" "$env_file"
    sed -i.tmp "s/^REDIS_PASSWORD=.*/REDIS_PASSWORD=$NEW_REDIS_PASSWORD/" "$env_file"
    rm -f "$env_file.tmp"
    
    echo "✅ Secrets rotated successfully"
    echo "⚠️  Please update these secrets in your deployment environment:"
    echo "   - JWT_SECRET"
    echo "   - WEBHOOK_SECRET"
    echo "   - REDIS_PASSWORD"
}

# Function to generate all secrets for new environment
generate_all_secrets() {
    echo "🔑 Generating secrets for $ENVIRONMENT..."
    
    echo ""
    echo "Add these to your .env.$ENVIRONMENT file:"
    echo "----------------------------------------"
    echo "JWT_SECRET=$(generate_jwt_secret)"
    echo "WEBHOOK_SECRET=$(generate_webhook_secret)"
    echo "REDIS_PASSWORD=$(generate_secret)"
    echo "POSTGRES_PASSWORD=$(generate_secret)"
    echo "GRAFANA_PASSWORD=$(generate_secret)"
    echo "----------------------------------------"
}

# Main command handler
case "$COMMAND" in
    generate)
        generate_all_secrets
        ;;
    encrypt)
        if [ -z "$ENCRYPTION_KEY" ]; then
            echo "❌ ENCRYPTION_KEY environment variable not set"
            exit 1
        fi
        encrypt_secrets
        ;;
    decrypt)
        if [ -z "$ENCRYPTION_KEY" ]; then
            echo "❌ ENCRYPTION_KEY environment variable not set"
            exit 1
        fi
        decrypt_secrets
        ;;
    rotate)
        rotate_secrets
        ;;
    *)
        echo "Usage: $0 {generate|encrypt|decrypt|rotate} [environment]"
        echo ""
        echo "Commands:"
        echo "  generate  - Generate new secrets for an environment"
        echo "  encrypt   - Encrypt secrets file (requires ENCRYPTION_KEY)"
        echo "  decrypt   - Decrypt secrets file (requires ENCRYPTION_KEY)"
        echo "  rotate    - Rotate existing secrets"
        echo ""
        echo "Environments: development, staging, production"
        exit 1
        ;;
esac
