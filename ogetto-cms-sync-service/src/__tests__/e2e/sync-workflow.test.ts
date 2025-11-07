import { describe, it, expect, beforeAll, afterAll, beforeEach } from 'vitest';
import { HygraphClient } from '../../clients/HygraphClient';
import { SupabaseClient } from '../../clients/SupabaseClient';
import { SyncService } from '../../services/SyncService';
import { logger } from '../../utils/logger';

/**
 * End-to-end tests for complete sync workflows
 * Tests the full synchronization process from Hygraph to Supabase and vice versa
 */
describe('Sync Workflow E2E Tests', () => {
  let hygraphClient: HygraphClient;
  let supabaseClient: SupabaseClient;
  let syncService: SyncService;
  let testPracticeAreaId: string;
  let testTeamMemberId: string;

  beforeAll(async () => {
    // Initialize clients
    hygraphClient = new HygraphClient();
    supabaseClient = new SupabaseClient();
    syncService = new SyncService(hygraphClient, supabaseClient);

    logger.info('E2E test suite initialized');
  });

  afterAll(async () => {
    // Cleanup test data
    if (testPracticeAreaId) {
      await cleanupPracticeArea(testPracticeAreaId);
    }
    if (testTeamMemberId) {
      await cleanupTeamMember(testTeamMemberId);
    }

    logger.info('E2E test suite cleanup completed');
  });

  beforeEach(() => {
    // Reset any test state
  });

  describe('Practice Area Sync Workflow', () => {
    it('should sync new practice area from Hygraph to Supabase', async () => {
      // Create practice area in Hygraph
      const practiceAreaData = {
        name: 'E2E Test Practice Area',
        slug: `e2e-test-${Date.now()}`,
        description: 'Test practice area for E2E testing',
        featured: false,
      };

      const hygraphResult = await hygraphClient.createPracticeArea(practiceAreaData);
      testPracticeAreaId = hygraphResult.id;

      expect(hygraphResult).toBeDefined();
      expect(hygraphResult.name).toBe(practiceAreaData.name);

      // Trigger sync
      await syncService.syncPracticeArea(testPracticeAreaId);

      // Verify in Supabase
      const { data: supabaseData, error } = await supabaseClient
        .from('practice_areas')
        .select('*')
        .eq('hygraph_id', testPracticeAreaId)
        .single();

      expect(error).toBeNull();
      expect(supabaseData).toBeDefined();
      expect(supabaseData?.name).toBe(practiceAreaData.name);
      expect(supabaseData?.slug).toBe(practiceAreaData.slug);

      // Verify sync metadata
      const { data: syncMetadata } = await supabaseClient
        .from('sync_metadata')
        .select('*')
        .eq('hygraph_id', testPracticeAreaId)
        .eq('entity_type', 'practice_area')
        .single();

      expect(syncMetadata).toBeDefined();
      expect(syncMetadata?.sync_status).toBe('synced');
    }, 30000);

    it('should sync practice area updates from Hygraph to Supabase', async () => {
      // Create initial practice area
      const initialData = {
        name: 'Initial Name',
        slug: `update-test-${Date.now()}`,
        description: 'Initial description',
      };

      const hygraphResult = await hygraphClient.createPracticeArea(initialData);
      testPracticeAreaId = hygraphResult.id;

      await syncService.syncPracticeArea(testPracticeAreaId);

      // Update in Hygraph
      const updatedData = {
        name: 'Updated Name',
        description: 'Updated description',
      };

      await hygraphClient.updatePracticeArea(testPracticeAreaId, updatedData);

      // Trigger sync
      await syncService.syncPracticeArea(testPracticeAreaId);

      // Verify update in Supabase
      const { data: supabaseData } = await supabaseClient
        .from('practice_areas')
        .select('*')
        .eq('hygraph_id', testPracticeAreaId)
        .single();

      expect(supabaseData?.name).toBe(updatedData.name);
    }, 30000);

    it('should handle practice area deletion with active appointments', async () => {
      // Create practice area
      const practiceAreaData = {
        name: 'Deletion Test',
        slug: `deletion-test-${Date.now()}`,
      };

      const hygraphResult = await hygraphClient.createPracticeArea(practiceAreaData);
      testPracticeAreaId = hygraphResult.id;

      await syncService.syncPracticeArea(testPracticeAreaId);

      // Create appointment linked to practice area
      const { data: practiceArea } = await supabaseClient
        .from('practice_areas')
        .select('id')
        .eq('hygraph_id', testPracticeAreaId)
        .single();

      await supabaseClient.from('appointments').insert({
        client_name: 'Test Client',
        client_email: 'test@example.com',
        practice_area_id: practiceArea?.id,
        preferred_date: new Date().toISOString().split('T')[0],
        preferred_time: '10:00:00',
        status: 'pending',
      });

      // Attempt to delete practice area
      const deleteResult = await syncService.deletePracticeArea(testPracticeAreaId);

      // Should fail due to active appointments
      expect(deleteResult.success).toBe(false);
      expect(deleteResult.error).toContain('active appointments');
    }, 30000);
  });

  describe('Team Member Sync Workflow', () => {
    it('should sync team member with email-based linking', async () => {
      const email = `e2e-test-${Date.now()}@example.com`;

      // Create user in Supabase auth
      const { data: authUser, error: authError } = await supabaseClient.auth.admin.createUser({
        email,
        password: 'test-password-123',
        email_confirm: true,
      });

      expect(authError).toBeNull();
      expect(authUser.user).toBeDefined();

      // Create team member in Hygraph
      const teamMemberData = {
        email,
        firstName: 'E2E',
        lastName: 'Test',
        title: 'Test Attorney',
        bio: 'Test bio',
      };

      const hygraphResult = await hygraphClient.createTeamMember(teamMemberData);
      testTeamMemberId = hygraphResult.id;

      // Trigger sync
      await syncService.syncTeamMember(testTeamMemberId);

      // Verify linking in Supabase
      const { data: teamMember } = await supabaseClient
        .from('team_members')
        .select('*')
        .eq('hygraph_id', testTeamMemberId)
        .single();

      expect(teamMember).toBeDefined();
      expect(teamMember?.email).toBe(email);
      expect(teamMember?.user_id).toBe(authUser.user?.id);
    }, 30000);

    it('should propagate email changes across systems', async () => {
      const initialEmail = `initial-${Date.now()}@example.com`;
      const newEmail = `updated-${Date.now()}@example.com`;

      // Create user and team member
      const { data: authUser } = await supabaseClient.auth.admin.createUser({
        email: initialEmail,
        password: 'test-password-123',
        email_confirm: true,
      });

      const hygraphResult = await hygraphClient.createTeamMember({
        email: initialEmail,
        firstName: 'Email',
        lastName: 'Test',
        title: 'Attorney',
      });

      testTeamMemberId = hygraphResult.id;
      await syncService.syncTeamMember(testTeamMemberId);

      // Update email in Supabase
      await supabaseClient.auth.admin.updateUserById(authUser.user!.id, {
        email: newEmail,
      });

      // Trigger sync
      await syncService.syncTeamMember(testTeamMemberId);

      // Verify email updated in Hygraph
      const updatedHygraphData = await hygraphClient.getTeamMember(testTeamMemberId);
      expect(updatedHygraphData.email).toBe(newEmail);
    }, 30000);
  });

  describe('Insight Content Sync Workflow', () => {
    it('should sync insight with practice area relationships', async () => {
      // Create practice area first
      const practiceArea = await hygraphClient.createPracticeArea({
        name: 'Insight Test Area',
        slug: `insight-area-${Date.now()}`,
      });

      testPracticeAreaId = practiceArea.id;
      await syncService.syncPracticeArea(testPracticeAreaId);

      // Create insight
      const insightData = {
        title: 'E2E Test Insight',
        slug: `e2e-insight-${Date.now()}`,
        content: 'Test content',
        practiceAreaIds: [testPracticeAreaId],
        status: 'PUBLISHED',
      };

      const insightResult = await hygraphClient.createInsight(insightData);

      // Trigger sync
      await syncService.syncInsight(insightResult.id);

      // Verify metadata in Supabase
      const { data: analytics } = await supabaseClient
        .from('insights_analytics')
        .select('*')
        .eq('insight_hygraph_id', insightResult.id)
        .single();

      expect(analytics).toBeDefined();
      expect(analytics?.view_count).toBe(0);
    }, 30000);
  });

  describe('Conflict Resolution Workflow', () => {
    it('should detect and resolve conflicts automatically', async () => {
      // Create practice area
      const practiceAreaData = {
        name: 'Conflict Test',
        slug: `conflict-test-${Date.now()}`,
      };

      const hygraphResult = await hygraphClient.createPracticeArea(practiceAreaData);
      testPracticeAreaId = hygraphResult.id;

      await syncService.syncPracticeArea(testPracticeAreaId);

      // Simulate concurrent updates
      const hygraphUpdate = hygraphClient.updatePracticeArea(testPracticeAreaId, {
        name: 'Hygraph Updated Name',
      });

      const { data: supabaseData } = await supabaseClient
        .from('practice_areas')
        .select('id')
        .eq('hygraph_id', testPracticeAreaId)
        .single();

      const supabaseUpdate = supabaseClient
        .from('practice_areas')
        .update({ name: 'Supabase Updated Name' })
        .eq('id', supabaseData?.id);

      await Promise.all([hygraphUpdate, supabaseUpdate]);

      // Trigger sync - should detect conflict
      const syncResult = await syncService.syncPracticeArea(testPracticeAreaId);

      expect(syncResult.hasConflict).toBe(true);

      // Verify conflict logged
      const { data: syncMetadata } = await supabaseClient
        .from('sync_metadata')
        .select('*')
        .eq('hygraph_id', testPracticeAreaId)
        .single();

      expect(syncMetadata?.sync_status).toBe('conflict');
      expect(syncMetadata?.conflict_data).toBeDefined();
    }, 30000);
  });

  // Helper functions
  async function cleanupPracticeArea(hygraphId: string): Promise<void> {
    try {
      // Delete from Hygraph
      await hygraphClient.deletePracticeArea(hygraphId);

      // Delete from Supabase
      const { data } = await supabaseClient
        .from('practice_areas')
        .select('id')
        .eq('hygraph_id', hygraphId)
        .single();

      if (data) {
        await supabaseClient.from('practice_areas').delete().eq('id', data.id);
      }

      // Delete sync metadata
      await supabaseClient.from('sync_metadata').delete().eq('hygraph_id', hygraphId);
    } catch (error) {
      logger.error('Cleanup failed for practice area', { hygraphId, error });
    }
  }

  async function cleanupTeamMember(hygraphId: string): Promise<void> {
    try {
      // Delete from Hygraph
      await hygraphClient.deleteTeamMember(hygraphId);

      // Delete from Supabase
      const { data } = await supabaseClient
        .from('team_members')
        .select('id, user_id')
        .eq('hygraph_id', hygraphId)
        .single();

      if (data) {
        await supabaseClient.from('team_members').delete().eq('id', data.id);

        // Delete auth user
        if (data.user_id) {
          await supabaseClient.auth.admin.deleteUser(data.user_id);
        }
      }

      // Delete sync metadata
      await supabaseClient.from('sync_metadata').delete().eq('hygraph_id', hygraphId);
    } catch (error) {
      logger.error('Cleanup failed for team member', { hygraphId, error });
    }
  }
});
