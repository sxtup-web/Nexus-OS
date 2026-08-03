import { Request, Response, NextFunction } from 'express';
import { v4 as uuidv4 } from 'uuid';
import { Logger } from '../utils/logger.js';

declare global {
  namespace Express {
    interface Request {
      requestId?: string;
    }
  }
}

export function loggerMiddleware(req: Request, res: Response, next: NextFunction) {
  req.requestId = (req.headers['x-request-id'] as string) || uuidv4();
  const startTime = Date.now();

  res.on('finish', () => {
    const duration = Date.now() - startTime;
    Logger.info('HTTP Request', {
      requestId: req.requestId,
      endpoint: req.originalUrl,
      httpCode: res.statusCode,
      duration,
      status: res.statusCode >= 400 ? 'ERROR' : 'SUCCESS'
    });
  });

  next();
}
