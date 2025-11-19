/**
 * Test Middleware Approach to Remove x-id
 */

const { S3Client, GetObjectCommand } = require('@aws-sdk/client-s3');
const { getSignedUrl } = require('@aws-sdk/s3-request-presigner');
require('dotenv').config();

// Create a custom middleware to remove x-id
const removeXIdMiddleware = (next) => async (args) => {
  const result = await next(args);

  // Remove x-id from the command input if present
  if (args.input && args.input.hasOwnProperty('xId')) {
    delete args.input.xId;
  }

  return result;
};

const s3Client = new S3Client({
  region: process.env.AWS_REGION,
  credentials: {
    accessKeyId: process.env.AWS_ACCESS_KEY_ID,
    secretAccessKey: process.env.AWS_SECRET_ACCESS_KEY,
  },
  requestChecksumCalculation: 'WHEN_REQUIRED',
  responseChecksumValidation: 'WHEN_REQUIRED',
});

// Add middleware
s3Client.middlewareStack.add(removeXIdMiddleware, {
  step: 'build',
  name: 'removeXIdMiddleware',
  priority: 'high',
});

async function testMiddlewareApproach() {
  const testKey = 'audio/7717d881-07ac-41ac-89dc-f38dde685125/126c71eb-b14d-48b2-b11b-91ea671f0c15.m4a';

  console.log('\n=== Testing Middleware Approach ===\n');

  const command = new GetObjectCommand({
    Bucket: process.env.S3_BUCKET_NAME,
    Key: testKey,
  });

  const presignedUrl = await getSignedUrl(s3Client, command, {
    expiresIn: 3600,
    signableHeaders: new Set(['host']),
    unhoistableHeaders: new Set(['x-amz-checksum-mode', 'x-id']),
  });

  console.log('Generated URL:');
  console.log(presignedUrl);

  const hasXId = presignedUrl.includes('x-id=');
  console.log(`\nHas x-id: ${hasXId ? '❌ YES' : '✅ NO'}`);

  if (!hasXId) {
    // Test download
    const response = await fetch(presignedUrl);
    console.log(`\nDownload Status: ${response.status} ${response.statusText}`);
    if (response.ok) {
      console.log('✅ SUCCESS!\n');
    }
  }
}

testMiddlewareApproach().catch(console.error);
