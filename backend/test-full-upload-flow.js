/**
 * Full Upload Flow Integration Test
 *
 * This script simulates the complete 3-call upload flow:
 * 1. POST /messages/upload - Get presigned URL
 * 2. PUT to S3 - Upload audio file
 * 3. POST /messages - Create message record
 *
 * This tests the exact flow that the mobile app uses.
 */

const axios = require('axios');
const fs = require('fs');
const path = require('path');

// Load environment variables
require('dotenv').config();

// Configuration
const API_BASE_URL = process.env.API_BASE_URL || 'http://localhost:3000';

console.log('\n╔════════════════════════════════════════════════════════╗');
console.log('║     FULL UPLOAD FLOW INTEGRATION TEST                  ║');
console.log('╚════════════════════════════════════════════════════════╝\n');

console.log('API Base URL:', API_BASE_URL);
console.log('\n⚠️  This test requires:');
console.log('  1. Backend server running (npm run dev)');
console.log('  2. Valid JWT token');
console.log('  3. Existing group with user as member\n');

/**
 * Test Configuration - EDIT THESE VALUES OR PASS AS ENV VARS
 */
const TEST_CONFIG = {
  // Get a JWT token by logging in via the app or using /auth/verify-phone endpoint
  JWT_TOKEN: process.env.JWT_TOKEN || 'YOUR_JWT_TOKEN_HERE',

  // Get a groupID from an existing group (use GET /groups endpoint)
  GROUP_ID: process.env.GROUP_ID || 'YOUR_GROUP_ID_HERE',
};

/**
 * Step 1: Get presigned upload URL
 */
async function step1_getUploadUrl(jwtToken, groupId) {
  console.log('\n═══ STEP 1: Get Presigned Upload URL ═══');

  try {
    const response = await axios.post(
      `${API_BASE_URL}/messages/upload`,
      {
        groupID: groupId,
      },
      {
        headers: {
          'Authorization': `Bearer ${jwtToken}`,
          'Content-Type': 'application/json',
        },
      }
    );

    console.log('✅ Status:', response.status);
    console.log('✅ Response:', {
      uploadUrl: response.data.uploadUrl.substring(0, 100) + '...',
      messageID: response.data.messageID,
      expiresIn: response.data.expiresIn,
    });

    return {
      uploadUrl: response.data.uploadUrl,
      messageID: response.data.messageID,
    };
  } catch (error) {
    if (error.response) {
      console.error('❌ API Error:', error.response.status, error.response.data);
    } else {
      console.error('❌ Network Error:', error.message);
    }
    throw error;
  }
}

/**
 * Step 2: Upload audio file to S3
 */
async function step2_uploadToS3(uploadUrl) {
  console.log('\n═══ STEP 2: Upload Audio to S3 ═══');

  try {
    // Create a test audio file
    const testFilePath = path.join(__dirname, 'test-upload.m4a');
    const testContent = Buffer.alloc(2048); // 2KB test file
    fs.writeFileSync(testFilePath, testContent);
    console.log(`Created test file: ${testFilePath} (${testContent.length} bytes)`);

    // Read the file
    const fileContent = fs.readFileSync(testFilePath);

    // Upload to S3 using presigned URL
    const response = await axios.put(uploadUrl, fileContent, {
      headers: {
        'Content-Type': 'audio/mp4', // IMPORTANT: Must match backend expectation
      },
      maxBodyLength: Infinity,
      maxContentLength: Infinity,
    });

    console.log('✅ Status:', response.status);
    console.log('✅ Upload successful');

    if (response.headers.etag) {
      console.log('✅ ETag:', response.headers.etag);
    }

    // Clean up test file
    fs.unlinkSync(testFilePath);

    return true;
  } catch (error) {
    if (error.response) {
      console.error('❌ S3 Upload Error:', error.response.status);
      console.error('❌ Response:', await error.response.data);
    } else {
      console.error('❌ Network Error:', error.message);
    }
    throw error;
  }
}

/**
 * Step 3: Create message record
 */
