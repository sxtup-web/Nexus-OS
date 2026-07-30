---
status: Approved
last_updated: 2026-07-30
owner: Core Architecture Team
related_docs:
  - docs/architecture/system-architecture.md
related_adrs:
  - docs/decisions/ADR-001-SSE-vs-WebSockets.md
---

# Observability: Telemetry & Mission Control

Este documento define la especificación normativa sobre cómo Nexus extrae, procesa y visualiza la información en tiempo real para evitar la caja negra de las IA tradicionales.

## 1. Arquitectura de Observabilidad

```mermaid
sequenceDiagram
    participant Worker
    participant Redis as Redis (Pub/Sub)
    participant Backend
    participant React as React (SSE Client)

    Worker->>Redis: PUBLISH 'nexus-events' {stage: 'DOWNLOAD', progress: 50}
    Redis-->>Backend: Evento recibido
    Backend->>React: push SSE (data: JSON)
    React-->>React: Update Mission Control UI
```

## 2. Reglas Normativas

### A. Desacoplamiento Obligatorio
- **Regla Técnica:** La telemetría efímera (ej. progreso de descarga de vídeo del 1% al 100%) **NUNCA** debe escribirse en la base de datos (PostgreSQL). Toda la telemetría en vivo debe pasar exclusivamente por el canal de Redis.
- **Motivo:** Evita colapsar la base de datos con miles de escrituras inútiles por segundo.

### B. Transparencia de Misión
- **Regla de Producto:** El usuario siempre debe saber *qué Agente* está operando actualmente. Los logs de SSE deben mapear la capa técnica a la capa narrativa.
  - *Mal:* `FFmpeg running`
  - *Bien:* `Nexus Audio Engine is processing LUFS normalization`

## 3. Límites del Sistema
- **Retención de Logs:** Mission Control solo expone los logs de la sesión activa en tiempo real. No persistimos históricos de telemetría de grano fino por misión en este sistema.

## 4. Modelo de Evolución
- **Actual (Implemented):** Canal único de SSE que mapea directamente `nexus-events`.
- **Visión (Vision):** Integración completa con un stack de observabilidad profesional (OpenTelemetry + Prometheus/Grafana) para monitorizar también la salud global de los contenedores y el rendimiento del hardware local.
