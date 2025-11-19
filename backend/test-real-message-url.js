/**
 * Test Real Message URL
 *
 * This script fetches actual messages from the database and tests their URLs
 */

const mongoose = require('mongoose');
const { S3Client, GetObjectCommand } = require('@aws-sdk/client-s3');
const { getSignedUrl } = require('@aws-sdk/s3-request-presigner');
require('dotenv').config();

const MONGODB_URI = process.env.MONGODB_URI;
const AWS_REGION = process.env.AWS_REGION;
const AWS_ACCESS_KEY_ID = process.env.AWS_ACCESS_KEY_ID;
const AWS_SECRET_ACCESS_KEY = process.env.AWS_SECRET_ACCESS_KEY;
const S3_BUCKET_NAME = process.env.S3_BUCKET_NAME;

// Initialize S3 client with the fix
const s3Client = new S3Client({
  region: AWS_REGION,
  credentials: {
    accessKeyId: AWS_ACCESS_KEY_ID,
    secretAccessKey: AWS_SECRET_ACCESS_KEY,
  },
  requestChecksumCalculation: 'WHEN_REQUIRED', // Critical fix
});

async function testRealMessages() {
  console.log('\n╔════════════════════════════════════════════════════════╗');
  console.log('║     TESTING REAL MESSAGE URLS FROM DATABASE            ║');
  console.log('╚════════════════════════════════════════════════════════╝\n');

  try {
    // Connect to MongoDB
    console.log('Connecting to MongoDB...');
    await mongoose.connect(MONGODB_URI);
    console.log('✅ Connected to MongoDB\n');

    // Define schema
    const VoiceMessageSchema = new mongoose.Schema({
      messageID: String,
      groupID: String,
      senderID: String,
      audioKey: String,
      duration: Number,
      timestamp: Date,
      expiresAt: Date,
    }, { collection: 'voicemessages' });

    const VoiceMessage = mongoose.model('VoiceMessage', VoiceMessageSchema);

    // Get recent messages
    const messages = await VoiceMessage.find({
      expiresAt: { $gt: new Date() }
    })
      .sort({ timestamp: -1 })
      .limit(5);

    console.log(`Found ${messages.length} active messages\n`);

    if (messages.length === 0) {
      console.log('⚠️  No active messages found. Create a message in the app first.\n');
      await mongoose.disconnect();
      return;
    }

    // Test each message
    for (const msg of messages) {
      console.log('═════════════════════════════════════════════════════════');
      console.log(`Message ID: ${msg.messageID}`);
      console.log(`Group ID: ${msg.groupID}`);
      console.log(`Audio Key: ${msg.audioKey}`);
      console.log(`Duration: ${msg.duration}s`);
      console.log(`Expires: ${msg.expiresAt.toISOString()}`);

      // Generate presigned URL (same way backend does it)
      try {
        const command = new GetObjectCommand({
          Bucket: S3_BUCKET_NAME,
          Key: msg.audioKey,
        });

        const presignedUrl = await getSignedUrl(s3Client, command, {
          expiresIn: 3600, // 60 minutes
        });

        console.log('\n✅ Generated presigned URL:');
        console.log(presignedUrl);
        console.log(`\nURL Length: ${presignedUrl.length} characters`);

        // Parse URL components
        const url = new URL(presignedUrl);
        console.log('\nURL Analysis:');
        console.log(`  Protocol: ${url.protocol}`);
        console.log(`  Hostname: ${url.hostname}`);
        console.log(`  Pathname: ${url.pathname}`);
        console.log(`  Has signature: ${url.searchParams.has('X-Amz-Signature')}`);
        console.log(`  Expires in: ${url.searchParams.get('X-Amz-Expires')}s`);

        // Test download with fetch
        console.log('\n⏳ Testing download...');
        const response = await fetch(presignedUrl);

        console.log(`  Status: ${response.status} ${response.statusText}`);

        if (response.ok) {
          const contentType = response.headers.get('content-type');
          const contentLength = response.headers.get('content-length');
          console.log(`  ✅ Content-Type: ${contentType}`);
          console.log(`  ✅ Content-Length: ${contentLength} bytes`);

          // Download a bit to verify
          const arrayBuffer = await response.arrayBuffer();
          console.log(`  ✅ Downloaded: ${arrayBuffer.byteLength} bytes`);

          // Save to temp file for manual testing
          const fs = require('fs');
          const testFile = `/tmp/test-audio-${msg.messageID}.m4a`;
          fs.writeFileSync(testFile, Buffer.from(arrayBuffer));
          console.log(`  ✅ Saved to: ${testFile}`);
          console.log(`  💡 Test with: afplay ${testFile}`);
        } else {
          const errorText = await response.text();
          console.log(`  ❌ Error: ${errorText}`);
        }

      } catch (error) {
        console.error('\n❌ Error generating/testing URL:', error.message);
      }

      console.log('');
    }

    console.log('\n╔════════════════════════════════════════════════════════╗');
    console.log('║     TESTING COMPLETE                                    ║');
    console.log('╚════════════════════════════════════════════════════════╝\n');

    await mongoose.disconnect();

  } catch (error) {
    console.error('❌ Error:', error);
    process.exit(1);
  }
}

testRealMessages().catch(console.error);
