#!/bin/bash

# AWS S3 403 Diagnostic Script
# Checks IAM permissions, credentials, and S3 access

echo "════════════════════════════════════════════════════════════════"
echo "  AWS S3 403 Diagnostic Script"
echo "════════════════════════════════════════════════════════════════"
echo ""

# Colors
RED='\033[0;31m'
GREEN='\033[0;32m'
YELLOW='\033[1;33m'
NC='\033[0m' # No Color

# Expected values
EXPECTED_USER="att-backend-s3-user"
EXPECTED_BUCKET="att-voice-messages-dev"
EXPECTED_POLICY="att-backend-s3-user-policy"

echo "📋 Step 1: Check AWS Credentials Identity"
echo "──────────────────────────────────────────────────────────────"
IDENTITY=$(aws sts get-caller-identity 2>&1)
if [ $? -eq 0 ]; then
    echo -e "${GREEN}✓${NC} AWS credentials are valid"
    echo "$IDENTITY" | jq .

    # Check if correct user
    USER_ARN=$(echo "$IDENTITY" | jq -r .Arn)
    if [[ "$USER_ARN" == *"$EXPECTED_USER"* ]]; then
        echo -e "${GREEN}✓${NC} Using correct IAM user: $EXPECTED_USER"
    else
        echo -e "${RED}✗${NC} WARNING: Not using expected user!"
        echo "   Expected: $EXPECTED_USER"
        echo "   Got: $USER_ARN"
        echo -e "${YELLOW}⚠${NC}  This might be why you're getting 403 errors"
    fi
else
    echo -e "${RED}✗${NC} Failed to get AWS identity"
    echo "$IDENTITY"
    exit 1
fi
echo ""

echo "📋 Step 2: Check IAM User Policies"
echo "──────────────────────────────────────────────────────────────"
POLICIES=$(aws iam list-attached-user-policies --user-name "$EXPECTED_USER" 2>&1)
if [ $? -eq 0 ]; then
    echo -e "${GREEN}✓${NC} Successfully retrieved policies for $EXPECTED_USER"
    echo "$POLICIES" | jq .

    # Extract policy ARN
    POLICY_ARN=$(echo "$POLICIES" | jq -r ".AttachedPolicies[0].PolicyArn")

    if [ -n "$POLICY_ARN" ] && [ "$POLICY_ARN" != "null" ]; then
        echo ""
        echo "📋 Step 3: Check Policy Document"
        echo "──────────────────────────────────────────────────────────────"

        # Get default version
        POLICY_VERSION=$(aws iam get-policy --policy-arn "$POLICY_ARN" | jq -r .Policy.DefaultVersionId)

        # Get policy document
        POLICY_DOC=$(aws iam get-policy-version --policy-arn "$POLICY_ARN" --version-id "$POLICY_VERSION" 2>&1)

        if [ $? -eq 0 ]; then
            echo -e "${GREEN}✓${NC} Retrieved policy document"
            echo "$POLICY_DOC" | jq .

            # Check for invalid s3:HeadObject action
            if echo "$POLICY_DOC" | grep -q "s3:HeadObject"; then
                echo ""
                echo -e "${RED}✗✗✗ FOUND THE PROBLEM! ✗✗✗${NC}"
                echo -e "${RED}Policy still contains invalid 's3:HeadObject' action!${NC}"
                echo -e "${YELLOW}Solution: Run 'terraform apply' to update the IAM policy${NC}"
            else
                echo ""
                echo -e "${GREEN}✓${NC} Policy does NOT contain invalid 's3:HeadObject' action"
            fi

            # Check for s3:GetObject
            if echo "$POLICY_DOC" | grep -q "s3:GetObject"; then
                echo -e "${GREEN}✓${NC} Policy contains 's3:GetObject' (correct)"
            else
                echo -e "${RED}✗${NC} Policy missing 's3:GetObject' action!"
            fi
        else
            echo -e "${RED}✗${NC} Failed to get policy document"
            echo "$POLICY_DOC"
        fi
    else
        echo -e "${RED}✗${NC} No policies attached to user!"
    fi
