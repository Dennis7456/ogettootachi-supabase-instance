/**
 * GraphQL Server Setup
 * Creates unified GraphQL gateway with schema stitching
 */

import { createYoga } from 'graphql-yoga';
import { makeExecutableSchema } from '@graphql-tools/schema';
import { typeDefs } from './schema';
import { resolvers } from './resolvers';
import { createDataLoaders, DataLoaders } from './dataloaders';
import { HygraphClient } from '../clients/HygraphClient';
import { SupabaseClient } from '../clients/SupabaseClient';
import { AuthenticatedRequest, getAuthContext } from '../middleware/auth';
import { logger } from '../utils/logger';

export interface GraphQLContext {
  hygraphClient: HygraphClient;
  supabaseClient: SupabaseClient;
  loaders: DataLoaders;
  user?: any;
}

/**
 * Create GraphQL server instance
 */
export function createGraphQLServer(
  hygraphClient: HygraphClient,
  supabaseClient: SupabaseClient
) {
  // Create executable schema
  const schema = makeExecutableSchema({
    typeDefs,
    resolvers
  });

  // Create Yoga server
  const yoga = createYoga({
    schema,
    context: async ({ request }: { request: AuthenticatedRequest }) => {
      // Create fresh DataLoaders for each request
      const loaders = createDataLoaders(hygraphClient, supabaseClient);
      
      // Get authentication context
      const authContext = getAuthContext(request);

      return {
        hygraphClient,
        supabaseClient,
        loaders,
        user: authContext.user
      };
    },
    logging: {
      debug: (...args) => logger.debug('GraphQL:', ...args),
      info: (...args) => logger.info('GraphQL:', ...args),
      warn: (...args) => logger.warn('GraphQL:', ...args),
      error: (...args) => logger.error('GraphQL:', ...args)
    },
    graphiql: {
      title: 'Ogetto CMS Sync Service - GraphQL API',
      defaultQuery: `# Welcome to Ogetto CMS Sync Service GraphQL API
# 
# Example queries:

# Get all practice areas
query GetPracticeAreas {
  practiceAreas(first: 10, active: true) {
    edges {
      node {
        id
        name
        slug
        description
        featured
      }
    }
    pageInfo {
      hasNextPage
      total
    }
  }
}

# Get team members
query GetTeamMembers {
  teamMembers(active: true) {
    id
    firstName
    lastName
    email
    title
    practiceAreas {
      name
    }
  }
}

# Submit contact message
mutation SubmitContact {
  submitContactMessage(input: {
    firstName: "John"
    lastName: "Doe"
    email: "john@example.com"
    message: "I need legal assistance"
  }) {
    success
    message {
      id
      status
    }
    error
  }
}
`
    },
    maskedErrors: process.env.NODE_ENV === 'production',
    cors: {
      origin: '*',
      credentials: true,
      methods: ['GET', 'POST', 'OPTIONS']
    }
  });

  return yoga;
}
