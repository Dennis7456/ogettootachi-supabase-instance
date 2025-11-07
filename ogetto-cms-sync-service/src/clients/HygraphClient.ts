import { GraphQLClient } from 'graphql-request';
import { logger } from '../utils/logger';
import { config } from '../config';
import { 
  RetryHandler, 
  NetworkError, 
  RateLimitError, 
  AuthenticationError,
  NotFoundError 
} from '../utils/errors';
import { EntityType } from '../types';

/**
 * Hygraph entity interfaces
 */
export interface HygraphPracticeArea {
  id: string;
  name: string;
  slug: string;
  description?: any;
  shortDescription?: string;
  icon?: any;
  featured: boolean;
  displayOrder: number;
  supabaseId?: string;
  createdAt: string;
  updatedAt: string;
}

export interface HygraphTeamMember {
  id: string;
  email: string;
  firstName: string;
  lastName: string;
  title: string;
  bio?: any;
  profileImage?: any;
  practiceAreas: HygraphPracticeArea[];
  education: any[];
  experience: any[];
  publications: any[];
  displayOrder: number;
  featured: boolean;
  supabaseUserId?: string;
  createdAt: string;
  updatedAt: string;
}

export interface HygraphInsight {
  id: string;
  title: string;
  slug: string;
  excerpt?: string;
  content: any;
  featuredImage?: any;
  author: HygraphTeamMember;
  practiceAreas: HygraphPracticeArea[];
  tags: string[];
  publishedAt?: string;
  status: string;
  seoTitle?: string;
  seoDescription?: string;
  supabaseId?: string;
  createdAt: string;
  updatedAt: string;
}

export interface HygraphResource {
  id: string;
  title: string;
  slug: string;
  description?: any;
  resourceType: string;
  file?: any;
  downloadCount: number;
  practiceAreas: HygraphPracticeArea[];
  accessLevel: string;
  supabaseId?: string;
  createdAt: string;
  updatedAt: string;
}

export interface HygraphJobPosting {
  id: string;
  title: string;
  slug: string;
  description: any;
  requirements?: any;
  location: string;
  employmentType: string;
  salaryRange?: string;
  practiceArea?: HygraphPracticeArea;
  applicationDeadline?: string;
  status: string;
  supabaseId?: string;
  createdAt: string;
  updatedAt: string;
}

/**
 * Hygraph API client with rate limiting and retry logic
 */
export class HygraphClient {
  private client: GraphQLClient;
  private requestCount: number = 0;
  private requestWindowStart: number = Date.now();
  private readonly maxRequestsPerMinute: number = 60;

  constructor() {
    this.client = new GraphQLClient(config.hygraph.endpoint, {
      headers: {
        authorization: `Bearer ${config.hygraph.token}`
      }
    });

    logger.info('HygraphClient initialized');
  }

  /**
   * Rate limiting check
   */
  private async checkRateLimit(): Promise<void> {
    const now = Date.now();
    const windowDuration = 60000; // 1 minute

    // Reset window if needed
    if (now - this.requestWindowStart > windowDuration) {
      this.requestCount = 0;
      this.requestWindowStart = now;
    }

    // Check if rate limit exceeded
    if (this.requestCount >= this.maxRequestsPerMinute) {
      const waitTime = windowDuration - (now - this.requestWindowStart);
      logger.warn(`Rate limit reached, waiting ${waitTime}ms`);
      throw new RateLimitError('Hygraph rate limit exceeded', { waitTime });
    }

    this.requestCount++;
  }

  /**
   * Execute GraphQL query with retry logic
   */
  private async executeQuery<T>(
    query: string,
    variables?: Record<string, any>
  ): Promise<T> {
    await this.checkRateLimit();

    return RetryHandler.retry(
      async () => {
        try {
          const result = await this.client.request<T>(query, variables);
          return result;
        } catch (error: any) {
          // Handle specific error types
          if (error.response?.status === 401) {
            throw new AuthenticationError('Hygraph authentication failed');
          }
          if (error.response?.status === 429) {
            throw new RateLimitError('Hygraph rate limit exceeded');
          }
          if (error.response?.status === 404) {
            throw new NotFoundError('Resource not found in Hygraph');
          }
          if (error.message?.includes('network') || error.code === 'ECONNREFUSED') {
            throw new NetworkError('Failed to connect to Hygraph');
          }
          throw error;
        }
      },
      {
        maxAttempts: config.sync.retryAttempts,
        initialDelayMs: config.sync.retryDelayMs,
        maxDelayMs: config.sync.maxRetryDelayMs,
        shouldRetry: RetryHandler.isRetryable
      }
    );
  }

