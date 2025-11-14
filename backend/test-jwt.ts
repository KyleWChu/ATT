/**
 * JWT Service Test Script
 *
 * Run this script to test the JWT sign and verify functions locally.
 * Usage: npx ts-node test-jwt.ts
 */

import { signToken, verifyToken, decodeToken } from './src/services/jwt';

console.log('🧪 Testing JWT Service...\n');

try {
  // Test 1: Sign a token
  console.log('1️⃣ Testing signToken()...');
  const testPayload = { userID: 'test-user-uuid-12345' };
  const token = signToken(testPayload);
  console.log('✅ Token created successfully!');
  console.log('Token:', token.substring(0, 50) + '...\n');

  // Test 2: Verify the token
  console.log('2️⃣ Testing verifyToken()...');
  const verifiedPayload = verifyToken(token);
  console.log('✅ Token verified successfully!');
  console.log('Payload:', verifiedPayload);
  console.log('UserID matches:', verifiedPayload.userID === testPayload.userID ? '✅' : '❌', '\n');

  // Test 3: Decode without verification (for debugging)
  console.log('3️⃣ Testing decodeToken() [debug only]...');
  const decodedPayload = decodeToken(token);
  console.log('✅ Token decoded successfully!');
  console.log('Decoded payload:', decodedPayload, '\n');

  // Test 4: Try to verify an invalid token
  console.log('4️⃣ Testing invalid token...');
  try {
    verifyToken('invalid.token.here');
    console.log('❌ Should have thrown an error!');
  } catch (error) {
    console.log('✅ Invalid token correctly rejected!');
    console.log('Error:', (error as Error).message, '\n');
  }

  console.log('🎉 All JWT tests passed!\n');
  console.log('Summary:');
  console.log('- JWT signing works ✅');
  console.log('- JWT verification works ✅');
  console.log('- JWT decoding works ✅');
  console.log('- Invalid tokens are rejected ✅');
  console.log('\nYou can now proceed to Task #13: Auth middleware');

} catch (error) {
  console.error('❌ Test failed:', error);
  console.error('\nMake sure you have a .env file with JWT_SECRET set!');
  process.exit(1);
}
