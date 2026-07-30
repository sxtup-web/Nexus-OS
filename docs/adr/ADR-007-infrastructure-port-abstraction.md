# ADR-007 — Deuda Técnica: Abstracción de Puertos de Infraestructura en MissionService

**Fecha**: 2026-07-30  
**Estado**: `Propuesto` (trabajo futuro)  
**Autor**: Tech Lead (agente IA)  
**Relacionado con**: ADR-006 (Separación Mission/Execution)

---

## Contexto

Durante la implementación del Hito 5 (RC-3), `MissionService` fue diseñado como Application Service y orquestador único del sistema. Su implementación actual cumple correctamente con su responsabilidad arquitectónica, pero presenta una dependencia directa sobre implementaciones concretas de infraestructura:

```typescript
// Dependencias actuales (concretas)
import { executionQueue } from '../../queue';           // BullMQ directo
import { prisma } from '../../db/client';                // Prisma directo
```

Esto viola el principio de inversión de dependencias (DIP): la capa de Aplicación depende de la capa de Infraestructura en lugar de depender de abstracciones.

---

## Clasificación

- **Tipo**: Deuda de inversión arquitectónica (no es un bug funcional).
- **Severidad**: Baja. No afecta al comportamiento ni a la estabilidad de RC-3.
- **Impacto si no se resuelve**: Dificulta el testing unitario de `MissionService` sin levantar infraestructura real, y acopla la capa de Aplicación a tecnologías específicas (BullMQ, Prisma).

---

## Propuesta de Resolución (Hito Futuro)

### 1. `ExecutionQueuePort` (Puerto de cola)

Crear una interfaz que abstraiga la operación de encolar trabajo:

```typescript
// src/domain/ports/ExecutionQueuePort.ts
export interface ExecutionQueuePort {
  enqueue(jobName: string, payload: Record<string, unknown>): Promise<{ id: string }>;
}
```

La implementación concreta (`BullMQExecutionQueue`) viviría en `src/infrastructure/queue/`.

### 2. `MissionRepository` (ya existe, pero ampliar)

El `MissionRepository` actual ya abstrae la persistencia de Mission y Execution. Sin embargo, `MissionService.retryMission()` y `MissionService.updateExecutionStatus()` acceden directamente a `prisma.execution.count()` y `prisma.execution.findUnique()`.

Estas operaciones deberían migrarse a métodos del Repository:

```typescript
// Métodos a añadir a MissionRepository
countExecutions(missionId: string): Promise<number>;
findExecutionById(executionId: string): Promise<{ missionId: string } | null>;
```

### 3. `UnitOfWork` (opcional, evaluar en contexto)

Si en futuras evoluciones se requieren transacciones compuestas (e.g., crear Mission + Execution + encolar en una sola operación atómica), evaluar la introducción de un patrón UnitOfWork o Saga.

No se recomienda implementar prematuramente; solo si el dominio lo justifica.

---

## Criterio de Éxito

Cuando esta deuda se resuelva, `MissionService` debería poder instanciarse así:

```typescript
const service = new MissionService(
  missionRepository,    // MissionRepository (interfaz)
  executionQueue,       // ExecutionQueuePort (interfaz)
);
```

Sin ninguna referencia directa a `prisma`, `bullmq`, ni ningún otro artefacto de infraestructura.

---

## Decisión

Se pospone a un hito posterior. No bloquea RC-3.  
Debe resolverse antes de introducir tests unitarios de la capa de Aplicación.
