/**
 * ATT Voice Messaging - Terraform Configuration
 *
 * This configuration manages AWS infrastructure for the ATT voice messaging app.
 * It creates separate S3 buckets for development and production environments.
 */

terraform {
  required_version = ">= 1.0"

  required_providers {
    aws = {
      source  = "hashicorp/aws"
      version = "~> 5.0"
    }
  }

  # Optional: Uncomment to use S3 backend for state management
  # backend "s3" {
  #   bucket = "att-terraform-state"
  #   key    = "voice-messaging/terraform.tfstate"
  #   region = "us-east-1"
  # }
}

provider "aws" {
  region = var.aws_region

  # Uses AWS credentials from environment variables or ~/.aws/credentials
  # AWS_ACCESS_KEY_ID and AWS_SECRET_ACCESS_KEY
}
