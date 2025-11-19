/**
 * Test Final URL Fix
 */

const { S3Client, GetObjectCommand } = require('@aws-sdk/client-s3');
const { getSignedUrl } = require('@aws-sdk/s3-request-presigner');
require('dotenv').config();

const s3Client = new S3Client({
  region: process.env.AWS_REGION,
  credentials: {
    accessKeyId: process.env.AWS_ACCESS_KEY_ID,
    secretAccessKey: process.env.AWS_SECRET_ACCESS_KEY,
  },
  requestChecksumCalculation: 'WHEN_REQUIRED',
  responseChecksumValidation: 'WHEN_REQUIRED',
});

async function testFinalFix() {
  const testKey = 'audio/7717d881-07ac-41ac-89dc-f38dde685125/126c71eb-b14d-48b2-b11b-91ea671f0c15.m4a';

  console.log('\n=== Testing Final URL Fix ===\n');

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
  console.log(`\nLength: ${presignedUrl.length}`);

  const hasChecksum = presignedUrl.includes('x-amz-checksum-mode');
  const hasXId = presignedUrl.includes('x-id=');
  console.log(`\nHas x-amz-checksum-mode: ${hasChecksum ? '❌ YES (BAD)' : '✅ NO (GOOD)'}`);
  console.log(`Has x-id: ${hasXId ? '❌ YES (BAD)' : '✅ NO (GOOD)'}`);

  // Test download
  console.log('\n=== Testing Download ===\n');
  const response = await fetch(presignedUrl);
  console.log(`Status: ${response.status} ${response.statusText}`);

  if (response.ok) {
    const contentType = response.headers.get('content-type');
    const contentLength = response.headers.get('content-length');
    console.log(`✅ Content-Type: ${contentType}`);
    console.log(`✅ Content-Length: ${contentLength} bytes`);

    const arrayBuffer = await response.arrayBuffer();
    console.log(`✅ Downloaded: ${arrayBuffer.byteLength} bytes`);
    console.log('\n🎉 SUCCESS: URL works perfectly!\n');
  } else {
    const errorText = await response.text();
    console.log(`❌ Error: ${errorText.substring(0, 200)}...\n`);
  }
}

testFinalFix().catch(console.error);
