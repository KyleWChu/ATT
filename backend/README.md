# ATT Backend - Voice Messaging API

TypeScript + Express backend for the ATT Voice Messaging application.

## Tech Stack

- **Runtime**: Node.js v20.19.5
- **Framework**: Express.js
- **Language**: TypeScript (strict mode)
- **Database**: MongoDB (Mongoose ODM)
- **Authentication**: Firebase Admin SDK + JWT
- **Storage**: AWS S3 SDK v3
- **Validation**: Zod
- **Code Quality**: ESLint + Prettier

## Project Structure

```
backend/
├── src/
│   ├── config/       # Configuration and environment setup
│   ├── db/           # Database connection and utilities
│   ├── middleware/   # Express middleware (auth, validation, etc.)
│   ├── models/       # Mongoose schemas and models
│   ├── routes/       # API route handlers
│   ├── services/     # Business logic and external services
│   ├── types/        # TypeScript type definitions
│   └── index.ts      # Application entry point
├── tests/            # Integration and unit tests
├── credentials/      # Service account credentials (gitignored)
├── dist/             # Compiled JavaScript output (gitignored)
└── node_modules/     # Dependencies (gitignored)
```

## Prerequisites

- Node.js >= 20.0.0 (recommended: 20.19.5)
- npm or yarn package manager
- MongoDB Atlas connection string
- Firebase service account credentials
- AWS S3 bucket and IAM credentials

## Getting Started

### 1. Install Dependencies

```bash
cd backend
npm install
```

This installs all production and development dependencies defined in `package.json`.

### 2. Configure Environment Variables

Copy the example environment file and fill in your credentials:

```bash
cp .env.example .env
```

Edit `.env` and update the following variables:

```bash
# Required Configuration
MONGODB_URI=mongodb+srv://username:password@cluster.mongodb.net/database
AWS_ACCESS_KEY_ID=your_aws_access_key
AWS_SECRET_ACCESS_KEY=your_aws_secret_key
JWT_SECRET=your_random_32_character_secret_here

# Optional (defaults provided)
NODE_ENV=development
PORT=3000
```

**Database Setup (Development vs Production):**

This project uses separate databases for development and production:

- **Development** (current setup): Your `.env` file points to a development database
  - Contains test users (created by `npm run seed-test-data`)
  - Safe for creating/deleting test data
  - Example: `att-voice-messaging` or `att-dev`

- **Production** (future deployment): When ready to deploy, create a new database
  - Update production environment variables to use a different database name
  - Example: `att-production` or `att-prod`
  - Keep completely separate from development data

This separation ensures test data never pollutes production, and you can safely experiment during development.

### 3. Add Firebase Service Account

Place your Firebase service account JSON file in `credentials/`:

```bash
# Download from Firebase Console > Project Settings > Service Accounts
mv /path/to/firebase-service-account.json credentials/firebase-service-account.json
```

### 4. Start Development Server

```bash
npm run dev
```

Server will start at `http://localhost:3000` with hot-reloading enabled.

## Available Scripts

| Script | Description |
|--------|-------------|
| `npm run dev` | Start development server with hot-reloading (nodemon + ts-node) |
| `npm run build` | Compile TypeScript to JavaScript in `dist/` folder |
| `npm start` | Run production server from compiled JavaScript |
| `npm test` | Run all integration tests |
| `npm run test:watch` | Run tests in watch mode (re-run on file changes) |
| `npm run test:coverage` | Run tests with coverage report |
| `npm run lint` | Check code quality with ESLint |
| `npm run lint:fix` | Auto-fix ESLint issues |
| `npm run format` | Format code with Prettier |
| `npm run type-check` | Check TypeScript types without emitting files |
| `npm run seed-test-data` | **DEV ONLY:** Create test users for manual testing |

## Development Workflow

### Running the Server

```bash
# Development (with hot-reloading)
npm run dev

# Production build
npm run build
npm start
```

### Code Quality

```bash
# Check for linting errors
npm run lint

# Auto-fix linting errors
npm run lint:fix

# Format all TypeScript files
npm run format

# Check types without building
npm run type-check
```

### Making Changes

