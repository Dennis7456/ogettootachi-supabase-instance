# Requirements Document

## Introduction

This document outlines the requirements for implementing a comprehensive dual-storage content management system where **both Supabase and Hygraph store all content types** for complete redundancy. The system includes: (1) dual-storage for appointments, contact messages, practice areas, team profiles, insights, careers, news, and firm information, (2) automated email notifications sent via Mailjet to designated staff members, and (3) a functional AI chatbot that intelligently assists users with booking appointments, sending messages, and learning about the law firm. This approach ensures data redundancy, provides multiple access patterns (operational database + CMS), enables disaster recovery, and improves user engagement through intelligent conversational assistance.

## Glossary

- **Public Forms System**: The collection of front-facing forms (appointment scheduling and contact forms) that do not require user authentication
- **AI Chatbot**: An intelligent conversational interface that assists users with booking appointments, sending messages, and learning about the law firm
- **Hygraph CMS**: The headless content management system currently used for managing team profiles, legal documents, and other content
- **Supabase**: The PostgreSQL-based backend database and authentication system
- **Mailjet**: The email service provider used for sending transactional emails
- **Dual Storage**: The practice of storing the same data in two different systems simultaneously for redundancy and different use cases
- **Form Submission**: Data submitted by a public user through either the appointment scheduling form, contact message form, or AI chatbot
- **Notification Recipients**: Staff members (admin and staff roles) who should receive email notifications when forms are submitted
- **Edge Function**: Serverless function running on Supabase that handles backend logic
- **Webhook**: HTTP callback that triggers when an event occurs in an external system
- **RAG (Retrieval-Augmented Generation)**: A technique that enhances AI responses by retrieving relevant information from a knowledge base before generating answers
- **Conversation Context**: The history of messages in a chatbot session used to maintain conversation continuity
- **Intent Detection**: The process of identifying what action a user wants to perform based on their message

## Requirements

### Requirement 1: Hygraph Schema for All Content Types

**User Story:** As a content manager, I want all content types stored in Hygraph CMS, so that I can manage all firm content through a unified content management interface with rich editing capabilities.

#### Acceptance Criteria

1. THE Hygraph Schema SHALL include an Appointment model with fields for client name, email, phone, practice area, preferred date, preferred time, appointment type, message, status, and submission timestamp
2. THE Hygraph Schema SHALL include a ContactMessage model with fields for sender name, email, phone, subject, message, practice area, status, and submission timestamp
3. THE Hygraph Schema SHALL include a PracticeArea model with fields for name, slug, description (richtext), icon, display order, and status
4. THE Hygraph Schema SHALL include a Person model (already exists) for team profiles with all existing fields
5. THE Hygraph Schema SHALL include a BlogPost model with fields for title, slug, content (richtext), excerpt, category, featured image, author, tags, status, and publication date
6. THE Hygraph Schema SHALL include a JobPosting model with fields for title, slug, description (richtext), requirements, location, employment type, salary range, status, and publication date
7. THE Hygraph Schema SHALL include a FirmInformation model with fields for contact details, address, business hours, about us content, and social media links
8. THE Hygraph models SHALL support enumeration values for status fields (pending, published, archived, etc.) matching Supabase conventions

### Requirement 2: Comprehensive Dual Storage Implementation

**User Story:** As a system administrator, I want all content types stored in both Hygraph and Supabase simultaneously, so that we have complete data redundancy, disaster recovery capability, and can leverage each system's strengths.

#### Acceptance Criteria

1. WHEN a user submits an appointment form, THE System SHALL save the data to Supabase appointments table first, then to Hygraph Appointment model
2. WHEN a user submits a contact message form, THE System SHALL save the data to Supabase contact_messages table first, then to Hygraph ContactMessage model
3. WHEN an admin creates or updates a practice area, THE System SHALL save the data to Supabase practice_areas table first, then to Hygraph PracticeArea model
4. WHEN an admin creates or updates a team profile, THE System SHALL save the data to Hygraph Person model first, then to Supabase profiles table
5. WHEN an admin creates or updates a blog post (insight/news), THE System SHALL save the data to Supabase blog_posts table first, then to Hygraph BlogPost model
6. WHEN an admin creates or updates a job posting, THE System SHALL save the data to Supabase job_postings table first, then to Hygraph JobPosting model
7. WHEN firm information is updated, THE System SHALL save the data to both Supabase firm_information table and Hygraph FirmInformation model
8. IF the secondary storage save fails, THE System SHALL log the error but SHALL NOT fail the primary operation
9. THE System SHALL return success to the user IF the primary storage save succeeds, regardless of secondary storage status
10. THE System SHALL include retry logic for secondary storage saves with a maximum of 2 retry attempts
11. THE System SHALL use Supabase as primary storage for operational data (appointments, messages, practice areas, blog posts, jobs)
12. THE System SHALL use Hygraph as primary storage for rich content (team profiles with biographies, legal documents)

