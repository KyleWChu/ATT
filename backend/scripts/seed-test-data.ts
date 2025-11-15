/**
 * Seed Test Data Script
 *
 * Creates test users in MongoDB for local development testing.
 * This script is DEVELOPMENT ONLY and should never be run in production.
 *
 * Usage:
 *   npm run seed-test-data
 *
 * What it does:
 * - Creates 3 test users with known userIDs and phone numbers
 * - These users can be used with test tokens "test-user-1", "test-user-2", "test-user-3"
 * - Test tokens only work when NODE_ENV=development (enforced by auth middleware)
 *
 * Test Users Created:
 * - User 1: test-user-id-1, +1234567890, Firebase UID: test-firebase-uid-1
 * - User 2: test-user-id-2, +0987654321, Firebase UID: test-firebase-uid-2
 * - User 3: test-user-id-3, +1111111111, Firebase UID: test-firebase-uid-3
 */

import mongoose from 'mongoose';
import { User } from '../src/models/User';
import { config } from '../src/config';

const testUsers = [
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
];

async function seedTestData() {
  try {
    // Safety check: Only run in development
    if (config.server.nodeEnv !== 'development') {
      console.error('❌ ERROR: This script can only run in development mode!');
      console.error('   Current NODE_ENV:', config.server.nodeEnv);
      console.error('   Set NODE_ENV=development to run this script.');
      process.exit(1);
    }

    console.log('🌱 Seeding test data...');
    console.log('📊 Environment:', config.server.nodeEnv);
    console.log('🗄️  Connecting to MongoDB...');

    // Connect to MongoDB
    await mongoose.connect(config.mongodb.uri);
    console.log('✅ Connected to MongoDB');

    // Clear existing test users (if any)
    const deleteResult = await User.deleteMany({
      userID: { $in: testUsers.map((u) => u.userID) },
    });
    console.log(`🗑️  Deleted ${deleteResult.deletedCount} existing test users`);

    // Insert test users
    const insertedUsers = await User.insertMany(testUsers);
    console.log(`✅ Created ${insertedUsers.length} test users:`);

    insertedUsers.forEach((user, index) => {
      console.log(`   ${index + 1}. ${user.phoneNumber} (userID: ${user.userID})`);
      console.log(`      Test token: "test-user-${index + 1}"`);
    });

    console.log('\n📝 How to use test users:');
    console.log('   curl -X POST http://localhost:3000/groups \\');
    console.log('     -H "Content-Type: application/json" \\');
    console.log('     -H "Authorization: Bearer test-user-1" \\');
    console.log('     -d \'{"name": "Test Group", "memberPhoneNumbers": ["+0987654321"]}\'');

    console.log('\n✅ Test data seeded successfully!');

    // Close connection
    await mongoose.connection.close();
    console.log('👋 Database connection closed');
    process.exit(0);
  } catch (error) {
    console.error('❌ Error seeding test data:', error);
    process.exit(1);
  }
}

// Run the seed function
seedTestData();
