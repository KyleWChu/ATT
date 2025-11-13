variable "aws_region" {
  description = "AWS region for resources"
  type        = string
  default     = "us-east-1"
}

variable "environment" {
  description = "Environment name (dev, staging, prod)"
  type        = string
  default     = "dev"
}

variable "bucket_name" {
  description = "Name of the S3 bucket for voice messages"
  type        = string
  default     = "att-voice-messages"
}

variable "iam_user_name" {
  description = "Name of the IAM user for backend S3 access"
  type        = string
  default     = "att-backend-s3-user"
}
