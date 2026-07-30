# Nexus Studio Architecture

## System Overview
Nexus Studio is a distributed platform for generating vertical viral clips (TikTok/Reels/Shorts) from long-form videos. It leverages a microservice architecture to isolate CPU-intensive video/audio processing and AI tasks from the main API and frontend.

## Components

1. **Frontend (`nexus-frontend`)**
   - React 18, Vite, TypeScript.
   - UI with glassmorphism aesthetics.
   - Connects to Backend API via HTTP REST.

2. **Backend (`nexus-backend`)**
   - Node.js, Express, TypeScript.
   - **Database**: PostgreSQL (managed by Prisma ORM).
   - **Queue**: Redis + BullMQ for asynchronous, resumable task execution.
   - **Orchestration**: Manages Docker containers (Smart Wake/Sleep) for microservices to save resources.

3. **Microservices (Python / FastAPI)**
   - **Worker (`worker`)**: Downloads YouTube videos, analyzes them, and cuts them into smaller clips using FFmpeg.
   - **Prep (`prep`)**: Cleans up audio tracks from generated clips.
   - **Brain (`brain`)**: Uses local LLMs (via Ollama) to generate copy/scripts and scoring for the clips.

## Infrastructure
- Docker Compose handles the network (`factory_net`) and volumes (`shared`, `nexus_db_data`, `nexus_redis_data`).
- **Shared Volume**: `/shared` is mounted across the Backend and all Python microservices to avoid transferring large video files over HTTP.

## Communication Flow
Frontend -> Backend API -> Prisma DB -> BullMQ Queue -> Backend Queue Worker -> Docker Smart Wake -> HTTP Requests to Python Microservices -> Microservices read/write to `/shared` -> Backend updates Prisma DB.
