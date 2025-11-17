/**
 * Check Database - Direct MongoDB Connection
 */

import mongoose from 'mongoose';

const MONGODB_URI = process.env.MONGODB_URI || 'mongodb://localhost:27017/att';

async function checkDatabase() {
  try {
    console.log('Connecting to MongoDB at:', MONGODB_URI);
    await mongoose.connect(MONGODB_URI);
    console.log('✅ Connected\n');

    // Check groups
    const groupsCollection = mongoose.connection.collection('groups');
    const groups = await groupsCollection.find({}).toArray();

    console.log(`Total groups: ${groups.length}\n`);

    groups.forEach((group: any) => {
      console.log('═'.repeat(80));
      console.log('groupID:', group.groupID);
      console.log('name:', group.name);
      console.log('members:', group.members?.map((m: any) => m.userID) || []);
      console.log('');
    });

    // Specifically check for Group 2
    const group2 = await groupsCollection.findOne({
      groupID: 'a2f5c0f7-7c2d-4dca-b9e0-effdb4197625'
    });

    if (group2) {
      console.log('\n✅ Group 2 EXISTS in database:');
      console.log('  groupID:', group2.groupID);
      console.log('  name:', group2.name);
      console.log('  members:', group2.members?.map((m: any) => m.userID));
    } else {
      console.log('\n❌ Group 2 NOT FOUND in database');
    }

    await mongoose.disconnect();
  } catch (error) {
    console.error('❌ Error:', error);
    process.exit(1);
  }
}

checkDatabase();
