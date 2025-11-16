# S3 Storage for Voice Messages

This Terraform configuration creates AWS infrastructure for storing voice message audio files with separate development and production buckets.

## What This Creates

### 1. S3 Buckets
**Development Bucket** (`att-voice-messages-dev`)
- For local development and testing
- Same configuration as production
- Separate data from production

**Production Bucket** (`att-voice-messages-prod`)
- For deployed application
- Production-grade security and lifecycle policies

**Both buckets include:**
- **Server-side encryption:** AES256 enabled
- **CORS configuration:** Allows iOS app to upload directly to S3
- **Lifecycle policy:** Automatically deletes files after 48 hours (in `audio/` prefix only)
- **Public access:** Blocked (files only accessible via presigned URLs)
- **Versioning:** Disabled (not needed for temporary files)

### 2. IAM User (`att-backend-s3-user`)
- **Purpose:** Service account for backend to access S3
- **Access:** Programmatic only (no AWS Console login)
- **Permissions:** Least privilege - S3 operations on BOTH buckets only
- **Credentials:** Access Key ID + Secret Access Key generated

### 3. IAM Policy
Grants permissions to **both dev and prod buckets**:
- List bucket contents (`s3:ListBucket`)
- Upload files (`s3:PutObject`)
- Download files (`s3:GetObject`)
- Delete files (`s3:DeleteObject`)

**Scope:** ONLY the `att-voice-messages-dev` and `att-voice-messages-prod` buckets

---

## Prerequisites

- AWS CLI installed and configured with credentials
- Terraform installed (>= 1.0)
- AWS account with permissions to create S3 buckets and IAM users

---

## Usage Instructions

### Step 1: Initialize Terraform

```bash
cd infrastructure/terraform/s3-storage
terraform init
```

### Step 2: Review What Will Be Created

```bash
terraform plan
```

**Review the output** - it should show:
- 2 S3 buckets (dev and prod)
- 1 IAM user
- 1 IAM policy (grants access to both buckets)
- 1 IAM policy attachment
- 1 IAM access key
- Supporting resources (CORS, encryption, lifecycle, etc. for both buckets)

### Step 3: Create the Resources

```bash
terraform apply
```

Type `yes` when prompted.

### Step 4: View the Credentials

After apply completes, Terraform will show outputs. To see all outputs:

```bash
terraform output
```

To see the secret access key (hidden by default):

```bash
terraform output aws_secret_access_key
```

To see the dev environment template:

```bash
terraform output env_dev_template
```

### Step 5: Update Backend `.env` File

Copy the credentials to `backend/.env`:

```bash
# For local development (backend/.env):
AWS_REGION=us-east-1
AWS_ACCESS_KEY_ID=<from terraform output>
AWS_SECRET_ACCESS_KEY=<from terraform output>
S3_BUCKET_NAME=att-voice-messages-dev
```

For production, use `att-voice-messages-prod` instead.

---

## Handling Your Existing Bucket

If you already have an `att-voice-messages` bucket from Task #3:

**Option 1: Delete it** (recommended - clean start)
```bash
# Check what's in it
aws s3 ls s3://att-voice-messages --recursive

# Delete it (force deletes all objects + bucket)
aws s3 rb s3://att-voice-messages --force
```

**Option 2: Keep it**
- It won't conflict with the new buckets
- But you won't use it anymore
- May incur unnecessary costs

---

## Security Notes

### IAM User vs IAM Role

**Current Setup (Tasks #3 & #20):** IAM User with access keys
- ✅ Works for local development
- ✅ Simple to set up and test
- ✅ One IAM user can access both dev and prod buckets
- ⚠️ Long-lived credentials (must be secured)

**Future Setup (Task #67 - ECS Deployment):** IAM Role
- ✅ Temporary credentials (auto-rotate)
- ✅ No credentials in code or `.env`
- ✅ More secure for production
- 📝 Create IAM Role when deploying to ECS
- 📝 AWS SDK will automatically use role instead of access keys

### Credential Storage

**Local Development:**
- Store in `backend/.env` (gitignored)
- Never commit credentials to git
- Keep `.env.example` updated with placeholder values

**Production (ECS):**
- Use IAM Role (no credentials needed)
- Or use AWS Secrets Manager
- Never hardcode credentials in code

---

## Dev vs Prod Buckets

### When to Use Each

**Development Bucket (`att-voice-messages-dev`):**
- Local development on your machine
- Running backend with `NODE_ENV=development`
- Testing S3 integrations
- Safe to experiment without affecting production data

**Production Bucket (`att-voice-messages-prod`):**
- Deployed application (ECS, EC2, etc.)
- Running backend with `NODE_ENV=production`
- Real user data
- Should only be accessed by production environment

### Switching Between Buckets

Just change the `S3_BUCKET_NAME` in your `.env` file:

```bash
# Development
S3_BUCKET_NAME=att-voice-messages-dev

# Production
S3_BUCKET_NAME=att-voice-messages-prod
```

The same AWS credentials work for both buckets.

---

## Terraform State

**Current:** Local state (stored in this directory as `terraform.tfstate`)

**Recommended for Production:** After bootstrap is applied, uncomment the backend block in `main.tf` to use remote state:

```hcl
backend "s3" {
  bucket         = "att-voice-terraform-state"
  key            = "s3-storage/terraform.tfstate"
  region         = "us-east-1"
  dynamodb_table = "att-voice-terraform-locks"
  encrypt        = true
}
```

Then run:
```bash
terraform init -migrate-state
```

---

## Troubleshooting

### Error: Bucket name already exists
S3 bucket names are globally unique. If `att-voice-messages-dev` or `-prod` is taken, change in `variables.tf`:
```hcl
variable "project_name" {
  default = "att-voice-messages-YOURNAME"
}
```

### Error: Access Denied
Ensure your AWS CLI credentials have permissions to create S3 buckets and IAM users.

### View Current Resources
```bash
terraform show
```

### View Specific Output
```bash
terraform output s3_bucket_dev
terraform output configuration_summary
```

### Destroy Resources (if needed)
⚠️ **Warning:** This will delete both buckets and all data!
```bash
terraform destroy
```

---

## What's Next

After completing this task:
1. ✅ Dev and prod S3 buckets are ready
2. ✅ IAM credentials work for both buckets
3. ✅ Update `backend/.env` with dev bucket name
4. ✅ S3 service (Task #20) can now generate presigned URLs
5. ➡️ Continue to Task #21 (Implement POST /messages/upload)
6. ➡️ Later in Task #67, migrate to IAM Role for ECS deployment

---

**Task #3 & #20 Status:** S3 infrastructure ready with dev/prod separation
**Deliverables:**
- `att-voice-messages-dev` bucket (for development)
- `att-voice-messages-prod` bucket (for production)
- IAM credentials with access to both buckets
**Blocks:** Tasks #21-25 (audio upload/storage work)
