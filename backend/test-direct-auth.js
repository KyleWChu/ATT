const mongoose = require('mongoose');
require('dotenv').config();

// Import the compiled models and services
const { User } = require('./dist/models/User');
const { signToken } = require('./dist/services/jwt');

async function testAuth() {
  try {
    console.log('🔌 Connecting to MongoDB...');
    await mongoose.connect(process.env.MONGODB_URI);
    console.log('✅ Connected to MongoDB\n');

    // Test creating a user
    const testPhoneNumber = '+15555551234';
    console.log('📱 Testing with phone number:', testPhoneNumber);

    let user = await User.findOne({ phoneNumber: testPhoneNumber });

    if (!user) {
      console.log('👤 User not found, creating new user...');
      user = await User.create({
        phoneNumber: testPhoneNumber,
        deviceTokens: [],
        lastLoginAt: new Date(),
      });
      console.log('✅ Created new user:', user.userID);
    } else {
      console.log('👤 User found, updating lastLoginAt...');
      user.lastLoginAt = new Date();
      await user.save();
      console.log('✅ Updated existing user:', user.userID);
    }

    // Generate JWT
    const token = signToken({ userID: user.userID });

    console.log('\n📦 Mock response from POST /auth:');
    console.log(JSON.stringify({
      token: token,
      user: {
        userID: user.userID,
        phoneNumber: user.phoneNumber,
        lastLoginAt: user.lastLoginAt.toISOString()
      }
    }, null, 2));

    await mongoose.disconnect();
    console.log('\n✅ Test complete!\n');
    console.log('This simulates what the POST /auth endpoint does (minus Firebase token verification).');
    process.exit(0);
  } catch (error) {
    console.error('❌ Error:', error.message);
    console.error(error);
    process.exit(1);
  }
}

testAuth();
