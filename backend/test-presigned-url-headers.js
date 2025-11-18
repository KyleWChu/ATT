require('dotenv').config();
const { S3Client, GetObjectCommand } = require('@aws-sdk/client-s3');
const { getSignedUrl } = require('@aws-sdk/s3-request-presigner');

(async () => {
  console.log('═══════════════════════════════════════════════════════════════');
  console.log('  Presigned URL Header/Signature Analysis');
  console.log('═══════════════════════════════════════════════════════════════\n');

  const s3Client = new S3Client({
    region: process.env.AWS_REGION,
    credentials: {
      accessKeyId: process.env.AWS_ACCESS_KEY_ID,
      secretAccessKey: process.env.AWS_SECRET_ACCESS_KEY,
    },
  });

  const testKey = 'audio/a2f5c0f7-7c2d-4dca-b9e0-effdb4197625/4b2f90a3-f3ff-4a95-9aa2-251a0bad22b6.m4a';

  console.log('📋 Test 1: Basic GET URL (what we\'ve been using)');
  console.log('─────────────────────────────────────────────────────────────');
  const command1 = new GetObjectCommand({
    Bucket: process.env.S3_BUCKET_NAME,
    Key: testKey,
  });

  const url1 = await getSignedUrl(s3Client, command1, { expiresIn: 3600 });
  console.log('URL:', url1);
  console.log('');

  const response1 = await fetch(url1, { method: 'HEAD' });
  console.log('Result:', response1.status, response1.statusText);
  console.log('');

  // Test 2: Try with explicit server-side encryption headers
  console.log('📋 Test 2: GET URL with SSE-S3 header');
  console.log('─────────────────────────────────────────────────────────────');
  const command2 = new GetObjectCommand({
    Bucket: process.env.S3_BUCKET_NAME,
    Key: testKey,
    ServerSideEncryption: 'AES256',
  });

  const url2 = await getSignedUrl(s3Client, command2, { expiresIn: 3600 });
  console.log('URL:', url2);
  console.log('');

  const response2 = await fetch(url2, { method: 'HEAD' });
  console.log('Result:', response2.status, response2.statusText);
  console.log('');

  // Test 3: Try without any query parameters to see what AWS returns
  console.log('📋 Test 3: Analyzing URL structure');
  console.log('─────────────────────────────────────────────────────────────');

  // Parse the URL to see what's in it
  const urlObj = new URL(url1);
  console.log('Host:', urlObj.host);
  console.log('Path:', urlObj.pathname);
  console.log('Query params:');
  urlObj.searchParams.forEach((value, key) => {
    if (key === 'X-Amz-Signature') {
      console.log(`  ${key}: ${value.substring(0, 20)}...`);
    } else {
      console.log(`  ${key}: ${value}`);
    }
  });
  console.log('');

  // Test 4: Compare to a working PUT URL
  console.log('📋 Test 4: Compare with working PUT URL');
  console.log('─────────────────────────────────────────────────────────────');
  const { PutObjectCommand } = require('@aws-sdk/client-s3');
  const putCommand = new PutObjectCommand({
    Bucket: process.env.S3_BUCKET_NAME,
    Key: 'audio/test-group/test-message.m4a',
  });

  const putUrl = await getSignedUrl(s3Client, putCommand, { expiresIn: 900 });
  const putUrlObj = new URL(putUrl);

  console.log('PUT URL Query params:');
  putUrlObj.searchParams.forEach((value, key) => {
    if (key === 'X-Amz-Signature') {
      console.log(`  ${key}: ${value.substring(0, 20)}...`);
    } else {
      console.log(`  ${key}: ${value}`);
    }
  });

  console.log('');
  console.log('═══════════════════════════════════════════════════════════════');
})();
