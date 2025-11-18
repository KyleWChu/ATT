require('dotenv').config();
const { S3Client, GetObjectCommand } = require('@aws-sdk/client-s3');
const { getSignedUrl } = require('@aws-sdk/s3-request-presigner');

(async () => {
  console.log('Testing file uploaded via mobile app...\n');

  const s3Client = new S3Client({
    region: process.env.AWS_REGION,
    credentials: {
      accessKeyId: process.env.AWS_ACCESS_KEY_ID,
      secretAccessKey: process.env.AWS_SECRET_ACCESS_KEY,
    },
  });

  // This is the file that was just uploaded via mobile app
  const key = 'audio/2f1f8084-ef58-45a8-be5b-1abbd2afde30/6efdb26a-7272-4531-95b7-19344f23515f.m4a';

  console.log('File Key:', key);
  console.log('');

  // Test 1: Direct SDK GetObject
  console.log('Test 1: Direct SDK GetObject');
  console.log('───────────────────────────────');
  try {
    const getCommand = new GetObjectCommand({
      Bucket: process.env.S3_BUCKET_NAME,
      Key: key,
    });

    const response = await s3Client.send(getCommand);
    console.log('✅ Direct GetObject works!');
    console.log('Content-Length:', response.ContentLength);
    console.log('Content-Type:', response.ContentType);
    console.log('');

    // Test 2: Presigned GET URL
    console.log('Test 2: Presigned GET URL');
    console.log('───────────────────────────────');

    const presignedUrl = await getSignedUrl(s3Client, getCommand, { expiresIn: 3600 });
    console.log('Generated URL (first 100 chars):', presignedUrl.substring(0, 100) + '...');
    console.log('');

    const fetchResponse = await fetch(presignedUrl, { method: 'HEAD' });

    if (fetchResponse.ok) {
      console.log('✅ Presigned URL works!');
      console.log('HTTP Status:', fetchResponse.status);
      console.log('');
      console.log('🎉 The file uploaded via mobile app CAN be accessed!');
      console.log('This means the issue is NOT file ownership.');
      console.log('The issue must be something else...');
    } else {
      console.log('❌ Presigned URL fails!');
      console.log('HTTP Status:', fetchResponse.status);
      console.log('');
      console.log('🚨 Even though Direct GetObject works, presigned URL fails!');
      console.log('This suggests a presigned URL signing issue.');
    }

  } catch (error) {
    console.error('❌ Error:', error.message);
  }

  console.log('');
})();
