# Multi-Environment Setup Guide

This guide explains how to deploy the ATT backend infrastructure to multiple environments (dev, staging, prod).

## Overview

The Terraform modules support environment-specific deployments using the `environment` variable. Each environment gets its own:

- ECR repository: `att-backend-{environment}`
- ECS cluster: `att-backend-cluster-{environment}`
- Task definition: `att-backend-{environment}`
- IAM roles: `att-backend-cluster-{environment}-*-role`
- CloudWatch log group: `/ecs/att-backend-cluster-{environment}/att-backend-{environment}`
- S3 bucket reference: `att-voice-messages-{environment}`

## Supported Environments

- **dev** - Development environment
- **staging** - Staging/QA environment
- **prod** - Production environment

## Deploying Multiple Environments

### Method 1: Using terraform.tfvars (Recommended)

Create separate `terraform.tfvars` files for each environment:

```bash
# Development
cd infrastructure/terraform/ecr
cp terraform.tfvars.example terraform.tfvars
# Edit terraform.tfvars and set environment = "dev"

terraform init
terraform apply

# Production
# Edit terraform.tfvars and set environment = "prod"
terraform apply
```

### Method 2: Using -var flag

Deploy environments without modifying files:

```bash
cd infrastructure/terraform/ecr

# Development
terraform apply -var="environment=dev"

# Production
terraform apply -var="environment=prod"
```

### Method 3: Using Terraform Workspaces

Use workspaces to maintain separate state files:

```bash
cd infrastructure/terraform/ecr

# Create workspaces
terraform workspace new dev
terraform workspace new prod

# Deploy to dev
terraform workspace select dev
terraform apply -var="environment=dev"

# Deploy to prod
terraform workspace select prod
terraform apply -var="environment=prod"
```

## Complete Deployment Example

### Step 1: Deploy ECR Repository for Each Environment

```bash
cd infrastructure/terraform/ecr

# Development environment
terraform apply -var="environment=dev"
# Note the output: repository_url

# Production environment
terraform apply -var="environment=prod"
# Note the output: repository_url
```

**Result:**
- `att-backend-dev` repository created
- `att-backend-prod` repository created

### Step 2: Build and Push Docker Images

```bash
cd backend

# Build image
docker build -t att-backend:local .

# Push to dev
ECR_DEV_URL="123456789012.dkr.ecr.us-east-1.amazonaws.com/att-backend-dev"
aws ecr get-login-password --region us-east-1 | docker login --username AWS --password-stdin $ECR_DEV_URL
docker tag att-backend:local $ECR_DEV_URL:latest
docker push $ECR_DEV_URL:latest

# Push to prod
ECR_PROD_URL="123456789012.dkr.ecr.us-east-1.amazonaws.com/att-backend-prod"
docker tag att-backend:local $ECR_PROD_URL:latest
docker push $ECR_PROD_URL:latest
```

### Step 3: Deploy ECS Infrastructure for Each Environment

```bash
cd infrastructure/terraform/ecs

# Development environment
cat > terraform.tfvars << EOF
environment = "dev"
ecr_repository_url = "123456789012.dkr.ecr.us-east-1.amazonaws.com/att-backend-dev"
EOF

terraform init
terraform apply

# Production environment (update tfvars)
cat > terraform.tfvars << EOF
environment = "prod"
ecr_repository_url = "123456789012.dkr.ecr.us-east-1.amazonaws.com/att-backend-prod"
EOF

terraform apply
```

**Result:**
- `att-backend-cluster-dev` created with task definition
- `att-backend-cluster-prod` created with task definition

## Environment-Specific Configuration

### Automatic Configuration

Some settings are automatically configured based on environment:

| Setting | Dev | Staging | Prod |
|---------|-----|---------|------|
| `NODE_ENV` | development | production | production |
| `APNS_PRODUCTION` | false | false | true |
| `S3_BUCKET_NAME` | att-voice-messages-dev | att-voice-messages-staging | att-voice-messages-prod |
| Environment tags | `Environment: dev` | `Environment: staging` | `Environment: prod` |

### Manual Configuration

You'll need to set these environment variables manually in the task definition:

- `MONGODB_URI` - Use separate databases for each environment
- `JWT_SECRET` - Use different secrets for each environment
- APNs credentials - Can share or use separate credentials

**Update via AWS Console:**
1. Go to ECS → Task Definitions
2. Select `att-backend-dev` or `att-backend-prod`
3. Create new revision
4. Update environment variables

