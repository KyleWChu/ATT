# Infrastructure GitHub Issues

Copy and paste each issue below into GitHub. All issues include a note that details need further discussion.

---

## Issue 1: VPC and Networking Setup

**Title:** VPC and Networking Setup

**Body:**
```markdown
## Overview
Set up core AWS networking infrastructure for the voice messaging app.

## Scope
- VPC with public/private subnets across multiple AZs
- Internet Gateway and NAT Gateway
- Route tables and security groups
- Network ACLs

## Dependencies
None - foundational infrastructure

## Estimated Effort
2-3 hours

---

**⚠️ Note:** Details need to be discussed further before implementation. This issue is a placeholder to track the work. We'll refine subnet ranges, AZ selection, security group rules, and other specifics in a focused discussion.
```

---

## Issue 2: ECS Cluster Setup

**Title:** ECS Cluster Setup

**Body:**
```markdown
## Overview
Set up Amazon ECS cluster with Fargate for running containerized backend services.

## Scope
- Create ECS cluster for Fargate
- Set up task execution role
- Configure CloudWatch log groups
- Basic cluster configuration

## Dependencies
- VPC and Networking Setup (Issue #1)

## Estimated Effort
2 hours

---

**⚠️ Note:** Details need to be discussed further before implementation. This issue is a placeholder to track the work. We'll refine cluster settings, capacity providers, and deployment strategies in a focused discussion.
```

---

## Issue 3: S3 Bucket for Voice Messages

**Title:** S3 Bucket for Voice Messages

**Body:**
```markdown
## Overview
Create S3 bucket to store voice message audio files with automatic 2-day expiration.

## Scope
- Create S3 bucket with proper naming
- Configure 2-day lifecycle policy (auto-delete)
- Enable encryption
- Block public access
- CORS configuration for uploads

## Dependencies
None

## Estimated Effort
1-2 hours

---

**⚠️ Note:** Details need to be discussed further before implementation. This issue is a placeholder to track the work. We'll refine bucket naming, lifecycle rules, CORS policies, and upload mechanisms in a focused discussion.
```

---

## Issue 4: CloudFront CDN Setup

**Title:** CloudFront CDN Setup

**Body:**
```markdown
## Overview
Set up CloudFront CDN for fast delivery of voice message audio files.

## Scope
- Create CloudFront distribution for S3
- Configure origin access identity
- SSL/TLS configuration
- Cache behaviors

## Dependencies
- S3 Bucket for Voice Messages (Issue #3)

## Estimated Effort
2 hours

---

**⚠️ Note:** Details need to be discussed further before implementation. This issue is a placeholder to track the work. We'll refine CDN settings, cache policies, and distribution configurations in a focused discussion.
```

---

## Issue 5: SQS Queue for Transcription Jobs

**Title:** SQS Queue for Transcription Jobs

**Body:**
```markdown
## Overview
Set up SQS queue to handle asynchronous transcription jobs for voice messages.

## Scope
- Create SQS queue
- Configure dead letter queue
- Set retention and visibility timeout
- IAM policies for access

## Dependencies
None

## Estimated Effort
1 hour

---

**⚠️ Note:** Details need to be discussed further before implementation. This issue is a placeholder to track the work. We'll refine queue settings, retry policies, and worker configurations in a focused discussion.
```

---

## Issue 6: Database Setup (MongoDB)

**Title:** Database Setup (MongoDB)

**Body:**
```markdown
## Overview
Set up MongoDB database for storing users, groups, and message metadata.

## Scope
- Decision: MongoDB Atlas vs AWS DocumentDB
- Set up database cluster
- Configure VPC peering (if Atlas) or VPC integration
- Security groups and access control
- Backup configuration

## Dependencies
- VPC and Networking Setup (Issue #1)

## Estimated Effort
3-4 hours

---

**⚠️ Note:** Details need to be discussed further before implementation. This issue is a placeholder to track the work. We'll decide between Atlas vs DocumentDB, discuss cluster sizing, backup strategies, and connection patterns in a focused discussion.

**Recommendation:** MongoDB Atlas for MVP speed and managed service benefits.
```

---

## Issue 7: Redis Cache Setup

**Title:** Redis Cache Setup

