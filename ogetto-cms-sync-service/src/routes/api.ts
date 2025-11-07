/**
 * REST API Routes
 * Public endpoints for form submissions and appointments
 */

import { Router, Request, Response } from 'express';
import rateLimit from 'express-rate-limit';
import { SupabaseClient } from '../clients/SupabaseClient';
import { HygraphClient } from '../clients/HygraphClient';
import { logger } from '../utils/logger';
import {
  contactMessageSchema,
  appointmentSchema,
  jobApplicationSchema,
  resourceDownloadSchema,
  insightViewSchema,
  practiceAreaQuerySchema,
  teamMemberQuerySchema,
  insightQuerySchema,
  resourceQuerySchema,
  jobPostingQuerySchema,
  validateRequest
} from '../validation/schemas';

/**
 * Create rate limiter for form submissions
 */
const formSubmissionLimiter = rateLimit({
  windowMs: 15 * 60 * 1000, // 15 minutes
  max: 5, // limit each IP to 5 requests per windowMs
  message: 'Too many form submissions from this IP, please try again later.',
  standardHeaders: true,
  legacyHeaders: false
});

/**
 * Create rate limiter for general API requests
 */
const apiLimiter = rateLimit({
  windowMs: 15 * 60 * 1000, // 15 minutes
  max: 100, // limit each IP to 100 requests per windowMs
  message: 'Too many requests from this IP, please try again later.',
  standardHeaders: true,
  legacyHeaders: false
});

/**
 * Create REST API router
 */
