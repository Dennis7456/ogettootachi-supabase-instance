# Deployment Guide

This guide covers deploying the Ogetto CMS Sync Service to various environments.

## Prerequisites

- Docker and Docker Compose installed
- Node.js 18+ (for local development)
- Access to Hygraph and Supabase accounts
- SSH access to deployment servers (for production)

## Environment Setup

### 1. Configure Environment Variables

Copy the appropriate environment template:

```bash
# For staging
cp .env.staging .env

# For production
cp .env.production .env
```

Fill in all required values in the `.env` file.

### 2. Generate Secrets

Generate secure secrets for your environment:

```bash
./scripts/manage-secrets.sh generate staging
```

Add the generated secrets to your `.env` file.

## Local Development Deployment

### Using Docker Compose

```bash
# Build and start all services
docker-compose up -d

# View logs
docker-compose logs -f sync-service

# Stop services
docker-compose down
```

### Using Node.js Directly

```bash
# Install dependencies
npm install

# Run migrations
npm run migrate

# Start development server
npm run dev
```

## Staging Deployment

### Manual Deployment

```bash
# Deploy to staging
./scripts/deploy.sh staging

# Check deployment status
curl https://sync-staging.ogetto.com/health
```

### Automated Deployment (CI/CD)

Push to the `staging` branch to trigger automatic deployment:

```bash
git push origin staging
```

## Production Deployment

### Pre-deployment Checklist

- [ ] All tests passing
- [ ] Staging deployment verified
- [ ] Database migrations tested
- [ ] Secrets rotated (if needed)
- [ ] Monitoring configured
- [ ] Backup created

### Manual Deployment

```bash
# Deploy to production
./scripts/deploy.sh production

# Verify deployment
curl https://sync.ogetto.com/health
```

### Automated Deployment (CI/CD)

Push to the `main` branch to trigger automatic deployment:

```bash
git push origin main
```

## Rollback Procedure

If a deployment fails or causes issues:

```bash
# List available versions
./scripts/rollback.sh production

# Rollback to specific version
./scripts/rollback.sh production 20240107-143000
```

## Database Migrations

### Running Migrations

Migrations run automatically during deployment. To run manually:

```bash
# Check migration status
npm run migrate:status

# Run pending migrations
npm run migrate

# Rollback last migration
npm run migrate:rollback
```

## Monitoring

### Health Checks

```bash
# Service health
curl http://localhost:3000/health

# Detailed health status
curl http://localhost:3000/health | jq
```

### Accessing Monitoring Tools

- **Prometheus**: http://localhost:9090
- **Grafana**: http://localhost:3001 (default: admin/admin)
- **Service Logs**: `docker-compose logs -f sync-service`

## Secrets Management

### Generating New Secrets

```bash
./scripts/manage-secrets.sh generate production
```

### Rotating Secrets

```bash
./scripts/manage-secrets.sh rotate production
```

### Encrypting Secrets

```bash
export ENCRYPTION_KEY="your-encryption-key"
./scripts/manage-secrets.sh encrypt production
```

### Decrypting Secrets

```bash
export ENCRYPTION_KEY="your-encryption-key"
./scripts/manage-secrets.sh decrypt production
```

## Scaling

### Horizontal Scaling

To run multiple instances:

```bash
docker-compose up -d --scale sync-service=3
```

### Load Balancing

Configure a load balancer (nginx, HAProxy) to distribute traffic:

```nginx
upstream sync_service {
    server localhost:3000;
    server localhost:3001;
    server localhost:3002;
}

server {
    listen 80;
    server_name sync.ogetto.com;

    location / {
        proxy_pass http://sync_service;
        proxy_set_header Host $host;
        proxy_set_header X-Real-IP $remote_addr;
    }
}
```

## Troubleshooting

### Service Won't Start

1. Check logs: `docker-compose logs sync-service`
2. Verify environment variables: `docker-compose config`
3. Check database connectivity: `docker-compose exec sync-service node -e "require('./dist/utils/db').testConnection()"`

### High Memory Usage

1. Check Redis cache size: `docker-compose exec redis redis-cli INFO memory`
2. Review sync batch sizes in configuration
3. Monitor with Grafana dashboards

### Sync Failures

1. Check webhook endpoints are accessible
2. Verify API tokens are valid
3. Review conflict resolution logs
4. Check queue status: `curl http://localhost:3000/queue/status`

## Security Best Practices

1. **Never commit `.env` files** - Use `.env.example` as template
2. **Rotate secrets regularly** - Use the secrets management script
3. **Use HTTPS in production** - Configure SSL/TLS certificates
4. **Limit network access** - Use firewall rules and security groups
5. **Monitor for suspicious activity** - Set up alerts for unusual patterns
6. **Keep dependencies updated** - Run `npm audit` regularly
7. **Use non-root containers** - Already configured in Dockerfile
8. **Encrypt sensitive data** - Use encryption for secrets at rest

## Backup and Recovery

### Database Backup

```bash
# Backup sync metadata
docker-compose exec postgres pg_dump -U postgres sync_service > backup.sql

# Restore from backup
docker-compose exec -T postgres psql -U postgres sync_service < backup.sql
```

### Redis Backup

```bash
# Backup Redis data
docker-compose exec redis redis-cli SAVE
docker cp ogetto-redis:/data/dump.rdb ./redis-backup.rdb

# Restore Redis data
docker cp ./redis-backup.rdb ogetto-redis:/data/dump.rdb
docker-compose restart redis
```

## Performance Optimization

### Database Optimization

- Enable connection pooling (configured by default)
- Add indexes for frequently queried fields
- Monitor slow queries with Prometheus

### Caching Strategy

- Configure Redis cache TTL based on data volatility
- Use CDN for static content
- Implement query result caching

### Rate Limiting

Adjust rate limits based on traffic patterns:

```env
RATE_LIMIT_WINDOW_MS=900000  # 15 minutes
RATE_LIMIT_MAX_REQUESTS=100  # per window
```

## Support

For deployment issues or questions:

- Check logs: `docker-compose logs -f`
- Review documentation: `/docs`
- Contact: devops@ogetto.com
