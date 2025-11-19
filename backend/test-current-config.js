/**
 * Test Current S3 URL Configuration
 *
 * Shows exactly what URL structure is generated with current settings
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
  forcePathStyle: false,
});

async function testCurrentConfig() {
  const testKey = 'audio/7717d881-07ac-41ac-89dc-f38dde685125/508c9c4d-f760-4e1d-9ea4-7bf7c7a01b02.m4a';

  console.log('\n╔════════════════════════════════════════════════════════╗');
  console.log('║          CURRENT URL CONFIGURATION TEST               ║');
  console.log('╚════════════════════════════════════════════════════════╝\n');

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
  console.log(`\nURL Length: ${presignedUrl.length} characters\n`);

  // Parse URL components
  const url = new URL(presignedUrl);
  console.log('Query Parameters:');
  url.searchParams.forEach((value, key) => {
    console.log(`  ${key}: ${value.substring(0, 60)}${value.length > 60 ? '...' : ''}`);
  });

  // Check for problematic parameters
  console.log('\n📊 Compatibility Checks:');
  const hasChecksumMode = presignedUrl.includes('x-amz-checksum-mode');
  const hasXId = presignedUrl.includes('x-id=');
  const hasContentSha = presignedUrl.includes('X-Amz-Content-Sha256');

  console.log(`  x-amz-checksum-mode: ${hasChecksumMode ? '❌ PRESENT (BAD)' : '✅ NOT PRESENT (GOOD)'}`);
  console.log(`  x-id: ${hasXId ? '⚠️  PRESENT (acceptable)' : '✅ NOT PRESENT'}`);
  console.log(`  X-Amz-Content-Sha256: ${hasContentSha ? '❌ PRESENT (MAY BREAK iOS)' : '✅ NOT PRESENT (GOOD)'}`);

  // Test if URL actually works
  console.log('\n🔍 Testing URL with HTTP request...');
  try {
    const axios = require('axios');
    const response = await axios.head(presignedUrl);
    console.log(`  Status: ${response.status} ${response.statusText} ✅`);
    console.log(`  Content-Type: ${response.headers['content-type']}`);
    console.log(`  Content-Length: ${response.headers['content-length']} bytes`);
  } catch (error) {
    console.log(`  ❌ HTTP Error: ${error.response?.status || error.message}`);
  }

  console.log('\n╚════════════════════════════════════════════════════════╝\n');
}

testCurrentConfig().catch(console.error);
