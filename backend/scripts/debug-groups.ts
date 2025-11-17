/**
 * Debug Groups Script
 *
 * Checks what groups exist in the database and their membership
 */

import mongoose from 'mongoose';
import { config } from '../src/config';
import { Group } from '../src/models/Group';

async function debugGroups() {
  try {
    console.log('Connecting to MongoDB...');
    await mongoose.connect(config.mongodb.uri);
    console.log('✅ Connected\n');

    const groups = await Group.find({});

    console.log(`Total groups: ${groups.length}\n`);

    groups.forEach((group) => {
      console.log('═'.repeat(80));
      console.log('groupID:', group.groupID);
      console.log('name:', group.name);
      console.log('createdBy:', group.createdBy);
      console.log('members:', group.members.map((m: any) => m.userID));
      console.log('');
    });

    await mongoose.disconnect();
    console.log('✅ Done');
  } catch (error) {
    console.error('❌ Error:', error);
    process.exit(1);
  }
}

debugGroups();
