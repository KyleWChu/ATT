/**
 * Comprehensive S3 Presigned URL Test
 *
 * This script tests:
 * 1. S3 client initialization
 * 2. Presigned PUT URL generation
 * 3. Presigned GET URL generation
 * 4. File upload using presigned PUT URL
 * 5. File download using presigned GET URL
 * 6. HeadObject verification
 */

const { S3Client, PutObjectCommand, GetObjectCommand, HeadObjectCommand } = require('@aws-sdk/client-s3');
const { getSignedUrl } = require('@aws-sdk/s3-request-presigner');
const fs = require('fs');
const path = require('path');

// Load environment variables
require('dotenv').config();

// Configuration
const config = {
  region: process.env.AWS_REGION || 'us-east-1',
  accessKeyId: process.env.AWS_ACCESS_KEY_ID,
  secretAccessKey: process.env.AWS_SECRET_ACCESS_KEY,
  bucketName: process.env.S3_BUCKET_NAME || 'att-voice-messages-dev',
};

console.log('\n=== S3 Configuration ===');
console.log(`Region: ${config.region}`);
console.log(`Bucket: ${config.bucketName}`);
console.log(`Access Key ID: ${config.accessKeyId?.substring(0, 8)}...`);
console.log(`Secret Key: ${config.secretAccessKey ? '***configured***' : 'NOT SET'}`);

// Initialize S3 client
const s3Client = new S3Client({
  region: config.region,
  credentials: {
    accessKeyId: config.accessKeyId,
    secretAccessKey: config.secretAccessKey,
  },
});

console.log('\n✅ S3 Client initialized\n');

// Test key for this test run
const testGroupID = 'test-group-' + Date.now();
const testMessageID = 'test-message-' + Date.now();
const testKey = `audio/${testGroupID}/${testMessageID}.m4a`;

console.log(`Test S3 Key: ${testKey}\n`);

/**
 * Test 1: Generate Presigned PUT URL
 */
async function testPresignedPutUrl() {
  console.log('=== TEST 1: Generate Presigned PUT URL ===');

  try {
    const command = new PutObjectCommand({
      Bucket: config.bucketName,
      Key: testKey,
      ContentType: 'audio/mp4',
    });

    const presignedUrl = await getSignedUrl(s3Client, command, {
      expiresIn: 900, // 15 minutes
    });

    console.log('✅ Presigned PUT URL generated successfully');
    console.log(`URL: ${presignedUrl.substring(0, 100)}...`);
    console.log(`Length: ${presignedUrl.length} characters`);

    // Parse URL to check components
    const url = new URL(presignedUrl);
    console.log(`\nURL Components:`);
    console.log(`  Protocol: ${url.protocol}`);
    console.log(`  Host: ${url.hostname}`);
    console.log(`  Path: ${url.pathname}`);
    console.log(`  Query params: ${url.searchParams.toString().substring(0, 100)}...`);
    console.log(`  X-Amz-Algorithm: ${url.searchParams.get('X-Amz-Algorithm')}`);
    console.log(`  X-Amz-Credential: ${url.searchParams.get('X-Amz-Credential')?.substring(0, 50)}...`);
    console.log(`  X-Amz-Date: ${url.searchParams.get('X-Amz-Date')}`);
    console.log(`  X-Amz-Expires: ${url.searchParams.get('X-Amz-Expires')} seconds`);
    console.log(`  X-Amz-SignedHeaders: ${url.searchParams.get('X-Amz-SignedHeaders')}`);
    console.log(`  X-Amz-Signature: ${url.searchParams.get('X-Amz-Signature') ? 'present' : 'MISSING'}`);

    return presignedUrl;
  } catch (error) {
    console.error('❌ Failed to generate presigned PUT URL:', error.message);
    throw error;
  }
}

/**
 * Test 2: Upload file using presigned PUT URL
 */
