import { Request } from 'express';

/**
 * Custom type extensions for Express Request
 * This file allows us to extend the Express Request type to include custom properties
 * that will be added by middleware (e.g., authenticated user ID from auth middleware)
 */

declare global {
  namespace Express {
    interface Request {
      /**
       * User ID extracted from JWT token by auth middleware (Task #13)
       * Will be populated after successful authentication
       */
      userId?: string;
    }
  }
}

export {};
