# Design Document

## Overview

This document outlines the technical design for a comprehensive dual-storage content management system where both Supabase (PostgreSQL) and Hygraph (GraphQL CMS) store all content types for complete redundancy. The system includes automated synchronization, email notifications via Mailjet, and an AI chatbot with RAG-based knowledge retrieval.

### Design Goals

1. **Complete Data Redundancy** - All content exists in both systems for disaster recovery
2. **Optimal Access Patterns** - Leverage each system's strengths (Supabase for operations, Hygraph for rich content)
3. **Automatic Failover** - System continues operating if one storage backend fails
4. **Seamless Synchronization** - Changes propagate between systems with minimal latency
5. **Intelligent Chatbot** - AI assistant with access to complete firm knowledge base
6. **Reliable Notifications** - Email notifications for all form submissions via Mailjet

### Technology Stack

- **Frontend**: React, Vite, TailwindCSS
- **Primary Database**: Supabase (PostgreSQL)
- **CMS**: Hygraph (GraphQL)
- **Email Service**: Mailjet
- **AI/ML**: OpenAI GPT-4 with RAG
- **Backend**: Supabase Edge Functions (Deno)
- **Caching**: Redis (optional for performance)

## Architecture

### High-Level Architecture

```
┌─────────────────────────────────────────────────────────────────┐
│                         Frontend (React)                         │
│  ┌──────────────┐  ┌──────────────┐  ┌────────────────────────┐│
│  │ Public Forms │  │ Admin Portal │  │   AI Chatbot Widget    ││
│  └──────────────┘  └──────────────┘  └────────────────────────┘│
└────────────┬────────────────┬────────────────────┬──────────────┘
             │                │                    │
             ▼                ▼                    ▼
┌────────────────────────────────────────────────────────────────┐
│              Supabase Edge Functions (API Layer)                │
│  ┌──────────────┐  ┌──────────────┐  ┌────────────────────┐   │
│  │ Form Handler │  │ Sync Service │  │  Chatbot Service   │   │
│  └──────────────┘  └──────────────┘  └────────────────────┘   │
└───┬────────┬───────────┬────────┬──────────┬──────────┬────────┘
    │        │           │        │          │          │
    ▼        ▼           ▼        ▼          ▼          ▼
┌─────────┐ ┌─────────┐ ┌──────────┐ ┌──────────┐ ┌──────────┐
│Supabase │ │ Hygraph │ │ Mailjet  │ │ OpenAI   │ │  Redis   │
│   DB    │ │   CMS   │ │  Email   │ │   API    │ │  Cache   │
└─────────┘ └─────────┘ └──────────┘ └──────────┘ └──────────┘
```

### Component Architecture


#### 1. Dual Storage Manager

Responsible for coordinating writes to both Supabase and Hygraph.

```typescript
interface DualStorageManager {
  // Write to primary storage first, then secondary
  create(contentType: ContentType, data: any): Promise<DualStorageResult>
  
  // Update in both systems
  update(contentType: ContentType, id: string, data: any): Promise<DualStorageResult>
  
  // Delete from both systems
  delete(contentType: ContentType, id: string): Promise<DualStorageResult>
  
  // Sync existing record from primary to secondary
  sync(contentType: ContentType, id: string, direction: SyncDirection): Promise<SyncResult>
  
  // Reconcile differences between systems
  reconcile(contentType: ContentType): Promise<ReconciliationReport>
}

interface DualStorageResult {
  success: boolean
  primaryResult: StorageResult
  secondaryResult: StorageResult
  syncStatus: 'synced' | 'partial' | 'failed'
}
```

#### 2. Sync Service

Handles bidirectional synchronization between Supabase and Hygraph.

```typescript
interface SyncService {
  // Sync single record
  syncRecord(contentType: ContentType, id: string, direction: SyncDirection): Promise<void>
  
  // Bulk sync for initial migration or recovery
  bulkSync(contentType: ContentType, direction: SyncDirection): Promise<BulkSyncResult>
  
  // Check sync health
  checkSyncHealth(): Promise<SyncHealthReport>
  
  // Get sync status for a record
  getSyncStatus(contentType: ContentType, id: string): Promise<SyncStatus>
}

type SyncDirection = 'supabase-to-hygraph' | 'hygraph-to-supabase' | 'bidirectional'
```

