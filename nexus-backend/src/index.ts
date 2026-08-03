import express from 'express';
import path from 'path';
import cors from 'cors';
import dotenv from 'dotenv';

// Side-effect import: starts the BullMQ Worker that processes jobs
import './queue/worker';
import { executionQueue } from './queue';
import apiRoutes from './api/routes';
import authRoutes from './api/auth';
import { authMiddleware } from './middleware/auth';
import cookieParser from 'cookie-parser';
dotenv.config();

export const app = express();
const PORT = process.env.PORT || 4000;

// Resolve the shared directory (mounted at /shared in Docker, or ../shared locally)
const SHARED_DIR = process.env.SHARED_DIR || path.resolve(__dirname, '../../shared');

app.use(cors({ origin: 'http://localhost:5173', credentials: true }));
app.use(express.json());
app.use(cookieParser());

// ─── Logging Middleware ──────────────────────────────────────────────────────
import { loggerMiddleware } from './middleware/logger.middleware';
app.use(loggerMiddleware);

// ─── Health ──────────────────────────────────────────────────────────────────
app.get('/health', (req, res) => {
  res.json({ status: 'ok', service: 'nexus-backend' });
});

// ─── API Routes ──────────────────────────────────────────────────────────────
app.use('/api/auth', authRoutes);
app.use('/api', authMiddleware, apiRoutes);

// ─── Static file serving for clips & prepped audio ───────────────────────────
app.use('/shared/clips', express.static(path.join(SHARED_DIR, 'clips')));
app.use('/shared/prepped', express.static(path.join(SHARED_DIR, 'prepped')));
app.use('/shared/previews', express.static(path.join(SHARED_DIR, 'previews')));

import { errorHandler } from './middleware/errorHandler';
app.use(errorHandler);

if (process.env.NODE_ENV !== 'test') {
  app.listen(PORT, () => {
    console.log(`NEXUS STUDIO Backend running on http://localhost:${PORT}`);
    console.log(`Serving shared files from: ${SHARED_DIR}`);
  });
}

