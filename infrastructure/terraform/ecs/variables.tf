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

variable "cluster_name" {
  description = "Base name of the ECS cluster (will be suffixed with environment)"
  type        = string
  default     = "att-backend-cluster"
}

variable "service_name" {
  description = "Base name of the ECS service and task family (will be suffixed with environment)"
  type        = string
  default     = "att-backend"
}

variable "task_cpu" {
  description = "CPU units for the task (256 = 0.25 vCPU)"
  type        = string
  default     = "256"
}

variable "task_memory" {
  description = "Memory for the task in MB"
  type        = string
  default     = "512"
}

variable "ecr_repository_url" {
  description = "Full URL of the ECR repository (output from ecr module)"
  type        = string
  # Example: "123456789012.dkr.ecr.us-east-1.amazonaws.com/att-backend"
  # You'll need to set this after creating the ECR repository
}

variable "image_tag" {
  description = "Docker image tag to deploy"
  type        = string
  default     = "latest"
}

variable "log_retention_days" {
  description = "Number of days to retain CloudWatch logs"
  type        = number
  default     = 7
}
