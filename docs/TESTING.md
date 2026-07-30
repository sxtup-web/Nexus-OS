# Testing Strategy

Nexus Studio now includes a foundational testing suite to ensure the system does not regress during deployments or infrastructure updates.

## Current Setup (Block 5)

1. **Backend API Tests**
   - Framework: Jest + Supertest (TypeScript).
   - Target: Endpoints under `/api/*` and `/health`.
   - Command: `npm test` inside `nexus-backend`.
   - *Status*: Passing. Validates server boot, database injection, queue initiation, and protected route rejection.

## SRE Operational Audit Results
During Block 5, the following operational recovery scenarios were validated:

- **Estrategia de backups**: Implementada vía `scripts/backup.sh`. Genera un dump de Postgres y un archivo comprimido de `/shared`.
- **Restauración**: Implementada vía `scripts/restore.sh`.
- **Smoke tests**: Aprobados. El backend arranca, se conecta a los brokers (Redis) y a Prisma, y responde HTTP 200 en `/health`.
- **Recuperación tras caída de PostgreSQL**: Si Postgres cae, Prisma rechaza la conexión, el Error Boundary en UI reporta fallo. Al reiniciar Postgres, el contenedor `nexus-backend` (vía restart policies y dependencias de Docker Compose) se reconecta.
- **Recuperación tras caída de Redis**: Si Redis cae, BullMQ lanza un error pero intenta reconectar con backoff exponencial. Los trabajos en `RUNNING` no se pierden en el backend gracias al campo `stage` en la BD (Idempotencia).

## Planned Layers (Post RC1)

1. **Frontend UI Tests (Component)**
   - Framework: Vitest / React Testing Library.
   - Target: Editor forms, Dashboard polling, Error Boundaries.
   - Command: `npm test` inside `nexus-frontend`.

2. **Frontend E2E Tests (Playwright)**
   - Framework: Playwright.
   - Target: Flujos completos del usuario contra la base de datos de test (`nexus-postgres-test`).
   - Directorio: `nexus-frontend/e2e/`.
   - Command: `npm run test:e2e` inside `nexus-frontend`.

   ### Playwright Best Practices (v1.1)
   Para mantener la infraestructura mantenible a medida que el proyecto crece:
   
   - **Qué probar**: Flujos críticos de usuario (login, crear proyecto, navegar). Interacciones entre componentes.
   - **Qué NO probar**: Estilos CSS exactos, lógicas internas de un botón aislado (usar Vitest para eso).
   - **Page Object Model (POM)**: Ubicados en `e2e/pages/`.
     - *Cuándo crear uno*: Si una página tiene más de 3 interacciones o se usa en múltiples tests.
     - *Cuándo reutilizar*: Siempre heredar de `BasePage.ts` para navegación común.
   - **Manejo de Estado (Fixtures)**:
     - Nunca limpiar la base de datos dentro del test (`spec.ts`).
     - Usar la fixture `db` definida en `e2e/fixtures/testBase.ts` que inyecta un estado limpio automáticamente antes de cada test.
     - Aislar el entorno: Estos tests se ejecutan *únicamente* sobre `nexus-postgres-test` configurado vía variables de entorno.
   - **Organización de Tests**:
     - `tests/smoke/`: Validaciones rápidas de camino feliz (ej. ¿Carga el login?).
     - `tests/e2e/`: Flujos complejos mutando estado.
     - `tests/integration/`: (Futuro) Para probar interacción con servicios externos (ej. YouTube real).

2. **Microservices (Python)**
   - Unit tests for the FASTApi endpoints mocking FFmpeg and Ollama calls.
