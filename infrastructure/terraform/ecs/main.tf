# ECS Cluster and Task Definition for ATT Backend
# Creates Fargate cluster with task definition (0.25 vCPU / 512MB RAM)

terraform {
  required_version = ">= 1.0"

  required_providers {
    aws = {
      source  = "hashicorp/aws"
      version = "~> 5.0"
    }
  }

  # Remote backend configuration - uncomment after bootstrap is applied
  # backend "s3" {
  #   bucket         = "att-voice-terraform-state"
  #   key            = "ecs/terraform.tfstate"
  #   region         = "us-east-1"
  #   dynamodb_table = "att-voice-terraform-locks"
  #   encrypt        = true
  # }
}

provider "aws" {
  region = var.aws_region

  default_tags {
    tags = {
      Project     = "ATT-VoiceMessaging"
      ManagedBy   = "Terraform"
      Environment = var.environment
    }
  }
}

# Data source to get current AWS account ID
data "aws_caller_identity" "current" {}

# ECS Cluster
resource "aws_ecs_cluster" "main" {
  name = "${var.cluster_name}-${var.environment}"

  setting {
    name  = "containerInsights"
    value = "enabled" # Enable CloudWatch Container Insights for monitoring
  }

  tags = {
    Name        = "ATT Backend Cluster"
    Description = "Fargate cluster for ATT Voice Messaging backend"
  }
}

# CloudWatch Log Group for ECS task logs
resource "aws_cloudwatch_log_group" "backend" {
  name              = "/ecs/${var.cluster_name}-${var.environment}/${var.service_name}-${var.environment}"
  retention_in_days = var.log_retention_days

  tags = {
    Name = "ATT Backend Logs - ${upper(var.environment)}"
  }
}

# IAM Role for ECS Task Execution (allows ECS to pull images and write logs)
resource "aws_iam_role" "ecs_task_execution_role" {
  name = "${var.cluster_name}-${var.environment}-task-execution-role"

  assume_role_policy = jsonencode({
    Version = "2012-10-17"
    Statement = [
      {
        Action = "sts:AssumeRole"
        Effect = "Allow"
        Principal = {
          Service = "ecs-tasks.amazonaws.com"
        }
      }
    ]
  })

  tags = {
    Name = "ECS Task Execution Role"
  }
}

# Attach AWS managed policy for ECS task execution
resource "aws_iam_role_policy_attachment" "ecs_task_execution_role_policy" {
  role       = aws_iam_role.ecs_task_execution_role.name
  policy_arn = "arn:aws:iam::aws:policy/service-role/AmazonECSTaskExecutionRolePolicy"
}

# Additional policy for accessing Secrets Manager (for production secrets)
resource "aws_iam_role_policy" "ecs_task_execution_secrets_policy" {
  name = "${var.cluster_name}-${var.environment}-secrets-access"
  role = aws_iam_role.ecs_task_execution_role.id

  policy = jsonencode({
    Version = "2012-10-17"
    Statement = [
      {
        Effect = "Allow"
        Action = [
          "secretsmanager:GetSecretValue"
        ]
        Resource = [
          "arn:aws:secretsmanager:${var.aws_region}:${data.aws_caller_identity.current.account_id}:secret:att/*"
        ]
      }
    ]
  })
}

# IAM Role for ECS Task (allows application to access AWS services like S3)
resource "aws_iam_role" "ecs_task_role" {
  name = "${var.cluster_name}-${var.environment}-task-role"

  assume_role_policy = jsonencode({
    Version = "2012-10-17"
    Statement = [
      {
        Action = "sts:AssumeRole"
        Effect = "Allow"
        Principal = {
          Service = "ecs-tasks.amazonaws.com"
        }
      }
    ]
  })

  tags = {
    Name = "ECS Task Role"
  }
}

