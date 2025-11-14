import { Router, Request, Response } from 'express';
import { checkDatabaseHealth } from '../db/connection';

const router = Router();

/**
 * Health status types
 */
type HealthStatus = 'healthy' | 'degraded' | 'unhealthy';

interface HealthResponse {
  status: HealthStatus;
  timestamp: string;
  uptime: number;
  services: {
    server: 'ok';
    mongodb: {
      status: 'connected' | 'disconnected';
      responseTime?: number;
      error?: string;
    };
  };
}

/**
 * GET /health
 *
 * Health check endpoint for monitoring and Docker health checks
 *
 * Returns:
 * - 200 OK: Server is responding (even if MongoDB is degraded)
 * - 503 Service Unavailable: Critical server failure (shouldn't happen in normal flow)
 *
 * Status meanings:
 * - "healthy": All services operational
 * - "degraded": Server up but MongoDB unavailable
 * - "unhealthy": Critical failure (reserved for future use)
 */
router.get('/health', async (_req: Request, res: Response) => {
  try {
    // Check MongoDB health with 5 second timeout
    const dbHealth = await checkDatabaseHealth(5000);

    // Determine overall health status
    const status: HealthStatus = dbHealth.status === 'connected' ? 'healthy' : 'degraded';

    // Build health response
    const healthResponse: HealthResponse = {
      status,
      timestamp: new Date().toISOString(),
      uptime: process.uptime(),
      services: {
        server: 'ok',
        mongodb: dbHealth,
      },
    };

    // Always return 200 OK if server is responding
    // Docker health checks will see 200 and consider container healthy
    // Monitoring tools can inspect the "status" field for degraded state
    res.status(200).json(healthResponse);
  } catch (error) {
    // Catch any unexpected errors in the health check itself
    console.error('❌ Health check error:', error);

    // Return 503 only if the health check endpoint itself fails
    res.status(503).json({
      status: 'unhealthy',
      timestamp: new Date().toISOString(),
      uptime: process.uptime(),
      services: {
        server: 'error',
        mongodb: {
          status: 'disconnected',
          error: 'Health check failed',
        },
      },
      error: error instanceof Error ? error.message : 'Unknown error',
    });
  }
});

export default router;
