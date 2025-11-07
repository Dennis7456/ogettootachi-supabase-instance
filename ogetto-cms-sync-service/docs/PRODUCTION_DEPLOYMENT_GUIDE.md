# Production Deployment Guide

## Overview

This guide provides step-by-step instructions for deploying the Hygraph CMS Sync Service to production and integrating it with the frontend application.

## Pre-Deployment Checklist

### 1. Environment Preparation

- [ ] Production Hygraph project created and configured
- [ ] Production Supabase project ready
- [ ] Production database migrations applied
- [ ] Environment variables configured
- [ ] SSL certificates obtained (if self-hosting)
- [ ] Domain/subdomain configured
- [ ] Monitoring tools set up

### 2. Code Preparation

- [ ] All tests passing
- [ ] Code reviewed and approved
- [ ] Version tagged in Git
- [ ] Build artifacts generated
- [ ] Dependencies audited for vulnerabilities

### 3. Infrastructure Preparation

- [ ] Production server/container platform ready
- [ ] Redis instance provisioned
- [ ] Database backups configured
- [ ] Load balancer configured (if applicable)
- [ ] Firewall rules configured
- [ ] CDN configured (if applicable)

## Deployment Steps

### Step 1: Backup Existing Data

```bash
# Backup Supabase database
pg_dump $PRODUCTION_DATABASE_URL > backup-$(date +%Y%m%d-%H%M%S).sql

# Backup Hygraph data (export via UI or API)
# Navigate to Hygraph dashboard → Settings → Export
```

### Step 2: Deploy Sync Service

#### Option A: Docker Deployment

```bash
# 1. Build Docker image
cd ogetto-cms-sync-service
docker build -t ogetto-cms-sync-service:latest .

# 2. Tag for registry
docker tag ogetto-cms-sync-service:latest your-registry/ogetto-cms-sync-service:v1.0.0

# 3. Push to registry
docker push your-registry/ogetto-cms-sync-service:v1.0.0

# 4. Deploy using docker-compose
docker-compose -f docker-compose.prod.yml up -d

# 5. Verify deployment
docker ps
docker logs ogetto-cms-sync-service
```

#### Option B: Direct Deployment

```bash
# 1. Clone repository on production server
git clone <repository-url>
cd ogetto-cms-sync-service

# 2. Checkout production tag
git checkout v1.0.0

# 3. Install dependencies
npm ci --production

# 4. Build application
npm run build

# 5. Start with PM2
pm2 start dist/index.js --name cms-sync-service

# 6. Save PM2 configuration
pm2 save
pm2 startup
```

#### Option C: Cloud Platform Deployment

**Heroku**:
```bash
heroku create ogetto-cms-sync-service
heroku addons:create heroku-redis:hobby-dev
git push heroku main
```

**AWS ECS/Fargate**:
```bash
# Use provided CloudFormation template or Terraform configuration
aws cloudformation create-stack \
  --stack-name ogetto-cms-sync \
  --template-body file://infrastructure/aws-ecs.yml
```

**Google Cloud Run**:
```bash
gcloud run deploy ogetto-cms-sync-service \
  --image gcr.io/project-id/ogetto-cms-sync-service \
  --platform managed \
  --region us-central1
```

### Step 3: Configure Environment Variables

Create production `.env` file:

```bash
# Hygraph Configuration
HYGRAPH_ENDPOINT=https://api-region.hygraph.com/v2/project-id/master
HYGRAPH_TOKEN=your-production-token

# Supabase Configuration
SUPABASE_URL=https://your-project.supabase.co
SUPABASE_ANON_KEY=your-anon-key
SUPABASE_SERVICE_ROLE_KEY=your-service-role-key

# Database Configuration
DATABASE_URL=postgresql://user:password@host:5432/database

# Redis Configuration
REDIS_URL=redis://host:6379

# Server Configuration
NODE_ENV=production
PORT=3000
LOG_LEVEL=info

# Sync Configuration
SYNC_RETRY_ATTEMPTS=3
SYNC_RETRY_DELAY_MS=1000
SYNC_MAX_RETRY_DELAY_MS=30000

# Security
JWT_SECRET=your-production-jwt-secret
WEBHOOK_SECRET=your-webhook-secret

# Monitoring
SENTRY_DSN=your-sentry-dsn
```

### Step 4: Run Database Migrations

```bash
# Run all migrations
npm run migrate

# Verify migration status
npm run migrate:status
```

### Step 5: Run Data Migration

```bash
# 1. Preview migration
npm run migrate:to-hygraph -- --dry-run

# 2. Migrate practice areas
npm run migrate:to-hygraph -- --entity practice_area

# 3. Validate practice areas
npm run validate:integrity -- --entity practice_area

# 4. Migrate team members
npm run migrate:to-hygraph -- --entity team_member

# 5. Validate team members
npm run validate:integrity -- --entity team_member

# 6. Final validation
npm run validate:integrity -- --report production-validation.json

# 7. Fix any issues
npm run validate:integrity -- --fix
```

