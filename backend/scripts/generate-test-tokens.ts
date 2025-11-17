/**
 * Generate Test JWT Tokens
 *
 * This script generates JWT tokens for test users without requiring Firebase authentication.
 * Useful for local testing and development.
 *
 * Usage:
 *   npm run generate-test-tokens
 *
 * Or directly with ts-node:
 *   npx ts-node scripts/generate-test-tokens.ts
 */

import jwt from 'jsonwebtoken';
import { config } from '../src/config';

interface TokenPayload {
  userID: string; // Must match JWTPayload interface in src/services/jwt.ts
}

/**
 * Generate a JWT token for a test user
 */
function generateTestToken(userId: string): string {
  const payload: TokenPayload = { userID: userId }; // Use uppercase userID
  return jwt.sign(payload, config.jwt.secret, { expiresIn: '7d' });
}

/**
 * Main function
 */
function main() {
  console.log('\n🔑 Generating Test JWT Tokens...\n');
  console.log('═'.repeat(80));

  // Generate tokens for test users
  const users = [
    { id: 'test-user-id-1', name: 'Test User 1' },
    { id: 'test-user-id-2', name: 'Test User 2' },
    { id: 'test-user-id-3', name: 'Test User 3' },
  ];

  users.forEach((user, index) => {
    const token = generateTestToken(user.id);
    console.log(`\n${index + 1}. ${user.name} (${user.id}):`);
    console.log('─'.repeat(80));
    console.log(token);
  });

  console.log('\n' + '═'.repeat(80));
  console.log('\n✅ Tokens generated successfully!');
  console.log('\n💡 These tokens expire in 7 days.');
  console.log('\n📋 Copy these tokens to use in your API requests:');
  console.log('   Example: curl -H "Authorization: Bearer <TOKEN>" ...\n');
}

// Run the script
main();
