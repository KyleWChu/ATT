/**
 * Test Message URL
 *
 * Fetches a message from the database and tests its presigned URL
 */

const mongoose = require('mongoose');
const axios = require('axios');
require('dotenv').config();

// MongoDB connection
const MONGODB_URI = process.env.MONGODB_URI;

// Message schema (simplified)
const messageSchema = new mongoose.Schema({
  messageID: String,
  groupID: String,
  senderID: String,
  audioKey: String,
  duration: Number,
  timestamp: Date,
  expiresAt: Date,
  playedBy: [String],
}, { timestamps: true });

const VoiceMessage = mongoose.model('VoiceMessage', messageSchema);

async function testMessageUrl() {
  console.log('\n╔════════════════════════════════════════════════════════╗');
  console.log('║          TEST MESSAGE URL                              ║');
  console.log('╚════════════════════════════════════════════════════════╝\n');

  try {
    // Connect to MongoDB
    console.log('Connecting to MongoDB...');
    await mongoose.connect(MONGODB_URI);
    console.log('✅ Connected to MongoDB\n');

    // Find the most recent message
    console.log('Finding recent message...');
    const message = await VoiceMessage.findOne().sort({ createdAt: -1 });

    if (!message) {
      console.log('❌ No messages found in database');
      process.exit(1);
    }

    console.log('✅ Found message:');
    console.log(`   MessageID: ${message.messageID}`);
    console.log(`   GroupID: ${message.groupID}`);
    console.log(`   AudioKey: ${message.audioKey}`);
    console.log(`   Duration: ${message.duration}s`);
    console.log(`   Created: ${message.createdAt}`);
    console.log();

    // Generate presigned URL using AWS SDK directly
    const { S3Client, GetObjectCommand } = require('@aws-sdk/client-s3');
    const { getSignedUrl } = require('@aws-sdk/s3-request-presigner');

    const s3Client = new S3Client({
      region: process.env.AWS_REGION,
      credentials: {
        accessKeyId: process.env.AWS_ACCESS_KEY_ID,
        secretAccessKey: process.env.AWS_SECRET_ACCESS_KEY,
      },
      requestChecksumCalculation: 'WHEN_REQUIRED',
      responseChecksumValidation: 'WHEN_REQUIRED',
    });

    console.log('Generating presigned GET URL...');
    const command = new GetObjectCommand({
      Bucket: process.env.S3_BUCKET_NAME,
      Key: message.audioKey,
    });

    const audioUrl = await getSignedUrl(s3Client, command, {
      expiresIn: 3600,
      signableHeaders: new Set(['host']),
      unhoistableHeaders: new Set(['x-amz-checksum-mode', 'x-amz-content-sha256', 'x-id']),
    });

    console.log('✅ Presigned URL generated:');
    console.log(`   Length: ${audioUrl.length} characters`);
    console.log(`   URL: ${audioUrl}\n`);

    // Parse URL to check components
    const url = new URL(audioUrl);
    console.log('URL Components:');
    console.log(`   Protocol: ${url.protocol}`);
    console.log(`   Host: ${url.hostname}`);
    console.log(`   Path: ${url.pathname}`);
    console.log(`   Query Parameters:`);
    url.searchParams.forEach((value, key) => {
      console.log(`      ${key}: ${value.substring(0, 50)}${value.length > 50 ? '...' : ''}`);
    });
    console.log();

    // Test download with axios (HEAD request to check headers)
    console.log('Testing URL with HEAD request...');
    const headResponse = await axios.head(audioUrl);
    console.log('✅ HEAD request successful:');
    console.log(`   Status: ${headResponse.status}`);
    console.log(`   Content-Type: ${headResponse.headers['content-type']}`);
    console.log(`   Content-Length: ${headResponse.headers['content-length']} bytes`);
    console.log(`   ETag: ${headResponse.headers['etag']}`);
    console.log(`   Accept-Ranges: ${headResponse.headers['accept-ranges']}`);
    console.log();

    // Test actual download
    console.log('Testing URL with GET request...');
    const getResponse = await axios.get(audioUrl, { responseType: 'arraybuffer' });
    console.log('✅ GET request successful:');
    console.log(`   Downloaded: ${getResponse.data.byteLength} bytes`);
    console.log();

    console.log('╔════════════════════════════════════════════════════════╗');
    console.log('║          URL IS VALID ✅                                ║');
    console.log('╚════════════════════════════════════════════════════════╝\n');

    console.log('The URL works with HTTP clients.');
    console.log('If iOS player fails, it may be an issue with:');
    console.log('  1. Query parameters in the URL');
    console.log('  2. Response headers from S3');
    console.log('  3. Audio format compatibility');
    console.log('  4. TrackPlayer URL handling\n');

    await mongoose.disconnect();

  } catch (error) {
    console.error('❌ Error:', error.message);
    console.error(error.stack);
    process.exit(1);
  }
}

testMessageUrl();
