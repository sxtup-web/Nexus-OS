---
status: Approved
last_updated: 2026-07-30
owner: Backend Team
related_docs:
  - docs/architecture/system-architecture.md
  - docs/product/mission-lifecycle.md
related_adrs:
---

# Agent: Nexus Worker Node

El Worker es el orquestador técnico. Su responsabilidad es actuar como capataz de una Misión individual.

## 1. Arquitectura y Rol

```mermaid
graph TD
    Queue[(BullMQ / Redis)] -->|Reclama Job| Worker
    Worker -->|1. Descarga| YouTube
    Worker -->|2. Filtra Audio| PrepAgent[Prep Audio Engine]
    Worker -->|3. Crea Copys| BrainAgent[Brain AI Engine]
    Worker -->|4. Renderiza| FFmpeg
    Worker -.->|Telemetría SSE| RedisPubSub[(Redis Pub/Sub)]
```

## 2. Reglas Normativas

### A. Responsabilidades Técnicas
- **Orquestación:** El Worker decide el orden de las operaciones, pero NO las ejecuta matemáticamente (delega a FFmpeg, Prep y Brain).
- **Telemetría:** Es la única entidad con la responsabilidad de emitir eventos de progreso a Redis Pub/Sub.

### B. Límites del Sistema (Lo que NO hace)
- **NO hace operaciones pesadas en el thread de Node.js:** El Worker Node.js se mantiene ligero.
- **NO accede a PostgreSQL:** Todo el contexto de la misión se le pasa en el Payload de BullMQ.
- **NO interactúa con la UI:** No sabe qué es React. Solo escupe eventos a Redis.

## 3. Modelo de Evolución
- **Actual (Implemented):** Node.js ejecuta subprocesos de FFmpeg localmente.
- **Próximo (Planned):** Extraer FFmpeg a un contenedor independiente para no bloquear el Event Loop del orquestador.
- **Visión (Vision):** Convertir el Worker en un orquestador puramente declarativo (ej. Temporal.io) capaz de manejar cientos de agentes distribuidos.
