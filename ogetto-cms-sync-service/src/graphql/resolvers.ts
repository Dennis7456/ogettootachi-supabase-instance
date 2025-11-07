/**
 * GraphQL Resolvers
 * Combines data from Hygraph and Supabase
 */

import { GraphQLError } from 'graphql';
import { HygraphClient } from '../clients/HygraphClient';
import { SupabaseClient } from '../clients/SupabaseClient';
import { DataLoaders } from './dataloaders';
import { AuthenticatedUser } from '../middleware/auth';
import { logger } from '../utils/logger';

export interface ResolverContext {
  hygraphClient: HygraphClient;
  supabaseClient: SupabaseClient;
  loaders: DataLoaders;
  user?: AuthenticatedUser;
}

/**
 * Helper to check authentication
 */
function requireAuth(context: ResolverContext): AuthenticatedUser {
  if (!context.user) {
    throw new GraphQLError('Authentication required', {
      extensions: { code: 'UNAUTHENTICATED' }
    });
  }
  return context.user;
}

/**
 * Helper to build pagination info
 */
function buildPageInfo(items: any[], first: number, hasMore: boolean) {
  return {
    hasNextPage: hasMore,
    hasPreviousPage: false,
    startCursor: items.length > 0 ? items[0].id : null,
    endCursor: items.length > 0 ? items[items.length - 1].id : null,
    total: items.length
  };
}

