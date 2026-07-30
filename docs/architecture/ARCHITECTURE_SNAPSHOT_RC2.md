# Architecture Snapshot - Release Candidate 2 (RC-2)

**Fecha**: 2026-07-30
**Estado**: Congelado (Baseline Arquitectónico Oficial)
**Versión**: v1.1.0-dev

## 1. Visión General
Este documento representa el estado arquitectónico de **Nexus Studio** tras la culminación del Hito 4. Consolida el diseño "Release Candidate Architecture RC-2". Cualquier alteración futura que modifique estas reglas requerirá un **Architecture Decision Record (ADR)** explícito.

El objetivo central de esta arquitectura es el aislamiento riguroso (Clean Architecture, DDD, SOLID) del Dominio frente a la Infraestructura, y la estabilización de un único contrato de integración entre servicios Node.js y Python.

## 2. Estructura de Carpetas Principal
```text
nexus-backend/
├── src/
│   ├── api/
│   │   ├── dto/                  # Data Transfer Objects (Contratos de red)
│   │   │   └── MissionExecutionDto.ts
│   │   └── routes.ts             # Gateway HTTP y Anti-Corruption Layer (ACL)
│   ├── application/
│   │   └── mission/              # Casos de uso (Use Cases) y enriquecedores
│   ├── domain/
│   │   └── mission/              # Agregado principal y reglas de negocio puras
│   │       ├── Mission.ts        # Aggregate Root
│   │       └── MissionRepository.ts
│   └── infrastructure/
│       └── database/             # Implementaciones físicas
│           └── PrismaMissionRepository.ts

python_shared/
└── nexus_core/                   # Librería compartida Python
    ├── dto.py                    # Espejo Pydantic de MissionExecutionDto
    └── utils.py                  # Utilidades compartidas (logs, detect_encoder, ffmpeg)

worker/ (prep/ y brain/)          # Microservicios Python
├── Dockerfile                    # Importan nexus_core vía build context y PYTHONPATH
└── *.py                          # Consumen el DTO puro de Redis
```

## 3. Relación de Capas (Clean Architecture)
El sistema cumple estrictamente la regla de dependencia hacia el interior:

1. **Domain (Node)**: 
   - No tiene dependencias externas (`0` imports de infraestructura).
   - Contiene el Aggregate Root (`Mission`) y las interfaces de persistencia (`MissionRepository`).
2. **Application (Node)**: 
   - Orquesta flujos usando entidades de Domain. No conoce de Prisma ni de colas.
3. **Infrastructure (Node)**: 
   - `PrismaMissionRepository` mapea de forma bidireccional el Aggregate Root (`Mission`) a la base de datos física.
4. **API & ACL (Node)**: 
   - `routes.ts` recibe las peticiones, orquesta el Dominio, lo persiste usando Infraestructura.
   - Aplica un **Anti-Corruption Layer (ACL)**: Convierte `Mission` (entidad de dominio con metadatos de persistencia) en `MissionExecutionDto` (contrato de integración puro) antes de enviarlo a BullMQ.
5. **Python Microservices**: 
   - Ignorantes del Dominio de Node. Consumen exclusivamente `MissionExecutionDto` hidratado a través de `nexus_core/dto.py`.

## 4. Contratos Oficiales
El **único** contrato de integración válido a través del Message Broker (BullMQ/Redis) es `MissionExecutionDto`. El uso de campos legacy (`url`, `num_clips`, `min_duration`) ha sido completamente deprecado y erradicado.

```typescript
export interface MissionExecutionDto {
  schema_version: "1.0";
  execution_id: string;
  brief: MissionBrief;
  plan: ExecutionPlan;
}
```

## 5. Flujo Completo de una Mission (End-to-End)
1. **Intención (UI → API)**: El usuario envía texto natural a `POST /api/chat/intent`.
2. **Parsing (Application)**: La IA extrae los parámetros generando un `MissionBrief`.
3. **Enriquecimiento (Application)**: Se aplican reglas y `PlatformConfig` para generar el `ExecutionPlan`.
4. **Creación (API)**: El frontend envía `MissionBrief` y `ExecutionPlan` a `POST /api/executions`.
5. **Instanciación (Domain)**: Se crea en memoria una nueva instancia de `Mission`.
6. **Persistencia (Infrastructure)**: Se invoca `PrismaMissionRepository.save(mission)`.
7. **Anti-Corruption Layer (API → Queue)**: `routes.ts` mapea `Mission` a `MissionExecutionDto` y lo encola en BullMQ.
8. **Recepción (Worker)**: El worker Python extrae el JSON y lo valida directamente contra `MissionExecutionDto` (Pydantic). 
9. **Ejecución**: El worker, prep y brain procesan basándose en las propiedades unificadas del DTO.
10. **Actualización de Estado**: El worker hace callbacks a Node para actualizar el progreso (en un futuro, Node actualizará la BD sin que Python interactúe con Prisma).

## 6. Decisiones Arquitectónicas Vigentes
1. **Heuristic Isolation (ADR-003)**: Eliminación de heurísticas condicionales anidadas por un `ExecutionPlan` determinista basado en reglas.
2. **Mission Aggregate Root**: `Mission` es el corazón del dominio. Las Ejecuciones pasaron a ser una capa de persistencia (guardando el estado transitorio) hasta el Hito 5.
3. **Anti-Corruption Layer (ACL)**: Protege a los microservicios Python de los cambios del dominio de Node, garantizando un contrato estable.
4. **Librería Interna Compartida**: `python_shared/nexus_core` evita duplicación de DTOs y utilidades (log, ffmpeg) entre los 3 servicios Python sin requerir repositorios externos ni pypi.
