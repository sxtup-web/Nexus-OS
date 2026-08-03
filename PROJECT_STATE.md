# PROJECT_STATE.md — Nexus Studio

> Única fuente oficial del estado del proyecto.
> No contiene metodología ni procesos. Para eso ver `docs/governance/`.
> Para incorporarte: seguir `docs/governance/AI_BOOT_SEQUENCE.md`.

---

## Estado General

- **Versión**: v1.1.0-dev (Release Candidate Architecture RC-2)
- **Estado**:
  - Hito 1 — Finalizado ✅
  - Hito 2 — Finalizado ✅
  - Hito 3 — Finalizado ✅
  - Hito 4 — Finalizado ✅
- **Próximo milestone**: Hito 5 (Separación física Mission ↔ Execution)
- **Último bloque completado**: Hito 4: Contrato MissionExecutionDto y librería nexus_core (Python)

---

## Estado Operacional

| Servicio | Estado | Puerto | Notas |
|---|---|---|---|
| nexus-backend | ✅ Activo | 4000 | Node.js 20, Express 5, Prisma 7 |
| nexus-postgres | ✅ Activo + Healthy | 5432 | Healthcheck pg_isready activo |
| nexus-redis | ✅ Activo + Healthy | 6379 | Healthcheck redis-cli ping activo |
| worker | ✅ Activo | 8000 | Smart Wake/Sleep activo |
| prep | ✅ Activo | 8001 | Smart Wake/Sleep activo |
| brain | ✅ Activo | 8002 | ollama_ok: true |
| ollama | ✅ Activo (Host OS) | 11434 | OLLAMA_HOST=0.0.0.0 configurado |

---

## Estado Arquitectónico

```
Frontend (React 19 + Vite 6)
    └── Backend (Node.js 20 + Express 5 + BullMQ 5)
        ├── PostgreSQL 15 (Prisma 7)
        ├── Redis 7 (BullMQ)
        ├── Worker (Python 3.11 + FastAPI + FFmpeg + yt-dlp + Whisper)
        ├── Prep (Python 3.11 + FastAPI + FFmpeg)
        └── Brain (Python 3.11 + FastAPI → Ollama qwen2.5:1.5b)
```

Ver mapa completo en `PROJECT_INDEX.md`.

---

## Blockers Activos

Ninguno. ✅

---

## Riesgos Conocidos

| Riesgo | Clasificación | Acción |
|---|---|---|
| Ollama binding: si el Host OS se recrea, debe reaplicarse el override systemd | 🟡 Operacional | Documentado en `docs/DEPLOYMENT.md` + `docs/adr/ADR-004` |
| Sin tests E2E de UI | 🟢 Resuelto | Implementado en Bloque 11 (Playwright) |
| Código duplicado en Python (log, detect_encoder, enc_params) | 🟢 Resuelto | Solucionado en Hito 4 con nexus_core |
| Brain SQLite endpoints sin consumidor externo | 🟡 Deuda técnica | Planificado en v1.1 (feedback loop) |

---

## Checklist RC1 (Cerrado)

- ✅ Pipeline E2E verificado (Download → Clips → Prep → Brain → Ollama)
- ✅ Inferencia Ollama real desde contenedor
- ✅ Backend smoke tests (Jest + Supertest): 2/2 ✅
- ✅ Frontend component tests (Vitest + React Testing Library): 2/2 ✅
- ✅ Backups operacionales (`scripts/backup.sh` y `restore.sh`)
- ✅ 0 secretos hardcodeados
- ✅ Healthchecks en Postgres y Redis
- ✅ Log rotation en todos los contenedores
- ✅ Documentación completa y viva
- ✅ `docs/releases/RC1_VALIDATION.md` generado con evidencia técnica
- ✅ `docs/releases/RELEASE_NOTES_v1.0.0-rc.1.md` generado

---

## Siguiente Objetivo (v1.2)

Ver `docs/ROADMAP.md` y `docs/HANDOFF.md` para las tareas del próximo sprint.

Prioridades (Hito 5 Propuesto):
1. **Hito 5**: Separación Física de las tablas `Mission` vs `Execution` en PostgreSQL. Múltiples ejecuciones por Misión.
2. Brain Feedback Loop (integrar `/save-clip` y `/feedback`).

---

## Historial de Bloques

| Bloque | Descripción | Estado |
|---|---|---|
| Hito 4 | RC-2. Contrato `MissionExecutionDto`, librería Python `nexus_core`, eliminación payload legacy, Anti-Corruption Layer validado. | ✅ |
| Hito 3 | Persistencia de Misiones. Aggregate Root Mission. PrismaMissionRepository. Migración `PENDING` a `QUEUED`. Anti-Corruption Layer. | ✅ |
| Hito 2 | Implementación ADR-003: MissionBrief, ExecutionPlan, Domain y Application layers, unificación de validaciones de duración | ✅ |
| 11 | Infraestructura Playwright E2E: DB de testing aislada (5433), POM, Fixtures, Tests Smoke/Dashboard | ✅ |
| 10 | Reestructuración documental completa: governance/, adr/, releases/, PROJECT_INDEX, PROJECT_CONSTITUTION, AI_BOOT_SEQUENCE, AI_OPERATIONS_MANUAL, GLOSSARY, ADRs 001-004 | ✅ |
| 8 | Validación E2E post-fix Ollama. Pipeline Worker→Prep→Brain verificado en producción | ✅ |
| 7 | Auditoría SRE adversarial. Blocker Ollama identificado y documentado | ✅ |
| 6 | Frontend tests: Vitest + React Testing Library + happy-dom | ✅ |
| 5 | Backend smoke tests (Jest + Supertest). Scripts backup/restore operacionales | ✅ |
| 4 | Secretos a .env, healthchecks Docker, ErrorBoundary React, mount producción | ✅ |
| 3 | Eliminación de n8n, consolidación red Docker | ✅ |
| 2 | Cascade deletes Prisma, try-catch BullMQ, idempotencia | ✅ |
| 1 | Reintentos axios-retry, BullMQ opts, resiliencia distribuida | ✅ |