#### 3. Form Submission Handler

Processes public form submissions (appointments, contact messages).

```typescript
interface FormSubmissionHandler {
  // Handle appointment submission
  submitAppointment(data: AppointmentData): Promise<SubmissionResult>
  
  // Handle contact message submission
  submitContactMessage(data: ContactMessageData): Promise<SubmissionResult>
  
  // Send notifications
  sendNotifications(submissionType: string, data: any): Promise<NotificationResult>
}
```

#### 4. AI Chatbot Service

Provides intelligent conversational assistance with RAG.

```typescript
interface ChatbotService {
  // Process user message
  processMessage(sessionId: string, message: string, context: ConversationContext): Promise<ChatbotResponse>
  
  // Retrieve relevant knowledge
  retrieveKnowledge(query: string): Promise<KnowledgeResult[]>
  
  // Detect user intent
  detectIntent(message: string, context: ConversationContext): Promise<Intent>
  
  // Handle form submission through chatbot
  handleFormSubmission(intent: Intent, data: any): Promise<SubmissionResult>
}

interface ChatbotResponse {
  message: string
  intent: Intent
  suggestedActions: Action[]
  sources: KnowledgeSource[]
  requiresForm: boolean
}
```


## Data Models

### Supabase Schema

#### Appointments Table
```sql
CREATE TABLE appointments (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  client_name TEXT NOT NULL,
  client_email TEXT NOT NULL,
  client_phone TEXT,
  practice_area TEXT NOT NULL,
  preferred_date DATE NOT NULL,
  preferred_time TEXT NOT NULL,
  appointment_type TEXT NOT NULL,
  message TEXT,
  status TEXT DEFAULT 'pending',
  assigned_to UUID REFERENCES auth.users(id),
  notes TEXT,
  hygraph_id TEXT UNIQUE, -- Reference to Hygraph record
  sync_status TEXT DEFAULT 'pending', -- 'synced', 'pending', 'failed'
  last_synced_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ DEFAULT now(),
  updated_at TIMESTAMPTZ DEFAULT now()
);
```

#### Contact Messages Table
```sql
CREATE TABLE contact_messages (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  name TEXT NOT NULL,
  email TEXT NOT NULL,
  phone TEXT,
  subject TEXT NOT NULL,
  message TEXT NOT NULL,
  practice_area TEXT,
  status TEXT DEFAULT 'new',
  priority TEXT DEFAULT 'normal',
  assigned_to UUID REFERENCES auth.users(id),
  hygraph_id TEXT UNIQUE,
  sync_status TEXT DEFAULT 'pending',
  last_synced_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ DEFAULT now(),
  updated_at TIMESTAMPTZ DEFAULT now()
);
```

#### Practice Areas Table
```sql
CREATE TABLE practice_areas (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  name TEXT NOT NULL UNIQUE,
  slug TEXT NOT NULL UNIQUE,
  description TEXT,
  icon TEXT,
  display_order INTEGER,
  status TEXT DEFAULT 'published',
  hygraph_id TEXT UNIQUE,
  sync_status TEXT DEFAULT 'pending',
  last_synced_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ DEFAULT now(),
  updated_at TIMESTAMPTZ DEFAULT now()
);
```

#### Firm Information Table
```sql
CREATE TABLE firm_information (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  key TEXT NOT NULL UNIQUE, -- 'contact', 'address', 'hours', 'about', 'social'
  content JSONB NOT NULL,
  version INTEGER DEFAULT 1,
  hygraph_id TEXT UNIQUE,
  sync_status TEXT DEFAULT 'pending',
  last_synced_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ DEFAULT now(),
  updated_at TIMESTAMPTZ DEFAULT now()
);
```