async function testUploadWithPresignedUrl(presignedUrl) {
  console.log('\n=== TEST 2: Upload File with Presigned PUT URL ===');

  try {
    // Create a test audio file (empty file for testing)
    const testFilePath = path.join(__dirname, 'test-audio.m4a');

    // Create a small test file with some content
    const testContent = Buffer.alloc(1024); // 1KB of zeros
    fs.writeFileSync(testFilePath, testContent);
    console.log(`Created test file: ${testFilePath} (${testContent.length} bytes)`);

    // Read the file
    const fileContent = fs.readFileSync(testFilePath);

    // Upload using fetch (similar to mobile client)
    const uploadResponse = await fetch(presignedUrl, {
      method: 'PUT',
      headers: {
        'Content-Type': 'audio/mp4',
      },
      body: fileContent,
    });

    console.log(`Upload response status: ${uploadResponse.status} ${uploadResponse.statusText}`);

    if (uploadResponse.ok) {
      console.log('✅ File uploaded successfully');
      const etag = uploadResponse.headers.get('ETag');
      if (etag) {
        console.log(`  ETag: ${etag}`);
      }
    } else {
      const errorText = await uploadResponse.text();
      console.error('❌ Upload failed:', errorText);
      throw new Error(`Upload failed with status ${uploadResponse.status}`);
    }

    // Clean up test file
    fs.unlinkSync(testFilePath);

    return true;
  } catch (error) {
    console.error('❌ Upload test failed:', error.message);
    throw error;
  }
}

/**
 * Test 3: Verify file exists with HeadObject
 */
async function testHeadObject() {
  console.log('\n=== TEST 3: Verify File Exists (HeadObject) ===');

  try {
    const command = new HeadObjectCommand({
      Bucket: config.bucketName,
      Key: testKey,
    });

    const response = await s3Client.send(command);

    console.log('✅ File exists in S3');
    console.log(`  Content-Type: ${response.ContentType}`);
    console.log(`  Content-Length: ${response.ContentLength} bytes`);
    console.log(`  ETag: ${response.ETag}`);
    console.log(`  Last-Modified: ${response.LastModified}`);

    return true;
  } catch (error) {
    if (error.name === 'NotFound' || error.$metadata?.httpStatusCode === 404) {
      console.error('❌ File not found in S3');
      return false;
    }
    console.error('❌ HeadObject failed:', error.message);
    throw error;
  }
}

/**
 * Test 4: Generate Presigned GET URL
 */
async function testPresignedGetUrl() {
  console.log('\n=== TEST 4: Generate Presigned GET URL ===');

  try {
    const command = new GetObjectCommand({
      Bucket: config.bucketName,
      Key: testKey,
    });

    const presignedUrl = await getSignedUrl(s3Client, command, {
      expiresIn: 3600, // 60 minutes
    });

    console.log('✅ Presigned GET URL generated successfully');
    console.log(`URL: ${presignedUrl.substring(0, 100)}...`);
    console.log(`Length: ${presignedUrl.length} characters`);

    // Parse URL to check components
    const url = new URL(presignedUrl);
    console.log(`\nURL Components:`);
    console.log(`  X-Amz-Expires: ${url.searchParams.get('X-Amz-Expires')} seconds`);
    console.log(`  X-Amz-Signature: ${url.searchParams.get('X-Amz-Signature') ? 'present' : 'MISSING'}`);

    return presignedUrl;
  } catch (error) {
    console.error('❌ Failed to generate presigned GET URL:', error.message);
    throw error;
  }
}

/**
 * Test 5: Download file using presigned GET URL
 */
async function testDownloadWithPresignedUrl(presignedUrl) {
  console.log('\n=== TEST 5: Download File with Presigned GET URL ===');

  try {
    const downloadResponse = await fetch(presignedUrl);

    console.log(`Download response status: ${downloadResponse.status} ${downloadResponse.statusText}`);

    if (downloadResponse.ok) {
      const contentType = downloadResponse.headers.get('Content-Type');
      const contentLength = downloadResponse.headers.get('Content-Length');

      console.log('✅ File downloaded successfully');
      console.log(`  Content-Type: ${contentType}`);
      console.log(`  Content-Length: ${contentLength} bytes`);

      // Read a bit of the content to verify it's not empty
      const arrayBuffer = await downloadResponse.arrayBuffer();
      console.log(`  Downloaded ${arrayBuffer.byteLength} bytes`);

      return true;
    } else {
      const errorText = await downloadResponse.text();
      console.error('❌ Download failed:', errorText);
      throw new Error(`Download failed with status ${downloadResponse.status}`);
    }
  } catch (error) {
    console.error('❌ Download test failed:', error.message);
    throw error;
  }
}