1. Edit files in `src/`
2. Server auto-restarts on save (in dev mode)
3. Run `npm run lint` and `npm run format` before committing
4. TypeScript strict mode enforces type safety

## TypeScript Configuration

This project uses **strict mode** for maximum type safety:

- ✅ `strictNullChecks`: Must handle null/undefined explicitly
- ✅ `noImplicitAny`: All variables must have types
- ✅ `strictFunctionTypes`: Function parameters are type-safe
- ✅ Additional strict checks enabled

See `tsconfig.json` for full configuration.

## Environment Variables

| Variable | Required | Default | Description |
|----------|----------|---------|-------------|
| `NODE_ENV` | No | `development` | Environment (development/production) |
| `PORT` | No | `3000` | Server port |
| `MONGODB_URI` | Yes | - | MongoDB connection string |
| `FIREBASE_PROJECT_ID` | Yes | - | Firebase project ID |
| `FIREBASE_SERVICE_ACCOUNT_PATH` | Yes | `./credentials/firebase-service-account.json` | Path to Firebase credentials |
| `AWS_REGION` | Yes | `us-east-1` | AWS region |
| `AWS_ACCESS_KEY_ID` | Yes | - | AWS access key |
| `AWS_SECRET_ACCESS_KEY` | Yes | - | AWS secret key |
| `S3_BUCKET_NAME` | Yes | - | S3 bucket name |
| `JWT_SECRET` | Yes | - | JWT signing secret (min 32 chars) |
| `JWT_EXPIRATION` | No | `30d` | JWT token expiration |

See `.env.example` for complete list.

## Testing

### Automated Integration Tests

We have comprehensive integration tests that verify API endpoints, database operations, and business logic.

**Run all tests:**
```bash
npm test
```

**Run tests in watch mode:**
```bash
npm run test:watch
```

**Run tests with coverage:**
```bash
npm run test:coverage
```

**Test coverage:**
- Authentication (POST /auth)
- Group management (create, list, add members)
- Voice messages (upload, create, list, mark as played)
- Play All feature (unheard messages)

**Documentation:** See [docs/INTEGRATION-TESTS.md](./docs/INTEGRATION-TESTS.md) for complete architecture, test database lifecycle, and how to write new tests.

### Manual Testing with curl

For quick manual testing during development, we provide test tokens that bypass Firebase authentication.

**Quick Start:**
```bash
# 1. Seed test users (creates 3 users in MongoDB)
npm run seed-test-data

# 2. Start server
npm run dev

# 3. Test with curl using test tokens
curl -X POST http://localhost:3000/groups \
  -H "Content-Type: application/json" \
  -H "Authorization: Bearer test-user-1" \
  -d '{"name": "Test Group", "memberPhoneNumbers": ["+0987654321"]}'
```

**Security:** Test token bypass only works when `NODE_ENV=development` or `NODE_ENV=test` and is automatically disabled in production.

**Documentation:** See [TESTING.md](./TESTING.md) for manual testing guide with curl examples.

## API Endpoints

### Health Check
```
GET /
```

Returns server status and timestamp.

**Response:**
```json
{
  "message": "ATT Voice Messaging API",
  "status": "Server is running",
  "environment": "development",
  "timestamp": "2025-11-14T01:00:00.000Z"
}
```

Additional endpoints will be documented as they are implemented.

## Troubleshooting

### Port Already in Use

```bash
# Find process using port 3000
lsof -i :3000

# Kill the process
kill -9 <PID>

# Or change port in .env
PORT=3001
```

### Module Not Found Errors

```bash
# Clear node_modules and reinstall
rm -rf node_modules package-lock.json
npm install
```

### TypeScript Errors

```bash
# Check for type errors
npm run type-check

# Rebuild from scratch
npm run build
```

## Next Steps

- [ ] Task #7: Setup environment variables and config loader
- [ ] Task #8: Create health check endpoint
- [ ] Task #9: Setup Mongoose connection
- [ ] Task #10: Define Mongoose schemas

## Contributing

1. Follow existing code style (enforced by ESLint + Prettier)
2. Maintain strict TypeScript types
3. Test changes before committing
4. Update this README as needed

## License

TBD