export function createAPIRouter(
  hygraphClient: HygraphClient,
  supabaseClient: SupabaseClient
): Router {
  const router = Router();

  // Apply general rate limiting to all API routes
  router.use(apiLimiter);

  // ============================================
  // Public Content Endpoints (Read-only)
  // ============================================

  /**
   * GET /api/practice-areas
   * Get list of practice areas
   */
  router.get('/practice-areas', async (req: Request, res: Response) => {
    try {
      const validation = validateRequest(practiceAreaQuerySchema, req.query);
      
      if (!validation.success) {
        res.status(400).json({
          error: 'Validation failed',
          details: validation.errors
        });
        return;
      }

      const { page, limit, featured, active } = validation.data;
      const offset = (page - 1) * limit;

      let query = supabaseClient.getClient()
        .from('practice_areas')
        .select('*', { count: 'exact' })
        .order('display_order', { ascending: true })
        .range(offset, offset + limit - 1);

      if (active !== undefined) {
        query = query.eq('active', active);
      }

      const { data, error, count } = await query;

      if (error) throw error;

      res.json({
        data: data || [],
        pagination: {
          page,
          limit,
          total: count || 0,
          totalPages: Math.ceil((count || 0) / limit)
        }
      });
    } catch (error) {
      logger.error('Error fetching practice areas:', error);
      res.status(500).json({
        error: 'Failed to fetch practice areas'
      });
    }
  });

  /**
   * GET /api/practice-areas/:id
   * Get single practice area
   */
  router.get('/practice-areas/:id', async (req: Request, res: Response) => {
    try {
      const { data, error } = await supabaseClient.getClient()
        .from('practice_areas')
        .select('*')
        .eq('id', req.params.id)
        .single();

      if (error) throw error;

      if (!data) {
        res.status(404).json({ error: 'Practice area not found' });
        return;
      }

      res.json({ data });
    } catch (error) {
      logger.error('Error fetching practice area:', error);
      res.status(500).json({
        error: 'Failed to fetch practice area'
      });
    }
  });

  /**
   * GET /api/team-members
   * Get list of team members
   */
  router.get('/team-members', async (req: Request, res: Response) => {
    try {
      const validation = validateRequest(teamMemberQuerySchema, req.query);
      
      if (!validation.success) {
        res.status(400).json({
          error: 'Validation failed',
          details: validation.errors
        });
        return;
      }

      const { page, limit, active } = validation.data;
      const offset = (page - 1) * limit;

      let query = supabaseClient.getClient()
        .from('team_members')
        .select('*', { count: 'exact' })
        .order('created_at', { ascending: false })
        .range(offset, offset + limit - 1);

      if (active !== undefined) {
        query = query.eq('active', active);
      }

      const { data, error, count } = await query;

      if (error) throw error;

      res.json({
        data: data || [],
        pagination: {
          page,
          limit,
          total: count || 0,
          totalPages: Math.ceil((count || 0) / limit)
        }
      });
    } catch (error) {
      logger.error('Error fetching team members:', error);
      res.status(500).json({
        error: 'Failed to fetch team members'
      });
    }
  });

  /**
   * GET /api/team-members/:id
   * Get single team member
   */
  router.get('/team-members/:id', async (req: Request, res: Response) => {
    try {
      const { data, error } = await supabaseClient.getClient()
        .from('team_members')
        .select('*')
        .eq('id', req.params.id)
        .single();

      if (error) throw error;

      if (!data) {
        res.status(404).json({ error: 'Team member not found' });
        return;
      }

      res.json({ data });
    } catch (error) {
      logger.error('Error fetching team member:', error);
      res.status(500).json({
        error: 'Failed to fetch team member'
      });
    }
  });

  // ============================================
  // Form Submission Endpoints
  // ============================================

  /**
   * POST /api/contact
   * Submit contact message
   */
  router.post('/contact', formSubmissionLimiter, async (req: Request, res: Response) => {
    try {
      const validation = validateRequest(contactMessageSchema, req.body);
      
      if (!validation.success) {
        res.status(400).json({
          error: 'Validation failed',
          details: validation.errors
        });
        return;
      }

      const input = validation.data;

      // Verify practice area exists if provided
      if (input.practiceAreaId) {
        const { data: practiceArea } = await supabaseClient.getClient()
          .from('practice_areas')
          .select('id')
          .eq('id', input.practiceAreaId)
          .single();

        if (!practiceArea) {
          res.status(400).json({
            error: 'Invalid practice area ID'
          });
          return;
        }
      }

      // Insert contact message
      const { data, error } = await supabaseClient.getClient()
        .from('contact_messages')
        .insert({
          first_name: input.firstName,
          last_name: input.lastName,
          email: input.email,
          phone: input.phone,
          company: input.company,
          message: input.message,
          practice_area_id: input.practiceAreaId,
          status: 'new'
        })
        .select()
        .single();

      if (error) throw error;

      logger.info('Contact message submitted:', { id: data.id, email: input.email });

      res.status(201).json({
        success: true,
        message: 'Contact message submitted successfully',
        data: {
          id: data.id,
          status: data.status
        }
      });
    } catch (error) {
      logger.error('Error submitting contact message:', error);
      res.status(500).json({
        error: 'Failed to submit contact message'
      });
    }
  });

  /**
   * POST /api/appointments
   * Book an appointment
   */
  router.post('/appointments', formSubmissionLimiter, async (req: Request, res: Response) => {
    try {
      const validation = validateRequest(appointmentSchema, req.body);
      
      if (!validation.success) {
        res.status(400).json({
          error: 'Validation failed',
          details: validation.errors
        });
        return;
      }

      const input = validation.data;

      // Verify practice area exists if provided
      if (input.practiceAreaId) {
        const { data: practiceArea } = await supabaseClient.getClient()
          .from('practice_areas')
          .select('id')
          .eq('id', input.practiceAreaId)
          .single();

        if (!practiceArea) {
          res.status(400).json({
            error: 'Invalid practice area ID'
          });
          return;
        }
      }

      // Verify team member exists if provided
      if (input.teamMemberId) {
        const { data: teamMember } = await supabaseClient.getClient()
          .from('team_members')
          .select('id')
          .eq('id', input.teamMemberId)
          .single();

        if (!teamMember) {
          res.status(400).json({
            error: 'Invalid team member ID'
          });
          return;
        }
      }

      // Insert appointment
      const { data, error } = await supabaseClient.getClient()
        .from('appointments')
        .insert({
          client_name: input.clientName,
          client_email: input.clientEmail,
          client_phone: input.clientPhone,
          practice_area_id: input.practiceAreaId,
          team_member_id: input.teamMemberId,
          preferred_date: input.preferredDate,
          preferred_time: input.preferredTime,
          message: input.message,
          status: 'pending'
        })
        .select()
        .single();

      if (error) throw error;

      logger.info('Appointment booked:', { id: data.id, email: input.clientEmail });

      res.status(201).json({
        success: true,
        message: 'Appointment booked successfully',
        data: {
          id: data.id,
          status: data.status,
          preferredDate: data.preferred_date,
          preferredTime: data.preferred_time
        }
      });
    } catch (error) {
      logger.error('Error booking appointment:', error);
      res.status(500).json({
        error: 'Failed to book appointment'
      });
    }
  });

  /**
   * POST /api/job-applications
   * Submit job application
   */
  router.post('/job-applications', formSubmissionLimiter, async (req: Request, res: Response) => {
    try {
      const validation = validateRequest(jobApplicationSchema, req.body);
      
      if (!validation.success) {
        res.status(400).json({
          error: 'Validation failed',
          details: validation.errors
        });
        return;
      }

      const input = validation.data;

      // Insert job application
      const { data, error } = await supabaseClient.getClient()
        .from('job_applications')
        .insert({
          job_posting_hygraph_id: input.jobPostingId,
          applicant_name: input.applicantName,
          applicant_email: input.applicantEmail,
          applicant_phone: input.applicantPhone,
          resume_url: input.resumeUrl,
          cover_letter: input.coverLetter,
          status: 'submitted'
        })
        .select()
        .single();

      if (error) throw error;

      logger.info('Job application submitted:', { id: data.id, email: input.applicantEmail });

      res.status(201).json({
        success: true,
        message: 'Job application submitted successfully',
        data: {
          id: data.id,
          status: data.status
        }
      });
    } catch (error) {
      logger.error('Error submitting job application:', error);
      res.status(500).json({
        error: 'Failed to submit job application'
      });
    }
  });

  // ============================================
  // Analytics Tracking Endpoints
  // ============================================

  /**
   * POST /api/insights/:id/view
   * Track insight view
   */
  router.post('/insights/:id/view', async (req: Request, res: Response) => {
    try {
      const insightId = req.params.id;

      // Upsert analytics record
      const { data, error } = await supabaseClient.getClient()
        .from('insights_analytics')
        .upsert({
          insight_hygraph_id: insightId,
          view_count: 1,
          unique_views: 1,
          last_viewed_at: new Date().toISOString()
        }, {
          onConflict: 'insight_hygraph_id',
          ignoreDuplicates: false
        })
        .select()
        .single();

      if (error) {
        // If record exists, increment view count
        const { data: existing } = await supabaseClient.getClient()
          .from('insights_analytics')
          .select('view_count')
          .eq('insight_hygraph_id', insightId)
          .single();

        if (existing) {
          await supabaseClient.getClient()
            .from('insights_analytics')
            .update({
              view_count: existing.view_count + 1,
              last_viewed_at: new Date().toISOString()
            })
            .eq('insight_hygraph_id', insightId);
        }
      }

      res.json({
        success: true,
        message: 'View tracked successfully'
      });
    } catch (error) {
      logger.error('Error tracking insight view:', error);
      res.status(500).json({
        error: 'Failed to track view'
      });
    }
  });

  /**
   * POST /api/resources/:id/download
   * Track resource download
   */
  router.post('/resources/:id/download', async (req: Request, res: Response) => {
    try {
      const validation = validateRequest(resourceDownloadSchema, {
        resourceId: req.params.id,
        email: req.body.email
      });
      
      if (!validation.success) {
        res.status(400).json({
          error: 'Validation failed',
          details: validation.errors
        });
        return;
      }

      const { resourceId, email } = validation.data;

      // Track download
      const { error } = await supabaseClient.getClient()
        .from('resource_downloads')
        .insert({
          resource_hygraph_id: resourceId,
          user_email: email,
          download_count: 1,
          downloaded_at: new Date().toISOString()
        });

      if (error) throw error;

      logger.info('Resource download tracked:', { resourceId, email });

      res.json({
        success: true,
        message: 'Download tracked successfully',
        downloadUrl: `/resources/${resourceId}/file`
      });
    } catch (error) {
      logger.error('Error tracking resource download:', error);
      res.status(500).json({
        error: 'Failed to track download'
      });
    }
  });

  // ============================================
  // Health Check
  // ============================================

  /**
   * GET /api/health
   * API health check
   */
  router.get('/health', async (_req: Request, res: Response) => {
    try {
      const hygraphHealth = await hygraphClient.healthCheck();
      const supabaseHealth = await supabaseClient.healthCheck();

      res.json({
        status: 'healthy',
        timestamp: new Date().toISOString(),
        services: {
          hygraph: hygraphHealth ? 'connected' : 'disconnected',
          supabase: supabaseHealth ? 'connected' : 'disconnected'
        }
      });
    } catch (error) {
      res.status(503).json({
        status: 'unhealthy',
        timestamp: new Date().toISOString(),
        error: error instanceof Error ? error.message : 'Unknown error'
      });
    }
  });

  return router;
}
