/**
 * Setup Test Credentials
 *
 * This script:
 * 1. Connects to MongoDB
 * 2. Finds or creates a test user
 * 3. Finds or creates a test group
 * 4. Generates a JWT token
 * 5. Outputs credentials for testing
 */

const mongoose = require('mongoose');
const jwt = require('jsonwebtoken');
require('dotenv').config();

// MongoDB connection
const MONGODB_URI = process.env.MONGODB_URI;
const JWT_SECRET = process.env.JWT_SECRET;

// User schema (simplified)
const userSchema = new mongoose.Schema({
  userID: { type: String, required: true, unique: true },
  firebaseUID: { type: String, required: true, unique: true },
  phoneNumber: { type: String, required: true },
  deviceTokens: [String],
  lastLoginAt: Date,
}, { timestamps: true });

// Group schema (matches actual Group model)
const groupSchema = new mongoose.Schema({
  groupID: { type: String, required: true, unique: true },
  name: { type: String, required: true },
  createdBy: { type: String, required: true },
  members: [{
    userID: { type: String, required: true },
    joinedAt: { type: Date, required: true, default: Date.now },
  }],
}, { timestamps: true });

const User = mongoose.model('User', userSchema);
const Group = mongoose.model('Group', groupSchema);

async function setupTestCredentials() {
  console.log('\n╔════════════════════════════════════════════════════════╗');
  console.log('║          SETUP TEST CREDENTIALS                        ║');
  console.log('╚════════════════════════════════════════════════════════╝\n');

  try {
    // Connect to MongoDB
    console.log('Connecting to MongoDB...');
    await mongoose.connect(MONGODB_URI);
    console.log('✅ Connected to MongoDB\n');

    // Find or create test user
    console.log('Looking for existing users...');
    let user = await User.findOne().sort({ createdAt: -1 });

    if (!user) {
      console.log('No users found. Creating test user...');
      const { v4: uuidv4 } = require('uuid');
      user = await User.create({
        userID: uuidv4(),
        firebaseUID: 'test-firebase-uid-' + Date.now(),
        phoneNumber: '+15555551234',
        deviceTokens: [],
        lastLoginAt: new Date(),
      });
      console.log('✅ Created test user');
    } else {
      console.log('✅ Found existing user');
    }

    console.log(`   UserID: ${user.userID}`);
    console.log(`   Phone: ${user.phoneNumber}\n`);

    // Find or create test group with this user
    console.log('Looking for groups with this user...');
    let group = await Group.findOne({ 'members.userID': user.userID });

    if (!group) {
      console.log('No groups found. Creating test group...');
      const { v4: uuidv4 } = require('uuid');
      group = await Group.create({
        groupID: uuidv4(),
        name: 'Test Group',
        createdBy: user.userID,
        members: [{ userID: user.userID, joinedAt: new Date() }],
      });
      console.log('✅ Created test group');
    } else {
      console.log('✅ Found existing group');
    }

    console.log(`   GroupID: ${group.groupID}`);
    console.log(`   Name: ${group.name}`);
    console.log(`   Members: ${group.members.length}\n`);

    // Generate JWT token
    console.log('Generating JWT token...');
    const token = jwt.sign(
      { userID: user.userID },
      JWT_SECRET,
      { expiresIn: '7d', algorithm: 'HS256' }
    );
    console.log('✅ JWT token generated\n');

    // Output credentials
    console.log('╔════════════════════════════════════════════════════════╗');
    console.log('║          TEST CREDENTIALS READY                        ║');
    console.log('╚════════════════════════════════════════════════════════╝\n');

    console.log('Copy these values into test-full-upload-flow.js:\n');
    console.log('const TEST_CONFIG = {');
    console.log(`  JWT_TOKEN: '${token}',`);
    console.log(`  GROUP_ID: '${group.groupID}',`);
    console.log('};\n');

    console.log('Or run test directly with:');
    console.log(`JWT_TOKEN="${token}" GROUP_ID="${group.groupID}" node test-full-upload-flow.js\n`);

    await mongoose.disconnect();
    console.log('✅ Disconnected from MongoDB\n');

  } catch (error) {
    console.error('❌ Error:', error.message);
    console.error(error.stack);
    process.exit(1);
  }
}

setupTestCredentials();