  // Practice Area operations

  async getPracticeArea(id: string): Promise<HygraphPracticeArea> {
    const query = `
      query GetPracticeArea($id: ID!) {
        practiceArea(where: { id: $id }) {
          id
          name
          slug
          description
          shortDescription
          icon
          featured
          displayOrder
          supabaseId
          createdAt
          updatedAt
        }
      }
    `;

    const result = await this.executeQuery<{ practiceArea: HygraphPracticeArea }>(
      query,
      { id }
    );

    if (!result.practiceArea) {
      throw new NotFoundError(`Practice area not found: ${id}`);
    }

    return result.practiceArea;
  }

  async listPracticeAreas(): Promise<HygraphPracticeArea[]> {
    const query = `
      query ListPracticeAreas {
        practiceAreas(orderBy: displayOrder_ASC) {
          id
          name
          slug
          description
          shortDescription
          icon
          featured
          displayOrder
          supabaseId
          createdAt
          updatedAt
        }
      }
    `;

    const result = await this.executeQuery<{ practiceAreas: HygraphPracticeArea[] }>(query);
    return result.practiceAreas;
  }

  async createPracticeArea(data: Partial<HygraphPracticeArea>): Promise<HygraphPracticeArea> {
    const mutation = `
      mutation CreatePracticeArea($data: PracticeAreaCreateInput!) {
        createPracticeArea(data: $data) {
          id
          name
          slug
          supabaseId
          createdAt
          updatedAt
        }
      }
    `;

    const result = await this.executeQuery<{ createPracticeArea: HygraphPracticeArea }>(
      mutation,
      { data }
    );

    return result.createPracticeArea;
  }

  async updatePracticeArea(id: string, data: Partial<HygraphPracticeArea>): Promise<HygraphPracticeArea> {
    const mutation = `
      mutation UpdatePracticeArea($id: ID!, $data: PracticeAreaUpdateInput!) {
        updatePracticeArea(where: { id: $id }, data: $data) {
          id
          name
          slug
          supabaseId
          updatedAt
        }
      }
    `;

    const result = await this.executeQuery<{ updatePracticeArea: HygraphPracticeArea }>(
      mutation,
      { id, data }
    );

    return result.updatePracticeArea;
  }

  async deletePracticeArea(id: string): Promise<void> {
    const mutation = `
      mutation DeletePracticeArea($id: ID!) {
        deletePracticeArea(where: { id: $id }) {
          id
        }
      }
    `;

    await this.executeQuery(mutation, { id });
  }

  // Team Member operations

  async getTeamMember(id: string): Promise<HygraphTeamMember> {
    const query = `
      query GetTeamMember($id: ID!) {
        teamMember(where: { id: $id }) {
          id
          email
          firstName
          lastName
          title
          bio
          profileImage
          practiceAreas {
            id
            name
          }
          education
          experience
          publications
          displayOrder
          featured
          supabaseUserId
          createdAt
          updatedAt
        }
      }
    `;

    const result = await this.executeQuery<{ teamMember: HygraphTeamMember }>(
      query,
      { id }
    );

    if (!result.teamMember) {
      throw new NotFoundError(`Team member not found: ${id}`);
    }

    return result.teamMember;
  }

  async listTeamMembers(): Promise<HygraphTeamMember[]> {
    const query = `
      query ListTeamMembers {
        teamMembers(orderBy: displayOrder_ASC) {
          id
          email
          firstName
          lastName
          title
          displayOrder
          featured
          supabaseUserId
          createdAt
          updatedAt
        }
      }
    `;

    const result = await this.executeQuery<{ teamMembers: HygraphTeamMember[] }>(query);
    return result.teamMembers;
  }

  async createTeamMember(data: Partial<HygraphTeamMember>): Promise<HygraphTeamMember> {
    const mutation = `
      mutation CreateTeamMember($data: TeamMemberCreateInput!) {
        createTeamMember(data: $data) {
          id
          email
          firstName
          lastName
          supabaseUserId
          createdAt
          updatedAt
        }
      }
    `;

    const result = await this.executeQuery<{ createTeamMember: HygraphTeamMember }>(
      mutation,
      { data }
    );

    return result.createTeamMember;
  }

  async updateTeamMember(id: string, data: Partial<HygraphTeamMember>): Promise<HygraphTeamMember> {
    const mutation = `
      mutation UpdateTeamMember($id: ID!, $data: TeamMemberUpdateInput!) {
        updateTeamMember(where: { id: $id }, data: $data) {
          id
          email
          firstName
          lastName
          supabaseUserId
          updatedAt
        }
      }
    `;

    const result = await this.executeQuery<{ updateTeamMember: HygraphTeamMember }>(
      mutation,
      { id, data }
    );

    return result.updateTeamMember;
  }

