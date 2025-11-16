# S3 Bucket Outputs
output "s3_bucket_dev" {
  description = "Name of the development S3 bucket (use in .env for local development)"
  value       = aws_s3_bucket.voice_messages_dev.id
}

output "s3_bucket_prod" {
  description = "Name of the production S3 bucket (use in production .env)"
  value       = aws_s3_bucket.voice_messages_prod.id
}

output "s3_bucket_dev_arn" {
  description = "ARN of the development S3 bucket"
  value       = aws_s3_bucket.voice_messages_dev.arn
}

output "s3_bucket_prod_arn" {
  description = "ARN of the production S3 bucket"
  value       = aws_s3_bucket.voice_messages_prod.arn
}

output "aws_region" {
  description = "AWS region where resources are created"
  value       = var.aws_region
}

# IAM User Outputs
output "iam_user_name" {
  description = "Name of the IAM user for backend access"
  value       = aws_iam_user.backend_s3_user.name
}

output "iam_user_arn" {
  description = "ARN of the IAM user"
  value       = aws_iam_user.backend_s3_user.arn
}

output "aws_access_key_id" {
  description = "AWS Access Key ID for backend (copy to .env)"
  value       = aws_iam_access_key.backend_s3_key.id
  sensitive   = false # Show in output for easy copying
}

output "aws_secret_access_key" {
  description = "AWS Secret Access Key for backend (copy to .env) - SENSITIVE"
  value       = aws_iam_access_key.backend_s3_key.secret
  sensitive   = true # Hidden by default, use terraform output aws_secret_access_key to view
}

# Configuration Summary
output "configuration_summary" {
  description = "Summary of S3 configuration"
  value = {
    dev_bucket               = aws_s3_bucket.voice_messages_dev.id
    prod_bucket              = aws_s3_bucket.voice_messages_prod.id
    region                   = var.aws_region
    message_expiration_days  = var.message_expiration_days
    encryption               = "AES256"
    public_access_blocked    = true
    iam_user                 = aws_iam_user.backend_s3_user.name
  }
}

# Environment File Templates
output "env_dev_template" {
  description = "Template for backend/.env (development)"
  value = <<-EOT
    # Development Environment - Add to backend/.env
    AWS_REGION=${var.aws_region}
    AWS_ACCESS_KEY_ID=${aws_iam_access_key.backend_s3_key.id}
    AWS_SECRET_ACCESS_KEY=${aws_iam_access_key.backend_s3_key.secret}
    S3_BUCKET_NAME=${aws_s3_bucket.voice_messages_dev.id}
  EOT
  sensitive = true
}

output "env_prod_template" {
  description = "Template for production .env"
  value = <<-EOT
    # Production Environment - Add to production .env
    AWS_REGION=${var.aws_region}
    AWS_ACCESS_KEY_ID=${aws_iam_access_key.backend_s3_key.id}
    AWS_SECRET_ACCESS_KEY=${aws_iam_access_key.backend_s3_key.secret}
    S3_BUCKET_NAME=${aws_s3_bucket.voice_messages_prod.id}
  EOT
  sensitive = true
}
