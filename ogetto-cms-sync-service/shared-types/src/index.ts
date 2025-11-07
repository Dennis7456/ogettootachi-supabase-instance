/**
 * Shared TypeScript Types for CMS Integration
 * Used by both frontend and sync service
 */

// ============================================
// Enums
// ============================================

export enum InsightStatus {
  DRAFT = 'DRAFT',
  PUBLISHED = 'PUBLISHED',
  ARCHIVED = 'ARCHIVED'
}

export enum ResourceType {
  WHITEPAPER = 'WHITEPAPER',
  CASE_STUDY = 'CASE_STUDY',
  LEGAL_GUIDE = 'LEGAL_GUIDE',
  FORM = 'FORM',
  CHECKLIST = 'CHECKLIST'
}

export enum AccessLevel {
  PUBLIC = 'PUBLIC',
  REGISTERED = 'REGISTERED',
  PREMIUM = 'PREMIUM'
}

export enum EmploymentType {
  FULL_TIME = 'FULL_TIME',
  PART_TIME = 'PART_TIME',
  CONTRACT = 'CONTRACT',
  INTERNSHIP = 'INTERNSHIP'
}

export enum JobStatus {
  ACTIVE = 'ACTIVE',
  PAUSED = 'PAUSED',
  CLOSED = 'CLOSED'
}

export enum MessageStatus {
  NEW = 'NEW',
  IN_PROGRESS = 'IN_PROGRESS',
  RESOLVED = 'RESOLVED',
  CLOSED = 'CLOSED'
}

export enum AppointmentStatus {
  PENDING = 'PENDING',
  CONFIRMED = 'CONFIRMED',
  CANCELLED = 'CANCELLED',
  COMPLETED = 'COMPLETED'
}

export enum EntityType {
  PRACTICE_AREA = 'practice_area',
  TEAM_MEMBER = 'team_member',
  INSIGHT = 'insight',
  RESOURCE = 'resource',
  JOB_POSTING = 'job_posting'
}

export enum SyncStatus {
  SYNCED = 'synced',
  PENDING = 'pending',
  CONFLICT = 'conflict',
  ERROR = 'error'
}

// ============================================
// Core Entity Types
// ============================================

