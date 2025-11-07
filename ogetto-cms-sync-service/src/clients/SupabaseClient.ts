import { SupabaseClient as SupabaseJSClient, createClient } from '@supabase/supabase-js';
import { PoolClient } from 'pg';
import { logger } from '../utils/logger';
import { config } from '../config';
import { databaseManager } from '../utils/database';
import { 
  EntityType, 
  ReferenceMapping, 
  SyncStatus 
} from '../types';


/**
 * Supabase entity interfaces
 */
export interface SupabasePracticeArea {
  id: string;
  hygraph_id: string;
  name: string;
  slug: string;
  active: boolean;
  created_at: string;
  updated_at: string;
}

export interface SupabaseTeamMember {
  id: string;
  user_id?: string;
  hygraph_id: string;
  email: string;
  first_name: string;
  last_name: string;
  active: boolean;
  created_at: string;
  updated_at: string;
}

export interface SupabaseSyncMetadata {
  id: string;
  hygraph_id: string;
  supabase_id?: string;
  entity_type: string;
  last_synced_at: string;
  sync_status: string;
  conflict_data?: any;
  created_at: string;
  updated_at: string;
}

export interface SupabaseContactMessage {
  id: string;
  first_name: string;
  last_name: string;
  email: string;
  phone?: string;
  company?: string;
  message: string;
  practice_area_id?: string;
  status: string;
  assigned_to?: string;
  created_at: string;
  updated_at: string;
}

export interface SupabaseAppointment {
  id: string;
  client_name: string;
  client_email: string;
  client_phone?: string;
  practice_area_id?: string;
  team_member_id?: string;
  preferred_date: string;
  preferred_time: string;
  message?: string;
  status: string;
  confirmed_at?: string;
  created_at: string;
  updated_at: string;
}

export interface SupabaseJobApplication {
  id: string;
  job_posting_hygraph_id: string;
  applicant_name: string;
  applicant_email: string;
  applicant_phone?: string;
  resume_url?: string;
  cover_letter?: string;
  status: string;
  reviewed_by?: string;
  reviewed_at?: string;
  created_at: string;
  updated_at: string;
}

/**
 * Supabase integration client with connection pooling and transactions
 */
export class SupabaseClient {
  private client: SupabaseJSClient;

  constructor() {
    this.client = createClient(
      config.supabase.url,
      config.supabase.serviceRoleKey,
      {
        auth: {
          autoRefreshToken: false,
          persistSession: false
        }
      }
    );

    logger.info('SupabaseClient initialized');
  }

  // Sync Metadata operations

  async getSyncMetadata(hygraphId: string, entityType: EntityType): Promise<SupabaseSyncMetadata | null> {
    const { data, error } = await this.client
      .from('sync_metadata')
      .select('*')
      .eq('hygraph_id', hygraphId)
      .eq('entity_type', entityType)
      .single();

    if (error) {
      if (error.code === 'PGRST116') {
        return null; // Not found
      }
      throw error;
    }

    return data;
  }

  async createSyncMetadata(metadata: {
    hygraphId: string;
    supabaseId?: string;
    entityType: EntityType;
    syncStatus?: SyncStatus;
  }): Promise<SupabaseSyncMetadata> {
    const { data, error } = await this.client
      .from('sync_metadata')
      .insert({
        hygraph_id: metadata.hygraphId,
        supabase_id: metadata.supabaseId,
        entity_type: metadata.entityType,
        sync_status: metadata.syncStatus || SyncStatus.SYNCED,
        last_synced_at: new Date().toISOString()
      })
      .select()
      .single();

    if (error) {
      throw error;
    }

    return data;
  }

  async updateSyncMetadata(
    hygraphId: string,
    entityType: EntityType,
    updates: {
      supabaseId?: string;
      syncStatus?: SyncStatus;
      conflictData?: any;
    }
  ): Promise<SupabaseSyncMetadata> {
    const { data, error } = await this.client
      .from('sync_metadata')
      .update({
        ...updates,
        supabase_id: updates.supabaseId,
        sync_status: updates.syncStatus,
        conflict_data: updates.conflictData,
        last_synced_at: new Date().toISOString(),
        updated_at: new Date().toISOString()
      })
      .eq('hygraph_id', hygraphId)
      .eq('entity_type', entityType)
      .select()
      .single();

    if (error) {
      throw error;
    }

    return data;
  }

  async listSyncMetadata(entityType?: EntityType): Promise<SupabaseSyncMetadata[]> {
    let query = this.client.from('sync_metadata').select('*');

    if (entityType) {
      query = query.eq('entity_type', entityType);
    }

    const { data, error } = await query;

    if (error) {
      throw error;
    }

    return data || [];
  }

