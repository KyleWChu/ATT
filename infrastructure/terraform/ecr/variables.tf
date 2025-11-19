variable "aws_region" {
  description = "AWS region for resources"
  type        = string
  default     = "us-east-1"
}

variable "repository_name" {
  description = "Name of the ECR repository"
  type        = string
  default     = "att-backend"
}

variable "max_image_count" {
  description = "Maximum number of images to keep in repository (older images will be deleted)"
  type        = number
  default     = 5
}