### Requirement 3: Mailjet Email Notification System

**User Story:** As a staff member, I want to receive email notifications when public forms are submitted, so that I can respond promptly to client inquiries and appointment requests.

#### Acceptance Criteria

1. WHEN an appointment form is successfully submitted, THE Public Forms System SHALL send email notifications to all configured recipient email addresses
2. WHEN a contact message form is successfully submitted, THE Public Forms System SHALL send email notifications to all configured recipient email addresses
3. THE Public Forms System SHALL use Mailjet API for sending all notification emails
4. THE notification email SHALL include the submitter's name, email, phone (if provided), and all form-specific details
5. THE notification email SHALL include a direct link to view the submission in the staff dashboard
6. THE Public Forms System SHALL send a confirmation email to the form submitter acknowledging receipt of their submission
7. IF email sending fails, THE Public Forms System SHALL log the error but SHALL NOT fail the form submission
8. THE Public Forms System SHALL include retry logic for email sending with a maximum of 2 retry attempts

### Requirement 4: Configuration Management

**User Story:** As a system administrator, I want to configure notification recipients and email templates without code changes, so that I can easily manage who receives notifications and customize email content.

#### Acceptance Criteria

1. THE Public Forms System SHALL store notification recipient email addresses in environment variables
2. THE Public Forms System SHALL support multiple recipient email addresses separated by commas
3. THE Public Forms System SHALL provide separate recipient lists for appointment notifications and contact message notifications
4. THE Public Forms System SHALL store Mailjet API credentials (API key and secret) in environment variables
5. THE Public Forms System SHALL validate all email addresses before attempting to send notifications
6. THE Public Forms System SHALL provide email template configuration through environment variables or configuration files

### Requirement 5: Error Handling and Logging

**User Story:** As a developer, I want comprehensive error handling and logging for the dual-storage and notification system, so that I can troubleshoot issues and ensure system reliability.

#### Acceptance Criteria

1. WHEN any storage operation fails, THE Public Forms System SHALL log detailed error information including timestamp, operation type, and error message
2. WHEN any email sending operation fails, THE Public Forms System SHALL log detailed error information including recipient list and error message
3. THE Public Forms System SHALL distinguish between critical errors (Supabase save failure) and non-critical errors (Hygraph save failure, email failure)
4. THE Public Forms System SHALL provide structured logging that can be queried and analyzed
5. THE Public Forms System SHALL include correlation IDs to track a single submission across multiple operations
6. WHEN a critical error occurs, THE Public Forms System SHALL return an appropriate error message to the user
7. WHEN a non-critical error occurs, THE Public Forms System SHALL complete the submission successfully and log the error for later review

### Requirement 6: Comprehensive Data Synchronization and Consistency

**User Story:** As a data analyst, I want all content to be consistent between Hygraph and Supabase, so that reports and analytics are accurate regardless of the data source, and we have complete disaster recovery capability.

#### Acceptance Criteria

1. THE System SHALL use identical field names and data types in both Hygraph and Supabase where possible
2. THE System SHALL transform data appropriately when field types differ between systems (e.g., Richtext in Hygraph to TEXT in Supabase)
3. THE System SHALL include a unique ID that is stored in both systems for correlation across all content types
4. THE System SHALL timestamp all records with UTC timezone in both systems
5. THE System SHALL provide a reconciliation mechanism to identify records that exist in one system but not the other for all content types
6. THE System SHALL support bidirectional synchronization for all content types:
   - Appointments: Supabase → Hygraph
   - Contact Messages: Supabase → Hygraph
   - Practice Areas: Supabase ⇄ Hygraph (bidirectional)
   - Team Profiles: Hygraph → Supabase
   - Blog Posts (Insights/News): Supabase ⇄ Hygraph (bidirectional)
   - Job Postings: Supabase ⇄ Hygraph (bidirectional)
   - Firm Information: Supabase ⇄ Hygraph (bidirectional)
