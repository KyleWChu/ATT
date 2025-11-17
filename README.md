# ATT (After the Tone)

A monorepo containing the React Native mobile app, backend services, and infrastructure for the ATT voice messaging project.

## Repository Structure

This repository is organized as a monorepo with three main sections:

### 📱 [mobile/](./mobile)
Contains the React Native mobile application with TypeScript.

- **mobile/src/**: Application source code
  - **screens/**: Auth, groups, and messages screens
  - **services/**: API client, audio, storage
  - **stores/**: Zustand state management
  - **types/**: TypeScript definitions
- **mobile/ios/**: Native iOS code (bare workflow)
- **mobile/android/**: Native Android code (future)

See [mobile/README.md](./mobile/README.md) for more details.

### 🔧 [backend/](./backend)
Contains backend services, APIs, and business logic built with Express + TypeScript.

- **backend/src/**: Source code
  - **routes/**: API endpoints
  - **models/**: Mongoose schemas
  - **services/**: Business logic (Firebase, S3, JWT)
  - **middleware/**: Auth and validation
- **backend/tests/**: Integration tests

See [backend/README.md](./backend/README.md) for more details.

### 🏗️ [infrastructure/](./infrastructure)
Contains infrastructure as code and deployment configurations.

- **infrastructure/terraform/**: Terraform configurations
  - **bootstrap/**: S3 backend setup
  - **s3-storage/**: Voice message storage
- **infrastructure/scripts/**: Deployment scripts (future)

See [infrastructure/README.md](./infrastructure/README.md) for more details.

## Getting Started

### Prerequisites

- **Mobile Development**: Node.js 20+, Xcode 15.0+, iOS 15.1+, CocoaPods
- **Backend Development**: Node.js 20+, MongoDB, Firebase credentials, AWS credentials
- **Infrastructure**: Terraform, AWS CLI

### Development Workflow

1. **Mobile Development**: Navigate to `mobile/` and follow the Mobile README
2. **Backend Development**: Navigate to `backend/` and follow the Backend README
3. **Infrastructure Changes**: Navigate to `infrastructure/` and follow the Infrastructure README

## Contributing

TBD - Add contribution guidelines here

## License

TBD - Add license information here