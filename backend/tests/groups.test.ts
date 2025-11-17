/**
 * Group Management Tests
 *
 * Tests for group-related endpoints
 * - Create group
 * - List groups for user
 * - Add members to group
 */

import express, { Application } from 'express';
import { authenticatedPost, authenticatedGet, authenticatedPut, TEST_USERS, cleanupTestData } from './helpers';
import groupsRouter from '../src/routes/groups';
import { authMiddleware } from '../src/middleware/auth';

describe('Group Management', () => {
  let app: Application;

  beforeAll(() => {
    // Create Express app with groups router
    app = express();
    app.use(express.json());
    app.use(groupsRouter);
  });

  afterEach(async () => {
    // Clean up test data after each test
    await cleanupTestData();
  });

  describe('POST /groups - Create Group', () => {
    it('should create a group with valid members', async () => {
      const response = await authenticatedPost(
        app,
        '/groups',
        {
          name: 'Test Group',
          memberPhoneNumbers: [TEST_USERS.USER_2.phoneNumber, TEST_USERS.USER_3.phoneNumber],
        },
        TEST_USERS.USER_1.token
      );

      expect(response.status).toBe(201);
      expect(response.body).toMatchObject({
        groupID: expect.any(String),
        name: 'Test Group',
        createdBy: TEST_USERS.USER_1.userID,
      });

      // Verify all members are included (creator auto-added)
      expect(response.body.members).toHaveLength(3);
      const memberUserIDs = response.body.members.map((m: any) => m.userID);
      expect(memberUserIDs).toContain(TEST_USERS.USER_1.userID);
      expect(memberUserIDs).toContain(TEST_USERS.USER_2.userID);
      expect(memberUserIDs).toContain(TEST_USERS.USER_3.userID);

      // Verify member details are populated
      expect(response.body.members[0]).toHaveProperty('phoneNumber');
      expect(response.body.members[0]).toHaveProperty('joinedAt');
    });
  });

  describe('GET /groups - List Groups', () => {
    it('should return all groups where user is a member', async () => {
      // Create two groups
      const group1Response = await authenticatedPost(
        app,
        '/groups',
        {
          name: 'Family Group',
          memberPhoneNumbers: [TEST_USERS.USER_2.phoneNumber],
        },
        TEST_USERS.USER_1.token
      );

      const group2Response = await authenticatedPost(
        app,
        '/groups',
        {
          name: 'Friends Group',
          memberPhoneNumbers: [TEST_USERS.USER_1.phoneNumber, TEST_USERS.USER_3.phoneNumber],
        },
        TEST_USERS.USER_2.token
      );

      // User 1 should see both groups (member of both)
      const response = await authenticatedGet(app, '/groups', TEST_USERS.USER_1.token);

      expect(response.status).toBe(200);
      expect(response.body.groups).toHaveLength(2);

      const groupNames = response.body.groups.map((g: any) => g.name).sort();
      expect(groupNames).toEqual(['Family Group', 'Friends Group']);

      // Verify each group has populated member details
      response.body.groups.forEach((group: any) => {
        expect(group).toHaveProperty('groupID');
        expect(group).toHaveProperty('name');
        expect(group).toHaveProperty('members');
        expect(group.members.length).toBeGreaterThan(0);
        expect(group.members[0]).toHaveProperty('phoneNumber');
      });
    });
  });

  describe('PUT /groups/:id/members - Add Members', () => {
    it('should add new members to an existing group', async () => {
      // Create a group with USER_1 and USER_2
      const createResponse = await authenticatedPost(
        app,
        '/groups',
        {
          name: 'Test Group',
          memberPhoneNumbers: [TEST_USERS.USER_2.phoneNumber],
        },
        TEST_USERS.USER_1.token
      );

      const groupID = createResponse.body.groupID;
      expect(createResponse.body.members).toHaveLength(2); // USER_1 (creator) + USER_2

      // Add USER_3 to the group
      const addMemberResponse = await authenticatedPut(
        app,
        `/groups/${groupID}/members`,
        {
          phoneNumbers: [TEST_USERS.USER_3.phoneNumber],
        },
        TEST_USERS.USER_1.token
      );

      expect(addMemberResponse.status).toBe(200);
      expect(addMemberResponse.body.members).toHaveLength(3); // USER_1 + USER_2 + USER_3

      const memberUserIDs = addMemberResponse.body.members.map((m: any) => m.userID);
      expect(memberUserIDs).toContain(TEST_USERS.USER_1.userID);
      expect(memberUserIDs).toContain(TEST_USERS.USER_2.userID);
      expect(memberUserIDs).toContain(TEST_USERS.USER_3.userID);

      // Verify new member has joinedAt timestamp
      const user3Member = addMemberResponse.body.members.find((m: any) => m.userID === TEST_USERS.USER_3.userID);
      expect(user3Member).toHaveProperty('joinedAt');
      expect(user3Member).toHaveProperty('phoneNumber', TEST_USERS.USER_3.phoneNumber);
    });
  });
});
