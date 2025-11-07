/**
 * GraphQL API Route
 */

import { Router } from 'express';
import { createGraphQLServer } from '../graphql/server';
import { HygraphClient } from '../clients/HygraphClient';
import { SupabaseClient } from '../clients/SupabaseClient';
import { optionalAuth } from '../middleware/auth';

/**
 * Create GraphQL router
 */
export function createGraphQLRouter(
  hygraphClient: HygraphClient,
  supabaseClient: SupabaseClient
): Router {
  const router = Router();

  // Create GraphQL Yoga server
  const graphqlServer = createGraphQLServer(hygraphClient, supabaseClient);

  // Apply optional authentication middleware
  // This allows both authenticated and unauthenticated requests
  router.use(optionalAuth);

  // Mount GraphQL server
  router.use('/', graphqlServer);

  return router;
}
