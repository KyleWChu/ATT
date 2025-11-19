output "repository_url" {
  description = "Full URL of the ECR repository (use for docker tag and push)"
  value       = aws_ecr_repository.backend.repository_url
}

output "repository_name" {
  description = "Name of the ECR repository"
  value       = aws_ecr_repository.backend.name
}

output "repository_arn" {
  description = "ARN of the ECR repository"
  value       = aws_ecr_repository.backend.arn
}

output "registry_id" {
  description = "Registry ID where the repository was created"
  value       = aws_ecr_repository.backend.registry_id
}