#### Profiles Table (Enhanced)
```sql
CREATE TABLE profiles (
  id UUID PRIMARY KEY REFERENCES auth.users(id),
  full_name TEXT,
  email TEXT,
  role TEXT,
  bio TEXT, -- Synced from Hygraph
  hygraph_id TEXT UNIQUE,
  sync_status TEXT DEFAULT 'pending',
  last_synced_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ DEFAULT now(),
  updated_at TIMESTAMPTZ DEFAULT now()
);
```


### Hygraph Schema

#### Appointment Model
```graphql
type Appointment {
  id: ID!
  supabaseId: String! @unique
  clientName: String!
  clientEmail: String!
  clientPhone: String
  practiceArea: String!
  preferredDate: Date!
  preferredTime: String!
  appointmentType: String!
  message: String
  status: AppointmentStatus!
  syncStatus: SyncStatus!
  lastSyncedAt: DateTime
  createdAt: DateTime!
  updatedAt: DateTime!
}

enum AppointmentStatus {
  pending
  confirmed
  completed
  cancelled
}
```

#### ContactMessage Model
```graphql
type ContactMessage {
  id: ID!
  supabaseId: String! @unique
  name: String!
  email: String!
  phone: String
  subject: String!
  message: String!
  practiceArea: String
  status: MessageStatus!
  priority: MessagePriority!
  syncStatus: SyncStatus!
  lastSyncedAt: DateTime
  createdAt: DateTime!
  updatedAt: DateTime!
}

enum MessageStatus {
  new
  read
  responded
  archived
}

enum MessagePriority {
  low
  normal
  high
  urgent
}
```

#### PracticeArea Model
```graphql
type PracticeArea {
  id: ID!
  supabaseId: String @unique
  name: String!
  slug: String! @unique
  description: RichText
  icon: String
  displayOrder: Int
  status: PublishStatus!
  syncStatus: SyncStatus!
  lastSyncedAt: DateTime
  createdAt: DateTime!
  updatedAt: DateTime!
}
```

#### FirmInformation Model
```graphql
type FirmInformation {
  id: ID!
  supabaseId: String @unique
  key: String! @unique
  content: Json!
  version: Int!
  syncStatus: SyncStatus!
  lastSyncedAt: DateTime
  createdAt: DateTime!
  updatedAt: DateTime!
}
```

#### BlogPost Model (Enhanced)
```graphql
type BlogPost {
  id: ID!
  supabaseId: String @unique
  title: String!
  slug: String! @unique
  content: RichText!
  excerpt: String
  category: BlogCategory!
  featuredImage: Asset
  author: Person @relation
  tags: [String!]
  status: PublishStatus!
  publishedAt: DateTime
  syncStatus: SyncStatus!
  lastSyncedAt: DateTime
  createdAt: DateTime!
  updatedAt: DateTime!
}

enum BlogCategory {
  FirmNews
  LegalInsights
  CaseStudies
  IndustryUpdates
}
```

#### JobPosting Model
```graphql
type JobPosting {
  id: ID!
  supabaseId: String @unique
  title: String!
  slug: String! @unique
  description: RichText!
  requirements: RichText
  location: String!
  employmentType: EmploymentType!
  salaryRange: String
  status: PublishStatus!
  publishedAt: DateTime
  expiresAt: DateTime
  syncStatus: SyncStatus!
  lastSyncedAt: DateTime
  createdAt: DateTime!
  updatedAt: DateTime!
}

enum EmploymentType {
  FullTime
  PartTime
  Contract
  Internship
}
```

#### Common Enums
```graphql
enum SyncStatus {
  synced
  pending
  failed
  conflict
}

enum PublishStatus {
  draft
  published
  archived
}
```


## Synchronization Strategy

### Sync Patterns

#### 1. Write-Through Pattern (Real-time Sync)
Used for form submissions and critical updates.

```typescript
async function writeThrough(contentType: ContentType, data: any) {
  // Step 1: Write to primary storage
  const primaryResult = await writeToPrimary(contentType, data)
  
  if (!primaryResult.success) {
    throw new Error('Primary storage write failed')
  }
  
  // Step 2: Immediately write to secondary storage (async)
  queueSecondaryWrite(contentType, primaryResult.id, data)
  
  // Step 3: Return success to user
  return { success: true, id: primaryResult.id }
}
```

