# Implementation Plan

## Overview

This implementation plan breaks down the dual-storage content management system into discrete, manageable tasks. Each task builds incrementally on previous work, with clear objectives and requirements references.

## Task List

- [ ] 1. Set up Hygraph schema for all content types
- [x] 1.1 Create Appointment model in Hygraph with all required fields
  - Add fields: supabaseId, clientName, clientEmail, clientPhone, practiceArea, preferredDate, preferredTime, appointmentType, message, status, syncStatus, lastSyncedAt
  - Create AppointmentStatus enum (pending, confirmed, completed, cancelled)
  - _Requirements: 1.1, 1.8_

- [x] 1.2 Create ContactMessage model in Hygraph with all required fields
  - Add fields: supabaseId, name, email, phone, subject, message, practiceArea, status, priority, syncStatus, lastSyncedAt
  - Create MessageStatus enum (new, read, responded, archived)
  - Create MessagePriority enum (low, normal, high, urgent)
  - _Requirements: 1.2, 1.8_

- [x] 1.3 Create PracticeArea model in Hygraph
  - Add fields: supabaseId, name, slug, description (RichText), icon, displayOrder, status, syncStatus, lastSyncedAt
  - _Requirements: 1.3_

- [x] 1.4 Create FirmInformation model in Hygraph
  - Add fields: supabaseId, key, content (Json), version, syncStatus, lastSyncedAt
  - _Requirements: 1.7_

- [x] 1.5 Create BlogPost model in Hygraph
  - Add fields: supabaseId, title, slug, content (RichText), excerpt, category, featuredImage, author, tags, status, publishedAt, syncStatus, lastSyncedAt
  - Create BlogCategory enum (FirmNews, LegalInsights, CaseStudies, IndustryUpdates)
  - _Requirements: 1.5_

- [x] 1.6 Create JobPosting model in Hygraph
  - Add fields: supabaseId, title, slug, description (RichText), requirements, location, employmentType, salaryRange, status, publishedAt, expiresAt, syncStatus, lastSyncedAt
  - Create EmploymentType enum (FullTime, PartTime, Contract, Internship)
  - _Requirements: 1.6_

- [x] 1.7 Create common SyncStatus and PublishStatus enums
  - SyncStatus: synced, pending, failed, conflict
  - PublishStatus: draft, published, archived
  - _Requirements: 1.8_

- [ ] 2. Update Supabase schema with sync fields
- [x] 2.1 Add sync fields to appointments table
  - Add columns: hygraph_id (TEXT UNIQUE), sync_status (TEXT DEFAULT 'pending'), last_synced_at (TIMESTAMPTZ)
  - Create index on hygraph_id for faster lookups
  - _Requirements: 2.1, 6.3_

- [x] 2.2 Add sync fields to contact_messages table
  - Add columns: hygraph_id (TEXT UNIQUE), sync_status (TEXT DEFAULT 'pending'), last_synced_at (TIMESTAMPTZ)
  - Create index on hygraph_id
  - _Requirements: 2.2, 6.3_

- [x] 2.3 Add sync fields to practice_areas table
  - Add columns: hygraph_id (TEXT UNIQUE), sync_status (TEXT DEFAULT 'pending'), last_synced_at (TIMESTAMPTZ)
  - Create index on hygraph_id
  - _Requirements: 2.3, 6.7_

- [x] 2.4 Create firm_information table in Supabase
  - Create table with columns: id, key (UNIQUE), content (JSONB), version, hygraph_id, sync_status, last_synced_at, created_at, updated_at
  - Add RLS policies for authenticated users
  - _Requirements: 7.1-7.6_

- [x] 2.5 Add sync fields to profiles table
  - Add columns: hygraph_id (TEXT UNIQUE), sync_status (TEXT DEFAULT 'pending'), last_synced_at (TIMESTAMPTZ), bio (TEXT)
  - Create index on hygraph_id
  - _Requirements: 2.4, 6.7_

- [x] 2.6 Add sync fields to blog_posts table
  - Add columns: hygraph_id (TEXT UNIQUE), sync_status (TEXT DEFAULT 'pending'), last_synced_at (TIMESTAMPTZ)
  - Create index on hygraph_id
  - _Requirements: 2.5, 6.7_

