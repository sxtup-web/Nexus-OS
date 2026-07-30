# Deployment Guide

Nexus Studio is containerized. For local development or production deployment, Docker Compose is heavily utilized.

## Prerequisites
- Docker and Docker Compose
- Node.js 20+ (for local frontend dev)

## Current State (Production First)
To run the project:
1. Clone the repository.
2. Copy `.env.example` to `.env` and configure your credentials.
3. Run `docker-compose up -d --build`.

**Note**: The backend and Python workers are isolated. The Node.js backend runs its pre-compiled `dist/index.js` payload. Volume mounts are strictly limited to `/shared` to avoid host-container OS conflicts.

## Environment Variables
- `POSTGRES_USER` / `POSTGRES_PASSWORD` / `POSTGRES_DB`: Database credentials.
- `DATABASE_URL`: Connection string for Prisma.
- `REDIS_HOST` / `REDIS_PORT`: BullMQ connection.
- `JWT_SECRET`: For cookie-based authentication.
- `SHARED_DIR`: Path to the shared volume on the host.

The frontend (`nexus-frontend`) is built with Vite and served statically or via its own dev server depending on the environment. The backend handles its own API and serves the `/shared` volume statically for clips.