#### 2. Write-Behind Pattern (Deferred Sync)
Used for bulk operations and non-critical updates.

```typescript
async function writeBehind(contentType: ContentType, data: any) {
  // Step 1: Write to primary storage
  const primaryResult = await writeToPrimary(contentType, data)
  
  // Step 2: Queue sync job for later processing
  await syncQueue.add({
    contentType,
    id: primaryResult.id,
    operation: 'create',
    data,
    priority: 'normal'
  })
  
  return { success: true, id: primaryResult.id }
}
```

#### 3. Bidirectional Sync Pattern
Used for content that can be edited in either system.

```typescript
async function bidirectionalSync(contentType: ContentType, id: string) {
  // Step 1: Fetch from both systems
  const [supabaseData, hygraphData] = await Promise.all([
    fetchFromSupabase(contentType, id),
    fetchFromHygraph(contentType, id)
  ])
  
  // Step 2: Compare timestamps
  if (supabaseData.updated_at > hygraphData.updatedAt) {
    // Supabase is newer, sync to Hygraph
    await syncToHygraph(contentType, id, supabaseData)
  } else if (hygraphData.updatedAt > supabaseData.updated_at) {
    // Hygraph is newer, sync to Supabase
    await syncToSupabase(contentType, id, hygraphData)
  }
  
  // Step 3: Mark as synced
  await markAsSynced(contentType, id)
}
```

### Sync Direction Matrix

| Content Type | Primary Storage | Sync Direction | Sync Pattern |
|--------------|----------------|----------------|--------------|
| Appointments | Supabase | Supabase → Hygraph | Write-Through |
| Contact Messages | Supabase | Supabase → Hygraph | Write-Through |
| Practice Areas | Supabase | Bidirectional | Write-Behind |
| Team Profiles | Hygraph | Hygraph → Supabase | Write-Behind |
| Blog Posts | Supabase | Bidirectional | Write-Behind |
| Job Postings | Supabase | Bidirectional | Write-Behind |
| Firm Information | Supabase | Bidirectional | Write-Through |

### Conflict Resolution

When conflicts occur during bidirectional sync:

1. **Last-Write-Wins**: Use timestamp to determine which version is newer
2. **Manual Resolution**: Flag conflicts for admin review
3. **Merge Strategy**: Combine non-conflicting fields automatically

```typescript
interface ConflictResolution {
  strategy: 'last-write-wins' | 'manual' | 'merge'
  winner: 'supabase' | 'hygraph' | 'merged'
  conflictedFields: string[]
  resolvedAt: Date
  resolvedBy: string
}
```


## API Endpoints

### Form Submission Endpoints

#### POST /api/appointments
Submit a new appointment request.

```typescript
Request:
{
  client_name: string
  client_email: string
  client_phone?: string
  practice_area: string
  preferred_date: string (ISO 8601)
  preferred_time: string
  appointment_type: string
  message?: string
}

Response:
{
  success: boolean
  id: string
  sync_status: 'synced' | 'pending' | 'partial'
  notification_sent: boolean
}
```

#### POST /api/contact-messages
Submit a new contact message.

```typescript
Request:
{
  name: string
  email: string
  phone?: string
  subject: string
  message: string
  practice_area?: string
}

Response:
{
  success: boolean
  id: string
  sync_status: 'synced' | 'pending' | 'partial'
  notification_sent: boolean
}
```

### Chatbot Endpoints

#### POST /api/chatbot/message
Process a chatbot message.

```typescript
Request:
{
  session_id: string
  message: string
  context: {
    previous_messages: Message[]
    detected_intent?: string
  }
}

Response:
{
  message: string
  intent: Intent
  suggested_actions: Action[]
  sources: KnowledgeSource[]
  requires_form: boolean
  form_type?: 'appointment' | 'contact'
}
```

#### GET /api/chatbot/knowledge
Retrieve knowledge base content for RAG.

```typescript
Request:
{
  query: string
  content_types: string[] // ['practice_areas', 'team', 'news', etc.]
  limit: number
}

Response:
{
  results: KnowledgeResult[]
  sources: {
    supabase: number
    hygraph: number
  }
}
```

