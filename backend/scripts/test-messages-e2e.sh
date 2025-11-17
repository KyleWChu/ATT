#!/bin/bash

################################################################################
# End-to-End Message Flow Test Script
#
# This script tests the complete message flow for Tasks #22-25:
# 1. POST /messages/upload - Get presigned upload URL
# 2. Upload audio to S3
# 3. POST /messages - Create message record
# 4. GET /groups/:groupId/messages - List all messages
# 5. GET /groups/:groupId/unheard - Get unheard messages (Play All)
# 6. PUT /messages/:id/played - Mark message as played
# 7. GET /groups/:groupId/unheard - Verify message is now marked as played
#
# Usage:
#   ./scripts/test-messages-e2e.sh
#
# Requirements:
#   - Server running on http://localhost:3000
#   - Valid JWT tokens for test-user-id-2 and test-user-id-3
#   - Audio file at /Users/kylechu/Desktop/sample-3.m4a
################################################################################

# Color codes for output
GREEN='\033[0;32m'
BLUE='\033[0;34m'
YELLOW='\033[1;33m'
RED='\033[0;31m'
NC='\033[0m' # No Color

# Configuration
SERVER_URL="http://localhost:3000"
GROUP_ID="a2f5c0f7-7c2d-4dca-b9e0-effdb4197625"  # Group 2
AUDIO_FILE="/Users/kylechu/Desktop/sample-3.m4a"
DURATION=45  # Duration in seconds

# JWT Tokens (will be set below)
JWT_USER_2=""
JWT_USER_3=""

################################################################################
# Helper Functions
################################################################################

print_header() {
    echo ""
    echo -e "${BLUE}╔════════════════════════════════════════════════════════════════════╗${NC}"
    echo -e "${BLUE}║ $1${NC}"
    echo -e "${BLUE}╚════════════════════════════════════════════════════════════════════╝${NC}"
    echo ""
}

print_step() {
    echo -e "${YELLOW}▶ $1${NC}"
}

print_success() {
    echo -e "${GREEN}✅ $1${NC}"
}

print_error() {
    echo -e "${RED}❌ $1${NC}"
}

check_prerequisites() {
    print_header "Checking Prerequisites"

    # Check if server is running
    print_step "Checking if server is running at $SERVER_URL..."
    if ! curl -s "$SERVER_URL/health" > /dev/null 2>&1; then
        print_error "Server is not running at $SERVER_URL"
        echo "Please start the server with: npm run dev"
        exit 1
    fi
    print_success "Server is running"

    # Check if audio file exists
    print_step "Checking if audio file exists..."
    if [ ! -f "$AUDIO_FILE" ]; then
        print_error "Audio file not found at $AUDIO_FILE"
        echo "Please provide a valid audio file path"
        exit 1
    fi
    print_success "Audio file found"

    # Check if JWT tokens are set
    print_step "Checking JWT tokens..."
    if [ -z "$JWT_USER_2" ] || [ -z "$JWT_USER_3" ]; then
        print_error "JWT tokens not set"
        echo ""
        echo "Please run: npm run generate-test-tokens"
        echo "Then copy the tokens and paste them into this script:"
        echo ""
        echo "  JWT_USER_2=\"<token-for-test-user-id-2>\""
        echo "  JWT_USER_3=\"<token-for-test-user-id-3>\""
        echo ""
        exit 1
    fi
    print_success "JWT tokens are set"

    echo ""
}

################################################################################
# Test Steps
################################################################################

# Step 1: Get Upload URL (as User 2)
test_step_1() {
    print_header "STEP 1: Get Upload URL (User 2 sends message)"

    print_step "Requesting presigned upload URL..."
    RESPONSE=$(curl -s -X POST "$SERVER_URL/messages/upload" \
        -H "Content-Type: application/json" \
        -H "Authorization: Bearer $JWT_USER_2" \
        -d "{\"groupID\": \"$GROUP_ID\"}")

    echo "$RESPONSE" | jq '.'

    # Extract uploadUrl and messageID
    UPLOAD_URL=$(echo "$RESPONSE" | jq -r '.uploadUrl')
    MESSAGE_ID=$(echo "$RESPONSE" | jq -r '.messageID')

    if [ "$UPLOAD_URL" == "null" ] || [ "$MESSAGE_ID" == "null" ]; then
        print_error "Failed to get upload URL"
        echo "$RESPONSE"
        exit 1
    fi

    print_success "Upload URL received: messageID=$MESSAGE_ID"
    echo ""
}