### Step 6: Configure Webhooks

#### Hygraph Webhooks

1. Navigate to Hygraph dashboard → Settings → Webhooks
2. Create webhook for each content type:
   - **URL**: `https://your-domain.com/webhooks/hygraph`
   - **Events**: Create, Update, Delete, Publish, Unpublish
   - **Secret**: Use `WEBHOOK_SECRET` from environment
   - **Content Types**: PracticeArea, TeamMember, Insight, Resource, JobPosting

#### Supabase Webhooks

1. Navigate to Supabase dashboard → Database → Webhooks
2. Create webhook for each table:
   - **URL**: `https://your-domain.com/webhooks/supabase`
   - **Events**: INSERT, UPDATE, DELETE
   - **Tables**: practice_areas, team_members, contact_messages, appointments

### Step 7: Update Frontend Configuration

#### Update GraphQL Endpoint

```javascript
// ogetto-otachi-frontend/src/lib/cmsGraphQLClient.js

const CMS_GRAPHQL_ENDPOINT = process.env.REACT_APP_CMS_GRAPHQL_ENDPOINT || 
  'https://your-sync-service.com/graphql';

export const cmsGraphQLClient = new GraphQLClient(CMS_GRAPHQL_ENDPOINT, {
  headers: {
    authorization: `Bearer ${getAuthToken()}`
  }
});
```

#### Update REST API Endpoint

```javascript
// ogetto-otachi-frontend/src/lib/api.js

const API_BASE_URL = process.env.REACT_APP_API_BASE_URL || 
  'https://your-sync-service.com/api';

export const apiClient = axios.create({
  baseURL: API_BASE_URL,
  headers: {
    'Content-Type': 'application/json'
  }
});
```

#### Update Environment Variables

```bash
# ogetto-otachi-frontend/.env.production

REACT_APP_CMS_GRAPHQL_ENDPOINT=https://your-sync-service.com/graphql
REACT_APP_API_BASE_URL=https://your-sync-service.com/api
REACT_APP_SUPABASE_URL=https://your-project.supabase.co
REACT_APP_SUPABASE_ANON_KEY=your-anon-key
```

### Step 8: Deploy Frontend

```bash
# 1. Build frontend with production config
cd ogetto-otachi-frontend
npm run build

# 2. Deploy to hosting platform
# Firebase Hosting
firebase deploy --only hosting

# Netlify
netlify deploy --prod

# Vercel
vercel --prod

# AWS S3 + CloudFront
aws s3 sync build/ s3://your-bucket/
aws cloudfront create-invalidation --distribution-id YOUR_ID --paths "/*"
```

### Step 9: Validate Sync Operations

#### Test Practice Area Sync

```bash
# 1. Create practice area in Hygraph
# Use Hygraph UI or GraphQL API

# 2. Verify sync to Supabase
curl https://your-sync-service.com/api/practice-areas

# 3. Update in Supabase
# Use Supabase UI or SQL

# 4. Verify sync to Hygraph
# Check Hygraph UI
```

#### Test Team Member Sync

```bash
# 1. Create team member in Hygraph
# Use Hygraph UI

# 2. Verify sync to Supabase
curl https://your-sync-service.com/api/team-members

# 3. Update email in Supabase
# Use Supabase UI

# 4. Verify sync to Hygraph
# Check Hygraph UI
```

#### Test Form Submissions

```bash
# 1. Submit contact form from frontend
# Use frontend UI

# 2. Verify in Supabase
# Check contact_messages table

# 3. Verify practice area reference
# Check practice_area_id matches
```

### Step 10: Final Data Integrity Verification

```bash
# Run comprehensive validation
npm run validate:integrity -- --report final-production-validation.json

# Review report
cat final-production-validation.json

# Fix any critical issues
npm run validate:integrity -- --fix

# Verify fix
npm run validate:integrity
```

## Post-Deployment Verification

### 1. Health Checks

```bash
# Sync service health
curl https://your-sync-service.com/health

# Expected response:
{
  "status": "healthy",
  "timestamp": "2024-01-15T10:30:00Z",
  "services": {
    "hygraph": "connected",
    "supabase": "connected",
    "redis": "connected",
    "database": "connected"
  }
}
```

### 2. Metrics Check

```bash
# Check Prometheus metrics
curl https://your-sync-service.com/metrics

# Verify key metrics:
# - sync_operations_total
# - sync_errors_total
# - webhook_events_received
# - api_requests_total
```

### 3. Log Verification

```bash
# Check application logs
docker logs ogetto-cms-sync-service --tail 100

# Or with PM2
pm2 logs cms-sync-service --lines 100

# Look for:
# - Successful startup
# - Database connections
# - Webhook registrations
# - No critical errors
```

### 4. Frontend Integration Test

1. **Navigate to website**: https://your-domain.com
2. **Test practice areas page**: Verify content loads from Hygraph
3. **Test team page**: Verify team members display correctly
4. **Submit contact form**: Verify submission works
5. **Book appointment**: Verify booking works
6. **Check admin dashboard**: Verify sync status displays

