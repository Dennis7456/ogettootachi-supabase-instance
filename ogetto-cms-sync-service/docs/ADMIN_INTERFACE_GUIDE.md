# Admin Interface Guide: Conflict Resolution

## Overview

This guide provides step-by-step instructions for administrators to use the conflict resolution interface to manage data synchronization conflicts between Hygraph CMS and Supabase.

## Table of Contents

1. [Getting Started](#getting-started)
2. [Understanding Conflicts](#understanding-conflicts)
3. [Viewing Conflicts](#viewing-conflicts)
4. [Resolving Conflicts](#resolving-conflicts)
5. [Monitoring and Reporting](#monitoring-and-reporting)
6. [Best Practices](#best-practices)

## Getting Started

### Prerequisites

- Admin access to the sync service API
- API authentication credentials
- Basic understanding of the data model

### API Base URL

```
Production: https://sync.ogetto.com
Development: http://localhost:3001
```

## Understanding Conflicts

### What is a Conflict?

A conflict occurs when the same data exists in both Hygraph CMS and Supabase with different values. The sync service detects these conflicts and requires manual or automatic resolution.

### Conflict Types

1. **Content Conflicts**: Different values for content fields (name, description, etc.)
2. **Reference Conflicts**: Mismatched relationships between entities
3. **Status Conflicts**: Different status values (active/inactive, published/draft)
4. **Deletion Conflicts**: Attempts to delete data that has dependencies

### Conflict Status

- **Pending**: Awaiting review and resolution
- **Approved**: Resolved and applied to both systems
- **Rejected**: Rejected without resolution
- **Auto-Resolved**: Automatically resolved by the system

## Viewing Conflicts

### List All Pending Conflicts

```bash
curl -X GET "http://localhost:3001/conflicts?status=pending" \
  -H "Authorization: Bearer YOUR_TOKEN"
```

**Response:**
```json
{
  "success": true,
  "data": [
    {
      "id": "conflict-uuid",
      "entityType": "practice_area",
      "hygraphId": "hygraph-123",
      "supabaseId": "uuid-456",
      "conflictFields": ["description"],
      "hygraphValues": {
        "name": "Corporate Law",
        "description": "Updated comprehensive description"
      },
      "supabaseValues": {
        "name": "Corporate Law",
        "description": "Original description"
      },
      "status": "pending",
      "createdAt": "2024-11-07T10:00:00Z"
    }
  ],
  "pagination": {
    "total": 25,
    "limit": 50,
    "offset": 0
  }
}
```

### Filter Conflicts

**By Entity Type:**
```bash
curl -X GET "http://localhost:3001/conflicts?entityType=practice_area" \
  -H "Authorization: Bearer YOUR_TOKEN"
```

**By Date Range:**
```bash
curl -X GET "http://localhost:3001/conflicts?fromDate=2024-11-01&toDate=2024-11-07" \
  -H "Authorization: Bearer YOUR_TOKEN"
```

**Combined Filters:**
```bash
curl -X GET "http://localhost:3001/conflicts?status=pending&entityType=team_member&limit=10" \
  -H "Authorization: Bearer YOUR_TOKEN"
```

### View Specific Conflict

```bash
curl -X GET "http://localhost:3001/conflicts/conflict-uuid" \
  -H "Authorization: Bearer YOUR_TOKEN"
```

### View Conflict History

```bash
curl -X GET "http://localhost:3001/conflicts/conflict-uuid/audit-log" \
  -H "Authorization: Bearer YOUR_TOKEN"
```

**Response:**
```json
{
  "success": true,
  "data": [
    {
      "id": "log-uuid",
      "action": "detected",
      "performedBy": "system",
      "previousState": null,
      "newState": { "status": "pending" },
      "createdAt": "2024-11-07T10:00:00Z"
    },
    {
      "id": "log-uuid-2",
      "action": "reviewed",
      "performedBy": "admin@ogetto.com",
      "previousState": { "status": "pending" },
      "newState": { "status": "pending", "reviewed": true },
      "notes": "Reviewed conflict, preparing resolution",
      "createdAt": "2024-11-07T10:30:00Z"
    }
  ]
}
```

## Resolving Conflicts

### Resolution Strategies

#### 1. Hygraph Wins (hygraph_wins)

Use when Hygraph has the most recent or correct data.

```bash
curl -X POST "http://localhost:3001/conflicts/conflict-uuid/resolve" \
  -H "Authorization: Bearer YOUR_TOKEN" \
  -H "Content-Type: application/json" \
  -d '{
    "resolutionStrategy": "hygraph_wins",
    "resolvedBy": "admin@ogetto.com",
    "notes": "Hygraph contains the latest approved content"
  }'
```

**Use Cases:**
- Content updates made in Hygraph CMS
- Practice area descriptions updated by content team
- Insights and resources published in Hygraph

#### 2. Supabase Wins (supabase_wins)

Use when Supabase has the authoritative data.

```bash
curl -X POST "http://localhost:3001/conflicts/conflict-uuid/resolve" \
  -H "Authorization: Bearer YOUR_TOKEN" \
  -H "Content-Type: application/json" \
  -d '{
    "resolutionStrategy": "supabase_wins",
    "resolvedBy": "admin@ogetto.com",
    "notes": "Supabase has the correct authentication data"
  }'
```

**Use Cases:**
- Team member email addresses
- User authentication data
- Appointment and application records

#### 3. Merge (merge)

Merge both datasets, with Hygraph taking precedence on conflicts.

```bash
curl -X POST "http://localhost:3001/conflicts/conflict-uuid/resolve" \
  -H "Authorization: Bearer YOUR_TOKEN" \
  -H "Content-Type: application/json" \
  -d '{
    "resolutionStrategy": "merge",
    "resolvedBy": "admin@ogetto.com",
    "notes": "Merging both datasets"
  }'
```

**Use Cases:**
- Non-conflicting fields from both systems
- Complementary data updates

#### 4. Manual (manual)

Resolve field-by-field with custom values.

```bash
curl -X POST "http://localhost:3001/conflicts/conflict-uuid/resolve" \
  -H "Authorization: Bearer YOUR_TOKEN" \
  -H "Content-Type: application/json" \
  -d '{
    "resolutionStrategy": "manual",
    "fieldResolutions": {
      "name": "hygraph",
      "description": "supabase",
      "displayOrder": 5,
      "featured": true
    },
    "resolvedBy": "admin@ogetto.com",
    "notes": "Custom resolution after review with stakeholders"
  }'
```

**Field Resolution Options:**
- `"hygraph"`: Use value from Hygraph
- `"supabase"`: Use value from Supabase
- Custom value: Provide a new value directly

**Use Cases:**
- Complex conflicts requiring business logic
- Combining data from both systems
- Applying corrections to both systems

### Rejecting a Conflict

If a conflict cannot be resolved or requires further investigation:

```bash
curl -X POST "http://localhost:3001/conflicts/conflict-uuid/reject" \
  -H "Authorization: Bearer YOUR_TOKEN" \
  -H "Content-Type: application/json" \
  -d '{
    "rejectedBy": "admin@ogetto.com",
    "reason": "Insufficient information. Requires input from content team."
  }'
```

## Monitoring and Reporting

### View Statistics Dashboard

```bash
curl -X GET "http://localhost:3001/conflicts/statistics" \
  -H "Authorization: Bearer YOUR_TOKEN"
```

**Response:**
```json
{
  "success": true,
  "data": {
    "total": 150,
    "pending": 25,
    "approved": 100,
    "rejected": 15,
    "autoResolved": 10,
    "byEntityType": {
      "practice_area": 50,
      "team_member": 40,
      "insight": 30,
      "resource": 20,
      "job_posting": 10
    }
  }
}
```

### Key Metrics to Monitor

1. **Pending Conflicts**: Should be < 50 at any time
2. **Resolution Time**: Average time from detection to resolution
3. **Rejection Rate**: Should be < 20%
4. **Auto-Resolution Rate**: Higher is better (indicates good rules)

### Setting Up Alerts

Configure alerts for:
- Pending conflicts > 50
- Conflicts older than 24 hours
- High rejection rate (> 20%)
- Repeated conflicts for same entity

## Best Practices

### Daily Workflow

1. **Morning Review** (9:00 AM)
   - Check pending conflicts count
   - Review statistics dashboard
   - Prioritize critical conflicts

2. **Conflict Resolution** (Throughout day)
   - Resolve conflicts as they appear
   - Document resolution decisions
   - Communicate with relevant teams

3. **End of Day Review** (5:00 PM)
   - Ensure no critical conflicts remain
   - Review rejection reasons
   - Plan for next day

### Resolution Guidelines

#### Practice Areas
- **Content fields**: Hygraph wins (name, description)
- **Usage data**: Supabase wins (appointment counts)
- **Status**: Requires review

#### Team Members
- **Email**: Supabase wins (authentication source)
- **Profile content**: Hygraph wins (public profile)
- **Availability**: Supabase wins (booking system)

#### Insights & Resources
- **All content**: Hygraph wins (content authority)
- **Analytics**: Supabase wins (tracking system)

#### Job Postings
- **Job details**: Hygraph wins (content authority)
- **Applications**: Supabase wins (application system)
- **Status**: Requires review

### Documentation

Always include notes when resolving conflicts:
- **Why**: Reason for the resolution strategy
- **What**: What data was chosen and why
- **Impact**: Any downstream effects
- **Follow-up**: Any required actions

**Example:**
```json
{
  "notes": "Resolved using hygraph_wins strategy. Hygraph description was updated by content team on 2024-11-06 after legal review. Supabase had outdated description from initial setup. No downstream impact as description is display-only."
}
```

### Escalation Process

1. **Simple Conflicts** (< 5 minutes)
   - Resolve immediately using standard strategies
   - Document in notes

2. **Complex Conflicts** (5-30 minutes)
   - Review with team lead
   - Document decision process
   - Resolve with detailed notes

3. **Critical Conflicts** (> 30 minutes)
   - Escalate to technical lead
   - Schedule review meeting
   - Document in separate ticket
   - Reject conflict with detailed reason

### Common Scenarios

#### Scenario 1: Content Update in Hygraph

**Situation**: Content team updated practice area description in Hygraph.

**Resolution**:
```bash
# Use hygraph_wins strategy
{
  "resolutionStrategy": "hygraph_wins",
  "resolvedBy": "admin@ogetto.com",
  "notes": "Content team updated description in Hygraph CMS"
}
```

#### Scenario 2: Email Change in Supabase

**Situation**: Team member changed email in authentication system.

**Resolution**:
```bash
# Use supabase_wins strategy
{
  "resolutionStrategy": "supabase_wins",
  "resolvedBy": "admin@ogetto.com",
  "notes": "Email updated in Supabase auth system"
}
```

#### Scenario 3: Conflicting Status Values

**Situation**: Practice area marked inactive in Supabase but active in Hygraph.

**Resolution**:
```bash
# Use manual strategy with review
{
  "resolutionStrategy": "manual",
  "fieldResolutions": {
    "active": false,
    "status": "inactive"
  },
  "resolvedBy": "admin@ogetto.com",
  "notes": "Practice area has no active appointments. Marking as inactive in both systems per business rules."
}
```

## Troubleshooting

### Conflict Won't Resolve

**Problem**: Resolution request returns error.

**Solutions**:
1. Check conflict status is 'pending'
2. Verify all required fields are provided
3. For manual strategy, ensure all conflict fields have resolutions
4. Check audit log for previous attempts

### Missing Conflicts

**Problem**: Expected conflicts not appearing.

**Solutions**:
1. Check sync_metadata table for conflict status
2. Review sync service logs
3. Verify webhook delivery
4. Check if conflicts were auto-resolved

### Performance Issues

**Problem**: API responses are slow.

**Solutions**:
1. Use pagination (limit results to 50)
2. Add specific filters (status, entityType)
3. Use date ranges to limit scope
4. Check database indexes

## Support

For additional support:
- Technical Issues: tech-support@ogetto.com
- Content Questions: content-team@ogetto.com
- Urgent Issues: Call +254-XXX-XXXX

## Appendix

### Quick Reference Commands

```bash
# List pending conflicts
curl -X GET "http://localhost:3001/conflicts?status=pending"

# Get statistics
curl -X GET "http://localhost:3001/conflicts/statistics"

# Resolve with hygraph_wins
curl -X POST "http://localhost:3001/conflicts/{id}/resolve" \
  -d '{"resolutionStrategy":"hygraph_wins","resolvedBy":"admin@ogetto.com"}'

# Reject conflict
curl -X POST "http://localhost:3001/conflicts/{id}/reject" \
  -d '{"rejectedBy":"admin@ogetto.com","reason":"Needs review"}'
```

### Entity Type Reference

- `practice_area`: Practice areas/legal services
- `team_member`: Team member profiles
- `insight`: Blog posts/articles
- `resource`: Downloadable resources
- `job_posting`: Career opportunities

### Status Reference

- `pending`: Awaiting resolution
- `approved`: Resolved and applied
- `rejected`: Rejected without resolution
- `auto_resolved`: Automatically resolved