- [x] 2.7 Add sync fields to job_postings table
  - Add columns: hygraph_id (TEXT UNIQUE), sync_status (TEXT DEFAULT 'pending'), last_synced_at (TIMESTAMPTZ)
  - Create index on hygraph_id
  - _Requirements: 2.6, 6.7_


- [ ] 3. Implement DualStorageManager service
- [ ] 3.1 Create DualStorageManager class with core methods
  - Implement create() method for writing to both systems
  - Implement update() method for updating both systems
  - Implement delete() method for deleting from both systems
  - Add error handling for primary vs secondary storage failures
  - _Requirements: 2.1-2.7, 5.1-5.3_

- [ ] 3.2 Implement retry logic for secondary storage failures
  - Create retry queue for failed Hygraph writes
  - Implement exponential backoff strategy (max 2 retries)
  - Log retry attempts and final outcomes
  - _Requirements: 2.9, 2.10, 5.2_

- [ ] 3.3 Add content type handlers for each model
  - Create handler for appointments (Supabase → Hygraph)
  - Create handler for contact messages (Supabase → Hygraph)
  - Create handler for practice areas (bidirectional)
  - Create handler for team profiles (Hygraph → Supabase)
  - Create handler for blog posts (bidirectional)
  - Create handler for job postings (bidirectional)
  - Create handler for firm information (bidirectional)
  - _Requirements: 2.1-2.7, 2.11-2.12_

- [ ] 3.4 Implement data transformation layer
  - Create transformers to convert between Supabase and Hygraph formats
  - Handle RichText conversion (Hygraph) to TEXT (Supabase)
  - Handle JSON field transformations
  - Ensure field name consistency
  - _Requirements: 6.1, 6.2_

- [ ] 4. Implement SyncService for bidirectional synchronization
- [ ] 4.1 Create SyncService class with sync methods
  - Implement syncRecord() for single record sync
  - Implement bulkSync() for batch synchronization
  - Implement checkSyncHealth() for monitoring
  - Implement getSyncStatus() for individual record status
  - _Requirements: 6.5, 6.7, 6.8_

- [ ] 4.2 Implement conflict resolution logic
  - Add last-write-wins strategy based on timestamps
  - Create conflict flagging for manual resolution
  - Implement merge strategy for non-conflicting fields
  - Store conflict resolution metadata
  - _Requirements: 6.2, 6.9_

- [ ] 4.3 Create reconciliation mechanism
  - Implement reconcile() method to identify discrepancies
  - Generate reconciliation reports showing missing records
  - Identify records that exist in one system but not the other
  - Flag records with mismatched data
  - _Requirements: 6.5, 6.10_

- [ ] 4.4 Add sync status tracking
  - Update sync_status field after each operation
  - Track last_synced_at timestamp
  - Log sync errors with details
  - Create sync history table for audit trail
  - _Requirements: 6.9, 13.14_

- [ ] 5. Update appointment form to use dual storage
- [ ] 5.1 Modify AppointmentScheduling component to use DualStorageManager
  - Replace direct Supabase insert with DualStorageManager.create()
  - Handle sync status in UI (show pending/synced indicator)
  - Update success message to reflect dual storage
  - _Requirements: 2.1, 2.8_

- [ ] 5.2 Add error handling for storage failures
  - Show user-friendly error if primary storage fails
  - Continue with success if only secondary storage fails
  - Log all errors for monitoring
  - _Requirements: 5.1-5.3, 5.6_

