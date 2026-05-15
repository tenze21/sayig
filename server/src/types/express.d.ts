/**
 * Extend Express Request type
 *
 * Declaration merging allows us to add custom properties
 * to Express types without modifying the library
 */

import type { UserPublicData } from "@lib/types";

declare global {
  namespace Express {
    /**
     * Add custom properties to Request interface
     */
    interface Request {
      /**
       * Authenticated user (set by auth middleware)
       */
      user?: UserPublicData;
    }
  }
}
