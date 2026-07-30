import request from 'supertest';
import { app } from '../index';
import { prisma } from '../db/client';
import { executionQueue } from '../queue';

describe('Smoke Tests', () => {
  afterAll(async () => {
    await prisma.$disconnect();
    await executionQueue.close();
    // Also disconnect the worker queue connection if necessary
    // But since worker is imported as side effect, we might need a teardown method.
  });

  it('should return ok for /health', async () => {
    const res = await request(app).get('/health');
    expect(res.status).toBe(200);
    expect(res.body).toEqual({ status: 'ok', service: 'nexus-backend' });
  });

  it('should reject unauthorized API requests', async () => {
    const res = await request(app).get('/api/workspaces');
    expect(res.status).toBe(401);
  });
});