# Step 2: Upload Audio to S3
test_step_2() {
    print_header "STEP 2: Upload Audio to S3"

    print_step "Uploading audio file to S3..."
    HTTP_CODE=$(curl -s -o /dev/null -w "%{http_code}" -X PUT "$UPLOAD_URL" \
        -H "Content-Type: audio/mp4" \
        --data-binary "@$AUDIO_FILE")

    if [ "$HTTP_CODE" != "200" ]; then
        print_error "Failed to upload audio to S3 (HTTP $HTTP_CODE)"
        exit 1
    fi

    print_success "Audio uploaded to S3 successfully"
    echo ""
}

# Step 3: Create Message Record (as User 2)
test_step_3() {
    print_header "STEP 3: Create Message Record"

    print_step "Creating message record in MongoDB..."
    RESPONSE=$(curl -s -X POST "$SERVER_URL/messages" \
        -H "Content-Type: application/json" \
        -H "Authorization: Bearer $JWT_USER_2" \
        -d "{
            \"groupID\": \"$GROUP_ID\",
            \"messageID\": \"$MESSAGE_ID\",
            \"duration\": $DURATION
        }")

    echo "$RESPONSE" | jq '.'

    # Check if message was created
    MESSAGE_CREATED=$(echo "$RESPONSE" | jq -r '.message.messageID')

    if [ "$MESSAGE_CREATED" == "null" ]; then
        print_error "Failed to create message"
        echo "$RESPONSE"
        exit 1
    fi

    print_success "Message created successfully"
    echo ""
}

# Step 4: List All Messages (as User 3)
test_step_4() {
    print_header "STEP 4: List All Messages (User 3 views messages)"

    print_step "Fetching all messages in group..."
    RESPONSE=$(curl -s -X GET "$SERVER_URL/groups/$GROUP_ID/messages" \
        -H "Authorization: Bearer $JWT_USER_3")

    echo "$RESPONSE" | jq '.'

    MESSAGE_COUNT=$(echo "$RESPONSE" | jq '.messages | length')
    print_success "Found $MESSAGE_COUNT message(s) in group"
    echo ""
}

# Step 5: Get Unheard Messages (as User 3) - Play All
test_step_5() {
    print_header "STEP 5: Get Unheard Messages - Play All (User 3)"

    print_step "Fetching unheard messages for User 3..."
    RESPONSE=$(curl -s -X GET "$SERVER_URL/groups/$GROUP_ID/unheard" \
        -H "Authorization: Bearer $JWT_USER_3")

    echo "$RESPONSE" | jq '.'

    UNHEARD_COUNT=$(echo "$RESPONSE" | jq '.messages | length')
    print_success "User 3 has $UNHEARD_COUNT unheard message(s)"

    # Verify the message is in the unheard list
    FOUND_MESSAGE=$(echo "$RESPONSE" | jq -r ".messages[] | select(.messageID == \"$MESSAGE_ID\") | .messageID")

    if [ "$FOUND_MESSAGE" == "$MESSAGE_ID" ]; then
        print_success "Message found in unheard list ✓"
    else
        print_error "Message NOT found in unheard list"
        exit 1
    fi
    echo ""
}

# Step 6: Mark Message as Played (as User 3)
test_step_6() {
    print_header "STEP 6: Mark Message as Played (User 3)"

    print_step "Marking message as played..."
    RESPONSE=$(curl -s -X PUT "$SERVER_URL/messages/$MESSAGE_ID/played" \
        -H "Authorization: Bearer $JWT_USER_3")

    echo "$RESPONSE" | jq '.'

    SUCCESS=$(echo "$RESPONSE" | jq -r '.success')

    if [ "$SUCCESS" != "true" ]; then
        print_error "Failed to mark message as played"
        echo "$RESPONSE"
        exit 1
    fi

    print_success "Message marked as played successfully"
    echo ""
}

