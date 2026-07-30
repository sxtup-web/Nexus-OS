---
status: Approved
date: 2026-07-30
deciders: Product Architecture Team
related_capability: docs/capabilities/create-mission.md
supersedes: ADR-003 (v1, v2)
---

# ADR-003: Arquitectura de Dominio de Misión

## Contexto

Tras tres iteraciones de diseño, se establece la arquitectura definitiva del dominio de Misión para Nexus OS. Este ADR consolida y reemplaza las versiones anteriores de ADR-003.

Los problemas que esta arquitectura resuelve:

1. **Ausencia de capa de dominio:** Los contratos estaban definidos por capa técnica (API, Brain, Worker) en lugar de por dominio de negocio.
2. **Mezcla de estados de distinto dominio:** El `status` conversacional (UI) y el estado operativo de la Misión (Backend) compartían el mismo espacio semántico, creando ambigüedad.
3. **ExecutionPlan monolítico:** Los perfiles de exportación, manifiestos de agentes y estimaciones estaban embebidos, impidiendo su extensión independiente.
4. **Lógica heurística en el endpoint HTTP:** Reglas de negocio mezcladas con adaptadores de red.

---

## Decisiones

### Decisión 1 — Capa de Dominio en `src/domain/`

El dominio de Misión vive en `src/domain/mission/`. Esta capa contiene **únicamente TypeScript puro**: interfaces, tipos y configuración de datos. No importa Express, Zod, Axios ni ninguna librería de framework. El dominio es portable y puede consumirse desde API, Worker, Frontend y futuras herramientas CLI sin dependencias adicionales.

```
src/
├── domain/
│   └── mission/
│       ├── types.ts              ← Entidades del dominio: MissionBrief, ExecutionPlan, ExportProfile, AgentManifest
│       ├── MissionStatus.ts      ← Estados operativos de la Misión (Backend únicamente)
│       └── PlatformConfig.ts     ← Configuración declarativa de plataformas
├── application/
│   └── mission/
│       ├── briefEnricher.ts      ← Servicios de aplicación: normalizeBrainResponse, buildMissionBrief, buildExecutionPlan
│       └── briefValidator.ts     ← Validación Zod (frontera entre LLM y dominio)
└── api/
    ├── routes.ts                 ← Orquestación HTTP pura
    └── dto/
        └── IntentResponseDto.ts  ← DTO de respuesta: ConversationalParseResult
```

---

### Decisión 2 — Separación explícita de estados por dominio

Existen dos sistemas de estados completamente independientes:

#### A. Estados Conversacionales (UI — efímeros)
Viven en el DTO de respuesta del API (`IntentResponseDto`). Representan el resultado de parsear la intención del usuario. Son efímeros: no se persisten.

```typescript
// src/api/dto/IntentResponseDto.ts
type ConversationalParseResult =
  | 'understood'             // El sistema comprendió la intención (confidence ≥ 50)
  | 'needs_clarification'    // El sistema necesita más información
  | 'error';                 // Error técnico irrecuperable
```

#### B. Estados Operativos de la Misión (Backend — persistentes)
Viven en `src/domain/mission/MissionStatus.ts`. Representan el ciclo de vida real de una misión en el sistema. Solo existen una vez que la misión se crea en BD (Hito 4+).

```typescript
// src/domain/mission/MissionStatus.ts
type MissionOperationalStatus =
  'DRAFT' | 'READY' | 'CONFIRMED' | 'QUEUED' |
  'RUNNING' | 'REVIEW' | 'COMPLETED' | 'FAILED';
```

> **Regla:** Ningún código del dominio usa `ConversationalParseResult`. Ningún código del API usa `MissionOperationalStatus` antes de Hito 4.

---

### Decisión 3 — `MissionBrief` sin `status` en Hitos 1-3

El `MissionBrief` es la intención del usuario. En los Hitos 1, 2 y 3 la misión **no existe en base de datos**. Añadir `status` sería prematuro y falso. El `status` operativo de la misión se añade al `MissionBrief` únicamente en Hito 4 cuando se persiste.

