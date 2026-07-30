# Architecture Snapshot - Hito 3 (Release Candidate Architecture RC-1)

**Fecha**: 2026-07-30
**Estado**: Congelado (Baseline Arquitectónico Oficial)
**Versión**: v1.1.0-dev

## 1. Visión General
Este documento representa el estado arquitectónico de **Nexus Studio** tras la culminación de los Hitos 1, 2 y 3. Consolida el diseño "Release Candidate Architecture RC-1". Cualquier alteración futura que modifique estas reglas requerirá un **Architecture Decision Record (ADR)** explícito.

El objetivo central de esta arquitectura es el aislamiento riguroso (Clean Architecture, DDD, SOLID) del Dominio frente a la Infraestructura, garantizando que el núcleo de negocio de la plataforma no dependa de Prisma, Express, BullMQ, o PostgreSQL.

## 2. Estructura de Carpetas (Backend)
```text
nexus-backend/
├── src/
│   ├── api/
│   │   ├── dto/                  # Data Transfer Objects (Contratos de red)
│   │   └── routes.ts             # Gateway HTTP y Anti-Corruption Layer (ACL)
│   ├── application/
│   │   └── mission/              # Casos de uso (Use Cases) y enriquecedores
│   │       ├── briefEnricher.ts
│   │       └── briefValidator.ts
│   ├── domain/
│   │   └── mission/              # Agregado principal y reglas de negocio puras
│   │       ├── Mission.ts
│   │       ├── MissionRepository.ts
│   │       ├── MissionStatus.ts
│   │       ├── PlatformConfig.ts
│   │       └── types.ts
│   └── infrastructure/
│       └── database/             # Implementaciones físicas
│           └── PrismaMissionRepository.ts
```

## 3. Relación de Capas (Clean Architecture)
El sistema cumple estrictamente la regla de dependencia hacia el interior:

1. **Domain**: 
   - No tiene dependencias externas (`0` imports de `@prisma/client`, `bullmq`, `express`).
   - Declara el Aggregate Root (`Mission`) y las interfaces de persistencia (`MissionRepository`).
2. **Application**: 
   - Orquesta flujos usando entidades de Domain.
   - No sabe dónde ni cómo se guardan los datos, solo usa la interfaz `MissionRepository`.
3. **Infrastructure**: 
   - Implementa las interfaces de Domain (ej. `PrismaMissionRepository`).
   - Realiza el mapeo bidireccional entre el esquema de BD (`Prisma`) y el Agregado (`Mission`).
4. **API**: 
   - Punto de entrada HTTP.
   - Instancia el Agregado de Domain y la Implementación de Infraestructura.
   - Ejecuta el **Anti-Corruption Layer (ACL)** para mantener compatibilidad hacia afuera.

## 4. Flujo Completo de una Mission (End-to-End)
1. **Intención (UI → API)**: El usuario envía un texto natural vía `POST /api/chat/intent`.
2. **Parsing (Application)**: El agente de IA extrae los parámetros generando un `MissionBrief`.
3. **Enriquecimiento (Application)**: Se aplican heurísticas (ej. fallback a `16:9`) y reglas de `PlatformConfig` para generar un `ExecutionPlan`.
4. **Validación de Límites**: Se aplican reglas centralizadas (mínimo y máximo de duración) como única fuente de verdad.
5. **Creación (API)**: El frontend envía el `MissionBrief` y el `ExecutionPlan` a `POST /api/executions`.
6. **Instanciación (Domain)**: La API crea en memoria una nueva instancia de `Mission` con estado inicial `QUEUED`.
7. **Persistencia (Infrastructure)**: Se invoca `PrismaMissionRepository.save(mission)`. El repositorio convierte el Agregado a JSON plano en las columnas `missionBrief` y `executionPlan` de la tabla `Execution` en PostgreSQL.
8. **Anti-Corruption Layer (API → Queue)**: Para evitar refactorizar los workers en Python durante el Hito 3, la API desempaqueta propiedades clave de la `Mission` a la antigua estructura plana y la encola en **BullMQ**.
9. **Ejecución (Worker)**: El worker Python arranca ignorante de las entidades de Domain.

## 5. Relación Node → BullMQ → Worker
- Node expone la **API**.
- **BullMQ** usa Redis para encolar Jobs serializados por Node de manera persistente.
- El Worker (Python) consume directamente de la cola de Redis.
- *Nota*: Actualmente el ACL en `routes.ts` oculta el cambio arquitectónico a Python. El Worker sigue esperando una estructura legacy. 

## 6. Decisiones Importantes (Hito 1-3)
1. **ADR-003 (Heuristic Isolation)**: Eliminación de heurísticas condicionales anidadas (`n8n` like) por un generador de ExecutionPlan determinista basado en reglas (`PlatformConfig`).
2. **Mission Aggregate Root**: Se declaró `Mission` como el corazón del dominio. Las Ejecuciones pasaron a ser una capa de persistencia para el hito actual (guardando el estado en la tabla `Execution`), pero lógicamente separadas en memoria.
3. **Mapeo Bidireccional**: La BD almacena los objetos serializados en JSON. Al recuperar, el `PrismaMissionRepository` realiza parseo estricto (`Zod`). Si falla, la aplicación colapsa deliberadamente por violación de integridad.
4. **Reemplazo del estado PENDING**: El estado inicial natural de una Mission es `QUEUED`. `PENDING` quedó relegado exclusivamente para sub-clips individuales que esperan su turno en el Worker.
