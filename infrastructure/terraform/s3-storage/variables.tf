variable "aws_region" {
  description = "AWS region for resources"
  type        = string
  default     = "us-east-1"
}

variable "project_name" {
  description = "Project name prefix for bucket naming"
  type        = string
  default     = "att-voice-messages"
}

variable "iam_user_name" {
  description = "Name of the IAM user for backend S3 access"
  type        = string
  default     = "att-backend-s3-user"
}

variable "message_expiration_days" {
  description = "Number of days before voice messages expire (48 hours = 2 days)"
  type        = number
  default     = 2
}
