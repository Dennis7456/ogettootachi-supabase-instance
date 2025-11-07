/**
 * DataLoader implementations for batching and caching
 */

import DataLoader from 'dataloader';
import { HygraphClient } from '../clients/HygraphClient';
import { SupabaseClient } from '../clients/SupabaseClient';
import { logger } from '../utils/logger';

export interface DataLoaders {
  practiceAreaLoader: DataLoader<string, any>;
  teamMemberLoader: DataLoader<string, any>;
  insightLoader: DataLoader<string, any>;
  resourceLoader: DataLoader<string, any>;
  jobPostingLoader: DataLoader<string, any>;
  practiceAreaByHygraphIdLoader: DataLoader<string, any>;
  teamMemberByHygraphIdLoader: DataLoader<string, any>;
}

/**
 * Create DataLoader instances for efficient data fetching
 */
export function createDataLoaders(
  hygraphClient: HygraphClient,
  supabaseClient: SupabaseClient
): DataLoaders {
  
  // Practice Area Loader (by Supabase ID)
  const practiceAreaLoader = new DataLoader<string, any>(
    async (ids: readonly string[]) => {
      try {
        const { data, error } = await supabaseClient.getClient()
          .from('practice_areas')
          .select('*')
          .in('id', ids as string[]);

        if (error) throw error;

        // Create a map for O(1) lookup
        const practiceAreaMap = new Map(
          data?.map(pa => [pa.id, pa]) || []
        );

        // Return in the same order as requested
        return ids.map(id => practiceAreaMap.get(id) || null);
      } catch (error) {
        logger.error('Error loading practice areas:', error);
        return ids.map(() => null);
      }
    },
    {
      cache: true,
      maxBatchSize: 100
    }
  );

  // Practice Area Loader (by Hygraph ID)
  const practiceAreaByHygraphIdLoader = new DataLoader<string, any>(
    async (hygraphIds: readonly string[]) => {
      try {
        const { data, error } = await supabaseClient.getClient()
          .from('practice_areas')
          .select('*')
          .in('hygraph_id', hygraphIds as string[]);

        if (error) throw error;

        const practiceAreaMap = new Map(
          data?.map(pa => [pa.hygraph_id, pa]) || []
        );

        return hygraphIds.map(id => practiceAreaMap.get(id) || null);
      } catch (error) {
        logger.error('Error loading practice areas by Hygraph ID:', error);
        return hygraphIds.map(() => null);
      }
    },
    {
      cache: true,
      maxBatchSize: 100
    }
  );

  // Team Member Loader (by Supabase ID)
  const teamMemberLoader = new DataLoader<string, any>(
    async (ids: readonly string[]) => {
      try {
        const { data, error } = await supabaseClient.getClient()
          .from('team_members')
          .select('*')
          .in('id', ids as string[]);

        if (error) throw error;

        const teamMemberMap = new Map(
          data?.map(tm => [tm.id, tm]) || []
        );

        return ids.map(id => teamMemberMap.get(id) || null);
      } catch (error) {
        logger.error('Error loading team members:', error);
        return ids.map(() => null);
      }
    },
    {
      cache: true,
      maxBatchSize: 100
    }
  );

  // Team Member Loader (by Hygraph ID)
  const teamMemberByHygraphIdLoader = new DataLoader<string, any>(
    async (hygraphIds: readonly string[]) => {
      try {
        const { data, error } = await supabaseClient.getClient()
          .from('team_members')
          .select('*')
          .in('hygraph_id', hygraphIds as string[]);

        if (error) throw error;

        const teamMemberMap = new Map(
          data?.map(tm => [tm.hygraph_id, tm]) || []
        );

        return hygraphIds.map(id => teamMemberMap.get(id) || null);
      } catch (error) {
        logger.error('Error loading team members by Hygraph ID:', error);
        return hygraphIds.map(() => null);
      }
    },
    {
      cache: true,
      maxBatchSize: 100
    }
  );

  // Insight Loader (by Hygraph ID from analytics table)
  const insightLoader = new DataLoader<string, any>(
    async (hygraphIds: readonly string[]) => {
      try {
        const { data, error } = await supabaseClient.getClient()
          .from('insights_analytics')
          .select('*')
          .in('insight_hygraph_id', hygraphIds as string[]);

        if (error) throw error;

        const insightMap = new Map(
          data?.map(insight => [insight.insight_hygraph_id, insight]) || []
        );

        return hygraphIds.map(id => insightMap.get(id) || null);
      } catch (error) {
        logger.error('Error loading insights:', error);
        return hygraphIds.map(() => null);
      }
    },
    {
      cache: true,
      maxBatchSize: 100
    }
  );

  // Resource Loader (by Hygraph ID)
  const resourceLoader = new DataLoader<string, any>(
    async (hygraphIds: readonly string[]) => {
      try {
        // Resources are primarily in Hygraph, but we track downloads in Supabase
        const { data, error } = await supabaseClient.getClient()
          .from('resource_downloads')
          .select('resource_hygraph_id, download_count')
          .in('resource_hygraph_id', hygraphIds as string[]);

        if (error) throw error;

        // Aggregate download counts
        const downloadMap = new Map<string, number>();
        data?.forEach(record => {
          const current = downloadMap.get(record.resource_hygraph_id) || 0;
          downloadMap.set(record.resource_hygraph_id, current + record.download_count);
        });

        return hygraphIds.map(id => ({
          hygraphId: id,
          downloadCount: downloadMap.get(id) || 0
        }));
      } catch (error) {
        logger.error('Error loading resources:', error);
        return hygraphIds.map(() => null);
      }
    },
    {
      cache: true,
      maxBatchSize: 100
    }
  );

  // Job Posting Loader (by Hygraph ID)
  const jobPostingLoader = new DataLoader<string, any>(
    async (hygraphIds: readonly string[]) => {
      try {
        // Count applications for each job posting
        const { data, error } = await supabaseClient.getClient()
          .from('job_applications')
          .select('job_posting_hygraph_id')
          .in('job_posting_hygraph_id', hygraphIds as string[]);

        if (error) throw error;

        // Count applications per job
        const applicationCounts = new Map<string, number>();
        data?.forEach(app => {
          const current = applicationCounts.get(app.job_posting_hygraph_id) || 0;
          applicationCounts.set(app.job_posting_hygraph_id, current + 1);
        });

        return hygraphIds.map(id => ({
          hygraphId: id,
          applicationCount: applicationCounts.get(id) || 0
        }));
      } catch (error) {
        logger.error('Error loading job postings:', error);
        return hygraphIds.map(() => null);
      }
    },
    {
      cache: true,
      maxBatchSize: 100
    }
  );

  return {
    practiceAreaLoader,
    teamMemberLoader,
    insightLoader,
    resourceLoader,
    jobPostingLoader,
    practiceAreaByHygraphIdLoader,
    teamMemberByHygraphIdLoader
  };
}

/**
 * Clear all DataLoader caches
 */
export function clearDataLoaderCaches(loaders: DataLoaders): void {
  loaders.practiceAreaLoader.clearAll();
  loaders.teamMemberLoader.clearAll();
  loaders.insightLoader.clearAll();
  loaders.resourceLoader.clearAll();
  loaders.jobPostingLoader.clearAll();
  loaders.practiceAreaByHygraphIdLoader.clearAll();
  loaders.teamMemberByHygraphIdLoader.clearAll();
}
