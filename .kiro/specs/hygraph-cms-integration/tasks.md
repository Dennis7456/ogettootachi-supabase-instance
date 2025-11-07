# Implementation Plan

- [x] 1. Initialize separate sync service repository
  - Create new repository `ogetto-cms-sync-service` with Node.js/TypeScript setup
  - Initialize package.json with required dependencies (express, graphql, supabase, redis)
  - Set up TypeScript configuration and build scripts
  - Create basic project structure (src/, migrations/, scripts/, tests/)
  - _Requirements: 9.1, 9.3_

- [x] 2. Set up Hygraph CMS project and schema
  - Create new Hygraph project with appropriate environment configuration
  - Define GraphQL schema for all content types (PracticeArea, TeamMember, Insight, Resource, JobPosting)
  - Configure content model relationships and validation rules
  - Set up API permissions and access tokens
  - _Requirements: 1.1, 6.1, 9.1_

- [x] 3. Extend Supabase database schema
- [x] 3.1 Create synchronization and metadata tables
  - Write SQL migration scripts for sync_metadata table in sync service repository
  - Create indexes for performance optimization on hygraph_id and entity_type fields
  - Set up migration runner and database connection utilities
  - _Requirements: 5.4, 9.2_

- [x] 3.2 Create enhanced practice areas table
  - Write SQL migration for practice_areas table with hygraph_id reference
  - Add foreign key constraints and validation rules
  - _Requirements: 3.1, 3.2_

- [x] 3.3 Create team members integration table
  - Write SQL migration for team_members table linking to auth.users
  - Implement email-based linking constraints
  - _Requirements: 2.1, 2.2_

- [x] 3.4 Create user interaction tables
  - Write SQL migrations for contact_messages, appointments, job_applications tables
  - Implement foreign key relationships to practice_areas and team_members
  - _Requirements: 7.1, 7.2, 4.4_

- [x] 3.5 Create analytics and tracking tables
  - Write SQL migrations for insights_analytics and resource_downloads tables
  - Add appropriate indexes for query performance
  - _Requirements: 6.1, 8.1_

- [x] 4. Implement Content Synchronization Service core
- [x] 4.1 Create sync service foundation
  - Implement TypeScript interfaces for SyncService, ReferenceMapping, and ConflictData in sync service repository
  - Set up service configuration and dependency injection container
  - Create base error handling and logging infrastructure with Winston
  - _Requirements: 5.1, 5.4_

- [x] 4.2 Implement Hygraph API client
  - Create GraphQL client with authentication and rate limiting in sync service
  - Implement CRUD operations for all content types
  - Add retry logic and error handling for API calls
  - _Requirements: 1.1, 5.3_

- [x] 4.3 Implement Supabase integration client
  - Create Supabase client with connection pooling in sync service
  - Implement database operations for all sync-related tables
  - Add transaction support for atomic operations
  - _Requirements: 3.4, 5.2_

- [x] 5. Build webhook handling system
- [x] 5.1 Create webhook receiver endpoints
  - Implement Express.js server with webhook endpoints for Hygraph and Supabase in sync service
  - Add webhook signature verification and payload validation
  - Set up request logging and monitoring middleware
  - _Requirements: 5.1, 5.2_

- [x] 5.2 Implement webhook payload processing
  - Create payload parsers for different webhook event types in sync service
  - Implement event routing to appropriate sync handlers
  - Add duplicate event detection and filtering logic
  - _Requirements: 5.1, 8.3_

- [x] 5.3 Set up message queue system
  - Configure Redis-based message queue for async processing in sync service
  - Implement job scheduling and retry mechanisms with Bull queue
  - Add dead letter queue for failed operations
  - _Requirements: 5.3, 5.4_

- [-] 6. Implement entity-specific synchronization
- [x] 6.1 Build practice areas synchronization
  - Implement bidirectional sync logic with Hygraph as content authority in sync service
  - Create conflict resolution for practice area updates
  - Add validation to prevent deletion of areas with active appointments
  - _Requirements: 3.1, 3.3, 3.4_

- [x] 6.2 Build team member synchronization
  - Implement email-based linking between Supabase auth and Hygraph profiles in sync service
  - Create sync logic for profile updates with Supabase as auth authority
  - Handle email change propagation across systems
  - _Requirements: 2.1, 2.2, 2.3_

- [x] 6.3 Build insights content synchronization
  - Implement one-way sync from Hygraph to Supabase for metadata in sync service
  - Create analytics tracking integration
  - Add practice area relationship validation
  - _Requirements: 6.1, 6.3, 8.2_

