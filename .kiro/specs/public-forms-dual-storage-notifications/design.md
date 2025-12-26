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
- **Chatbot**: Rule-based with keyword matching (no external AI costs)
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

### Rule-Based Chatbot Architecture (No External AI Costs)

```
User Query → Intent Detection → Knowledge Retrieval → Template-Based Response → Response
```

The chatbot uses a rule-based approach with:
- **Keyword matching** for intent detection
- **Template-based responses** for common queries
- **Direct database queries** for dynamic content
- **No external API calls** - completely free to operate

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

#### Response Generation (Template-Based)

```typescript
async function generateResponse(
  query: string,
  intent: Intent,
  knowledge: KnowledgeResult[],
  context: ConversationContext
): Promise<ChatbotResponse> {
  
  // Use template-based responses based on intent
  let response: string
  
  switch (intent.type) {
    case ChatbotIntent.BOOK_APPOINTMENT:
      response = "I'd be happy to help you schedule a consultation! Please fill out the appointment form below with your preferred date and time."
      break
      
    case ChatbotIntent.SEND_MESSAGE:
      response = "I can help you send a message to our team. Please fill out the contact form below and we'll get back to you within 24 hours."
      break
      
    case ChatbotIntent.LEARN_PRACTICE_AREAS:
      response = formatPracticeAreasResponse(knowledge)
      break
      
    case ChatbotIntent.LEARN_TEAM:
      response = formatTeamResponse(knowledge)
      break
      
    case ChatbotIntent.LEARN_FIRM_INFO:
      response = formatFirmInfoResponse(knowledge)
      break
      
    case ChatbotIntent.LEARN_NEWS:
      response = formatNewsResponse(knowledge)
      break
      
    case ChatbotIntent.LEARN_CAREERS:
      response = formatCareersResponse(knowledge)
      break
      
    default:
      response = "I'm here to help you learn about our law firm, book appointments, or send messages to our team. What would you like to know?"
  }
  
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

// Template formatting functions
function formatPracticeAreasResponse(knowledge: KnowledgeResult[]): string {
  if (knowledge.length === 0) {
    return "We offer a wide range of legal services. Please visit our Practice Areas page for more information."
  }
  
  const areas = knowledge.map(k => `• ${k.title}: ${k.content.substring(0, 100)}...`).join('\n')
  return `Here are our practice areas:\n\n${areas}\n\nWould you like to schedule a consultation in any of these areas?`
}

function formatTeamResponse(knowledge: KnowledgeResult[]): string {
  if (knowledge.length === 0) {
    return "Our experienced team of legal professionals is ready to assist you. Please visit our Team page to learn more about our attorneys."
  }
  
  const team = knowledge.map(k => `• ${k.title}`).join('\n')
  return `Our team includes:\n\n${team}\n\nWould you like to schedule a consultation with one of our attorneys?`
}

function formatFirmInfoResponse(knowledge: KnowledgeResult[]): string {
  const info = knowledge[0]
  if (!info) {
    return "Ogetto, Otachi & Co. Advocates is a leading law firm in Kenya. We're located at Sifa Towers, 7th Floor, Ring Road Kilimani. Contact us at +254 20 2722470 or info@law-consults.org"
  }
  
  return info.content
}

function formatNewsResponse(knowledge: KnowledgeResult[]): string {
  if (knowledge.length === 0) {
    return "Stay updated with our latest news and insights. Visit our News page for recent updates."
  }
  
  const news = knowledge.slice(0, 3).map(k => `• ${k.title}`).join('\n')
  return `Here are our latest updates:\n\n${news}\n\nVisit our News page to read more.`
}

function formatCareersResponse(knowledge: KnowledgeResult[]): string {
  if (knowledge.length === 0) {
    return "We're always looking for talented legal professionals to join our team. Visit our Careers page to see current openings."
  }
  
  const jobs = knowledge.map(k => `• ${k.title}`).join('\n')
  return `We have the following positions available:\n\n${jobs}\n\nVisit our Careers page to apply.`
}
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


## Testing Strategy

### Unit Tests

Test individual components in isolation.

```typescript
describe('DualStorageManager', () => {
  it('should write to primary storage first', async () => {
    const manager = new DualStorageManager()
    const result = await manager.create('appointment', mockData)
    
    expect(supabase.from).toHaveBeenCalledWith('appointments')
    expect(result.primaryResult.success).toBe(true)
  })
  
  it('should queue secondary write after primary success', async () => {
    const manage


### Rule-Based Chatbot Benefits

1. **Zero External Costs** - No API calls to external AI services
2. **Predictable Responses** - Consistent, controlled messaging
3. **Fast Response Times** - No network latency from external APIs
4. **Privacy** - All data stays within your infrastructure
5. **Easy to Maintain** - Simple to update responses and add new intents
6. **Reliable** - No dependency on external service availability

### Chatbot Response Templates

```typescript
const RESPONSE_TEMPLATES = {
  welcome: "Hello! I'm here to help you learn more about Ogetto, Otachi & Co. Advocates. How can I assist you today?",
  
  appointment_prompt: "I'd be happy to help you schedule a consultation! Please fill out the appointment form below with your preferred date and time.",
  
  contact_prompt: "I can help you send a message to our team. Please fill out the contact form below and we'll get back to you within 24 hours.",
  
  practice_areas_intro: "We specialize in several areas of law including:",
  
  team_intro: "Our experienced team of legal professionals includes:",
  
  firm_info: "Ogetto, Otachi & Co. Advocates is a leading law firm in Kenya. We're located at:\n\nSifa Towers, 7th Floor\nRing Road Kilimani, Lenana Road Junction\nNairobi, Kenya\n\nContact us:\nPhone: +254 20 2722470\nEmail: info@law-consults.org\n\nBusiness Hours:\nMonday - Friday: 8:00 AM - 6:00 PM\nSaturday: Closed\nSunday: Closed",
  
  fallback: "I'm not sure I understand. I can help you with:\n• Learning about our practice areas\n• Meeting our team\n• Booking an appointment\n• Sending a message to our staff\n• Finding our contact information\n\nWhat would you like to know?",
  
  goodbye: "Thank you for chatting with us! If you need further assistance, feel free to contact us directly or book an appointment."
}
```

## Testing Strategy

### Unit Tests

```typescript
describe('DualStorageManager', () => {
  test('should write to Supabase first, then Hygraph', async () => {
    const result = await dualStorage.create('appointment', mockData)
    expect(result.primaryResult.success).toBe(true)
    expect(result.secondaryResult.success).toBe(true)
  })
  
  test('should succeed if primary succeeds but secondary fails', async () => {
    mockHygraph.create.mockRejectedValue(new Error('Hygraph down'))
    const result = await dualStorage.create('appointment', mockData)
    expect(result.success).toBe(true)
    expect(result.syncStatus).toBe('pending')
  })
  
  test('should fail if primary storage fails', async () => {
    mockSupabase.create.mockRejectedValue(new Error('Supabase down'))
    await expect(dualStorage.create('appointment', mockData)).rejects.toThrow()
  })
})

describe('ChatbotService', () => {
  test('should detect appointment intent', async () => {
    const intent = await chatbot.detectIntent('I want to book an appointment')
    expect(intent.type).toBe(ChatbotIntent.BOOK_APPOINTMENT)
  })
  
  test('should retrieve relevant knowledge', async () => {
    const knowledge = await chatbot.retrieveKnowledge('corporate law')
    expect(knowledge.length).toBeGreaterThan(0)
    expect(knowledge[0].content_type).toBe('practice_areas')
  })
  
  test('should generate template-based response', async () => {
    const response = await chatbot.generateResponse('book appointment', intent, knowledge, context)
    expect(response.requiresForm).toBe(true)
    expect(response.formType).toBe('appointment')
  })
})
```

### Integration Tests

```typescript
describe('Form Submission Flow', () => {
  test('should save appointment to both systems and send notifications', async () => {
    const result = await submitAppointment(mockAppointmentData)
    
    // Check Supabase
    const supabaseRecord = await supabase.from('appointments').select().eq('id', result.id).single()
    expect(supabaseRecord.data).toBeDefined()
    
    // Check Hygraph
    const hygraphRecord = await hygraph.query({ appointment: { supabaseId: result.id } })
    expect(hygraphRecord.data).toBeDefined()
    
    // Check notifications sent
    expect(result.notification_sent).toBe(true)
  })
})

describe('Sync Service', () => {
  test('should reconcile differences between systems', async () => {
    const report = await syncService.reconcile('practice_areas')
    expect(report.missing_in_hygraph).toHaveLength(0)
    expect(report.missing_in_supabase).toHaveLength(0)
  })
})
```

### End-to-End Tests

```typescript
describe('User Journey', () => {
  test('user can book appointment through chatbot', async () => {
    // Open chatbot
    await page.click('[data-testid="chatbot-button"]')
    
    // Send message
    await page.type('[data-testid="chatbot-input"]', 'I want to book an appointment')
    await page.click('[data-testid="chatbot-send"]')
    
    // Verify form appears
    await page.waitForSelector('[data-testid="appointment-form"]')
    
    // Fill form
    await page.type('[name="name"]', 'John Doe')
    await page.type('[name="email"]', 'john@example.com')
    await page.select('[name="practice_area"]', 'Corporate Law')
    await page.type('[name="preferred_date"]', '2025-02-15')
    await page.select('[name="preferred_time"]', '10:00 AM')
    
    // Submit
    await page.click('[data-testid="submit-appointment"]')
    
    // Verify success message
    await page.waitForSelector('[data-testid="success-message"]')
  })
})
```

## Deployment Strategy

### Phase 1: Schema Setup (Week 1)
1. Create Hygraph models for all content types
2. Add sync fields to existing Supabase tables
3. Create new Supabase tables (firm_information)
4. Set up database indexes for performance

### Phase 2: Core Sync Implementation (Week 2-3)
1. Implement DualStorageManager
2. Implement SyncService with retry logic
3. Create sync dashboard for monitoring
4. Test bidirectional sync

### Phase 3: Form Integration (Week 4)
1. Update appointment form to use dual storage
2. Update contact form to use dual storage
3. Integrate Mailjet notifications
4. Test end-to-end form submission flow

### Phase 4: Chatbot Implementation (Week 5)
1. Implement rule-based intent detection
2. Create response templates
3. Integrate knowledge retrieval from both systems
4. Add chatbot UI to frontend
5. Test chatbot interactions

### Phase 5: Admin Tools (Week 6)
1. Create firm information management UI
2. Add sync status monitoring
3. Implement manual sync triggers
4. Add reconciliation tools

### Phase 6: Testing & Launch (Week 7)
1. Comprehensive testing
2. Performance optimization
3. Documentation
4. Production deployment

## Monitoring & Maintenance

### Key Metrics

```typescript
interface SystemMetrics {
  // Storage metrics
  supabase_write_latency: number
  hygraph_write_latency: number
  sync_success_rate: number
  sync_lag: number // Time between primary and secondary write
  
  // Form submission metrics
  appointment_submission_rate: number
  contact_submission_rate: number
  form_error_rate: number
  
  // Notification metrics
  email_delivery_rate: number
  email_bounce_rate: number
  
  // Chatbot metrics
  chatbot_sessions: number
  intent_detection_accuracy: number
  form_conversion_rate: number // Users who complete forms after chatbot interaction
  
  // Sync health
  records_out_of_sync: number
  sync_conflicts: number
  failed_syncs: number
}
```

### Alerts

1. **Critical**: Primary storage failure
2. **High**: Sync failure rate > 10%
3. **Medium**: Email delivery rate < 90%
4. **Low**: Chatbot session errors

### Maintenance Tasks

- **Daily**: Review sync status, check for conflicts
- **Weekly**: Analyze chatbot performance, update response templates
- **Monthly**: Review and optimize database queries, update knowledge base
- **Quarterly**: Full system audit, performance review