  async getReferenceMappings(entityType: EntityType): Promise<ReferenceMapping[]> {
    const metadata = await this.listSyncMetadata(entityType);

    return metadata
      .filter(m => m.supabase_id)
      .map(m => ({
        hygraphId: m.hygraph_id,
        supabaseId: m.supabase_id!,
        entityType: m.entity_type as EntityType,
        lastSynced: new Date(m.last_synced_at),
        syncStatus: m.sync_status as SyncStatus
      }));
  }

  // Practice Area operations

  async getPracticeArea(id: string): Promise<SupabasePracticeArea | null> {
    const { data, error } = await this.client
      .from('practice_areas')
      .select('*')
      .eq('id', id)
      .single();

    if (error) {
      if (error.code === 'PGRST116') {
        return null;
      }
      throw error;
    }

    return data;
  }

  async getPracticeAreaByHygraphId(hygraphId: string): Promise<SupabasePracticeArea | null> {
    const { data, error } = await this.client
      .from('practice_areas')
      .select('*')
      .eq('hygraph_id', hygraphId)
      .single();

    if (error) {
      if (error.code === 'PGRST116') {
        return null;
      }
      throw error;
    }

    return data;
  }

  async createPracticeArea(practiceArea: {
    hygraphId: string;
    name: string;
    slug: string;
  }): Promise<SupabasePracticeArea> {
    const { data, error } = await this.client
      .from('practice_areas')
      .insert({
        hygraph_id: practiceArea.hygraphId,
        name: practiceArea.name,
        slug: practiceArea.slug,
        active: true
      })
      .select()
      .single();

    if (error) {
      throw error;
    }

    return data;
  }

  async updatePracticeArea(id: string, updates: Partial<SupabasePracticeArea>): Promise<SupabasePracticeArea> {
    const { data, error } = await this.client
      .from('practice_areas')
      .update({
        ...updates,
        updated_at: new Date().toISOString()
      })
      .eq('id', id)
      .select()
      .single();

    if (error) {
      throw error;
    }

    return data;
  }

  async deletePracticeArea(id: string): Promise<void> {
    const { error } = await this.client
      .from('practice_areas')
      .delete()
      .eq('id', id);

    if (error) {
      throw error;
    }
  }

  async listPracticeAreas(): Promise<SupabasePracticeArea[]> {
    const { data, error } = await this.client
      .from('practice_areas')
      .select('*')
      .order('name', { ascending: true });

    if (error) {
      throw error;
    }

    return data || [];
  }

  // Team Member operations

  async getTeamMember(id: string): Promise<SupabaseTeamMember | null> {
    const { data, error } = await this.client
      .from('team_members')
      .select('*')
      .eq('id', id)
      .single();

    if (error) {
      if (error.code === 'PGRST116') {
        return null;
      }
      throw error;
    }

    return data;
  }

  async getTeamMemberByHygraphId(hygraphId: string): Promise<SupabaseTeamMember | null> {
    const { data, error } = await this.client
      .from('team_members')
      .select('*')
      .eq('hygraph_id', hygraphId)
      .single();

    if (error) {
      if (error.code === 'PGRST116') {
        return null;
      }
      throw error;
    }

    return data;
  }

  async getTeamMemberByEmail(email: string): Promise<SupabaseTeamMember | null> {
    const { data, error } = await this.client
      .from('team_members')
      .select('*')
      .eq('email', email)
      .single();

    if (error) {
      if (error.code === 'PGRST116') {
        return null;
      }
      throw error;
    }

    return data;
  }

  async createTeamMember(teamMember: {
    hygraphId: string;
    email: string;
    firstName: string;
    lastName: string;
    userId?: string;
  }): Promise<SupabaseTeamMember> {
    const { data, error } = await this.client
      .from('team_members')
      .insert({
        hygraph_id: teamMember.hygraphId,
        email: teamMember.email,
        first_name: teamMember.firstName,
        last_name: teamMember.lastName,
        user_id: teamMember.userId,
        active: true
      })
      .select()
      .single();

    if (error) {
      throw error;
    }

    return data;
  }

  async updateTeamMember(id: string, updates: Partial<SupabaseTeamMember>): Promise<SupabaseTeamMember> {
    const { data, error } = await this.client
      .from('team_members')
      .update({
        ...updates,
        updated_at: new Date().toISOString()
      })
      .eq('id', id)
      .select()
      .single();

    if (error) {
      throw error;
    }

    return data;
  }

  async deleteTeamMember(id: string): Promise<void> {
    const { error } = await this.client
      .from('team_members')
      .delete()
      .eq('id', id);

    if (error) {
      throw error;
    }
  }