### Sync Management Endpoints

#### POST /api/sync/trigger
Manually trigger synchronization.

```typescript
Request:
{
  content_type: ContentType
  id?: string // Optional, sync all if not provided
  direction: SyncDirection
  force: boolean // Force sync even if already synced
}

Response:
{
  success: boolean
  synced_count: number
  failed_count: number
  errors: SyncError[]
}
```

#### GET /api/sync/status
Get synchronization status.

```typescript
Request:
{
  content_type?: ContentType
  id?: string
}

Response:
{
  overall_health: 'healthy' | 'degraded' | 'critical'
  content_types: {
    [key: string]: {
      synced: number
      pending: number
      failed: number
      last_sync: Date
    }
  }
}
```

#### GET /api/sync/reconcile
Identify discrepancies between systems.

```typescript
Request:
{
  content_type: ContentType
}

Response:
{
  total_supabase: number
  total_hygraph: number
  missing_in_hygraph: string[]
  missing_in_supabase: string[]
  conflicts: ConflictRecord[]
}
```


## Email Notification System

### Mailjet Integration

#### Configuration
```typescript
interface MailjetConfig {
  apiKey: string // From environment
  apiSecret: string // From environment
  fromEmail: string // 'noreply@law-consults.org'
  fromName: string // 'Ogetto, Otachi & Co. Advocates'
  recipientLists: {
    appointments: string[] // Staff emails for appointment notifications
    contacts: string[] // Staff emails for contact message notifications
  }
}
```

#### Email Templates

**Appointment Confirmation (to client)**
```typescript
interface AppointmentConfirmationEmail {
  to: string
  subject: 'Appointment Request Received'
  template: {
    client_name: string
    practice_area: string
    preferred_date: string
    preferred_time: string
    appointment_type: string
    confirmation_number: string
  }
}
```

**Appointment Notification (to staff)**
```typescript
interface AppointmentNotificationEmail {
  to: string[]
  subject: 'New Appointment Request'
  template: {
    client_name: string
    client_email: string
    client_phone: string
    practice_area: string
    preferred_date: string
    preferred_time: string
    appointment_type: string
    message: string
    dashboard_link: string
  }
}
```

**Contact Message Confirmation (to client)**
```typescript
interface ContactConfirmationEmail {
  to: string
  subject: 'Message Received'
  template: {
    name: string
    subject: string
    message_preview: string
    reference_number: string
  }
}
```

**Contact Message Notification (to staff)**
```typescript
interface ContactNotificationEmail {
  to: string[]
  subject: 'New Contact Message'
  template: {
    name: string
    email: string
    phone: string
    subject: string
    message: string
    practice_area: string
    dashboard_link: string
  }
}
```

### Notification Flow

```typescript
async function sendNotifications(submissionType: 'appointment' | 'contact', data: any) {
  const results = {
    clientNotification: null,
    staffNotifications: []
  }
  
  try {
    // Send confirmation to client
    results.clientNotification = await sendClientConfirmation(submissionType, data)
    
    // Send notifications to staff (parallel)
    const staffEmails = getStaffEmails(submissionType)
    results.staffNotifications = await Promise.allSettled(
      staffEmails.map(email => sendStaffNotification(submissionType, data, email))
    )
    
    // Log results
    await logNotificationResults(submissionType, data.id, results)
    
    return {
      success: true,
      client_notified: results.clientNotification.success,
      staff_notified: results.staffNotifications.filter(r => r.status === 'fulfilled').length
    }
  } catch (error) {
    // Log error but don't fail the submission
    await logNotificationError(submissionType, data.id, error)
    return {
      success: false,
      error: error.message
    }
  }
}
```


## AI Chatbot Design

### RAG (Retrieval-Augmented Generation) Architecture

```
User Query → Intent Detection → Knowledge Retrieval → Context Assembly → LLM Generation → Response
```

#### Knowledge Base Structure

