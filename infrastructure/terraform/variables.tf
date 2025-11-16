/**
 * Terraform Variables
 */

variable "aws_region" {
  description = "AWS region for resources"
  type        = string
  default     = "us-east-1"
}

variable "project_name" {
  description = "Project name used for resource naming"
  type        = string
  default     = "att-voice-messages"
}

variable "message_expiration_days" {
  description = "Number of days before voice messages expire (matches MESSAGE_EXPIRATION_HOURS / 24)"
  type        = number
  default     = 2 # 48 hours
}

variable "tags" {
  description = "Common tags to apply to all resources"
  type        = map(string)
  default = {
    Project     = "ATT Voice Messaging"
    ManagedBy   = "Terraform"
    Application = "voice-messaging-backend"
  }
}
