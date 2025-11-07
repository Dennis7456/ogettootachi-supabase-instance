/**
 * Validation schemas using Zod
 */

import { z } from 'zod';

// Contact Message Schema
export const contactMessageSchema = z.object({
  firstName: z.string().min(1, 'First name is required').max(100),
  lastName: z.string().min(1, 'Last name is required').max(100),
  email: z.string().email('Invalid email address'),
  phone: z.string().optional(),
  company: z.string().max(200).optional(),
  message: z.string().min(10, 'Message must be at least 10 characters').max(5000),
  practiceAreaId: z.string().uuid().optional()
});

export type ContactMessageInput = z.infer<typeof contactMessageSchema>;

// Appointment Schema
export const appointmentSchema = z.object({
  clientName: z.string().min(1, 'Client name is required').max(200),
  clientEmail: z.string().email('Invalid email address'),
  clientPhone: z.string().optional(),
  practiceAreaId: z.string().uuid().optional(),
  teamMemberId: z.string().uuid().optional(),
  preferredDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'Date must be in YYYY-MM-DD format'),
  preferredTime: z.string().regex(/^\d{2}:\d{2}$/, 'Time must be in HH:MM format'),
  message: z.string().max(1000).optional()
});

export type AppointmentInput = z.infer<typeof appointmentSchema>;

// Job Application Schema
export const jobApplicationSchema = z.object({
  jobPostingId: z.string().min(1, 'Job posting ID is required'),
  applicantName: z.string().min(1, 'Applicant name is required').max(200),
  applicantEmail: z.string().email('Invalid email address'),
  applicantPhone: z.string().optional(),
  resumeUrl: z.string().url('Invalid resume URL').optional(),
  coverLetter: z.string().max(5000).optional()
});

export type JobApplicationInput = z.infer<typeof jobApplicationSchema>;

// Resource Download Schema
export const resourceDownloadSchema = z.object({
  resourceId: z.string().min(1, 'Resource ID is required'),
  email: z.string().email('Invalid email address').optional()
});

export type ResourceDownloadInput = z.infer<typeof resourceDownloadSchema>;

// Insight View Schema
export const insightViewSchema = z.object({
  insightId: z.string().min(1, 'Insight ID is required')
});

export type InsightViewInput = z.infer<typeof insightViewSchema>;

// Pagination Schema
export const paginationSchema = z.object({
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(100).default(20)
});

export type PaginationInput = z.infer<typeof paginationSchema>;

// Practice Area Query Schema
export const practiceAreaQuerySchema = paginationSchema.extend({
  featured: z.coerce.boolean().optional(),
  active: z.coerce.boolean().optional()
});

export type PracticeAreaQueryInput = z.infer<typeof practiceAreaQuerySchema>;

// Team Member Query Schema
export const teamMemberQuerySchema = paginationSchema.extend({
  featured: z.coerce.boolean().optional(),
  active: z.coerce.boolean().optional(),
  practiceAreaId: z.string().uuid().optional()
});

export type TeamMemberQueryInput = z.infer<typeof teamMemberQuerySchema>;

// Insight Query Schema
export const insightQuerySchema = paginationSchema.extend({
  status: z.enum(['DRAFT', 'PUBLISHED', 'ARCHIVED']).optional(),
  practiceAreaId: z.string().uuid().optional(),
  authorId: z.string().uuid().optional(),
  tags: z.array(z.string()).optional()
});

export type InsightQueryInput = z.infer<typeof insightQuerySchema>;

// Resource Query Schema
export const resourceQuerySchema = paginationSchema.extend({
  resourceType: z.enum(['WHITEPAPER', 'CASE_STUDY', 'LEGAL_GUIDE', 'FORM', 'CHECKLIST']).optional(),
  accessLevel: z.enum(['PUBLIC', 'REGISTERED', 'PREMIUM']).optional(),
  practiceAreaId: z.string().uuid().optional()
});

export type ResourceQueryInput = z.infer<typeof resourceQuerySchema>;

// Job Posting Query Schema
export const jobPostingQuerySchema = paginationSchema.extend({
  status: z.enum(['ACTIVE', 'PAUSED', 'CLOSED']).optional(),
  practiceAreaId: z.string().uuid().optional(),
  employmentType: z.enum(['FULL_TIME', 'PART_TIME', 'CONTRACT', 'INTERNSHIP']).optional()
});

export type JobPostingQueryInput = z.infer<typeof jobPostingQuerySchema>;

/**
 * Validate request body against schema
 */
export function validateRequest<T>(schema: z.ZodSchema<T>, data: unknown): { success: true; data: T } | { success: false; errors: string[] } {
  try {
    const validated = schema.parse(data);
    return { success: true, data: validated };
  } catch (error) {
    if (error instanceof z.ZodError) {
      const errors = error.errors.map(err => `${err.path.join('.')}: ${err.message}`);
      return { success: false, errors };
    }
    return { success: false, errors: ['Validation failed'] };
  }
}
