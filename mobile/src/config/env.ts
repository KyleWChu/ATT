/**
 * Environment Configuration
 *
 * Manages API base URLs for different environments.
 *
 * Usage:
 * - Development: Uses localhost for iOS simulator
 * - Staging: Point to staging server (future)
 * - Production: Point to production server (future)
 *
 * To switch environments, change the CURRENT_ENV constant.
 */

export type Environment = 'development' | 'staging' | 'production';

interface EnvironmentConfig {
  apiBaseUrl: string;
  environment: Environment;
}

// ═════════════════════════════════════════════════════════════════════════════
// ENVIRONMENT CONFIGURATIONS
// ═════════════════════════════════════════════════════════════════════════════

const environments: Record<Environment, EnvironmentConfig> = {
  development: {
    apiBaseUrl: 'http://localhost:3000',
    environment: 'development',
  },
  staging: {
    apiBaseUrl: 'https://staging-api.afterthetone.com', // TODO: Replace with actual staging URL
    environment: 'staging',
  },
  production: {
    apiBaseUrl: 'https://api.afterthetone.com', // TODO: Replace with actual production URL
    environment: 'production',
  },
};

// ═════════════════════════════════════════════════════════════════════════════
// CURRENT ENVIRONMENT (Change this to switch environments)
// ═════════════════════════════════════════════════════════════════════════════

const CURRENT_ENV: Environment = 'development';

// ═════════════════════════════════════════════════════════════════════════════
// EXPORTED CONFIG
// ═════════════════════════════════════════════════════════════════════════════

export const config = environments[CURRENT_ENV];

/**
 * Helper function to check current environment
 */
export const isDevelopment = () => config.environment === 'development';
export const isStaging = () => config.environment === 'staging';
export const isProduction = () => config.environment === 'production';
