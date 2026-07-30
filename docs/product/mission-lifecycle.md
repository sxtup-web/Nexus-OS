---
status: Approved
last_updated: 2026-07-30
owner: Core Architecture Team
related_docs:
  - docs/architecture/domain-model.md
  - docs/ux/conversational-experience.md
related_adrs:
  - docs/decisions/ADR-001-SSE-vs-WebSockets.md
---

# Mission Lifecycle

Este documento actúa como la **especificación normativa** del ciclo de vida de una Misión en Nexus OS. Cualquier desviación en el código respecto a este flujo se considera un bug.

## 1. Diagrama de Flujo (Lifecycle)

```mermaid
stateDiagram-v2
    [*] --> Idle: Usuario en Editor
    Idle --> Handshake: Input conversacional
    Handshake --> Queued: Aprobación (Launch)
    Queued --> Active: Worker asignado
    
    state Active {
        [*] --> DOWNLOAD
        DOWNLOAD --> PREP
        PREP --> BRAIN
        BRAIN --> CLIPPING
        CLIPPING --> [*]
    }
    
    Active --> Failed: Error de infraestructura
    Active --> Completed: Éxito
    
    Completed --> CuratorReview: Usuario en Curator Studio
    CuratorReview --> Approved: Clip válido
    CuratorReview --> Rejected: Clip descartado
    
    Approved --> [*]
    Rejected --> [*]
    Failed --> [*]: Intervención manual
```

## 2. Definición Estricta de Fases

### A. Génesis (Editor Studio)
- **Regla de Producto:** Nunca se ejecuta una misión pesada sin un "Handshake" previo.
- **Límites (Lo que NO hace):** No guarda nada en base de datos. Todo es estado efímero de UI.

### B. Inception (Backend / API)
- **Regla Técnica:** La API genera un UUID y lo encola en BullMQ. Transición asíncrona.
- **Evolución Futura:** Podría admitir misiones recurrentes o programadas (Cron Jobs).

### C. Despliegue Técnico (Nexus Worker Node)
- **Regla Técnica:** El Worker orquesta pero NO ejecuta procesamiento de IA ni FFmpeg pesado. Delega a los agentes.
- **Manejo de Fallos:** Tolerancia cero a caídas silenciosas. Si un agente falla, el estado debe propagarse a `failed` para que el humano decida.

### D. Auditoría (Curator Studio)
- **Regla de Producto:** El humano tiene la última palabra. La misión termina a nivel técnico en el estado `completed`, pero a nivel de negocio no termina hasta la revisión.

## 3. Límites del Sistema
- **Nexus NO auto-publica:** Por ahora, el ciclo de vida termina en `Approved`. La publicación automática queda explícitamente fuera del ciclo de vida actual.
