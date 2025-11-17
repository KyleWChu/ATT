/**
 * Environment Configuration
 *
 * Dynamically loads API base URL based on environment variables.
 *
 * Environment Detection:
 * - Reads from EXPO_PUBLIC_API_ENV environment variable
 * - Defaults to 'development' if not set
 *
 * Local Development:
 * - No .env file needed - defaults to localhost:3000
 *
 * Staging/Production:
 * - Set EXPO_PUBLIC_API_ENV=staging or production
 * - Optionally override URL with EXPO_PUBLIC_API_BASE_URL
 *
 * Example .env file (staging):
 *   EXPO_PUBLIC_API_ENV=staging
 *   EXPO_PUBLIC_API_BASE_URL=https://staging-api.afterthetone.com
 *
 * Example .env file (production):
 *   EXPO_PUBLIC_API_ENV=production
 *   EXPO_PUBLIC_API_BASE_URL=https://api.afterthetone.com
 */

export type Environment = 'development' | 'staging' | 'production';

interface EnvironmentConfig {
  apiBaseUrl: string;
  environment: Environment;
}

// ═════════════════════════════════════════════════════════════════════════════
// ENVIRONMENT DETECTION
// ═════════════════════════════════════════════════════════════════════════════

/**
 * Get current environment from environment variable
 * Falls back to 'development' if not set
 */
function getCurrentEnvironment(): Environment {
  const env = process.env.EXPO_PUBLIC_API_ENV as Environment | undefined;

  if (env === 'staging' || env === 'production' || env === 'development') {
    return env;
  }

  // Default to development for local testing
  return 'development';
}

// ═════════════════════════════════════════════════════════════════════════════
// ENVIRONMENT CONFIGURATIONS
// ═════════════════════════════════════════════════════════════════════════════

const environments: Record<Environment, EnvironmentConfig> = {
  development: {
    apiBaseUrl: process.env.EXPO_PUBLIC_API_BASE_URL || 'http://localhost:3000',
    environment: 'development',
  },
  staging: {
    apiBaseUrl: process.env.EXPO_PUBLIC_API_BASE_URL || 'https://staging-api.afterthetone.com',
    environment: 'staging',
  },
  production: {
    apiBaseUrl: process.env.EXPO_PUBLIC_API_BASE_URL || 'https://api.afterthetone.com',
    environment: 'production',
  },
};

// ═════════════════════════════════════════════════════════════════════════════
// EXPORTED CONFIG
// ═════════════════════════════════════════════════════════════════════════════

const currentEnv = getCurrentEnvironment();
export const config = environments[currentEnv];

// Log environment info on startup (only in development)
if (__DEV__) {
  console.log('[Environment]', {
    environment: config.environment,
    apiBaseUrl: config.apiBaseUrl,
  });
}

/**
 * Helper functions to check current environment
 */
export const isDevelopment = () => config.environment === 'development';
export const isStaging = () => config.environment === 'staging';
export const isProduction = () => config.environment === 'production';
