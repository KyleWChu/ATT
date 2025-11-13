# S3 Storage for Voice Messages

This Terraform configuration creates the AWS infrastructure for storing voice message audio files.

## What This Creates

### 1. S3 Bucket (`att-voice-messages`)
- **Server-side encryption:** AES256 enabled
- **CORS configuration:** Allows iOS app to upload directly to S3
- **Lifecycle policy:** Automatically deletes files after 48 hours
- **Public access:** Blocked (files only accessible via presigned URLs)
- **Versioning:** Enabled for recovery

### 2. IAM User (`att-backend-s3-user`)
- **Purpose:** Service account for backend to access S3
- **Access:** Programmatic only (no AWS Console login)
- **Permissions:** Least privilege (S3 operations on `att-voice-messages` bucket only)
- **Credentials:** Access Key ID + Secret Access Key generated

### 3. IAM Policy
Grants permissions to:
- List bucket contents (`s3:ListBucket`)
- Upload files (`s3:PutObject`)
- Download files (`s3:GetObject`)
- Delete files (`s3:DeleteObject`)

**Scope:** ONLY the `att-voice-messages` bucket (not other S3 buckets)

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
- 1 S3 bucket
- 1 IAM user
- 1 IAM policy
- 1 IAM policy attachment
- 1 IAM access key
- Supporting resources (CORS, encryption, lifecycle, etc.)

### Step 3: Create the Resources

```bash
terraform apply
```

Type `yes` when prompted.

### Step 4: View the Credentials

After apply completes, Terraform will show outputs. To see the secret access key:

```bash
terraform output aws_secret_access_key
```

To see all credentials in `.env` format:

```bash
terraform output env_file_template
```

### Step 5: Update Backend `.env` File

Copy the credentials to `backend/.env`:

```bash
# In backend/.env, update these lines:
AWS_REGION=us-east-1
AWS_ACCESS_KEY_ID=<from terraform output>
AWS_SECRET_ACCESS_KEY=<from terraform output>
S3_BUCKET_NAME=att-voice-messages
```

---

## Security Notes

### IAM User vs IAM Role

**Current Setup (Task #3):** IAM User with access keys
- ✅ Works for local development
- ✅ Simple to set up and test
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

## Terraform State

**Current:** Local state (stored in this directory)

**Recommended:** After bootstrap is applied, uncomment the backend block in `main.tf` to use remote state:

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
S3 bucket names are globally unique. If `att-voice-messages` is taken, change in `variables.tf`:
```hcl
variable "bucket_name" {
  default = "att-voice-messages-YOURNAME"
}
```

### Error: Access Denied
Ensure your AWS CLI credentials have permissions to create S3 buckets and IAM users.

### View Current Resources
```bash
terraform show
```

### Destroy Resources (if needed)
```bash
terraform destroy
```

---

## What's Next

After completing this task:
1. ✅ S3 bucket is ready for audio uploads
2. ✅ IAM credentials are in `backend/.env`
3. ➡️ Continue to Task #4 (Apple Developer account setup)
4. ➡️ Later in Task #20, implement S3 presigned URLs in backend
5. ➡️ Later in Task #67, migrate to IAM Role for ECS deployment

---

**Task #3 Status:** Create AWS account and S3 bucket
**Deliverable:** S3 bucket name (`att-voice-messages`) and IAM credentials
**Blocks:** Tasks #20-25 (audio upload/storage work)
