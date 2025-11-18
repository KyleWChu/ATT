/**
 * Quick Script: Mark Old Broken Messages as Played
 *
 * This marks all existing messages in the group as "played" for both users,
 * so they won't appear in the "Play All" unheard messages list.
 *
 * This allows us to test Play All with only fresh messages that have:
 * - Correct audio format (AAC without PCM)
 * - Valid presigned URLs (generated with s3:HeadObject permission)
 */

const mongoose = require('mongoose');

// Connect to MongoDB
const MONGO_URI = process.env.MONGO_URI || 'mongodb://127.0.0.1:27017/att-voice-messaging';

async function markAllMessagesAsPlayed() {
  try {
    console.log('Connecting to MongoDB...');
    await mongoose.connect(MONGO_URI);
    console.log('✅ Connected to MongoDB');

    // Get the VoiceMessage model
    const VoiceMessage = mongoose.model('VoiceMessage');

    // Find all messages in the test group
    const GROUP_ID = 'ce311c6b-30d5-450c-baa3-3155fdebb210';

    const messages = await VoiceMessage.find({ groupID: GROUP_ID });
    console.log(`\nFound ${messages.length} messages in group ${GROUP_ID}`);

    if (messages.length === 0) {
      console.log('No messages to update. Exiting.');
      await mongoose.disconnect();
      return;
    }

    // Mark all messages as played by both users
    for (const msg of messages) {
      console.log(`\nMarking message ${msg.messageID} as played...`);
      console.log(`  Sender: ${msg.senderID}`);
      console.log(`  Current playedBy: [${msg.playedBy.join(', ')}]`);

      // Add both user IDs to playedBy array if not already there
      const USER_1 = 'aab7accb-ddb1-4991-b23d-267e6a20b6a3'; // +11234567890
      const USER_2 = 'b0f5ecce-d8c0-4c32-b3c1-9e2d47aef21e'; // +15555550101

      const playedBySet = new Set(msg.playedBy);
      playedBySet.add(USER_1);
      playedBySet.add(USER_2);

      msg.playedBy = Array.from(playedBySet);
      await msg.save();

      console.log(`  Updated playedBy: [${msg.playedBy.join(', ')}]`);
      console.log('  ✅ Marked as played');
    }

    console.log(`\n✅ All ${messages.length} messages marked as played`);
    console.log('\nYou can now:');
    console.log('1. Record a new message');
    console.log('2. Switch users');
    console.log('3. Test Play All - it will only play the new message!');

    await mongoose.disconnect();
    console.log('\n✅ Disconnected from MongoDB');
  } catch (error) {
    console.error('❌ Error:', error);
    process.exit(1);
  }
}

// Run the script
markAllMessagesAsPlayed();
