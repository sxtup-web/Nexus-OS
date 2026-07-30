# Known Issues

This document tracks known bugs, limitations, or accepted technical debt.

> [!NOTE]
> All previous RC1 blockers have been resolved. Issues below are post-RC1 improvements.

## Frontend Coverage: No E2E Tests
- **Impact**: Low/Medium
- **Description**: The project now has component tests (Vitest + React Testing Library for `ErrorBoundary`) and backend smoke tests (Jest + Supertest), but lacks end-to-end tests (e.g. Cypress or Playwright) that simulate a full user journey through the UI.
- **Solution**: Implement Cypress or Playwright e2e tests as a post-1.0 task.

## Log Rotation
- **Impact**: ✅ Resolved (Post-RC1 Bloque 9)
- **Solution applied**: `x-logging` anchor added to `docker-compose.yml` with `max-size: "10m"`, `max-file: "3"` on all containers.

## Duplicated Utility Functions in Python Microservices (🟡 Medium Risk)
- **Impact**: Low — technical debt, no runtime risk.
- **Description**: Functions `log()`, `detect_encoder()`, and `enc_params()` are independently defined in both `worker/worker.py` and `prep/prep.py`. They are not byte-for-byte identical (the `worker` version includes encoder logging). Consolidating them into a shared module would require changes to both Dockerfiles and both files.
- **Evidence**: Confirmed via `diff` — implementations diverge in logging behavior.
- **Decision**: Conserve during RC1 Release Freeze. Refactor as shared Python module in v1.1.
- **Risk of removal**: Medium — potential to introduce regressions in encoder detection if not tested after consolidation.

## Brain SQLite Endpoints Without External Consumer (🟡 Medium Risk)
- **Impact**: Low — no runtime error, purely analytical/diagnostic functionality.
- **Description**: Brain service exposes `/save-clip`, `/feedback`, `/doctor`, and `/insights` endpoints backed by a local SQLite database (`nexus_brain.db`). No current backend Node.js code or frontend component calls these endpoints. They were designed for a future AI feedback loop.
- **Evidence**: Grep across all `nexus-backend/src/` and `nexus-frontend/src/` confirms zero references.
- **Decision**: Conserve. The `/doctor` endpoint provides manual diagnostic value. The `/feedback` and `/save-clip` endpoints are part of the planned AI learning loop for v1.1.
- **Risk of removal**: Medium — removing them would prevent future feedback loop integration without re-implementing.

## Monitoring: No Metrics Dashboard
- **Impact**: Low (observability gap only)
- **Description**: There is no Prometheus/Grafana or equivalent integration. System health is monitored only via the `/health` endpoint and the UI status banner.
- **Solution**: Optional post-1.0 Prometheus integration.
