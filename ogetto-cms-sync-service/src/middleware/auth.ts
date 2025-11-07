/**
 * Authentication and Authorization Middleware
 * Validates Supabase JWT tokens
 */

import { Request, Response, NextFunction } from 'express';
import jwt from 'jsonwebtoken';
import { config } from '../config';
import { logger } from '../utils/logger';

export interface AuthenticatedUser {
  id: string;
  email: string;
  role?: string;
  aud?: string;
  exp?: number;
}

export interface AuthenticatedRequest extends Request {
  user?: AuthenticatedUser;
}

/**
 * Extract JWT token from Authorization header
 */
function extractToken(req: Request): string | null {
  const authHeader = req.headers.authorization;
  
  if (!authHeader) {
    return null;
  }

  // Support both "Bearer <token>" and "<token>" formats
  const parts = authHeader.split(' ');
  if (parts.length === 2 && parts[0] === 'Bearer') {
    return parts[1];
  } else if (parts.length === 1) {
    return parts[0];
  }

  return null;
}

/**
 * Verify Supabase JWT token
 */
function verifySupabaseToken(token: string): AuthenticatedUser | null {
  try {
    // Supabase uses the JWT secret from the project settings
    // In production, this should be the Supabase JWT secret
    const jwtSecret = config.supabase.serviceRoleKey;
    
    const decoded = jwt.verify(token, jwtSecret, {
      algorithms: ['HS256']
    }) as any;

    return {
      id: decoded.sub,
      email: decoded.email,
      role: decoded.role,
      aud: decoded.aud,
      exp: decoded.exp
    };
  } catch (error) {
    logger.warn('JWT verification failed:', error);
    return null;
  }
}

/**
 * Optional authentication middleware
 * Adds user to request if token is valid, but doesn't block request
 */
export function optionalAuth(
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction
): void {
  const token = extractToken(req);
  
  if (token) {
    const user = verifySupabaseToken(token);
    if (user) {
      req.user = user;
    }
  }
  
  next();
}

/**
 * Required authentication middleware
 * Blocks request if no valid token is provided
 */
export function requireAuth(
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction
): void {
  const token = extractToken(req);
  
  if (!token) {
    res.status(401).json({
      error: 'Authentication required',
      message: 'No authentication token provided'
    });
    return;
  }

  const user = verifySupabaseToken(token);
  
  if (!user) {
    res.status(401).json({
      error: 'Invalid token',
      message: 'Authentication token is invalid or expired'
    });
    return;
  }

  req.user = user;
  next();
}

/**
 * Role-based authorization middleware
 */
export function requireRole(...roles: string[]) {
  return (req: AuthenticatedRequest, res: Response, next: NextFunction): void => {
    if (!req.user) {
      res.status(401).json({
        error: 'Authentication required',
        message: 'No authenticated user found'
      });
      return;
    }

    const userRole = req.user.role || 'user';
    
    if (!roles.includes(userRole)) {
      res.status(403).json({
        error: 'Forbidden',
        message: `Required role: ${roles.join(' or ')}`
      });
      return;
    }

    next();
  };
}

/**
 * Admin authorization middleware
 */
export const requireAdmin = requireRole('admin', 'service_role');

/**
 * Staff authorization middleware (admin or staff)
 */
export const requireStaff = requireRole('admin', 'staff', 'service_role');

/**
 * GraphQL context authentication
 * Used to add user to GraphQL context
 */
export function getAuthContext(req: AuthenticatedRequest): { user?: AuthenticatedUser } {
  return {
    user: req.user
  };
}
