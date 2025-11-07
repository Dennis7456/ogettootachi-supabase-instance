import { Request, Response, NextFunction } from 'express';
import Joi from 'joi';
import { AppError } from '../utils/errors';
import { logger } from '../utils/logger';

/**
 * Validate Hygraph webhook payload
 */
export function validateHygraphPayload(
  req: Request,
  _res: Response,
  next: NextFunction
): void {
  const schema = Joi.object({
    operation: Joi.string()
      .valid('create', 'update', 'delete', 'publish', 'unpublish')
      .required(),
    data: Joi.object({
      __typename: Joi.string().required(),
      id: Joi.string().required()
    }).unknown(true).required(),
    previousValues: Joi.object().unknown(true).optional()
  });

  const { error, value } = schema.validate(req.body);

  if (error) {
    logger.warn('Invalid Hygraph webhook payload', { error: error.details });
    throw new AppError(
      `Invalid webhook payload: ${error.message}`,
      400,
      'INVALID_PAYLOAD'
    );
  }

  req.body = value;
  next();
}

/**
 * Validate Supabase webhook payload
 */
export function validateSupabasePayload(
  req: Request,
  _res: Response,
  next: NextFunction
): void {
  const schema = Joi.object({
    type: Joi.string()
      .valid('INSERT', 'UPDATE', 'DELETE')
      .required(),
    table: Joi.string().required(),
    record: Joi.object().unknown(true).required(),
    old_record: Joi.object().unknown(true).optional()
  });

  const { error, value } = schema.validate(req.body);

  if (error) {
    logger.warn('Invalid Supabase webhook payload', { error: error.details });
    throw new AppError(
      `Invalid webhook payload: ${error.message}`,
      400,
      'INVALID_PAYLOAD'
    );
  }

  req.body = value;
  next();
}