```typescript
interface KnowledgeBase {
  practiceAreas: PracticeAreaKnowledge[]
  teamMembers: TeamMemberKnowledge[]
  firmInfo: FirmInformationKnowledge
  news: NewsKnowledge[]
  jobs: JobKnowledge[]
  legalDocs: LegalDocumentKnowledge[]
}

interface KnowledgeChunk {
  id: string
  content_type: string
  title: string
  content: string
  metadata: {
    source: 'supabase' | 'hygraph'
    last_updated: Date
    relevance_score?: number
  }
  embedding?: number[] // Vector embedding for semantic search
}
```

#### Intent Detection

```typescript
enum ChatbotIntent {
  BOOK_APPOINTMENT = 'book_appointment',
  SEND_MESSAGE = 'send_message',
  LEARN_PRACTICE_AREAS = 'learn_practice_areas',
  LEARN_TEAM = 'learn_team',
  LEARN_FIRM_INFO = 'learn_firm_info',
  LEARN_NEWS = 'learn_news',
  LEARN_CAREERS = 'learn_careers',
  GENERAL_INQUIRY = 'general_inquiry',
  UNKNOWN = 'unknown'
}

async function detectIntent(message: string, context: ConversationContext): Promise<Intent> {
  // Use keyword matching + ML classification
  const keywords = extractKeywords(message.toLowerCase())
  
  // Check for appointment keywords
  if (keywords.some(k => ['book', 'schedule', 'appointment', 'consultation', 'meeting'].includes(k))) {
    return { type: ChatbotIntent.BOOK_APPOINTMENT, confidence: 0.9 }
  }
  
  // Check for contact keywords
  if (keywords.some(k => ['contact', 'message', 'reach', 'email', 'call'].includes(k))) {
    return { type: ChatbotIntent.SEND_MESSAGE, confidence: 0.85 }
  }
  
  // Check for information keywords
  if (keywords.some(k => ['practice', 'area', 'service', 'specialize'].includes(k))) {
    return { type: ChatbotIntent.LEARN_PRACTICE_AREAS, confidence: 0.8 }
  }
  
  // Use ML model for complex cases
  return await mlIntentClassifier.classify(message, context)
}
```

#### Knowledge Retrieval

```typescript
async function retrieveKnowledge(query: string, intent: Intent): Promise<KnowledgeResult[]> {
  const results: KnowledgeResult[] = []
  
  // Determine which content types to search based on intent
  const contentTypes = getRelevantContentTypes(intent)
  
  // Query both Supabase and Hygraph in parallel
  const [supabaseResults, hygraphResults] = await Promise.all([
    querySupabase(query, contentTypes),
    queryHygraph(query, contentTypes)
  ])
  
  // Merge and deduplicate results
  const mergedResults = mergeResults(supabaseResults, hygraphResults)
  
  // Rank by relevance
  const rankedResults = rankByRelevance(mergedResults, query)
  
  // Return top N results
  return rankedResults.slice(0, 5)
}

async function querySupabase(query: string, contentTypes: string[]): Promise<KnowledgeResult[]> {
  const results = []
  
  for (const type of contentTypes) {
    switch (type) {
      case 'practice_areas':
        const areas = await supabase
          .from('practice_areas')
          .select('*')
          .ilike('name', `%${query}%`)
          .or(`description.ilike.%${query}%`)
        results.push(...areas.data)
        break
      
      case 'team':
        const team = await supabase
          .from('profiles')
          .select('*')
          .ilike('full_name', `%${query}%`)
          .or(`bio.ilike.%${query}%`)
        results.push(...team.data)
        break
      
      // ... other content types
    }
  }
  
  return results
}
```

#### Response Generation