async function step3_createMessage(jwtToken, groupId, messageId, duration) {
  console.log('\n═══ STEP 3: Create Message Record ═══');

  try {
    const response = await axios.post(
      `${API_BASE_URL}/messages`,
      {
        groupID: groupId,
        messageID: messageId,
        duration: duration,
      },
      {
        headers: {
          'Authorization': `Bearer ${jwtToken}`,
          'Content-Type': 'application/json',
        },
      }
    );

    console.log('✅ Status:', response.status);
    console.log('✅ Message created:', {
      messageID: response.data.message.messageID,
      groupID: response.data.message.groupID,
      senderID: response.data.message.senderID,
      senderPhoneNumber: response.data.message.senderPhoneNumber,
      duration: response.data.message.duration,
      timestamp: response.data.message.timestamp,
      expiresAt: response.data.message.expiresAt,
      playedBy: response.data.message.playedBy,
    });
    console.log('✅ Audio URL:', response.data.audioUrl.substring(0, 100) + '...');

    return response.data;
  } catch (error) {
    if (error.response) {
      console.error('❌ API Error:', error.response.status, error.response.data);
    } else {
      console.error('❌ Network Error:', error.message);
    }
    throw error;
  }
}

/**
 * Step 4: Verify message can be downloaded
 */
async function step4_verifyDownload(audioUrl) {
  console.log('\n═══ STEP 4: Verify Download with Presigned GET URL ═══');
  console.log('Downloading from S3:');
  console.log(`  URL: ${audioUrl.substring(0, 100)}...`);
  console.log(`  Host: ${new URL(audioUrl).hostname}`);

  try {
    const response = await axios.get(audioUrl, {
      responseType: 'arraybuffer',
    });

    console.log('✅ Status:', response.status);
    console.log('✅ Content-Type:', response.headers['content-type']);
    console.log('✅ Content-Length:', response.headers['content-length'], 'bytes');
    console.log('✅ Downloaded', response.data.byteLength, 'bytes');

    return true;
  } catch (error) {
    if (error.response) {
      console.error('❌ Download Error:', error.response.status);
    } else {
      console.error('❌ Network Error:', error.message);
    }
    throw error;
  }
}

/**
 * Run the complete test flow
 */
async function runFullTest() {
  try {
    // Validate test configuration
    if (TEST_CONFIG.JWT_TOKEN === 'YOUR_JWT_TOKEN_HERE') {
      console.error('\n❌ ERROR: Please set JWT_TOKEN in TEST_CONFIG');
      console.error('   Get a token by logging in via the mobile app or /auth/verify-phone endpoint\n');
      process.exit(1);
    }

    if (TEST_CONFIG.GROUP_ID === 'YOUR_GROUP_ID_HERE') {
      console.error('\n❌ ERROR: Please set GROUP_ID in TEST_CONFIG');
      console.error('   Get a groupID from an existing group (use GET /groups endpoint)\n');
      process.exit(1);
    }

    // Run the 3-step flow
    const { uploadUrl, messageID } = await step1_getUploadUrl(
      TEST_CONFIG.JWT_TOKEN,
      TEST_CONFIG.GROUP_ID
    );

    await step2_uploadToS3(uploadUrl);

    const testDuration = 5; // 5 seconds
    const messageData = await step3_createMessage(
      TEST_CONFIG.JWT_TOKEN,
      TEST_CONFIG.GROUP_ID,
      messageID,
      testDuration
    );

    await step4_verifyDownload(messageData.audioUrl);

    console.log('\n╔════════════════════════════════════════════════════════╗');
    console.log('║          ALL TESTS PASSED ✅                            ║');
    console.log('╚════════════════════════════════════════════════════════╝\n');

    console.log('Summary:');
    console.log('  ✅ Step 1: Get presigned upload URL - SUCCESS');
    console.log('  ✅ Step 2: Upload to S3 - SUCCESS');
    console.log('  ✅ Step 3: Create message record - SUCCESS');
    console.log('  ✅ Step 4: Download with presigned GET URL - SUCCESS');
    console.log('\n🎉 Full upload flow is working correctly!\n');
    console.log(`Message ID: ${messageID}`);
    console.log(`Group ID: ${TEST_CONFIG.GROUP_ID}`);
    console.log('\nYou can now test playback in the mobile app!\n');

  } catch (error) {
    console.log('\n╔════════════════════════════════════════════════════════╗');
    console.log('║          TEST FAILED ❌                                 ║');
    console.log('╚════════════════════════════════════════════════════════╝\n');

    console.error('Please check:');
    console.error('  1. Backend server is running');
    console.error('  2. JWT token is valid and not expired');
    console.error('  3. User is a member of the specified group');
    console.error('  4. AWS credentials are correct in backend .env');
    console.error('  5. S3 bucket exists and is accessible\n');

    process.exit(1);
  }
}

// Run the test
console.log('Starting full upload flow test...\n');
runFullTest().catch(console.error);