# Step 7: Verify Message is Marked as Played
test_step_7() {
    print_header "STEP 7: Verify Unheard List is Empty (User 3)"

    print_step "Fetching unheard messages again..."
    RESPONSE=$(curl -s -X GET "$SERVER_URL/groups/$GROUP_ID/unheard" \
        -H "Authorization: Bearer $JWT_USER_3")

    echo "$RESPONSE" | jq '.'

    UNHEARD_COUNT=$(echo "$RESPONSE" | jq '.messages | length')

    if [ "$UNHEARD_COUNT" -eq 0 ]; then
        print_success "User 3 has NO unheard messages (message was marked as played) ✓"
    else
        print_error "User 3 still has $UNHEARD_COUNT unheard message(s)"
        echo "Expected: 0"
        exit 1
    fi
    echo ""
}

# Bonus Test: Verify User 2 (sender) doesn't see own message in unheard
test_bonus() {
    print_header "BONUS TEST: Sender Doesn't See Own Message in Unheard"

    print_step "Checking User 2's unheard messages..."
    RESPONSE=$(curl -s -X GET "$SERVER_URL/groups/$GROUP_ID/unheard" \
        -H "Authorization: Bearer $JWT_USER_2")

    echo "$RESPONSE" | jq '.'

    # Check if the sender's own message is in the unheard list
    FOUND_OWN_MESSAGE=$(echo "$RESPONSE" | jq -r ".messages[] | select(.messageID == \"$MESSAGE_ID\") | .messageID")

    if [ -z "$FOUND_OWN_MESSAGE" ]; then
        print_success "User 2 does NOT see their own message in unheard list ✓"
    else
        print_error "User 2 sees their own message in unheard list (should be excluded)"
        exit 1
    fi
    echo ""
}

# Test Idempotency: Mark as played again
test_idempotency() {
    print_header "BONUS TEST: Idempotency - Mark as Played Twice"

    print_step "Marking message as played again (should still succeed)..."
    RESPONSE=$(curl -s -X PUT "$SERVER_URL/messages/$MESSAGE_ID/played" \
        -H "Authorization: Bearer $JWT_USER_3")

    echo "$RESPONSE" | jq '.'

    SUCCESS=$(echo "$RESPONSE" | jq -r '.success')

    if [ "$SUCCESS" == "true" ]; then
        print_success "Idempotency test passed ✓ (marking played twice works)"
    else
        print_error "Idempotency test failed"
        exit 1
    fi
    echo ""
}

################################################################################
# Main Execution
################################################################################

main() {
    clear
    echo ""
    echo -e "${GREEN}╔══════════════════════════════════════════════════════════════════════╗${NC}"
    echo -e "${GREEN}║        ATT Voice Messaging - End-to-End Message Flow Test            ║${NC}"
    echo -e "${GREEN}║                     Tasks #22-25 Validation                          ║${NC}"
    echo -e "${GREEN}╚══════════════════════════════════════════════════════════════════════╝${NC}"
    echo ""

    # Check prerequisites
    check_prerequisites

    # Run test steps
    test_step_1
    test_step_2
    test_step_3
    test_step_4
    test_step_5
    test_step_6
    test_step_7
    test_bonus
    test_idempotency

    # Final summary
    print_header "✅ ALL TESTS PASSED!"
    echo ""
    echo -e "${GREEN}Summary:${NC}"
    echo "  ✅ POST /messages/upload - Generated upload URL"
    echo "  ✅ S3 Upload - Audio uploaded successfully"
    echo "  ✅ POST /messages - Message created in MongoDB"
    echo "  ✅ GET /groups/:groupId/messages - Listed all messages"
    echo "  ✅ GET /groups/:groupId/unheard - Play All feature works"
    echo "  ✅ PUT /messages/:id/played - Marked message as played"
    echo "  ✅ GET /groups/:groupId/unheard - Verified message marked"
    echo "  ✅ BONUS: Sender exclusion from unheard list"
    echo "  ✅ BONUS: Idempotency test passed"
    echo ""
    echo -e "${GREEN}🎉 All message endpoints are working correctly!${NC}"
    echo ""
}

# Run the main function
main