7. THE System SHALL support manual re-sync of individual records in either direction
8. THE System SHALL support bulk synchronization operations for initial data migration or recovery scenarios
9. THE System SHALL maintain sync status metadata (last synced timestamp, sync errors) for each record
10. THE System SHALL provide a sync dashboard showing sync health and any discrepancies between systems

### Requirement 7: Firm Information Management

**User Story:** As a content manager, I want firm information (contact details, address, about us, etc.) stored in both Supabase and Hygraph instead of hardcoded in the frontend, so that I can update this information without code deployments.

#### Acceptance Criteria

1. THE System SHALL store firm contact information (phone numbers, email addresses) in both Supabase firm_information table and Hygraph FirmInformation model
2. THE System SHALL store firm address and location details in both systems
3. THE System SHALL store business hours information in both systems
4. THE System SHALL store "About Us" content in both systems with richtext support
5. THE System SHALL store social media links and handles in both systems
6. THE System SHALL store emergency contact information in both systems
7. THE System SHALL provide an admin interface for updating firm information
8. WHEN firm information is updated through the admin interface, THE System SHALL save changes to both Supabase and Hygraph
9. THE Frontend SHALL fetch firm information from Supabase as the primary source with Hygraph as fallback
10. THE System SHALL cache firm information in the frontend with a 1-hour TTL
11. THE System SHALL support versioning of firm information changes for audit purposes

### Requirement 8: Performance and Scalability

**User Story:** As a user, I want all operations to complete quickly, so that I have a responsive experience when interacting with the website.

#### Acceptance Criteria

1. THE System SHALL complete primary storage save operations within 2 seconds under normal conditions
2. THE System SHALL execute secondary storage saves and email sending operations asynchronously after returning success to the user
3. THE System SHALL handle at least 100 concurrent operations without degradation
4. THE System SHALL implement rate limiting to prevent abuse (maximum 5 submissions per IP address per hour for forms)
5. THE System SHALL cache API tokens for both Supabase and Hygraph to minimize authentication overhead
6. THE System SHALL use connection pooling for database operations
7. THE System SHALL implement query result caching for frequently accessed content (practice areas, team profiles, firm information)
8. THE System SHALL use CDN caching for static content and images
9. THE System SHALL implement lazy loading for large content lists (blog posts, job postings)

### Requirement 9: AI Chatbot Functionality

**User Story:** As a website visitor, I want to interact with an AI chatbot that can help me book appointments, send messages to staff, and learn about the law firm, so that I can get immediate assistance without navigating through multiple pages.

#### Acceptance Criteria

1. WHEN a user opens the chatbot, THE AI Chatbot SHALL display a welcome message and quick action buttons for common tasks
2. WHEN a user asks about practice areas or firm information, THE AI Chatbot SHALL retrieve relevant information from the knowledge base and provide accurate responses
3. WHEN a user expresses intent to book an appointment, THE AI Chatbot SHALL present an appointment booking form within the chat interface
4. WHEN a user expresses intent to contact staff, THE AI Chatbot SHALL present a contact message form within the chat interface
5. WHEN a user submits an appointment through the chatbot, THE AI Chatbot SHALL save the data using the dual-storage system and send notifications
6. WHEN a user submits a message through the chatbot, THE AI Chatbot SHALL save the data using the dual-storage system and send notifications
7. THE AI Chatbot SHALL maintain conversation context across multiple messages in a session
8. THE AI Chatbot SHALL provide source citations when answering questions based on firm documents

### Requirement 10: AI Chatbot Knowledge Base with Dual-Source Access

**User Story:** As a content manager, I want the AI chatbot to have access to current firm information from both Supabase and Hygraph with automatic fallback, so that it provides accurate and up-to-date responses even if one system is temporarily unavailable.

#### Acceptance Criteria

