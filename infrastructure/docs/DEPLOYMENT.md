# ATT Backend Deployment Guide

Step-by-step guide for deploying the ATT Voice Messaging backend to AWS ECS.

## Overview

This guide covers Tasks #64-67:
- ✅ **Task #64**: Create Dockerfile
- ✅ **Task #65**: Setup ECR repository
- ✅ **Task #66**: Push Docker image to ECR
- ✅ **Task #67**: Create ECS cluster and task definition

**Not covered in this session** (Tasks #68-70):
- VPC and networking setup
- Application Load Balancer with SSL
- ECS Service deployment

---

## Prerequisites

### Required Tools
- ✅ Docker installed locally
- ✅ AWS CLI installed and configured
- ✅ Terraform >= 1.0 installed
- ✅ Node.js 20+ (for local testing)

### AWS Setup
- ✅ AWS account with appropriate permissions
- ✅ AWS CLI configured with credentials: `aws configure`
- ✅ Verify access: `aws sts get-caller-identity`

### Production Credentials Ready
- ✅ MongoDB Atlas production database connection string
- ✅ Firebase service account JSON file
- ✅ JWT secret (generate with `openssl rand -base64 64`)
- ✅ APNs credentials (key ID, team ID, .p8 file)

---

## Phase 1: Build and Test Docker Image Locally

### Step 1.1: Verify Dockerfile

```bash
cd /path/to/ATT/backend
ls -la Dockerfile .dockerignore
```

Expected output:
```
-rw-r--r--  Dockerfile
-rw-r--r--  .dockerignore
```

### Step 1.2: Build Docker image

```bash
docker build -t att-backend:local .
```

This will:
- Use Node.js 20 slim base image
- Install production dependencies
- Compile TypeScript to JavaScript
- Create non-root user for security
- Configure health check

**Build should complete in 2-5 minutes.**

### Step 1.3: Test Docker image locally

Create a temporary `.env` file for local testing:

```bash
cp .env.example .env
# Edit .env with your development credentials
nano .env
```

Run the container:

```bash
docker run --rm \
  --env-file .env \
  -p 3000:3000 \
  --name att-backend-test \
  att-backend:local
```

Expected output:
```
🚀 Server running on http://localhost:3000
📝 Environment: development
🏥 Health check: http://localhost:3000/health
```

### Step 1.4: Verify health endpoint

In a new terminal:

```bash
curl http://localhost:3000/health
```

Expected response:
```json
{
  "status": "healthy",
  "timestamp": "2025-11-19T...",
  "mongodb": "connected"
}
```

### Step 1.5: Stop test container

```bash
docker stop att-backend-test
```

**✅ Checkpoint:** Docker image builds and runs successfully locally.

---

## Phase 2: Setup AWS ECR Repository

### Step 2.1: Initialize Terraform for ECR

```bash
cd /path/to/ATT/infrastructure/terraform/ecr
terraform init
```

Expected output:
```
Terraform has been successfully initialized!
```

### Step 2.2: Review Terraform plan

```bash
terraform plan
```

This will create:
- ECR private repository (`att-backend`)
- Lifecycle policy (keep 5 images max)
- Image scanning enabled
- Encryption at rest (AES256)

### Step 2.3: Apply Terraform configuration

```bash
terraform apply
```

Type `yes` when prompted.

Expected output:
```
Apply complete! Resources: 3 added, 0 changed, 0 destroyed.

Outputs:
repository_url = "123456789012.dkr.ecr.us-east-1.amazonaws.com/att-backend"
```

**Save the `repository_url` - you'll need it in the next phase.**

### Step 2.4: Verify ECR repository in AWS Console

1. Go to AWS Console → ECR
2. Select `att-backend` repository
3. Verify settings:
   - Image scanning: **Enabled**
   - Encryption: **AES256**
   - Tag immutability: **Mutable**

**✅ Checkpoint:** ECR repository created successfully.

---

## Phase 3: Push Docker Image to ECR

### Step 3.1: Get ECR repository URL

```bash
cd /path/to/ATT/infrastructure/terraform/ecr
export ECR_URL=$(terraform output -raw repository_url)
echo $ECR_URL
```

Should output something like:
```
123456789012.dkr.ecr.us-east-1.amazonaws.com/att-backend
```

### Step 3.2: Authenticate Docker to ECR

```bash
aws ecr get-login-password --region us-east-1 | \
  docker login --username AWS --password-stdin $ECR_URL
```

Expected output:
```
Login Succeeded
```

If this fails:
- Verify AWS CLI is configured: `aws sts get-caller-identity`
- Check region matches: `us-east-1`

### Step 3.3: Tag Docker image for ECR

```bash
cd /path/to/ATT/backend
docker tag att-backend:local $ECR_URL:latest
docker tag att-backend:local $ECR_URL:v1.0.0
```

Verify tags:
```bash
docker images | grep att-backend
```

Should show:
```
att-backend                                           local    <image-id>   ...
123456789012.dkr.ecr.us-east-1.amazonaws.com/att-backend   latest   <image-id>   ...
123456789012.dkr.ecr.us-east-1.amazonaws.com/att-backend   v1.0.0   <image-id>   ...
```

### Step 3.4: Push image to ECR

```bash
docker push $ECR_URL:latest
docker push $ECR_URL:v1.0.0
```

This will:
- Upload all image layers (~200-400 MB)
- Take 2-5 minutes depending on internet speed
- Automatically scan image for vulnerabilities

Expected output:
```
latest: digest: sha256:abc123... size: 1234
```

### Step 3.5: Verify image in ECR

Check via AWS CLI:
```bash
aws ecr describe-images \
  --repository-name att-backend \
  --region us-east-1
```

Or in AWS Console:
1. Go to ECR → `att-backend` repository
2. See two images: `latest` and `v1.0.0`
3. Check scan results (may take 1-2 minutes)

**✅ Checkpoint:** Docker image pushed to ECR successfully.

---

## Phase 4: Create ECS Cluster and Task Definition

### Step 4.1: Prepare ECR repository URL variable

Create `terraform.tfvars` file:

```bash
cd /path/to/ATT/infrastructure/terraform/ecs
cat > terraform.tfvars << EOF
ecr_repository_url = "$(cd ../ecr && terraform output -raw repository_url)"
EOF
```

Verify:
```bash
cat terraform.tfvars
```

Should show:
```hcl
ecr_repository_url = "123456789012.dkr.ecr.us-east-1.amazonaws.com/att-backend"
```

### Step 4.2: Initialize Terraform for ECS

```bash
terraform init
```

### Step 4.3: Review Terraform plan

```bash
terraform plan
```

This will create:
- ECS Fargate cluster (`att-backend-cluster`)
- Task definition (0.25 vCPU / 512 MB RAM)
- IAM task execution role (for pulling images and logs)
- IAM task role (for S3 access)
- CloudWatch log group (7-day retention)

### Step 4.4: Apply Terraform configuration

```bash
terraform apply
```

Type `yes` when prompted.

Expected output:
```
Apply complete! Resources: 7 added, 0 changed, 0 destroyed.

Outputs:
cluster_name = "att-backend-cluster"
task_definition_arn = "arn:aws:ecs:us-east-1:123456789012:task-definition/att-backend:1"
```

**This creates the cluster and task definition, but does NOT start any containers yet.**

### Step 4.5: Verify ECS resources in AWS Console

1. **ECS Cluster:**
   - Go to AWS Console → ECS → Clusters
   - Select `att-backend-cluster`
   - Status should be **Active**
   - Tasks: **0** (no tasks running yet - expected)

2. **Task Definition:**
   - Go to ECS → Task Definitions → `att-backend`
   - Select revision 1
   - Verify configuration:
     - CPU: **256** (0.25 vCPU)
     - Memory: **512** MB
     - Container port: **3000**
     - Health check: **Enabled** (checks `/health`)

**✅ Checkpoint:** ECS cluster and task definition created successfully.

---

## Phase 5: Configure Production Environment Variables

The task definition is created with **placeholder environment variables**. You need to update these with actual production values.

### Option A: Update via AWS Console (Recommended for MVP)

1. Go to AWS Console → ECS → Task Definitions
2. Select `att-backend` → Revision 1
3. Click **"Create new revision"**
4. Scroll to **"Environment variables"**
5. Update these values:

   **Current placeholders (DO NOT USE IN PRODUCTION):**
   ```
   NODE_ENV=production               ✅ Keep as-is
   PORT=3000                          ✅ Keep as-is
   AWS_REGION=us-east-1               ✅ Keep as-is
   S3_BUCKET_NAME=att-voice-messages-prod  ✅ Keep as-is
   FIREBASE_PROJECT_ID=att-voice-messaging-793d8  ✅ Keep as-is
   FIREBASE_SERVICE_ACCOUNT_PATH=/app/credentials/...  ✅ Keep as-is
   APNS_PRODUCTION=true               ✅ Keep as-is
   ```

   **Add these new environment variables:**
   ```
   MONGODB_URI = mongodb+srv://<user>:<password>@cluster.mongodb.net/att-production
   JWT_SECRET = <your-64-char-secret>
   APNS_KEY_ID = <your-apns-key-id>
   APNS_TEAM_ID = <your-team-id>
   ```

6. Click **"Create"** to save revision 2

### Option B: Use AWS Secrets Manager (Recommended for Production)

See `infrastructure/terraform/ecs/README.md` for detailed instructions.

**✅ Checkpoint:** Environment variables configured (creates task definition revision 2).

---

## Phase 6: Verification Strategy

At this point, you have:
- ✅ Docker image built and pushed to ECR
- ✅ ECR repository with lifecycle policy
- ✅ ECS cluster created
- ✅ Task definition created (with environment variables)

**What's NOT done yet (Tasks #68-70):**
- ❌ VPC and networking
- ❌ Application Load Balancer
- ❌ ECS Service (running tasks)

### What You Can Verify Now

#### 1. ECR Image Exists
```bash
aws ecr describe-images --repository-name att-backend --region us-east-1
```

#### 2. ECS Cluster is Active
```bash
aws ecs describe-clusters --clusters att-backend-cluster --region us-east-1
```

#### 3. Task Definition is Valid
```bash
aws ecs describe-task-definition --task-definition att-backend:2 --region us-east-1
```

#### 4. IAM Roles Created
```bash
aws iam get-role --role-name att-backend-cluster-task-execution-role
aws iam get-role --role-name att-backend-cluster-task-role
```

### What You CANNOT Verify Yet

- ❌ Cannot run task (no VPC subnets/security groups)
- ❌ Cannot access backend publicly (no ALB)
- ❌ Cannot test health endpoint remotely (no public access)

**These will be possible after completing Tasks #68-70.**

---

## Summary of Completed Tasks

### ✅ Task #64: Dockerfile Created
**File:** `backend/Dockerfile`
- Single-stage build with node:20-slim
- Health check on `/health` endpoint
- Exposes port 3000
- Non-root user for security

### ✅ Task #65: ECR Repository Setup
**Files:** `infrastructure/terraform/ecr/*.tf`
- Private repository: `att-backend`
- Lifecycle policy: Keep 5 images
- Image scanning enabled
- **Output:** Repository URL for docker push

### ✅ Task #66: Docker Image Pushed
**Commands:**
```bash
docker build -t att-backend:local .
docker tag att-backend:local $ECR_URL:latest
docker push $ECR_URL:latest
```
- **Verification:** Image visible in ECR console

### ✅ Task #67: ECS Cluster & Task Definition
**Files:** `infrastructure/terraform/ecs/*.tf`
- Cluster: `att-backend-cluster` (Fargate)
- Task: 0.25 vCPU / 512MB RAM
- IAM roles for execution and task
- CloudWatch logging enabled
- Health check configured
- **Verification:** Cluster and task definition visible in ECS console

---

## Next Steps (Tasks #68-70)

To actually run the backend in production, you need to:

1. **Task #68: Setup VPC and networking** (1 hour)
   - Create VPC with public/private subnets
   - Configure security groups
   - Setup NAT gateway (optional)

2. **Task #69: Create Application Load Balancer** (1 hour)
   - Setup ALB with target group
   - Request SSL certificate (ACM)
   - Configure HTTPS listener

3. **Task #70: Deploy ECS Service** (1 hour)
   - Create ECS service with 1 task
   - Attach to ALB target group
   - Verify health checks pass
   - **At this point, backend will be publicly accessible**

---

## Troubleshooting

### Docker build fails
- Check Node.js version: `node --version` (should be 20+)
- Verify TypeScript compiles: `npm run build`
- Check file permissions: `ls -la backend/`

### Cannot authenticate to ECR
- Verify AWS CLI: `aws sts get-caller-identity`
- Check region: `aws configure get region` (should be us-east-1)
- Re-run login command

### Terraform apply fails
- Check AWS credentials: `aws sts get-caller-identity`
- Verify IAM permissions (need ECR, ECS, IAM, CloudWatch access)
- Check if resources already exist: `aws ecr describe-repositories`

### Task definition has wrong environment variables
- Create new revision in AWS Console (ECS → Task Definitions)
- Or update `main.tf` and run `terraform apply`

---

## Cost Estimate

For this setup (ECS cluster + task definition only, NOT running):
- **ECR repository:** $0.10/GB/month storage
- **Docker image:** ~400 MB = $0.04/month
- **CloudWatch log group:** Free (empty, no logs yet)
- **ECS cluster:** Free (no tasks running)
- **IAM roles:** Free

**Total: ~$0.04/month** (until you start running tasks in Task #70)

When running tasks (after Task #70):
- Fargate: ~$10-15/month (0.25 vCPU, 24/7)
- ALB: ~$20/month
- Data transfer: ~$5-10/month

**Estimated monthly cost after full deployment: $35-45/month**

---

## Security Checklist

- ✅ Docker image runs as non-root user
- ✅ ECR repository is private
- ✅ Image scanning enabled
- ✅ Encryption at rest (AES256)
- ✅ IAM roles follow least-privilege
- ⚠️ **TODO:** Move secrets to AWS Secrets Manager
- ⚠️ **TODO:** Rotate JWT secret regularly
- ⚠️ **TODO:** Enable GuardDuty for threat detection

---

## Rollback Plan

If you need to undo these changes:

### Delete ECS resources
```bash
cd infrastructure/terraform/ecs
terraform destroy
```

### Delete ECR repository (will fail if images exist)
```bash
cd infrastructure/terraform/ecr
terraform destroy
```

Or force delete with images:
```bash
aws ecr delete-repository --repository-name att-backend --force --region us-east-1
```

---

## Support

For issues or questions:
1. Check AWS CloudWatch logs: `/ecs/att-backend-cluster/att-backend`
2. Review Terraform documentation: `README.md` files in each module
3. Verify AWS permissions: `aws sts get-caller-identity`

---

**Document last updated:** 2025-11-19
**Tasks completed:** #64, #65, #66, #67
**Next tasks:** #68 (VPC), #69 (ALB), #70 (ECS Service)
