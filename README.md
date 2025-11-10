# ATT

A monorepo containing the iOS app, backend services, and infrastructure for the ATT project.

## Repository Structure

This repository is organized as a monorepo with three main sections:

### 📱 [ios/](./ios)
Contains the iOS application built with Swift and SwiftUI.

- **ios/App/**: Main application code
- **ios/Tests/**: Unit and UI tests
- **ios/Resources/**: Assets and resources

See [ios/README.md](./ios/README.md) for more details.

### 🔧 [backend/](./backend)
Contains backend services, APIs, and business logic.

- **backend/api/**: API server implementation
- **backend/services/**: Microservices
- **backend/shared/**: Shared utilities
- **backend/tests/**: Backend tests

See [backend/README.md](./backend/README.md) for more details.

### 🏗️ [infrastructure/](./infrastructure)
Contains infrastructure as code and deployment configurations.

- **infrastructure/terraform/**: Terraform configurations
- **infrastructure/kubernetes/**: Kubernetes manifests
- **infrastructure/docker/**: Docker configurations
- **infrastructure/scripts/**: Deployment scripts

See [infrastructure/README.md](./infrastructure/README.md) for more details.

## Getting Started

### Prerequisites

- iOS Development: Xcode 15.0+, iOS 17.0+
- Backend Development: TBD based on your tech stack
- Infrastructure: Cloud provider CLI, Terraform, Docker

### Development Workflow

1. **iOS Development**: Navigate to `ios/` and follow the iOS README
2. **Backend Development**: Navigate to `backend/` and follow the Backend README
3. **Infrastructure Changes**: Navigate to `infrastructure/` and follow the Infrastructure README

## Contributing

TBD - Add contribution guidelines here

## License

TBD - Add license information here