### 5. Sync Performance Test

```bash
# Create multiple records in quick succession
# Monitor sync latency in metrics

# Expected sync time: < 30 seconds
# Expected success rate: > 99%
```

## Monitoring Setup

### 1. Application Monitoring

```bash
# Set up Sentry for error tracking
# Already configured via SENTRY_DSN

# Set up New Relic (optional)
npm install newrelic
# Add newrelic.js configuration
```

### 2. Infrastructure Monitoring

```bash
# Prometheus + Grafana
# Import provided dashboard: monitoring/grafana-dashboard.json

# CloudWatch (AWS)
# Metrics automatically collected

# Stackdriver (GCP)
# Metrics automatically collected
```

### 3. Alerting

Configure alerts for:
- Sync failures (> 5 in 5 minutes)
- High error rate (> 1% of requests)
- Service downtime
- Database connection failures
- Redis connection failures
- Webhook delivery failures

### 4. Log Aggregation

```bash
# ELK Stack
# Configure Filebeat to ship logs

# Datadog
# Install Datadog agent

# CloudWatch Logs (AWS)
# Configure log group and streams
```

## Rollback Procedure

If deployment fails or causes issues:

### 1. Immediate Rollback

```bash
# Docker deployment
docker-compose -f docker-compose.prod.yml down
docker-compose -f docker-compose.prod.yml up -d --build previous-version

# PM2 deployment
pm2 stop cms-sync-service
git checkout previous-version
npm ci --production
npm run build
pm2 restart cms-sync-service

# Cloud platform
# Use platform-specific rollback commands
```

### 2. Database Rollback

```bash
# Restore database backup
psql $PRODUCTION_DATABASE_URL < backup-YYYYMMDD-HHMMSS.sql

# Rollback migrations
npm run migrate:rollback
```

### 3. Frontend Rollback

```bash
# Redeploy previous frontend version
git checkout previous-frontend-version
npm run build
# Deploy using your platform's commands
```

### 4. Verify Rollback

```bash
# Check service health
curl https://your-sync-service.com/health

# Verify frontend
# Navigate to website and test functionality

# Check logs for errors
docker logs ogetto-cms-sync-service --tail 100
```

## Troubleshooting

### Issue: Sync Service Won't Start

**Symptoms**: Service crashes on startup

**Solutions**:
1. Check environment variables
2. Verify database connectivity
3. Check Redis connectivity
4. Review startup logs
5. Verify port availability

### Issue: Webhooks Not Working

**Symptoms**: Changes not syncing

**Solutions**:
1. Verify webhook URLs are accessible
2. Check webhook secrets match
3. Review webhook logs in Hygraph/Supabase
4. Test webhook endpoint manually
5. Check firewall rules

### Issue: High Sync Latency

**Symptoms**: Sync takes > 30 seconds

**Solutions**:
1. Check network latency
2. Review database query performance
3. Check Redis performance
4. Increase worker processes
5. Optimize batch sizes

### Issue: Data Inconsistencies

**Symptoms**: Data doesn't match between systems

**Solutions**:
1. Run validation script
2. Check sync metadata
3. Review conflict resolution logs
4. Manually reconcile data
5. Re-run migration if needed

## Maintenance

### Regular Tasks

**Daily**:
- Monitor error rates
- Check sync latency
- Review critical alerts

**Weekly**:
- Review sync statistics
- Check database performance
- Update dependencies (security patches)
- Review and archive logs

**Monthly**:
- Run data integrity validation
- Review and optimize queries
- Update documentation
- Conduct security audit

### Backup Strategy

**Database Backups**:
- Automated daily backups
- Retain for 30 days
- Test restore monthly

**Configuration Backups**:
- Version control all configs
- Document all manual changes
- Maintain runbook

## Security Considerations

### 1. API Security

- Use HTTPS only
- Implement rate limiting
- Validate all inputs
- Use JWT authentication
- Rotate secrets regularly

### 2. Database Security

- Use connection pooling
- Implement RLS policies
- Encrypt sensitive data
- Regular security audits
- Monitor for SQL injection

### 3. Webhook Security

- Verify webhook signatures
- Use HTTPS endpoints
- Implement replay protection
- Rate limit webhook endpoints
- Log all webhook events

## Support and Escalation

### Level 1: Self-Service

- Check this documentation
- Review logs
- Run validation scripts
- Check monitoring dashboards

### Level 2: Team Support

- Contact development team
- Provide logs and error messages
- Share validation reports
- Document reproduction steps

### Level 3: Vendor Support

- Hygraph support: support@hygraph.com
- Supabase support: support@supabase.io
- Cloud platform support

## Conclusion

Following this guide ensures a smooth production deployment of the Hygraph CMS Sync Service. Always test in staging first, maintain backups, and monitor closely after deployment.

For questions or issues, refer to the main README.md or contact the development team.
