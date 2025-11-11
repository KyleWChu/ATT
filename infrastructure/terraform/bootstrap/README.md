# Terraform Bootstrap

This directory contains the configuration to bootstrap Terraform remote state management.

## What This Creates

1. **S3 Bucket** (`att-voice-terraform-state`) - Stores Terraform state files
   - Versioning enabled
   - Encryption enabled
   - Public access blocked

2. **DynamoDB Table** (`att-voice-terraform-locks`) - Prevents concurrent state modifications
   - Pay-per-request billing
   - Used for state locking

## Usage

### First Time Setup

1. Initialize Terraform:
   ```bash
   cd infrastructure/terraform/bootstrap
   terraform init
   ```

2. Review the plan:
   ```bash
   terraform plan
   ```

3. Apply the configuration:
   ```bash
   terraform apply
   ```

4. Note the outputs - you'll need these for configuring remote state in other environments.

### Important Notes

- This uses **local state** because we're creating the infrastructure needed for remote state
- Run this **once** per AWS account
- The S3 bucket has `prevent_destroy` enabled to avoid accidental deletion
- After running this, all other Terraform configurations will use the remote backend

## Next Steps

After running bootstrap:
1. Copy the backend configuration from outputs
2. Use it in your environment configurations (dev, staging, prod)
3. All future Terraform operations will use remote state