```typescript
// src/domain/mission/types.ts — Hitos 1-3
interface MissionBrief {
  schema_version: '1.0';
  url: string | null;        // Regla ADR-002: solo del input del usuario
  platform: PlatformId;      // Validado contra PLATFORM_CONFIG (no del LLM)
  niche: string;
  count: number;
  duration_sec: number;
  strategy: string;
}
```

---

### Decisión 4 — ExecutionPlan referencia objetos independientes

`ExecutionPlan` actúa como un plan lógico. Sus detalles (cómo exportar, qué agentes usar) son entidades propias que el plan referencia. Un scheduler futuro puede reemplazar el `AgentManifest` o el `ExportProfile` sin tocar el `MissionBrief` ni el contrato del `ExecutionPlan`.

```typescript
// src/domain/mission/types.ts
interface ExportProfile {
  schema_version: '1.0';
  ratio: VideoRatio;
  codec: 'h264';
  audio_hz: 48000;
  format: 'mp4';
}

interface AgentManifest {
  schema_version: '1.0';
  agents: AgentId[];
  estimated_compute_sec: number;
}

interface ExecutionPlan {
  schema_version: '1.0';
  export_profile: ExportProfile;
  agent_manifest: AgentManifest;
  scheduling_hint: 'immediate';   // En el futuro: 'deferred' | 'scheduled'
}
```

---

### Decisión 5 — `buildExecutionPlan()` genera un plan por defecto extensible

La función devuelve siempre un plan base. No toma decisiones de scheduling. Está diseñada para que un futuro `MissionScheduler` pueda recibir el `ExecutionPlan` y enriquecerlo (añadir prioridad, asignar worker, establecer retry policy) sin modificar ni `MissionBrief` ni el contrato de `buildExecutionPlan()`.

```typescript
// Hito 2: genera plan por defecto
function buildExecutionPlan(brief: MissionBrief): ExecutionPlan {
  const profile = PLATFORM_CONFIG[brief.platform];
  return {
    schema_version: '1.0',
    export_profile: { ratio: profile.ratio, codec: 'h264', audio_hz: 48000, format: 'mp4' },
    agent_manifest: { agents: DEFAULT_AGENTS, estimated_compute_sec: brief.count * 60 },
    scheduling_hint: 'immediate',
  };
}

// Hito futuro (Scheduler): enriquece sin modificar el contrato
function scheduleExecutionPlan(plan: ExecutionPlan, priority: Priority): ScheduledExecutionPlan {
  return { ...plan, priority, assigned_worker: selectWorker(), retry_policy: DEFAULT_RETRY };
}
```

---

### Decisión 6 — `briefValidator.ts` como frontera entre LLM y dominio

Zod vive exclusivamente en la capa de aplicación (`src/application/mission/briefValidator.ts`). Su rol es ser el guardián de la frontera: nada que venga del LLM entra al dominio sin haber pasado por el schema de Zod. Si la validación falla, la función devuelve un error tipado; el endpoint responde `needs_clarification`.

---

## Estructura de la respuesta del API (`IntentResponseDto`)

```typescript
// src/api/dto/IntentResponseDto.ts
interface IntentResponseDto {
  parse_result: ConversationalParseResult;   // 'understood' | 'needs_clarification' | 'error'
  confidence: number;
  action_required: 'review_fields' | null;
  brief?: MissionBrief;                      // presente si parse_result == 'understood'
  execution_plan?: ExecutionPlan;            // presente si parse_result == 'understood'
  clarification_msg?: string;                // presente si parse_result == 'needs_clarification'
  _meta: { brain_latency_sec: number; node_latency_ms: number };
}
```

> **Nota de compatibilidad:** El campo `status` del API actualmente devuelve `'ready' | 'clarify'`. En Hito 2 pasa a llamarse `parse_result` con valores semánticamente más precisos. El script `test_intent.sh` se actualiza para reflejar este cambio.

---

## Estado

✅ Aprobado. Implementar en Hito 2.
