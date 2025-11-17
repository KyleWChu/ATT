/**
 * Play All Feature Tests
 *
 * Tests for GET /groups/:groupId/unheard endpoint
 * - Unheard messages are returned
 * - Played messages are excluded
 * - Expired messages are excluded
 */

import express, { Application } from 'express';
import { authenticatedGet, authenticatedPost, authenticatedPut, TEST_USERS, cleanupTestData, createTestGroup } from './helpers';
import messagesRouter from '../src/routes/messages';
import { VoiceMessage } from '../src/models/VoiceMessage';

// Mock S3 service to avoid real AWS calls
jest.mock('../src/services/s3');

describe('Play All Feature', () => {
  let app: Application;

  beforeAll(() => {
    // Create Express app with messages router
    app = express();
    app.use(express.json());
    app.use(messagesRouter);
  });

  afterEach(async () => {
    // Clean up test data after each test
    await cleanupTestData();
  });

  describe('GET /groups/:groupId/unheard - Unheard Messages', () => {
    it('should return unheard messages for the user', async () => {
      // Create a test group with USER_1 and USER_2
      const group = await createTestGroup('Test Group', TEST_USERS.USER_1.userID, [TEST_USERS.USER_2.userID]);

      // USER_2 creates a message
      const uploadResponse = await authenticatedPost(
        app,
        '/messages/upload',
        { groupID: group.groupID },
        TEST_USERS.USER_2.token
      );

      await authenticatedPost(
        app,
        '/messages',
        {
          groupID: group.groupID,
          messageID: uploadResponse.body.messageID,
          duration: 30,
        },
        TEST_USERS.USER_2.token
      );

      // USER_1 should see this message as unheard
      const response = await authenticatedGet(app, `/groups/${group.groupID}/unheard`, TEST_USERS.USER_1.token);

      expect(response.status).toBe(200);
      expect(response.body.messages).toHaveLength(1);
      expect(response.body.messages[0]).toMatchObject({
        senderID: TEST_USERS.USER_2.userID,
        senderPhoneNumber: TEST_USERS.USER_2.phoneNumber,
        duration: 30,
      });

      // Verify message has all required fields
      expect(response.body.messages[0]).toHaveProperty('messageID');
      expect(response.body.messages[0]).toHaveProperty('audioUrl');
      expect(response.body.messages[0]).toHaveProperty('timestamp');
      expect(response.body.messages[0]).toHaveProperty('expiresAt');
    });

    it('should exclude played messages from unheard list', async () => {
      // Create a test group
      const group = await createTestGroup('Test Group', TEST_USERS.USER_1.userID, [TEST_USERS.USER_2.userID]);

      // USER_2 creates two messages
      const upload1 = await authenticatedPost(
        app,
        '/messages/upload',
        { groupID: group.groupID },
        TEST_USERS.USER_2.token
      );

      const create1 = await authenticatedPost(
        app,
        '/messages',
        {
          groupID: group.groupID,
          messageID: upload1.body.messageID,
          duration: 30,
        },
        TEST_USERS.USER_2.token
      );

      const upload2 = await authenticatedPost(
        app,
        '/messages/upload',
        { groupID: group.groupID },
        TEST_USERS.USER_2.token
      );

      await authenticatedPost(
        app,
        '/messages',
        {
          groupID: group.groupID,
          messageID: upload2.body.messageID,
          duration: 45,
        },
        TEST_USERS.USER_2.token
      );

      // USER_1 marks the first message as played
      await authenticatedPut(app, `/messages/${create1.body.message.messageID}/played`, {}, TEST_USERS.USER_1.token);

      // USER_1 should now see only 1 unheard message (the second one)
      const response = await authenticatedGet(app, `/groups/${group.groupID}/unheard`, TEST_USERS.USER_1.token);

      expect(response.status).toBe(200);
      expect(response.body.messages).toHaveLength(1);
      expect(response.body.messages[0].duration).toBe(45); // Second message
    });

    it('should exclude expired messages from unheard list', async () => {
      // Create a test group
      const group = await createTestGroup('Test Group', TEST_USERS.USER_1.userID, [TEST_USERS.USER_2.userID]);

      // Create an expired message (direct MongoDB insertion to control expiresAt)
      const expiredDate = new Date();
      expiredDate.setHours(expiredDate.getHours() - 1); // 1 hour ago (expired)

      const expiredMessage = await VoiceMessage.create({
        groupID: group.groupID,
        senderID: TEST_USERS.USER_2.userID,
        audioKey: `audio/${group.groupID}/expired-message.m4a`,
        duration: 30,
        expiresAt: expiredDate, // Expired
        playedBy: [],
      });

      // Create a valid (non-expired) message
      const validDate = new Date();
      validDate.setHours(validDate.getHours() + 24); // 24 hours from now

      const validMessage = await VoiceMessage.create({
        groupID: group.groupID,
        senderID: TEST_USERS.USER_2.userID,
        audioKey: `audio/${group.groupID}/valid-message.m4a`,
        duration: 45,
        expiresAt: validDate, // Not expired
        playedBy: [],
      });

      // USER_1 should only see the valid message
      const response = await authenticatedGet(app, `/groups/${group.groupID}/unheard`, TEST_USERS.USER_1.token);

      expect(response.status).toBe(200);
      expect(response.body.messages).toHaveLength(1);
      expect(response.body.messages[0].duration).toBe(45); // Valid message
      expect(response.body.messages[0].messageID).toBe(validMessage.messageID);
    });
  });
});
