# ATT Infrastructure

Infrastructure as Code (IaC) and deployment configurations for ATT Voice Messaging backend.

## Overview

This infrastructure deploys the ATT backend as a containerized application on **AWS ECS Fargate** with the following components:

- **Docker containerization** (Task #64)
- **Amazon ECR** for Docker image storage (Task #65)
- **Amazon ECS Fargate** for serverless container orchestration (Task #67)
- **IAM roles** for secure AWS service access
- **CloudWatch Logs** for centralized logging
- **S3** for voice message storage (pre-existing)

## Directory Structure

```
infrastructure/
├── terraform/
│   ├── bootstrap/          # Terraform remote state setup (S3 + DynamoDB)
│   ├── s3-storage/         # S3 buckets for voice messages (Task #3)
│   ├── ecr/                # Docker image registry (Task #65) ✅
│   ├── ecs/                # ECS cluster & task definition (Task #67) ✅
│   └── [vpc/]              # VPC and networking (Task #68) - TODO
│   └── [alb/]              # Application Load Balancer (Task #69) - TODO
├── docker/                 # Docker configurations (reserved)
├── scripts/                # Deployment automation scripts
└── docs/
    └── DEPLOYMENT.md       # Complete deployment guide (Tasks #64-67)
```

## Current Status (Tasks #64-67 Complete)

### ✅ Implemented

#### **Task #64: Docker Image**
- **Location:** `../backend/Dockerfile`
- **Base image:** `node:20-slim`
- **Features:**
  - Production-optimized single-stage build
  - TypeScript compilation
  - Health check on `/health` endpoint
  - Non-root user for security
  - Exposes port 3000
- **Related files:**
  - `../backend/.dockerignore` - Optimized build context
  - `../backend/.env.production` - Production environment template

#### **Task #65: ECR Repository**
- **Location:** `terraform/ecr/`
- **Resources:**
  - Private ECR repository: `att-backend`
  - Image scanning enabled (security vulnerability detection)
  - Lifecycle policy: keeps only 5 most recent images
  - AES256 encryption at rest
- **Repository URL:** `601710821242.dkr.ecr.us-east-1.amazonaws.com/att-backend`

#### **Task #66: Docker Image Push**
- **Status:** Image pushed to ECR
- **Tags:** `latest`, `v1.0.0`
- **Size:** ~162 MB
- **Documentation:** See `docs/DEPLOYMENT.md` Phase 2

#### **Task #67: ECS Infrastructure**
- **Location:** `terraform/ecs/`
- **Resources:**
  - ECS Fargate cluster: `att-backend-cluster`
  - Task definition: `att-backend:1`
    - CPU: 256 (0.25 vCPU)
    - Memory: 512 MB
    - Container port: 3000
    - Health check: `/health` endpoint (30s interval)
  - IAM task execution role (for ECR pull, CloudWatch logs, Secrets Manager)
  - IAM task role (for S3 access to voice messages)
  - CloudWatch log group: `/ecs/att-backend-cluster/att-backend` (7-day retention)

### 🚧 TODO (Tasks #68-70)

These tasks are required to actually **run** the backend in production:

- **Task #68:** VPC and networking setup (subnets, security groups, NAT gateway)
- **Task #69:** Application Load Balancer with SSL certificate
- **Task #70:** ECS Service deployment (start running containers)

## Getting Started

### Prerequisites

✅ **Required:**
- AWS CLI configured with credentials
- Terraform >= 1.0
- Docker installed
- Node.js 20+ (for local testing)

✅ **AWS Resources Already Created:**
- S3 buckets (dev and prod) for voice messages
- MongoDB Atlas production database
- Firebase project with service account

### Quick Start

See **[docs/DEPLOYMENT.md](docs/DEPLOYMENT.md)** for the complete step-by-step guide.

**High-level steps:**

1. **Build and test Docker image locally** (Phase 1)
   ```bash
   cd ../backend
   docker build -t att-backend:local .
   docker run --env-file .env -p 3000:3000 att-backend:local
   ```

2. **Create ECR repository** (Phase 2)
   ```bash
   cd infrastructure/terraform/ecr
   terraform init
   terraform apply
   ```

3. **Push Docker image to ECR** (Phase 2)
   ```bash
   aws ecr get-login-password --region us-east-1 | docker login ...
   docker tag att-backend:local <ECR_URL>:latest
   docker push <ECR_URL>:latest
   ```

4. **Create ECS cluster and task definition** (Phase 3)
   ```bash
   cd infrastructure/terraform/ecs
   echo 'ecr_repository_url = "<YOUR_ECR_URL>"' > terraform.tfvars
   terraform init
   terraform apply
   ```

5. **Deploy VPC, ALB, and ECS Service** (Future - Tasks #68-70)
   - Not yet implemented

## Terraform Modules

### Bootstrap Module (`terraform/bootstrap/`)
**Purpose:** Sets up Terraform remote state backend
**Resources:** S3 bucket for state, DynamoDB table for locking
**Usage:** Run once per AWS account

### S3 Storage Module (`terraform/s3-storage/`)
**Purpose:** Voice message storage buckets
**Resources:** Dev and prod S3 buckets with 48h lifecycle policy
**Status:** ✅ Already deployed

### ECR Module (`terraform/ecr/`) - Task #65
**Purpose:** Docker image registry
**Resources:**
- ECR private repository
- Lifecycle policy (keep 5 images)
- Image scanning configuration
**Status:** ✅ Deployed

**Outputs:**
- `repository_url` - Full URL for docker push
- `repository_name` - Repository name
- `registry_id` - AWS registry ID

### ECS Module (`terraform/ecs/`) - Task #67
**Purpose:** Container orchestration infrastructure
**Resources:**
- ECS Fargate cluster
- Task definition (CPU/memory configuration)
- IAM roles (execution + task)
- CloudWatch log group
**Status:** ✅ Deployed (cluster ready, no service running)

**Outputs:**
- `cluster_name` - ECS cluster name
- `task_definition_arn` - Task definition ARN
- `cloudwatch_log_group` - Log group name

## Deployment Architecture

### Current State (After Tasks #64-67)

```
┌─────────────────────────────────────────────────────────────┐
│                    Developer Machine                         │
│  ┌────────────────┐                                         │
│  │ Docker Build   │                                         │
│  │ (Task #64)     │                                         │
│  └────────┬───────┘                                         │
└───────────┼─────────────────────────────────────────────────┘
            │
            │ docker push
            ▼
┌─────────────────────────────────────────────────────────────┐
│                         AWS Cloud                            │
│                                                              │
│  ┌────────────────────────────────────────────────────────┐ │
│  │  Amazon ECR (Task #65)                                 │ │
│  │  - Repository: att-backend                             │ │
│  │  - Images: latest, v1.0.0                              │ │
│  │  - Image scanning enabled                              │ │
│  └────────────────────────────────────────────────────────┘ │
│                            │                                 │
│                            │ pulls image                     │
│                            ▼                                 │
│  ┌────────────────────────────────────────────────────────┐ │
│  │  Amazon ECS (Task #67)                                 │ │
│  │  ┌──────────────────────────────────────────────────┐  │ │
│  │  │  Cluster: att-backend-cluster                    │  │ │
│  │  │  - Status: ACTIVE                                 │  │ │
│  │  │  - Running tasks: 0 (no service yet)             │  │ │
│  │  │                                                   │  │ │
│  │  │  Task Definition: att-backend:1                   │  │ │
│  │  │  - CPU: 0.25 vCPU                                │  │ │
│  │  │  - Memory: 512 MB                                │  │ │
│  │  │  - Health check: /health                         │  │ │
│  │  └──────────────────────────────────────────────────┘  │ │
│  └────────────────────────────────────────────────────────┘ │
│                            │                                 │
│                            │ logs                            │
│                            ▼                                 │
│  ┌────────────────────────────────────────────────────────┐ │
│  │  CloudWatch Logs                                       │ │
│  │  - Log group: /ecs/att-backend-cluster/att-backend    │ │
│  │  - Retention: 7 days                                   │ │
│  └────────────────────────────────────────────────────────┘ │
│                                                              │
│  ┌────────────────────────────────────────────────────────┐ │
│  │  IAM Roles                                             │ │
│  │  - Task Execution Role (ECR pull, logs write)         │ │
│  │  - Task Role (S3 access for voice messages)          │ │
│  └────────────────────────────────────────────────────────┘ │
└─────────────────────────────────────────────────────────────┘
```

### Future Architecture (After Tasks #68-70)

```
                    Internet
                       │
                       ▼
┌─────────────────────────────────────────────────────────────┐
│  Application Load Balancer (Task #69)                       │
│  - HTTPS listener (port 443)                                │
│  - SSL certificate (ACM)                                    │
│  - Target group: ECS tasks                                  │
└────────────────────┬────────────────────────────────────────┘
                     │
                     ▼
┌─────────────────────────────────────────────────────────────┐
│  VPC (Task #68)                                             │
│  ┌─────────────────────┐     ┌─────────────────────┐       │
│  │  Public Subnet      │     │  Private Subnet     │       │
│  │  - NAT Gateway      │     │  - ECS Tasks        │       │
│  └─────────────────────┘     └─────────────────────┘       │
│                                       │                     │
│                              ECS Service (Task #70)         │
│                              - Desired count: 1             │
│                              - Running backend containers   │
└─────────────────────────────────────────────────────────────┘
```

## Environment Variables

The task definition includes placeholder environment variables. For production deployment:

### **Option A: Update via AWS Console** (Quick)
1. ECS → Task Definitions → att-backend → Create new revision
2. Add environment variables:
   - `MONGODB_URI` - Production database connection string
   - `JWT_SECRET` - Strong random secret (64+ chars)
   - `APNS_KEY_ID`, `APNS_TEAM_ID` - Apple Push Notification credentials

### **Option B: AWS Secrets Manager** (Recommended)
See `terraform/ecs/README.md` for instructions on using Secrets Manager.

## Security Features

✅ **Implemented:**
- Docker runs as non-root user
- ECR repository is private
- Image scanning enabled for vulnerability detection
- Encryption at rest (ECR: AES256)
- IAM roles follow least-privilege principle
- CloudWatch logs for audit trail

⚠️ **TODO:**
- Move secrets to AWS Secrets Manager
- Enable AWS GuardDuty for threat detection
- Configure VPC security groups (Task #68)
- Setup SSL/TLS with ACM certificate (Task #69)
- Implement secret rotation

## Monitoring & Logging

- **CloudWatch Logs:** All container stdout/stderr captured
- **Container Insights:** Enabled on ECS cluster for metrics
- **Log retention:** 7 days (configurable in `terraform/ecs/variables.tf`)
- **Health checks:** Container health monitored every 30 seconds

**View logs:**
```bash
aws logs tail /ecs/att-backend-cluster/att-backend --follow
```

## Cost Estimate

### Current State (Tasks #64-67 Complete)
- **ECR storage:** ~$0.04/month (162 MB image)
- **CloudWatch log group:** Free (no logs yet)
- **ECS cluster:** Free (no tasks running)
- **IAM roles:** Free

**Total: ~$0.04/month**

### After Full Deployment (Tasks #68-70)
- **Fargate tasks:** ~$10-15/month (0.25 vCPU, 24/7)
- **ALB:** ~$20/month
- **Data transfer:** ~$5-10/month
- **NAT Gateway:** ~$30-40/month (if using private subnets)

**Estimated total: $65-85/month**

## Troubleshooting

### Docker build fails
- Check Node.js version: `node --version` (should be 20+)
- Verify TypeScript compiles: `cd backend && npm run build`

### Cannot authenticate to ECR
- Verify AWS credentials: `aws sts get-caller-identity`
- Check region: `aws configure get region` (should be us-east-1)

### Terraform apply fails
- Check AWS permissions (need ECR, ECS, IAM, CloudWatch access)
- Verify no resource name conflicts: `aws ecr describe-repositories`

### Task definition issues
- Review in AWS Console: ECS → Task Definitions → att-backend
- Check CloudWatch logs for container startup errors

## Next Steps

1. **Implement Task #68:** VPC and networking
   - Create VPC with public/private subnets
   - Configure security groups
   - Setup NAT gateway (optional)

2. **Implement Task #69:** Application Load Balancer
   - Create ALB with target group
   - Request SSL certificate from ACM
   - Configure HTTPS listener

3. **Implement Task #70:** Deploy ECS Service
   - Create ECS service with 1 task
   - Attach to ALB target group
   - Verify health checks pass
   - **Backend will be publicly accessible**

## Documentation

- **[DEPLOYMENT.md](docs/DEPLOYMENT.md)** - Complete deployment guide with 6-phase verification strategy
- **[terraform/ecr/README.md](terraform/ecr/README.md)** - ECR module documentation
- **[terraform/ecs/README.md](terraform/ecs/README.md)** - ECS module documentation

## Support & Resources

- **AWS ECS Documentation:** https://docs.aws.amazon.com/ecs/
- **Terraform AWS Provider:** https://registry.terraform.io/providers/hashicorp/aws/latest/docs
- **Docker Documentation:** https://docs.docker.com/

---

**Last Updated:** 2025-11-19
**Status:** Tasks #64-67 complete, ready for VPC/ALB/Service deployment
**Maintained by:** ATT Development Team