  async listTeamMembers(): Promise<SupabaseTeamMember[]> {
    const { data, error } = await this.client
      .from('team_members')
      .select('*')
      .order('last_name', { ascending: true });

    if (error) {
      throw error;
    }

    return data || [];
  }

  // Contact Message operations

  async createContactMessage(message: Omit<SupabaseContactMessage, 'id' | 'created_at' | 'updated_at'>): Promise<SupabaseContactMessage> {
    const { data, error } = await this.client
      .from('contact_messages')
      .insert(message)
      .select()
      .single();

    if (error) {
      throw error;
    }

    return data;
  }

  async listContactMessages(filters?: { status?: string; practiceAreaId?: string }): Promise<SupabaseContactMessage[]> {
    let query = this.client.from('contact_messages').select('*');

    if (filters?.status) {
      query = query.eq('status', filters.status);
    }

    if (filters?.practiceAreaId) {
      query = query.eq('practice_area_id', filters.practiceAreaId);
    }

    const { data, error } = await query.order('created_at', { ascending: false });

    if (error) {
      throw error;
    }

    return data || [];
  }

  // Appointment operations

  async createAppointment(appointment: Omit<SupabaseAppointment, 'id' | 'created_at' | 'updated_at'>): Promise<SupabaseAppointment> {
    const { data, error } = await this.client
      .from('appointments')
      .insert(appointment)
      .select()
      .single();

    if (error) {
      throw error;
    }

    return data;
  }

  async listAppointments(filters?: { status?: string; practiceAreaId?: string }): Promise<SupabaseAppointment[]> {
    let query = this.client.from('appointments').select('*');

    if (filters?.status) {
      query = query.eq('status', filters.status);
    }

    if (filters?.practiceAreaId) {
      query = query.eq('practice_area_id', filters.practiceAreaId);
    }

    const { data, error } = await query.order('preferred_date', { ascending: true });

    if (error) {
      throw error;
    }

    return data || [];
  }

  // Job Posting operations

  async getJobPosting(id: string): Promise<any | null> {
    const { data, error } = await this.client
      .from('job_postings')
      .select('*')
      .eq('id', id)
      .single();

    if (error) {
      if (error.code === 'PGRST116') {
        return null;
      }
      throw error;
    }

    return data;
  }

  async getJobPostingByHygraphId(hygraphId: string): Promise<any | null> {
    const { data, error } = await this.client
      .from('job_postings')
      .select('*')
      .eq('hygraph_id', hygraphId)
      .single();

    if (error) {
      if (error.code === 'PGRST116') {
        return null;
      }
      throw error;
    }

    return data;
  }

  async createJobPosting(jobPosting: {
    hygraphId: string;
    title: string;
    location: string;
    employmentType: string;
    status: string;
    practiceAreaId?: string | null;
  }): Promise<any> {
    const { data, error } = await this.client
      .from('job_postings')
      .insert({
        hygraph_id: jobPosting.hygraphId,
        title: jobPosting.title,
        location: jobPosting.location,
        employment_type: jobPosting.employmentType,
        status: jobPosting.status,
        practice_area_id: jobPosting.practiceAreaId
      })
      .select()
      .single();

    if (error) {
      throw error;
    }

    return data;
  }

  async updateJobPosting(id: string, updates: any): Promise<any> {
    const { data, error } = await this.client
      .from('job_postings')
      .update({
        ...updates,
        updated_at: new Date().toISOString()
      })
      .eq('id', id)
      .select()
      .single();

    if (error) {
      throw error;
    }

    return data;
  }

  async deleteJobPosting(id: string): Promise<void> {
    const { error } = await this.client
      .from('job_postings')
      .delete()
      .eq('id', id);

    if (error) {
      throw error;
    }
  }

  async listJobPostings(): Promise<any[]> {
    const { data, error } = await this.client
      .from('job_postings')
      .select('*')
      .order('created_at', { ascending: false });

    if (error) {
      throw error;
    }

    return data || [];
  }

  // Job Application operations

  async getJobApplication(id: string): Promise<SupabaseJobApplication | null> {
    const { data, error } = await this.client
      .from('job_applications')
      .select('*')
      .eq('id', id)
      .single();

    if (error) {
      if (error.code === 'PGRST116') {
        return null;
      }
      throw error;
    }

    return data;
  }

  async createJobApplication(application: Omit<SupabaseJobApplication, 'id' | 'created_at' | 'updated_at'>): Promise<SupabaseJobApplication> {
    const { data, error } = await this.client
      .from('job_applications')
      .insert(application)
      .select()
      .single();

    if (error) {
      throw error;
    }

    return data;
  }

  async updateJobApplication(id: string, updates: Partial<SupabaseJobApplication>): Promise<SupabaseJobApplication> {
    const { data, error } = await this.client
      .from('job_applications')
      .update({
        ...updates,
        updated_at: new Date().toISOString()
      })
      .eq('id', id)
      .select()
      .single();

    if (error) {
      throw error;
    }

    return data;
  }

