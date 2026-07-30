# Changelog

All notable changes to this project will be documented in this file.

## [v1.0.0-rc.1+PVS] - In Progress
### Added
- **Product Validation Sprint (PVS)** initiated.
- New governance and product vision files: `PRODUCT_VISION.md`, `AI_PRODUCT_PRINCIPLES.md`, `USER_EXPERIENCE_GUIDE.md`.

### Changed
- The v1.1 Agent roadmap is temporarily frozen pending completion of the PVS phase.

## [1.1.0-alpha.1] — WIP — 2026-07-29

### Infraestructura E2E (Bloque 11)
- Implementada infraestructura de Playwright en `nexus-frontend/e2e`.
- Añadidos contenedores aislados de test (`nexus-postgres-test` puerto 5433 y `nexus-redis-test` puerto 6380) en `docker-compose.yml`.
- Configurado Page Object Model y base fixtures (`db.fixture.ts`, `testBase.ts`).
- Añadidos smoke tests y E2E dashboard test inicial.

## [1.0.0-rc.1] — CLOSED — 2026-07-29

### Reestructuración Documental (Bloque 10)
- Migración a arquitectura documental basada en gobernanza (`docs/governance/`).
- Creados documentos operativos (`AI_BOOT_SEQUENCE`, `AI_OPERATIONS_MANUAL`, `PROJECT_CONSTITUTION`).
- Migración de `DECISIONS.md` a `docs/adr/` (ADR-001 a ADR-005).
- Archivos de release movidos a `docs/releases/`.
- `PROJECT_STATE.md` simplificado como única fuente de verdad sin metodología.
- `PROJECT_INDEX.md` creado como mapa y puerta de entrada al repositorio.

### Release Freeze (Bloque 9)
- Full adversarial audit of all dependencies: 0 unused deps in Backend or Frontend.
- Full API surface audit: 100% of 27 Backend endpoints have active Frontend consumers.
- Code duplication classified: `log()`, `detect_encoder()`, `enc_params()` duplicated in Worker/Prep — conserved as 🟡 Medium Risk.
- Brain SQLite endpoints (`/save-clip`, `/feedback`, `/doctor`) without external consumer — conserved as 🟡 Medium Risk (future AI feedback loop).
- Docker log rotation (`max-size: 10m`, `max-file: 3`) active on all 6 containers.
- Generated `docs/releases/RC1_VALIDATION.md` — full evidence-based validation report.
- Generated `docs/releases/RELEASE_NOTES_v1.0.0-rc.1.md` — official release notes.

## [1.0.0-rc.1] — 2026-07-29

### Added
- Vitest + React Testing Library frontend component tests (`ErrorBoundary.test.tsx`) using `happy-dom` for Node 20 compatibility.
- SRE Operational scripts for Backup and Restore (`scripts/backup.sh` & `scripts/restore.sh`).
- Jest / Supertest automated infrastructure test suite.
- SRE operational audit documentation validating failovers and idempotency.
- `.env.example` and extracted all hardcoded secrets from `docker-compose.yml`.
- `healthcheck` configurations for Postgres and Redis in Docker Compose.
- Global `ErrorBoundary` in React (`nexus-frontend`) to prevent white-screen crashes.
- Complete `docs/` living structure to decouple from chat history.
- System Health Warning banner in Dashboard UI.
- Strict `onDelete: Cascade` rules in Prisma schema (`Workspace -> Project -> Execution -> Clip`).
- Idempotent Queue handling via BullMQ with exponential backoff retries.
- Distributed error parsing to capture Python FastAPI HTTP 500 responses into Prisma execution logs.

### Removed
- Legacy `n8n` dependencies, profiles, and volumes from `docker-compose.yml`.
- Duplicate UI forms in Dashboard in favor of Editor.
- Dead legacy fields from the Python `prep` module request schemas.

### Changed
- Replaced insecure source code volume mount (`./nexus-backend:/app`) with pure compiled container execution for production deployment.
- Modified Node backend to rely on `condition: service_healthy` for DB and Cache dependencies.
- Updated backend package.json `start` script to execute `node dist/index.js` for production parity instead of `tsx`.
- Refactored `/api/system/cleanup` to strictly delete Database executions before pruning the filesystem, ensuring data integrity.
- Transitioned project mindset to **Production First**, auditing heavily before RC1.
