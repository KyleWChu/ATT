/**
 * Jest Global Teardown
 *
 * This file runs once after all tests complete.
 * It stops the in-memory MongoDB instance.
 */

export default async function globalTeardown() {
  console.log('\n🧹 Cleaning up test environment...');

  try {
    const mongoServer = (global as any).__MONGO_SERVER__;

    if (mongoServer) {
      console.log('🛑 Stopping in-memory MongoDB...');
      await mongoServer.stop();
      console.log('✅ In-memory MongoDB stopped');
    }
  } catch (error) {
    console.error('❌ Error during teardown:', error);
    throw error;
  }
}