  async deleteTeamMember(id: string): Promise<void> {
    const mutation = `
      mutation DeleteTeamMember($id: ID!) {
        deleteTeamMember(where: { id: $id }) {
          id
        }
      }
    `;

    await this.executeQuery(mutation, { id });
  }

  // Insight operations

  async getInsight(id: string): Promise<HygraphInsight> {
    const query = `
      query GetInsight($id: ID!) {
        insight(where: { id: $id }) {
          id
          title
          slug
          excerpt
          content
          featuredImage
          author {
            id
            firstName
            lastName
          }
          practiceAreas {
            id
            name
          }
          tags
          publishedAt
          status
          seoTitle
          seoDescription
          supabaseId
          createdAt
          updatedAt
        }
      }
    `;

    const result = await this.executeQuery<{ insight: HygraphInsight }>(
      query,
      { id }
    );

    if (!result.insight) {
      throw new NotFoundError(`Insight not found: ${id}`);
    }

    return result.insight;
  }

  async listInsights(): Promise<HygraphInsight[]> {
    const query = `
      query ListInsights {
        insights(orderBy: publishedAt_DESC) {
          id
          title
          slug
          status
          publishedAt
          supabaseId
          createdAt
          updatedAt
        }
      }
    `;

    const result = await this.executeQuery<{ insights: HygraphInsight[] }>(query);
    return result.insights;
  }

  // Resource operations

  async getResource(id: string): Promise<HygraphResource> {
    const query = `
      query GetResource($id: ID!) {
        resource(where: { id: $id }) {
          id
          title
          slug
          description
          resourceType
          file
          downloadCount
          practiceAreas {
            id
            name
          }
          accessLevel
          supabaseId
          createdAt
          updatedAt
        }
      }
    `;

    const result = await this.executeQuery<{ resource: HygraphResource }>(
      query,
      { id }
    );

    if (!result.resource) {
      throw new NotFoundError(`Resource not found: ${id}`);
    }

    return result.resource;
  }

  async listResources(): Promise<HygraphResource[]> {
    const query = `
      query ListResources {
        resources(orderBy: createdAt_DESC) {
          id
          title
          slug
          resourceType
          accessLevel
          supabaseId
          createdAt
          updatedAt
        }
      }
    `;

    const result = await this.executeQuery<{ resources: HygraphResource[] }>(query);
    return result.resources;
  }

  // Job Posting operations

  async getJobPosting(id: string): Promise<HygraphJobPosting> {
    const query = `
      query GetJobPosting($id: ID!) {
        jobPosting(where: { id: $id }) {
          id
          title
          slug
          description
          requirements
          location
          employmentType
          salaryRange
          practiceArea {
            id
            name
          }
          applicationDeadline
          status
          supabaseId
          createdAt
          updatedAt
        }
      }
    `;

    const result = await this.executeQuery<{ jobPosting: HygraphJobPosting }>(
      query,
      { id }
    );

    if (!result.jobPosting) {
      throw new NotFoundError(`Job posting not found: ${id}`);
    }

    return result.jobPosting;
  }

  async listJobPostings(): Promise<HygraphJobPosting[]> {
    const query = `
      query ListJobPostings {
        jobPostings(orderBy: createdAt_DESC) {
          id
          title
          slug
          location
          employmentType
          status
          supabaseId
          createdAt
          updatedAt
        }
      }
    `;

    const result = await this.executeQuery<{ jobPostings: HygraphJobPosting[] }>(query);
    return result.jobPostings;
  }

  /**
   * Get entity by type and ID
   */
  async getEntity(entityType: EntityType, id: string): Promise<any> {
    switch (entityType) {
      case EntityType.PRACTICE_AREA:
        return this.getPracticeArea(id);
      case EntityType.TEAM_MEMBER:
        return this.getTeamMember(id);
      case EntityType.INSIGHT:
        return this.getInsight(id);
      case EntityType.RESOURCE:
        return this.getResource(id);
      case EntityType.JOB_POSTING:
        return this.getJobPosting(id);
      default:
        throw new Error(`Unknown entity type: ${entityType}`);
    }
  }

  /**
   * Health check
   */
  async healthCheck(): Promise<boolean> {
    try {
      const query = `
        query HealthCheck {
          __typename
        }
      `;
      await this.executeQuery(query);
      return true;
    } catch (error) {
      logger.error('Hygraph health check failed:', error);
      return false;
    }
  }
}

// Export singleton instance
export const hygraphClient = new HygraphClient();