```typescript
async function generateResponse(
  query: string,
  intent: Intent,
  knowledge: KnowledgeResult[],
  context: ConversationContext
): Promise<ChatbotResponse> {
  
  // Build prompt with retrieved knowledge
  const prompt = buildPrompt(query, knowledge, context)
  
  // Call OpenAI API
  const completion = await openai.chat.completions.create({
    model: 'gpt-4',
    messages: [
      {
        role: 'system',
        content: SYSTEM_PROMPT
      },
      ...context.previous_messages,
      {
        role: 'user',
        content: prompt
      }
    ],
    temperature: 0.7,
    max_tokens: 500
  })
  
  const response = completion.choices[0].message.content
  
  // Determine if form is needed
  const requiresForm = intent.type === ChatbotIntent.BOOK_APPOINTMENT || 
                       intent.type === ChatbotIntent.SEND_MESSAGE
  
  return {
    message: response,
    intent,
    suggestedActions: getSuggestedActions(intent),
    sources: knowledge.map(k => k.metadata),
    requiresForm,
    formType: requiresForm ? (intent.type === ChatbotIntent.BOOK_APPOINTMENT ? 'appointment' : 'contact') : undefined
  }
}

const SYSTEM_PROMPT = `You are a helpful AI assistant for Ogetto, Otachi & Co. Advocates, a law firm in Kenya.
Your role is to:
1. Answer questions about the firm's practice areas, team members, and services
2. Help users book appointments or send messages to the firm
3. Provide accurate information based on the knowledge base provided
4. Be professional, friendly, and concise
5. Always cite your sources when providing information
6. If you don't know something, admit it and suggest contacting the firm directly

When users want to book an appointment or send a message, guide them to fill out the appropriate form.`
```


## Error Handling

### Error Classification

```typescript
enum ErrorSeverity {
  CRITICAL = 'critical',    // Primary storage failure - block operation
  HIGH = 'high',           // Secondary storage failure - log and continue
  MEDIUM = 'medium',       // Notification failure - log and retry
  LOW = 'low'             // Non-essential failure - log only
}

interface ErrorContext {
  operation: string
  contentType: string
  recordId?: string
  severity: ErrorSeverity
  retryable: boolean
  timestamp: Date
}
```

### Error Handling Strategy

#### Critical Errors (Primary Storage Failure)
```typescript
async function handleCriticalError(error: Error, context: ErrorContext) {
  // Log error
  await logError(error, context)
  
  // Alert monitoring system
  await alertMonitoring('critical', error, context)
  
  // Return error to user
  throw new ApplicationError({
    message: 'Unable to process your request. Please try again later.',
    code: 'PRIMARY_STORAGE_FAILURE',
    retryable: true
  })
}
```

#### High Severity Errors (Secondary Storage Failure)
```typescript
async function handleHighSeverityError(error: Error, context: ErrorContext) {
  // Log error
  await logError(error, context)
  
  // Queue for retry
  await retryQueue.add({
    operation: context.operation,
    contentType: context.contentType,
    recordId: context.recordId,
    maxRetries: 3,
    backoff: 'exponential'
  })
  
  // Alert monitoring (non-blocking)
  alertMonitoring('high', error, context).catch(console.error)
  
  // Continue operation
  return { success: true, syncStatus: 'pending' }
}
```

#### Medium Severity Errors (Notification Failure)
```typescript
async function handleMediumSeverityError(error: Error, context: ErrorContext) {
  // Log error
  await logError(error, context)
  
  // Queue for retry (with lower priority)
  await notificationRetryQueue.add({
    operation: context.operation,
    data: context.data,
    maxRetries: 2,
    backoff: 'linear'
  })
  
  // Continue operation
  return { success: true, notificationSent: false }
}
```

### Retry Logic

```typescript
interface RetryConfig {
  maxRetries: number
  backoff: 'linear' | 'exponential'
  initialDelay: number // milliseconds
  maxDelay: number // milliseconds
}

async function retryWithBackoff<T>(
  operation: () => Promise<T>,
  config: RetryConfig
): Promise<T> {
  let lastError: Error
  
  for (let attempt = 0; attempt <= config.maxRetries; attempt++) {
    try {
      return await operation()
    } catch (error) {
      lastError = error
      
      if (attempt < config.maxRetries) {
        const delay = calculateDelay(attempt, config)
        await sleep(delay)
      }
    }
  }
  
  throw lastError
}

function calculateDelay(attempt: number, config: RetryConfig): number {
  if (config.backoff === 'linear') {
    return Math.min(config.initialDelay * (attempt + 1), config.maxDelay)
  } else {
    return Math.min(config.initialDelay * Math.pow(2, attempt), config.maxDelay)
  }
}
```