export interface PracticeArea {
  id: string;
  hygraphId: string;
  name: string;
  slug: string;
  description?: string;
  shortDescription?: string;
  icon?: string;
  featured: boolean;
  displayOrder: number;
  active: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface TeamMember {
  id: string;
  hygraphId: string;
  userId?: string;
  email: string;
  firstName: string;
  lastName: string;
  title?: string;
  bio?: string;
  profileImage?: string;
  practiceAreas?: PracticeArea[];
  active: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface Insight {
  id: string;
  hygraphId: string;
  title: string;
  slug: string;
  excerpt?: string;
  content: string;
  featuredImage?: string;
  author?: TeamMember;
  practiceAreas?: PracticeArea[];
  tags: string[];
  publishedAt?: string;
  status: InsightStatus;
  viewCount?: number;
  uniqueViews?: number;
  createdAt: string;
  updatedAt: string;
}

export interface Resource {
  id: string;
  hygraphId: string;
  title: string;
  slug: string;
  description?: string;
  resourceType: ResourceType;
  fileUrl?: string;
  downloadCount?: number;
  practiceAreas?: PracticeArea[];
  accessLevel: AccessLevel;
  createdAt: string;
  updatedAt: string;
}

export interface JobPosting {
  id: string;
  hygraphId: string;
  title: string;
  slug: string;
  description: string;
  requirements?: string;
  location: string;
  employmentType: EmploymentType;
  salaryRange?: string;
  practiceArea?: PracticeArea;
  applicationDeadline?: string;
  status: JobStatus;
  applicationCount?: number;
  createdAt: string;
  updatedAt: string;
}

export interface ContactMessage {
  id: string;
  firstName: string;
  lastName: string;
  email: string;
  phone?: string;
  company?: string;
  message: string;
  practiceArea?: PracticeArea;
  status: MessageStatus;
  assignedTo?: TeamMember;
  createdAt: string;
  updatedAt: string;
}

export interface Appointment {
  id: string;
  clientName: string;
  clientEmail: string;
  clientPhone?: string;
  practiceArea?: PracticeArea;
  teamMember?: TeamMember;
  preferredDate: string;
  preferredTime: string;
  message?: string;
  status: AppointmentStatus;
  confirmedAt?: string;
  createdAt: string;
  updatedAt: string;
}

// ============================================
// Pagination Types
// ============================================

export interface PageInfo {
  hasNextPage: boolean;
  hasPreviousPage: boolean;
  startCursor?: string;
  endCursor?: string;
  total: number;
}

export interface Edge<T> {
  node: T;
  cursor: string;
}

export interface Connection<T> {
  edges: Edge<T>[];
  pageInfo: PageInfo;
}

export type PracticeAreaConnection = Connection<PracticeArea>;
export type InsightConnection = Connection<Insight>;
export type ResourceConnection = Connection<Resource>;
export type JobPostingConnection = Connection<JobPosting>;

// ============================================
// Input Types
// ============================================

export interface ContactMessageInput {
  firstName: string;
  lastName: string;
  email: string;
  phone?: string;
  company?: string;
  message: string;
  practiceAreaId?: string;
}

export interface AppointmentInput {
  clientName: string;
  clientEmail: string;
  clientPhone?: string;
  practiceAreaId?: string;
  teamMemberId?: string;
  preferredDate: string;
  preferredTime: string;
  message?: string;
}

export interface JobApplicationInput {
  jobPostingId: string;
  applicantName: string;
  applicantEmail: string;
  applicantPhone?: string;
  resumeUrl?: string;
  coverLetter: string;
}

// ============================================
// Result Types
// ============================================

export interface ContactMessageResult {
  success: boolean;
  message?: ContactMessage;
  error?: string;
}

export interface AppointmentResult {
  success: boolean;
  appointment?: Appointment;
  error?: string;
}

export interface JobApplicationResult {
  success: boolean;
  applicationId?: string;
  error?: string;
}

export interface ResourceDownloadResult {
  success: boolean;
  downloadUrl?: string;
  error?: string;
}

export interface InsightViewResult {
  success: boolean;
  viewCount?: number;
  error?: string;
}

// ============================================
// Sync Types
// ============================================

export interface ReferenceMapping {
  hygraphId: string;
  supabaseId: string;
  entityType: EntityType;
  lastSynced: Date;
  syncStatus: SyncStatus;
}

export interface ConflictData {
  entityType: EntityType;
  hygraphId: string;
  supabaseId: string;
  hygraphData: any;
  supabaseData: any;
  conflictFields: string[];
  detectedAt: Date;
}

export interface ResolutionStrategy {
  strategy: 'hygraph_wins' | 'supabase_wins' | 'merge' | 'manual';
  fieldResolutions: Record<string, 'hygraph' | 'supabase' | 'custom'>;
}

export interface ResolutionResult {
  success: boolean;
  resolvedData?: any;
  error?: string;
}

export interface SyncResult {
  success: boolean;
  entityType: EntityType;
  hygraphId: string;
  supabaseId?: string;
  operation: 'create' | 'update' | 'delete';
  error?: string;
  conflictData?: ConflictData;
}

// ============================================
// Health Check Types
// ============================================

export interface HealthStatus {
  status: string;
  timestamp: string;
  services: Record<string, any>;
}

// ============================================
// Query Filter Types
// ============================================

export interface PracticeAreaFilters {
  first?: number;
  after?: string;
  featured?: boolean;
  active?: boolean;
}

export interface TeamMemberFilters {
  first?: number;
  after?: string;
  featured?: boolean;
  active?: boolean;
  practiceAreaId?: string;
}

export interface InsightFilters {
  first?: number;
  after?: string;
  status?: InsightStatus;
  practiceAreaId?: string;
  authorId?: string;
  tags?: string[];
}

export interface ResourceFilters {
  first?: number;
  after?: string;
  resourceType?: ResourceType;
  accessLevel?: AccessLevel;
  practiceAreaId?: string;
}

export interface JobPostingFilters {
  first?: number;
  after?: string;
  status?: JobStatus;
  practiceAreaId?: string;
  employmentType?: EmploymentType;
}

export interface ContactMessageFilters {
  first?: number;
  after?: string;
  status?: MessageStatus;
  practiceAreaId?: string;
}

export interface AppointmentFilters {
  first?: number;
  after?: string;
  status?: AppointmentStatus;
  practiceAreaId?: string;
  teamMemberId?: string;
}
