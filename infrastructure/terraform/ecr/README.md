# ECR Repository Terraform Module

Creates an Amazon Elastic Container Registry (ECR) repository for storing Docker images of the ATT backend.

## Features

- **Private repository** - Images are not publicly accessible
- **Image scanning** - Automatically scans pushed images for vulnerabilities
- **Encryption** - At-rest encryption with AES256
- **Lifecycle policy** - Automatically deletes old images, keeps only 5 most recent
- **ECS integration** - Repository policy allows ECS tasks to pull images

## Usage

### 1. Initialize Terraform

```bash
cd infrastructure/terraform/ecr
terraform init
```

### 2. Review the plan

```bash
terraform plan
```

### 3. Apply the configuration

```bash
terraform apply
```

### 4. Get repository URL

```bash
terraform output repository_url
```

This will output something like: `123456789012.dkr.ecr.us-east-1.amazonaws.com/att-backend`

## Variables

| Name | Description | Default |
|------|-------------|---------|
| `aws_region` | AWS region for resources | `us-east-1` |
| `repository_name` | Name of ECR repository | `att-backend` |
| `max_image_count` | Max images to keep (older deleted) | `5` |

## Outputs

| Name | Description |
|------|-------------|
| `repository_url` | Full URL for docker tag/push commands |
| `repository_name` | Repository name |
| `repository_arn` | ARN of the repository |
| `registry_id` | Registry ID |

## Next Steps

After creating the ECR repository:

1. **Authenticate Docker to ECR:**
   ```bash
   aws ecr get-login-password --region us-east-1 | \
     docker login --username AWS --password-stdin <ACCOUNT_ID>.dkr.ecr.us-east-1.amazonaws.com
   ```

2. **Build and tag Docker image:**
   ```bash
   cd ../../../backend
   docker build -t att-backend:latest .
   docker tag att-backend:latest <repository_url>:latest
   ```

3. **Push image to ECR:**
   ```bash
   docker push <repository_url>:latest
   ```

## Cleanup

To delete the repository (will fail if images exist):

```bash
terraform destroy
```

To force delete with images:

```bash
aws ecr delete-repository --repository-name att-backend --force --region us-east-1
```
