/**
 * TEMPORARY TEST SCRIPT - DO NOT COMMIT
 *
 * This script tests the Firebase Admin SDK initialization locally.
 * Run with: npm run dev or ts-node src/services/__test-firebase.ts
 *
 * This file should be deleted after verifying Firebase works locally.
 */

import { verifyIdToken, getFirebaseApp } from './firebase';

async function testFirebaseInitialization() {
  console.log('\n🔥 Testing Firebase Admin SDK Initialization...\n');

  try {
    // Test 1: Check if Firebase app is initialized
    console.log('Test 1: Firebase App Initialization');
    const app = getFirebaseApp();
    console.log('✅ Firebase app initialized successfully');
    console.log(`   Project ID: ${app.options.projectId}\n`);

    // Test 2: Try to verify a dummy token (will fail, but shows the service works)
    console.log('Test 2: Token Verification (with invalid token)');
    try {
      await verifyIdToken('dummy-token-for-testing');
      console.log('⚠️  Unexpected: Dummy token was accepted (should have failed)');
    } catch (error) {
      console.log('✅ Token verification correctly rejected invalid token');
      if (error instanceof Error) {
        console.log(`   Error message: ${error.message}\n`);
      }
    }

    console.log('🎉 Firebase service is working correctly!\n');
    console.log('📝 Next steps:');
    console.log('   1. Get a valid Firebase ID token from your mobile app');
    console.log('   2. Test with: await verifyIdToken(validToken)');
    console.log('   3. Delete this test file: src/services/__test-firebase.ts\n');

    process.exit(0);
  } catch (error) {
    console.error('❌ Firebase initialization failed:', error);
    console.log('\n💡 Troubleshooting:');
    console.log('   1. Check that .env file exists with FIREBASE_SERVICE_ACCOUNT_PATH');
    console.log('   2. Verify the service account JSON file exists at the specified path');
    console.log('   3. Ensure the JSON file contains valid Firebase credentials\n');
    process.exit(1);
  }
}

// Run the test
testFirebaseInitialization();
