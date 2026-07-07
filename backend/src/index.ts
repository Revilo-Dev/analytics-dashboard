import express from 'express';
import cors from 'cors';
import dotenv from 'dotenv';
import { requestLogger } from './middlewares/logger';
import { errorHandler } from './middlewares/errorHandler';
import modsRouter from './routes/mods';
import snapshotsRouter from './routes/snapshots';

// Load environment variables from .env file
dotenv.config();

const app = express();
const PORT = process.env.PORT || 5000;

// Enable Cross-Origin Resource Sharing so our React frontend can connect
app.use(cors());

// Parse incoming requests with JSON payloads
app.use(express.json());

// Log incoming HTTP requests
app.use(requestLogger);

// Health Check endpoint to verify our server is active
app.get('/api/health', (req, res) => {
  res.status(200).json({
    status: 'ok',
    timestamp: new Date().toISOString(),
    env: process.env.NODE_ENV || 'development'
  });
});

// A temporary test endpoint to demonstrate our custom error handler
app.get('/api/test-error', (req, res, next) => {
  const error: any = new Error('This is a test error to verify our error handler!');
  error.statusCode = 400; // Bad Request
  next(error); // Pass the error along to our error handler middleware
});

// API Routes
app.use('/api/mods', modsRouter);
app.use('/api/snapshots', snapshotsRouter);

// Register the global error handler middleware (must be registered last!)
app.use(errorHandler);

// Start the web server
app.listen(PORT, () => {
  console.log(`[Server] Minecraft Mod Analytics Backend running on http://localhost:${PORT}`);
});