else
    echo -e "${RED}✗${NC} Failed to get policies for user: $EXPECTED_USER"
    echo "$POLICIES"
fi
echo ""

echo "📋 Step 4: Test S3 Access"
echo "──────────────────────────────────────────────────────────────"

# Test bucket listing
echo "Testing: aws s3 ls (list all buckets)"
S3_LS=$(aws s3 ls 2>&1)
if [ $? -eq 0 ]; then
    echo -e "${GREEN}✓${NC} Successfully listed S3 buckets"
    echo "$S3_LS" | grep "$EXPECTED_BUCKET" && echo -e "${GREEN}✓${NC} Found $EXPECTED_BUCKET"
else
    echo -e "${RED}✗${NC} Failed to list S3 buckets"
    echo "$S3_LS"
fi
echo ""

# Test specific bucket access
echo "Testing: aws s3 ls s3://$EXPECTED_BUCKET/"
BUCKET_LS=$(aws s3 ls "s3://$EXPECTED_BUCKET/" 2>&1)
if [ $? -eq 0 ]; then
    echo -e "${GREEN}✓${NC} Successfully accessed bucket: $EXPECTED_BUCKET"
    echo "$BUCKET_LS" | head -10
else
    echo -e "${RED}✗${NC} Failed to access bucket: $EXPECTED_BUCKET"
    echo "$BUCKET_LS"
fi
echo ""

# Find a sample audio file to test
echo "Testing: Find an audio file to test presigned URL"
SAMPLE_FILE=$(aws s3 ls "s3://$EXPECTED_BUCKET/audio/" --recursive 2>&1 | grep ".m4a" | head -1 | awk '{print $NF}')

if [ -n "$SAMPLE_FILE" ]; then
    echo -e "${GREEN}✓${NC} Found sample file: $SAMPLE_FILE"

    # Generate presigned URL
    echo "Testing: Generate presigned URL"
    PRESIGNED_URL=$(aws s3 presign "s3://$EXPECTED_BUCKET/$SAMPLE_FILE" --expires-in 3600 2>&1)

    if [ $? -eq 0 ]; then
        echo -e "${GREEN}✓${NC} Successfully generated presigned URL"
        echo "URL (first 100 chars): ${PRESIGNED_URL:0:100}..."

        # Test the URL with curl
        echo ""
        echo "Testing: Fetch the presigned URL with curl (HEAD request)"
        HTTP_STATUS=$(curl -s -o /dev/null -w "%{http_code}" -I "$PRESIGNED_URL")

        if [ "$HTTP_STATUS" == "200" ]; then
            echo -e "${GREEN}✓✓✓ SUCCESS! Presigned URL returned HTTP $HTTP_STATUS ✓✓✓${NC}"
            echo -e "${GREEN}The IAM permissions are working!${NC}"
        elif [ "$HTTP_STATUS" == "403" ]; then
            echo -e "${RED}✗✗✗ FAILED! Presigned URL returned HTTP $HTTP_STATUS (Forbidden) ✗✗✗${NC}"
            echo -e "${YELLOW}This confirms the 403 error. Check the steps above for the root cause.${NC}"
        else
            echo -e "${YELLOW}⚠${NC}  Presigned URL returned HTTP $HTTP_STATUS"
        fi
    else
        echo -e "${RED}✗${NC} Failed to generate presigned URL"
        echo "$PRESIGNED_URL"
    fi
else
    echo -e "${YELLOW}⚠${NC}  No audio files found in bucket. Upload a voice message first."
fi

echo ""
echo "════════════════════════════════════════════════════════════════"
echo "  Diagnostic Complete"
echo "════════════════════════════════════════════════════════════════"
