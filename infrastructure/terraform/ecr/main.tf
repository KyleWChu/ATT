# ECR Repository for ATT Backend Docker Images
# Creates a private repository with lifecycle policy to manage image retention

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
  #   key            = "ecr/terraform.tfstate"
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

# ECR Repository for backend Docker images
resource "aws_ecr_repository" "backend" {
  name                 = "${var.repository_name}-${var.environment}"
  image_tag_mutability = "MUTABLE" # Allow overwriting tags like "latest"

  # Enable image scanning for security vulnerabilities
  image_scanning_configuration {
    scan_on_push = true
  }

  # Enable encryption at rest
  encryption_configuration {
    encryption_type = "AES256"
  }

  tags = {
    Name        = "ATT Backend Repository"
    Description = "Docker images for ATT Voice Messaging backend"
  }
}

# Lifecycle policy - keep only 5 most recent images to save storage costs
resource "aws_ecr_lifecycle_policy" "backend" {
  repository = aws_ecr_repository.backend.name

  policy = jsonencode({
    rules = [
      {
        rulePriority = 1
        description  = "Keep only last 5 images"
        selection = {
          tagStatus     = "any"
          countType     = "imageCountMoreThan"
          countNumber   = var.max_image_count
        }
        action = {
          type = "expire"
        }
      }
    ]
  })
}

# Repository policy - allow ECS task execution role to pull images
resource "aws_ecr_repository_policy" "backend" {
  repository = aws_ecr_repository.backend.name

  policy = jsonencode({
    Version = "2012-10-17"
    Statement = [
      {
        Sid    = "AllowECSTaskExecutionRole"
        Effect = "Allow"
        Principal = {
          Service = "ecs-tasks.amazonaws.com"
        }
        Action = [
          "ecr:BatchCheckLayerAvailability",
          "ecr:BatchGetImage",
          "ecr:GetDownloadUrlForLayer"
        ]
      }
    ]
  })
}
