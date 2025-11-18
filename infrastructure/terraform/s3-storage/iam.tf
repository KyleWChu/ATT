# IAM User and Policy for Backend S3 Access
# Creates IAM user with least-privilege access to voice messages bucket

# IAM User for backend application (local dev + initial deployment)
resource "aws_iam_user" "backend_s3_user" {
  name = var.iam_user_name

  tags = {
    Name        = "Backend S3 User"
    Description = "Service account for backend to access S3 voice messages bucket"
    Purpose     = "Local development and programmatic S3 access"
  }
}

# IAM Policy - least privilege access to voice messages buckets (dev and prod)
resource "aws_iam_policy" "backend_s3_policy" {
  name        = "${var.iam_user_name}-policy"
  description = "Allow backend to manage voice messages in S3 buckets (dev and prod)"

  policy = jsonencode({
    Version = "2012-10-17"
    Statement = [
      {
        Sid    = "ListBuckets"
        Effect = "Allow"
        Action = [
          "s3:ListBucket",
          "s3:GetBucketLocation"
        ]
        Resource = [
          aws_s3_bucket.voice_messages_dev.arn,
          aws_s3_bucket.voice_messages_prod.arn
        ]
      },
      {
        Sid    = "ManageObjects"
        Effect = "Allow"
        Action = [
          "s3:PutObject",
          "s3:GetObject",
          "s3:HeadObject",
          "s3:DeleteObject",
          "s3:GetObjectAttributes"
        ]
        Resource = [
          "${aws_s3_bucket.voice_messages_dev.arn}/*",
          "${aws_s3_bucket.voice_messages_prod.arn}/*"
        ]
      }
    ]
  })

  tags = {
    Name = "Backend S3 Access Policy"
  }
}

# Attach policy to user
resource "aws_iam_user_policy_attachment" "backend_s3_attach" {
  user       = aws_iam_user.backend_s3_user.name
  policy_arn = aws_iam_policy.backend_s3_policy.arn
}

# Generate access keys for programmatic access
resource "aws_iam_access_key" "backend_s3_key" {
  user = aws_iam_user.backend_s3_user.name
}

# NOTE: IAM Role for ECS (Task #67 - Future)
# When deploying to AWS ECS in Phase 8, create an IAM Role with the same
# policy attached. The AWS SDK will automatically use the role instead of
# these access keys when running on ECS.
#
# Example for future reference:
# resource "aws_iam_role" "backend_ecs_task_role" {
#   name = "att-backend-ecs-task-role"
#   assume_role_policy = jsonencode({
#     Version = "2012-10-17"
#     Statement = [{
#       Effect = "Allow"
#       Principal = { Service = "ecs-tasks.amazonaws.com" }
#       Action = "sts:AssumeRole"
#     }]
#   })
# }
#
# resource "aws_iam_role_policy_attachment" "backend_ecs_s3_attach" {
#   role       = aws_iam_role.backend_ecs_task_role.name
#   policy_arn = aws_iam_policy.backend_s3_policy.arn
# }