## Resource Naming Convention

All resources follow this naming pattern:

```
{base-name}-{environment}
```

**Examples:**
- ECR: `att-backend-dev`, `att-backend-prod`
- ECS Cluster: `att-backend-cluster-dev`, `att-backend-cluster-prod`
- Task Definition: `att-backend-dev:1`, `att-backend-prod:1`
- IAM Execution Role: `att-backend-cluster-dev-task-execution-role`
- IAM Task Role: `att-backend-cluster-dev-task-role`
- CloudWatch Logs: `/ecs/att-backend-cluster-dev/att-backend-dev`

## Managing Your Current Setup

Since you already deployed resources without environment suffixes, here's how to handle it:

### Option A: Keep Current as Prod (Recommended)

Your current resources can stay as-is and be treated as "prod":

1. Current `att-backend` ECR repo → Continue using for prod
2. Current `att-backend-cluster` → Continue using for prod
3. Deploy new `dev` environment with `-dev` suffix

**Advantage:** No need to migrate existing resources

### Option B: Rename Existing Resources

Use Terraform state commands to rename:

```bash
cd infrastructure/terraform/ecr

# Rename state to match new naming
terraform state mv aws_ecr_repository.backend aws_ecr_repository.backend-prod

# Update terraform.tfvars
echo 'environment = "prod"' > terraform.tfvars

# Apply (should show no changes)
terraform apply
```

## Cost Management

### Per-Environment Costs

**Development:**
- ECR storage: ~$0.02/month (fewer, smaller images)
- ECS cluster: Free (no tasks running most of the time)
- ALB (if deployed): ~$20/month

**Production:**
- ECR storage: ~$0.04/month
- Fargate tasks: ~$10-15/month (24/7)
- ALB: ~$20/month

**Total for Dev + Prod: ~$50-60/month**

### Cost Optimization Tips

1. **Dev environment:** Stop ECS tasks when not in use
2. **ECR lifecycle:** Keep fewer images in dev (3 vs 5)
3. **Logs:** Shorter retention in dev (3 days vs 7 days)
4. **Resources:** Smaller task sizes in dev if needed

## Switching Between Environments

### View Current Terraform Resources

```bash
# See what's deployed
terraform state list

# Check specific resource
terraform show
```

### Deploy Changes to Specific Environment

```bash
# Always verify which environment you're deploying to
cat terraform.tfvars

# Apply changes
terraform apply
```

## Troubleshooting

### Wrong environment deployed

If you accidentally deployed to the wrong environment:

```bash
# Check current state
terraform state list

# Destroy if needed
terraform destroy -var="environment=dev"
```

### Resource name conflicts

If you get "resource already exists" errors:

```bash
# Check existing resources
aws ecr describe-repositories --region us-east-1
aws ecs list-clusters --region us-east-1

# Either rename in AWS Console or import into Terraform
terraform import aws_ecr_repository.backend att-backend-dev
```

## Best Practices

1. **Always set environment variable explicitly** - Don't rely on defaults
2. **Use separate AWS accounts** - For better isolation (advanced)
3. **Use separate state files** - Consider Terraform workspaces or separate backend configs
4. **Tag everything** - The `Environment` tag is automatically applied
5. **Document your setup** - Keep track of which environment is which
6. **Test in dev first** - Always deploy to dev before prod

## CI/CD Integration

Example GitHub Actions workflow:

```yaml
name: Deploy to Environment

on:
  push:
    branches:
      - main  # Deploys to prod
      - develop  # Deploys to dev

jobs:
  deploy:
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v2

      - name: Setup Terraform
        uses: hashicorp/setup-terraform@v1

      - name: Deploy to Dev
        if: github.ref == 'refs/heads/develop'
        run: |
          cd infrastructure/terraform/ecs
          terraform init
          terraform apply -var="environment=dev" -auto-approve

      - name: Deploy to Prod
        if: github.ref == 'refs/heads/main'
        run: |
          cd infrastructure/terraform/ecs
          terraform init
          terraform apply -var="environment=prod" -auto-approve
```

## Next Steps

After deploying multiple environments:

1. **Test dev environment** - Verify everything works in dev first
2. **Deploy VPC/ALB** - Extend this pattern to networking (Tasks #68-69)
3. **Set up CI/CD** - Automate deployments per environment
4. **Monitor separately** - Use CloudWatch dashboards per environment

---

**Last Updated:** 2025-11-19
**Related:** Tasks #64-67 (Docker & AWS Setup)
