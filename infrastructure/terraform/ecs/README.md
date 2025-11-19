# ECS Cluster & Task Definition Terraform Module

Creates an Amazon ECS Fargate cluster with task definition for the ATT backend.

## Features

- **ECS Fargate Cluster** - Serverless container orchestration
- **Task Definition** - 0.25 vCPU / 512MB RAM configuration
- **IAM Roles** - Separate execution and task roles with least-privilege permissions
- **CloudWatch Logs** - Centralized logging with 7-day retention
- **Health Checks** - Container health monitoring via `/health` endpoint
- **Secrets Management** - Integration with AWS Secrets Manager
- **Container Insights** - Enabled for enhanced monitoring

## Prerequisites

1. **ECR Repository** - Must create ECR repository first and push Docker image
2. **S3 Bucket** - Production S3 bucket must exist (`att-voice-messages-prod`)
3. **MongoDB Atlas** - Production database connection string ready
4. **Firebase Credentials** - Service account JSON ready

## Usage

### 1. Get ECR repository URL

First, create the ECR repository and note the URL:

```bash
cd ../ecr
terraform init
terraform apply
terraform output repository_url
```

### 2. Set ECR repository URL variable

Create a `terraform.tfvars` file:

```hcl
ecr_repository_url = "123456789012.dkr.ecr.us-east-1.amazonaws.com/att-backend"
```

### 3. Initialize Terraform

```bash
cd ../ecs
terraform init
```

### 4. Review the plan

```bash
terraform plan
```

### 5. Apply the configuration

```bash
terraform apply
```

## Variables

| Name | Description | Default |
|------|-------------|---------|
| `aws_region` | AWS region | `us-east-1` |
| `cluster_name` | ECS cluster name | `att-backend-cluster` |
| `service_name` | Service/task name | `att-backend` |
| `task_cpu` | CPU units (256 = 0.25 vCPU) | `256` |
| `task_memory` | Memory in MB | `512` |
| `ecr_repository_url` | ECR repository URL | **(Required)** |
| `image_tag` | Docker image tag | `latest` |
| `log_retention_days` | CloudWatch logs retention | `7` |

## Outputs

| Name | Description |
|------|-------------|
| `cluster_id` | ECS cluster ID |
| `cluster_name` | ECS cluster name |
| `task_definition_arn` | Task definition ARN |
| `task_execution_role_arn` | Task execution role ARN |
| `cloudwatch_log_group` | CloudWatch log group name |

## Environment Variables Configuration

The task definition is created with **placeholder environment variables**. You need to update these with production values.

### Method 1: Update via AWS Console (Easiest for MVP)

1. Go to AWS Console → ECS → Task Definitions
2. Select `att-backend` task family
3. Click "Create new revision"
4. Scroll to "Environment variables"
5. Update these values:
   - `MONGODB_URI` - Your production MongoDB connection string
   - `JWT_SECRET` - Strong random secret (min 64 chars)
   - `APNS_KEY_ID` - Apple Push Notification key ID
   - `APNS_TEAM_ID` - Apple team ID
6. Click "Create" to save new revision

### Method 2: AWS Secrets Manager (Recommended for Production)

1. Create secrets in AWS Secrets Manager:

```bash
# MongoDB URI
aws secretsmanager create-secret \
  --name att/mongodb-uri \
  --description "MongoDB production connection string" \
  --secret-string "mongodb+srv://user:pass@cluster.mongodb.net/att-production"

# JWT Secret
aws secretsmanager create-secret \
  --name att/jwt-secret \
  --description "JWT signing secret" \
  --secret-string "$(openssl rand -base64 64)"

# Firebase Credentials (entire JSON)
aws secretsmanager create-secret \
  --name att/firebase-credentials \
  --description "Firebase service account JSON" \
  --secret-string file://path/to/firebase-service-account.json
```

2. Uncomment the `secrets` section in `main.tf`:

```hcl
secrets = [
  {
    name      = "MONGODB_URI"
    valueFrom = "arn:aws:secretsmanager:us-east-1:ACCOUNT_ID:secret:att/mongodb-uri"
  },
  # ... other secrets
]
```

3. Run `terraform apply` to update task definition

## IAM Roles

This module creates two IAM roles:

### Task Execution Role
- Used by ECS to manage the container (pull images, write logs)
- Has permissions for:
  - ECR image pull
  - CloudWatch Logs write
  - Secrets Manager read (for `att/*` secrets)

### Task Role
- Used by the application code to access AWS services
- Has permissions for:
  - S3 read/write to `att-voice-messages-prod` bucket

## Health Check

The task definition includes a health check that:
- Pings `http://localhost:3000/health` every 30 seconds
- Waits 30 seconds before starting checks
- Times out after 10 seconds
- Fails after 3 consecutive failures

Ensure your backend `/health` endpoint returns:
- Status code: `200 OK`
- Response: `{ "status": "healthy" }` (or similar)

## Monitoring

### CloudWatch Logs

View container logs:

```bash
aws logs tail /ecs/att-backend-cluster/att-backend --follow
```

### Container Insights

View metrics in AWS Console:
1. CloudWatch → Container Insights
2. Select "ECS Clusters"
3. Choose `att-backend-cluster`

## Next Steps

After creating the cluster and task definition:

1. **Create VPC and networking** (Task #68)
2. **Create Application Load Balancer** (Task #69)
3. **Deploy ECS Service** (Task #70)

At that point, the backend will be running and accessible via the ALB.

## Testing Task Definition Locally

Before deploying to ECS, you can test the task definition works:

1. **Run task manually:**
   ```bash
   aws ecs run-task \
     --cluster att-backend-cluster \
     --task-definition att-backend:1 \
     --launch-type FARGATE \
     --network-configuration "awsvpcConfiguration={subnets=[subnet-xxx],securityGroups=[sg-xxx],assignPublicIp=ENABLED}"
   ```

2. **Check task status:**
   ```bash
   aws ecs list-tasks --cluster att-backend-cluster
   aws ecs describe-tasks --cluster att-backend-cluster --tasks <task-arn>
   ```

3. **View logs:**
   ```bash
   aws logs tail /ecs/att-backend-cluster/att-backend --follow
   ```

Note: You'll need VPC subnets and security groups for this (created in Task #68).

## Cleanup

To delete the cluster and task definition:

```bash
terraform destroy
```

## Troubleshooting

### Task won't start

- Check CloudWatch logs for errors
- Verify ECR image exists and is accessible
- Ensure task execution role has ECR pull permissions
- Check if secrets ARNs are correct (if using Secrets Manager)

### Health check failing

- Verify backend `/health` endpoint returns 200
- Check if MongoDB connection is working
- Review environment variables are set correctly

### Out of memory errors

- Increase `task_memory` to 1024 (1GB) in variables
- Run `terraform apply` to update task definition
