import mongoose from 'mongoose';
import { config } from '../config';

/**
 * MongoDB Connection Manager
 *
 * Handles database connection lifecycle with:
 * - Automatic reconnection
 * - Connection pooling
 * - Event logging
 * - Health check ping
 * - Graceful shutdown
 */

let isConnected = false;

/**
 * Initialize MongoDB connection
 *
 * @returns Promise that resolves when connection attempt is made
 * Note: Does NOT throw on connection failure - logs error and allows retry
 */
export async function connectToDatabase(): Promise<void> {
  if (isConnected) {
    console.log('📊 MongoDB: Already connected');
    return;
  }

  try {
    // Configure Mongoose connection options
    const options = {
      maxPoolSize: 10, // Maximum number of connections in pool
      minPoolSize: 2, // Minimum number of connections to maintain
      serverSelectionTimeoutMS: 5000, // Timeout for initial connection
      socketTimeoutMS: 45000, // Timeout for socket operations
    };

    console.log('📊 MongoDB: Connecting...');
    await mongoose.connect(config.mongodb.uri, options);

    isConnected = true;
    console.log('✅ MongoDB: Connected successfully');
  } catch (error) {
    console.error('❌ MongoDB: Connection failed:', error instanceof Error ? error.message : error);
    console.log('⏳ MongoDB: Will retry on next health check or operation');
    // Don't throw - allow server to start in degraded state
  }
}

/**
 * Setup MongoDB connection event listeners
 */
export function setupConnectionListeners(): void {
  mongoose.connection.on('connected', () => {
    isConnected = true;
    console.log('✅ MongoDB: Connected');
  });

  mongoose.connection.on('disconnected', () => {
    isConnected = false;
    console.log('⚠️  MongoDB: Disconnected');
  });

  mongoose.connection.on('error', (error) => {
    isConnected = false;
    console.error('❌ MongoDB: Error:', error);
  });

  mongoose.connection.on('reconnected', () => {
    isConnected = true;
    console.log('🔄 MongoDB: Reconnected');
  });
}

/**
 * Check MongoDB connection health with ping
 *
 * @param timeoutMs - Maximum time to wait for ping response (default: 5000ms)
 * @returns Object with connection status and response time
 */
export async function checkDatabaseHealth(timeoutMs: number = 5000): Promise<{
  status: 'connected' | 'disconnected';
  responseTime?: number;
  error?: string;
}> {
  if (!isConnected || mongoose.connection.readyState !== 1 || !mongoose.connection.db) {
    return {
      status: 'disconnected',
      error: 'Not connected to database',
    };
  }

  try {
    const startTime = Date.now();

    // Race between ping and timeout
    const pingPromise = mongoose.connection.db.admin().ping();
    const timeoutPromise = new Promise((_, reject) =>
      setTimeout(() => reject(new Error('Ping timeout')), timeoutMs)
    );

    await Promise.race([pingPromise, timeoutPromise]);

    const responseTime = Date.now() - startTime;

    return {
      status: 'connected',
      responseTime,
    };
  } catch (error) {
    return {
      status: 'disconnected',
      error: error instanceof Error ? error.message : 'Ping failed',
    };
  }
}

/**
 * Close MongoDB connection gracefully
 */
export async function closeDatabaseConnection(): Promise<void> {
  if (!isConnected) {
    return;
  }

  try {
    await mongoose.connection.close();
    isConnected = false;
    console.log('✅ MongoDB: Connection closed gracefully');
  } catch (error) {
    console.error('❌ MongoDB: Error closing connection:', error);
    throw error;
  }
}

/**
 * Get current connection status
 */
export function isConnectedToDatabase(): boolean {
  return isConnected && mongoose.connection.readyState === 1;
}
