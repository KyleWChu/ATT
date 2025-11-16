/**
 * S3 Buckets for Audio Storage
 *
 * Creates separate buckets for development and production environments.
 * Each bucket is configured with:
 * - Server-side encryption (AES256)
 * - Lifecycle policy (48-hour expiration)
 * - CORS configuration for iOS uploads
 * - Versioning disabled (not needed for temporary audio files)
 * - Public access blocked (presigned URLs only)
 */

# Development S3 Bucket
resource "aws_s3_bucket" "voice_messages_dev" {
  bucket = "${var.project_name}-dev"

  tags = merge(var.tags, {
    Environment = "development"
    Name        = "${var.project_name}-dev"
  })
}

# Production S3 Bucket
resource "aws_s3_bucket" "voice_messages_prod" {
  bucket = "${var.project_name}-prod"

  tags = merge(var.tags, {
    Environment = "production"
    Name        = "${var.project_name}-prod"
  })
}

# Block Public Access - Development
resource "aws_s3_bucket_public_access_block" "voice_messages_dev" {
  bucket = aws_s3_bucket.voice_messages_dev.id

  block_public_acls       = true
  block_public_policy     = true
  ignore_public_acls      = true
  restrict_public_buckets = true
}

# Block Public Access - Production
resource "aws_s3_bucket_public_access_block" "voice_messages_prod" {
  bucket = aws_s3_bucket.voice_messages_prod.id

  block_public_acls       = true
  block_public_policy     = true
  ignore_public_acls      = true
  restrict_public_buckets = true
}

# Server-Side Encryption - Development
resource "aws_s3_bucket_server_side_encryption_configuration" "voice_messages_dev" {
  bucket = aws_s3_bucket.voice_messages_dev.id

  rule {
    apply_server_side_encryption_by_default {
      sse_algorithm = "AES256"
    }
    bucket_key_enabled = true
  }
}

# Server-Side Encryption - Production
resource "aws_s3_bucket_server_side_encryption_configuration" "voice_messages_prod" {
  bucket = aws_s3_bucket.voice_messages_prod.id

  rule {
    apply_server_side_encryption_by_default {
      sse_algorithm = "AES256"
    }
    bucket_key_enabled = true
  }
}

# Lifecycle Policy - Development
# Automatically deletes voice messages after 48 hours
resource "aws_s3_bucket_lifecycle_configuration" "voice_messages_dev" {
  bucket = aws_s3_bucket.voice_messages_dev.id

  rule {
    id     = "expire-voice-messages"
    status = "Enabled"

    filter {
      prefix = "audio/"
    }

    expiration {
      days = var.message_expiration_days
    }

    noncurrent_version_expiration {
      noncurrent_days = 1
    }
  }
}

# Lifecycle Policy - Production
resource "aws_s3_bucket_lifecycle_configuration" "voice_messages_prod" {
  bucket = aws_s3_bucket.voice_messages_prod.id

  rule {
    id     = "expire-voice-messages"
    status = "Enabled"

    filter {
      prefix = "audio/"
    }

    expiration {
      days = var.message_expiration_days
    }

    noncurrent_version_expiration {
      noncurrent_days = 1
    }
  }
}

# CORS Configuration - Development
# Allows iOS app to upload audio files directly to S3
resource "aws_s3_bucket_cors_configuration" "voice_messages_dev" {
  bucket = aws_s3_bucket.voice_messages_dev.id

  cors_rule {
    allowed_headers = ["*"]
    allowed_methods = ["GET", "PUT", "POST"]
    allowed_origins = ["*"] # In production, restrict to your app's domain
    expose_headers  = ["ETag"]
    max_age_seconds = 3000
  }
}

# CORS Configuration - Production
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