- [ ] 5.3 Integrate Mailjet notification for appointments
  - Send confirmation email to client after successful submission
  - Send notification emails to all configured staff members
  - Handle email failures gracefully (don't block submission)
  - Implement retry logic for failed email sends (max 2 retries)
  - _Requirements: 3.1-3.7, 4.1-4.6_

- [ ] 6. Update contact form to use dual storage
- [ ] 6.1 Modify ContactPage component to use DualStorageManager
  - Replace direct Supabase insert with DualStorageManager.create()
  - Handle sync status in UI
  - Update success message
  - _Requirements: 2.2, 2.8_

- [ ] 6.2 Add error handling for storage failures
  - Show user-friendly error if primary storage fails
  - Continue with success if only secondary storage fails
  - Log all errors for monitoring
  - _Requirements: 5.1-5.3, 5.6_

- [ ] 6.3 Integrate Mailjet notification for contact messages
  - Send confirmation email to sender
  - Send notification emails to all configured staff members
  - Handle email failures gracefully
  - Implement retry logic for failed email sends
  - _Requirements: 3.1-3.7, 4.1-4.6_


- [ ] 7. Implement Mailjet email service
- [ ] 7.1 Create MailjetService class
  - Initialize Mailjet client with API credentials from environment
  - Create sendEmail() method for sending individual emails
  - Create sendBulkEmail() method for sending to multiple recipients
  - Add email template rendering
  - _Requirements: 3.1-3.4, 4.1-4.6_

- [ ] 7.2 Create email templates for appointments
  - Create appointment confirmation template (to client)
  - Create appointment notification template (to staff)
  - Include all relevant appointment details
  - Add dashboard link for staff notifications
  - _Requirements: 3.1, 3.2_

- [ ] 7.3 Create email templates for contact messages
  - Create contact confirmation template (to sender)
  - Create contact notification template (to staff)
  - Include all relevant message details
  - Add dashboard link for staff notifications
  - _Requirements: 3.1, 3.3_

- [ ] 7.4 Implement email retry logic
  - Create retry queue for failed email sends
  - Implement linear backoff strategy (max 2 retries)
  - Log all email attempts and outcomes
  - _Requirements: 3.7, 5.7_

- [ ] 7.5 Add email configuration management
  - Store recipient lists in environment variables
  - Support separate lists for appointments and contact messages
  - Validate email addresses before sending
  - _Requirements: 4.1-4.3, 4.5_

- [ ] 8. Implement rule-based chatbot service
- [ ] 8.1 Create ChatbotService class with intent detection
  - Implement detectIntent() method using keyword matching
  - Create intent patterns for: book appointment, send message, learn practice areas, learn team, learn firm info, learn news, learn careers
  - Add confidence scoring for intent detection
  - Handle ambiguous intents with clarifying questions
  - _Requirements: 9.1-9.4, 11.1-11.7_

- [ ] 8.2 Implement knowledge retrieval from both systems
  - Create retrieveKnowledge() method that queries both Supabase and Hygraph
  - Implement automatic failover if one system is unavailable
  - Merge and deduplicate results from both sources
  - Rank results by relevance to query
  - _Requirements: 10.1-10.13_

- [ ] 8.3 Create template-based response generation
  - Implement generateResponse() method using predefined templates
  - Create response templates for each intent type
  - Format knowledge results into readable responses
  - Add source citations to responses
  - _Requirements: 9.2, 9.8_

- [ ] 8.4 Implement form triggering logic
  - Detect when user wants to book appointment or send message
  - Return requiresForm flag in response
  - Specify form type (appointment or contact)
  - _Requirements: 9.3, 9.4_

- [ ] 8.5 Integrate chatbot with DualStorageManager
  - Handle form submissions through chatbot
  - Use same dual storage flow as direct form submissions
  - Send notifications for chatbot submissions
  - _Requirements: 9.5, 9.6_

- [ ] 9. Create chatbot API endpoints
- [ ] 9.1 Create POST /api/chatbot/message endpoint
  - Accept session_id, message, and context
  - Process message through ChatbotService
  - Return response with intent, actions, and sources
  - Implement rate limiting (20 messages per session per minute)
  - _Requirements: 12.1-12.4_

- [ ] 9.2 Create GET /api/chatbot/knowledge endpoint
  - Accept query and content_types parameters
  - Retrieve relevant knowledge from both systems
  - Return formatted results with source information
  - _Requirements: 10.1-10.13_

- [ ] 9.3 Add chatbot session management
  - Store conversation context in memory or Redis
  - Maintain session for 30 minutes of inactivity
  - Clean up expired sessions
  - _Requirements: 9.7, 13.11_

- [ ] 9.4 Implement chatbot error handling
  - Return user-friendly error messages
  - Log all errors for debugging
  - Provide fallback responses when errors occur
  - _Requirements: 12.6, 5.1-5.7_

- [ ] 10. Update AIChatbot component
- [ ] 10.1 Integrate with new chatbot API
  - Replace existing chatbotAPI.sendMessage with new endpoint
  - Handle new response format with intent and actions
  - Display source citations in chat messages
  - _Requirements: 9.1-9.8_

- [ ] 10.2 Implement inline form rendering
  - Show appointment form when intent is detected
  - Show contact form when intent is detected
  - Handle form submission through chatbot
  - Display success/error messages in chat
  - _Requirements: 9.3-9.6_

- [ ] 10.3 Add quick action buttons
  - Create buttons for common actions (book appointment, send message)
  - Trigger appropriate intent when clicked
  - Show relevant form immediately
  - _Requirements: 9.1_

- [ ] 10.4 Improve chatbot UI/UX
  - Add typing indicators
  - Show source citations as expandable sections
  - Add conversation history
  - Implement smooth scrolling
  - _Requirements: 9.7, 9.8_


- [ ] 11. Create firm information management system
- [ ] 11.1 Create FirmInformationService class
  - Implement getFirmInfo() method to fetch from Supabase with Hygraph fallback
  - Implement updateFirmInfo() method to update both systems
  - Add caching with 1-hour TTL
  - Implement versioning for audit trail
  - _Requirements: 7.1-7.11_

- [ ] 11.2 Create admin UI for firm information management
  - Create FirmInformationManagement component
  - Add forms for editing contact details, address, business hours, about us, social media
  - Show current version and last updated timestamp
  - Add save button that triggers dual storage update
  - _Requirements: 7.7, 7.8_

- [ ] 11.3 Update frontend components to use FirmInformationService
  - Replace hardcoded contact info in Footer component
  - Replace hardcoded address in ContactPage component
  - Replace hardcoded business hours in AppointmentScheduling component
  - Replace hardcoded about us content in AboutPage component
  - _Requirements: 7.9, 7.10_

- [ ] 11.4 Add firm information caching
  - Implement frontend cache with 1-hour TTL
  - Add cache invalidation on updates
  - Prefetch firm information on app load
  - _Requirements: 7.10, 8.7_

- [ ] 12. Create sync management dashboard
- [ ] 12.1 Create SyncDashboard component
  - Display overall sync health status
  - Show sync statistics for each content type
  - Display recent sync errors
  - Add refresh button to update stats
  - _Requirements: 6.10_

- [ ] 12.2 Add manual sync trigger UI
  - Create sync trigger form with content type selector
  - Add option to sync single record or all records
  - Add direction selector (Supabase → Hygraph, Hygraph → Supabase, bidirectional)
  - Show sync progress and results
  - _Requirements: 6.7_

- [ ] 12.3 Create reconciliation report UI
  - Display records missing in each system
  - Show conflicted records
  - Add buttons to resolve conflicts (sync from Supabase, sync from Hygraph, manual resolution)
  - _Requirements: 6.5, 6.10_

- [ ] 12.4 Add sync history view
  - Display recent sync operations
  - Show success/failure status
  - Display error messages for failed syncs
  - Add filtering by content type and date range
  - _Requirements: 6.9, 13.14_

- [ ] 13. Implement sync API endpoints
- [ ] 13.1 Create POST /api/sync/trigger endpoint
  - Accept content_type, id (optional), direction, and force parameters
  - Trigger sync through SyncService
  - Return sync results with counts and errors
  - _Requirements: 6.7_

- [ ] 13.2 Create GET /api/sync/status endpoint
  - Return overall sync health
  - Return sync statistics for each content type
  - Include last sync timestamp
  - _Requirements: 6.9, 6.10_

- [ ] 13.3 Create GET /api/sync/reconcile endpoint
  - Accept content_type parameter
  - Run reconciliation check
  - Return discrepancies report
  - _Requirements: 6.5, 6.10_

- [ ] 13.4 Add sync webhook handlers
  - Create webhook endpoint for Hygraph updates
  - Trigger sync to Supabase when Hygraph content changes
  - Validate webhook signatures
  - _Requirements: 6.6, 6.7_

- [ ] 14. Add environment configuration
- [ ] 14.1 Add Hygraph configuration variables
  - HYGRAPH_API_URL
  - HYGRAPH_API_TOKEN
  - HYGRAPH_ENVIRONMENT
  - _Requirements: 4.1, 13.1_

- [ ] 14.2 Add Mailjet configuration variables
  - MAILJET_API_KEY
  - MAILJET_API_SECRET
  - MAILJET_FROM_EMAIL
  - MAILJET_FROM_NAME
  - MAILJET_APPOINTMENT_RECIPIENTS (comma-separated emails)
  - MAILJET_CONTACT_RECIPIENTS (comma-separated emails)
  - _Requirements: 4.1-4.6_

- [ ] 14.3 Add chatbot configuration variables
  - CHATBOT_SESSION_TIMEOUT (default: 1800 seconds)
  - CHATBOT_RATE_LIMIT (default: 20 messages per minute)
  - CHATBOT_CACHE_TTL (default: 3600 seconds)
  - _Requirements: 10.9, 12.4_

- [ ] 14.4 Add sync configuration variables
  - SYNC_RETRY_MAX_ATTEMPTS (default: 2)
  - SYNC_RETRY_DELAY (default: 1000 milliseconds)
  - SYNC_BATCH_SIZE (default: 100 records)
  - _Requirements: 2.10, 6.8_


- [ ] 15. Implement security and privacy features
- [ ] 15.1 Add input sanitization
  - Sanitize all user input in forms (appointments, contact messages, chatbot)
  - Prevent SQL injection attacks
  - Prevent XSS attacks
  - Validate email addresses and phone numbers
  - _Requirements: 13.3, 13.6_

- [ ] 15.2 Implement CORS policies
  - Configure CORS for API endpoints
  - Whitelist allowed origins
  - Set appropriate headers
  - _Requirements: 13.5_

- [ ] 15.3 Add GDPR compliance features
  - Implement data export functionality (subject access request)
  - Implement data deletion functionality (right to be forgotten)
  - Ensure deletion removes data from both Supabase and Hygraph
  - Add data retention policies
  - _Requirements: 13.7-13.10_

- [ ] 15.4 Implement role-based access control
  - Add RBAC for admin operations
  - Restrict sync management to admin users
  - Restrict firm information management to admin users
  - Add permission checks to all admin endpoints
  - _Requirements: 13.13_

- [ ] 15.5 Add audit logging
  - Log all administrative actions (create, update, delete)
  - Store audit logs in both systems
  - Include user ID, action type, timestamp, and affected records
  - Create audit log viewer in admin dashboard
  - _Requirements: 13.14_

- [ ] 15.6 Implement secure credential storage
  - Encrypt API credentials at rest
  - Use environment variables for sensitive data
  - Never log credentials in plain text
  - Rotate credentials regularly
  - _Requirements: 13.1, 13.2, 13.4_

- [ ] 15.7 Add chatbot privacy features
  - Don't store conversation history beyond session
  - Anonymize user data in analytics
  - Add privacy notice in chatbot UI
  - Allow users to clear conversation
  - _Requirements: 13.11, 13.12_

- [ ] 16. Add monitoring and logging
- [ ] 16.1 Implement structured logging
  - Add correlation IDs to track operations across systems
  - Log all storage operations with timestamps
  - Log all sync operations with results
  - Log all email sends with delivery status
  - _Requirements: 5.1-5.6_

- [ ] 16.2 Create monitoring dashboard
  - Display key metrics (write latency, sync success rate, email delivery rate)
  - Show real-time sync status
  - Display chatbot usage statistics
  - Add alert indicators for critical issues
  - _Requirements: 5.4, 6.10_

- [ ] 16.3 Set up alerting
  - Configure alerts for primary storage failures (critical)
  - Configure alerts for high sync failure rate (high)
  - Configure alerts for low email delivery rate (medium)
  - Configure alerts for chatbot errors (low)
  - _Requirements: 5.1-5.3_

- [ ] 16.4 Add performance monitoring
  - Track API endpoint response times
  - Monitor database query performance
  - Track sync operation duration
  - Monitor chatbot response times
  - _Requirements: 8.1-8.9_

- [ ] 17. Implement caching layer
- [ ] 17.1 Add Redis caching for frequently accessed content
  - Cache practice areas (1 hour TTL)
  - Cache team profiles (1 hour TTL)
  - Cache firm information (1 hour TTL)
  - Cache blog posts list (30 minutes TTL)
  - _Requirements: 8.5, 8.7, 10.9_

- [ ] 17.2 Implement cache invalidation
  - Invalidate cache on content updates
  - Add manual cache clear option in admin dashboard
  - Implement cache warming on app startup
  - _Requirements: 8.7_

- [ ] 17.3 Add API token caching
  - Cache Hygraph API tokens to minimize auth overhead
 