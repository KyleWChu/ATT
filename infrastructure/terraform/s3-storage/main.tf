# S3 Storage for Voice Messages
# Creates S3 bucket with encryption, CORS, and lifecycle policies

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
  #   key            = "s3-storage/terraform.tfstate"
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

# S3 bucket for voice messages
resource "aws_s3_bucket" "voice_messages" {
  bucket = var.bucket_name

  tags = {
    Name        = "Voice Messages Storage"
    Description = "Stores voice message audio files with 48h expiration"
  }
}

# Enable server-side encryption (AES256)
resource "aws_s3_bucket_server_side_encryption_configuration" "voice_messages" {
  bucket = aws_s3_bucket.voice_messages.id

  rule {
    apply_server_side_encryption_by_default {
      sse_algorithm = "AES256"
    }
  }
}

# Block public access (files only accessible via presigned URLs)
resource "aws_s3_bucket_public_access_block" "voice_messages" {
  bucket = aws_s3_bucket.voice_messages.id

  block_public_acls       = true
  block_public_policy     = true
  ignore_public_acls      = true
  restrict_public_buckets = true
}

# CORS configuration for iOS uploads
resource "aws_s3_bucket_cors_configuration" "voice_messages" {
  bucket = aws_s3_bucket.voice_messages.id

  cors_rule {
    allowed_headers = ["*"]
    allowed_methods = ["GET", "PUT", "POST", "DELETE"]
    allowed_origins = ["*"] # TODO: Restrict to production domain in production
    expose_headers  = ["ETag"]
    max_age_seconds = 3000
  }
}

# Lifecycle policy - delete objects after 48 hours
resource "aws_s3_bucket_lifecycle_configuration" "voice_messages" {
  bucket = aws_s3_bucket.voice_messages.id

  rule {
    id     = "delete-after-48h"
    status = "Enabled"

    filter {} # Apply to all objects in bucket

    expiration {
      days = 2 # 48 hours
    }

    noncurrent_version_expiration {
      noncurrent_days = 1
    }
  }
}

# Enable versioning (optional, but good for recovery)
resource "aws_s3_bucket_versioning" "voice_messages" {
  bucket = aws_s3_bucket.voice_messages.id

  versioning_configuration {
    status = "Enabled"
  }
}
