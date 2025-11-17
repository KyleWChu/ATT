/**
 * Authentication Tests
 *
 * Tests for POST /auth endpoint
 * - Successful authentication with valid Firebase token
 * - Rejection of invalid Firebase token
 */

import express, { Application } from 'express';
import request from 'supertest';
import authRouter from '../src/routes/auth';
import { User } from '../src/models/User';

// Mock Firebase service to avoid real Firebase calls
jest.mock('../src/services/firebase');

describe('POST /auth - Authentication', () => {
  let app: Application;

  beforeAll(() => {
    // Create Express app with auth router
    app = express();
    app.use(express.json());
    app.use(authRouter);
  });

  describe('Successful Authentication', () => {
    it('should authenticate user with valid Firebase token and return JWT', async () => {
      // Use mocked Firebase token (see src/services/__mocks__/firebase.ts)
      const response = await request(app).post('/auth').send({
        firebaseToken: 'valid-firebase-token-1',
      });

      expect(response.status).toBe(200);
      expect(response.body).toHaveProperty('token');
      expect(response.body).toHaveProperty('user');
      expect(response.body.user).toMatchObject({
        userID: expect.any(String),
        phoneNumber: '+1234567890',
        lastLoginAt: expect.any(String),
      });

      // Verify JWT token is a non-empty string
      expect(typeof response.body.token).toBe('string');
      expect(response.body.token.length).toBeGreaterThan(0);

      // Verify user was created/updated in database
      const user = await User.findOne({ firebaseUID: 'test-firebase-uid-1' });
      expect(user).not.toBeNull();
      expect(user?.phoneNumber).toBe('+1234567890');
      expect(user?.lastLoginAt).toBeDefined();
    });
  });

  describe('Invalid Token Rejection', () => {
    it('should reject invalid Firebase token with 401', async () => {
      const response = await request(app).post('/auth').send({
        firebaseToken: 'invalid-token-12345',
      });

      expect(response.status).toBe(401);
      expect(response.body).toEqual({
        error: 'Unauthorized',
        message: 'Invalid Firebase token',
      });
    });
  });
});