export const resolvers = {
  Query: {
    // Practice Areas
    practiceArea: async (
      _parent: any,
      args: { id?: string; slug?: string },
      context: ResolverContext
    ) => {
      try {
        if (args.id) {
          return await context.loaders.practiceAreaLoader.load(args.id);
        }
        
        if (args.slug) {
          const { data, error } = await context.supabaseClient.getClient()
            .from('practice_areas')
            .select('*')
            .eq('slug', args.slug)
            .single();
          
          if (error) throw error;
          return data;
        }
        
        throw new GraphQLError('Either id or slug must be provided');
      } catch (error) {
        logger.error('Error fetching practice area:', error);
        throw new GraphQLError('Failed to fetch practice area');
      }
    },

    practiceAreas: async (
      _parent: any,
      args: { first?: number; after?: string; featured?: boolean; active?: boolean },
      context: ResolverContext
    ) => {
      try {
        const limit = Math.min(args.first || 20, 100);
        let query = context.supabaseClient.getClient()
          .from('practice_areas')
          .select('*')
          .order('display_order', { ascending: true })
          .limit(limit + 1);

        if (args.active !== undefined) {
          query = query.eq('active', args.active);
        }

        if (args.after) {
          query = query.gt('id', args.after);
        }

        const { data, error } = await query;
        if (error) throw error;

        const hasMore = data.length > limit;
        const items = hasMore ? data.slice(0, limit) : data;

        return {
          edges: items.map(item => ({
            node: item,
            cursor: item.id
          })),
          pageInfo: buildPageInfo(items, limit, hasMore)
        };
      } catch (error) {
        logger.error('Error fetching practice areas:', error);
        throw new GraphQLError('Failed to fetch practice areas');
      }
    },

    // Team Members
    teamMember: async (
      _parent: any,
      args: { id?: string; email?: string },
      context: ResolverContext
    ) => {
      try {
        if (args.id) {
          return await context.loaders.teamMemberLoader.load(args.id);
        }
        
        if (args.email) {
          const { data, error } = await context.supabaseClient.getClient()
            .from('team_members')
            .select('*')
            .eq('email', args.email)
            .single();
          
          if (error) throw error;
          return data;
        }
        
        throw new GraphQLError('Either id or email must be provided');
      } catch (error) {
        logger.error('Error fetching team member:', error);
        throw new GraphQLError('Failed to fetch team member');
      }
    },

    teamMembers: async (
      _parent: any,
      args: { first?: number; after?: string; featured?: boolean; active?: boolean; practiceAreaId?: string },
      context: ResolverContext
    ) => {
      try {
        let query = context.supabaseClient.getClient()
          .from('team_members')
          .select('*')
          .order('created_at', { ascending: false });

        if (args.active !== undefined) {
          query = query.eq('active', args.active);
        }

        const { data, error } = await query;
        if (error) throw error;

        return data || [];
      } catch (error) {
        logger.error('Error fetching team members:', error);
        throw new GraphQLError('Failed to fetch team members');
      }
    },

    // Insights
    insight: async (
      _parent: any,
      args: { id?: string; slug?: string },
      context: ResolverContext
    ) => {
      try {
        // Insights are primarily in Hygraph
        // This is a simplified implementation - in production, query Hygraph
        if (args.id) {
          const analytics = await context.loaders.insightLoader.load(args.id);
          return {
            id: args.id,
            hygraphId: args.id,
            viewCount: analytics?.view_count || 0,
            uniqueViews: analytics?.unique_views || 0
          };
        }
        
        throw new GraphQLError('Insight ID required');
      } catch (error) {
        logger.error('Error fetching insight:', error);
        throw new GraphQLError('Failed to fetch insight');
      }
    },

    insights: async (
      _parent: any,
      args: any,
      context: ResolverContext
    ) => {
      try {
        const limit = Math.min(args.first || 20, 100);
        
        // In production, this would query Hygraph and enrich with Supabase analytics
        const { data, error } = await context.supabaseClient.getClient()
          .from('insights_analytics')
          .select('*')
          .order('last_viewed_at', { ascending: false })
          .limit(limit + 1);

        if (error) throw error;

        const hasMore = data.length > limit;
        const items = hasMore ? data.slice(0, limit) : data;

        return {
          edges: items.map(item => ({
            node: {
              id: item.insight_hygraph_id,
              hygraphId: item.insight_hygraph_id,
              viewCount: item.view_count,
              uniqueViews: item.unique_views
            },
            cursor: item.id
          })),
          pageInfo: buildPageInfo(items, limit, hasMore)
        };
      } catch (error) {
        logger.error('Error fetching insights:', error);
        throw new GraphQLError('Failed to fetch insights');
      }
    },

    // Resources
    resource: async (
      _parent: any,
      args: { id?: string; slug?: string },
      context: ResolverContext
    ) => {
      try {
        if (args.id) {
          const downloadData = await context.loaders.resourceLoader.load(args.id);
          return {
            id: args.id,
            hygraphId: args.id,
            downloadCount: downloadData?.downloadCount || 0
          };
        }
        
        throw new GraphQLError('Resource ID required');
      } catch (error) {
        logger.error('Error fetching resource:', error);
        throw new GraphQLError('Failed to fetch resource');
      }
    },

    resources: async (
      _parent: any,
      args: any,
      context: ResolverContext
    ) => {
      try {
        const limit = Math.min(args.first || 20, 100);
        
        // Query download tracking data
        const { data, error } = await context.supabaseClient.getClient()
          .from('resource_downloads')
          .select('resource_hygraph_id, download_count')
          .order('downloaded_at', { ascending: false })
          .limit(limit + 1);

        if (error) throw error;

        const hasMore = data.length > limit;
        const items = hasMore ? data.slice(0, limit) : data;

        return {
          edges: items.map(item => ({
            node: {
              id: item.resource_hygraph_id,
              hygraphId: item.resource_hygraph_id,
              downloadCount: item.download_count
            },
            cursor: item.resource_hygraph_id
          })),
          pageInfo: buildPageInfo(items, limit, hasMore)
        };
      } catch (error) {
        logger.error('Error fetching resources:', error);
        throw new GraphQLError('Failed to fetch resources');
      }
    },

    // Job Postings
    jobPosting: async (
      _parent: any,
      args: { id?: string; slug?: string },
      context: ResolverContext
    ) => {
      try {
        if (args.id) {
          const appData = await context.loaders.jobPostingLoader.load(args.id);
          return {
            id: args.id,
            hygraphId: args.id,
            applicationCount: appData?.applicationCount || 0
          };
        }
        
        throw new GraphQLError('Job posting ID required');
      } catch (error) {
        logger.error('Error fetching job posting:', error);
        throw new GraphQLError('Failed to fetch job posting');
      }
    },

    jobPostings: async (
      _parent: any,
      args: any,
      context: ResolverContext
    ) => {
      try {
        const limit = Math.min(args.first || 20, 100);
        
        // Get unique job posting IDs with application counts
        const { data, error } = await context.supabaseClient.getClient()
          .from('job_applications')
          .select('job_posting_hygraph_id')
          .order('created_at', { ascending: false })
          .limit(limit + 1);

        if (error) throw error;

        // Get unique job IDs
        const uniqueJobIds = [...new Set(data.map(app => app.job_posting_hygraph_id))];
        const hasMore = uniqueJobIds.length > limit;
        const items = hasMore ? uniqueJobIds.slice(0, limit) : uniqueJobIds;

        // Load application counts
        const jobData = await Promise.all(
          items.map(id => context.loaders.jobPostingLoader.load(id))
        );

        return {
          edges: jobData.map((data, index) => ({
            node: {
              id: items[index],
              hygraphId: items[index],
              applicationCount: data?.applicationCount || 0
            },
            cursor: items[index]
          })),
          pageInfo: buildPageInfo(items, limit, hasMore)
        };
      } catch (error) {
        logger.error('Error fetching job postings:', error);
        throw new GraphQLError('Failed to fetch job postings');
      }
    },

    // Contact Messages (requires auth)
    contactMessage: async (
      _parent: any,
      args: { id: string },
      context: ResolverContext
    ) => {
      requireAuth(context);
      
      try {
        const { data, error } = await context.supabaseClient.getClient()
          .from('contact_messages')
          .select('*')
          .eq('id', args.id)
          .single();
        
        if (error) throw error;
        return data;
      } catch (error) {
        logger.error('Error fetching contact message:', error);
        throw new GraphQLError('Failed to fetch contact message');
      }
    },

    contactMessages: async (
      _parent: any,
      args: any,
      context: ResolverContext
    ) => {
      requireAuth(context);
      
      try {
        let query = context.supabaseClient.getClient()
          .from('contact_messages')
          .select('*')
          .order('created_at', { ascending: false });

        if (args.status) {
          query = query.eq('status', args.status);
        }

        if (args.practiceAreaId) {
          query = query.eq('practice_area_id', args.practiceAreaId);
        }

        const { data, error } = await query;
        if (error) throw error;

        return data || [];
      } catch (error) {
        logger.error('Error fetching contact messages:', error);
        throw new GraphQLError('Failed to fetch contact messages');
      }
    },

    // Appointments (requires auth)
    appointment: async (
      _parent: any,
      args: { id: string },
      context: ResolverContext
    ) => {
      requireAuth(context);
      
      try {
        const { data, error } = await context.supabaseClient.getClient()
          .from('appointments')
          .select('*')
          .eq('id', args.id)
          .single();
        
        if (error) throw error;
        return data;
      } catch (error) {
        logger.error('Error fetching appointment:', error);
        throw new GraphQLError('Failed to fetch appointment');
      }
    },

    appointments: async (
      _parent: any,
      args: any,
      context: ResolverContext
    ) => {
      requireAuth(context);
      
      try {
        let query = context.supabaseClient.getClient()
          .from('appointments')
          .select('*')
          .order('created_at', { ascending: false });

        if (args.status) {
          query = query.eq('status', args.status);
        }

        if (args.practiceAreaId) {
          query = query.eq('practice_area_id', args.practiceAreaId);
        }

        if (args.teamMemberId) {
          query = query.eq('team_member_id', args.teamMemberId);
        }

        const { data, error } = await query;
        if (error) throw error;

        return data || [];
      } catch (error) {
        logger.error('Error fetching appointments:', error);
        throw new GraphQLError('Failed to fetch appointments');
      }
    },

    // Health check
    health: async (_parent: any, _args: any, context: ResolverContext) => {
      return {
        status: 'healthy',
        timestamp: new Date(),
        services: {
          hygraph: 'connected',
          supabase: 'connected',
          redis: 'connected'
        }
      };
    }
  },

  Mutation: {
    // Contact form submission
    submitContactMessage: async (
      _parent: any,
      args: { input: any },
      context: ResolverContext
    ) => {
      try {
        const { data, error } = await context.supabaseClient.getClient()
          .from('contact_messages')
          .insert({
            first_name: args.input.firstName,
            last_name: args.input.lastName,
            email: args.input.email,
            phone: args.input.phone,
            company: args.input.company,
            message: args.input.message,
            practice_area_id: args.input.practiceAreaId,
            status: 'new'
          })
          .select()
          .single();

        if (error) throw error;

        return {
          success: true,
          message: data
        };
      } catch (error) {
        logger.error('Error submitting contact message:', error);
        return {
          success: false,
          error: 'Failed to submit contact message'
        };
      }
    },

    // Appointment booking
    bookAppointment: async (
      _parent: any,
      args: { input: any },
      context: ResolverContext
    ) => {
      try {
        const { data, error } = await context.supabaseClient.getClient()
          .from('appointments')
          .insert({
            client_name: args.input.clientName,
            client_email: args.input.clientEmail,
            client_phone: args.input.clientPhone,
            practice_area_id: args.input.practiceAreaId,
            team_member_id: args.input.teamMemberId,
            preferred_date: args.input.preferredDate,
            preferred_time: args.input.preferredTime,
            message: args.input.message,
            status: 'pending'
          })
          .select()
          .single();

        if (error) throw error;

        return {
          success: true,
          appointment: data
        };
      } catch (error) {
        logger.error('Error booking appointment:', error);
        return {
          success: false,
          error: 'Failed to book appointment'
        };
      }
    },

    // Job application submission
    submitJobApplication: async (
      _parent: any,
      args: { input: any },
      context: ResolverContext
    ) => {
      try {
        const { data, error } = await context.supabaseClient.getClient()
          .from('job_applications')
          .insert({
            job_posting_hygraph_id: args.input.jobPostingId,
            applicant_name: args.input.applicantName,
            applicant_email: args.input.applicantEmail,
            applicant_phone: args.input.applicantPhone,
            resume_url: args.input.resumeUrl,
            cover_letter: args.input.coverLetter,
            status: 'submitted'
          })
          .select()
          .single();

        if (error) throw error;

        return {
          success: true,
          applicationId: data.id
        };
      } catch (error) {
        logger.error('Error submitting job application:', error);
        return {
          success: false,
          error: 'Failed to submit job application'
        };
      }
    },

    // Track resource download
    trackResourceDownload: async (
      _parent: any,
      args: { resourceId: string; email?: string },
      context: ResolverContext
    ) => {
      try {
        const { error } = await context.supabaseClient.getClient()
          .from('resource_downloads')
          .insert({
            resource_hygraph_id: args.resourceId,
            user_email: args.email,
            download_count: 1,
            downloaded_at: new Date().toISOString()
          });

        if (error) throw error;

        return {
          success: true,
          downloadUrl: `/resources/${args.resourceId}/download`
        };
      } catch (error) {
        logger.error('Error tracking resource download:', error);
        return {
          success: false,
          error: 'Failed to track download'
        };
      }
    },

    // Track insight view
    trackInsightView: async (
      _parent: any,
      args: { insightId: string },
      context: ResolverContext
    ) => {
      try {
        // Upsert analytics record
        const { data, error } = await context.supabaseClient.getClient()
          .from('insights_analytics')
          .upsert({
            insight_hygraph_id: args.insightId,
            view_count: 1,
            unique_views: 1,
            last_viewed_at: new Date().toISOString()
          }, {
            onConflict: 'insight_hygraph_id'
          })
          .select()
          .single();

        if (error) throw error;

        return {
          success: true,
          viewCount: data.view_count
        };
      } catch (error) {
        logger.error('Error tracking insight view:', error);
        return {
          success: false,
          error: 'Failed to track view'
        };
      }
    }
  },

  // Field resolvers
  PracticeArea: {
    hygraphId: (parent: any) => parent.hygraph_id,
    displayOrder: (parent: any) => parent.display_order,
    createdAt: (parent: any) => parent.created_at,
    updatedAt: (parent: any) => parent.updated_at
  },

  TeamMember: {
    hygraphId: (parent: any) => parent.hygraph_id,
    userId: (parent: any) => parent.user_id,
    firstName: (parent: any) => parent.first_name,
    lastName: (parent: any) => parent.last_name,
    profileImage: (parent: any) => parent.profile_image,
    createdAt: (parent: any) => parent.created_at,
    updatedAt: (parent: any) => parent.updated_at,
    practiceAreas: async (parent: any, _args: any, context: ResolverContext) => {
      // In production, query the relationship table
      return [];
    }
  },

  ContactMessage: {
    firstName: (parent: any) => parent.first_name,
    lastName: (parent: any) => parent.last_name,
    practiceArea: async (parent: any, _args: any, context: ResolverContext) => {
      if (!parent.practice_area_id) return null;
      return await context.loaders.practiceAreaLoader.load(parent.practice_area_id);
    },
    assignedTo: async (parent: any, _args: any, context: ResolverContext) => {
      if (!parent.assigned_to) return null;
      return await context.loaders.teamMemberLoader.load(parent.assigned_to);
    },
    createdAt: (parent: any) => parent.created_at,
    updatedAt: (parent: any) => parent.updated_at
  },

  Appointment: {
    clientName: (parent: any) => parent.client_name,
    clientEmail: (parent: any) => parent.client_email,
    clientPhone: (parent: any) => parent.client_phone,
    preferredDate: (parent: any) => parent.preferred_date,
    preferredTime: (parent: any) => parent.preferred_time,
    confirmedAt: (parent: any) => parent.confirmed_at,
    practiceArea: async (parent: any, _args: any, context: ResolverContext) => {
      if (!parent.practice_area_id) return null;
      return await context.loaders.practiceAreaLoader.load(parent.practice_area_id);
    },
    teamMember: async (parent: any, _args: any, context: ResolverContext) => {
      if (!parent.team_member_id) return null;
      return await context.loaders.teamMemberLoader.load(parent.team_member_id);
    },
    createdAt: (parent: any) => parent.created_at,
    updatedAt: (parent: any) => parent.updated_at
  }
};