  async listJobApplications(jobPostingHygraphId?: string): Promise<SupabaseJobApplication[]> {
    let query = this.client.from('job_applications').select('*');

    if (jobPostingHygraphId) {
      query = query.eq('job_posting_hygraph_id', jobPostingHygraphId);
    }

    const { data, error } = await query.order('created_at', { ascending: false });

    if (error) {
      throw error;
    }

    return data || [];
  }

  /**
   * Execute a transaction using PostgreSQL connection
   */
  async transaction<T>(callback: (client: PoolClient) => Promise<T>): Promise<T> {
    return databaseManager.transaction(callback);
  }

  /**
   * Execute raw SQL query
   */
  async query<T = any>(sql: string, params?: any[]): Promise<T[]> {
    return databaseManager.query<T>(sql, params);
  }

  // Insights Analytics operations

  async getInsightAnalytics(insightHygraphId: string): Promise<any | null> {
    const { data, error } = await this.client
      .from('insights_analytics')
      .select('*')
      .eq('insight_hygraph_id', insightHygraphId)
      .single();

    if (error) {
      if (error.code === 'PGRST116') {
        return null;
      }
      throw error;
    }

    return data;
  }

  async createInsightAnalytics(insightHygraphId: string): Promise<any> {
    const { data, error } = await this.client
      .from('insights_analytics')
      .insert({
        insight_hygraph_id: insightHygraphId,
        view_count: 0,
        unique_views: 0
      })
      .select()
      .single();

    if (error) {
      throw error;
    }

    return data;
  }

  async updateInsightAnalytics(insightHygraphId: string, updates: any): Promise<any> {
    const { data, error } = await this.client
      .from('insights_analytics')
      .update({
        ...updates,
        updated_at: new Date().toISOString()
      })
      .eq('insight_hygraph_id', insightHygraphId)
      .select()
      .single();

    if (error) {
      throw error;
    }

    return data;
  }

  // Resource Analytics operations

  async getResourceAnalytics(resourceHygraphId: string): Promise<any | null> {
    const { data, error } = await this.client
      .from('resource_analytics')
      .select('*')
      .eq('resource_hygraph_id', resourceHygraphId)
      .single();

    if (error) {
      if (error.code === 'PGRST116') {
        return null;
      }
      throw error;
    }

    return data;
  }

  async createResourceAnalytics(resourceHygraphId: string): Promise<any> {
    const { data, error } = await this.client
      .from('resource_analytics')
      .insert({
        resource_hygraph_id: resourceHygraphId,
        total_downloads: 0,
        unique_downloaders: 0
      })
      .select()
      .single();

    if (error) {
      throw error;
    }

    return data;
  }

  async updateResourceAnalytics(resourceHygraphId: string, updates: any): Promise<any> {
    const { data, error } = await this.client
      .from('resource_analytics')
      .update({
        ...updates,
        updated_at: new Date().toISOString()
      })
      .eq('resource_hygraph_id', resourceHygraphId)
      .select()
      .single();

    if (error) {
      throw error;
    }

    return data;
  }

  /**
   * Health check
   */
  async healthCheck(): Promise<boolean> {
    try {
      const { error } = await this.client
        .from('sync_metadata')
        .select('count')
        .limit(1);

      return !error;
    } catch (error) {
      logger.error('Supabase health check failed:', error);
      return false;
    }
  }

  /**
   * Validate reference integrity
   */
  async validateReferenceIntegrity(entityType: EntityType): Promise<{
    valid: boolean;
    orphanedRecords: string[];
    missingMappings: string[];
  }> {
    const result = {
      valid: true,
      orphanedRecords: [] as string[],
      missingMappings: [] as string[]
    };

    try {
      const metadata = await this.listSyncMetadata(entityType);

      for (const meta of metadata) {
        // Check if Supabase record exists
        if (meta.supabase_id) {
          let exists = false;

          switch (entityType) {
            case EntityType.PRACTICE_AREA:
              exists = !!(await this.getPracticeArea(meta.supabase_id));
              break;
            case EntityType.TEAM_MEMBER:
              exists = !!(await this.getTeamMember(meta.supabase_id));
              break;
          }

          if (!exists) {
            result.orphanedRecords.push(meta.hygraph_id);
            result.valid = false;
          }
        } else {
          result.missingMappings.push(meta.hygraph_id);
          result.valid = false;
        }
      }
    } catch (error) {
      logger.error('Error validating reference integrity:', error);
      result.valid = false;
    }

    return result;
  }
}

// Export singleton instance
export const supabaseClient = new SupabaseClient();
