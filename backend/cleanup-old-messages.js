/**
 * Cleanup Script: Delete All Voice Messages (MongoDB + S3)
 *
 * This removes all old messages that were uploaded with wrong credentials.
 * After running this, record new messages - they will work with Play All.
 */

require('dotenv').config();
const mongoose = require('mongoose');
const { S3Client, ListObjectsV2Command, DeleteObjectsCommand } = require('@aws-sdk/client-s3');

// Import models
require('./src/models/VoiceMessage');
const VoiceMessage = mongoose.model('VoiceMessage');

async function cleanup() {
  console.log('═══════════════════════════════════════════════════════════════');
  console.log('  Voice Messages Cleanup Script');
  console.log('═══════════════════════════════════════════════════════════════\n');

  try {
    // Connect to MongoDB
    console.log('📋 Step 1: Connect to MongoDB');
    console.log('─────────────────────────────────────────────────────────────');
    await mongoose.connect(process.env.MONGODB_URI);
    console.log('✅ Connected to MongoDB');
    console.log('');

    // Count messages
    console.log('📋 Step 2: Count Voice Messages');
    console.log('─────────────────────────────────────────────────────────────');
    const messageCount = await VoiceMessage.countDocuments();
    console.log(`Found ${messageCount} voice messages in database`);
    console.log('');

    // Delete from MongoDB
    console.log('📋 Step 3: Delete Messages from MongoDB');
    console.log('─────────────────────────────────────────────────────────────');
    const deleteResult = await VoiceMessage.deleteMany({});
    console.log(`✅ Deleted ${deleteResult.deletedCount} messages from MongoDB`);
    console.log('');

    // Delete from S3
    console.log('📋 Step 4: Delete Audio Files from S3');
    console.log('─────────────────────────────────────────────────────────────');

    const s3Client = new S3Client({
      region: process.env.AWS_REGION,
      credentials: {
        accessKeyId: process.env.AWS_ACCESS_KEY_ID,
        secretAccessKey: process.env.AWS_SECRET_ACCESS_KEY,
      },
    });

    // List all objects in audio/ prefix
    const listCommand = new ListObjectsV2Command({
      Bucket: process.env.S3_BUCKET_NAME,
      Prefix: 'audio/',
    });

    const listResult = await s3Client.send(listCommand);

    if (listResult.Contents && listResult.Contents.length > 0) {
      console.log(`Found ${listResult.Contents.length} audio files in S3`);

      // Delete all objects
      const objectsToDelete = listResult.Contents.map(obj => ({ Key: obj.Key }));

      const deleteCommand = new DeleteObjectsCommand({
        Bucket: process.env.S3_BUCKET_NAME,
        Delete: {
          Objects: objectsToDelete,
        },
      });

      const deleteS3Result = await s3Client.send(deleteCommand);
      console.log(`✅ Deleted ${deleteS3Result.Deleted?.length || 0} files from S3`);

      if (deleteS3Result.Errors && deleteS3Result.Errors.length > 0) {
        console.log(`⚠️  ${deleteS3Result.Errors.length} files failed to delete:`);
        deleteS3Result.Errors.forEach(err => {
          console.log(`   - ${err.Key}: ${err.Message}`);
        });
      }
    } else {
      console.log('No audio files found in S3');
    }

    console.log('');
    console.log('═══════════════════════════════════════════════════════════════');
    console.log('✅ Cleanup Complete!');
    console.log('');
    console.log('Next steps:');
    console.log('1. Record a NEW voice message in your app');
    console.log('2. Try Play All - it should work now!');
    console.log('3. The new message will be uploaded with correct credentials');
    console.log('═══════════════════════════════════════════════════════════════');

  } catch (error) {
    console.error('❌ Error during cleanup:', error.message);
  } finally {
    await mongoose.connection.close();
    console.log('\n📋 Disconnected from MongoDB');
  }
}

cleanup();
