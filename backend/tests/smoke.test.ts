/**
 * Smoke Tests
 *
 * Basic tests to verify the test infrastructure is working correctly.
 * Tests basic functionality like health checks, authentication, and database connectivity.
 */

import express, { Request, Response } from 'express';
import request from 'supertest';
import { authenticatedGet, TEST_USERS } from './helpers';
import { User } from '../src/models/User';

// Import middleware
import { authMiddleware } from '../src/middleware/auth';

describe('Smoke Tests - Test Infrastructure', () => {
  let app: express.Application;

  beforeAll(() => {
    // Create a minimal Express app for testing
    app = express();
    app.use(express.json());

    // Health check endpoint
    app.get('/health', (_req: Request, res: Response) => {
      res.status(200).json({ status: 'ok' });
    });

    // Protected test endpoint
    app.get('/protected', authMiddleware, (req: Request, res: Response) => {
      res.status(200).json({
        message: 'Protected resource accessed',
        userId: req.userId,
      });
    });
  });

  describe('Health Check', () => {
    it('should return 200 OK for health check endpoint', async () => {
      const response = await request(app).get('/health');

      expect(response.status).toBe(200);
      expect(response.body).toEqual({ status: 'ok' });
    });
  });

  describe('Database Connectivity', () => {
    it('should have test users seeded in database', async () => {
      const users = await User.find({});

      expect(users).toHaveLength(3);
      expect(users.map((u) => u.userID).sort()).toEqual([
        TEST_USERS.USER_1.userID,
        TEST_USERS.USER_2.userID,
        TEST_USERS.USER_3.userID,
      ]);
    });

    it('should be able to query users by phone number', async () => {
      const user1 = await User.findOne({ phoneNumber: TEST_USERS.USER_1.phoneNumber });

      expect(user1).not.toBeNull();
      expect(user1?.userID).toBe(TEST_USERS.USER_1.userID);
    });

    it('should be able to query users by userID', async () => {
      const user2 = await User.findOne({ userID: TEST_USERS.USER_2.userID });

      expect(user2).not.toBeNull();
      expect(user2?.phoneNumber).toBe(TEST_USERS.USER_2.phoneNumber);
    });
  });

  describe('Authentication Middleware', () => {
    it('should reject requests without Authorization header', async () => {
      const response = await request(app).get('/protected');

      expect(response.status).toBe(401);
      expect(response.body).toEqual({
        error: 'Unauthorized',
        message: 'No authorization header provided',
      });
    });

    it('should reject requests with invalid Authorization format', async () => {
      const response = await request(app).get('/protected').set('Authorization', 'InvalidFormat');

      expect(response.status).toBe(401);
      expect(response.body.error).toBe('Unauthorized');
    });

    it('should accept requests with test-user-1 token', async () => {
      const response = await authenticatedGet(app, '/protected', TEST_USERS.USER_1.token);

      expect(response.status).toBe(200);
      expect(response.body).toEqual({
        message: 'Protected resource accessed',
        userId: TEST_USERS.USER_1.userID,
      });
    });

    it('should accept requests with test-user-2 token', async () => {
      const response = await authenticatedGet(app, '/protected', TEST_USERS.USER_2.token);

      expect(response.status).toBe(200);
      expect(response.body.userId).toBe(TEST_USERS.USER_2.userID);
    });

    it('should accept requests with test-user-3 token', async () => {
      const response = await authenticatedGet(app, '/protected', TEST_USERS.USER_3.token);

      expect(response.status).toBe(200);
      expect(response.body.userId).toBe(TEST_USERS.USER_3.userID);
    });
  });

  describe('Test Helpers', () => {
    it('should correctly set Authorization header in authenticatedGet', async () => {
      const response = await authenticatedGet(app, '/protected', TEST_USERS.USER_1.token);

      expect(response.status).toBe(200);
    });

    it('should have correct test user constants', () => {
      expect(TEST_USERS.USER_1.token).toBe('test-user-1');
      expect(TEST_USERS.USER_1.userID).toBe('test-user-id-1');
      expect(TEST_USERS.USER_1.phoneNumber).toBe('+1234567890');

      expect(TEST_USERS.USER_2.token).toBe('test-user-2');
      expect(TEST_USERS.USER_3.token).toBe('test-user-3');
    });
  });
});
