/**
 * Test Cleaned Presigned URL
 * Tests the new URL cleaning logic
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
});

async function testCleanedUrl() {
  const testKey = 'audio/7717d881-07ac-41ac-89dc-f38dde685125/126c71eb-b14d-48b2-b11b-91ea671f0c15.m4a';

  console.log('\n=== Testing URL Cleaning ===\n');

  // Generate original URL
  const command = new GetObjectCommand({
    Bucket: process.env.S3_BUCKET_NAME,
    Key: testKey,
  });

  const originalUrl = await getSignedUrl(s3Client, command, {
    expiresIn: 3600,
  });

  console.log('ORIGINAL URL:');
  console.log(originalUrl);
  console.log(`\nLength: ${originalUrl.length}`);

  // Check for problematic parameters
  let hasChecksum = originalUrl.includes('x-amz-checksum-mode');
  let hasXId = originalUrl.includes('x-id=');
  console.log(`\nHas x-amz-checksum-mode: ${hasChecksum}`);
  console.log(`Has x-id: ${hasXId}`);

  // Clean the URL
  const url = new URL(originalUrl);
  url.searchParams.delete('x-amz-checksum-mode');
  url.searchParams.delete('x-id');
  const cleanedUrl = url.toString();

  console.log('\n\nCLEANED URL:');
  console.log(cleanedUrl);
  console.log(`\nLength: ${cleanedUrl.length}`);

  // Check again
  hasChecksum = cleanedUrl.includes('x-amz-checksum-mode');
  hasXId = cleanedUrl.includes('x-id=');
  console.log(`\nHas x-amz-checksum-mode: ${hasChecksum}`);
  console.log(`Has x-id: ${hasXId}`);

  // Test download with cleaned URL
  console.log('\n\n=== Testing Download with Cleaned URL ===\n');
  const response = await fetch(cleanedUrl);
  console.log(`Status: ${response.status} ${response.statusText}`);

  if (response.ok) {
    const contentType = response.headers.get('content-type');
    const contentLength = response.headers.get('content-length');
    console.log(`✅ Content-Type: ${contentType}`);
    console.log(`✅ Content-Length: ${contentLength} bytes`);

    const arrayBuffer = await response.arrayBuffer();
    console.log(`✅ Downloaded: ${arrayBuffer.byteLength} bytes`);
    console.log('\n✅ SUCCESS: Cleaned URL works!\n');
  } else {
    const errorText = await response.text();
    console.log(`❌ Error: ${errorText}\n`);
  }
}

testCleanedUrl().catch(console.error);
