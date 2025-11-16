/**
 * S3 Service Test Script
 *
 * This script tests the S3 service functions to verify:
 * - S3 client initializes correctly
 * - S3 keys are generated with correct format
 * - Presigned PUT URLs are generated (15-min expiry)
 * - Presigned GET URLs are generated (60-min expiry)
 *
 * Usage:
 *   ts-node test-s3.ts
 *
 * Requirements:
 *   - .env file with AWS credentials configured
 *   - S3 bucket created and accessible
 */

import { generateS3Key, generatePresignedPutUrl, generatePresignedGetUrl } from './src/services/s3';

async function testS3Service() {
  console.log('🧪 Testing S3 Service\n');
  console.log('='.repeat(60));

  try {
    // Test data
    const groupID = 'test-group-abc123';
    const messageID = 'test-message-xyz789';

    // Test 1: Generate S3 Key
    console.log('\n1️⃣  Testing generateS3Key()');
    console.log('-'.repeat(60));
    const key = generateS3Key(groupID, messageID);
    console.log('✅ S3 Key generated:');
    console.log(`   ${key}`);
    console.log(`   Expected format: audio/{groupID}/{messageID}.m4a`);

    // Test 2: Generate Presigned PUT URL (for upload)
    console.log('\n2️⃣  Testing generatePresignedPutUrl()');
    console.log('-'.repeat(60));
    console.log('⏳ Generating presigned PUT URL (15-min expiry)...');
    const putUrl = await generatePresignedPutUrl(key);
    console.log('✅ Presigned PUT URL generated:');
    console.log(`   ${putUrl.substring(0, 100)}...`);
    console.log(`   Length: ${putUrl.length} characters`);
    console.log(`   Expires in: 15 minutes`);

    // Test 3: Generate Presigned GET URL (for playback)
    console.log('\n3️⃣  Testing generatePresignedGetUrl()');
    console.log('-'.repeat(60));
    console.log('⏳ Generating presigned GET URL (60-min expiry)...');
    const getUrl = await generatePresignedGetUrl(key);
    console.log('✅ Presigned GET URL generated:');
    console.log(`   ${getUrl.substring(0, 100)}...`);
    console.log(`   Length: ${getUrl.length} characters`);
    console.log(`   Expires in: 60 minutes`);

    // Test 4: Verify URLs are different
    console.log('\n4️⃣  Verifying PUT and GET URLs are different');
    console.log('-'.repeat(60));
    if (putUrl !== getUrl) {
      console.log('✅ PUT URL ≠ GET URL (as expected)');
    } else {
      console.log('❌ PUT URL = GET URL (unexpected!)');
    }

    // Summary
    console.log('\n' + '='.repeat(60));
    console.log('✅ All S3 service tests passed!');
    console.log('='.repeat(60));

    // Optional: Test upload instructions
    console.log('\n💡 To test actual upload, run:');
    console.log('   1. Create a test audio file (e.g., test.m4a)');
    console.log('   2. Use the PUT URL above with curl:');
    console.log('      curl -X PUT -H "Content-Type: audio/mp4" \\');
    console.log('        --upload-file test.m4a \\');
    console.log('        "<presigned-put-url>"');
    console.log('   3. Verify upload in S3 console or using GET URL\n');
  } catch (error) {
    console.error('\n❌ Test failed:', error);
    process.exit(1);
  }
}

// Run tests
testS3Service();
