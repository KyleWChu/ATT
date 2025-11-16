# ATT Voice Messaging - Terraform Infrastructure

This directory contains Terraform configuration for managing AWS infrastructure.

## Prerequisites

1. **Install Terraform**: [Download Terraform](https://www.terraform.io/downloads)
   ```bash
   # macOS
   brew install terraform

   # Verify installation
   terraform version
   ```

2. **AWS Credentials**: Ensure your AWS credentials are configured
   ```bash
   # Option 1: Environment variables (recommended for this setup)
   export AWS_ACCESS_KEY_ID="your-access-key"
   export AWS_SECRET_ACCESS_KEY="your-secret-key"
   export AWS_REGION="us-east-1"

   # Option 2: AWS CLI configuration
   aws configure
   ```

## Initial Setup

### Step 1: Initialize Terraform

```bash
cd infrastructure/terraform
terraform init
```

This downloads the AWS provider and sets up the working directory.

### Step 2: Review the Plan

```bash
terraform plan
```

This shows you what resources will be created:
- `att-voice-messages-dev` S3 bucket
- `att-voice-messages-prod` S3 bucket
- Encryption, CORS, lifecycle policies for both

### Step 3: Apply the Configuration

```bash
terraform apply
```

Type `yes` when prompted. Terraform will create both S3 buckets.

### Step 4: Note the Outputs

After apply completes, you'll see:
```
Outputs:

s3_bucket_dev = "att-voice-messages-dev"
s3_bucket_prod = "att-voice-messages-prod"
aws_region = "us-east-1"
```

## Handling Your Existing Bucket

You currently have a bucket named `att-voice-messages`. You have two options:

### Option A: Delete Old Bucket and Use New Ones (Recommended for Fresh Start)

1. **Backup any important data** from `att-voice-messages` (if any)
2. Delete the old bucket:
   ```bash
   # Empty the bucket first
   aws s3 rm s3://att-voice-messages --recursive

   # Delete the bucket
   aws s3 rb s3://att-voice-messages
   ```
3. Run `terraform apply` to create the new dev/prod buckets

### Option B: Import Existing Bucket as Dev Bucket

If you want to keep your existing bucket and manage it with Terraform:

1. **Rename your existing bucket** (can't actually rename in S3, so create new and migrate):
   ```bash
   # Create new dev bucket
   aws s3 mb s3://att-voice-messages-dev

   # Copy data from old to new (if any)
   aws s3 sync s3://att-voice-messages s3://att-voice-messages-dev

   # Delete old bucket after verification
   aws s3 rm s3://att-voice-messages --recursive
   aws s3 rb s3://att-voice-messages
   ```

2. **Import the dev bucket into Terraform**:
   ```bash
   terraform import aws_s3_bucket.voice_messages_dev att-voice-messages-dev
   ```

3. **Create the prod bucket**:
   ```bash
   terraform apply
   ```

## Update Your .env Files

After Terraform creates the buckets, update your environment files:

**`.env` (local development)**
```bash
S3_BUCKET_NAME=att-voice-messages-dev
```

**`.env.production` (production)**
```bash
S3_BUCKET_NAME=att-voice-messages-prod
```

## Common Commands

```bash
# See what would change
terraform plan

# Apply changes
terraform apply

# Destroy all resources (careful!)
terraform destroy

# Show current state
terraform show

# List all resources
terraform state list

# View outputs
terraform output
```

## Making Changes

1. Edit the `.tf` files
2. Run `terraform plan` to preview changes
3. Run `terraform apply` to apply changes

## Terraform State

The current configuration stores state locally in `terraform.tfstate`. For team collaboration, consider:
1. Uncommenting the S3 backend in `main.tf`
2. Creating a separate bucket for Terraform state
3. Enabling state locking with DynamoDB

## Security Notes

- Both buckets block all public access
- Server-side encryption (AES256) is enabled
- Access is via presigned URLs only
- Lifecycle policy automatically deletes files after 48 hours
- CORS is configured for iOS app uploads

## Troubleshooting

**"Bucket already exists"**: Bucket names are globally unique in AWS. If you get this error, someone else might be using that name. Change `var.project_name` in `variables.tf`.

**"Access Denied"**: Check your AWS credentials have permissions to create S3 buckets.

**State file conflicts**: Don't edit `terraform.tfstate` manually. Use terraform commands only.
