/**
 * Jest Setup After Environment
 *
 * This file runs before each test file.
 * It connects to the in-memory MongoDB and seeds test users.
 */

import mongoose from 'mongoose';
import { User } from '../src/models/User';

// Import models to register them with Mongoose
import '../src/models/User';
import '../src/models/Group';
import '../src/models/VoiceMessage';

/**
 * Before all tests in a file, connect to MongoDB and seed test users
 */
beforeAll(async () => {
  const mongoUri = (global as any).__MONGO_URI__;

  if (!mongoUri) {
    throw new Error('MongoDB URI not found in global scope. Did global setup run?');
  }

  // Connect to in-memory MongoDB
  if (mongoose.connection.readyState === 0) {
    await mongoose.connect(mongoUri);
  }

  // Seed test users (same as scripts/seed-test-data.ts)
  await User.deleteMany({}); // Clear any existing users

  await User.insertMany([
    {
      userID: 'test-user-id-1',
      firebaseUID: 'test-firebase-uid-1',
      phoneNumber: '+1234567890',
      deviceTokens: [],
      lastLoginAt: new Date(),
    },
    {
      userID: 'test-user-id-2',
      firebaseUID: 'test-firebase-uid-2',
      phoneNumber: '+0987654321',
      deviceTokens: [],
      lastLoginAt: new Date(),
    },
    {
      userID: 'test-user-id-3',
      firebaseUID: 'test-firebase-uid-3',
      phoneNumber: '+1111111111',
      deviceTokens: [],
      lastLoginAt: new Date(),
    },
  ]);
});

/**
 * After all tests in a file, clean up database
 */
afterAll(async () => {
  // Clear all collections
  const collections = mongoose.connection.collections;
  for (const key in collections) {
    await collections[key].deleteMany({});
  }

  // Close connection
  await mongoose.connection.close();
});

/**
 * After each test, clean up non-user data
 * (Keep users seeded for all tests)
 */
afterEach(async () => {
  const collections = mongoose.connection.collections;
  for (const key in collections) {
    if (key !== 'users') {
      await collections[key].deleteMany({});
    }
  }
});