**Body:**
```markdown
## Overview
Set up Redis cache (ElastiCache) for caching API responses and session data.

## Scope
- ElastiCache Redis cluster
- Subnet group configuration
- Security group rules
- Parameter group settings

## Dependencies
- VPC and Networking Setup (Issue #1)

## Estimated Effort
2 hours

---

**⚠️ Note:** Details need to be discussed further before implementation. This issue is a placeholder to track the work. We'll refine cluster size, persistence settings, and caching strategies in a focused discussion.
```

---

## Issue 8: IAM Roles and Policies

**Title:** IAM Roles and Policies

**Body:**
```markdown
## Overview
Create IAM roles and policies following principle of least privilege for all services.

## Scope
- ECS task execution role
- ECS task role (for S3, SQS access)
- CI/CD deployment role
- Service-specific policies

## Dependencies
All infrastructure services should be defined first

## Estimated Effort
2-3 hours

---

**⚠️ Note:** Details need to be discussed further before implementation. This issue is a placeholder to track the work. We'll refine specific permissions, trust relationships, and security boundaries in a focused discussion.
```

---

## Issue 9: Secrets Management

**Title:** Secrets Management

**Body:**
```markdown
## Overview
Set up AWS Secrets Manager for storing sensitive credentials and API keys.

## Scope
- AWS Secrets Manager setup
- Store APNs keys/certificates
- Store database credentials
- Store API keys (OpenAI Whisper)
- Rotation policies

## Dependencies
None

## Estimated Effort
1-2 hours

---

**⚠️ Note:** Details need to be discussed further before implementation. This issue is a placeholder to track the work. We'll refine secret rotation strategies, access patterns, and integration methods in a focused discussion.
```

---

## Issue 10: CloudWatch Monitoring & Alarms

**Title:** CloudWatch Monitoring & Alarms

**Body:**
```markdown
## Overview
Set up CloudWatch monitoring, logging, and alarms for all infrastructure components.

## Scope
- Log groups for all services
- Metrics and dashboards
- Alarms for critical events
- SNS topics for notifications

## Dependencies
All infrastructure components should be deployed

## Estimated Effort
2-3 hours

---

**⚠️ Note:** Details need to be discussed further before implementation. This issue is a placeholder to track the work. We'll refine specific metrics to track, alarm thresholds, and notification strategies in a focused discussion.
```

---

## Issue 11: CI/CD Pipeline Setup

**Title:** CI/CD Pipeline Setup

**Body:**
```markdown
## Overview
Set up automated CI/CD pipeline for building and deploying backend services.

## Scope
- GitHub Actions workflow
- Build and push Docker images to ECR
- Deploy to ECS
- Terraform deployment automation

## Dependencies
- ECS Cluster Setup (Issue #2)

## Estimated Effort
4-5 hours

---

**⚠️ Note:** Details need to be discussed further before implementation. This issue is a placeholder to track the work. We'll refine deployment strategies, testing requirements, and rollback procedures in a focused discussion.
```

---

## How to Create These Issues

1. Go to https://github.com/KyleWChu/ATT/issues/new
2. Copy the **Title** for each issue
3. Copy the **Body** content (everything inside the code block)
4. Paste into GitHub
5. Optionally add labels like: `infrastructure`, `terraform`, `needs-discussion`
6. Click "Submit new issue"
7. Repeat for all 11 issues

## Suggested Labels to Create

- `infrastructure` - For all infrastructure-related issues
- `terraform` - For Terraform-specific work
- `needs-discussion` - Issues requiring detailed planning
- `phase-1` / `phase-2` / `phase-3` - For organizing by phase

## Issue Dependencies Overview

```
Phase 1: Foundation
├── Issue #1: VPC and Networking ───┬─→ Issue #2: ECS Cluster
│                                   ├─→ Issue #6: Database
│                                   └─→ Issue #7: Redis Cache
│
Phase 2: Storage & CDN
├── Issue #3: S3 Bucket ───────────────→ Issue #4: CloudFront CDN
│
Phase 3: Queue & Async
├── Issue #5: SQS Queue (standalone)
│
Phase 4: Security
├── Issue #8: IAM Roles (depends on all services)
├── Issue #9: Secrets Manager (standalone)
│
Phase 5: Operations
├── Issue #10: Monitoring (depends on all services)
└── Issue #11: CI/CD (depends on ECS)
```
