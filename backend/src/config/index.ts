import { z } from 'zod';
import { config as dotenvConfig } from 'dotenv';
import * as fs from 'fs';
import * as path from 'path';

// Load environment variables from .env file
dotenvConfig();

/**
 * Environment Variable Schema with Zod Validation
 *
 * This schema validates all required and optional environment variables
 * and provides helpful error messages when configuration is invalid.
 */
const EnvSchema = z.object({
  // Server Configuration
  NODE_ENV: z.string().default('development'),
  PORT: z.string().default('3000'),
  API_BASE_URL: z.string().default('http://localhost:3000'),

  // MongoDB Configuration
  MONGODB_URI: z.string().min(1, 'Database connection string is required'),

  // Firebase Configuration
  FIREBASE_PROJECT_ID: z.string().min(1, 'Firebase project ID is required'),
  FIREBASE_SERVICE_ACCOUNT_PATH: z.string().min(1, 'Path to Firebase service account JSON file is required'),

  // JWT Configuration
  JWT_SECRET: z.string().min(1, 'Required for session authentication (minimum 32 characters recommended)'),

  // AWS Configuration
  AWS_REGION: z.string().min(1, 'AWS region is required for S3 operations'),
  AWS_ACCESS_KEY_ID: z.string().min(1, 'AWS access key ID is required'),
  AWS_SECRET_ACCESS_KEY: z.string().min(1, 'AWS secret access key is required'),

  // S3 Configuration
  S3_BUCKET_NAME: z.string().min(1, 'S3 bucket name is required for audio storage'),

  // APNs Configuration (optional until Task #26)
  APNS_KEY_ID: z.string().optional(),
  APNS_TEAM_ID: z.string().optional(),
  APNS_KEY_PATH: z.string().optional(),
  APNS_PRODUCTION: z.string().default('false'),
});

/**
 * Validates that a file path exists
 * @param filePath - Path to validate
 * @param description - Description for error message
 */
function validateFilePath(filePath: string, description: string): void {
  const absolutePath = path.resolve(filePath);
  if (!fs.existsSync(absolutePath)) {
    throw new Error(`${description}: File not found at path "${filePath}"`);
  }
}

/**
 * Parse and validate environment variables
 */
function loadConfig() {
  try {
    // Parse environment variables with Zod
    const env = EnvSchema.parse(process.env);

    // Validate credential files exist
    validateFilePath(env.FIREBASE_SERVICE_ACCOUNT_PATH, 'FIREBASE_SERVICE_ACCOUNT_PATH');

    // Only validate APNs key path if it's provided
    if (env.APNS_KEY_PATH) {
      validateFilePath(env.APNS_KEY_PATH, 'APNS_KEY_PATH');
    }

    // Return grouped configuration object
    return {
      server: {
        nodeEnv: env.NODE_ENV,
        port: parseInt(env.PORT, 10),
        apiBaseUrl: env.API_BASE_URL,
      },
      mongodb: {
        uri: env.MONGODB_URI,
      },
      firebase: {
        projectId: env.FIREBASE_PROJECT_ID,
        serviceAccountPath: path.resolve(env.FIREBASE_SERVICE_ACCOUNT_PATH),
      },
      jwt: {
        secret: env.JWT_SECRET,
      },
      aws: {
        region: env.AWS_REGION,
        accessKeyId: env.AWS_ACCESS_KEY_ID,
        secretAccessKey: env.AWS_SECRET_ACCESS_KEY,
      },
      s3: {
        bucketName: env.S3_BUCKET_NAME,
      },
      apns: {
        keyId: env.APNS_KEY_ID,
        teamId: env.APNS_TEAM_ID,
        keyPath: env.APNS_KEY_PATH ? path.resolve(env.APNS_KEY_PATH) : undefined,
        production: env.APNS_PRODUCTION === 'true',
      },
    };
  } catch (error) {
    if (error instanceof z.ZodError) {
      // Format Zod validation errors with helpful messages
      console.error('\n❌ Configuration Error - Missing or invalid environment variables:\n');
      error.errors.forEach((err) => {
        const field = err.path.join('.');
        console.error(`  ${field}`);
        console.error(`    → ${err.message}\n`);
      });
      console.error('💡 Tip: Copy .env.example to .env and fill in your values\n');
      process.exit(1);
    }
    throw error;
  }
}

/**
 * Application Configuration
 *
 * All configuration is loaded and validated at startup.
 * The app will fail fast with helpful error messages if configuration is invalid.
 */
export const config = loadConfig();

/**
 * Type-safe configuration object type
 */
export type Config = typeof config;