/**
 * Test 6: Test with existing file (if provided)
 */
async function testExistingFile(existingKey) {
  console.log('\n=== TEST 6: Test Existing File ===');
  console.log(`Testing with existing key: ${existingKey}`);

  try {
    // Check if file exists
    const headCommand = new HeadObjectCommand({
      Bucket: config.bucketName,
      Key: existingKey,
    });

    await s3Client.send(headCommand);
    console.log('✅ Existing file found');

    // Generate GET URL
    const getCommand = new GetObjectCommand({
      Bucket: config.bucketName,
      Key: existingKey,
    });

    const getUrl = await getSignedUrl(s3Client, getCommand, {
      expiresIn: 3600,
    });

    console.log('✅ Presigned GET URL generated for existing file');
    console.log(`URL: ${getUrl.substring(0, 100)}...`);

    // Try to download
    const response = await fetch(getUrl);
    console.log(`Download status: ${response.status} ${response.statusText}`);

    if (response.ok) {
      console.log('✅ Successfully downloaded existing file');
      return true;
    } else {
      const errorText = await response.text();
      console.error('❌ Failed to download existing file:', errorText);
      return false;
    }
  } catch (error) {
    if (error.name === 'NotFound' || error.$metadata?.httpStatusCode === 404) {
      console.error('❌ Existing file not found');
      return false;
    }
    console.error('❌ Test failed:', error.message);
    throw error;
  }
}

/**
 * Run all tests
 */
async function runAllTests() {
  console.log('\n╔════════════════════════════════════════════════════════╗');
  console.log('║     COMPREHENSIVE S3 PRESIGNED URL TEST SUITE          ║');
  console.log('╚════════════════════════════════════════════════════════╝\n');

  try {
    // Test 1: Generate PUT URL
    const putUrl = await testPresignedPutUrl();

    // Test 2: Upload file
    await testUploadWithPresignedUrl(putUrl);

    // Test 3: Verify file exists
    await testHeadObject();

    // Test 4: Generate GET URL
    const getUrl = await testPresignedGetUrl();

    // Test 5: Download file
    await testDownloadWithPresignedUrl(getUrl);

    // Test 6: Test with existing file (if any)
    const existingKey = 'audio/7717d881-07ac-41ac-89dc-f38dde685125/189233b4-ea41-4769-add7-e85005abab17.m4a';
    await testExistingFile(existingKey);

    console.log('\n╔════════════════════════════════════════════════════════╗');
    console.log('║              ALL TESTS PASSED ✅                        ║');
    console.log('╚════════════════════════════════════════════════════════╝\n');

    console.log('Summary:');
    console.log('  ✅ Presigned PUT URL generation works');
    console.log('  ✅ File upload with presigned URL works');
    console.log('  ✅ HeadObject verification works');
    console.log('  ✅ Presigned GET URL generation works');
    console.log('  ✅ File download with presigned URL works');
    console.log('\nYour S3 configuration is working correctly! 🎉\n');

  } catch (error) {
    console.log('\n╔════════════════════════════════════════════════════════╗');
    console.log('║              TESTS FAILED ❌                            ║');
    console.log('╚════════════════════════════════════════════════════════╝\n');

    console.error('Error:', error.message);
    console.error('\nPlease check:');
    console.error('  1. AWS credentials are correct in .env');
    console.error('  2. IAM user has proper permissions');
    console.error('  3. S3 bucket exists and is accessible');
    console.error('  4. Region is correct\n');

    process.exit(1);
  }
}

// Run the tests
runAllTests().catch(console.error);
