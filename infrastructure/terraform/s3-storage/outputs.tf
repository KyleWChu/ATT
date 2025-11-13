output "bucket_name" {
  description = "Name of the S3 bucket for voice messages"
  value       = aws_s3_bucket.voice_messages.id
}

output "bucket_arn" {
  description = "ARN of the S3 bucket"
  value       = aws_s3_bucket.voice_messages.arn
}

output "bucket_region" {
  description = "Region of the S3 bucket"
  value       = aws_s3_bucket.voice_messages.region
}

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

output "env_file_template" {
  description = "Template for backend/.env file"
  value = <<-EOT
    # Add these to backend/.env
    AWS_REGION=${aws_s3_bucket.voice_messages.region}
    AWS_ACCESS_KEY_ID=${aws_iam_access_key.backend_s3_key.id}
    AWS_SECRET_ACCESS_KEY=${aws_iam_access_key.backend_s3_key.secret}
    S3_BUCKET_NAME=${aws_s3_bucket.voice_messages.id}
  EOT
  sensitive = true
}
