/**
 * Jest Global Setup
 *
 * This file runs once before all tests start.
 * It starts an in-memory MongoDB instance that all tests will use.
 *
 * The MongoDB URI is stored in a global variable so tests can connect to it.
 */

import { MongoMemoryServer } from 'mongodb-memory-server';

let mongoServer: MongoMemoryServer;

export default async function globalSetup() {
  console.log('\n🧪 Setting up test environment...');
  console.log('📦 Starting in-memory MongoDB...');

  try {
    // Create and start in-memory MongoDB instance
    // Using 5.0.6 for ubuntu2004 compatibility (ubuntu2404 not supported yet)
    mongoServer = await MongoMemoryServer.create({
      binary: {
        version: '5.0.6',
        downloadDir: '/tmp/mongodb-binaries',
      },
    });

    const mongoUri = mongoServer.getUri();

    // Store the MongoDB URI in global scope for tests to use
    (global as any).__MONGO_URI__ = mongoUri;
    (global as any).__MONGO_SERVER__ = mongoServer;

    console.log('✅ In-memory MongoDB started');
    console.log(`📍 MongoDB URI: ${mongoUri}`);
  } catch (error) {
    console.error('❌ Failed to start in-memory MongoDB:', error);
    throw error;
  }
}
