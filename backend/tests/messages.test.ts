/**
 * Voice Message Tests
 *
 * Tests for message-related endpoints
 * - Get presigned upload URL
 * - Create message record
 * - List messages in a group
 * - Mark message as played
 */

import express, { Application } from 'express';
import {
  authenticatedPost,
  authenticatedGet,
  authenticatedPut,
  TEST_USERS,
  cleanupTestData,
  createTestGroup,
} from './helpers';
import messagesRouter from '../src/routes/messages';
import { VoiceMessage } from '../src/models/VoiceMessage';

// Mock S3 service to avoid real AWS calls
jest.mock('../src/services/s3');

describe('Voice Messages', () => {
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

  describe('POST /messages/upload - Get Presigned URL', () => {
    it('should generate presigned upload URL for group member', async () => {
      // Create a test group
      const group = await createTestGroup('Test Group', TEST_USERS.USER_1.userID, [TEST_USERS.USER_2.userID]);

      const response = await authenticatedPost(
        app,
        '/messages/upload',
        {
          groupID: group.groupID,
        },
        TEST_USERS.USER_1.token
      );

      expect(response.status).toBe(200);
      expect(response.body).toHaveProperty('uploadUrl');
      expect(response.body).toHaveProperty('messageID');
      expect(response.body).toHaveProperty('expiresIn', 900); // 15 minutes

      // Verify uploadUrl is a valid URL string
      expect(typeof response.body.uploadUrl).toBe('string');
      expect(response.body.uploadUrl).toContain('https://');
      expect(response.body.uploadUrl).toContain('.m4a');

      // Verify messageID is a valid UUID
      expect(response.body.messageID).toMatch(
        /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i
      );
    });
  });

  describe('POST /messages - Create Message', () => {
    it('should create message record after upload', async () => {
      // Create a test group
      const group = await createTestGroup('Test Group', TEST_USERS.USER_1.userID, [TEST_USERS.USER_2.userID]);

      // Get upload URL (to get a valid messageID)
      const uploadResponse = await authenticatedPost(
        app,
        '/messages/upload',
        {
          groupID: group.groupID,
        },
        TEST_USERS.USER_1.token
      );

      const messageID = uploadResponse.body.messageID;

      // Create message record (simulating completed S3 upload)
      const response = await authenticatedPost(
        app,
        '/messages',
        {
          groupID: group.groupID,
          messageID: messageID,
          duration: 45,
        },
        TEST_USERS.USER_1.token
      );

      expect(response.status).toBe(201);
      expect(response.body.message).toMatchObject({
        messageID: messageID,
        groupID: group.groupID,
        senderID: TEST_USERS.USER_1.userID,
        senderPhoneNumber: TEST_USERS.USER_1.phoneNumber,
        duration: 45,
        playedBy: [],
      });

      expect(response.body.message).toHaveProperty('timestamp');
      expect(response.body.message).toHaveProperty('expiresAt');
      expect(response.body).toHaveProperty('audioUrl');

      // Verify audioUrl is a valid URL
      expect(response.body.audioUrl).toContain('https://');

      // Verify message was saved to database
      const savedMessage = await VoiceMessage.findOne({ messageID });
      expect(savedMessage).not.toBeNull();
      expect(savedMessage?.duration).toBe(45);
      expect(savedMessage?.senderID).toBe(TEST_USERS.USER_1.userID);
    });
  });

  describe('GET /groups/:groupId/messages - List Messages', () => {
    it('should return all messages in a group', async () => {
      // Create a test group
      const group = await createTestGroup('Test Group', TEST_USERS.USER_1.userID, [TEST_USERS.USER_2.userID]);

      // Create two messages
      const upload1 = await authenticatedPost(
        app,
        '/messages/upload',
        { groupID: group.groupID },
        TEST_USERS.USER_1.token
      );

      await authenticatedPost(
        app,
        '/messages',
        {
          groupID: group.groupID,
          messageID: upload1.body.messageID,
          duration: 30,
        },
        TEST_USERS.USER_1.token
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
          duration: 60,
        },
        TEST_USERS.USER_2.token
      );

      // List messages
      const response = await authenticatedGet(app, `/groups/${group.groupID}/messages`, TEST_USERS.USER_1.token);

      expect(response.status).toBe(200);
      expect(response.body.messages).toHaveLength(2);

      // Verify message structure
      response.body.messages.forEach((msg: any) => {
        expect(msg).toHaveProperty('messageID');
        expect(msg).toHaveProperty('senderID');
        expect(msg).toHaveProperty('senderPhoneNumber');
        expect(msg).toHaveProperty('duration');
        expect(msg).toHaveProperty('timestamp');
        expect(msg).toHaveProperty('expiresAt');
        expect(msg).toHaveProperty('playedBy');
        expect(msg).toHaveProperty('audioUrl');
        expect(msg.audioUrl).toContain('https://');
      });

      // Verify messages are sorted by timestamp (newest first)
      const timestamps = response.body.messages.map((m: any) => new Date(m.timestamp).getTime());
      const sortedTimestamps = [...timestamps].sort((a, b) => b - a);
      expect(timestamps).toEqual(sortedTimestamps);
    });
  });

  describe('PUT /messages/:id/played - Mark as Played', () => {
    it('should mark message as played by user', async () => {
      // Create a test group
      const group = await createTestGroup('Test Group', TEST_USERS.USER_1.userID, [TEST_USERS.USER_2.userID]);

      // Create a message from USER_1
      const uploadResponse = await authenticatedPost(
        app,
        '/messages/upload',
        { groupID: group.groupID },
        TEST_USERS.USER_1.token
      );

      const createResponse = await authenticatedPost(
        app,
        '/messages',
        {
          groupID: group.groupID,
          messageID: uploadResponse.body.messageID,
          duration: 45,
        },
        TEST_USERS.USER_1.token
      );

      const messageID = createResponse.body.message.messageID;

      // USER_2 marks the message as played
      const response = await authenticatedPut(
        app,
        `/messages/${messageID}/played`,
        {},
        TEST_USERS.USER_2.token
      );

      expect(response.status).toBe(200);
      expect(response.body).toEqual({ success: true });

      // Verify playedBy was updated in database
      const updatedMessage = await VoiceMessage.findOne({ messageID });
      expect(updatedMessage?.playedBy).toContain(TEST_USERS.USER_2.userID);
      expect(updatedMessage?.playedBy).toHaveLength(1);
    });
  });
});
