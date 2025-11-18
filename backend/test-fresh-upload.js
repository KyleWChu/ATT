require('dotenv').config();
const { S3Client, PutObjectCommand, GetObjectCommand } = require('@aws-sdk/client-s3');
const { getSignedUrl } = require('@aws-sdk/s3-request-presigner');

(async () => {
  console.log('═══════════════════════════════════════════════════════════════');
  console.log('  Test Fresh Upload with Current Credentials');
  console.log('═══════════════════════════════════════════════════════════════\n');

  const s3Client = new S3Client({
    region: process.env.AWS_REGION,
    credentials: {
      accessKeyId: process.env.AWS_ACCESS_KEY_ID,
      secretAccessKey: process.env.AWS_SECRET_ACCESS_KEY,
    },
  });

  const testKey = `audio/test-fresh-${Date.now()}/test-message.m4a`;
  const testContent = 'This is test audio content';

  console.log('📋 Step 1: Upload a fresh test file');
  console.log('─────────────────────────────────────────────────────────────');
  console.log('Key:', testKey);
  console.log('Uploading...');

  try {
    const putCommand = new PutObjectCommand({
      Bucket: process.env.S3_BUCKET_NAME,
      Key: testKey,
      Body: testContent,
      ContentType: 'audio/mp4',
    });

    await s3Client.send(putCommand);
    console.log('✅ Upload successful!');
    console.log('');

    // Step 2: Try direct GetObject
    console.log('📋 Step 2: Test Direct GetObject');
    console.log('─────────────────────────────────────────────────────────────');

    const getCommand = new GetObjectCommand({
      Bucket: process.env.S3_BUCKET_NAME,
      Key: testKey,
    });

    const directResult = await s3Client.send(getCommand);
    console.log('✅ Direct GetObject works!');
    console.log('Content-Length:', directResult.ContentLength);
    console.log('');

    // Step 3: Generate presigned URL
    console.log('📋 Step 3: Generate Presigned GET URL');
    console.log('─────────────────────────────────────────────────────────────');

    const presignedUrl = await getSignedUrl(s3Client, getCommand, { expiresIn: 3600 });
    console.log('✅ Generated presigned URL');
    console.log('URL (first 100 chars):', presignedUrl.substring(0, 100) + '...');
    console.log('');

    // Step 4: Test the presigned URL
    console.log('📋 Step 4: Test Presigned URL');
    console.log('─────────────────────────────────────────────────────────────');

    const response = await fetch(presignedUrl);

    if (response.ok) {
      const body = await response.text();
      console.log('✅✅✅ SUCCESS! Presigned URL works!');
      console.log('HTTP Status:', response.status);
      console.log('Content:', body);
      console.log('');
      console.log('🎉🎉🎉 THE PROBLEM WAS OLD FILES UPLOADED WITH WRONG CREDENTIALS! 🎉🎉🎉');
      console.log('');
      console.log('SOLUTION: Record a NEW voice message in your app.');
      console.log('The new message will be uploaded with the correct credentials.');
      console.log('Play All should work with the new message!');
    } else {
      console.log('❌❌❌ FAILED! Presigned URL still returns 403');
      console.log('HTTP Status:', response.status, response.statusText);
      console.log('');
      console.log('This means there is a deeper issue beyond file ownership.');
      console.log('We need to investigate further...');
    }

  } catch (error) {
    console.error('❌ Error:', error.message);
  }

  console.log('');
  console.log('═══════════════════════════════════════════════════════════════');
})();
