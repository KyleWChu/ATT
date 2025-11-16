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
      Project   = "ATT-VoiceMessaging"
      ManagedBy = "Terraform"
    }
  }
}

# Development S3 bucket
resource "aws_s3_bucket" "voice_messages_dev" {
  bucket = "${var.project_name}-dev"

  tags = {
    Name        = "Voice Messages Storage - Dev"
    Description = "Stores voice message audio files with 48h expiration for development"
    Environment = "development"
  }
}

# Production S3 bucket
resource "aws_s3_bucket" "voice_messages_prod" {
  bucket = "${var.project_name}-prod"

  tags = {
    Name        = "Voice Messages Storage - Prod"
    Description = "Stores voice message audio files with 48h expiration for production"
    Environment = "production"
  }
}

# Enable server-side encryption (AES256) - Development
resource "aws_s3_bucket_server_side_encryption_configuration" "voice_messages_dev" {
  bucket = aws_s3_bucket.voice_messages_dev.id

  rule {
    apply_server_side_encryption_by_default {
      sse_algorithm = "AES256"
    }
    bucket_key_enabled = true
  }
}

# Enable server-side encryption (AES256) - Production
resource "aws_s3_bucket_server_side_encryption_configuration" "voice_messages_prod" {
  bucket = aws_s3_bucket.voice_messages_prod.id

  rule {
    apply_server_side_encryption_by_default {
      sse_algorithm = "AES256"
    }
    bucket_key_enabled = true
  }
}

# Block public access (files only accessible via presigned URLs) - Development
resource "aws_s3_bucket_public_access_block" "voice_messages_dev" {
  bucket = aws_s3_bucket.voice_messages_dev.id

  block_public_acls       = true
  block_public_policy     = true
  ignore_public_acls      = true
  restrict_public_buckets = true
}

# Block public access (files only accessible via presigned URLs) - Production
resource "aws_s3_bucket_public_access_block" "voice_messages_prod" {
  bucket = aws_s3_bucket.voice_messages_prod.id

  block_public_acls       = true
  block_public_policy     = true
  ignore_public_acls      = true
  restrict_public_buckets = true
}

# CORS configuration for iOS uploads - Development
resource "aws_s3_bucket_cors_configuration" "voice_messages_dev" {
  bucket = aws_s3_bucket.voice_messages_dev.id

  cors_rule {
    allowed_headers = ["*"]
    allowed_methods = ["GET", "PUT", "POST"]
    allowed_origins = ["*"] # Allow all origins for development
    expose_headers  = ["ETag"]
    max_age_seconds = 3000
  }
}

# CORS configuration for iOS uploads - Production
resource "aws_s3_bucket_cors_configuration" "voice_messages_prod" {
  bucket = aws_s3_bucket.voice_messages_prod.id

  cors_rule {
    allowed_headers = ["*"]
    allowed_methods = ["GET", "PUT", "POST"]
    allowed_origins = ["*"] # TODO: Restrict to production domain after launch
    expose_headers  = ["ETag"]
    max_age_seconds = 3000
  }
}

# Lifecycle policy - delete objects after 48 hours - Development
resource "aws_s3_bucket_lifecycle_configuration" "voice_messages_dev" {
  bucket = aws_s3_bucket.voice_messages_dev.id

  rule {
    id     = "expire-voice-messages"
    status = "Enabled"

    filter {
      prefix = "audio/" # Only expire files in audio/ prefix
    }

    expiration {
      days = var.message_expiration_days
    }

    noncurrent_version_expiration {
      noncurrent_days = 1
    }
  }
}

# Lifecycle policy - delete objects after 48 hours - Production
resource "aws_s3_bucket_lifecycle_configuration" "voice_messages_prod" {
  bucket = aws_s3_bucket.voice_messages_prod.id

  rule {
    id     = "expire-voice-messages"
    status = "Enabled"

    filter {
      prefix = "audio/" # Only expire files in audio/ prefix
    }

    expiration {
      days = var.message_expiration_days
    }

    noncurrent_version_expiration {
      noncurrent_days = 1
    }
  }
}

# Versioning - Development (disabled for temporary files)
resource "aws_s3_bucket_versioning" "voice_messages_dev" {
  bucket = aws_s3_bucket.voice_messages_dev.id

  versioning_configuration {
    status = "Disabled"
  }
}

# Versioning - Production (disabled for temporary files)
resource "aws_s3_bucket_versioning" "voice_messages_prod" {
  bucket = aws_s3_bucket.voice_messages_prod.id

  versioning_configuration {
    status = "Disabled"
  }
}