# Policy for S3 access (for voice message uploads)
resource "aws_iam_role_policy" "ecs_task_s3_policy" {
  name = "${var.cluster_name}-${var.environment}-s3-access"
  role = aws_iam_role.ecs_task_role.id

  policy = jsonencode({
    Version = "2012-10-17"
    Statement = [
      {
        Effect = "Allow"
        Action = [
          "s3:GetObject",
          "s3:PutObject",
          "s3:DeleteObject",
          "s3:ListBucket"
        ]
        Resource = [
          "arn:aws:s3:::att-voice-messages-${var.environment}",
          "arn:aws:s3:::att-voice-messages-${var.environment}/*"
        ]
      }
    ]
  })
}

# ECS Task Definition
resource "aws_ecs_task_definition" "backend" {
  family                   = "${var.service_name}-${var.environment}"
  network_mode             = "awsvpc"
  requires_compatibilities = ["FARGATE"]
  cpu                      = var.task_cpu    # 256 = 0.25 vCPU
  memory                   = var.task_memory # 512 MB

  execution_role_arn = aws_iam_role.ecs_task_execution_role.arn
  task_role_arn      = aws_iam_role.ecs_task_role.arn

  container_definitions = jsonencode([
    {
      name      = "${var.service_name}-${var.environment}"
      image     = "${var.ecr_repository_url}:${var.image_tag}"
      essential = true

      portMappings = [
        {
          containerPort = 3000
          protocol      = "tcp"
        }
      ]

      # Environment variables - PLACEHOLDER VALUES
      # IMPORTANT: Update these with actual production values after applying Terraform
      # You can update via AWS Console -> ECS -> Task Definitions -> Create new revision
      # Or use AWS Secrets Manager and reference secrets here
      environment = [
        {
          name  = "NODE_ENV"
          value = var.environment == "prod" ? "production" : "development"
        },
        {
          name  = "PORT"
          value = "3000"
        },
        {
          name  = "AWS_REGION"
          value = var.aws_region
        },
        {
          name  = "S3_BUCKET_NAME"
          value = "att-voice-messages-${var.environment}"
        },
        {
          name  = "FIREBASE_PROJECT_ID"
          value = "att-voice-messaging-793d8"
        },
        {
          name  = "FIREBASE_SERVICE_ACCOUNT_PATH"
          value = "/app/credentials/firebase-service-account.json"
        },
        {
          name  = "APNS_PRODUCTION"
          value = var.environment == "prod" ? "true" : "false"
        }
      ]

      # Secrets from AWS Secrets Manager (uncomment after creating secrets)
      # secrets = [
      #   {
      #     name      = "MONGODB_URI"
      #     valueFrom = "arn:aws:secretsmanager:${var.aws_region}:${data.aws_caller_identity.current.account_id}:secret:att/mongodb-uri"
      #   },
      #   {
      #     name      = "JWT_SECRET"
      #     valueFrom = "arn:aws:secretsmanager:${var.aws_region}:${data.aws_caller_identity.current.account_id}:secret:att/jwt-secret"
      #   },
      #   {
      #     name      = "FIREBASE_SERVICE_ACCOUNT_JSON"
      #     valueFrom = "arn:aws:secretsmanager:${var.aws_region}:${data.aws_caller_identity.current.account_id}:secret:att/firebase-credentials"
      #   }
      # ]

      # Health check configuration
      healthCheck = {
        command     = ["CMD-SHELL", "node -e \"require('http').get('http://localhost:3000/health', (r) => {process.exit(r.statusCode === 200 ? 0 : 1)})\""]
        interval    = 30
        timeout     = 10
        retries     = 3
        startPeriod = 30
      }

      # Logging configuration
      logConfiguration = {
        logDriver = "awslogs"
        options = {
          "awslogs-group"         = aws_cloudwatch_log_group.backend.name
          "awslogs-region"        = var.aws_region
          "awslogs-stream-prefix" = "ecs"
        }
      }
    }
  ])

  tags = {
    Name        = "ATT Backend Task Definition - ${upper(var.environment)}"
    Description = "Fargate task for ATT Voice Messaging backend (${var.environment})"
  }
}
