/**
 * Test Script: Check What AWS Credentials the Backend is Using
 *
 * This script mimics how the backend loads credentials and tests them.
 */

require('dotenv').config();
const { S3Client, GetObjectCommand, PutObjectCommand } = require('@aws-sdk/client-s3');
const { getSignedUrl } = require('@aws-sdk/s3-request-presigner');
const { STSClient, GetCallerIdentityCommand } = require('@aws-sdk/client-sts');

console.log('═══════════════════════════════════════════════════════════════');
console.log('  Backend AWS Credentials Test');
console.log('═══════════════════════════════════════════════════════════════\n');

// Step 1: Show what credentials are loaded
console.log('📋 Step 1: Credentials Loaded from Environment');
console.log('─────────────────────────────────────────────────────────────');
console.log('AWS_REGION:', process.env.AWS_REGION || '❌ NOT SET');
console.log('AWS_ACCESS_KEY_ID:', process.env.AWS_ACCESS_KEY_ID ?
  `${process.env.AWS_ACCESS_KEY_ID.substring(0, 10)}... (${process.env.AWS_ACCESS_KEY_ID.length} chars)` :
  '❌ NOT SET');
console.log('AWS_SECRET_ACCESS_KEY:', process.env.AWS_SECRET_ACCESS_KEY ?
  `${'*'.repeat(20)}... (${process.env.AWS_SECRET_ACCESS_KEY.length} chars)` :
  '❌ NOT SET');
console.log('S3_BUCKET_NAME:', process.env.S3_BUCKET_NAME || '❌ NOT SET');
console.log('');

// Step 2: Check which IAM user these credentials belong to
console.log('📋 Step 2: IAM User Identity Check');
console.log('─────────────────────────────────────────────────────────────');

(async () => {
  try {
    const stsClient = new STSClient({
      region: process.env.AWS_REGION,
      credentials: {
        accessKeyId: process.env.AWS_ACCESS_KEY_ID,
        secretAccessKey: process.env.AWS_SECRET_ACCESS_KEY,
      },
    });

    const identity = await stsClient.send(new GetCallerIdentityCommand({}));

    console.log('✅ Credentials are valid!');
    console.log('User ID:', identity.UserId);
    console.log('Account:', identity.Account);
    console.log('ARN:', identity.Arn);

    const expectedUser = 'att-backend-s3-user';
    if (identity.Arn.includes(expectedUser)) {
      console.log(`✅ Using CORRECT user: ${expectedUser}`);
    } else {
      console.log(`❌ Using WRONG user! Expected: ${expectedUser}`);
      console.log(`   Got: ${identity.Arn}`);
    }
    console.log('');

    // Step 3: Test presigned URL generation
    console.log('📋 Step 3: Test Presigned URL Generation');
    console.log('─────────────────────────────────────────────────────────────');

    const s3Client = new S3Client({
      region: process.env.AWS_REGION,
      credentials: {
        accessKeyId: process.env.AWS_ACCESS_KEY_ID,
        secretAccessKey: process.env.AWS_SECRET_ACCESS_KEY,
      },
    });

    // Test PUT URL (upload)
    const putCommand = new PutObjectCommand({
      Bucket: process.env.S3_BUCKET_NAME,
      Key: 'audio/test-group/test-message.m4a',
    });

    const putUrl = await getSignedUrl(s3Client, putCommand, { expiresIn: 900 });
    console.log('✅ Generated PUT URL successfully');
    console.log(`   Length: ${putUrl.length} chars`);
    console.log(`   Preview: ${putUrl.substring(0, 100)}...`);
    console.log('');

    // Test GET URL (download)
    const getCommand = new GetObjectCommand({
      Bucket: process.env.S3_BUCKET_NAME,
      Key: 'audio/test-group/test-message.m4a',
    });

    const getUrl = await getSignedUrl(s3Client, getCommand, { expiresIn: 3600 });
    console.log('✅ Generated GET URL successfully');
    console.log(`   Length: ${getUrl.length} chars`);
    console.log(`   Preview: ${getUrl.substring(0, 100)}...`);
    console.log('');

    // Step 4: Test actual S3 access
    console.log('📋 Step 4: Test Real S3 File Access');
    console.log('─────────────────────────────────────────────────────────────');

    // Try to find an actual file in the bucket
    const { ListObjectsV2Command } = require('@aws-sdk/client-s3');
    const listCommand = new ListObjectsV2Command({
      Bucket: process.env.S3_BUCKET_NAME,
      Prefix: 'audio/',
      MaxKeys: 1,
    });

    const listResult = await s3Client.send(listCommand);

    if (listResult.Contents && listResult.Contents.length > 0) {
      const testFile = listResult.Contents[0].Key;
      console.log(`✅ Found test file: ${testFile}`);

      // Generate GET URL for this real file
      const realGetCommand = new GetObjectCommand({
        Bucket: process.env.S3_BUCKET_NAME,
        Key: testFile,
      });

      const realGetUrl = await getSignedUrl(s3Client, realGetCommand, { expiresIn: 3600 });
      console.log('✅ Generated presigned GET URL for real file');
      console.log('');

      // Test the URL with fetch
      console.log('📋 Step 5: Test URL with HTTP Request');
      console.log('─────────────────────────────────────────────────────────────');

      const response = await fetch(realGetUrl, { method: 'HEAD' });

      if (response.ok) {
        console.log(`✅✅✅ SUCCESS! HTTP ${response.status} - The presigned URL works!`);
        console.log('   Content-Length:', response.headers.get('content-length'));
        console.log('   Content-Type:', response.headers.get('content-type'));
        console.log('');
        console.log('🎉 THE BACKEND CREDENTIALS ARE WORKING CORRECTLY!');
      } else {
        console.log(`❌❌❌ FAILED! HTTP ${response.status} - Presigned URL doesn't work`);
        console.log('   Status:', response.status, response.statusText);
        console.log('');
        console.log('🚨 THE BACKEND IS USING CREDENTIALS WITHOUT S3 GET PERMISSION');
        console.log('   OR there is another issue with IAM/S3 configuration');
      }
    } else {
      console.log('⚠️  No files found in bucket. Upload a voice message first.');
    }

  } catch (error) {
    console.error('❌ Error:', error.message);
    console.error('');
    console.error('This could mean:');
    console.error('1. AWS credentials in .env are invalid');
    console.error('2. .env file is not being loaded');
    console.error('3. Network connectivity issues');
    console.error('4. AWS region is incorrect');
  }

  console.log('');
  console.log('═══════════════════════════════════════════════════════════════');
})();
