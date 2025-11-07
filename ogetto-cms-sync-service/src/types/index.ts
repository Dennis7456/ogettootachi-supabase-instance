// Core entity types
export enum EntityType {
  PRACTICE_AREA = 'practice_area',
  TEAM_MEMBER = 'team_member',
  INSIGHT = 'insight',
  RESOURCE = 'resource',
  JOB_POSTING = 'job_posting'
}

// Sync status enumeration
export enum SyncStatus {
  SYNCED = 'synced',
  PENDING = 'pending',
  CONFLICT = 'conflict',
  ERROR = 'error'
}

// Reference mapping interface
export interface ReferenceMapping {
  hygraphId: string;
  supabaseId: string;
  entityType: EntityType;
  lastSynced: Date;
  syncStatus: SyncStatus;
}

// Conflict resolution interfaces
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

// Sync operation result
export interface SyncResult {
  success: boolean;
  entityType: EntityType;
  hygraphId: string;
  supabaseId?: string;
  operation: 'create' | 'update' | 'delete';
  error?: string;
  conflictData?: ConflictData;
}

// Webhook payload interfaces
export interface HygraphWebhookPayload {
  operation: 'create' | 'update' | 'delete' | 'publish' | 'unpublish';
  data: {
    __typename: string;
    id: string;
    [key: string]: any;
  };
  previousValues?: {
    [key: string]: any;
  };
}

export interface SupabaseWebhookPayload {
  type: 'INSERT' | 'UPDATE' | 'DELETE';
  table: string;
  record: {
    [key: string]: any;
  };
  old_record?: {
    [key: string]: any;
  };
}

// Validation report interface
export interface ValidationReport {
  isValid: boolean;
  errors: ValidationError[];
  warnings: ValidationWarning[];
  checkedEntities: number;
  timestamp: Date;
}

export interface ValidationError {
  entityType: EntityType;
  hygraphId?: string;
  supabaseId?: string;
  message: string;
  severity: 'critical' | 'high' | 'medium' | 'low';
}

export interface ValidationWarning {
  entityType: EntityType;
  hygraphId?: string;
  supabaseId?: string;
  message: string;
}

// Sync job data interface
export interface SyncJobData {
  entityType: EntityType;
  entityId: string;
  operation: string;
  source: 'hygraph' | 'supabase';
  payload: any;
  priority?: number;
  timestamp: Date;
  retryCount?: number;
}