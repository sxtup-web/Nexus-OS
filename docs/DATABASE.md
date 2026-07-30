# Database Schema

Nexus Studio uses PostgreSQL managed via Prisma.

## Key Models

1. **User**
   - Single-user mode for now. Stores email and bcrypt password.
2. **Workspace**
   - High-level organization unit.
3. **Project**
   - Child of Workspace. Contains Executions.
4. **Execution**
   - A single run of the pipeline (e.g. processing 1 YouTube video).
   - Tracks `status` (PENDING, RUNNING, COMPLETED, FAILED) and `stage` (INIT, DOWNLOAD_DONE, CLIPS_DONE, BRAIN_DONE) for idempotency.
   - Contains a JSON `logs` field for distributed error tracing.
5. **Clip**
   - Child of Execution. Represents a single vertical video generated.
   - Contains `viralScore`, `transcript`, and `filePath`.

## Referential Integrity
The system employs `onDelete: Cascade` rules across Workspace -> Project -> Execution -> Clip to ensure that deleting a top-level parent cleanly sweeps all associated metadata without throwing Foreign Key exceptions.
