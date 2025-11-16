/**
 * Terraform Outputs
 *
 * These values are displayed after terraform apply and can be used
 * to update your .env files.
 */

output "s3_bucket_dev" {
  description = "Development S3 bucket name (use in .env for local development)"
  value       = aws_s3_bucket.voice_messages_dev.bucket
}

output "s3_bucket_prod" {
  description = "Production S3 bucket name (use in production .env)"
  value       = aws_s3_bucket.voice_messages_prod.bucket
}

output "s3_bucket_dev_arn" {
  description = "Development S3 bucket ARN"
  value       = aws_s3_bucket.voice_messages_dev.arn
}

output "s3_bucket_prod_arn" {
  description = "Production S3 bucket ARN"
  value       = aws_s3_bucket.voice_messages_prod.arn
}

output "aws_region" {
  description = "AWS region where resources are created"
  value       = var.aws_region
}

output "configuration_summary" {
  description = "Summary of S3 configuration"
  value = {
    dev_bucket               = aws_s3_bucket.voice_messages_dev.bucket
    prod_bucket              = aws_s3_bucket.voice_messages_prod.bucket
    region                   = var.aws_region
    message_expiration_days  = var.message_expiration_days
    encryption               = "AES256"
    public_access_blocked    = true
  }
}