- [x] 6.4 Build resources synchronization
  - Implement resource metadata sync with download tracking in sync service
  - Create file access validation based on access levels
  - Add practice area categorization sync
  - _Requirements: 6.2, 6.5, 8.2_

- [x] 6.5 Build job postings synchronization
  - Implement job posting sync with application tracking in sync service
  - Create reference key mapping for job applications
  - Add job status change propagation
  - _Requirements: 4.1, 4.3, 4.5_

- [x] 7. Implement conflict resolution system
- [x] 7.1 Create conflict detection algorithms
  - Implement field-level change detection in sync service
  - Create conflict scoring and prioritization logic
  - Add automatic resolution rules for common conflicts
  - _Requirements: 5.2, 8.3_

- [x] 7.2 Build manual conflict resolution interface
  - Create admin interface for reviewing and resolving conflicts in sync service
  - Implement conflict resolution workflow with approval process
  - Add conflict history tracking and audit logs
  - _Requirements: 8.1, 8.4_

- [x] 7.3 Write conflict resolution tests
  - Create unit tests for conflict detection algorithms in sync service
  - Write integration tests for resolution workflows
  - Add performance tests for high-conflict scenarios
  - _Requirements: 5.2, 8.3_

- [-] 8. Build API Gateway and GraphQL layer
- [x] 8.1 Create unified GraphQL gateway
  - Implement GraphQL schema stitching for Hygraph and Supabase data in sync service
  - Add authentication and authorization middleware using Supabase JWT
  - Create query optimization and caching layer with DataLoader
  - _Requirements: 1.4, 7.5_

- [x] 8.2 Implement REST API endpoints
  - Create REST endpoints for form submissions and appointments in sync service
  - Add input validation and sanitization with Joi/Zod
  - Implement rate limiting and abuse prevention with express-rate-limit
  - _Requirements: 7.1, 7.2, 8.3_

- [x] 8.3 Add caching and performance optimization
  - Implement Redis caching for frequently accessed data in sync service
  - Add CDN integration configuration for static content delivery
  - Create database query optimization and connection pooling
  - _Requirements: 1.5, 3.5_

- [ ] 9. Implement frontend integration
- [x] 9.1 Create GraphQL client utilities for frontend
  - Build React hooks for fetching data from sync service GraphQL gateway in frontend repository
  - Implement client-side caching with Apollo Client or React Query
  - Add error handling and loading states for all data fetching
  - _Requirements: 1.1, 6.1_

- [x] 9.2 Build form submission components
  - Create contact form with practice area selection in frontend repository
  - Implement appointment booking form with team member selection
  - Add job application form with file upload support connecting to sync service REST API
  - _Requirements: 7.1, 7.2, 4.4_

- [x] 9.3 Create shared types package
  - Create npm package for shared TypeScript types between frontend and sync service
  - Publish types for all entities (PracticeArea, TeamMember, etc.)
  - Set up automated publishing pipeline for type updates
  - _Requirements: 1.4, 9.1_

- [x] 9.4 Add content management interface
  - Create admin dashboard for content managers in frontend repository
  - Implement sync status monitoring and conflict resolution UI
  - Add analytics dashboard for insights and resource performance
  - _Requirements: 8.1, 8.4_

- [x] 10. Set up monitoring and deployment
- [x] 10.1 Create deployment scripts and configuration
  - Write Dockerfile and docker-compose.yml for sync service deployment
  - Create environment-specific configuration management (.env files, secrets)
  - Set up CI/CD pipeline for automated deployments of sync service repository
  - _Requirements: 9.3, 9.4_

- [x] 10.2 Implement monitoring and alerting
  - Set up application performance monitoring with Prometheus/Grafana for sync service
  - Create health check endpoints and service monitoring
  - Add automated alerting for sync failures and conflicts using webhooks/email
  - _Requirements: 5.4, 8.4_

- [x] 10.3 Write comprehensive test suite
  - Create end-to-end tests for complete sync workflows in sync service repository
  - Write performance tests for high-volume scenarios
  - Add disaster recovery and rollback testing procedures
  - _Requirements: 5.3, 9.5_

- [x] 11. Data migration and go-live preparation
- [x] 11.1 Create data migration scripts
  - Write scripts in sync service repository to migrate existing data to Hygraph
  - Implement initial sync to establish reference mappings between systems
  - Add data validation and integrity checks for migration process
  - _Requirements: 9.1, 9.2_

- [x] 11.2 Perform production deployment
  - Deploy sync service to production environment with monitoring
  - Update frontend repository to use sync service GraphQL gateway
  - Validate all sync operations in production environment
  - Complete final data integrity verification across both systems
  - _Requirements: 9.3, 9.4_