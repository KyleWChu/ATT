import express, { Request, Response } from 'express';
import { config } from './config';
import { connectToDatabase, setupConnectionListeners, closeDatabaseConnection } from './db/connection';
import healthRouter from './routes/health';
import authRouter from './routes/auth';
import groupsRouter from './routes/groups';
import messagesRouter from './routes/messages';
import usersRouter from './routes/users';
import notificationsRouter from './routes/notifications';

// Import models to register them with Mongoose
import './models/User';
import './models/Group';
import './models/VoiceMessage';
import './models/PendingInvite';

const app = express();

// Middleware
app.use(express.json());
app.use(express.urlencoded({ extended: true }));

// Routes
app.use(healthRouter);
app.use(authRouter);
app.use(groupsRouter);
app.use(messagesRouter);
app.use(usersRouter);
app.use(notificationsRouter);

// Basic route
app.get('/', (_req: Request, res: Response) => {
  res.json({
    message: 'ATT Voice Messaging API',
    status: 'Server is running',
    environment: config.server.nodeEnv,
    timestamp: new Date().toISOString(),
  });
});

// Initialize server
async function startServer() {
  try {
    // Setup MongoDB connection event listeners
    setupConnectionListeners();

    // Log registered models
    console.log('📦 Mongoose models loaded: User, Group, VoiceMessage');

    // Attempt to connect to MongoDB (non-blocking - server starts even if MongoDB is down)
    await connectToDatabase();

    // Start HTTP server
    app.listen(config.server.port, () => {
      console.log(`🚀 Server running on http://localhost:${config.server.port}`);
      console.log(`📝 Environment: ${config.server.nodeEnv}`);
      console.log(`⏰ Started at: ${new Date().toISOString()}`);
      console.log(`🏥 Health check: http://localhost:${config.server.port}/health`);
    });
  } catch (error) {
    console.error('❌ Failed to start server:', error);
    process.exit(1);
  }
}

// Handle graceful shutdown
async function gracefulShutdown(signal: string) {
  console.log(`\n${signal} signal received: closing HTTP server`);

  try {
    // Close database connection
    await closeDatabaseConnection();
    console.log('✅ Graceful shutdown complete');
    process.exit(0);
  } catch (error) {
    console.error('❌ Error during shutdown:', error);
    process.exit(1);
  }
}

process.on('SIGTERM', () => gracefulShutdown('SIGTERM'));
process.on('SIGINT', () => gracefulShutdown('SIGINT'));

// Start the server
startServer();
