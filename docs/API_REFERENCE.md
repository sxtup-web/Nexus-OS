# API Reference

The Nexus Backend exposes a RESTful API, generally protected by a JWT token via cookies.

## Authentication
- `POST /api/auth/setup` - Creates the initial admin user.
- `POST /api/auth/login` - Authenticates and sets HTTPOnly cookie.
- `GET /api/auth/me` - Validates session.
- `POST /api/auth/logout` - Clears cookie.

## Workspaces & Projects
- `GET /api/workspaces` - List workspaces.
- `POST /api/workspaces` - Create workspace.
- `GET /api/projects` - List projects.
- `POST /api/projects` - Create project.

## Executions (Core Engine)
- `POST /api/executions` - Submits a video URL for processing. Enqueues a job in BullMQ.
  - Body: `{ projectId, url, niche, num_clips, min_duration, max_duration }`
- `GET /api/executions/:id` - Fetch execution state and generated clips.
- `GET /api/jobs/:jobId` - Fetch real-time BullMQ job progress.

## System
- `GET /api/services/status` - Returns Docker container status.
- `POST /api/services/wake` - Wakes up sleeping containers.
- `POST /api/system/cleanup` - Cleans `/shared` files older than retention policy.
