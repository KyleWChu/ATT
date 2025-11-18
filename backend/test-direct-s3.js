require('dotenv').config();
const { S3Client, GetObjectCommand } = require('@aws-sdk/client-s3');

(async () => {
  console.log('Testing DIRECT S3 GetObject (not presigned URL)...\n');

  const s3Client = new S3Client({
    region: process.env.AWS_REGION,
    credentials: {
      accessKeyId: process.env.AWS_ACCESS_KEY_ID,
      secretAccessKey: process.env.AWS_SECRET_ACCESS_KEY,
    },
  });

  try {
    const command = new GetObjectCommand({
      Bucket: process.env.S3_BUCKET_NAME,
      Key: 'audio/a2f5c0f7-7c2d-4dca-b9e0-effdb4197625/4b2f90a3-f3ff-4a95-9aa2-251a0bad22b6.m4a',
    });

    console.log('Attempting to get object directly using SDK...');
    const response = await s3Client.send(command);

    console.log('✅✅✅ SUCCESS! Direct GetObject works!');
    console.log('Content-Length:', response.ContentLength);
    console.log('Content-Type:', response.ContentType);
    console.log('\nThis means the IAM permissions ARE working,');
    console.log('but there is something wrong with PRESIGNED URLS specifically.');

  } catch (error) {
    console.log('❌❌❌ FAILED! Direct GetObject also returns 403');
    console.log('Error:', error.message);
    console.log('Code:', error.Code);
    console.log('\nThis means there is a deeper IAM/S3 permission issue,');
    console.log('not specific to presigned URLs.');
  }
})();