1. THE AI Chatbot SHALL query both Supabase and Hygraph for all content types with automatic failover
2. THE AI Chatbot SHALL have access to practice area information from both Supabase practice_areas table and Hygraph PracticeArea model
3. THE AI Chatbot SHALL have access to team member profiles from both Hygraph Person model and Supabase profiles table
4. THE AI Chatbot SHALL have access to legal documents from Hygraph LegalDocument model
5. THE AI Chatbot SHALL have access to firm news and insights from both Supabase blog_posts table and Hygraph BlogPost model
6. THE AI Chatbot SHALL have access to job postings from both Supabase job_postings table and Hygraph JobPosting model
7. THE AI Chatbot SHALL have access to firm information from both Supabase firm_information table and Hygraph FirmInformation model
8. THE AI Chatbot SHALL implement RAG (Retrieval-Augmented Generation) to enhance responses with relevant context from both data sources
9. THE AI Chatbot SHALL cache frequently accessed knowledge base content to improve response times
10. THE AI Chatbot SHALL refresh its knowledge base cache at least once per hour
11. THE AI Chatbot SHALL use a primary-secondary pattern where it queries the primary source first and falls back to secondary if primary fails
12. THE AI Chatbot SHALL merge results from both sources when both are available, deduplicating by unique ID
13. THE AI Chatbot SHALL log which data source was used for each query for monitoring purposes

### Requirement 11: AI Chatbot Intent Detection

**User Story:** As a user, I want the chatbot to understand my intent and guide me to the appropriate action, so that I can accomplish my goals efficiently.

#### Acceptance Criteria

1. WHEN a user message contains keywords related to appointments (schedule, book, consultation, meeting), THE AI Chatbot SHALL detect appointment booking intent
2. WHEN a user message contains keywords related to contact (message, email, reach out, contact), THE AI Chatbot SHALL detect contact message intent
3. WHEN a user message contains questions about practice areas, THE AI Chatbot SHALL detect information inquiry intent
4. WHEN a user message contains questions about team members, THE AI Chatbot SHALL detect team information intent
5. THE AI Chatbot SHALL handle ambiguous intents by asking clarifying questions
6. THE AI Chatbot SHALL support multi-turn conversations where intent evolves across messages
7. THE AI Chatbot SHALL provide fallback responses when intent cannot be determined

### Requirement 12: AI Chatbot API Integration

**User Story:** As a developer, I want a well-defined API for chatbot interactions, so that the chatbot can communicate with backend services reliably.

#### Acceptance Criteria

1. THE System SHALL provide a chatbot API endpoint that accepts user messages and returns AI-generated responses
2. THE chatbot API SHALL accept session ID, message text, and conversation context as input parameters
3. THE chatbot API SHALL return response text, detected intent, suggested actions, and source documents
4. THE chatbot API SHALL implement rate limiting (maximum 20 messages per session per minute)
5. THE chatbot API SHALL log all interactions for analytics and improvement purposes
6. THE chatbot API SHALL handle errors gracefully and return user-friendly error messages
7. THE chatbot API SHALL support streaming responses for improved perceived performance

### Requirement 13: Security and Privacy

**User Story:** As a compliance officer, I want all data and interactions to be handled securely and in compliance with data protection regulations, so that we protect client privacy and meet legal requirements.

#### Acceptance Criteria

1. THE System SHALL encrypt all API credentials and secrets at rest
2. THE System SHALL use HTTPS for all external API communications (Supabase, Hygraph, Mailjet)
3. THE System SHALL sanitize all user input to prevent injection attacks
4. THE System SHALL not log sensitive information (email content, personal details) in plain text
5. THE System SHALL implement CORS policies to prevent unauthorized access
6. THE System SHALL validate all input data against expected formats and lengths
7. THE System SHALL include GDPR-compliant data retention policies in both Hygraph and Supabase
8. THE System SHALL provide data export functionality for GDPR subject access requests
9. THE System SHALL provide data deletion functionality for GDPR right to be forgotten requests
10. THE System SHALL ensure deleted data is removed from both Supabase and Hygraph
11. THE AI Chatbot SHALL not store conversation history beyond the current session unless explicitly consented by the user
12. THE AI Chatbot SHALL anonymize user data in analytics and logging systems
13. THE System SHALL implement role-based access control (RBAC) for admin operations
14. THE System SHALL audit log all administrative actions (create, update, delete) on both systems
