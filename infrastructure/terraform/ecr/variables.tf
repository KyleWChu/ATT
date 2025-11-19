variable "aws_region" {
  description = "AWS region for resources"
  type        = string
  default     = "us-east-1"
}

variable "environment" {
  description = "Environment name (dev, staging, prod)"
  type        = string
  default     = "prod"
}

variable "repository_name" {
  description = "Base name of the ECR repository (will be suffixed with environment)"
  type        = string
  default     = "att-backend"
}

variable "max_image_count" {
  description = "Maximum number of images to keep in repository (older images will be deleted)"
  type        = number
  default     = 5
}
